const ISO_DATE_PREFIX = /^\d{4}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2}|$)/;
const ISO_HAS_TIME = /[T\s]\d{2}:\d{2}/;

export function formatWorkspaceTimestamp(value?: string | null): string {
  if (!value) return '';
  const trimmed = value.trim();
  if (!trimmed) return '';

  if (ISO_DATE_PREFIX.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      const hasTime = ISO_HAS_TIME.test(trimmed);
      return new Intl.DateTimeFormat(
        undefined,
        hasTime
          ? { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }
          : { month: 'short', day: 'numeric', year: 'numeric' },
      ).format(parsed);
    }
  }

  return trimmed;
}
