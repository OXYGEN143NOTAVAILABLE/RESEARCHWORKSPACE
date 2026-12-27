export type ParsedReference = { kind: 'url' | 'doi' | 'citation'; value: string; citation: string; href?: string };
export type ReferenceSignal = { source: string; state: 'found' | 'missing' | 'review' | 'unavailable'; label: string; detail?: string; href?: string };
export type ReferenceReport = { signals: ReferenceSignal[]; title?: string; suggestedUrl?: string };
export const REFERENCE_LIMIT = 25;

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
  for (const row of input.split(/\r?\n/)) {
    const citation = row.trim().replace(/^(?:[-•]\s+|\[\d+\]\s*|\d+[.)]\s+)/, '');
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
