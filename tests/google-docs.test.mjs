import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGoogleDriveExportUrl,
  exportGoogleDocSnapshot,
  parseGoogleDocUrl,
} from '../src/app/utils/googleDocs.ts';

test('parseGoogleDocUrl handles Docs, multi-account /u/0/, Slides, and Sheets URLs', () => {
  const doc = parseGoogleDocUrl('https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit?usp=sharing');
  assert.ok(doc);
  assert.equal(doc.kind, 'document');
  assert.equal(doc.id, '1AbCdEfGhIjKlMnOpQrStUvWxYz');
  assert.equal(doc.label, 'Google Docs');
  assert.equal(doc.previewUrl, 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/preview');
  assert.equal(doc.editUrl, 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit?rm=minimal');
  assert.equal(doc.openUrl, 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit');
  assert.equal(doc.exportExtension, 'DOCX');

  const multiAccount = parseGoogleDocUrl('https://docs.google.com/document/u/2/d/1234567890abcdef_XYZ/view');
  assert.equal(multiAccount?.id, '1234567890abcdef_XYZ');
  assert.equal(multiAccount?.kind, 'document');

  const slides = parseGoogleDocUrl('https://docs.google.com/presentation/d/slideDeckId_0123456789/present');
  assert.equal(slides?.label, 'Google Slides');
  assert.equal(slides?.exportExtension, 'PPTX');

  const sheets = parseGoogleDocUrl('https://docs.google.com/spreadsheets/d/sheetId_0123456789/edit#gid=0');
  assert.equal(sheets?.label, 'Google Sheets');
  assert.equal(sheets?.exportExtension, 'PDF');
});

test('parseGoogleDocUrl rejects non-Google, insecure, credential, or malformed URLs', () => {
  assert.equal(parseGoogleDocUrl('http://docs.google.com/document/d/1AbCdEfGhIjKlMnOp/edit'), null);
  assert.equal(parseGoogleDocUrl('https://user:pass@docs.google.com/document/d/1AbCdEfGhIjKlMnOp/edit'), null);
  assert.equal(parseGoogleDocUrl('https://www.overleaf.com/project/1234567890abcdef'), null);
  assert.equal(parseGoogleDocUrl('https://docs.google.com/document/d/short/edit'), null);
  assert.equal(parseGoogleDocUrl('not a url'), null);
});

test('buildGoogleDriveExportUrl encodes file ID and export MIME type', () => {
  const doc = parseGoogleDocUrl('https://docs.google.com/document/d/1AbCdEfGhIjKlMnOp/edit');
  assert.ok(doc);
  const url = buildGoogleDriveExportUrl(doc);
  assert.match(url, /^https:\/\/www\.googleapis\.com\/drive\/v3\/files\/1AbCdEfGhIjKlMnOp\/export\?mimeType=/);
  assert.match(url, /wordprocessingml\.document/);
});

test('exportGoogleDocSnapshot returns a typed File and reports auth/empty errors clearly', async () => {
  const doc = parseGoogleDocUrl('https://docs.google.com/document/d/1AbCdEfGhIjKlMnOp/edit');
  assert.ok(doc);

  const ok = await exportGoogleDocSnapshot(
    doc,
    'test-token',
    'Chapter 1 — Introduction',
    async (url, init) => {
      assert.equal(init?.headers && new Headers(init.headers).get('Authorization'), 'Bearer test-token');
      assert.match(String(url), /drive\/v3\/files\/1AbCdEfGhIjKlMnOp\/export/);
      return new Response(new Uint8Array([80, 75, 3, 4]), { status: 200 });
    },
  );
  assert.equal(ok.fileType, 'DOCX');
  assert.equal(ok.file.name, 'chapter-1-introduction.docx');
  assert.equal(ok.file.size, 4);

  await assert.rejects(
    () => exportGoogleDocSnapshot(doc, 'bad-token', 'Test', async () => new Response('', { status: 403 })),
    /Confirm your signed-in Google account has access/,
  );

  await assert.rejects(
    () => exportGoogleDocSnapshot(doc, 'empty-token', 'Test', async () => new Response(new Uint8Array([]), { status: 200 })),
    /empty/,
  );
});
