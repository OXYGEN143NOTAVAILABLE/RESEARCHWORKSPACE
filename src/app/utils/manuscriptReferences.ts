import { splitReferenceBlocks, stripReferencePrefix, type ReferenceReport } from './references';
import {
  computeTextFingerprint,
  retrieveRelevantPassages,
  tokenizeForSearch,
  type DocumentChunk,
  type PassageMatch,
} from './documentIntelligence';

export interface InTextCitation {
  raw: string;
  kind: 'author-year' | 'numeric';
  author?: string;
  year?: string;
  number?: number;
  key: string;
  count: number;
}

export interface BibliographyEntry {
  index: number;
  raw: string;
  number?: number;
  firstAuthor?: string;
  year?: string;
}

export interface MatchedCitation {
  citation: InTextCitation;
  bibliography: BibliographyEntry;
  yearMismatch?: string;
}

export interface ManuscriptReferenceAudit {
  inTextCitations: InTextCitation[];
  inTextOccurrenceCount: number;
  bibliographyEntries: BibliographyEntry[];
  matched: MatchedCitation[];
  missingFromBibliography: InTextCitation[];
  unusedReferences: BibliographyEntry[];
}

export interface CitedClaim {
  id: string;
  sentence: string;
  sectionTitle?: string;
  citations: InTextCitation[];
}

export type CitationAccuracyVerdict =
  | 'supported'
  | 'partially-supported'
  | 'contradicted'
  | 'source-unavailable';

export interface ClaimSourceMatch {
  claim: CitedClaim;
  passages: PassageMatch[];
}

export interface CitationAccuracyResult {
  claimId: string;
  sentence: string;
  citations: string[];
  verdict: CitationAccuracyVerdict;
  rationale: string;
  supportingPassage?: {
    sourceTitle: string;
    pageLabel: string;
    excerpt: string;
  };
}

function normalizeSurname(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

const NON_AUTHOR_WORDS = new Set([
  'chapter',
  'section',
  'table',
  'figure',
  'fig',
  'appendix',
  'page',
  'pages',
  'see',
  'cf',
  'eg',
  'ie',
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
  'in',
  'on',
  'at',
  'for',
  'from',
  'since',
  'between',
  'during',
  'year',
  'years',
  'version',
  'draft',
  'study',
  'results',
  'data',
  'model',
]);

function extractFirstSurnameFromAuthorPhrase(phrase: string): string | undefined {
  const cleaned = phrase
    .replace(/^(?:see|cf\.|e\.g\.,?|i\.e\.,?|cited\s+in|as\s+cited\s+in|reviewed\s+in|adapted\s+from)\s+/i, '')
    .replace(/\bet\s+al\.?/gi, '')
    .trim();
  if (!cleaned) return undefined;
  const firstSegment = cleaned.split(/\s*(?:&|and|,)\s*/i)[0]?.trim() ?? '';
  const words = firstSegment.split(/\s+/).filter(Boolean);
  if (words.length === 0) return undefined;
  // Prefer the surname (last capitalized token in a 1-2 word author segment, or first word if single token)
  const candidate = words.length === 1 ? words[0] : words[words.length - 1];
  const norm = normalizeSurname(candidate);
  if (norm.length < 2 || NON_AUTHOR_WORDS.has(norm)) return undefined;
  return candidate.replace(/[^A-Za-z\u00C0-\u024F'-]/g, '');
}

/**
 * Extracts APA/Harvard author-year citations (parenthetical and narrative)
 * as well as IEEE/Vancouver numeric citations like [1] or [2, 4-6].
 */
export function extractInTextCitations(bodyText: string): InTextCitation[] {
  const map = new Map<string, InTextCitation>();

  const add = (entry: Omit<InTextCitation, 'count'>) => {
    const existing = map.get(entry.key);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(entry.key, { ...entry, count: 1 });
    }
  };

  // 1. Parenthetical author-year citations: (Smith, 2021), (Garcia & Lee, 2020; Patel et al., 2022a)
  const parenRegex = /\(([^()]{4,220})\)/g;
  for (const match of bodyText.matchAll(parenRegex)) {
    const inner = match[1];
    if (!/\b(?:19|20)\d{2}[a-z]?\b/.test(inner)) continue;
    const parts = inner.split(';');
    for (const part of parts) {
      const segment = part.trim();
      const ay = segment.match(/^([A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F\s.,&'-]{1,90}?),?\s+((?:19|20)\d{2})([a-z])?(?:,\s*pp?\.\s*[\d–-]+)?$/i);
      if (!ay) continue;
      const author = extractFirstSurnameFromAuthorPhrase(ay[1]);
      const year = ay[2];
      if (!author) continue;
      const key = `ay:${normalizeSurname(author)}:${year}`;
      add({
        raw: `(${segment})`,
        kind: 'author-year',
        author,
        year,
        key,
      });
    }
  }

  // 2. Narrative citations: Smith (2021), Garcia and Lee (2020), Patel et al. (2022)
  const narrativeRegex = /\b([A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'-]{1,30})(?:\s+(?:et\s+al\.?|(?:and|&)\s+[A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'-]{1,30}))?\s*\(((?:19|20)\d{2})([a-z])?(?:,\s*pp?\.\s*[\d–-]+)?\)/g;
  for (const match of bodyText.matchAll(narrativeRegex)) {
    const candidate = match[1];
    const year = match[2];
    const norm = normalizeSurname(candidate);
    if (norm.length < 2 || NON_AUTHOR_WORDS.has(norm)) continue;
    const key = `ay:${norm}:${year}`;
    add({
      raw: match[0].trim(),
      kind: 'author-year',
      author: candidate,
      year,
      key,
    });
  }

  // 3. Numeric citations: [1], [2, 5], [3-5]
  const numericRegex = /\[(\d{1,3}(?:\s*[-–,]\s*\d{1,3})*)\]/g;
  for (const match of bodyText.matchAll(numericRegex)) {
    const inner = match[1];
    const tokens = inner.split(',').map(t => t.trim()).filter(Boolean);
    for (const token of tokens) {
      const range = token.match(/^(\d{1,3})\s*[-–]\s*(\d{1,3})$/);
      if (range) {
        const start = Number(range[1]);
        const end = Number(range[2]);
        if (start >= 1 && end >= start && end - start <= 20) {
          for (let n = start; n <= end; n++) {
            add({ raw: `[${n}]`, kind: 'numeric', number: n, key: `num:${n}` });
          }
        }
      } else {
        const n = Number(token);
        if (Number.isInteger(n) && n >= 1 && n <= 500) {
          add({ raw: `[${n}]`, kind: 'numeric', number: n, key: `num:${n}` });
        }
      }
    }
  }

  return Array.from(map.values());
}

function parseBibliographyEntry(raw: string, index: number): BibliographyEntry {
  const trimmed = raw.trim();
  const numMatch = trimmed.match(/^(?:\[(\d{1,3})\]|(\d{1,3})[.)])\s+/);
  const number = numMatch ? Number(numMatch[1] ?? numMatch[2]) : undefined;
  const withoutNum = stripReferencePrefix(trimmed);

  // Extract first author surname (e.g. "Smith, J. A. (2021)..." or "Garcia, M., & Lee, K. 2020...")
  let firstAuthor: string | undefined;
  const surnameComma = withoutNum.match(/^([A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F'-]{1,35})\s*,/);
  if (surnameComma && !NON_AUTHOR_WORDS.has(normalizeSurname(surnameComma[1]))) {
    firstAuthor = surnameComma[1];
  } else {
    // IEEE style: "J. A. Smith, ..." or "M. Garcia and K. Lee, ..."
    const initialSurname = withoutNum.match(/^(?:[A-Z]\.\s*)+([A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'-]{1,35})/);
    if (initialSurname && !NON_AUTHOR_WORDS.has(normalizeSurname(initialSurname[1]))) {
      firstAuthor = initialSurname[1];
    } else {
      const firstWord = withoutNum.match(/^([A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'-]{2,35})\b/);
      if (firstWord && !NON_AUTHOR_WORDS.has(normalizeSurname(firstWord[1]))) {
        firstAuthor = firstWord[1];
      }
    }
  }

  const yearMatch =
    withoutNum.match(/\(((?:19|20)\d{2})[a-z]?\)/) ??
    withoutNum.match(/\b((?:19|20)\d{2})[a-z]?\b/);
  const year = yearMatch?.[1];

  return {
    index,
    raw: trimmed,
    number,
    firstAuthor,
    year,
  };
}

/**
 * Splits a full manuscript into body text and bibliography entries when a
 * References / Bibliography / Works Cited section heading is present.
 */
export function extractBibliographyBlock(fullText: string): {
  bodyText: string;
  bibliographyEntries: BibliographyEntry[];
  hasHeading: boolean;
} {
  const lines = fullText.split(/\r?\n/);
  const headingIndex = lines.findIndex(line => {
    const cleaned = line.replace(/^#{1,4}\s+/, '').trim();
    return /^(?:references|bibliography|works\s+cited|reference\s+list|literature\s+cited)$/i.test(cleaned);
  });

  if (headingIndex < 0) {
    return { bodyText: fullText, bibliographyEntries: [], hasHeading: false };
  }

  const bodyText = lines.slice(0, headingIndex).join('\n').trim();
  const tailLines = lines.slice(headingIndex + 1);

  // Stop bibliography parsing if an Appendix heading follows References
  const appendixOffset = tailLines.findIndex(line => {
    const cleaned = line.replace(/^#{1,4}\s+/, '').trim();
    return /^appendi(?:x|ces)\b/i.test(cleaned);
  });
  const refLines = appendixOffset >= 0 ? tailLines.slice(0, appendixOffset) : tailLines;
  const rawBlock = refLines.join('\n').trim();

  if (!rawBlock) {
    return { bodyText, bibliographyEntries: [], hasHeading: true };
  }

  // Split by blank lines first; if that produces only 1 giant block with multiple lines, regroup wrapped entries
  let rawEntries = rawBlock
    .split(/\n{2,}/)
    .map(chunk => splitReferenceBlocks(chunk).map(block => block.replace(/\s+/g, ' ').trim()))
    .flat()
    .filter(chunk => chunk.length >= 8);

  if (rawEntries.length <= 1 && refLines.filter(l => l.trim().length >= 8).length > 1) {
    rawEntries = splitReferenceBlocks(rawBlock)
      .map(entry => entry.trim())
      .filter(entry => entry.length >= 8);
  }

  const bibliographyEntries = rawEntries.map((entry, idx) => parseBibliographyEntry(entry, idx + 1));
  return { bodyText, bibliographyEntries, hasHeading: true };
}

/**
 * Cross-checks in-text citations against bibliography entries deterministically.
 */
export function auditManuscriptReferences(
  bodyText: string,
  bibliographyEntries: BibliographyEntry[],
): ManuscriptReferenceAudit {
  const inTextCitations = extractInTextCitations(bodyText);
  const inTextOccurrenceCount = inTextCitations.reduce((sum, item) => sum + item.count, 0);

  const matched: MatchedCitation[] = [];
  const missingFromBibliography: InTextCitation[] = [];
  const usedBibIndices = new Set<number>();

  for (const citation of inTextCitations) {
    if (citation.kind === 'numeric' && citation.number != null) {
      const exact =
        bibliographyEntries.find(b => b.number === citation.number) ??
        bibliographyEntries.find(b => b.index === citation.number);
      if (exact) {
        matched.push({ citation, bibliography: exact });
        usedBibIndices.add(exact.index);
      } else {
        missingFromBibliography.push(citation);
      }
      continue;
    }

    const authorNorm = citation.author ? normalizeSurname(citation.author) : '';
    const exactMatch = bibliographyEntries.find(entry => {
      const entryNorm = entry.firstAuthor ? normalizeSurname(entry.firstAuthor) : '';
      const rawNorm = normalizeSurname(entry.raw);
      const authorMatches = (entryNorm && entryNorm === authorNorm) || (authorNorm.length >= 3 && rawNorm.includes(authorNorm));
      return authorMatches && (!citation.year || entry.year === citation.year);
    });

    if (exactMatch) {
      matched.push({ citation, bibliography: exactMatch });
      usedBibIndices.add(exactMatch.index);
      continue;
    }

    // Check if the same first author exists with a different publication year
    const authorOnlyMatch = bibliographyEntries.find(entry => {
      const entryNorm = entry.firstAuthor ? normalizeSurname(entry.firstAuthor) : '';
      return authorNorm.length >= 3 && entryNorm === authorNorm;
    });

    if (authorOnlyMatch && citation.year && authorOnlyMatch.year && authorOnlyMatch.year !== citation.year) {
      matched.push({
        citation,
        bibliography: authorOnlyMatch,
        yearMismatch: `In-text cites ${citation.year}, bibliography entry lists ${authorOnlyMatch.year}.`,
      });
      usedBibIndices.add(authorOnlyMatch.index);
    } else {
      missingFromBibliography.push(citation);
    }
  }

  const unusedReferences = bibliographyEntries.filter(entry => !usedBibIndices.has(entry.index));

  return {
    inTextCitations,
    inTextOccurrenceCount,
    bibliographyEntries,
    matched,
    missingFromBibliography,
    unusedReferences,
  };
}

/**
 * Compares user-supplied citation text against Crossref/DataCite report metadata
 * to surface publication year or author surname discrepancies deterministically.
 */
export function compareMetadataDiscrepancies(citationText: string, report: ReferenceReport): string[] {
  const discrepancies: string[] = [];
  const primarySignal = report.signals.find(
    signal =>
      (signal.source === 'Crossref' || signal.source === 'DataCite') &&
      (signal.state === 'found' || signal.label === 'Possible title match') &&
      signal.detail,
  );
  if (!primarySignal?.detail) return discrepancies;

  const citationYearMatch =
    citationText.match(/\(((?:19|20)\d{2})[a-z]?\)/) ?? citationText.match(/\b((?:19|20)\d{2})\b/);
  const recordYearMatch = primarySignal.detail.match(/\b((?:19|20)\d{2})\b/);
  if (citationYearMatch && recordYearMatch && citationYearMatch[1] !== recordYearMatch[1]) {
    discrepancies.push(
      `Year mismatch: citation lists ${citationYearMatch[1]}, while ${primarySignal.source} records ${recordYearMatch[1]}.`,
    );
  }

  // Compare first author surname when the record detail includes authors (Crossref/DataCite DOI hits)
  const detailSegments = primarySignal.detail.split('·').map(s => s.trim());
  if (detailSegments.length >= 3 && primarySignal.state === 'found') {
    const recordAuthorsNorm = normalizeSurname(detailSegments[1] ?? '');
    const parsed = parseBibliographyEntry(citationText, 1);
    const citedSurname = parsed.firstAuthor ? normalizeSurname(parsed.firstAuthor) : '';
    if (citedSurname.length >= 3 && recordAuthorsNorm.length >= 3 && !recordAuthorsNorm.includes(citedSurname)) {
      discrepancies.push(
        `Author mismatch: "${parsed.firstAuthor}" does not appear in the ${primarySignal.source} author list (${detailSegments[1]}).`,
      );
    }
  }

  return discrepancies;
}

// ─── Optional AI Citation Accuracy Analysis Helpers ───────────────────────────

/**
 * Isolates only sentences containing at least one in-text citation so
 * Citation Accuracy Analysis never sends uncited prose to the AI.
 */
export function extractCitedClaims(bodyText: string, sectionTitle?: string, limit = 15): CitedClaim[] {
  const claims: CitedClaim[] = [];
  const cleaned = bodyText.replace(/\r\n/g, '\n');
  const rawSentences = cleaned
    .split(/(?<=[.!?])\s+(?=[A-Z0-9(“"])|\n{2,}/)
    .map(s => s.replace(/\s+/g, ' ').trim())
    .filter(s => s.length >= 25 && s.length <= 650);

  for (const sentence of rawSentences) {
    const citations = extractInTextCitations(sentence);
    if (citations.length === 0) continue;
    claims.push({
      id: `claim-${claims.length + 1}`,
      sentence,
      sectionTitle,
      citations,
    });
    if (claims.length >= limit) break;
  }

  return claims;
}

/**
 * Retrieves passages from uploaded sources relevant to a cited claim.
 * Returns an empty array if no uploaded source plausibly matches the cited paper,
 * ensuring unavailable papers are marked `source-unavailable` rather than `contradicted`.
 */
export function matchClaimToSources(claim: CitedClaim, chunks: DocumentChunk[]): PassageMatch[] {
  if (chunks.length === 0) return [];

  const citedAuthors = claim.citations
    .map(c => (c.author ? normalizeSurname(c.author) : ''))
    .filter(a => a.length >= 3);
  const citedYears = claim.citations.map(c => c.year).filter((y): y is string => Boolean(y));

  // First check whether any uploaded source matches the cited author/year in title or body
  const candidateChunks =
    citedAuthors.length > 0
      ? chunks.filter(chunk => {
          const hay = normalizeSurname(`${chunk.sourceTitle} ${chunk.sectionTitle} ${chunk.text}`);
          const hasAuthor = citedAuthors.some(author => hay.includes(author));
          if (!hasAuthor) return false;
          if (citedYears.length === 0) return true;
          return citedYears.some(year => `${chunk.sourceTitle} ${chunk.text}`.includes(year)) || hasAuthor;
        })
      : chunks;

  if (candidateChunks.length === 0) {
    return [];
  }

  const retrieved = retrieveRelevantPassages(claim.sentence, candidateChunks, {
    limit: 2,
    minScore: 0.4,
  });

  if (retrieved.length > 0) return retrieved;

  // Fallback: if author matched the source title directly, still inspect top overlapping tokens
  const claimTokens = new Set(tokenizeForSearch(claim.sentence));
  const fallback = candidateChunks
    .map(chunk => {
      const overlap = tokenizeForSearch(chunk.text).filter(t => claimTokens.has(t)).length;
      return { chunk, score: overlap };
    })
    .filter(item => item.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);

  return fallback;
}

export function buildAccuracyCacheKey(manuscriptText: string, sourceFingerprints: string[]): string {
  const sortedSources = [...sourceFingerprints].sort().join('|');
  return `rw-citation-accuracy:${computeTextFingerprint(manuscriptText)}:${computeTextFingerprint(sortedSources)}`;
}

/**
 * Packs a small batch of claims (typically 1-3) + their retrieved source passages
 * into the existing Edge Function AI limits (question <= 2000, excerpt <= 10000).
 */
export function buildCitationAccuracyPrompt(batch: ClaimSourceMatch[]): {
  question: string;
  excerpt: string;
} {
  const question = [
    'Evaluate whether the retrieved passages from the user\'s uploaded source papers support each cited claim.',
    'For EVERY claimId below, respond with ONE line in this exact format:',
    'CLAIM_ID | VERDICT | BRIEF_RATIONALE',
    'Where VERDICT is strictly one of: SUPPORTED, PARTIALLY_SUPPORTED, CONTRADICTED, SOURCE_UNAVAILABLE.',
    'Never invent evidence beyond the provided excerpts. Use SOURCE_UNAVAILABLE if the excerpt does not address the claim.',
  ].join('\n').slice(0, 1950);

  const blocks: string[] = [];
  let charBudget = 9600;

  for (const item of batch) {
    const passageLines = item.passages
      .map((p, idx) => {
        const pageLabel =
          p.chunk.pageStart === p.chunk.pageEnd
            ? `p. ${p.chunk.pageStart}`
            : `pp. ${p.chunk.pageStart}–${p.chunk.pageEnd}`;
        return `  [P${idx + 1}] (${p.chunk.sourceTitle}, ${pageLabel}): ${p.chunk.text.slice(0, 900)}`;
      })
      .join('\n');

    const block = `CLAIM ${item.claim.id}: "${item.claim.sentence}"\nCITATIONS: ${item.claim.citations.map(c => c.raw).join(', ')}\nRETRIEVED PASSAGES:\n${passageLines || '  (none)'}\n`;
    if (block.length <= charBudget) {
      blocks.push(block);
      charBudget -= block.length;
    }
  }

  return {
    question,
    excerpt: blocks.join('\n').slice(0, 9800),
  };
}

export function parseCitationAccuracyResponse(
  answer: string,
  batch: ClaimSourceMatch[],
): CitationAccuracyResult[] {
  const lines = answer
    .split(/\r?\n/)
    .map(l => l.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter(Boolean);

  return batch.map(item => {
    const topPassage = item.passages[0];
    const supportingPassage = topPassage
      ? {
          sourceTitle: topPassage.chunk.sourceTitle,
          pageLabel:
            topPassage.chunk.pageStart === topPassage.chunk.pageEnd
              ? `p. ${topPassage.chunk.pageStart}`
              : `pp. ${topPassage.chunk.pageStart}–${topPassage.chunk.pageEnd}`,
          excerpt: topPassage.chunk.text.slice(0, 320),
        }
      : undefined;

    if (item.passages.length === 0) {
      return {
        claimId: item.claim.id,
        sentence: item.claim.sentence,
        citations: item.claim.citations.map(c => c.raw),
        verdict: 'source-unavailable',
        rationale: 'The cited source paper is not uploaded in your workspace, so accuracy could not be verified.',
      };
    }

    const matchedLine = lines.find(line =>
      line.toLowerCase().startsWith(`${item.claim.id.toLowerCase()} |`) ||
      line.toLowerCase().includes(`${item.claim.id.toLowerCase()}|`),
    );

    if (!matchedLine) {
      return {
        claimId: item.claim.id,
        sentence: item.claim.sentence,
        citations: item.claim.citations.map(c => c.raw),
        verdict: 'source-unavailable',
        rationale: 'The AI response did not include a clear evaluation for this claim. Inspect the supporting passage directly.',
        supportingPassage,
      };
    }

    const parts = matchedLine.split('|').map(p => p.trim());
    const rawVerdict = (parts[1] ?? '').toUpperCase().replace(/\s+/g, '_');
    const rationale = parts.slice(2).join(' | ').trim() || 'Review the supporting passage to confirm alignment.';

    let verdict: CitationAccuracyVerdict = 'source-unavailable';
    if (rawVerdict === 'SUPPORTED') verdict = 'supported';
    else if (rawVerdict === 'PARTIALLY_SUPPORTED' || rawVerdict === 'PARTIAL') verdict = 'partially-supported';
    else if (rawVerdict === 'CONTRADICTED' || rawVerdict === 'CONFLICTING') verdict = 'contradicted';
    else verdict = 'source-unavailable';

    return {
      claimId: item.claim.id,
      sentence: item.claim.sentence,
      citations: item.claim.citations.map(c => c.raw),
      verdict,
      rationale,
      supportingPassage,
    };
  });
}
