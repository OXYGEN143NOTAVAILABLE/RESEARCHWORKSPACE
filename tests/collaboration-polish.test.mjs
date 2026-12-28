import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { initialsFromName, matchesMention } from '../supabase/functions/server/collaboration-helpers.ts';

function parseBlockTokens(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\n\\}`, 'm'));
  assert.ok(match, `Expected CSS block for selector: ${selector}`);
  const tokens = {};
  for (const line of match[1].split('\n')) {
    const m = line.match(/^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/i);
    if (m) tokens[m[1]] = m[2].trim();
  }
  return tokens;
}

function resolveColor(tokens, key, depth = 0) {
  assert.ok(depth < 8, `Circular CSS variable reference for ${key}`);
  const raw = tokens[key];
  assert.ok(raw, `Missing CSS variable ${key}`);
  const varMatch = raw.match(/^var\((--[a-z0-9-]+)\)$/i);
  if (varMatch) return resolveColor(tokens, varMatch[1], depth + 1);
  assert.match(raw, /^#[0-9a-f]{6}$/i, `Expected 6-digit hex color for ${key}, got ${raw}`);
  return raw;
}

function relativeLuminance(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const toLinear = c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

test('initialsFromName produces two-letter collaborator initials across multi-word, single-word, and empty names', () => {
  assert.equal(initialsFromName('Maria Santos'), 'MS');
  assert.equal(initialsFromName('  Ana   Maria   Reyes  '), 'AM');
  assert.equal(initialsFromName('Elena'), 'EL');
  assert.equal(initialsFromName('X'), 'X');
  assert.equal(initialsFromName('   '), 'TM');
});

test('matchesMention supports multiple display names, punctuation boundaries, regex characters, and avoids substring false positives', () => {
  assert.equal(matchesMention('Please check @Maria Santos before Friday.', ['Maria Santos']), true);
  assert.equal(matchesMention('@Maria Santos, can you review Chapter 2?', ['Maria Santos']), true);
  assert.equal(matchesMention('Tagged @Maria Santos! (urgent)', ['Maria Santos']), true);
  // Matches either invite display name or updated profile name
  assert.equal(matchesMention('Looping in @M. Santos on methodology.', ['Maria Santos', 'M. Santos']), true);
  // Escapes regex metacharacters cleanly
  assert.equal(matchesMention('See @Alex (Lead)+note for table 1.', ['Alex (Lead)+note']), true);
  // Does not match mid-word emails or partial prefix names
  assert.equal(matchesMention('Email maria@Maria Santos.edu or @Maria Santosh', ['Maria Santos']), false);
  assert.equal(matchesMention('General note without mentions.', ['Maria Santos', '', null, undefined]), false);
});

test('dark-mode palettes maintain WCAG AA (>= 4.5:1) contrast for semantic surfaces and status/category badges', async () => {
  const css = await readFile(new URL('../src/styles/globals.css', import.meta.url), 'utf8');
  const darkBase = parseBlockTokens(css, '.dark');
  const neutralDark = { ...darkBase, ...parseBlockTokens(css, ':root.dark[data-workspace-palette="neutral"]') };
  const contrastDark = { ...darkBase, ...parseBlockTokens(css, ':root.dark[data-workspace-palette="contrast"]') };

  const palettes = [
    ['Warm Paper Dark', darkBase],
    ['Neutral Dark', neutralDark],
    ['High Contrast Dark', contrastDark],
  ];

  const semanticPairs = [
    ['--foreground', '--background'],
    ['--foreground', '--card'],
    ['--secondary-foreground', '--card'],
    ['--secondary-foreground', '--secondary'],
    ['--muted-foreground', '--background'],
    ['--muted-foreground', '--card'],
    ['--primary-foreground', '--primary'],
    ['--accent-foreground', '--accent'],
    ['--destructive', '--card'],
    ['--sidebar-foreground', '--sidebar'],
    ['--sidebar-primary-foreground', '--sidebar-primary'],
  ];

  const statusBadgePairs = [
    ['--color-red-700', '--color-red-50'],
    ['--color-red-600', '--color-red-50'],
    ['--color-red-500', '--card'],
    ['--color-green-700', '--color-green-100'],
    ['--color-green-700', '--color-green-50'],
    ['--color-amber-900', '--color-amber-100'],
    ['--color-amber-700', '--color-amber-50'],
    ['--color-orange-600', '--color-orange-50'],
    ['--color-purple-600', '--color-purple-50'],
    ['--color-violet-800', '--color-violet-50'],
    ['--color-teal-800', '--color-teal-50'],
    ['--color-rose-800', '--color-rose-50'],
    ['--color-slate-800', '--color-slate-50'],
    ['--color-blue-700', '--color-blue-50'],
    ['--color-blue-600', '--card'],
  ];

  for (const [paletteName, tokens] of palettes) {
    for (const [fgKey, bgKey] of [...semanticPairs, ...statusBadgePairs]) {
      const fg = resolveColor(tokens, fgKey);
      const bg = resolveColor(tokens, bgKey);
      const ratio = contrastRatio(fg, bg);
      assert.ok(
        ratio >= 4.5,
        `${paletteName}: contrast for ${fgKey} (${fg}) on ${bgKey} (${bg}) is ${ratio.toFixed(2)}:1 (< 4.5:1)`,
      );
    }
  }
});
