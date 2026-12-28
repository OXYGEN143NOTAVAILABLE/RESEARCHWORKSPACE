type Dict = Record<string, unknown>;
const isRecord = (value: unknown): value is Dict => !!value && typeof value === 'object' && !Array.isArray(value);
const isId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value);

export function mergeProjectComments(previous: unknown, proposed: unknown, author: { id: string; name: string }, now = new Date()) {
  if (!isRecord(proposed) || Object.keys(proposed).length > 200) throw new Error('Invalid paper comments.');
  const current = isRecord(previous) ? previous : {};
  const result = new Map(Object.entries(current));
  const initials = author.name.split(/\s+/).slice(0, 2).map(word => word[0] ?? '').join('').toUpperCase();
  const post = (draft: Dict) => {
    if (!isId(draft.id) || typeof draft.text !== 'string' || !draft.text.trim() || draft.text.length > 4000) throw new Error('Invalid comment text.');
    return { id: draft.id, text: draft.text.trim(), author: author.name, authorAccountId: author.id, initials, color: 'bg-indigo-100 text-indigo-700', createdAt: now.toISOString(), timestamp: now.toLocaleString('en-US', { timeZone: 'UTC' }) + ' UTC' };
  };
  for (const [section, threads] of Object.entries(proposed)) {
    if (!isId(section) || !Array.isArray(threads) || threads.length > 300) throw new Error('Invalid paper section comments.');
    const existing = Array.isArray(current[section]) ? current[section].filter(isRecord) : [];
    const next = new Map(existing.map(thread => [thread.id, thread]));
    for (const thread of threads) {
      if (!isRecord(thread) || !isId(thread.id) || !Array.isArray(thread.replies) || thread.replies.length > 300) throw new Error('Invalid comment thread.');
      const original = next.get(thread.id);
      const replies = new Map((Array.isArray(original?.replies) ? original.replies.filter(isRecord) : []).map(reply => [reply.id, reply]));
      for (const reply of thread.replies) {
        if (!isRecord(reply) || !isId(reply.id)) throw new Error('Invalid comment reply.');
        if (!replies.has(reply.id)) replies.set(reply.id, post(reply));
      }
      if (original) {
        next.set(thread.id, { ...original, resolved: Boolean(thread.resolved), replies: [...replies.values()] });
      } else {
        const rawAnchor = isRecord(thread.anchor) ? thread.anchor : null;
        const anchor = rawAnchor && typeof rawAnchor.version === 'number' && Number.isSafeInteger(rawAnchor.version) && rawAnchor.version > 0 &&
          typeof rawAnchor.start === 'number' && Number.isSafeInteger(rawAnchor.start) && rawAnchor.start >= 0 &&
          (rawAnchor.kind === 'draft' || rawAnchor.kind === 'docx' ||
            (rawAnchor.kind === 'pdf' && typeof rawAnchor.page === 'number' && Number.isSafeInteger(rawAnchor.page) && rawAnchor.page > 0))
          ? { version: rawAnchor.version, start: rawAnchor.start, kind: rawAnchor.kind, ...(rawAnchor.kind === 'pdf' ? { page: rawAnchor.page } : {}) } : undefined;
        next.set(thread.id, { ...post(thread), resolved: false, quote: typeof thread.quote === 'string' ? thread.quote.slice(0, 2000) : undefined, anchor, replies: [...replies.values()] });
      }
    }
    const proposedOrder = new Set(threads.map(thread => thread.id));
    result.set(section, [...proposedOrder].map(id => next.get(id)).concat([...next.values()].filter(thread => !proposedOrder.has(thread.id))));
  }
  return Object.fromEntries(result);
}
