export type ParsedReference = { kind: 'url' | 'doi' | 'citation'; value: string; citation: string; href?: string };
export type ReferenceSignal = { source: string; state: 'found' | 'missing' | 'review' | 'unavailable'; label: string; detail?: string; href?: string };
export type ReferenceReport = { signals: ReferenceSignal[]; title?: string; suggestedUrl?: string };
export const REFERENCE_LIMIT = 250;

const LIST_MARKER_PREFIX = /^(?:\[(?:[A-Za-z]{1,8}[- ]?\d{1,4}[a-z]?|\d{1,3}[a-z]?)\]\s*|\d{1,3}[.)]\s+|[-•▪◦*]\s+)/;
const BRACKET_CODE_PREFIX = /^\[(?:[A-Za-z]{1,8}[- ]?\d{1,4}[a-z]?|\d{1,3}[a-z]?)\]\s*/;
const BIB_HEADING = /^(?:references|bibliography|works\s+cited|reference\s+list|literature\s+cited)$/i;
const PAGE_NUMBER_LINE = /^(?:page\s+\d{1,4}|\d{1,3})$/i;
const BARE_URL_OR_DOI_START = /^(?:https?:\/\/|www\.|10\.\d{4,9}\/)/i;
const CONTAINS_URL_OR_DOI = /(?:https?:\/\/|www\.|\b10\.\d{4,9}\/)/i;
const ENDS_WITH_URL_OR_DOI = /(?:https?:\/\/|www\.|\b10\.\d{4,9}\/)[^\s<>"'“”]*[.,;]?$/i;
const URL_TAIL_CONTINUATION = /^(?:retrieved|accessed|available\s+(?:at|from)|viewed|\(?(?:accessed|retrieved))\b/i;
const YEAR_TOKEN = /\b(?:19|20)\d{2}[a-z]?\b/;
const PAREN_YEAR = /\((?:19|20)\d{2}[a-z]?\)/;
const APA_SURNAME_INITIAL = /^[A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'-]{1,25}(?:\s+(?:de|del|de\s+la|van|von|der|den|la|le|da|dos|das)){0,2}\s*,\s*[A-Z]\./;
const APA_SURNAME_NAME = /^[A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'-]{1,25}(?:\s+(?:de|del|de\s+la|van|von|der|den|la|le|da|dos|das)){0,2}\s*,\s*[A-Z][a-z]+/;
const NARRATIVE_OR_ORG_AUTHOR_YEAR = /^[A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'-]{1,25}(?:\s+(?:et\s+al\.?|(?:&|and)\s+[A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'-]{1,25}))?\s*\.?\s*\((?:19|20)\d{2}[a-z]?\)/;
const IEEE_INITIALS_SURNAME = /^(?:[A-Z]\.\s*){1,3}[A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'-]{2,25},/;

function startsWithNewAuthorEntry(line: string): boolean {
  return (
    APA_SURNAME_INITIAL.test(line) ||
    (APA_SURNAME_NAME.test(line) && (YEAR_TOKEN.test(line) || /\s(?:&|and)\s/i.test(line))) ||
    NARRATIVE_OR_ORG_AUTHOR_YEAR.test(line) ||
    IEEE_INITIALS_SURNAME.test(line)
  );
}

function shouldJoinWrappedUrl(prev: string, next: string): boolean {
  const trailingUrl = prev.match(/(?:https?:\/\/|www\.)[^\s<>"'“”]+$/i)?.[0];
  if (!trailingUrl) return false;
  if (/^(?:https?:\/\/|www\.)/i.test(next) || LIST_MARKER_PREFIX.test(next)) return false;
  const isDoiRoot = /(?:dx\.)?doi\.org\/$/i.test(trailingUrl);
  if (/^10\.\d{4,9}\//i.test(next)) return isDoiRoot;
  const hasNonRootPath = /^(?:https?:\/\/|www\.)[^/\s]+\/.+/i.test(trailingUrl);
  if (!isDoiRoot && !hasNonRootPath) return false;
  if (/[-/_=?&%]$/.test(trailingUrl) && !startsWithNewAuthorEntry(next) && /^[^\s<>"'“”]+/.test(next)) {
    return true;
  }
  if (!/[.,;]$/.test(trailingUrl) && !/\s/.test(next) && (/[/?=#]/.test(next) || /\.(?:pdf|html?|php|aspx?|jsp)$/i.test(next))) {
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

    if (BIB_HEADING.test(line)) {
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
    const before = entries.length + duplicates;
    for (const [token] of urls) {
      try {
        const url = new URL(/^www\./i.test(token) ? `https://${trimEnding(token)}` : trimEnding(token));
        if (url.username || url.password) continue;
        if (/^(?:dx\.)?doi\.org$/i.test(url.hostname)) dois.push(decodeURIComponent(url.pathname.slice(1)));
        else {
          url.hash = '';
          add({ kind: 'url', value: url.href, citation, href: url.href });
        }
      } catch { /* Leave an unparseable row available for manual review. */ }
    }
    for (const token of dois) {
      const doi = trimEnding(token).toLowerCase();
      if (!/^10\.\d{4,9}\/[^\s?#]{1,300}$/i.test(doi)) continue;
      add({ kind: 'doi', value: doi, citation, href: `https://doi.org/${doi.split('/').map(encodeURIComponent).join('/')}` });
    }
    if (entries.length + duplicates === before) add({ kind: 'citation', value: citation, citation });
  }
  return { entries, duplicates };
}
