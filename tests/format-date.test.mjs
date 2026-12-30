import assert from 'node:assert/strict';
import test from 'node:test';
import { formatWorkspaceTimestamp } from '../src/app/utils/formatDate.ts';

test('formatWorkspaceTimestamp formats ISO datetimes into readable dates without raw T/Z', () => {
  const formatted = formatWorkspaceTimestamp('2026-12-28T21:28:51.433Z');
  assert.ok(formatted.length > 0);
  assert.ok(!formatted.includes('T'), `expected formatted datetime without "T", got: ${formatted}`);
  assert.ok(!formatted.includes('Z'), `expected formatted datetime without "Z", got: ${formatted}`);
  assert.match(formatted, /2026/);
});

test('formatWorkspaceTimestamp formats ISO date-only strings', () => {
  const formatted = formatWorkspaceTimestamp('2027-02-01');
  assert.ok(formatted.length > 0);
  assert.ok(!/^\d{4}-\d{2}-\d{2}$/.test(formatted), `expected localized date, got: ${formatted}`);
  assert.match(formatted, /2027/);
});

test('formatWorkspaceTimestamp passes through legacy human strings unchanged', () => {
  assert.equal(formatWorkspaceTimestamp('Jan 15, 2027'), 'Jan 15, 2027');
  assert.equal(formatWorkspaceTimestamp('Today'), 'Today');
});

test('formatWorkspaceTimestamp handles empty and nullish inputs', () => {
  assert.equal(formatWorkspaceTimestamp(''), '');
  assert.equal(formatWorkspaceTimestamp('   '), '');
  assert.equal(formatWorkspaceTimestamp(null), '');
  assert.equal(formatWorkspaceTimestamp(undefined), '');
});
