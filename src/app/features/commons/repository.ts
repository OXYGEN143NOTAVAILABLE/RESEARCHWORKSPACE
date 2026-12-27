import { supabase } from '../../lib/supabase';
import { kinds, publicSourceUrl, type Publication, type PublicationInput } from './model';

const fields = 'id,title,author_name,abstract,field,kind,source_url,reuse_notice,work_year,is_published,created_at';
export const PAGE_SIZE = 12;
export type SavedPublication = { publication_id: string; publication: Publication | null };

export async function discoverWorks(input: { query: string; kind: string; page: number }, signal: AbortSignal) {
  let query = supabase.from('commons_publications').select(fields, { count: 'exact' }).eq('is_published', true);
  if (input.query) query = query.textSearch('search_text', input.query, { config: 'simple', type: 'websearch' });
  if (Object.prototype.hasOwnProperty.call(kinds, input.kind)) query = query.eq('kind', input.kind);
  const start = input.page * PAGE_SIZE;
  const { data, count, error } = await query.order('created_at', { ascending: false }).order('id').range(start, start + PAGE_SIZE - 1).abortSignal(signal);
  if (error) throw error;
  return { items: data as Publication[], total: count ?? 0 };
}

export async function readWork(id: string, signal: AbortSignal) {
  const { data, error } = await supabase.from('commons_publications').select(fields).eq('id', id).abortSignal(signal).maybeSingle();
  if (error) throw error;
  return data as Publication | null;
}

export async function ownWorkIds(signal: AbortSignal) {
  const mine = await supabase.rpc('commons_my_publication_ids').abortSignal(signal);
  if (mine.error) throw mine.error;
  return (mine.data ?? []) as string[];
}

export async function ownWorks(signal: AbortSignal) {
  const ids = await ownWorkIds(signal);
  if (!ids?.length) return [];
  const { data, error } = await supabase.from('commons_publications').select(fields).in('id', ids).order('created_at', { ascending: false }).abortSignal(signal);
  if (error) throw error;
  return data as Publication[];
}

export async function isBookmarked(id: string, signal: AbortSignal) {
  const { data, error } = await supabase.from('commons_bookmarks').select('publication_id').eq('publication_id', id).abortSignal(signal).maybeSingle();
  if (error) throw error;
  return !!data;
}

export async function savedWorks(signal: AbortSignal) {
  const { data, error } = await supabase.from('commons_bookmarks').select(`publication_id,publication:commons_publications(${fields})`)
    .order('created_at', { ascending: false }).abortSignal(signal);
  if (error) throw error;
  return (data ?? []) as unknown as SavedPublication[];
}

export async function savePublication(input: PublicationInput, id?: string) {
  const url = publicSourceUrl(input.source_url);
  if (!url) throw new Error('Use a shareable HTTPS link to an external source.');
  const values = { ...input, source_url: url };
  const table = supabase.from('commons_publications');
  const mutation = id ? table.update(values).eq('id', id) : table.insert(values);
  const { data, error } = await mutation.select('id').single();
  if (error) throw error;
  return data.id as string;
}

export async function setPublicationVisibility(id: string, published: boolean) {
  const { error } = await supabase.from('commons_publications').update({ is_published: published }).eq('id', id).select('id').single();
  if (error) throw error;
}

export async function setBookmark(id: string, saved: boolean) {
  const table = supabase.from('commons_bookmarks');
  const { error } = saved ? await table.insert({ publication_id: id }) : await table.delete().eq('publication_id', id);
  if (error && !(saved && error.code === '23505')) throw error;
}
