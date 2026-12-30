import type { ParsedReference, ReferenceMetadata, ReferenceSignal, ReferenceReport } from './references';

const doiPattern = /^10\.\d{4,9}\/[^\s?#]{1,300}$/i;
const yearPattern = /\b(?:19|20)\d{2}[a-z]?\b/;
const normalized = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const text = (value: unknown) => typeof value === 'string' ? value.trim().slice(0, 320) : '';
const doiUrl = (doi: string) => `https://doi.org/${doi.split('/').map(encodeURIComponent).join('/')}`;

function parseAuthors(rawAuthors: unknown): { authors: { family?: string; given?: string; full: string }[]; authorCount: number } {
  if (!Array.isArray(rawAuthors)) return { authors: [], authorCount: 0 };
  const authors: { family?: string; given?: string; full: string }[] = [];
  for (const author of rawAuthors.slice(0, 20) as { given?: string; family?: string; familyName?: string; givenName?: string; name?: string }[]) {
    const family = text(author?.family ?? author?.familyName) || undefined;
    const given = text(author?.given ?? author?.givenName) || undefined;
    const full = text(author?.name ?? [given, family].filter(Boolean).join(' '));
    if (full) authors.push({ family, given, full });
  }
  return { authors, authorCount: rawAuthors.length };
}

function formatAuthorsSummary(authors: { full: string }[], authorCount: number): string {
  const shown = authors.slice(0, 3).map(a => a.full).join(', ');
  if (!shown) return '';
  return authorCount > 3 ? `${shown} et al.` : shown;
}

function buildMetadata(source: 'Crossref' | 'DataCite', item: Record<string, any>, doi: string): ReferenceMetadata {
  const title = text(source === 'Crossref' ? item.title?.[0] : item.titles?.[0]?.title) || undefined;
  const publisher = text(item.publisher?.name ?? item.publisher) || undefined;
  const yearVal = Number(source === 'Crossref' ? item.issued?.['date-parts']?.[0]?.[0] : item.publicationYear);
  const onlineVal = Number(source === 'Crossref' ? item['published-online']?.['date-parts']?.[0]?.[0] : undefined);
  const printVal = Number(source === 'Crossref' ? item['published-print']?.['date-parts']?.[0]?.[0] : undefined);
  const { authors, authorCount } = parseAuthors(source === 'Crossref' ? item.author : item.creators);
  const journal = text(source === 'Crossref' ? item['container-title']?.[0] : item.container?.title) || undefined;
  const volume = text(source === 'Crossref' ? item.volume : item.container?.volume) || undefined;
  const issue = text(source === 'Crossref' ? item.issue : item.container?.issue) || undefined;
  const page = text(source === 'Crossref' ? item.page : undefined) || undefined;
  return {
    title,
    authors,
    authorCount: authorCount || undefined,
    year: yearVal > 0 ? yearVal : undefined,
    onlineYear: onlineVal > 0 ? onlineVal : undefined,
    printYear: printVal > 0 ? printVal : undefined,
    journal,
    volume,
    issue,
    page,
    publisher,
    doi,
  };
}

function safeHttpUrl(raw: string): string | undefined {
  try {
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}

function buildOpenAlexMetadata(item: Record<string, any>): { metadata: ReferenceMetadata; landingUrl?: string } {
  const title = text(item.display_name ?? item.title) || undefined;
  const rawAuthorships = Array.isArray(item.authorships) ? item.authorships : [];
  const authors: { family?: string; given?: string; full: string }[] = [];
  for (const entry of rawAuthorships.slice(0, 20)) {
    const full = text(entry?.author?.display_name);
    if (!full) continue;
    const parts = full.split(/\s+/).filter(Boolean);
    const family = parts.length > 0 ? parts[parts.length - 1] : undefined;
    const given = parts.length > 1 ? parts.slice(0, -1).join(' ') : undefined;
    authors.push({ family, given, full });
  }
  const rawDoi = text(item.doi);
  const doi = rawDoi ? rawDoi.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '').toLowerCase() : undefined;
  const yearVal = Number(item.publication_year);
  const journal = text(item.primary_location?.source?.display_name) || undefined;
  const volume = text(item.biblio?.volume) || undefined;
  const issue = text(item.biblio?.issue) || undefined;
  const page = [text(item.biblio?.first_page), text(item.biblio?.last_page)].filter(Boolean).join('-') || undefined;
  const landingUrl = safeHttpUrl(
    text(item.doi) || text(item.primary_location?.landing_page_url) || text(item.id),
  );
  return {
    metadata: {
      title,
      authors,
      authorCount: rawAuthorships.length || undefined,
      year: yearVal > 0 ? yearVal : undefined,
      journal,
      volume,
      issue,
      page,
      doi: doi && doiPattern.test(doi) ? doi : undefined,
    },
    landingUrl,
  };
}

function buildOpenAlexQuery(citation: string): string {
  const stripped = citation.replace(/^.*?\((?:(?:19|20)\d{2}[a-z]?|n\.d\.)\)\.?\s*/i, '').trim();
  return (stripped.length >= 16 ? stripped : citation).slice(0, 220);
}

function looksLikeShortStub(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length < 25) return true;
  // In-text style stubs like "Abragan et al. (2025)." or "Smith & Jones (2021)."
  if (trimmed.length < 55 && /^[A-Z\u00C0-\u017F][A-Za-z\u00C0-\u024F'&.,\s-]+\((?:(?:19|20)\d{2}[a-z]?|n\.d\.)\)\.?$/.test(trimmed)) {
    return true;
  }
  return false;
}

async function lookup(url: URL, fetcher: typeof fetch) {
  const response = await fetcher(url, { redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json' } });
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
      const metadata = buildMetadata(source, item, doi);
      const authorsSummary = metadata.authors ? formatAuthorsSummary(metadata.authors, metadata.authorCount ?? metadata.authors.length) : '';
      const updates = Array.isArray(item['update-to']) ? item['update-to'] : [];
      const hasRetraction = updates.some((update: { type?: string }) => update?.type === 'retraction');
      const signals: ReferenceSignal[] = [{
        source, state: 'found', label: 'DOI registration found', href: doiUrl(doi),
        detail: [metadata.title, authorsSummary, metadata.journal ?? metadata.publisher, metadata.year ? String(metadata.year) : ''].filter(Boolean).join(' · '),
      }];
      if (hasRetraction) signals.push({ source, state: 'review', label: 'Record marks this work as a retraction notice', detail: 'Read the linked record and check which work it refers to.' });
      return { signals, title: metadata.title, metadata };
    } catch { incomplete = true; }
  }
  try {
    const oaUrl = new URL(`https://api.openalex.org/works/https://doi.org/${doi.split('/').map(encodeURIComponent).join('/')}`);
    oaUrl.searchParams.set('select', 'id,doi,display_name,publication_year,authorships,primary_location,biblio');
    const data = await lookup(oaUrl, fetcher);
    if (data && typeof data === 'object') {
      const { metadata } = buildOpenAlexMetadata(data);
      if (metadata.doi && metadata.doi.toLowerCase() === doi.toLowerCase()) {
        const authorsSummary = metadata.authors ? formatAuthorsSummary(metadata.authors, metadata.authorCount ?? metadata.authors.length) : '';
        return {
          title: metadata.title,
          metadata,
          signals: [{
            source: 'OpenAlex',
            state: 'found',
            label: 'DOI registration found',
            href: doiUrl(doi),
            detail: [metadata.title, authorsSummary, metadata.journal, metadata.year ? String(metadata.year) : ''].filter(Boolean).join(' · '),
          }],
        };
      }
    }
  } catch { incomplete = true; }
  return { signals: [{ source: 'Crossref / DataCite / OpenAlex', state: incomplete ? 'unavailable' : 'review', label: incomplete ? 'DOI lookup incomplete' : 'DOI not found in these registries', detail: 'This does not rule out registration with another agency.' }] };
}

async function suggestWithOpenAlex(
  citation: string,
  words: string,
  citationWordCount: number,
  hasYear: boolean,
  fetcher: typeof fetch,
): Promise<ReferenceReport | 'none' | 'unavailable'> {
  try {
    const url = new URL('https://api.openalex.org/works');
    url.search = new URLSearchParams({
      search: buildOpenAlexQuery(citation),
      'per-page': '3',
      select: 'id,doi,display_name,publication_year,authorships,primary_location,biblio',
    }).toString();
    const data = await lookup(url, fetcher);
    const candidates = data?.results;
    if (!Array.isArray(candidates)) throw new Error('Invalid response');
    const matches = candidates.filter((item: Record<string, any>) => {
      const title = normalized(text(item?.display_name ?? item?.title));
      const titleWordCount = title.split(' ').filter(Boolean).length;
      const hasExtraContext = hasYear || citationWordCount >= titleWordCount + 2;
      return title.length >= 12 && hasExtraContext && ` ${words} `.includes(` ${title} `);
    });
    if (matches.length === 1) {
      const { metadata, landingUrl } = buildOpenAlexMetadata(matches[0]);
      const suggestedUrl = metadata.doi ? doiUrl(metadata.doi) : landingUrl;
      const authorsSummary = metadata.authors ? formatAuthorsSummary(metadata.authors, metadata.authorCount ?? metadata.authors.length) : '';
      return {
        title: metadata.title,
        suggestedUrl,
        metadata,
        signals: [{
          source: 'OpenAlex',
          state: 'review',
          label: 'Possible title match',
          href: suggestedUrl,
          detail: [metadata.title, authorsSummary, metadata.journal, metadata.year, 'Compare author and year before using this result.'].filter(Boolean).join(' · '),
        }],
      };
    }
    if (matches.length > 1) {
      return { signals: [{ source: 'OpenAlex', state: 'review', label: 'Multiple possible title matches', detail: 'Add a DOI or public URL to check a specific record.' }] };
    }
    return 'none';
  } catch {
    return 'unavailable';
  }
}

async function suggestCitation(citation: string, fetcher: typeof fetch): Promise<ReferenceReport> {
  const hasYear = yearPattern.test(citation);
  const wordCount = citation.trim().split(/\s+/).filter(Boolean).length;
  if (!hasYear && (citation.trim().length < 45 || wordCount < 6)) {
    return {
      signals: [{
        source: 'Input',
        state: 'review',
        label: 'Incomplete reference',
        detail: 'Add author, publication year, title, or a DOI/URL to verify this entry.',
      }],
    };
  }
  const source = 'Crossref';
  const words = normalized(citation);
  const citationWordCount = words.split(' ').filter(Boolean).length;
  let crossrefFailed = false;
  try {
    const url = new URL('https://api.crossref.org/works');
    url.search = new URLSearchParams({
      'query.bibliographic': citation,
      rows: '3',
      select: 'DOI,title,author,container-title,issued,published-online,published-print,volume,issue,page,publisher',
    }).toString();
    const data = await lookup(url, fetcher);
    const candidates = data?.message?.items;
    if (!Array.isArray(candidates)) throw new Error('Invalid response');
    const matches = candidates.filter(item => {
      const title = normalized(text(item?.title?.[0]));
      const titleWordCount = title.split(' ').filter(Boolean).length;
      const hasExtraContext = hasYear || citationWordCount >= titleWordCount + 2;
      return title.length >= 12 && hasExtraContext && ` ${words} `.includes(` ${title} `) && doiPattern.test(item?.DOI ?? '');
    });
    if (matches.length === 1) {
      const match = matches[0];
      const suggestedUrl = doiUrl(match.DOI);
      const metadata = buildMetadata('Crossref', match, String(match.DOI).toLowerCase());
      const authorsSummary = metadata.authors ? formatAuthorsSummary(metadata.authors, metadata.authorCount ?? metadata.authors.length) : '';
      return {
        title: metadata.title,
        suggestedUrl,
        metadata,
        signals: [{
          source, state: 'review', label: 'Possible title match', href: suggestedUrl,
          detail: [metadata.title, authorsSummary, metadata.journal ?? metadata.publisher, metadata.year, 'Compare author and year before using this result.'].filter(Boolean).join(' · '),
        }],
      };
    }
    if (matches.length > 1) {
      return { signals: [{ source, state: 'review', label: 'Multiple possible title matches', detail: 'Add a DOI or public URL to check a specific record.' }] };
    }
  } catch {
    crossrefFailed = true;
  }

  const openAlexResult = await suggestWithOpenAlex(citation, words, citationWordCount, hasYear, fetcher);
  if (openAlexResult !== 'none' && openAlexResult !== 'unavailable') {
    return openAlexResult;
  }
  if (crossrefFailed && openAlexResult === 'unavailable') {
    return { signals: [{ source: 'Crossref / OpenAlex', state: 'unavailable', label: 'Citation search unavailable' }] };
  }
  return { signals: [{ source: 'Crossref / OpenAlex', state: 'review', label: 'No clear title match', detail: 'Add a DOI or public URL to check a specific record.' }] };
}

export async function checkReference(input: unknown, fetcher: typeof fetch = fetch): Promise<ReferenceReport> {
  const entry = input as { kind?: unknown; value?: unknown; malformedDoi?: { raw: string; suggested?: string } } | null;
  if (entry?.malformedDoi) {
    return {
      signals: [{
        source: 'DOI check',
        state: 'missing',
        label: 'Malformed DOI',
        detail: entry.malformedDoi.suggested
          ? `Found "${entry.malformedDoi.raw}" — valid DOIs start with "10.". Did you mean ${entry.malformedDoi.suggested}?`
          : `"${entry.malformedDoi.raw}" is not a valid DOI format (expected 10.xxxx/...).`,
      }],
    };
  }
  const value = typeof entry?.value === 'string' && entry.value.length <= 1800 ? entry.value.trim() : '';
  if (entry?.kind === 'doi' && doiPattern.test(value)) return checkDoi(value, fetcher);
  if (entry?.kind === 'url') {
    const url = publicWebUrl(value);
    if (url) return { signals: await checkWebsite(url, fetcher) };
  }
  if (entry?.kind === 'citation') {
    if (looksLikeShortStub(value)) {
      return {
        signals: [{
          source: 'Input',
          state: 'review',
          label: 'Incomplete reference',
          detail: 'Looks like an in-text citation or short stub. Add the full title, DOI, or URL to verify.',
        }],
      };
    }
    return suggestCitation(value.slice(0, 500), fetcher);
  }
  return { signals: [{ source: 'Input', state: 'review', label: 'Not a supported public reference', detail: 'Enter a DOI, a public HTTP(S) link, or a full citation.' }] };
}

export function checkReferences(entries: ParsedReference[], signal: AbortSignal) {
  return Promise.all(entries.map(({ kind, value, malformedDoi }) => checkReference({ kind, value: kind === 'citation' ? value.slice(0, 500) : value, malformedDoi }, (url, options) => {
    signal.throwIfAborted();
    const deadline = options?.signal;
    return fetch(url, { ...options, signal: deadline ? AbortSignal.any([signal, deadline]) : signal });
  })));
}
