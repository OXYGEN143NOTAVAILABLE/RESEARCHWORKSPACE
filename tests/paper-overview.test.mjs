import assert from 'node:assert/strict';
import test from 'node:test';
import { listUpdatedPaperSections } from '../src/app/data/paper.ts';

test('paper overview lists saved sections by current version date, not outline order', () => {
  const sections = [
    { id: 'proposal', versions: [{ uploadedAt: 'Jan 15, 2027' }, { uploadedAt: 'Dec 12, 2026' }] },
    { id: 'introduction', versions: [{ uploadedAt: '2027-02-01T12:00:00Z' }] },
    { id: 'references', versions: [] },
    { id: 'appendix', versions: [{ uploadedAt: 'Jan 02, 2027' }] },
  ];

  const updated = listUpdatedPaperSections(sections);
  assert.deepEqual(updated.map(({ section }) => section.id), ['introduction', 'proposal', 'appendix']);
  assert.equal(updated[1].version, sections[0].versions[0]);
  assert.deepEqual(listUpdatedPaperSections([sections[2]]), []);
});
