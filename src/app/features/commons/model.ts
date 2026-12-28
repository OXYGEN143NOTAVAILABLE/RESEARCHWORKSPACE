export const kinds = { thesis: 'Thesis', article: 'Article', poster: 'Poster', report: 'Report', other: 'Other' } as const;
export const reuseNotices = {
  'all-rights-reserved': 'All rights reserved',
  'cc-by': 'CC BY 4.0',
  'cc-by-nc': 'CC BY-NC 4.0',
  cc0: 'CC0 1.0',
} as const;
export type CommonsView = 'discover' | 'saved' | 'mine';

export interface PublicationInput {
  title: string;
  author_name: string;
  abstract: string;
  field: string;
  kind: keyof typeof kinds;
  source_url: string;
  reuse_notice: keyof typeof reuseNotices;
  work_year: number | null;
}

export interface Publication extends PublicationInput {
  id: string;
  created_at: string;
  is_published: boolean;
}

export function publicSourceUrl(value: string) {
  try {
    const candidate = value.trim();
    if (!/^https:\/\//i.test(candidate) || /[\\?#\s]/.test(candidate)) return null;
    const url = new URL(candidate);
    if (url.username || url.password || url.port ||
        !/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*$/i.test(url.hostname) ||
        /\.(?:local|localhost|internal|test|invalid|example|onion|supabase\.co|figma\.site)$/i.test(url.hostname) ||
        url.href.length > 1800) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function citationFor(work: PublicationInput) {
  const title = /[.!?]$/.test(work.title.trim()) ? work.title.trim() : `${work.title.trim()}.`;
  return `${work.author_name.trim()}. (${work.work_year ?? 'n.d.'}). ${title} [${kinds[work.kind]}]. ${work.source_url}`;
}
