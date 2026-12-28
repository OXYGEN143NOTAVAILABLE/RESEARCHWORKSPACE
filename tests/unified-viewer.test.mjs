import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';

import {
  VIEWER_ZOOM_OPTIONS,
  canZoom,
  detectDocKind,
  documentStats,
  formatDocKind,
  sheetWidthForZoom,
  stepZoom,
} from '../src/app/utils/documentViewer.ts';
import { extractPptxSlides, parseSlideXml } from '../src/app/utils/pptxPreview.ts';

function buildZip(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const rawBytes = encoder.encode(file.content);
    const compressed = file.deflate ? new Uint8Array(deflateRawSync(rawBytes)) : rawBytes;
    const method = file.deflate ? 8 : 0;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, method, true);
    lv.setUint32(18, compressed.byteLength, true);
    lv.setUint32(22, rawBytes.byteLength, true);
    lv.setUint16(26, nameBytes.length, true);
    localHeader.set(nameBytes, 30);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, method, true);
    cv.setUint32(20, compressed.byteLength, true);
    cv.setUint32(24, rawBytes.byteLength, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    localParts.push(localHeader, compressed);
    centralParts.push(centralHeader);
    offset += localHeader.byteLength + compressed.byteLength;
  }

  const centralDirOffset = offset;
  const centralDirSize = centralParts.reduce((sum, part) => sum + part.byteLength, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralDirSize, true);
  ev.setUint32(16, centralDirOffset, true);

  const totalSize = centralDirOffset + centralDirSize + eocd.byteLength;
  const out = new Uint8Array(totalSize);
  let cursor = 0;
  for (const part of [...localParts, ...centralParts, eocd]) {
    out.set(part, cursor);
    cursor += part.byteLength;
  }
  return out.buffer;
}

test('zoom helpers step cleanly and respect bounds', () => {
  assert.equal(VIEWER_ZOOM_OPTIONS[0].value, 'fit');
  assert.equal(stepZoom('fit', 'in'), '1.25');
  assert.equal(stepZoom('fit', 'out'), '0.75');
  assert.equal(stepZoom('1', 'in'), '1.25');
  assert.equal(stepZoom('1', 'out'), '0.75');
  assert.equal(stepZoom('2', 'in'), '2');
  assert.equal(stepZoom('0.75', 'out'), '0.75');
  assert.equal(canZoom('fit', 'in'), true);
  assert.equal(canZoom('fit', 'out'), true);
  assert.equal(canZoom('0.75', 'out'), false);
  assert.equal(canZoom('2', 'in'), false);
});

test('sheetWidthForZoom scales base width and omits width for fit', () => {
  assert.equal(sheetWidthForZoom('fit'), undefined);
  assert.equal(sheetWidthForZoom('1'), 816);
  assert.equal(sheetWidthForZoom('1.5'), 1224);
  assert.equal(sheetWidthForZoom('0.75', 864), 648);
  assert.equal(sheetWidthForZoom('invalid'), undefined);
});

test('documentStats counts words, chars, and estimated pages', () => {
  assert.deepEqual(documentStats('   '), { words: 0, chars: 0, pages: 0 });
  assert.deepEqual(documentStats('Hello thesis world'), { words: 3, chars: 18, pages: 1 });
  const longText = Array.from({ length: 560 }, (_, i) => `word${i}`).join(' ');
  const stats = documentStats(longText);
  assert.equal(stats.words, 560);
  assert.equal(stats.pages, 3);
});

test('detectDocKind and formatDocKind handle extensions and MIME types', () => {
  assert.equal(detectDocKind('pdf'), 'PDF');
  assert.equal(detectDocKind(undefined, 'application/pdf'), 'PDF');
  assert.equal(detectDocKind('DOCX'), 'DOCX');
  assert.equal(detectDocKind('pptx'), 'PPTX');
  assert.equal(detectDocKind('zip'), 'FILE');
  assert.equal(formatDocKind('PPTX').label, 'Presentation');
  assert.equal(formatDocKind('DRAFT').short, 'Draft');
});

test('parseSlideXml extracts title placeholder, bullets, and decoded XML entities', () => {
  const xml = `
    <p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
      <p:cSld><p:spTree>
        <p:sp>
          <p:nvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr>
          <p:txBody><a:p><a:r><a:t>Research &amp; Methods</a:t></a:r></a:p></p:txBody>
        </p:sp>
        <p:sp>
          <p:nvSpPr><p:nvPr><p:ph type="body"/></p:nvPr></p:nvSpPr>
          <p:txBody>
            <a:p><a:r><a:t>Sample size: N &gt; 120</a:t></a:r></a:p>
            <a:p><a:r><a:t>&#8220;Mixed-methods&#8221; cohort</a:t></a:r></a:p>
          </p:txBody>
        </p:sp>
      </p:spTree></p:cSld>
    </p:sld>
  `;
  const slide = parseSlideXml(xml, 1);
  assert.equal(slide.number, 1);
  assert.equal(slide.title, 'Research & Methods');
  assert.deepEqual(slide.paragraphs, ['Sample size: N > 120', '“Mixed-methods” cohort']);
});

test('extractPptxSlides reads Stored and Deflate entries in slide order with speaker notes', async () => {
  const slide2 = `<p:sld><p:cSld><p:spTree><p:sp><p:nvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>Results</a:t></a:r></a:p></p:txBody></p:sp><p:sp><p:txBody><a:p><a:r><a:t>Accuracy improved by 14%</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`;
  const slide1 = `<p:sld><p:cSld><p:spTree><p:sp><p:nvSpPr><p:nvPr><p:ph type="ctrTitle"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>Thesis Defense</a:t></a:r></a:p></p:txBody></p:sp><p:sp><p:txBody><a:p><a:r><a:t>Department of Computer Science</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`;
  const notes1 = `<p:notes><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Introduce the team and research question.</a:t></a:r></a:p><a:p><a:r><a:t>1</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:notes>`;

  const archive = buildZip([
    { name: 'ppt/slides/slide2.xml', content: slide2, deflate: true },
    { name: 'ppt/slides/slide1.xml', content: slide1, deflate: false },
    { name: 'ppt/notesSlides/notesSlide1.xml', content: notes1, deflate: true },
  ]);

  const slides = await extractPptxSlides(archive);
  assert.equal(slides.length, 2);
  assert.equal(slides[0].number, 1);
  assert.equal(slides[0].title, 'Thesis Defense');
  assert.deepEqual(slides[0].paragraphs, ['Department of Computer Science']);
  assert.equal(slides[0].notes, 'Introduce the team and research question.');
  assert.equal(slides[1].number, 2);
  assert.equal(slides[1].title, 'Results');
  assert.deepEqual(slides[1].paragraphs, ['Accuracy improved by 14%']);
});

test('extractPptxSlides rejects invalid binary payloads', async () => {
  const garbage = new Uint8Array([1, 2, 3, 4, 5, 6]).buffer;
  await assert.rejects(() => extractPptxSlides(garbage), /Invalid PPTX archive/);
});
