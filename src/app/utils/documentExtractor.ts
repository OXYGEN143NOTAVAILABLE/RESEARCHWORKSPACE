import {
  buildExtractedDocument,
  computeArrayBufferFingerprint,
  type ExtractedDocument,
  type ExtractedHeadingHint,
  type ExtractedPage,
} from './documentIntelligence';
import { extractPptxSlides } from './pptxPreview';
import { detectDocKind } from './documentViewer';

export type ExtractionStage = 'extracting' | 'analyzing';

const extractionCache = new Map<string, ExtractedDocument>();

export function getCachedExtraction(key: string): ExtractedDocument | undefined {
  return extractionCache.get(key);
}

export function setCachedExtraction(key: string, doc: ExtractedDocument) {
  if (extractionCache.size > 40) {
    const oldest = extractionCache.keys().next().value;
    if (oldest) extractionCache.delete(oldest);
  }
  extractionCache.set(key, doc);
}

interface PdfTextItemLike {
  str?: string;
  transform?: number[];
  width?: number;
  hasEOL?: boolean;
}

interface PdfLineItem {
  x: number;
  width: number;
  str: string;
  fontSize: number;
}

function joinPdfLineItems(items: PdfLineItem[]): { text: string; maxFontSize: number } {
  const sorted = [...items].sort((a, b) => a.x - b.x);
  let text = '';
  let maxFontSize = 0;
  let prevEndX: number | null = null;
  let prevFontSize = 11;
  let prevEndsWithSpace = false;

  for (const item of sorted) {
    const raw = item.str;
    if (!raw) continue;
    maxFontSize = Math.max(maxFontSize, item.fontSize);

    if (!text) {
      text = raw;
    } else {
      const startsWithSpace = /^\s/.test(raw);
      const trimmedItem = raw.trim();
      const gap = prevEndX != null ? item.x - prevEndX : 0;
      const refSize = Math.max(6, Math.min(prevFontSize, item.fontSize));

      if (prevEndsWithSpace || startsWithSpace) {
        text += raw;
      } else if (gap >= refSize * 3.5 && /^[ivxlcdm\d]{1,5}$/i.test(trimmedItem)) {
        // Preserve wide horizontal gap before right-aligned page numbers so TOC detection catches them.
        text += `    ${trimmedItem}`;
      } else if (gap > refSize * 0.18) {
        text += ` ${raw}`;
      } else {
        // Join kerning-split runs inside the same word (e.g. "CH" + "APTER") without inserting a space.
        text += raw;
      }
    }

    const estimatedWidth = item.width > 0 ? item.width : Math.max(0, raw.length * item.fontSize * 0.48);
    prevEndX = item.x + estimatedWidth;
    prevFontSize = item.fontSize;
    prevEndsWithSpace = /\s$/.test(raw);
  }

  // Collapse internal runs of 2-3 spaces to 1, while keeping 4+ space gaps before trailing page numbers intact.
  const normalized = text
    .replace(/\t+/g, ' ')
    .replace(/ {2,3}(?!\s*[ivxlcdm\d]{1,5}\s*$)/gi, ' ')
    .replace(/ {4,}(?=[ivxlcdm\d]{1,5}\s*$)/i, '    ')
    .trim();

  return { text: normalized, maxFontSize };
}

async function extractPdfPages(
  arrayBuffer: ArrayBuffer,
  onProgress?: (detail: string) => void,
): Promise<ExtractedPage[]> {
  const [lib, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  lib.GlobalWorkerOptions.workerSrc = worker.default;

  const loading = lib.getDocument({ data: arrayBuffer.slice(0), useSystemFonts: true, stopAtErrors: false });
  try {
    const doc = await loading.promise;
    const pageCount = Math.min(doc.numPages, 400);
    const pages: ExtractedPage[] = [];

    // Sample font heights across first few pages to identify likely H1 headings
    const sampledSizes: number[] = [];

    const rawPageLines: Array<{
      pageNumber: number;
      lines: Array<{ text: string; maxFontSize: number }>;
    }> = [];

    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
      if (pageNumber === 1 || pageNumber % 5 === 0 || pageNumber === pageCount) {
        onProgress?.(`Reading PDF page ${pageNumber} of ${pageCount}…`);
      }
      const page = await doc.getPage(pageNumber);
      const textContent = await page.getTextContent();
      const lines: Array<{ y: number; items: PdfLineItem[] }> = [];

      for (const rawItem of textContent.items as PdfTextItemLike[]) {
        const str = typeof rawItem.str === 'string' ? rawItem.str : '';
        if (!str && !rawItem.hasEOL) continue;
        const x = Array.isArray(rawItem.transform) ? (rawItem.transform[4] ?? 0) : 0;
        const y = Array.isArray(rawItem.transform) ? Math.round(rawItem.transform[5] ?? 0) : 0;
        const fontSize = Array.isArray(rawItem.transform)
          ? Math.hypot(rawItem.transform[0] ?? 0, rawItem.transform[1] ?? 0) || Math.abs(rawItem.transform[3] ?? 0)
          : 11;
        const width = typeof rawItem.width === 'number' ? rawItem.width : 0;
        if (pageNumber <= 5 && str.trim().length > 2 && fontSize > 4 && fontSize < 72) {
          sampledSizes.push(Math.round(fontSize * 2) / 2);
        }

        const last = lines[lines.length - 1];
        if (last && Math.abs(last.y - y) <= 3) {
          last.items.push({ x, width, str, fontSize });
        } else {
          lines.push({ y, items: [{ x, width, str, fontSize }] });
        }
      }

      rawPageLines.push({
        pageNumber,
        lines: lines
          .map(line => joinPdfLineItems(line.items))
          .filter(line => line.text.length > 0),
      });
    }

    // Estimate median body font size
    sampledSizes.sort((a, b) => a - b);
    const bodySize = sampledSizes.length ? sampledSizes[Math.floor(sampledSizes.length * 0.5)] : 11;

    for (const rawPage of rawPageLines) {
      const headings: ExtractedHeadingHint[] = [];
      for (const line of rawPage.lines) {
        if (line.text.length >= 3 && line.text.length <= 100 && line.maxFontSize >= bodySize * 1.24) {
          headings.push({ text: line.text, level: 1 });
        }
      }
      pages.push({
        pageNumber: rawPage.pageNumber,
        text: rawPage.lines.map(line => line.text).join('\n'),
        headings,
      });
    }

    return pages;
  } finally {
    await loading.destroy().catch(() => {});
  }
}

async function extractDocxPages(
  arrayBuffer: ArrayBuffer,
  onProgress?: (detail: string) => void,
): Promise<ExtractedPage[]> {
  onProgress?.('Parsing Word document structure…');
  const { default: mammoth } = await import('mammoth');
  const htmlResult = await mammoth.convertToHtml(
    { arrayBuffer: arrayBuffer.slice(0) },
    { externalFileAccess: false, includeEmbeddedStyleMap: false },
  );

  // Parse headings and paragraphs via browser DOMParser safely (no script execution)
  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlResult.value || '', 'text/html');
  const blocks: Array<{ text: string; headingLevel?: 1 | 2 | 3 }> = [];

  for (const el of Array.from(doc.body.querySelectorAll('h1, h2, h3, h4, p, li, tr'))) {
    const tag = el.tagName.toLowerCase();
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    // Skip nested <p> inside <li> or <td> already captured
    if (tag === 'p' && el.closest('li, td, th')) continue;
    const headingLevel = tag === 'h1' ? 1 : tag === 'h2' ? 2 : tag === 'h3' ? 3 : undefined;
    blocks.push({ text, headingLevel });
  }

  if (!blocks.length) {
    const rawResult = await mammoth.extractRawText({ arrayBuffer: arrayBuffer.slice(0) });
    const rawText = (rawResult.value ?? '').trim();
    if (!rawText) return [{ pageNumber: 1, text: '' }];
    for (const para of rawText.split(/\n+/).map(p => p.trim()).filter(Boolean)) {
      blocks.push({ text: para });
    }
  }

  // Paginate deterministically at ~280 words per page, breaking cleanly on H1 headings
  const pages: ExtractedPage[] = [];
  let currentLines: string[] = [];
  let currentHeadings: ExtractedHeadingHint[] = [];
  let currentWords = 0;

  const flush = () => {
    if (!currentLines.length) return;
    pages.push({
      pageNumber: pages.length + 1,
      text: currentLines.join('\n\n'),
      headings: currentHeadings,
    });
    currentLines = [];
    currentHeadings = [];
    currentWords = 0;
  };

  for (const block of blocks) {
    const words = block.text.split(/\s+/).filter(Boolean).length;
    if ((block.headingLevel === 1 && currentWords >= 80) || currentWords + words > 300) {
      flush();
    }
    if (block.headingLevel) {
      currentHeadings.push({ text: block.text, level: block.headingLevel });
    }
    currentLines.push(block.text);
    currentWords += words;
  }
  flush();

  return pages.length ? pages : [{ pageNumber: 1, text: '' }];
}

async function extractPptxPages(
  arrayBuffer: ArrayBuffer,
  onProgress?: (detail: string) => void,
): Promise<ExtractedPage[]> {
  onProgress?.('Extracting presentation slides…');
  const slides = await extractPptxSlides(arrayBuffer);
  return slides.map(slide => ({
    pageNumber: slide.number,
    text: [slide.title, ...slide.paragraphs, slide.notes ? `Speaker notes: ${slide.notes}` : '']
      .filter(Boolean)
      .join('\n\n'),
    headings: [{ text: slide.title, level: 1 }],
  }));
}

export async function extractDocumentFromBlob(
  blob: Blob,
  fileName: string,
  fileType?: string,
  options?: {
    cacheKey?: string;
    onStage?: (stage: ExtractionStage, detail: string) => void;
  },
): Promise<ExtractedDocument> {
  if (options?.cacheKey) {
    const cached = getCachedExtraction(options.cacheKey);
    if (cached) return cached;
  }

  options?.onStage?.('extracting', 'Computing file fingerprint…');
  const arrayBuffer = await blob.arrayBuffer();
  const fingerprint = await computeArrayBufferFingerprint(arrayBuffer);

  const byHash = getCachedExtraction(fingerprint);
  if (byHash) {
    if (options?.cacheKey) setCachedExtraction(options.cacheKey, byHash);
    return byHash;
  }

  const kind = detectDocKind(fileType || fileName.split('.').pop(), blob.type);
  let pages: ExtractedPage[];
  let normalizedType: ExtractedDocument['fileType'] = 'TEXT';

  if (kind === 'PDF') {
    normalizedType = 'PDF';
    pages = await extractPdfPages(arrayBuffer, detail => options?.onStage?.('extracting', detail));
  } else if (kind === 'DOCX') {
    normalizedType = 'DOCX';
    pages = await extractDocxPages(arrayBuffer, detail => options?.onStage?.('extracting', detail));
  } else if (kind === 'PPTX') {
    normalizedType = 'PPTX';
    pages = await extractPptxPages(arrayBuffer, detail => options?.onStage?.('extracting', detail));
  } else {
    const text = new TextDecoder('utf-8').decode(arrayBuffer);
    pages = [{ pageNumber: 1, text }];
  }

  options?.onStage?.('analyzing', 'Detecting chapters, sections, and passages…');
  const extracted = buildExtractedDocument({
    fingerprint,
    fileName,
    fileType: normalizedType,
    pages,
  });

  setCachedExtraction(fingerprint, extracted);
  if (options?.cacheKey) setCachedExtraction(options.cacheKey, extracted);
  return extracted;
}
