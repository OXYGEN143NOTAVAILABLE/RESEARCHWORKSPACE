export type ReferenceMetadata = {
  title?: string;
  authors?: { family?: string; given?: string; full: string }[];
  authorCount?: number;
  year?: number;
  onlineYear?: number;
  printYear?: number;
  journal?: string;
  volume?: string;
  issue?: string;
  page?: string;
  publisher?: string;
  doi?: string;
};
export type ParsedReference = {
  kind: 'url' | 'doi' | 'citation';
  value: string;
  citation: string;
  href?: string;
  malformedDoi?: { raw: string; suggested?: string };
};
export type ReferenceSignal = { source: string; state: 'found' | 'missing' | 'review' | 'unavailable'; label: string; detail?: string; href?: string };
export type ReferenceReport = { signals: ReferenceSignal[]; title?: string; suggestedUrl?: string; metadata?: ReferenceMetadata };
export const REFERENCE_LIMIT = 250;

const LIST_MARKER_PREFIX = /^(?:\[(?:[A-Za-z]{1,8}[- ]?\d{1,4}[a-z]?|\d{1,3}[a-z]?)\]\s*|\d{1,3}[.)]\s+|[-•▪◦*]\s+)/;
const BRACKET_CODE_PREFIX = /^\[(?:[A-Za-z]{1,8}[- ]?\d{1,4}[a-z]?|\d{1,3}[a-z]?)\]\s*/;
const BIB_HEADING = /^(?:(?:chapter\s+[ivx\d]+[:.\s-]+)?(?:references|bibliography|works\s+cited|reference\s+list|literature\s+cited|related\s+literature|review\s+of\s+related\s+literature)|[ivx]+\.\s*references|clean\s+apa(?:\s+\d+(?:st|nd|rd|th))?(?:\s+edition)?\s+reference\s+list|rrl|source\s+verification\s+(?:section|notes).*|reference\s+audit.*|checked\s+duplications:.*|formatting\s+adjustments:.*)$/i;
const PAGE_NUMBER_LINE = /^(?:page\s+\d{1,4}|\d{1,3})$/i;
const BARE_URL_OR_DOI_START = /^(?:https?:\/\/|www\.|10\d?\.\d{4,9}\/)/i;
const CONTAINS_URL_OR_DOI = /(?:https?:\/\/|www\.|\b10\d?\.\d{4,9}\/)/i;
const ENDS_WITH_URL_OR_DOI = /(?:https?:\/\/|www\.|\b10\d?\.\d{4,9}\/)[^\s<>"'“”]*[.,;]?$/i;
const URL_TAIL_CONTINUATION = /^(?:retrieved|accessed|available\s+(?:at|from)|viewed|\(?(?:accessed|retrieved))\b/i;
const YEAR_TOKEN = /\b(?:19|20)\d{2}[a-z]?\b/;
const PAREN_YEAR = /\((?:19|20)\d{2}[a-z]?\)/;
const APA_SURNAME_INITIAL = /^[A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'-]{1,25}(?:\s+(?:de|del|de\s+la|van|von|der|den|la|le|da|dos|das)){0,2}\s*,\s*[A-Z]\./;
const APA_SURNAME_NAME = /^[A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'-]{1,25}(?:\s+(?:de|del|de\s+la|van|von|der|den|la|le|da|dos|das)){0,2}\s*,\s*[A-Z][a-z]+/;
const NARRATIVE_OR_ORG_AUTHOR_YEAR = /^[A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'&.-]+(?:\s+(?:[A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'&.-]*|of|for|and|the|on|in|to|&|et|al\.)){0,7}\.?\s*\((?:(?:19|20)\d{2}[a-z]?(?:[–-](?:19|20)\d{2})?|n\.d\.)\)/;
const IEEE_INITIALS_SURNAME = /^(?:[A-Z]\.\s*){1,3}[A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'-]{2,25},/;

const VALID_DOI_PATTERN = /^10\.\d{4,9}\/[^\s?#]{1,300}$/i;
const MALFORMED_DOI_PREFIX = /^10\d\.\d{4,9}\//i;

const TITLE_STOPWORDS = new Set([
  'with', 'from', 'that', 'this', 'into', 'over', 'under', 'their', 'about',
  'using', 'based', 'study', 'review', 'through', 'between', 'during', 'among',
  'toward', 'towards', 'within', 'without', 'after', 'before', 'where', 'when',
  'which', 'what', 'more', 'less', 'than', 'have', 'been', 'were', 'also',
  'only', 'such',
]);

const NON_AUTHOR_HEADINGS = new Set([
  'chapter', 'section', 'table', 'figure', 'fig', 'appendix', 'page', 'pages',
  'see', 'cf', 'eg', 'ie', 'january', 'february', 'march', 'april', 'may',
  'june', 'july', 'august', 'september', 'october', 'november', 'december',
  'in', 'on', 'at', 'for', 'from', 'since', 'between', 'during', 'year', 'years',
  'version', 'draft', 'study', 'results', 'data', 'model',
]);

function normalizeText(raw: string): string {
  return raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function startsWithNewAuthorEntry(line: string): boolean {
  return (
    APA_SURNAME_INITIAL.test(line) ||
    (APA_SURNAME_NAME.test(line) && (YEAR_TOKEN.test(line) || /\s(?:&|and)\s/i.test(line))) ||
    NARRATIVE_OR_ORG_AUTHOR_YEAR.test(line) ||
    IEEE_INITIALS_SURNAME.test(line)
  );
}

function isBibHeadingLine(line: string): boolean {
  return !CONTAINS_URL_OR_DOI.test(line) && !YEAR_TOKEN.test(line) && BIB_HEADING.test(line);
}

function shouldJoinWrappedUrl(prev: string, next: string): boolean {
  const trailingUrl = prev.match(/(?:https?:\/\/|www\.)[^\s<>"'“”]+$/i)?.[0];
  if (!trailingUrl) return false;
  if (/^(?:https?:\/\/|www\.)/i.test(next) || LIST_MARKER_PREFIX.test(next)) return false;
  const isDoiRoot = /(?:dx\.)?doi\.org\/$/i.test(trailingUrl);
  if (/^10\d?\.\d{4,9}\//i.test(next)) return isDoiRoot;
  const hasNonRootPath = /^(?:https?:\/\/|www\.)[^/\s]+\/.+/i.test(trailingUrl);
  if (!isDoiRoot && !hasNonRootPath) return false;

  const firstToken = next.split(/\s+/)[0] ?? '';
  const hasSpaces = /\s/.test(next);

  if (trailingUrl.endsWith('/')) {
    return (
      !hasSpaces ||
      /[/?=]/.test(firstToken) ||
      /\.(?:pdf|html?|php|aspx?|jsp)$/i.test(firstToken)
    );
  }

  if (/[-_=?&%]$/.test(trailingUrl) && !startsWithNewAuthorEntry(next)) {
    return (
      !hasSpaces ||
      /^[a-z0-9][^\s<>"'“”]*[/?=#_-][^\s<>"'“”]*/i.test(firstToken) ||
      !/^[A-Z]{2,}\b/.test(next)
    );
  }

  if (!/[.,;]$/.test(trailingUrl) && !hasSpaces && (/[/?=#]/.test(next) || /\.(?:pdf|html?|php|aspx?|jsp)$/i.test(next))) {
    return true;
  }
  return false;
}

function joinLines(prev: string, next: string): string {
  return shouldJoinWrappedUrl(prev, next) ? `${prev}${next}` : `${prev} ${next}`;
}

export function stripReferencePrefix(raw: string): string {
  return raw.trim().replace(LIST_MARKER_PREFIX, '').trim();
}

export function splitReferenceBlocks(input: string): string[] {
  const rawLines = input.split(/\r?\n/);
  const nonEmptyLines = rawLines.map(line => line.trim()).filter(Boolean);
  const markerCount = nonEmptyLines.filter(line => LIST_MARKER_PREFIX.test(line)).length;
  const hasBracketCode = nonEmptyLines.some(line => BRACKET_CODE_PREFIX.test(line));
  const hasListMarkers = markerCount >= 2 || hasBracketCode;

  const blocks: string[] = [];
  let current = '';
  let afterBlank = false;

  for (const rawLine of rawLines) {
    const line = rawLine.trim();
    if (!line) {
      if (current) {
        blocks.push(current);
        current = '';
      }
      afterBlank = true;
      continue;
    }

    if (isBibHeadingLine(line)) {
      if (current) {
        blocks.push(current);
        current = '';
      }
      afterBlank = true;
      continue;
    }

    if (PAGE_NUMBER_LINE.test(line)) {
      continue;
    }

    if (!current) {
      current = line;
      afterBlank = false;
      continue;
    }

    let startsNew = false;
    if (afterBlank) {
      startsNew = true;
    } else if (shouldJoinWrappedUrl(current, line)) {
      startsNew = false;
    } else if (LIST_MARKER_PREFIX.test(line)) {
      startsNew = true;
    } else if (CONTAINS_URL_OR_DOI.test(current) && CONTAINS_URL_OR_DOI.test(line)) {
      startsNew = true;
    } else if (BARE_URL_OR_DOI_START.test(line)) {
      startsNew =
        CONTAINS_URL_OR_DOI.test(current) ||
        !(YEAR_TOKEN.test(current) || (current.length >= 30 && current.includes('.')));
    } else if (ENDS_WITH_URL_OR_DOI.test(current) && !URL_TAIL_CONTINUATION.test(line)) {
      startsNew = true;
    } else if (/[.!?)"'”]$/.test(current) && (current.length >= 35 || YEAR_TOKEN.test(current))) {
      startsNew =
        startsWithNewAuthorEntry(line) ||
        (!hasListMarkers && PAREN_YEAR.test(current) && PAREN_YEAR.test(line));
    }

    afterBlank = false;
    if (startsNew) {
      blocks.push(current);
      current = line;
    } else {
      current = joinLines(current, line);
    }
  }

  if (current) blocks.push(current);
  return blocks;
}

function trimEnding(raw: string) {
  let value = raw.replace(/[.,;]+$/, '');
  while (value.endsWith(')') && value.split(')').length > value.split('(').length) value = value.slice(0, -1);
  return value.replace(/[.,;]+$/, '');
}

function buildMalformedDoi(raw: string): { raw: string; suggested?: string } {
  const cleaned = trimEnding(raw);
  const suggested = MALFORMED_DOI_PREFIX.test(cleaned)
    ? cleaned.replace(/^10\d\./, '10.').toLowerCase()
    : undefined;
  return suggested && VALID_DOI_PATTERN.test(suggested)
    ? { raw: cleaned, suggested }
    : { raw: cleaned };
}

export function parseReferences(input: string) {
  const entries: ParsedReference[] = [];
  const seen = new Set<string>();
  let duplicates = 0;
  function add(entry: ParsedReference) {
    const key = `${entry.kind}:${entry.kind === 'url' ? entry.value : entry.value.toLowerCase()}`;
    if (seen.has(key)) { duplicates++; return; }
    seen.add(key);
    entries.push(entry);
  }
  for (const block of splitReferenceBlocks(input)) {
    const citation = stripReferencePrefix(block);
    if (!citation) continue;
    const urls = Array.from(citation.matchAll(/(?:https?:\/\/|www\.)[^\s<>"'“”]+/gi));
    const withoutUrls = citation.replace(/(?:https?:\/\/|www\.)[^\s<>"'“”]+/gi, ' ');
    const dois = [...(withoutUrls.match(/\b10\.\d{4,9}\/[^\s<>"'“”]+/gi) ?? [])];
    const malformedDois = [...(withoutUrls.match(/\b10\d\.\d{4,9}\/[^\s<>"'“”]+/gi) ?? [])];
    const before = entries.length + duplicates;
    for (const [token] of urls) {
      try {
        const url = new URL(/^www\./i.test(token) ? `https://${trimEnding(token)}` : trimEnding(token));
        if (url.username || url.password) continue;
        if (/^(?:dx\.)?doi\.org$/i.test(url.hostname)) {
          const decoded = decodeURIComponent(url.pathname.slice(1));
          const cleaned = trimEnding(decoded);
          if (VALID_DOI_PATTERN.test(cleaned)) {
            dois.push(cleaned);
          } else if (cleaned) {
            malformedDois.push(cleaned);
          }
        } else {
          url.hash = '';
          add({ kind: 'url', value: url.href, citation, href: url.href });
        }
      } catch { /* Leave an unparseable row available for manual review. */ }
    }
    for (const token of dois) {
      const doi = trimEnding(token).toLowerCase();
      if (!VALID_DOI_PATTERN.test(doi)) continue;
      add({ kind: 'doi', value: doi, citation, href: `https://doi.org/${doi.split('/').map(encodeURIComponent).join('/')}` });
    }
    for (const token of malformedDois) {
      const malformedDoi = buildMalformedDoi(token);
      add({ kind: 'doi', value: malformedDoi.raw, citation, malformedDoi });
    }
    if (entries.length + duplicates === before) add({ kind: 'citation', value: citation, citation });
  }
  return { entries, duplicates };
}

function extractFirstAuthor(raw: string): string | undefined {
  const withoutNum = stripReferencePrefix(raw);
  const surnameComma = withoutNum.match(/^([A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F'-]{1,35})\s*,/);
  if (surnameComma && !NON_AUTHOR_HEADINGS.has(normalizeText(surnameComma[1]))) return surnameComma[1];
  const initialSurname = withoutNum.match(/^(?:[A-Z]\.\s*)+([A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'-]{1,35})/);
  if (initialSurname && !NON_AUTHOR_HEADINGS.has(normalizeText(initialSurname[1]))) return initialSurname[1];
  const firstWord = withoutNum.match(/^([A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'-]{2,35})\b/);
  if (firstWord && !NON_AUTHOR_HEADINGS.has(normalizeText(firstWord[1]))) return firstWord[1];
  return undefined;
}

/**
 * Compares user-supplied citation text against Crossref/DataCite report metadata
 * to surface title, year, author surname/initial/count, and volume/issue discrepancies.
 */
export function compareMetadataDiscrepancies(citationText: string, report: ReferenceReport): string[] {
  const discrepancies: string[] = [];
  const primarySignal = report.signals.find(
    signal =>
      (signal.source === 'Crossref' || signal.source === 'DataCite' || signal.source === 'OpenAlex') &&
      (signal.state === 'found' || signal.label === 'Possible title match') &&
      (signal.detail || report.metadata),
  );
  if (!primarySignal) return discrepancies;

  const source = primarySignal.source;
  const meta = report.metadata;

  // 1. Title mismatch on direct DOI lookup
  if (primarySignal.label === 'DOI registration found' && meta?.title) {
    const titleWords = meta.title
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(word => word.length >= 4 && !TITLE_STOPWORDS.has(word));
    const uniqueTitleWords = Array.from(new Set(titleWords));
    const citationWithoutUrls = citationText
      .replace(/(?:https?:\/\/|www\.)[^\s<>"'“”]+/gi, ' ')
      .replace(/\b10\d?\.\d{4,9}\/[^\s<>"'“”]+/gi, ' ')
      .trim();
    if (uniqueTitleWords.length >= 4 && citationWithoutUrls.length >= 35) {
      const citedWords = new Set(
        citationWithoutUrls
          .normalize('NFKD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter(Boolean),
      );
      const hits = uniqueTitleWords.filter(word => citedWords.has(word)).length;
      if (hits / uniqueTitleWords.length < 0.35) {
        discrepancies.push(`Title mismatch: DOI resolves to "${meta.title}", which does not match this citation.`);
      }
    }
  }

  // 2. Year check (OnlineFirst-aware when printYear/onlineYear are provided)
  const citationYearMatch =
    citationText.match(/\(((?:19|20)\d{2})[a-z]?\)/) ?? citationText.match(/\b((?:19|20)\d{2})\b/);
  const citationYear = citationYearMatch?.[1];
  if (citationYear) {
    if (meta) {
      const validYears = Array.from(
        new Set([meta.year, meta.onlineYear, meta.printYear].filter((y): y is number => typeof y === 'number' && y > 0).map(String)),
      );
      if (validYears.length > 0 && !validYears.includes(citationYear)) {
        discrepancies.push(
          `Year mismatch: citation lists ${citationYear}, while ${source} records ${meta.year ?? validYears[0]}.`,
        );
      }
    } else if (primarySignal.detail) {
      const recordYearMatch = primarySignal.detail.match(/\b((?:19|20)\d{2})\b/);
      if (recordYearMatch && citationYear !== recordYearMatch[1]) {
        discrepancies.push(
          `Year mismatch: citation lists ${citationYear}, while ${source} records ${recordYearMatch[1]}.`,
        );
      }
    }
  }

  // 3. Author checks (surname, initial, sole-vs-multi, incomplete count)
  const authorPrefix = stripReferencePrefix(citationText).match(
    /^(.+?)\s*\((?:(?:19|20)\d{2}[a-z]?|n\.d\.)\)/,
  )?.[1]?.trim();

  if (meta?.authors?.length) {
    const firstAuthorRaw = extractFirstAuthor(citationText);
    const firstAuthorNorm = firstAuthorRaw ? normalizeText(firstAuthorRaw) : '';
    const recordAuthorHay = meta.authors.map(a => normalizeText(a.family || a.full)).join(' ');

    if (firstAuthorNorm.length >= 3 && !recordAuthorHay.includes(firstAuthorNorm)) {
      discrepancies.push(
        `Author mismatch: "${firstAuthorRaw}" does not appear in the ${source} author list.`,
      );
    } else {
      const initialMatch = stripReferencePrefix(citationText).match(
        /^([A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'-]{1,30})\s*,\s*([A-Z])\./,
      );
      if (initialMatch) {
        const surnameNorm = normalizeText(initialMatch[1]);
        const citedInitial = normalizeText(initialMatch[2])[0];
        const matchedAuthor = meta.authors.find(
          a => a.family && normalizeText(a.family) === surnameNorm,
        ) ?? meta.authors[0];
        const recordInitial = matchedAuthor?.given ? normalizeText(matchedAuthor.given)[0] : '';
        if (citedInitial && recordInitial && citedInitial !== recordInitial) {
          discrepancies.push(
            `Author initial mismatch: citation lists "${initialMatch[1]}, ${initialMatch[2]}.", while ${source} records "${matchedAuthor.full}".`,
          );
        }
      }
    }

    if (authorPrefix) {
      if (meta.authorCount === 1 && /(?:\s&\s|\sand\s|\bet\s+al\.?)/i.test(authorPrefix)) {
        discrepancies.push(
          `Author count mismatch: citation lists multiple authors, while ${source} records 1 author (${meta.authors[0]?.full ?? 'sole author'}).`,
        );
      } else if (!/\bet\s+al\.?/i.test(authorPrefix) && meta.authorCount && meta.authorCount > 1) {
        const listedCount = authorPrefix.match(/[A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'-]{1,30}\s*,\s*[A-Z]\./g)?.length ?? 0;
        if (listedCount >= 2 && meta.authorCount > listedCount) {
          discrepancies.push(
            `Incomplete author list: citation lists ${listedCount} authors, while ${source} records ${meta.authorCount}.`,
          );
        }
      }
    }
  } else if (primarySignal.detail) {
    const detailSegments = primarySignal.detail.split('·').map(s => s.trim());
    if (detailSegments.length >= 3 && primarySignal.state === 'found') {
      const recordAuthorsNorm = normalizeText(detailSegments[1] ?? '');
      const firstAuthorRaw = extractFirstAuthor(citationText);
      const citedSurname = firstAuthorRaw ? normalizeText(firstAuthorRaw) : '';
      if (citedSurname.length >= 3 && recordAuthorsNorm.length >= 3 && !recordAuthorsNorm.includes(citedSurname)) {
        discrepancies.push(
          `Author mismatch: "${firstAuthorRaw}" does not appear in the ${source} author list (${detailSegments[1]}).`,
        );
      }
    }
  }

  // 4. Volume / issue mismatch
  if (meta?.volume && meta?.issue) {
    const volIssueMatches = Array.from(citationText.matchAll(/(?<!\d)(\d{1,4})\s*\((\d{1,4})\)/g));
    for (const match of volIssueMatches) {
      const citedVol = match[1];
      const citedIssue = match[2];
      if (/^(?:19|20)\d{2}$/.test(citedVol)) continue;
      if (citedVol === String(meta.volume) && citedIssue !== String(meta.issue)) {
        discrepancies.push(
          `Issue mismatch: citation lists ${citedVol}(${citedIssue}), while ${source} records ${meta.volume}(${meta.issue}).`,
        );
        break;
      }
    }
  }

  return discrepancies;
}

/**
 * Flags entries that likely cite the same work with slightly different formatting
 * or metadata (same first author + same publication year + overlapping title words,
 * or a short author-year stub alongside a full entry). Never merges different years.
 */
export function detectPossibleDuplicates(entries: ParsedReference[]): Map<number, number[]> {
  const map = new Map<number, Set<number>>();
  const link = (i: number, j: number) => {
    let a = map.get(i);
    if (!a) { a = new Set(); map.set(i, a); }
    a.add(j + 1);
    let b = map.get(j);
    if (!b) { b = new Set(); map.set(j, b); }
    b.add(i + 1);
  };

  const signatures = entries.map(entry => {
    const cleaned = stripReferencePrefix(entry.citation);
    const authorRaw = extractFirstAuthor(cleaned);
    const author = authorRaw ? normalizeText(authorRaw) : '';
    const year = cleaned.match(YEAR_TOKEN)?.[0]?.slice(0, 4) ?? '';
    const withoutUrls = cleaned
      .replace(/(?:https?:\/\/|www\.)[^\s<>"'“”]+/gi, ' ')
      .replace(/\b10\d?\.\d{4,9}\/[^\s<>"'“”]+/gi, ' ');
    const afterYear = withoutUrls.replace(/^.*?\((?:(?:19|20)\d{2}[a-z]?|n\.d\.)\)\.?\s*/i, '');
    const titleWords = Array.from(
      new Set(
        (afterYear === withoutUrls ? '' : afterYear)
          .normalize('NFKD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter(word => word.length >= 4 && !TITLE_STOPWORDS.has(word) && !/^\d+$/.test(word)),
      ),
    );
    return { author, year, titleWords, wordSet: new Set(titleWords) };
  });

  for (let i = 0; i < signatures.length; i++) {
    const a = signatures[i];
    if (a.author.length < 3 || !a.year) continue;
    for (let j = i + 1; j < signatures.length; j++) {
      const b = signatures[j];
      if (a.author !== b.author || a.year !== b.year) continue;
      if (a.titleWords.length >= 3 && b.titleWords.length >= 3) {
        let overlap = 0;
        for (const word of a.titleWords) {
          if (b.wordSet.has(word)) overlap++;
        }
        const minLen = Math.min(a.titleWords.length, b.titleWords.length);
        if (overlap >= 3 && overlap / minLen >= 0.55) {
          link(i, j);
        }
      } else if (
        (a.titleWords.length === 0 && b.titleWords.length >= 3) ||
        (b.titleWords.length === 0 && a.titleWords.length >= 3)
      ) {
        link(i, j);
      }
    }
  }

  const result = new Map<number, number[]>();
  for (const [idx, set] of map.entries()) {
    result.set(idx, Array.from(set).sort((x, y) => x - y));
  }
  return result;
}
