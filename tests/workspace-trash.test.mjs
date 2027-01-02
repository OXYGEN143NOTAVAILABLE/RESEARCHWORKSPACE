import test from 'node:test';
import assert from 'node:assert/strict';

import {
  trashSection,
  restoreTrashedSection,
  trashVersion,
  restoreTrashedVersion,
  trashResource,
  restoreTrashedResource,
  removeTrashItem,
} from '../src/app/utils/workspaceTrash';
import {
  assembleUnifiedManuscript,
  saveManuscriptComposition,
  renameManuscriptRelease,
  getManuscriptCompositions,
} from '../src/app/utils/manuscriptComposition';
import { paperVersionLabel, UNIFIED_MANUSCRIPT_SECTION_ID } from '../src/app/data/paper';

function sampleSections() {
  return [
    {
      id: 'ch1',
      title: 'Chapter 1 — Introduction',
      includeInManuscript: true,
      versions: [
        { versionNumber: 2, type: 'draft', url: '', draftText: 'Updated intro text.', uploadedBy: 'Elena', uploadedAt: 'Oct 20, 2026', changeNote: 'Tightened thesis statement' },
        { versionNumber: 1, type: 'draft', url: '', draftText: 'Initial intro text.', uploadedBy: 'Elena', uploadedAt: 'Oct 10, 2026' },
      ],
    },
    {
      id: 'ch2',
      title: 'Chapter 2 — Literature Review',
      includeInManuscript: true,
      versions: [
        { versionNumber: 1, type: 'draft', url: '', draftText: 'Prior coastal studies.', uploadedBy: 'Marcus', uploadedAt: 'Oct 15, 2026' },
      ],
    },
  ];
}

test('trashSection preserves full version history and restoreTrashedSection returns it to original slot', () => {
  const initial = sampleSections();
  const { sections: afterTrash, item } = trashSection(initial, 'ch1', 'Dr. Elena Santos');
  assert.ok(item && item.kind === 'section');
  assert.equal(afterTrash.length, 1);
  assert.equal(item.section.versions.length, 2);

  const restored = restoreTrashedSection(afterTrash, item);
  assert.equal(restored.length, 2);
  assert.equal(restored[0].id, 'ch1');
  assert.equal(restored[0].versions.length, 2);
  assert.equal(restored[0].versions[0].versionNumber, 2);
});

test('trashVersion and restoreTrashedVersion preserve version ordering and recreate section if needed', () => {
  const initial = sampleSections();
  const { sections: afterTrash, item } = trashVersion(initial, 'ch1', 1, 'Dr. Elena Santos');
  assert.ok(item && item.kind === 'version');
  assert.equal(afterTrash[0].versions.length, 1);
  assert.equal(afterTrash[0].versions[0].versionNumber, 2);

  const restored = restoreTrashedVersion(afterTrash, item);
  assert.equal(restored[0].versions.length, 2);
  assert.deepEqual(restored[0].versions.map(v => v.versionNumber), [2, 1]);

  // If the section itself was removed before restoring the version, it recreates the section
  const recreated = restoreTrashedVersion([], item);
  assert.equal(recreated.length, 1);
  assert.equal(recreated[0].id, 'ch1');
  assert.equal(recreated[0].versions[0].versionNumber, 1);
});

test('trashResource, restoreTrashedResource, and removeTrashItem work end-to-end', () => {
  const resources = [
    { id: 'r1', title: 'IPCC AR6', type: 'link', url: 'https://example.org', category: 'Related Literature', addedBy: 'Elena', addedAt: 'Oct 1' },
    { id: 'r2', title: 'Salinity.csv', type: 'file', url: '', category: 'Data Sources', addedBy: 'Marcus', addedAt: 'Oct 2' },
  ];
  const { resources: remaining, item } = trashResource(resources, 'r1', 'Elena');
  assert.ok(item && item.kind === 'resource');
  assert.equal(remaining.length, 1);

  const restored = restoreTrashedResource(remaining, item);
  assert.equal(restored.length, 2);
  assert.equal(restored[0].id, 'r1');

  const cleared = removeTrashItem([item], item.id);
  assert.equal(cleared.length, 0);
});

test('saveManuscriptComposition supports named releases and renameManuscriptRelease updates labels', () => {
  const sections = sampleSections();
  const assembled = assembleUnifiedManuscript(sections, { documentTitle: 'Coastal Resilience' });
  const saved = saveManuscriptComposition(sections, assembled, 'Dr. Elena Santos', {
    releaseName: 'Proposal Defense',
    note: 'Frozen for panel review',
  });

  const compositions = getManuscriptCompositions(saved.sections);
  assert.equal(compositions.length, 1);
  assert.equal(compositions[0].compositionMeta?.releaseName, 'Proposal Defense');
  assert.equal(paperVersionLabel(compositions[0]), 'Proposal Defense (v1)');
  assert.ok(saved.sections.some(s => s.id === UNIFIED_MANUSCRIPT_SECTION_ID));

  const renamed = renameManuscriptRelease(saved.sections, 1, 'Pre-Oral Draft', 'Updated after committee edits');
  const updatedComps = getManuscriptCompositions(renamed);
  assert.equal(updatedComps[0].compositionMeta?.releaseName, 'Pre-Oral Draft');
  assert.equal(paperVersionLabel(updatedComps[0]), 'Pre-Oral Draft (v1)');
  assert.equal(updatedComps[0].compositionMeta?.note, 'Updated after committee edits');
});
