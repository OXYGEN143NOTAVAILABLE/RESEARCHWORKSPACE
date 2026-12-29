import test from 'node:test';
import assert from 'node:assert/strict';
import { auditSource, auditCss } from '../scripts/design-audit.mjs';

test('auditSource flags hardcoded light-only surfaces and gray utilities', () => {
  const sample = `
    <div className="bg-white border border-gray-200 text-gray-800 hover:bg-gray-50">
      <p className="text-gray-500">Hello</p>
    </div>
  `;
  const findings = auditSource(sample, 'Sample.tsx');
  assert.equal(findings.length, 5);
  assert.ok(findings.every((f) => f.ruleId === 'no-hardcoded-light-surface'));
});

test('auditSource flags generic indigo, sub-12px micro text, and border-l-4', () => {
  const sample = `
    <aside className="border-l-4 border-indigo-500 bg-indigo-50">
      <span className="text-[10px] text-indigo-700">Badge</span>
      <span className="text-[11px]">Tiny</span>
    </aside>
  `;
  const findings = auditSource(sample, 'Slop.tsx');
  const ruleIds = new Set(findings.map((f) => f.ruleId));
  assert.ok(ruleIds.has('no-thick-left-accent'));
  assert.ok(ruleIds.has('no-generic-indigo'));
  assert.ok(ruleIds.has('no-micro-text'));
});

test('auditSource accepts semantic tokens, >=12px text, and explicit ignore comment', () => {
  const sample = `
    <section className="rounded-xl border border-border bg-card text-foreground">
      <h2 className="text-lg font-semibold">Clean</h2>
      <p className="text-xs text-muted-foreground tabular-nums">12px metadata</p>
      <div className="bg-white text-black" /* design-audit-ignore: physical print sheet */ />
    </section>
  `;
  const findings = auditSource(sample, 'Clean.tsx');
  assert.equal(findings.length, 0);
});

test('auditCss enforces prefers-reduced-motion and dark custom-variant', () => {
  assert.equal(auditCss('body { color: black; }').length, 2);
  assert.equal(
    auditCss('@custom-variant dark (&:is(.dark *));\n@media (prefers-reduced-motion: reduce) {}').length,
    0,
  );
});
