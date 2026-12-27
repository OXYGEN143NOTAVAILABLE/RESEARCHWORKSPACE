import test from 'node:test';
import assert from 'node:assert/strict';
import { BASELINE_SECTION, completeResearchImport } from '../src/app/utils/researchImport.ts';

const creator = { name: 'Sample Researcher', initials: 'SR' };
const details = { creator, title: 'A previous manuscript', status: 'Active', completedOn: '', nextStep: 'Revise methods' };
const makeDraft = () => ({ id: 1234567, token: 'test-import', importedAt: '2025-03-20T12:00:00Z' });
const link = { kind: 'link', url: 'https://example.org/manuscript' };
const file = { kind: 'file', file: new File(['dummy'], 'original.pdf'), fileType: 'PDF' };
const defaults = {
  checkProjects: async () => {},
  upload: async () => 'private-file',
  savePaper: async () => {},
  publish: async () => {},
  onPhase: () => {},
  onPrepared: () => {},
};

test('an imported link creates a baseline, not a completion estimate', async () => {
  const order = [];
  const project = await completeResearchImport(makeDraft(), details, link, ['Proposal'], {
    ...defaults,
    upload: async () => assert.fail('Linked documents must stay at their source'),
    savePaper: async sections => {
      order.push('paper');
      assert.equal(sections[0].id, BASELINE_SECTION);
      assert.equal(sections[0].versions[0].importedBaseline, true);
      assert.equal(sections[0].versions[0].url, link.url);
      assert.deepEqual(sections[1].versions, []);
    },
    publish: async () => { order.push('project'); },
  });
  assert.deepEqual(order, ['paper', 'project']);
  assert.equal(project.progress, null);
  assert.equal(project.status, 'Active');
  assert.equal(project.imported.nextStep, 'Revise methods');
});

test('file retries reuse the uploaded file and baseline before publishing the same project', async () => {
  const draft = makeDraft();
  let uploads = 0;
  let paperWrites = 0;
  let publishes = 0;
  const operations = {
    ...defaults,
    upload: async () => { uploads++; return 'private-file'; },
    savePaper: async sections => {
      assert.equal(sections[0].versions[0].fileId, 'private-file');
      assert.equal(sections[0].versions[0].url, '');
      if (++paperWrites === 1) throw new Error('simulated paper failure');
    },
    publish: async project => {
      assert.equal(project.id, draft.id);
      if (++publishes === 1) throw new Error('simulated project failure');
    },
  };
  await assert.rejects(completeResearchImport(draft, details, file, [], operations), /save the baseline/);
  await assert.rejects(completeResearchImport(draft, details, file, [], operations), /project couldn’t be added/);
  await completeResearchImport(draft, details, file, [], operations);
  assert.deepEqual([uploads, paperWrites, publishes], [1, 2, 2]);
});

test('completed imports keep the original completion date separate and honor the chosen stage', async () => {
  const completed = await completeResearchImport(makeDraft(), { ...details, status: 'Completed', completedOn: '2023-05-10' }, link, [], defaults);
  assert.equal(completed.status, 'Completed');
  assert.equal(completed.progress, 100);
  assert.equal(completed.imported.completedOn, '2023-05-10');
  assert.equal(completed.imported.importedAt, '2025-03-20T12:00:00Z');
  const proposal = await completeResearchImport(makeDraft(), { ...details, status: 'Planning' }, link, [], defaults);
  assert.equal(proposal.status, 'Planning');
  assert.equal(proposal.progress, null);
});

test('an unavailable project list prevents a private upload', async () => {
  await assert.rejects(completeResearchImport(makeDraft(), details, file, [], {
    ...defaults,
    checkProjects: async () => { throw new Error('offline'); },
    upload: async () => assert.fail('Must not upload while projects are unavailable'),
  }), /reach the project list/);
});
