export interface PptxSlide {
  number: number;
  title: string;
  paragraphs: string[];
  notes?: string;
}

const MAX_SLIDES = 200;
const MAX_ENTRY_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_BYTES = 30 * 1024 * 1024;

function decodeXmlEntities(raw: string): string {
  return raw.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (_match, entity: string) => {
    if (entity === 'amp') return '&';
    if (entity === 'lt') return '<';
    if (entity === 'gt') return '>';
    if (entity === 'quot') return '"';
    if (entity === 'apos') return "'";
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = parseInt(entity.slice(2), 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }
    if (entity.startsWith('#')) {
      const code = parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }
    return '';
  });
}

function extractParagraphsFromXml(xml: string): string[] {
  const paragraphs: string[] = [];
  const pRegex = /<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g;
  const tRegex = /<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g;
  let pMatch: RegExpExecArray | null;
  while ((pMatch = pRegex.exec(xml)) !== null) {
    const inner = pMatch[1];
    let text = '';
    let tMatch: RegExpExecArray | null;
    tRegex.lastIndex = 0;
    while ((tMatch = tRegex.exec(inner)) !== null) {
      text += decodeXmlEntities(tMatch[1]);
    }
    const cleaned = text.replace(/\s+/g, ' ').trim();
    if (cleaned) paragraphs.push(cleaned);
  }
  return paragraphs;
}

export function parseSlideXml(xml: string, slideNumber: number): PptxSlide {
  let title = '';
  const body: string[] = [];
  const spRegex = /<p:sp\b[^>]*>([\s\S]*?)<\/p:sp>/g;
  let spMatch: RegExpExecArray | null;
  let foundShape = false;

  while ((spMatch = spRegex.exec(xml)) !== null) {
    foundShape = true;
    const shape = spMatch[1];
    const isTitlePlaceholder = /<p:ph\b[^>]*type="(?:title|ctrTitle)"/i.test(shape);
    const lines = extractParagraphsFromXml(shape);
    if (!lines.length) continue;
    if (isTitlePlaceholder && !title) {
      title = lines.join(' ');
    } else {
      body.push(...lines);
    }
  }

  // Fallback for tables (<a:tbl>), grouped shapes, or SmartArt outside <p:sp>
  const allParagraphs = extractParagraphsFromXml(xml);
  if (!foundShape || (body.length === 0 && !title && allParagraphs.length > 0)) {
    const [first, ...rest] = allParagraphs;
    return {
      number: slideNumber,
      title: first || `Slide ${slideNumber}`,
      paragraphs: rest,
    };
  }

  // Include any table / grouped-shape text that was not inside top-level <p:sp>
  const captured = new Set([title, ...body].filter(Boolean));
  for (const line of allParagraphs) {
    if (!captured.has(line)) {
      body.push(line);
      captured.add(line);
    }
  }

  if (!title && body.length > 0) {
    title = body.shift()!;
  }

  return {
    number: slideNumber,
    title: title || `Slide ${slideNumber}`,
    paragraphs: body,
  };
}

async function inflateRaw(compressed: Uint8Array, maxBytes: number): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream is unavailable in this browser.');
  }
  const stream = new Blob([compressed as unknown as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error('Slide entry exceeds maximum allowed size.');
    }
    chunks.push(value);
  }
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

interface ZipEntry {
  name: string;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

function readZipCentralDirectory(view: DataView, bytes: Uint8Array): ZipEntry[] {
  const len = bytes.byteLength;
  const minEocd = 22;
  if (len < minEocd) throw new Error('Invalid PPTX archive.');

  // Locate End of Central Directory (0x06054b50) within last 64 KB
  const searchStart = Math.max(0, len - 65557);
  let eocdOffset = -1;
  for (let i = len - minEocd; i >= searchStart; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('Invalid PPTX archive.');

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const centralDirOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder('utf-8');
  const entries: ZipEntry[] = [];
  let cursor = centralDirOffset;

  for (let i = 0; i < totalEntries && cursor + 46 <= len; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) break;
    const compressionMethod = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);
    const nameStart = cursor + 46;
    const name = decoder.decode(bytes.subarray(nameStart, nameStart + nameLen));
    entries.push({ name, compressionMethod, compressedSize, uncompressedSize, localHeaderOffset });
    cursor = nameStart + nameLen + extraLen + commentLen;
  }

  return entries;
}

async function readZipEntryText(view: DataView, bytes: Uint8Array, entry: ZipEntry): Promise<string> {
  if (entry.uncompressedSize > MAX_ENTRY_BYTES) {
    throw new Error('Slide entry exceeds maximum allowed size.');
  }
  const offset = entry.localHeaderOffset;
  if (offset + 30 > bytes.byteLength || view.getUint32(offset, true) !== 0x04034b50) {
    throw new Error('Corrupt PPTX archive entry.');
  }
  const nameLen = view.getUint16(offset + 26, true);
  const extraLen = view.getUint16(offset + 28, true);
  const dataStart = offset + 30 + nameLen + extraLen;
  const dataEnd = dataStart + entry.compressedSize;
  if (dataEnd > bytes.byteLength) throw new Error('Truncated PPTX archive entry.');

  const slice = bytes.subarray(dataStart, dataEnd);
  let raw: Uint8Array;
  if (entry.compressionMethod === 0) {
    raw = slice;
  } else if (entry.compressionMethod === 8) {
    raw = await inflateRaw(slice, MAX_ENTRY_BYTES);
  } else {
    throw new Error('Unsupported PPTX compression method.');
  }
  return new TextDecoder('utf-8').decode(raw);
}

export async function extractPptxSlides(buffer: ArrayBuffer): Promise<PptxSlide[]> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const entries = readZipCentralDirectory(view, bytes);

  const slideEntries = entries
    .map(entry => {
      const match = entry.name.match(/^ppt\/slides\/slide(\d+)\.xml$/i);
      return match ? { number: Number(match[1]), entry } : null;
    })
    .filter((item): item is { number: number; entry: ZipEntry } => item !== null)
    .sort((a, b) => a.number - b.number)
    .slice(0, MAX_SLIDES);

  const notesByNumber = new Map<number, ZipEntry>();
  for (const entry of entries) {
    const match = entry.name.match(/^ppt\/notesSlides\/notesSlide(\d+)\.xml$/i);
    if (match) notesByNumber.set(Number(match[1]), entry);
  }

  const slides: PptxSlide[] = [];
  let totalDecoded = 0;

  for (const { number, entry } of slideEntries) {
    const xml = await readZipEntryText(view, bytes, entry);
    totalDecoded += xml.length;
    if (totalDecoded > MAX_TOTAL_BYTES) break;
    const slide = parseSlideXml(xml, number);
    const notesEntry = notesByNumber.get(number);
    if (notesEntry) {
      try {
        const notesXml = await readZipEntryText(view, bytes, notesEntry);
        const noteLines = extractParagraphsFromXml(notesXml).filter(line => line !== String(number));
        if (noteLines.length) slide.notes = noteLines.join('\n');
      } catch {
        // Ignore malformed optional speaker notes
      }
    }
    slides.push(slide);
  }

  return slides;
}
