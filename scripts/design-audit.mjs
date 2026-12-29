#!/usr/bin/env node
/**
 * Automated Design System Audit for Research Workspace (DESIGN.md)
 *
 * Scans active UI components for design-token drift and anti-slop regressions:
 *  1. Hardcoded light-only Tailwind utilities (bg-white, *-gray-*)
 *  2. Generic AI indigo utilities (*-indigo-*)
 *  3. Sub-12px micro-typography (text-[9px], text-[10px], text-[11px])
 *  4. Thick left accent callout stripes (border-l-4)
 *  5. Global prefers-reduced-motion safeguard in src/styles/globals.css
 *
 * Lines containing `design-audit-ignore` are explicitly exempt (e.g. intentional
 * physical print-page sheets inside a document canvas).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const AUDIT_RULES = [
  {
    id: 'no-hardcoded-light-surface',
    description: 'Use semantic surface/text/border tokens (bg-card, bg-muted, text-foreground, border-border) instead of raw bg-white or *-gray-* utilities.',
    pattern: /\b(?:(?:hover|focus|active|group-hover|disabled):)?(?:bg-white|bg-gray-\d{2,3}|text-gray-\d{2,3}|border-gray-\d{2,3}|divide-gray-\d{2,3}|placeholder:text-gray-\d{2,3})\b/g,
  },
  {
    id: 'no-generic-indigo',
    description: 'Use semantic primary/accent tokens instead of raw *-indigo-* utilities.',
    pattern: /\b(?:(?:hover|focus|active|group-hover):)?(?:bg|text|border|ring)-indigo-\d{2,3}\b/g,
  },
  {
    id: 'no-micro-text',
    description: 'Keep all readable text at >= 12px (text-xs minimum); avoid text-[9px]–text-[11px].',
    pattern: /\btext-\[(?:[0-9]|10|11)px\]/g,
  },
  {
    id: 'no-thick-left-accent',
    description: 'Avoid thick left accent bars (border-l-4); separate content with whitespace or hairline borders.',
    pattern: /\bborder-l-4\b/g,
  },
];

export function auditSource(source, filePath = '<memory>') {
  const findings = [];
  const lines = source.split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.includes('design-audit-ignore')) continue;

    for (const rule of AUDIT_RULES) {
      rule.pattern.lastIndex = 0;
      let match;
      while ((match = rule.pattern.exec(line)) !== null) {
        findings.push({
          file: filePath,
          line: i + 1,
          ruleId: rule.id,
          token: match[0],
          message: rule.description,
        });
      }
    }
  }

  return findings;
}

export function auditCss(cssSource, filePath = 'src/styles/globals.css') {
  const findings = [];
  if (!cssSource.includes('prefers-reduced-motion')) {
    findings.push({
      file: filePath,
      line: 1,
      ruleId: 'reduced-motion-guard',
      token: 'prefers-reduced-motion',
      message: 'Global stylesheet must declare a @media (prefers-reduced-motion: reduce) safeguard.',
    });
  }
  if (!cssSource.includes('@custom-variant dark')) {
    findings.push({
      file: filePath,
      line: 1,
      ruleId: 'dark-variant-guard',
      token: '@custom-variant dark',
      message: 'Tailwind v4 stylesheet must declare @custom-variant dark for class-based dark mode.',
    });
  }
  return findings;
}

function listTsxFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      // Skip vendored shadcn/ui directory — audit active workspace components
      if (entry.name === 'ui') {
        const primitivesPath = path.join(full, 'WorkspacePrimitives.tsx');
        if (fs.existsSync(primitivesPath)) results.push(primitivesPath);
        continue;
      }
      results.push(...listTsxFiles(full));
    } else if (entry.isFile() && /\.(tsx|ts)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

export function auditWorkspace(rootDir = process.cwd()) {
  const componentsDir = path.join(rootDir, 'src', 'app', 'components');
  const globalsCssPath = path.join(rootDir, 'src', 'styles', 'globals.css');

  const files = listTsxFiles(componentsDir).sort();
  const findings = [];

  for (const file of files) {
    const rel = path.relative(rootDir, file);
    const content = fs.readFileSync(file, 'utf8');
    findings.push(...auditSource(content, rel));
  }

  if (fs.existsSync(globalsCssPath)) {
    const css = fs.readFileSync(globalsCssPath, 'utf8');
    findings.push(...auditCss(css, path.relative(rootDir, globalsCssPath)));
  }

  return {
    scannedFiles: files.length,
    findings,
  };
}

function runCli() {
  const { scannedFiles, findings } = auditWorkspace(process.cwd());
  if (findings.length === 0) {
    console.log(`Design audit passed across ${scannedFiles} component files + globals.css (0 violations).`);
    process.exit(0);
  }

  const byFile = new Map();
  for (const f of findings) {
    if (!byFile.has(f.file)) byFile.set(f.file, []);
    byFile.get(f.file).push(f);
  }

  console.error(`Design audit found ${findings.length} violation(s) across ${byFile.size} file(s):`);
  for (const [file, items] of byFile.entries()) {
    console.error(`\n  ${file} (${items.length})`);
    for (const item of items.slice(0, 12)) {
      console.error(`    L${item.line}: [${item.ruleId}] "${item.token}"`);
    }
    if (items.length > 12) {
      console.error(`    ... and ${items.length - 12} more`);
    }
  }
  process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli();
}
