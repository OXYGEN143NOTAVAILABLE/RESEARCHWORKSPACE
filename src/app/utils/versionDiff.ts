export interface DiffWordToken {
  kind: 'same' | 'add' | 'remove';
  text: string;
}

export interface DiffParagraphBlock {
  kind: 'equal' | 'added' | 'removed' | 'modified';
  beforeText?: string;
  afterText?: string;
  beforeIndex?: number;
  afterIndex?: number;
  tokens?: DiffWordToken[];
}

export interface VersionDiffResult {
  blocks: DiffParagraphBlock[];
  addedWords: number;
  removedWords: number;
  addedParagraphs: number;
  removedParagraphs: number;
  modifiedParagraphs: number;
  unchangedParagraphs: number;
  hasChanges: boolean;
}

function normalizeParagraphs(raw: string): string[] {
  return raw
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map(p => p.trim())
    .filter(Boolean);
}

function tokenizeWords(text: string): string[] {
  return text.match(/\S+|\s+/g) ?? [];
}

function countNonWhitespaceWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
}

function canonicalizeForCompare(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Longest Common Subsequence indices for two string arrays.
 * Falls back to a linear prefix/suffix anchor when inputs are huge so the UI stays instant.
 */
function lcsPairs(a: string[], b: string[], maxCells = 180_000): Array<[number, number]> {
  const n = a.length;
  const m = b.length;
  if (n === 0 || m === 0) return [];

  // Trim common prefix and suffix first for speed
  let start = 0;
  while (start < n && start < m && a[start] === b[start]) start++;
  let endA = n - 1;
  let endB = m - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA--;
    endB--;
  }

  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < start; i++) pairs.push([i, i]);

  const sliceA = a.slice(start, endA + 1);
  const sliceB = b.slice(start, endB + 1);

  if (sliceA.length > 0 && sliceB.length > 0 && sliceA.length * sliceB.length <= maxCells) {
    const rows = sliceA.length;
    const cols = sliceB.length;
    const dp = new Uint32Array((rows + 1) * (cols + 1));
    const stride = cols + 1;

    for (let i = rows - 1; i >= 0; i--) {
      const rowOffset = i * stride;
      const nextRowOffset = (i + 1) * stride;
      for (let j = cols - 1; j >= 0; j--) {
        if (sliceA[i] === sliceB[j]) {
          dp[rowOffset + j] = dp[nextRowOffset + j + 1] + 1;
        } else {
          const down = dp[nextRowOffset + j];
          const right = dp[rowOffset + j + 1];
          dp[rowOffset + j] = down >= right ? down : right;
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < rows && j < cols) {
      if (sliceA[i] === sliceB[j]) {
        pairs.push([start + i, start + j]);
        i++;
        j++;
      } else if (dp[(i + 1) * stride + j] >= dp[i * stride + j + 1]) {
        i++;
      } else {
        j++;
      }
    }
  }

  for (let offset = 1; endA + offset < n; offset++) {
    pairs.push([endA + offset, endB + offset]);
  }

  return pairs;
}

export function diffWordTokens(beforeText: string, afterText: string): {
  tokens: DiffWordToken[];
  addedWords: number;
  removedWords: number;
} {
  const beforeTokens = tokenizeWords(beforeText);
  const afterTokens = tokenizeWords(afterText);
  const matches = lcsPairs(beforeTokens, afterTokens, 120_000);

  const raw: DiffWordToken[] = [];
  let i = 0;
  let j = 0;

  for (const [mi, mj] of matches) {
    while (i < mi) {
      raw.push({ kind: 'remove', text: beforeTokens[i++] });
    }
    while (j < mj) {
      raw.push({ kind: 'add', text: afterTokens[j++] });
    }
    raw.push({ kind: 'same', text: afterTokens[mj] });
    i = mi + 1;
    j = mj + 1;
  }
  while (i < beforeTokens.length) raw.push({ kind: 'remove', text: beforeTokens[i++] });
  while (j < afterTokens.length) raw.push({ kind: 'add', text: afterTokens[j++] });

  // Merge consecutive tokens of the same kind for clean DOM rendering
  const tokens: DiffWordToken[] = [];
  let addedWords = 0;
  let removedWords = 0;
  for (const tok of raw) {
    if (tok.kind === 'add') addedWords += countNonWhitespaceWords(tok.text);
    if (tok.kind === 'remove') removedWords += countNonWhitespaceWords(tok.text);
    const prev = tokens[tokens.length - 1];
    if (prev && prev.kind === tok.kind) {
      prev.text += tok.text;
    } else {
      tokens.push({ ...tok });
    }
  }

  return { tokens, addedWords, removedWords };
}

function paragraphSimilarity(a: string, b: string): number {
  const wordsA = new Set(canonicalizeForCompare(a).toLowerCase().split(' ').filter(Boolean));
  const wordsB = new Set(canonicalizeForCompare(b).toLowerCase().split(' ').filter(Boolean));
  if (wordsA.size === 0 || wordsB.size === 0) return 0;
  let overlap = 0;
  for (const w of wordsA) if (wordsB.has(w)) overlap++;
  return (2 * overlap) / (wordsA.size + wordsB.size);
}

/**
 * Compares two version texts (draft markdown or extracted PDF/DOCX text)
 * into clean paragraph-level blocks with word-level inline diffs on revised paragraphs.
 */
export function diffVersionTexts(olderText: string, newerText: string): VersionDiffResult {
  const oldParas = normalizeParagraphs(olderText);
  const newParas = normalizeParagraphs(newerText);

  const oldCanon = oldParas.map(canonicalizeForCompare);
  const newCanon = newParas.map(canonicalizeForCompare);
  const matches = lcsPairs(oldCanon, newCanon, 80_000);

  const blocks: DiffParagraphBlock[] = [];
  let addedWords = 0;
  let removedWords = 0;
  let addedParagraphs = 0;
  let removedParagraphs = 0;
  let modifiedParagraphs = 0;
  let unchangedParagraphs = 0;

  const flushGap = (oldStart: number, oldEnd: number, newStart: number, newEnd: number) => {
    const oldSlice = oldParas.slice(oldStart, oldEnd);
    const newSlice = newParas.slice(newStart, newEnd);
    let oi = 0;
    let ni = 0;

    while (oi < oldSlice.length && ni < newSlice.length) {
      const before = oldSlice[oi];
      const after = newSlice[ni];
      if (paragraphSimilarity(before, after) >= 0.28) {
        const wordDiff = diffWordTokens(before, after);
        addedWords += wordDiff.addedWords;
        removedWords += wordDiff.removedWords;
        modifiedParagraphs++;
        blocks.push({
          kind: 'modified',
          beforeText: before,
          afterText: after,
          beforeIndex: oldStart + oi + 1,
          afterIndex: newStart + ni + 1,
          tokens: wordDiff.tokens,
        });
        oi++;
        ni++;
      } else {
        // Emit removed first, then added so non-matching paragraphs stay clear
        removedWords += countNonWhitespaceWords(before);
        removedParagraphs++;
        blocks.push({
          kind: 'removed',
          beforeText: before,
          beforeIndex: oldStart + oi + 1,
        });
        oi++;
      }
    }

    while (oi < oldSlice.length) {
      const before = oldSlice[oi];
      removedWords += countNonWhitespaceWords(before);
      removedParagraphs++;
      blocks.push({
        kind: 'removed',
        beforeText: before,
        beforeIndex: oldStart + oi + 1,
      });
      oi++;
    }

    while (ni < newSlice.length) {
      const after = newSlice[ni];
      addedWords += countNonWhitespaceWords(after);
      addedParagraphs++;
      blocks.push({
        kind: 'added',
        afterText: after,
        afterIndex: newStart + ni + 1,
      });
      ni++;
    }
  };

  let prevOld = 0;
  let prevNew = 0;
  for (const [mi, mj] of matches) {
    if (prevOld < mi || prevNew < mj) {
      flushGap(prevOld, mi, prevNew, mj);
    }
    unchangedParagraphs++;
    blocks.push({
      kind: 'equal',
      beforeText: oldParas[mi],
      afterText: newParas[mj],
      beforeIndex: mi + 1,
      afterIndex: mj + 1,
    });
    prevOld = mi + 1;
    prevNew = mj + 1;
  }

  if (prevOld < oldParas.length || prevNew < newParas.length) {
    flushGap(prevOld, oldParas.length, prevNew, newParas.length);
  }

  const hasChanges = addedParagraphs > 0 || removedParagraphs > 0 || modifiedParagraphs > 0;

  return {
    blocks,
    addedWords,
    removedWords,
    addedParagraphs,
    removedParagraphs,
    modifiedParagraphs,
    unchangedParagraphs,
    hasChanges,
  };
}
