export type DetectedSectionType =
  | 'front-matter'
  | 'proposal'
  | 'chapter'
  | 'imrad'
  | 'references'
  | 'appendix'
  | 'custom';

export type DetectedDocumentPattern =
  | 'five-chapter'
  | 'three-chapter'
  | 'imrad'
  | 'custom';

export interface ExtractedHeadingHint {
  text: string;
  level: 1 | 2 | 3;
}

export interface ExtractedPage {
  pageNumber: number;
  text: string;
  headings?: ExtractedHeadingHint[];
}

export interface DetectedSection {
  id: string;
  title: string;
  sectionType: DetectedSectionType;
  headingLevel: 1 | 2 | 3;
  content: string;
  startPage: number;
  endPage: number;
  included: boolean;
  confidence: 'high' | 'medium' | 'low';
}

export interface DocumentChunk {
  id: string;
  sourceId: string;
  sourceTitle: string;
  sectionTitle: string;
  pageStart: number;
  pageEnd: number;
  chunkIndex: number;
  text: string;
}

export interface ScannedAssessment {
  isLikelyScanned: boolean;
  averageCharsPerPage: number;
  emptyPageRatio: number;
  warning?: string;
}

export interface ExtractedDocument {
  fingerprint: string;
  fileName: string;
  fileType: 'PDF' | 'DOCX' | 'PPTX' | 'TEXT';
  documentTitle: string;
  pageCount: number;
  wordCount: number;
  isLikelyScanned: boolean;
  scannedWarning?: string;
  detectedPattern: DetectedDocumentPattern;
  pages: ExtractedPage[];
  sections: DetectedSection[];
  chunks: DocumentChunk[];
  extractedAt: string;
}

export interface PassageMatch {
  chunk: DocumentChunk;
  score: number;
}

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'being', 'by', 'can', 'could',
  'did', 'do', 'does', 'for', 'from', 'had', 'has', 'have', 'he', 'her', 'here',
  'him', 'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'may', 'me',
  'might', 'more', 'most', 'must', 'my', 'no', 'not', 'of', 'on', 'or', 'our',
  'out', 'over', 'said', 'she', 'should', 'so', 'some', 'such', 'than', 'that',
  'the', 'their', 'them', 'then', 'there', 'these', 'they', 'this', 'those',
  'through', 'to', 'too', 'under', 'up', 'us', 'very', 'was', 'we', 'were',
  'what', 'when', 'where', 'which', 'while', 'who', 'why', 'will', 'with', 'would',
  'you', 'your',
]);

export async function computeArrayBufferFingerprint(buffer: ArrayBuffer): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    // Deterministic fallback hash if SubtleCrypto is unavailable
    const bytes = new Uint8Array(buffer);
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < bytes.length; i++) {
      h1 = Math.imul(h1 ^ bytes[i], 0x01000193);
      h2 = Math.imul(h2 ^ bytes[i], 0x85ebca6b);
    }
    return `fnv-${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}-${bytes.length}`;
  }
  const digest = await subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

export function computeTextFingerprint(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < bytes.length; i++) {
    h1 = Math.imul(h1 ^ bytes[i], 0x01000193);
    h2 = Math.imul(h2 ^ bytes[i], 0x85ebca6b);
  }
  return `txt-${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}-${bytes.length}`;
}

export function assessScannedLikelihood(pages: ExtractedPage[]): ScannedAssessment {
  if (!pages.length) {
    return {
      isLikelyScanned: true,
      averageCharsPerPage: 0,
      emptyPageRatio: 1,
      warning: 'No selectable text was found in this document. If this is a scanned PDF, run OCR before extracting chapters or add sections manually.',
    };
  }
  const lengths = pages.map(page => page.text.replace(/\s+/g, '').length);
  const totalChars = lengths.reduce((sum, len) => sum + len, 0);
  const averageCharsPerPage = Math.round(totalChars / pages.length);
  const emptyPages = lengths.filter(len => len < 35).length;
  const emptyPageRatio = emptyPages / pages.length;

  const isLikelyScanned =
    totalChars < 60 ||
    (pages.length >= 2 && averageCharsPerPage < 60 && emptyPageRatio >= 0.65);

  return {
    isLikelyScanned,
    averageCharsPerPage,
    emptyPageRatio,
    warning: isLikelyScanned
      ? `Very little selectable text was detected (${averageCharsPerPage} characters/page across ${pages.length} ${pages.length === 1 ? 'page' : 'pages'}). This file may be a scanned PDF requiring OCR. Your original file is untouched—you can still keep it as the imported baseline or create sections manually.`
      : undefined,
  };
}

interface HeadingClassification {
  sectionType: DetectedSectionType;
  level: 1 | 2 | 3;
  normalizedTitle: string;
  chapterNumber?: number;
  imradKey?: string;
  confidence: 'high' | 'medium';
}

const ROMAN_MAP: Record<string, number> = {
  I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10,
};

const WORD_NUM_MAP: Record<string, number> = {
  ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5, SIX: 6, SEVEN: 7, EIGHT: 8, NINE: 9, TEN: 10,
};

function parseChapterNumberToken(rawToken: string): number | undefined {
  const token = rawToken.toUpperCase();
  if (/^\d+$/.test(token)) return Number(token);
  return ROMAN_MAP[token] ?? WORD_NUM_MAP[token];
}

function cleanHeadingText(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/(?:\.{2,}|…+)\s*[ivxlcdm\d]{1,5}\s*$/i, '')
    .trim();
}

function looksLikeTocLine(raw: string): boolean {
  const trimmed = raw.trim();
  return (
    /(?:\.{2,}|…+)\s*[ivxlcdm\d]{1,5}\s*$/i.test(trimmed) ||
    /\s{3,}[ivxlcdm\d]{1,5}\s*$/i.test(trimmed)
  );
}

function isLikelyTocPage(page: ExtractedPage): boolean {
  const lines = page.text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length === 0) return false;
  const hasTocHeading = lines.slice(0, 5).some(l => /^(?:table\s+of\s+contents|contents)$/i.test(l));
  const tocLineCount = lines.filter(looksLikeTocLine).length;
  const trailingPageNumLines = lines.filter(l => /\s+\d{1,3}$/.test(l) && l.length >= 6 && l.length <= 130).length;
  if (hasTocHeading && (tocLineCount >= 2 || trailingPageNumLines >= 2)) return true;
  if (tocLineCount >= 4) return true;
  return false;
}

const CHAPTER_PROSE_START = /^(?:discusses|presents|describes|explains|reviews|examines|provides|focuses|outlines|details|summarizes|investigates|analyzes|shows|demonstrates|highlights|addresses|covers|is|are|was|were|has|have|had|will|would|can|could|also|includes|states|reports|contains)\b/i;

export function classifyAcademicHeading(
  rawLine: string,
  hintLevel?: 1 | 2 | 3,
): HeadingClassification | null {
  const trimmed = rawLine.trim();
  if (!trimmed || trimmed.length < 3 || trimmed.length > 130) return null;
  if (looksLikeTocLine(trimmed)) return null;
  // Reject full sentences ending in period (unless numbered chapter/section title)
  if (/[.?!]$/.test(trimmed) && trimmed.split(/\s+/).length > 12) return null;

  const line = cleanHeadingText(trimmed);

  // 1. Explicit Chapter headings:
  //    - "Chapter 1", "CHAPTER II — Review of Literature"
  //    - "CHAPTER 1 THE PROBLEM AND ITS BACKGROUND" (space-separated)
  //    - "Chapter Two: Review of Literature" (word number)
  const chapterMatch = line.match(
    /^chapter\s+([1-9]\d?|[ivx]{1,4}|one|two|three|four|five|six|seven|eight|nine|ten)(?:(?:\s*[:\-–—.]\s*|\s+)(.+))?$/i,
  );
  if (chapterMatch) {
    const chapterNumber = parseChapterNumberToken(chapterMatch[1]);
    if (chapterNumber && chapterNumber >= 1 && chapterNumber <= 12) {
      const hasPunctSep = /^chapter\s+(?:[1-9]\d?|[ivx]{1,4}|one|two|three|four|five|six|seven|eight|nine|ten)\s*[:\-–—.]/i.test(line);
      const suffix = chapterMatch[2]?.trim();
      if (suffix) {
        const suffixWords = suffix.split(/\s+/).filter(Boolean).length;
        // Guard against prose sentences like "Chapter 1 discusses the background of the study."
        if (!hasPunctSep) {
          if (suffixWords > 14 || /[.?!]$/.test(suffix) || CHAPTER_PROSE_START.test(suffix)) {
            return null;
          }
        }
        return {
          sectionType: 'chapter',
          level: 1,
          normalizedTitle: `Chapter ${chapterNumber} — ${suffix}`,
          chapterNumber,
          confidence: 'high',
        };
      }
      return {
        sectionType: 'chapter',
        level: 1,
        normalizedTitle: `Chapter ${chapterNumber}`,
        chapterNumber,
        confidence: 'high',
      };
    }
  }

  // 2. References / Bibliography / Works Cited
  if (/^(?:(?:\d+\.?|[ivx]+\.?)\s+)?(?:references|bibliography|works\s+cited|literature\s+cited)$/i.test(line)) {
    return {
      sectionType: 'references',
      level: 1,
      normalizedTitle: 'References',
      imradKey: 'references',
      confidence: 'high',
    };
  }

  // 3. Appendices / Appendix A
  const appendixMatch = line.match(/^(?:(?:\d+\.?|[ivx]+\.?)\s+)?(appendi(?:x|ces)(?:\s+[a-z0-9]+)?(?:\s*[:\-–—.]\s*.+)?)$/i);
  if (appendixMatch) {
    return {
      sectionType: 'appendix',
      level: 1,
      normalizedTitle: appendixMatch[1].trim(),
      confidence: 'high',
    };
  }

  // 4. Proposal / Front Matter
  if (/^(?:research\s+proposal|thesis\s+proposal|project\s+proposal)$/i.test(line)) {
    return {
      sectionType: 'proposal',
      level: 1,
      normalizedTitle: line,
      confidence: 'high',
    };
  }

  if (/^(?:abstract|executive\s+summary|acknowledg(?:e)?ments?|dedication)$/i.test(line)) {
    return {
      sectionType: 'front-matter',
      level: 1,
      normalizedTitle: line.charAt(0).toUpperCase() + line.slice(1).toLowerCase(),
      imradKey: /^abstract$/i.test(line) ? 'abstract' : undefined,
      confidence: 'high',
    };
  }

  // 5. IMRaD & standard academic top-level headings (optional numeric/Roman prefix)
  const strippedPrefix = line.replace(/^(?:\d+(?:\.0)?\.?|[IVX]{1,4}\.?)\s+/, '');
  const imradPatterns: Array<{ regex: RegExp; key: string; label?: string }> = [
    { regex: /^(?:introduction|background(?:\s+of\s+the\s+study)?|the\s+problem\s+and\s+its\s+(?:background|setting))$/i, key: 'introduction' },
    { regex: /^(?:review\s+of\s+(?:related\s+)?literature(?:\s+and\s+studies)?|literature\s+review|related\s+work|theoretical\s+framework)$/i, key: 'literature' },
    { regex: /^(?:methods?|methodology|materials\s+and\s+methods|research\s+methodology|methodology\s+and\s+research\s+design|research\s+design(?:\s+and\s+methodology)?)$/i, key: 'methods' },
    { regex: /^(?:results?|findings|results\s+and\s+discussion|presentation,?\s+analysis,?\s+and\s+interpretation\s+of\s+data)$/i, key: 'results' },
    { regex: /^(?:discussion|analysis\s+and\s+discussion)$/i, key: 'discussion' },
    { regex: /^(?:conclusions?|summary\s+of\s+findings,?\s+conclusions?,?\s+and\s+recommendations?|summary,?\s+conclusions?,?\s+and\s+recommendations?|conclusions?\s+and\s+recommendations?|concluding\s+remarks)$/i, key: 'conclusion' },
  ];

  for (const candidate of imradPatterns) {
    if (candidate.regex.test(strippedPrefix)) {
      return {
        sectionType: 'imrad',
        level: 1,
        normalizedTitle: strippedPrefix,
        imradKey: candidate.key,
        confidence: 'high',
      };
    }
  }

  // 6. Explicit H1 heading hints from DOCX/PDF font-size analysis
  if (hintLevel === 1 && line.length <= 95 && !/^(?:table\s+of\s+contents|list\s+of\s+(?:tables|figures)|page\s+\d+|\d+)$/i.test(line)) {
    return {
      sectionType: 'custom',
      level: 1,
      normalizedTitle: line,
      confidence: 'medium',
    };
  }

  return null;
}

function inferDocumentTitle(pages: ExtractedPage[], fileName: string): string {
  const firstPage = pages[0];
  if (firstPage) {
    const firstHint = firstPage.headings?.find(h => h.level === 1 && h.text.trim().length >= 6);
    if (firstHint && !classifyAcademicHeading(firstHint.text)) {
      return cleanHeadingText(firstHint.text).slice(0, 140);
    }
    const candidateLines = firstPage.text
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(line => line.length >= 8 && line.length <= 130 && !/^(?:page\s+\d+|\d+|table\s+of\s+contents)$/i.test(line));
    const titleCandidate = candidateLines.find(line => !classifyAcademicHeading(line));
    if (titleCandidate) return cleanHeadingText(titleCandidate).slice(0, 140);
  }
  return fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Untitled Document';
}

function inferDocumentPattern(sections: DetectedSection[], classifications: HeadingClassification[]): DetectedDocumentPattern {
  const chapterNums = new Set(
    classifications
      .map(item => item.chapterNumber)
      .filter((num): num is number => typeof num === 'number'),
  );
  if (chapterNums.size >= 4 || chapterNums.has(4) || chapterNums.has(5)) {
    return 'five-chapter';
  }
  if (chapterNums.size >= 2 && chapterNums.size <= 3 && !chapterNums.has(4) && !chapterNums.has(5)) {
    return 'three-chapter';
  }
  const imradKeys = new Set(classifications.map(item => item.imradKey).filter(Boolean));
  if (
    imradKeys.has('introduction') &&
    (imradKeys.has('methods') || imradKeys.has('results') || imradKeys.has('discussion'))
  ) {
    return 'imrad';
  }
  if (sections.some(section => section.sectionType === 'proposal')) {
    return 'three-chapter';
  }
  return 'custom';
}

export function detectDocumentStructure(
  pages: ExtractedPage[],
  fileName: string,
): {
  documentTitle: string;
  detectedPattern: DetectedDocumentPattern;
  sections: DetectedSection[];
} {
  const documentTitle = inferDocumentTitle(pages, fileName);
  const sections: DetectedSection[] = [];
  const classifications: HeadingClassification[] = [];

  let activeSection: {
    title: string;
    sectionType: DetectedSectionType;
    headingLevel: 1 | 2 | 3;
    startPage: number;
    endPage: number;
    lines: string[];
    confidence: 'high' | 'medium' | 'low';
  } | null = null;

  const frontLines: string[] = [];
  let frontStartPage = 1;
  let frontEndPage = 1;

  for (const page of pages) {
    // Skip Table of Contents pages so listed entries never hijack real chapters later in the paper.
    if (isLikelyTocPage(page)) {
      continue;
    }

    const hintMap = new Map<string, 1 | 2 | 3>();
    for (const hint of page.headings ?? []) {
      const normalized = cleanHeadingText(hint.text).toLowerCase();
      if (normalized && !hintMap.has(normalized)) {
        hintMap.set(normalized, hint.level);
      }
    }

    const rawLines = page.text.split(/\r?\n/);
    for (let i = 0; i < rawLines.length; i++) {
      const rawLine = rawLines[i];
      const cleaned = cleanHeadingText(rawLine);
      const hintLevel = cleaned ? hintMap.get(cleaned.toLowerCase()) : undefined;
      let match = classifyAcademicHeading(rawLine, hintLevel);

      // Handle two-line chapter heading where "CHAPTER 1" is followed immediately by "INTRODUCTION" (or 2 short ALL-CAPS lines)
      if (
        match &&
        match.sectionType === 'chapter' &&
        match.chapterNumber &&
        /^chapter\s+(?:[1-9]\d?|[ivx]{1,4}|one|two|three|four|five|six|seven|eight|nine|ten)$/i.test(cleaned)
      ) {
        let nextIdx = i + 1;
        while (nextIdx < rawLines.length && !rawLines[nextIdx].trim()) nextIdx++;
        const nextLine = nextIdx < rawLines.length ? cleanHeadingText(rawLines[nextIdx]) : '';
        if (
          nextLine &&
          nextLine.length >= 3 &&
          nextLine.length <= 90 &&
          !classifyAcademicHeading(nextLine)?.chapterNumber &&
          !/[.?!]$/.test(nextLine)
        ) {
          let fullTitle = nextLine;
          i = nextIdx;
          if (/^[A-Z0-9\s,&:\-–—]+$/.test(nextLine) && nextLine.length <= 55) {
            let thirdIdx = nextIdx + 1;
            while (thirdIdx < rawLines.length && !rawLines[thirdIdx].trim()) thirdIdx++;
            const thirdLine = thirdIdx < rawLines.length ? cleanHeadingText(rawLines[thirdIdx]) : '';
            if (
              thirdLine &&
              thirdLine.length >= 3 &&
              thirdLine.length <= 55 &&
              /^[A-Z0-9\s,&:\-–—]+$/.test(thirdLine) &&
              !classifyAcademicHeading(thirdLine)
            ) {
              fullTitle = `${nextLine} ${thirdLine}`;
              i = thirdIdx;
            }
          }
          match = {
            ...match,
            normalizedTitle: `Chapter ${match.chapterNumber} — ${fullTitle}`,
          };
        }
      }

      if (match) {
        // Flush any preceding section
        if (activeSection) {
          sections.push({
            id: `detected-${sections.length + 1}`,
            title: activeSection.title,
            sectionType: activeSection.sectionType,
            headingLevel: activeSection.headingLevel,
            content: activeSection.lines.join('\n').trim(),
            startPage: activeSection.startPage,
            endPage: activeSection.endPage,
            included: true,
            confidence: activeSection.confidence,
          });
        } else if (frontLines.join('\n').trim().length >= 160) {
          sections.push({
            id: `detected-${sections.length + 1}`,
            title: 'Front Matter',
            sectionType: 'front-matter',
            headingLevel: 1,
            content: frontLines.join('\n').trim(),
            startPage: frontStartPage,
            endPage: frontEndPage,
            included: false,
            confidence: 'low',
          });
        }

        classifications.push(match);
        activeSection = {
          title: match.normalizedTitle,
          sectionType: match.sectionType,
          headingLevel: match.level,
          startPage: page.pageNumber,
          endPage: page.pageNumber,
          lines: [],
          confidence: match.confidence,
        };
      } else if (activeSection) {
        activeSection.lines.push(rawLine);
        activeSection.endPage = page.pageNumber;
      } else {
        if (!frontLines.length) frontStartPage = page.pageNumber;
        frontLines.push(rawLine);
        frontEndPage = page.pageNumber;
      }
    }
  }

  if (activeSection) {
    sections.push({
      id: `detected-${sections.length + 1}`,
      title: activeSection.title,
      sectionType: activeSection.sectionType,
      headingLevel: activeSection.headingLevel,
      content: activeSection.lines.join('\n').trim(),
      startPage: activeSection.startPage,
      endPage: activeSection.endPage,
      included: true,
      confidence: activeSection.confidence,
    });
  }

  // Drop empty/tiny duplicate chapter stubs (e.g. residual TOC lines) when a real body exists for the same chapter number.
  const chapterKeyForTitle = (title: string): number | undefined => {
    const m = title.match(/^chapter\s+([1-9]\d?|[ivx]{1,4}|one|two|three|four|five|six|seven|eight|nine|ten)\b/i);
    return m ? parseChapterNumberToken(m[1]) : undefined;
  };
  const substantiveChapters = new Set<number>();
  for (const s of sections) {
    const num = chapterKeyForTitle(s.title);
    if (num && s.content.trim().length >= 80) substantiveChapters.add(num);
  }
  const deduped = sections.filter(s => {
    const num = chapterKeyForTitle(s.title);
    if (num && substantiveChapters.has(num) && s.content.trim().length < 80) return false;
    return true;
  });

  // Drop empty heading stubs only if there are other substantive sections
  const nonEmpty = deduped.filter(section => section.content.trim().length > 0);
  const finalSections = nonEmpty.length > 0 ? nonEmpty : deduped;

  // Never invent missing sections — if nothing matched, keep as a single reviewable section
  if (finalSections.length === 0) {
    const allText = pages.map(p => p.text.trim()).filter(Boolean).join('\n\n');
    if (allText) {
      finalSections.push({
        id: 'detected-1',
        title: documentTitle || 'Full Document',
        sectionType: 'custom',
        headingLevel: 1,
        content: allText,
        startPage: pages[0]?.pageNumber ?? 1,
        endPage: pages[pages.length - 1]?.pageNumber ?? 1,
        included: true,
        confidence: 'low',
      });
    }
  }

  // Re-index clean IDs
  const normalizedSections = finalSections.map((section, index) => ({
    ...section,
    id: `detected-${index + 1}`,
  }));

  return {
    documentTitle,
    detectedPattern: inferDocumentPattern(normalizedSections, classifications),
    sections: normalizedSections,
  };
}

// ─── Manual section review operations ─────────────────────────────────────────

export function mergeSections(sections: DetectedSection[], firstIndex: number, secondIndex: number): DetectedSection[] {
  const low = Math.min(firstIndex, secondIndex);
  const high = Math.max(firstIndex, secondIndex);
  if (low < 0 || high >= sections.length || low === high) return sections;

  const first = sections[low];
  const second = sections[high];
  const merged: DetectedSection = {
    ...first,
    content: [first.content.trim(), second.title, second.content.trim()].filter(Boolean).join('\n\n'),
    startPage: Math.min(first.startPage, second.startPage),
    endPage: Math.max(first.endPage, second.endPage),
    included: first.included || second.included,
  };
  return sections.flatMap((section, index) => {
    if (index === low) return [merged];
    if (index === high) return [];
    return [section];
  });
}

export function splitSectionAtParagraph(
  sections: DetectedSection[],
  sectionId: string,
  paragraphIndex: number,
  newTitle?: string,
): DetectedSection[] {
  const targetIndex = sections.findIndex(s => s.id === sectionId);
  if (targetIndex === -1) return sections;
  const target = sections[targetIndex];
  const paragraphs = target.content.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
  if (paragraphIndex <= 0 || paragraphIndex >= paragraphs.length) return sections;

  const firstHalf = paragraphs.slice(0, paragraphIndex).join('\n\n');
  const secondHalf = paragraphs.slice(paragraphIndex).join('\n\n');
  const ratio = firstHalf.length / Math.max(1, target.content.length);
  const pageSpan = Math.max(0, target.endPage - target.startPage);
  const splitPage = Math.min(target.endPage, target.startPage + Math.round(pageSpan * ratio));

  const first: DetectedSection = {
    ...target,
    content: firstHalf,
    endPage: splitPage,
  };
  const second: DetectedSection = {
    id: `${target.id}-split-${Date.now().toString(36)}`,
    title: (newTitle?.trim() || paragraphs[paragraphIndex].slice(0, 70) || `${target.title} (Part 2)`),
    sectionType: target.sectionType,
    headingLevel: target.headingLevel,
    content: secondHalf,
    startPage: splitPage,
    endPage: target.endPage,
    included: target.included,
    confidence: 'medium',
  };

  return [
    ...sections.slice(0, targetIndex),
    first,
    second,
    ...sections.slice(targetIndex + 1),
  ];
}

export function reorderSections<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items;
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export function renameSection(sections: DetectedSection[], sectionId: string, title: string): DetectedSection[] {
  const cleaned = title.trim();
  if (!cleaned) return sections;
  return sections.map(section => section.id === sectionId ? { ...section, title: cleaned } : section);
}

export function changeSectionType(
  sections: DetectedSection[],
  sectionId: string,
  sectionType: DetectedSectionType,
): DetectedSection[] {
  return sections.map(section => section.id === sectionId ? { ...section, sectionType } : section);
}

// ─── Shared Chunking & BM25 Passage Retrieval ─────────────────────────────────

export function tokenizeForSearch(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .filter(token => token.length >= 2 && !STOPWORDS.has(token));
}

export function buildDocumentChunks(
  sourceId: string,
  sourceTitle: string,
  inputs: Array<{ sectionTitle: string; text: string; pageStart: number; pageEnd: number }>,
  chunkSize = 900,
  overlap = 140,
): DocumentChunk[] {
  const chunks: DocumentChunk[] = [];
  let globalIndex = 0;

  for (const input of inputs) {
    const clean = input.text.replace(/\r\n/g, '\n').trim();
    if (!clean) continue;

    if (clean.length <= chunkSize) {
      chunks.push({
        id: `${sourceId}:chunk:${globalIndex}`,
        sourceId,
        sourceTitle,
        sectionTitle: input.sectionTitle,
        pageStart: input.pageStart,
        pageEnd: input.pageEnd,
        chunkIndex: globalIndex++,
        text: clean,
      });
      continue;
    }

    const paragraphs = clean.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
    let buffer = '';
    const pageSpan = Math.max(0, input.pageEnd - input.pageStart);
    let processedChars = 0;

    const flush = (chunkText: string, endOffset: number) => {
      const startRatio = Math.max(0, (endOffset - chunkText.length) / Math.max(1, clean.length));
      const endRatio = Math.min(1, endOffset / Math.max(1, clean.length));
      const pStart = input.pageStart + Math.floor(pageSpan * startRatio);
      const pEnd = Math.max(pStart, input.pageStart + Math.ceil(pageSpan * endRatio));
      chunks.push({
        id: `${sourceId}:chunk:${globalIndex}`,
        sourceId,
        sourceTitle,
        sectionTitle: input.sectionTitle,
        pageStart: pStart,
        pageEnd: Math.min(input.pageEnd, pEnd),
        chunkIndex: globalIndex++,
        text: chunkText.trim(),
      });
    };

    for (const para of paragraphs) {
      if (para.length > chunkSize) {
        if (buffer.trim()) {
          flush(buffer, processedChars);
          buffer = '';
        }
        // Slice oversized single paragraph by sentences/windows
        for (let start = 0; start < para.length; start += Math.max(200, chunkSize - overlap)) {
          const piece = para.slice(start, start + chunkSize);
          flush(piece, processedChars + start + piece.length);
        }
        processedChars += para.length + 2;
        continue;
      }

      if (buffer.length + para.length + 2 > chunkSize && buffer.trim()) {
        flush(buffer, processedChars);
        const tail = overlap > 0 ? buffer.slice(-overlap).trim() : '';
        buffer = tail ? `${tail}\n\n${para}` : para;
      } else {
        buffer = buffer ? `${buffer}\n\n${para}` : para;
      }
      processedChars += para.length + 2;
    }

    if (buffer.trim()) {
      flush(buffer, clean.length);
    }
  }

  return chunks;
}

export function retrieveRelevantPassages(
  query: string,
  chunks: DocumentChunk[],
  options: { limit?: number; minScore?: number } = {},
): PassageMatch[] {
  const limit = options.limit ?? 6;
  const minScore = options.minScore ?? 0.05;
  if (!chunks.length) return [];

  const queryTokens = tokenizeForSearch(query);
  if (!queryTokens.length) {
    return chunks.slice(0, limit).map(chunk => ({ chunk, score: 0.1 }));
  }

  const normalizedQuery = query.toLowerCase().replace(/\s+/g, ' ').trim();
  const tokenizedDocs = chunks.map(chunk => {
    const combined = `${chunk.sourceTitle} ${chunk.sectionTitle} ${chunk.text}`;
    const tokens = tokenizeForSearch(combined);
    const freq = new Map<string, number>();
    for (const token of tokens) {
      freq.set(token, (freq.get(token) ?? 0) + 1);
    }
    return { chunk, tokens, freq, length: tokens.length || 1 };
  });

  const avgLen = tokenizedDocs.reduce((sum, doc) => sum + doc.length, 0) / tokenizedDocs.length;
  const docCount = tokenizedDocs.length;
  const df = new Map<string, number>();
  for (const token of new Set(queryTokens)) {
    let count = 0;
    for (const doc of tokenizedDocs) {
      if (doc.freq.has(token)) count++;
    }
    df.set(token, count);
  }

  const k1 = 1.5;
  const b = 0.75;
  const matches: PassageMatch[] = [];

  for (const doc of tokenizedDocs) {
    let score = 0;
    for (const term of queryTokens) {
      const tf = doc.freq.get(term) ?? 0;
      if (!tf) continue;
      const n = df.get(term) ?? 0;
      const idf = Math.log(1 + (docCount - n + 0.5) / (n + 0.5));
      score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (doc.length / Math.max(1, avgLen)))));
    }
    // Boost exact phrase matches
    if (normalizedQuery.length >= 6 && doc.chunk.text.toLowerCase().includes(normalizedQuery)) {
      score += 2.5;
    }
    if (score >= minScore) {
      matches.push({ chunk: doc.chunk, score });
    }
  }

  return matches
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function buildExtractedDocument(input: {
  fingerprint: string;
  fileName: string;
  fileType: ExtractedDocument['fileType'];
  pages: ExtractedPage[];
}): ExtractedDocument {
  const scanned = assessScannedLikelihood(input.pages);
  const { documentTitle, detectedPattern, sections } = detectDocumentStructure(input.pages, input.fileName);
  const wordCount = input.pages
    .map(p => p.text.trim().split(/\s+/).filter(Boolean).length)
    .reduce((sum, count) => sum + count, 0);

  const chunkInputs = sections.length > 0
    ? sections.map(section => ({
        sectionTitle: section.title,
        text: section.content,
        pageStart: section.startPage,
        pageEnd: section.endPage,
      }))
    : input.pages.map(page => ({
        sectionTitle: `Page ${page.pageNumber}`,
        text: page.text,
        pageStart: page.pageNumber,
        pageEnd: page.pageNumber,
      }));

  const chunks = buildDocumentChunks(input.fingerprint, documentTitle, chunkInputs);

  return {
    fingerprint: input.fingerprint,
    fileName: input.fileName,
    fileType: input.fileType,
    documentTitle,
    pageCount: input.pages.length,
    wordCount,
    isLikelyScanned: scanned.isLikelyScanned,
    scannedWarning: scanned.warning,
    detectedPattern,
    pages: input.pages,
    sections,
    chunks,
    extractedAt: new Date().toISOString(),
  };
}
