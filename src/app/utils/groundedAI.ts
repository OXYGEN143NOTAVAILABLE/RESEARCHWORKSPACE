import {
  retrieveRelevantPassages,
  type DocumentChunk,
} from './documentIntelligence';

export type ResearchAIMode = 'source-only' | 'research-assisted' | 'exploratory';

export interface ResearchAIModeMeta {
  id: ResearchAIMode;
  label: string;
  shortLabel: string;
  description: string;
  groundingRule: string;
  placeholder: string;
}

export const RESEARCH_AI_MODES: Record<ResearchAIMode, ResearchAIModeMeta> = {
  'source-only': {
    id: 'source-only',
    label: 'Source-only',
    shortLabel: 'Source-only',
    description: 'Answers strictly from selected workspace documents with inline [S#] passage citations.',
    groundingRule:
      'Strict grounding: only selected chapters and papers are used. Missing evidence is reported rather than filled from general knowledge.',
    placeholder: 'Ask a question grounded only in your selected chapters and papers…',
  },
  'research-assisted': {
    id: 'research-assisted',
    label: 'Research-assisted',
    shortLabel: 'Assisted',
    description: 'Uses uploaded sources as primary evidence and clearly separates suggested external directions.',
    groundingRule:
      'Primary evidence comes from selected sources [S#]. Any broader context or literature suggestions are labeled separately.',
    placeholder: 'Synthesize your sources or ask what related literature to investigate next…',
  },
  exploratory: {
    id: 'exploratory',
    label: 'Exploratory',
    shortLabel: 'Exploratory',
    description: 'Brainstorms research questions, concepts, and gaps while separating ideas from verified findings.',
    groundingRule:
      'Exploratory brainstorming is clearly distinguished from findings verified in your uploaded sources [S#].',
    placeholder: 'Brainstorm research questions, conceptual frameworks, or potential gaps…',
  },
};

export interface GroundedSourcePassage {
  label: string; // e.g. "S1"
  index: number; // 1-based
  sourceId: string;
  sourceTitle: string;
  sectionTitle: string;
  pageLabel: string;
  text: string;
  score: number;
}

export interface PackedGroundedRequest {
  question: string;
  excerpt: string;
  passages: GroundedSourcePassage[];
  insufficientSources: boolean;
}

export type ParsedCitationSegment =
  | { type: 'text'; text: string }
  | { type: 'citation'; label: string; passage?: GroundedSourcePassage };

function formatPageLabel(startPage: number, endPage: number): string {
  if (!startPage || startPage < 1) return 'Draft';
  return startPage === endPage ? `p. ${startPage}` : `pp. ${startPage}–${endPage}`;
}

/**
 * Retrieves top relevant passages via BM25, packs labeled [S1]..[Sn] excerpts
 * strictly within the Edge Function's 10,000-character excerpt limit, and frames
 * the question strictly within the 2,000-character question limit.
 */
export function packGroundedRequest(
  mode: ResearchAIMode,
  userQuestion: string,
  chunks: DocumentChunk[],
  manualExcerpt = '',
  options: { maxExcerptChars?: number; maxQuestionChars?: number; maxPassages?: number } = {},
): PackedGroundedRequest {
  const maxExcerptChars = Math.min(options.maxExcerptChars ?? 9600, 9900);
  const maxQuestionChars = Math.min(options.maxQuestionChars ?? 1950, 1980);
  const maxPassages = options.maxPassages ?? 8;

  const trimmedQuestion = userQuestion.trim();
  const trimmedManual = manualExcerpt.trim();

  const passages: GroundedSourcePassage[] = [];
  const excerptBlocks: string[] = [];
  let remainingChars = maxExcerptChars;

  const pushPassage = (candidate: Omit<GroundedSourcePassage, 'label' | 'index'>) => {
    const idx = passages.length + 1;
    const label = `S${idx}`;
    const header = `[${label}] ${candidate.sourceTitle} — ${candidate.sectionTitle} (${candidate.pageLabel})\n`;
    const budgetForText = remainingChars - header.length - 4;
    if (budgetForText < 120) return false;
    const body = candidate.text.slice(0, Math.min(1300, budgetForText)).trim();
    if (!body) return false;
    const block = `${header}${body}\n`;
    excerptBlocks.push(block);
    remainingChars -= block.length + 1;
    passages.push({ ...candidate, label, index: idx });
    return true;
  };

  if (trimmedManual) {
    pushPassage({
      sourceId: 'selection',
      sourceTitle: 'Highlighted passage',
      sectionTitle: 'Selected excerpt',
      pageLabel: 'Selection',
      text: trimmedManual,
      score: 100,
    });
  }

  if (chunks.length > 0) {
    const retrieved = retrieveRelevantPassages(trimmedQuestion, chunks, {
      limit: maxPassages,
      minScore: 0.15,
    });

    // If user asks a broad synthesis question ("summarize", "compare", "overview") that matches
    // few rare keywords, fall back to the leading chunks across distinct sources so synthesis works.
    const selected =
      retrieved.length > 0
        ? retrieved
        : mode !== 'source-only' || /\b(?:summar|overview|compare|main|key|theme|outline|all)\b/i.test(trimmedQuestion)
          ? chunks.slice(0, Math.min(5, maxPassages)).map(chunk => ({ chunk, score: 0.1 }))
          : [];

    for (const item of selected) {
      if (passages.length >= maxPassages) break;
      const ok = pushPassage({
        sourceId: item.chunk.sourceId,
        sourceTitle: item.chunk.sourceTitle,
        sectionTitle: item.chunk.sectionTitle,
        pageLabel: formatPageLabel(item.chunk.pageStart, item.chunk.pageEnd),
        text: item.chunk.text,
        score: item.score,
      });
      if (!ok) break;
    }
  }

  const insufficientSources = mode === 'source-only' && passages.length === 0;

  let modeInstruction = '';
  if (mode === 'source-only') {
    modeInstruction =
      'MODE: SOURCE-ONLY. Answer strictly using the provided [S#] excerpts. Cite supporting passages inline as [S1], [S2], etc. Explicitly note disagreements between sources. If the excerpts do not contain enough evidence to answer, state clearly that the selected sources are insufficient and do NOT add external knowledge.';
  } else if (mode === 'research-assisted') {
    modeInstruction =
      'MODE: RESEARCH-ASSISTED. Ground primary claims in the provided [S#] excerpts with inline [S#] citations. Clearly separate uploaded source findings from any broader context or suggested literature under a heading "External Context & Suggested Literature". Never fabricate citations.';
  } else {
    modeInstruction =
      'MODE: EXPLORATORY. Help brainstorm research questions, concepts, and gaps. Clearly distinguish verified points from [S#] excerpts from open brainstorming under a heading "Exploratory Ideas".';
  }

  const prefix = `${modeInstruction}\n\nQuestion: `;
  const allowedQuestionLen = Math.max(80, maxQuestionChars - prefix.length);
  const packedQuestion = `${prefix}${trimmedQuestion.slice(0, allowedQuestionLen)}`;

  return {
    question: packedQuestion.slice(0, maxQuestionChars),
    excerpt: excerptBlocks.join('\n').trim().slice(0, maxExcerptChars),
    passages,
    insufficientSources,
  };
}

/**
 * Splits an AI answer into plain text and interactive [S#] citation tokens.
 * Handles both individual `[S1]` and grouped `[S1, S2]` markers cleanly.
 */
export function parseGroundedCitations(
  answer: string,
  passages: GroundedSourcePassage[],
): ParsedCitationSegment[] {
  if (!answer) return [];
  const byLabel = new Map(passages.map(p => [p.label.toUpperCase(), p]));
  const segments: ParsedCitationSegment[] = [];

  const tokenRegex = /\[(S\d+(?:\s*,\s*S?\d+)*)\]/gi;
  let lastIndex = 0;

  for (const match of answer.matchAll(tokenRegex)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      segments.push({ type: 'text', text: answer.slice(lastIndex, start) });
    }

    const inner = match[1];
    const parts = inner.split(',').map(part => {
      const cleaned = part.trim().toUpperCase();
      return cleaned.startsWith('S') ? cleaned : `S${cleaned}`;
    });

    parts.forEach((label, idx) => {
      if (idx > 0) segments.push({ type: 'text', text: ' ' });
      segments.push({
        type: 'citation',
        label,
        passage: byLabel.get(label),
      });
    });

    lastIndex = start + match[0].length;
  }

  if (lastIndex < answer.length) {
    segments.push({ type: 'text', text: answer.slice(lastIndex) });
  }

  return segments;
}
