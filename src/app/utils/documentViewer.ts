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

export interface DocxSectionWindow {
  sectionTitle?: string;
  rawHeading?: string;
  nextSectionTitle?: string;
  nextRawHeading?: string;
}

const VOID_HTML_TAGS = new Set(['br', 'hr', 'img', 'input', 'meta', 'link']);

function splitTopLevelHtmlBlocks(html: string): string[] {
  const blocks: string[] = [];
  const tagRegex = /<\/?([a-z][a-z0-9]*)\b[^>]*\/?>/gi;
  let depth = 0;
  let start = -1;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(html)) !== null) {
    const token = match[0];
    const tag = match[1].toLowerCase();
    const isClosing = token.startsWith('</');
    const isSelfClosing = token.endsWith('/>') || VOID_HTML_TAGS.has(tag);

    if (depth === 0 && !isClosing) {
      start = match.index;
      if (isSelfClosing) {
        blocks.push(html.slice(start, match.index + token.length));
        start = -1;
        continue;
      }
      depth = 1;
    } else if (depth > 0) {
      if (isClosing) {
        depth--;
        if (depth === 0 && start >= 0) {
          blocks.push(html.slice(start, match.index + token.length));
          start = -1;
        }
      } else if (!isSelfClosing) {
        depth++;
      }
    }
  }

  return blocks;
}

function stripHtmlText(block: string): string {
  return block
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeHeadingForMatch(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function headingVariants(title?: string, rawHeading?: string): string[] {
  const out = new Set<string>();
  for (const candidate of [rawHeading, title]) {
    if (!candidate) continue;
    const norm = normalizeHeadingForMatch(candidate);
    if (norm) out.add(norm);
    const withoutChapterPrefix = norm.replace(/^chapter\s+(?:[1-9]\d?|[ivx]{1,4}|one|two|three|four|five|six|seven|eight|nine|ten)\s+/, '').trim();
    if (withoutChapterPrefix.length >= 6) out.add(withoutChapterPrefix);
    const withoutNumberPrefix = norm.replace(/^(?:\d+|[ivx]{1,4})\s+/, '').trim();
    if (withoutNumberPrefix.length >= 6) out.add(withoutNumberPrefix);
  }
  return Array.from(out);
}

function isTocLine(text: string): boolean {
  return /(?:\.{3,}|…|\s{3,})\d{1,4}$/.test(text.trim());
}

function blockMatchesHeading(block: string, variants: string[]): boolean {
  if (variants.length === 0) return false;
  const text = stripHtmlText(block);
  if (!text || text.length > 220) return false;
  const norm = normalizeHeadingForMatch(text);
  if (!norm) return false;
  return variants.some(v => norm === v || norm.startsWith(`${v} `) || (v.length >= 10 && norm.includes(v) && norm.length <= v.length + 24));
}

/**
 * Slices sanitized Mammoth DOCX HTML down to a single chapter/section window
 * while keeping headings, tables, formatting, lists, and embedded images intact.
 * Falls back to the full HTML if the heading cannot be found cleanly.
 */
export function sliceDocxHtmlForSection(html: string, window?: DocxSectionWindow): string {
  if (!html || (!window?.sectionTitle && !window?.rawHeading)) return html;
  const blocks = splitTopLevelHtmlBlocks(html);
  if (blocks.length < 2) return html;

  const startVariants = headingVariants(window.sectionTitle, window.rawHeading);
  const startMatches: number[] = [];
  for (let i = 0; i < blocks.length; i++) {
    if (blockMatchesHeading(blocks[i], startVariants)) {
      startMatches.push(i);
    }
  }
  if (startMatches.length === 0) return html;

  // Prefer a heading element or non-TOC match when duplicates exist (e.g. Table of Contents + real chapter)
  const startIndex =
    startMatches.find(i => !isTocLine(stripHtmlText(blocks[i])) && /^<h[1-6]\b/i.test(blocks[i])) ??
    startMatches.find(i => !isTocLine(stripHtmlText(blocks[i]))) ??
    startMatches[startMatches.length - 1];

  const endVariants = headingVariants(window.nextSectionTitle, window.nextRawHeading);
  let endIndex = blocks.length;
  if (endVariants.length > 0) {
    for (let i = startIndex + 1; i < blocks.length; i++) {
      if (!isTocLine(stripHtmlText(blocks[i])) && blockMatchesHeading(blocks[i], endVariants)) {
        endIndex = i;
        break;
      }
    }
  }

  const sliced = blocks.slice(startIndex, endIndex).join('');
  return sliced.trim() ? sliced : html;
}
