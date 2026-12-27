import type { ParsedReference, ReferenceSignal, ReferenceReport } from './references';

const doiPattern = /^10\.\d{4,9}\/[^\s?#]{1,300}$/i;
const normalized = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const text = (value: unknown) => typeof value === 'string' ? value.trim().slice(0, 320) : '';
const doiUrl = (doi: string) => `https://doi.org/${doi.split('/').map(encodeURIComponent).join('/')}`;

async function lookup(url: URL, fetcher: typeof fetch) {
  const response = await fetcher(url, { redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(4500), headers: { Accept: 'application/json' } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Provider offline');
  return response.json();
}

function publicWebUrl(value: string) {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port ||
        !/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*$/i.test(url.hostname) ||
        /\.(?:local|localhost|internal|test|invalid|onion|example)$/i.test(url.hostname)) return null;
    url.hash = '';
    url.search = '';
    return url;
  } catch { return null; }
}

async function checkWebsite(url: URL, fetcher: typeof fetch): Promise<ReferenceSignal[]> {
  const dns = async (): Promise<ReferenceSignal> => {
    const source = 'Google Public DNS';
    try {
      const ask = (type: string) => lookup(new URL(`https://dns.google/resolve?name=${encodeURIComponent(url.hostname)}&type=${type}`), fetcher);
      const responses = await Promise.all([ask('A'), ask('AAAA')]);
      if (responses.some(data => data?.Status === 0 && data.Answer?.some((answer: { type: number }) => [1, 28].includes(answer.type)))) {
        return { source, state: 'found', label: 'Domain resolves', detail: 'DNS returned an address. This does not confirm the page loads.' };
      }
      if (responses.every(data => data?.Status === 3)) {
        return { source, state: 'missing', label: 'Domain not found', detail: 'Public DNS reports that this hostname does not exist.' };
      }
      if (responses.every(data => data?.Status === 0)) {
        return { source, state: 'review', label: 'No address found', detail: 'No IPv4 or IPv6 address was returned.' };
      }
    } catch { /* Report separately from a negative result. */ }
    return { source, state: 'unavailable', label: 'DNS check unavailable' };
  };
  const archive = async (): Promise<ReferenceSignal> => {
    const source = 'Wayback Machine';
    try {
      const query = new URL('https://archive.org/wayback/available');
      query.searchParams.set('url', url.href);
      const data = await lookup(query, fetcher);
      const snapshot = data?.archived_snapshots?.closest;
      if (snapshot?.available && /^2\d\d$/.test(snapshot.status) && /^\d{14}$/.test(snapshot.timestamp)) {
        const date = `${snapshot.timestamp.slice(0, 4)}-${snapshot.timestamp.slice(4, 6)}-${snapshot.timestamp.slice(6, 8)}`;
        return { source, state: 'found', label: 'Archived copy found', detail: `Snapshot: ${date}. An archived copy does not confirm current content.`, href: `https://web.archive.org/web/${snapshot.timestamp}/${url.href}` };
      }
      if (data?.archived_snapshots && typeof data.archived_snapshots === 'object') {
        return { source, state: 'review', label: 'No successful snapshot found', detail: 'Missing archive evidence does not mean the page is fake or empty.' };
      }
    } catch { /* Report separately from a negative result. */ }
    return { source, state: 'unavailable', label: 'Archive check unavailable' };
  };
  return Promise.all([dns(), archive()]);
}

async function checkDoi(doi: string, fetcher: typeof fetch): Promise<ReferenceReport> {
  const id = encodeURIComponent(doi);
  let incomplete = false;
  for (const source of ['Crossref', 'DataCite'] as const) {
    try {
      const data = await lookup(new URL(source === 'Crossref' ? `https://api.crossref.org/works/${id}` : `https://api.datacite.org/dois/${id}`), fetcher);
      if (data === null) continue;
      const item = source === 'Crossref' ? data.message : data.data?.attributes;
      if (String(item?.DOI ?? item?.doi).toLowerCase() !== doi.toLowerCase()) { incomplete = true; continue; }
      const title = text(source === 'Crossref' ? item.title?.[0] : item.titles?.[0]?.title);
      const publisher = text(item.publisher?.name ?? item.publisher);
      const year = Number(source === 'Crossref' ? item.issued?.['date-parts']?.[0]?.[0] : item.publicationYear);
      const authors = (Array.isArray(item.author) ? item.author : Array.isArray(item.creators) ? item.creators : []).slice(0, 3)
        .map((author: { given?: string; family?: string; name?: string }) => text(author?.name ?? [author?.given, author?.family].filter(Boolean).join(' '))).filter(Boolean).join(', ');
      const updates = Array.isArray(item['update-to']) ? item['update-to'] : [];
      const hasRetraction = updates.some((update: { type?: string }) => update?.type === 'retraction');
      const signals: ReferenceSignal[] = [{
        source, state: 'found', label: 'DOI registration found', href: doiUrl(doi),
        detail: [title, authors, publisher, year > 0 ? String(year) : ''].filter(Boolean).join(' · '),
      }];
      if (hasRetraction) signals.push({ source, state: 'review', label: 'Record marks this work as a retraction notice', detail: 'Read the linked record and check which work it refers to.' });
      return { signals, title };
    } catch { incomplete = true; }
  }
  return { signals: [{ source: 'Crossref / DataCite', state: incomplete ? 'unavailable' : 'review', label: incomplete ? 'DOI lookup incomplete' : 'DOI not found in these registries', detail: 'This does not rule out registration with another agency.' }] };
}

async function suggestCitation(citation: string, fetcher: typeof fetch): Promise<ReferenceReport> {
  const source = 'Crossref';
  try {
    const url = new URL('https://api.crossref.org/works');
    url.search = new URLSearchParams({ 'query.bibliographic': citation, rows: '3', select: 'DOI,title,issued,publisher' }).toString();
    const data = await lookup(url, fetcher);
    const words = normalized(citation);
    const candidates = data?.message?.items;
    if (!Array.isArray(candidates)) throw new Error('Invalid response');
    const matches = candidates.filter(item => {
      const title = normalized(text(item?.title?.[0]));
      return title.length >= 12 && ` ${words} `.includes(` ${title} `) && doiPattern.test(item?.DOI ?? '');
    });
    if (matches.length === 1) {
      const match = matches[0];
      const suggestedUrl = doiUrl(match.DOI);
      return { title: text(match.title[0]), suggestedUrl, signals: [{
        source, state: 'review', label: 'Possible title match', href: suggestedUrl,
        detail: [text(match.title[0]), text(match.publisher), match.issued?.['date-parts']?.[0]?.[0], 'Compare author and year before using this result.'].filter(Boolean).join(' · '),
      }] };
    }
    return { signals: [{ source, state: 'review', label: matches.length > 1 ? 'Multiple possible title matches' : 'No clear title match', detail: 'Add a DOI or public URL to check a specific record.' }] };
  } catch {
    return { signals: [{ source, state: 'unavailable', label: 'Citation search unavailable' }] };
  }
}

export async function checkReference(input: unknown, fetcher: typeof fetch = fetch): Promise<ReferenceReport> {
  const entry = input as { kind?: unknown; value?: unknown } | null;
  const value = typeof entry?.value === 'string' && entry.value.length <= 1800 ? entry.value.trim() : '';
  if (entry?.kind === 'doi' && doiPattern.test(value)) return checkDoi(value, fetcher);
  if (entry?.kind === 'url') {
    const url = publicWebUrl(value);
    if (url) return { signals: await checkWebsite(url, fetcher) };
  }
  if (entry?.kind === 'citation' && value.length >= 12) return suggestCitation(value.slice(0, 500), fetcher);
  return { signals: [{ source: 'Input', state: 'review', label: 'Not a supported public reference', detail: 'Enter a DOI, a public HTTP(S) link, or a full citation.' }] };
}

export function checkReferences(entries: ParsedReference[], signal: AbortSignal) {
  return Promise.all(entries.map(({ kind, value }) => checkReference({ kind, value: kind === 'citation' ? value.slice(0, 500) : value }, (url, options) => {
    signal.throwIfAborted();
    const deadline = options?.signal;
    return fetch(url, { ...options, signal: deadline ? AbortSignal.any([signal, deadline]) : signal });
  })));
}
