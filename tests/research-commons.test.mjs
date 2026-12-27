import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/app/features/commons/model.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { publicSourceUrl, citationFor } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

test('accepts shareable DOI and repository permalinks', () => {
  assert.equal(publicSourceUrl(' https://doi.org/10.1234/test '), 'https://doi.org/10.1234/test');
  assert.equal(publicSourceUrl('https://repository.university.edu/records/42'), 'https://repository.university.edu/records/42');
});

test('rejects unsafe schemes, workspace links, and common ways of passing access tokens', () => {
  for (const value of ['javascript:alert(1)', 'http://doi.org/a', 'https:/doi.org/a',
    'https://a:b@doi.org/a', 'https://doi.org/a?token=secret', 'https://doi.org/a#access_token=secret',
    'https://127.0.0.1/a', 'https://repo.local/a', 'https://project.supabase.co/path', 'https://preview.figma.site/project/42']) {
    assert.equal(publicSourceUrl(value), null, value);
  }
});

test('formats citations from submitted metadata without inventing a year', () => {
  assert.equal(citationFor({ author_name: 'A. Torres', work_year: null, title: 'What changed?', kind: 'report', source_url: 'https://doi.org/10.1234/test' }),
    'A. Torres. (n.d.). What changed? [Report]. https://doi.org/10.1234/test');
});
