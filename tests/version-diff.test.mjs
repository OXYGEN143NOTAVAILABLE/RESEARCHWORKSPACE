import test from 'node:test';
import assert from 'node:assert/strict';

import { diffVersionTexts, diffWordTokens } from '../src/app/utils/versionDiff';

test('diffVersionTexts reports zero changes for identical multi-paragraph text', () => {
  const sample = 'First paragraph of the study.\n\nSecond paragraph with methods.';
  const result = diffVersionTexts(sample, sample);
  assert.equal(result.hasChanges, false);
  assert.equal(result.addedWords, 0);
  assert.equal(result.removedWords, 0);
  assert.equal(result.unchangedParagraphs, 2);
  assert.equal(result.blocks.length, 2);
  assert.ok(result.blocks.every(block => block.kind === 'equal'));
});

test('diffVersionTexts detects added and removed paragraphs cleanly', () => {
  const older = 'Introduction paragraph.\n\nLegacy methods paragraph.';
  const newer = 'Introduction paragraph.\n\nCompletely new findings on salinity.';
  const result = diffVersionTexts(older, newer);
  assert.equal(result.hasChanges, true);
  assert.equal(result.unchangedParagraphs, 1);
  assert.equal(result.removedParagraphs, 1);
  assert.equal(result.addedParagraphs, 1);
  assert.equal(result.removedWords, 3);
  assert.equal(result.addedWords, 5);
});

test('diffVersionTexts pairs modified paragraphs with word-level inline diff tokens', () => {
  const older = 'We surveyed 42 coastal farms across three provinces in 2024.';
  const newer = 'We surveyed 68 coastal farms across four provinces in 2025.';
  const result = diffVersionTexts(older, newer);
  assert.equal(result.hasChanges, true);
  assert.equal(result.modifiedParagraphs, 1);
  assert.equal(result.blocks.length, 1);
  const block = result.blocks[0];
  assert.equal(block.kind, 'modified');
  assert.ok(block.tokens && block.tokens.some(t => t.kind === 'remove' && t.text.includes('42')));
  assert.ok(block.tokens && block.tokens.some(t => t.kind === 'add' && t.text.includes('68')));
  assert.equal(result.addedWords, 3);
  assert.equal(result.removedWords, 3);
});

test('diffWordTokens handles empty older or newer text gracefully', () => {
  const added = diffWordTokens('', 'New thesis statement here');
  assert.equal(added.addedWords, 4);
  assert.equal(added.removedWords, 0);
  assert.equal(added.tokens.length, 1);
  assert.equal(added.tokens[0].kind, 'add');

  const removed = diffWordTokens('Deprecated abstract note', '');
  assert.equal(removed.removedWords, 3);
  assert.equal(removed.addedWords, 0);
});
