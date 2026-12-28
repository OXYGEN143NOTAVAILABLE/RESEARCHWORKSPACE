import test from 'node:test';
import assert from 'node:assert/strict';
import { computeProjectProgress, formatProjectProgress } from '../src/app/utils/projectProgress.ts';

const makeSections = (filledCount, total = 9, includeBaseline = false) => {
  const standard = Array.from({ length: total }, (_, index) => ({
    id: `section-${index}`,
    title: `Section ${index}`,
    versions: index < filledCount ? [{ versionNumber: 1, type: 'link', url: 'https://example.org', uploadedBy: 'QA', uploadedAt: 'Today' }] : [],
  }));
  if (!includeBaseline) return standard;
  return [
    {
      id: 'imported-research',
      title: 'Original research',
      versions: [{ versionNumber: 1, type: 'link', url: 'https://example.org', uploadedBy: 'QA', uploadedAt: 'Today', importedBaseline: true }],
    },
    ...standard,
  ];
};

const makeTasks = (completed, total) => Array.from({ length: total }, (_, index) => ({
  id: index + 1,
  title: `Task ${index + 1}`,
  description: '',
  status: index < completed ? 'Completed' : 'Pending',
  assignee: 'QA',
  initials: 'QA',
  due: 'Today',
  priority: 'Medium',
}));

const importedMeta = { token: 'tok', importedAt: '2026-01-01T00:00:00Z' };

test('regular project calculates progress from sections, tasks, or both', () => {
  assert.deepEqual(
    {
      ...computeProjectProgress({ status: 'Planning', sections: makeSections(0, 9), tasks: [] }),
    },
    { progress: 0, label: '0%', detail: '0/9 sections', filledSections: 0, totalSections: 9, completedTasks: 0, totalTasks: 0 },
  );
  assert.equal(computeProjectProgress({ status: 'Planning', sections: [], tasks: [] }).progress, 0);
  assert.equal(computeProjectProgress({ status: 'Planning', sections: [], tasks: [] }).detail, 'No sections or tasks yet');

  const sectionsOnly = computeProjectProgress({ status: 'Active', sections: makeSections(3, 9), tasks: [] });
  assert.equal(sectionsOnly.progress, 33);
  assert.equal(sectionsOnly.detail, '3/9 sections');

  const tasksOnly = computeProjectProgress({ status: 'Active', sections: [], tasks: makeTasks(1, 2) });
  assert.equal(tasksOnly.progress, 50);
  assert.equal(tasksOnly.detail, '1/2 tasks');

  const combined = computeProjectProgress({ status: 'Active', sections: makeSections(3, 9), tasks: makeTasks(1, 2) });
  assert.equal(combined.progress, 42);
  assert.equal(combined.detail, '3/9 sections · 1/2 tasks');

  const done = computeProjectProgress({ status: 'Completed', sections: makeSections(1, 9), tasks: makeTasks(0, 2) });
  assert.equal(done.progress, 100);
  assert.equal(done.label, '100%');
});

test('imported project shows tracked work without inferring manuscript completion', () => {
  const baselineOnly = computeProjectProgress({
    status: 'Active',
    imported: importedMeta,
    sections: makeSections(0, 9, true),
    tasks: [],
  });
  assert.equal(baselineOnly.progress, null);
  assert.equal(baselineOnly.label, 'Imported baseline');
  assert.equal(baselineOnly.detail, '');

  const withTasks = computeProjectProgress({
    status: 'Active',
    imported: importedMeta,
    sections: makeSections(0, 9, true),
    tasks: makeTasks(1, 1),
  });
  assert.equal(withTasks.progress, null);
  assert.equal(withTasks.detail, '1/1 tasks complete');

  const withChapters = computeProjectProgress({
    status: 'Active',
    imported: importedMeta,
    sections: makeSections(3, 9, true),
    tasks: [],
  });
  assert.equal(withChapters.progress, null);
  assert.equal(withChapters.detail, '3/9 tracked sections');

  const withBoth = computeProjectProgress({
    status: 'Active',
    imported: importedMeta,
    sections: makeSections(3, 9, true),
    tasks: makeTasks(1, 2),
  });
  assert.equal(withBoth.progress, null);
  assert.equal(withBoth.detail, '3/9 tracked sections · 1/2 tasks complete');

  const completed = computeProjectProgress({
    status: 'Completed',
    imported: importedMeta,
    sections: makeSections(0, 9, true),
    tasks: [],
  });
  assert.equal(completed.progress, 100);
  assert.equal(completed.label, '100%');
});

test('formatProjectProgress labels null progress clearly', () => {
  assert.equal(formatProjectProgress({ progress: 42 }), '42%');
  assert.equal(formatProjectProgress({ progress: null, imported: importedMeta }), 'Imported baseline');
  assert.equal(formatProjectProgress({ progress: 100, imported: importedMeta, status: 'Active' }), 'Imported baseline');
  assert.equal(formatProjectProgress({ progress: null, imported: importedMeta, status: 'Completed' }), '100%');
  assert.equal(formatProjectProgress({ progress: null }), '0%');
});
