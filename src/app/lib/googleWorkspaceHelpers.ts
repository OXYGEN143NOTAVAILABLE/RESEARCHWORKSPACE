export interface GoogleDocUrls {
  docId: string;
  previewUrl: string;
  editEmbedUrl: string;
  openUrl: string;
}

const DOC_ID_PATTERN = /^[A-Za-z0-9_-]{10,200}$/;
const FILE_ID_PATTERN = /^[A-Za-z0-9_-]{3,200}$/;

export function isValidGoogleFileId(id: string | null | undefined): id is string {
  return typeof id === 'string' && FILE_ID_PATTERN.test(id);
}

/**
 * Extracts a Google Docs document ID from a valid docs.google.com/document URL.
 * Returns null for non-Google hosts, invalid URLs, or Sheets/Slides URLs.
 */
export function extractGoogleDocId(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.hostname.toLowerCase() !== 'docs.google.com') return null;
    const match = parsed.pathname.match(/^\/document\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]+)/);
    if (!match) return null;
    const docId = match[1];
    return DOC_ID_PATTERN.test(docId) ? docId : null;
  } catch {
    return null;
  }
}

export function getGoogleDocUrls(docIdOrUrl: string): GoogleDocUrls | null {
  const docId = DOC_ID_PATTERN.test(docIdOrUrl.trim())
    ? docIdOrUrl.trim()
    : extractGoogleDocId(docIdOrUrl);
  if (!docId) return null;
  return {
    docId,
    previewUrl: `https://docs.google.com/document/d/${encodeURIComponent(docId)}/preview`,
    editEmbedUrl: `https://docs.google.com/document/d/${encodeURIComponent(docId)}/edit?embedded=true`,
    openUrl: `https://docs.google.com/document/d/${encodeURIComponent(docId)}/edit`,
  };
}

interface DocsTextRun {
  content?: string;
}

interface DocsParagraphElement {
  textRun?: DocsTextRun;
}

interface DocsParagraph {
  elements?: DocsParagraphElement[];
  paragraphStyle?: { namedStyleType?: string };
  bullet?: unknown;
}

interface DocsTableCell {
  content?: DocsStructuralElement[];
}

interface DocsTableRow {
  tableCells?: DocsTableCell[];
}

interface DocsTable {
  tableRows?: DocsTableRow[];
}

interface DocsStructuralElement {
  paragraph?: DocsParagraph;
  table?: DocsTable;
}

export interface GoogleDocPayload {
  documentId?: string;
  title?: string;
  revisionId?: string;
  body?: { content?: DocsStructuralElement[] };
}

function readParagraphText(paragraph: DocsParagraph): string {
  const raw = (paragraph.elements ?? [])
    .map(el => el.textRun?.content ?? '')
    .join('')
    .replace(/\r?\n$/, '');
  if (!raw.trim()) return '';
  const style = paragraph.paragraphStyle?.namedStyleType ?? '';
  if (style === 'HEADING_1') return `# ${raw}`;
  if (style === 'HEADING_2') return `## ${raw}`;
  if (style === 'HEADING_3') return `### ${raw}`;
  if (paragraph.bullet) return `- ${raw}`;
  return raw;
}

/**
 * Converts a Google Docs API v1 Document JSON payload into clean Markdown-friendly plain text
 * suitable for the native paper viewer, Version Compare diffs, and manuscript releases.
 */
export function extractGoogleDocPlainText(doc: GoogleDocPayload | null | undefined): string {
  const elements = doc?.body?.content;
  if (!Array.isArray(elements)) return '';
  const lines: string[] = [];

  for (const el of elements) {
    if (el.paragraph) {
      const text = readParagraphText(el.paragraph);
      if (text) lines.push(text);
      else if (lines.length > 0 && lines[lines.length - 1] !== '') lines.push('');
    } else if (el.table?.tableRows) {
      for (const row of el.table.tableRows) {
        const cells = (row.tableCells ?? []).map(cell =>
          (cell.content ?? [])
            .map(inner => (inner.paragraph ? readParagraphText(inner.paragraph).trim() : ''))
            .filter(Boolean)
            .join(' '),
        );
        if (cells.some(Boolean)) lines.push(cells.join(' | '));
      }
      lines.push('');
    }
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function decodeBase64Url(input: string | null | undefined): string {
  if (!input) return '';
  try {
    return new TextDecoder('utf-8', { fatal: false }).decode(base64UrlToBytes(input));
  } catch {
    return '';
  }
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function encodeUtf8Header(value: string): string {
  const cleaned = sanitizeHeaderValue(value);
  if (/^[\x20-\x7E]*$/.test(cleaned)) return cleaned;
  const bytes = new TextEncoder().encode(cleaned);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

/**
 * Encodes an RFC 2822 plain-text UTF-8 message as base64url for Gmail API send/draft calls.
 * Strips CR/LF from headers to prevent header injection.
 */
export function encodeMimeMessage(params: {
  to: string;
  subject: string;
  body: string;
  cc?: string;
}): string {
  const headers = [
    `To: ${sanitizeHeaderValue(params.to)}`,
    ...(params.cc?.trim() ? [`Cc: ${sanitizeHeaderValue(params.cc)}`] : []),
    `Subject: ${encodeUtf8Header(params.subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
  ];
  const raw = `${headers.join('\r\n')}\r\n\r\n${params.body.replace(/\r?\n/g, '\r\n')}`;
  return bytesToBase64Url(new TextEncoder().encode(raw));
}

export interface GmailMessageHeader {
  name?: string;
  value?: string;
}

export interface GmailMessagePart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailMessagePart[];
  headers?: GmailMessageHeader[];
}

export function extractGmailHeader(
  headers: GmailMessageHeader[] | undefined,
  name: string,
): string {
  if (!Array.isArray(headers)) return '';
  const target = name.toLowerCase();
  return headers.find(h => h.name?.toLowerCase() === target)?.value ?? '';
}

function stripHtmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .split('\n')
    .map(line => line.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function findPartData(part: GmailMessagePart | undefined, mimeType: string): string | null {
  if (!part) return null;
  if (part.mimeType?.toLowerCase() === mimeType && part.body?.data) {
    return part.body.data;
  }
  for (const child of part.parts ?? []) {
    const found = findPartData(child, mimeType);
    if (found) return found;
  }
  return null;
}

/**
 * Extracts readable plain text from a Gmail API message payload without ever injecting raw HTML.
 */
export function extractGmailBodyText(payload: GmailMessagePart | undefined): string {
  const plain = findPartData(payload, 'text/plain');
  if (plain) return decodeBase64Url(plain).trim();
  const html = findPartData(payload, 'text/html');
  if (html) return stripHtmlToPlainText(decodeBase64Url(html));
  if (payload?.body?.data) return decodeBase64Url(payload.body.data).trim();
  return '';
}

export function formatDriveMimeLabel(mimeType: string | undefined): string {
  if (!mimeType) return 'File';
  if (mimeType === 'application/vnd.google-apps.document') return 'Google Doc';
  if (mimeType === 'application/vnd.google-apps.spreadsheet') return 'Google Sheet';
  if (mimeType === 'application/vnd.google-apps.presentation') return 'Google Slides';
  if (mimeType === 'application/vnd.google-apps.folder') return 'Folder';
  if (mimeType === 'application/pdf') return 'PDF';
  if (mimeType.includes('wordprocessingml')) return 'DOCX';
  if (mimeType.includes('presentationml')) return 'PPTX';
  if (mimeType.includes('spreadsheetml')) return 'XLSX';
  if (mimeType.startsWith('image/')) return 'Image';
  return 'File';
}
