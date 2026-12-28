export const VIEWER_ZOOM_OPTIONS = [
  { value: 'fit', label: 'Fit width' },
  { value: '0.75', label: '75%' },
  { value: '1', label: '100%' },
  { value: '1.25', label: '125%' },
  { value: '1.5', label: '150%' },
  { value: '2', label: '200%' },
] as const;

const NUMERIC_ZOOMS = ['0.75', '1', '1.25', '1.5', '2'] as const;

export function stepZoom(current: string, direction: 'in' | 'out'): string {
  if (current === 'fit') return direction === 'in' ? '1.25' : '0.75';
  const index = NUMERIC_ZOOMS.indexOf(current as (typeof NUMERIC_ZOOMS)[number]);
  if (index === -1) return '1';
  const next = direction === 'in' ? Math.min(NUMERIC_ZOOMS.length - 1, index + 1) : Math.max(0, index - 1);
  return NUMERIC_ZOOMS[next];
}

export function canZoom(current: string, direction: 'in' | 'out'): boolean {
  if (current === 'fit') return true;
  const index = NUMERIC_ZOOMS.indexOf(current as (typeof NUMERIC_ZOOMS)[number]);
  if (index === -1) return true;
  return direction === 'in' ? index < NUMERIC_ZOOMS.length - 1 : index > 0;
}

export function sheetWidthForZoom(zoom: string, baseWidth = 816): number | undefined {
  if (zoom === 'fit') return undefined;
  const numeric = Number(zoom);
  if (!Number.isFinite(numeric) || numeric <= 0) return undefined;
  return Math.round(baseWidth * numeric);
}

export function documentStats(text: string): { words: number; chars: number; pages: number } {
  const trimmed = text.trim();
  if (!trimmed) return { words: 0, chars: 0, pages: 0 };
  const words = trimmed.split(/\s+/).filter(Boolean).length;
  return {
    words,
    chars: trimmed.length,
    pages: Math.max(1, Math.ceil(words / 275)),
  };
}

export type UnifiedDocKind = 'PDF' | 'DOCX' | 'PPTX' | 'DRAFT' | 'LINK' | 'FILE';

export function formatDocKind(kind: UnifiedDocKind): { label: string; short: string; tint: string } {
  switch (kind) {
    case 'PDF':
      return { label: 'PDF document', short: 'PDF', tint: 'bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-300' };
    case 'DOCX':
      return { label: 'Word document', short: 'DOCX', tint: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300' };
    case 'PPTX':
      return { label: 'Presentation', short: 'PPTX', tint: 'bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-300' };
    case 'DRAFT':
      return { label: 'Workspace draft', short: 'Draft', tint: 'bg-accent text-accent-foreground' };
    case 'LINK':
      return { label: 'Linked document', short: 'Link', tint: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300' };
    default:
      return { label: 'Document', short: 'File', tint: 'bg-muted text-muted-foreground' };
  }
}

export function detectDocKind(fileType?: string, mimeType?: string): UnifiedDocKind {
  const upper = fileType?.trim().toUpperCase();
  if (upper === 'PDF' || mimeType === 'application/pdf') return 'PDF';
  if (upper === 'DOCX' || mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'DOCX';
  if (upper === 'PPTX' || mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') return 'PPTX';
  return 'FILE';
}
