import test from 'node:test';
import assert from 'node:assert/strict';
import { addPaperTask } from '../src/app/utils/paperTasks.ts';

const base = { id: 100, title: 'Check citations', assignee: 'Unassigned', initials: '—', due: 'No due date', status: 'Pending', priority: 'Medium' };
const source = { sectionId: 'proposal', sectionTitle: 'Proposal', commentId: 'comment-1' };

test('paper task creation preserves existing tasks, avoids ID collisions, and links the section', () => {
  const existing = [base];
  const result = addPaperTask(existing, { ...base, paperSource: { sectionId: 'proposal', sectionTitle: 'Proposal' } });
  assert.equal(result.created, true);
  assert.equal(result.task.id, 101);
  assert.equal(result.task.paperSource.sectionId, 'proposal');
  assert.deepEqual(existing, [base]);
});

test('the same comment maps to the first task without blocking other sections', () => {
  const first = addPaperTask([], { ...base, paperSource: source });
  const duplicate = addPaperTask(first.tasks, { ...base, id: 101, paperSource: source });
  assert.equal(duplicate.created, false);
  assert.equal(duplicate.task, first.task);
  assert.equal(duplicate.tasks, first.tasks);
  assert.equal(addPaperTask(first.tasks, { ...base, paperSource: { ...source, sectionId: 'references' } }).created, true);
});
