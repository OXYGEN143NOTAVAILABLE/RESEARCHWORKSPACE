import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/app/utils/resourceUpload.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { saveResourceFile } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const metadata = { title: 'Field notes', category: 'Data Sources', addedBy: 'A. Torres', addedAt: '2026-04-08' };
const pdf = new File(['%PDF-test'], 'notes.PDF');

test('a failed upload does not create a placeholder resource', async () => {
  let writes = 0;
  await assert.rejects(saveResourceFile({}, pdf, metadata, {
    async upload() { throw new Error('offline'); },
    async save() { writes++; },
  }), /offline/);
  assert.equal(writes, 0);
});

test('retrying a failed resource save reuses the private file ID and original filename', async () => {
  const draft = {};
  let uploads = 0;
  let writes = 0;
  const storage = {
    async upload(file) { assert.equal(file, pdf); uploads++; return 'private-file-id'; },
    async save(record) { assert.equal(record.url, ''); if (++writes === 1) throw new Error('try again'); },
  };
  await assert.rejects(saveResourceFile(draft, pdf, metadata, storage), /try again/);
  const resource = await saveResourceFile(draft, pdf, metadata, storage);
  assert.equal(uploads, 1);
  assert.equal(writes, 2);
  assert.equal(resource.id, 'private-file-id');
  assert.equal(resource.fileId, 'private-file-id');
  assert.equal(resource.fileName, 'notes.PDF');
});

test('rejects unsupported or empty files before contacting storage', async () => {
  const never = async () => assert.fail('should not contact storage');
  for (const file of [new File(['x'], 'notes.exe'), new File([], 'notes.docx')]) {
    await assert.rejects(saveResourceFile({}, file, metadata, { upload: never, save: never }), /non-empty PDF/);
  }
});
