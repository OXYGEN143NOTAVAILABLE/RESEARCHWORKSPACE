export function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'TM';
  if (parts.length === 1) return Array.from(parts[0]).slice(0, 2).join('').toUpperCase();
  return parts.slice(0, 2).map(part => Array.from(part)[0] ?? '').join('').toUpperCase();
}

export function matchesMention(text: string, names: ReadonlyArray<string | null | undefined>): boolean {
  const seen = new Set<string>();
  for (const raw of names) {
    if (typeof raw !== 'string') continue;
    const normalized = raw.trim().replace(/\s+/g, ' ');
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(^|\\s)@${escaped}(?=$|[\\s.,!?;:)])`, 'iu');
    if (pattern.test(text)) return true;
  }
  return false;
}
