import {
  UNIFIED_MANUSCRIPT_SECTION_ID,
  isCanonicalChapterSection,
  type ManuscriptCompositionMember,
  type ManuscriptCompositionMeta,
  type PaperSection,
  type PaperVersion,
} from '../data/paper.ts';
import type { DetectedSection } from './documentIntelligence';
import { documentStats } from './documentViewer.ts';

export const BASELINE_SECTION_ID = 'imported-research';

export interface DuplicateImportMatch {
  matchedBy: 'fingerprint' | 'fileId';
  sectionTitle: string;
  versionNumber: number;
  fileName?: string;
}

export function findDuplicateImport(
  sections: PaperSection[],
  fingerprint?: string,
  sourceFileId?: string,
): DuplicateImportMatch | null {
  for (const section of sections) {
    if (section.sourceMapping?.sourceFingerprint && fingerprint && section.sourceMapping.sourceFingerprint === fingerprint) {
      return {
        matchedBy: 'fingerprint',
        sectionTitle: section.title,
        versionNumber: section.versions[0]?.versionNumber ?? 1,
        fileName: section.sourceMapping.sourceFileName,
      };
    }
    if (section.sourceMapping?.sourceFileId && sourceFileId && section.sourceMapping.sourceFileId === sourceFileId) {
      return {
        matchedBy: 'fileId',
        sectionTitle: section.title,
        versionNumber: section.versions[0]?.versionNumber ?? 1,
        fileName: section.sourceMapping.sourceFileName,
      };
    }
    for (const version of section.versions) {
      const vFp = version.sourceFingerprint ?? version.sourceMapping?.sourceFingerprint;
      if (fingerprint && vFp === fingerprint) {
        return {
          matchedBy: 'fingerprint',
          sectionTitle: section.title,
          versionNumber: version.versionNumber,
          fileName: version.sourceMapping?.sourceFileName ?? version.title,
        };
      }
      const vFileId = version.fileId ?? version.sourceMapping?.sourceFileId;
      if (sourceFileId && vFileId === sourceFileId) {
        return {
          matchedBy: 'fileId',
          sectionTitle: section.title,
          versionNumber: version.versionNumber,
          fileName: version.sourceMapping?.sourceFileName ?? version.title,
        };
      }
    }
  }
  return null;
}

const CHAPTER_ROMAN_OR_WORD: Record<string, number> = {
  i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
};

function normalizeSectionKey(title: string): string {
  const lower = title.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const chapterMatch = lower.match(
    /^chapter\s+([1-9]\d?|[ivx]{1,4}|one|two|three|four|five|six|seven|eight|nine|ten)\b/,
  );
  if (chapterMatch) {
    const tok = chapterMatch[1];
    const num = /^\d+$/.test(tok) ? Number(tok) : CHAPTER_ROMAN_OR_WORD[tok];
    if (num) return `chapter-${num}`;
  }
  if (/^(?:research proposal|thesis proposal|project proposal|proposal)\b/.test(lower)) return 'proposal';
  if (/^(?:references|bibliography|works cited|literature cited)\b/.test(lower)) return 'references';
  if (/^appendi/.test(lower)) return 'appendices';
  if (/^final manuscript\b/.test(lower)) return 'final-manuscript';

  // Standard 5-chapter headings without an explicit "Chapter N" prefix
  const unprefixed = lower.replace(/^(?:\d+|[ivx]{1,4})\s+/, '');
  if (/^(?:introduction|background of the study|the problem and its background|the problem and its setting)$/.test(unprefixed)) {
    return 'chapter-1';
  }
  if (/^(?:review of related literature and studies|review of related literature|review of literature|literature review|related work|theoretical framework)$/.test(unprefixed)) {
    return 'chapter-2';
  }
  if (/^(?:methods|methodology|research methodology|materials and methods|methodology and research design|research design and methodology|research design)$/.test(unprefixed)) {
    return 'chapter-3';
  }
  if (/^(?:results|findings|results and discussion|presentation analysis and interpretation of data)$/.test(unprefixed)) {
    return 'chapter-4';
  }
  if (/^(?:conclusion|conclusions|summary of findings conclusions and recommendations|summary conclusions and recommendations|conclusions and recommendations|concluding remarks)$/.test(unprefixed)) {
    return 'chapter-5';
  }
  return lower;
}

export interface ApplyScrapedOptions {
  sourceFileId?: string;
  sourceFileName: string;
  sourceFileType: string;
  sourceFingerprint: string;
  uploadedBy: string;
  importedAt?: string;
  preserveExistingEmptyDefaults?: boolean;
}

/**
 * Applies confirmed Paper Scraper sections into a project's PaperSection[] list:
 * - Preserves the immutable original file under `imported-research` without overwriting previous baselines.
 * - Maps detected sections onto matching existing sections (adding a new version cleanly) or creates new sections.
 * - Never invents missing chapters when creating a new project from a 3-chapter proposal or IMRaD paper.
 */
export function applyScrapedSectionsToProject(
  existingSections: PaperSection[],
  extractedSections: DetectedSection[],
  options: ApplyScrapedOptions,
): PaperSection[] {
  const importedAt = options.importedAt ?? new Date().toISOString();
  const displayDate = new Date(importedAt).toLocaleDateString();
  const confirmed = extractedSections.filter(section => section.included);

  // Clone existing sections cleanly
  let next: PaperSection[] = existingSections.map(section => ({
    ...section,
    versions: [...section.versions],
  }));

  // 1. Preserve immutable original manuscript under `imported-research`
  if (options.sourceFileId) {
    const baselineIndex = next.findIndex(s => s.id === BASELINE_SECTION_ID);
    const existingBaseline = baselineIndex >= 0 ? next[baselineIndex] : undefined;
    const alreadyStored = existingBaseline?.versions.some(
      v => v.fileId === options.sourceFileId || v.sourceFingerprint === options.sourceFingerprint,
    );
    if (!alreadyStored) {
      const nextBaselineNum = 1 + Math.max(0, ...(existingBaseline?.versions.map(v => v.versionNumber) ?? []));
      const baselineVersion: PaperVersion = {
        versionNumber: nextBaselineNum,
        type: 'file',
        fileType: options.sourceFileType,
        fileId: options.sourceFileId,
        url: '',
        title: options.sourceFileName,
        uploadedBy: options.uploadedBy,
        uploadedAt: displayDate,
        importedBaseline: true,
        sourceFingerprint: options.sourceFingerprint,
        changeNote: `Original manuscript (${options.sourceFileName})`,
      };
      if (baselineIndex >= 0) {
        next[baselineIndex] = {
          ...next[baselineIndex],
          versions: [baselineVersion, ...next[baselineIndex].versions],
        };
      } else {
        next = [
          {
            id: BASELINE_SECTION_ID,
            title: 'Original research',
            versions: [baselineVersion],
            includeInManuscript: false,
          },
          ...next,
        ];
      }
    }
  }

  // If this is a brand-new project (no existing versions anywhere except baseline),
  // avoid carrying over unrequested default chapters that weren't in the manuscript.
  const hasExistingChapterContent = next.some(
    s => isCanonicalChapterSection(s) && s.versions.length > 0,
  );
  if (!hasExistingChapterContent && !options.preserveExistingEmptyDefaults && confirmed.length > 0) {
    next = next.filter(s => !isCanonicalChapterSection(s));
  }

  // 2. Map each confirmed extracted section onto matching existing section or create a new one
  const upperFormat = options.sourceFileType.toUpperCase();
  const preserveOriginalFile = Boolean(
    options.sourceFileId && (upperFormat === 'PDF' || upperFormat === 'DOCX'),
  );
  const matchedIndices = new Set<number>();
  for (let idx = 0; idx < confirmed.length; idx++) {
    const detected = confirmed[idx];
    const nextDetected = confirmed[idx + 1];
    const detectedKey = normalizeSectionKey(detected.title);
    const matchIndex = next.findIndex((section, index) => {
      if (!isCanonicalChapterSection(section) || matchedIndices.has(index)) return false;
      return normalizeSectionKey(section.title) === detectedKey;
    });

    const sourceMapping = {
      sourceFileId: options.sourceFileId,
      sourceFileName: options.sourceFileName,
      sourceFingerprint: options.sourceFingerprint,
      startPage: detected.startPage,
      endPage: detected.endPage,
      extractedAt: importedAt,
      sectionTitle: detected.title,
      nextSectionTitle: nextDetected?.title,
    };

    const pageNote =
      detected.startPage === detected.endPage
        ? `Extracted from ${options.sourceFileName} (p. ${detected.startPage})`
        : `Extracted from ${options.sourceFileName} (pp. ${detected.startPage}–${detected.endPage})`;

    if (matchIndex >= 0) {
      matchedIndices.add(matchIndex);
      const target = next[matchIndex];
      const nextVersionNum = 1 + Math.max(0, ...target.versions.map(v => v.versionNumber));
      const chapterVersion: PaperVersion = preserveOriginalFile
        ? {
            versionNumber: nextVersionNum,
            type: 'file',
            fileType: upperFormat,
            fileId: options.sourceFileId,
            url: '',
            title: detected.title,
            draftText: detected.content,
            uploadedBy: options.uploadedBy,
            uploadedAt: displayDate,
            importedBaseline: target.versions.length === 0,
            changeNote: pageNote,
            sourceFingerprint: options.sourceFingerprint,
            sourceMapping,
          }
        : {
            versionNumber: nextVersionNum,
            type: 'draft',
            url: '',
            draftText: detected.content,
            draftSnapshot: false,
            uploadedBy: options.uploadedBy,
            uploadedAt: displayDate,
            importedBaseline: target.versions.length === 0,
            changeNote: pageNote,
            sourceFingerprint: options.sourceFingerprint,
            sourceMapping,
          };
      next[matchIndex] = {
        ...target,
        title: detected.title,
        sectionType: detected.sectionType,
        includeInManuscript: target.includeInManuscript ?? true,
        sourceMapping,
        versions: [chapterVersion, ...target.versions],
      };
    } else {
      const slug = detected.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 36);
      let candidateId = `scraped-${slug || 'section'}`;
      let suffix = 2;
      while (next.some(s => s.id === candidateId)) {
        candidateId = `scraped-${slug || 'section'}-${suffix++}`;
      }

      const chapterVersion: PaperVersion = preserveOriginalFile
        ? {
            versionNumber: 1,
            type: 'file',
            fileType: upperFormat,
            fileId: options.sourceFileId,
            url: '',
            title: detected.title,
            draftText: detected.content,
            uploadedBy: options.uploadedBy,
            uploadedAt: displayDate,
            importedBaseline: true,
            changeNote: pageNote,
            sourceFingerprint: options.sourceFingerprint,
            sourceMapping,
          }
        : {
            versionNumber: 1,
            type: 'draft',
            url: '',
            draftText: detected.content,
            draftSnapshot: false,
            uploadedBy: options.uploadedBy,
            uploadedAt: displayDate,
            importedBaseline: true,
            changeNote: pageNote,
            sourceFingerprint: options.sourceFingerprint,
            sourceMapping,
          };

      const unifiedIndex = next.findIndex(s => s.id === UNIFIED_MANUSCRIPT_SECTION_ID);
      const newSection: PaperSection = {
        id: candidateId,
        title: detected.title,
        sectionType: detected.sectionType,
        includeInManuscript: true,
        sourceMapping,
        versions: [chapterVersion],
      };
      if (unifiedIndex >= 0) {
        next.splice(unifiedIndex, 0, newSection);
      } else {
        next.push(newSection);
      }
    }
  }

  return next;
}

// ─── Unified Manuscript Composition & Stale Detection ─────────────────────────

export interface AssembledChapterItem {
  sectionId: string;
  title: string;
  versionNumber: number;
  versionLabel: string;
  kind: 'text' | 'link' | 'binary-file' | 'empty';
  content: string;
  url?: string;
  fileType?: string;
  warning?: string;
  pageSpan?: string;
}

export interface AssembledManuscript {
  title: string;
  items: AssembledChapterItem[];
  members: ManuscriptCompositionMember[];
  markdown: string;
  plainText: string;
  html: string;
  wordCount: number;
  estimatedPages: number;
  warnings: string[];
}

export function getCanonicalChapters(sections: PaperSection[]): PaperSection[] {
  return sections.filter(isCanonicalChapterSection);
}

export function getManuscriptCompositions(sections: PaperSection[]): PaperVersion[] {
  const container = sections.find(s => s.id === UNIFIED_MANUSCRIPT_SECTION_ID);
  return container ? [...container.versions].filter(v => !!v.compositionMeta) : [];
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function assembleUnifiedManuscript(
  sections: PaperSection[],
  options: {
    documentTitle?: string;
    selectedVersions?: Record<string, number>;
    extractedFallbacks?: Record<string, string>;
  } = {},
): AssembledManuscript {
  const title = options.documentTitle?.trim() || 'Unified Manuscript';
  const canonical = getCanonicalChapters(sections).filter(
    section => section.includeInManuscript !== false && section.versions.length > 0,
  );

  const items: AssembledChapterItem[] = [];
  const members: ManuscriptCompositionMember[] = [];
  const warnings: string[] = [];

  for (const section of canonical) {
    const requestedVersionNum = options.selectedVersions?.[section.id];
    const version =
      (requestedVersionNum != null
        ? section.versions.find(v => v.versionNumber === requestedVersionNum)
        : undefined) ?? section.versions[0];
    if (!version) continue;

    members.push({
      sectionId: section.id,
      title: section.title,
      versionNumber: version.versionNumber,
    });

    const mapping = version.sourceMapping ?? section.sourceMapping;
    const pageSpan =
      mapping?.startPage && mapping?.endPage
        ? mapping.startPage === mapping.endPage
          ? `p. ${mapping.startPage}`
          : `pp. ${mapping.startPage}–${mapping.endPage}`
        : undefined;

    if (version.type === 'draft') {
      const text = (version.draftText ?? '').trim();
      items.push({
        sectionId: section.id,
        title: section.title,
        versionNumber: version.versionNumber,
        versionLabel: `v${version.versionNumber}`,
        kind: text ? 'text' : 'empty',
        content: text,
        pageSpan,
        warning: text ? undefined : 'This draft version is currently empty.',
      });
    } else if (version.type === 'link') {
      const warning = `External link (${version.url || 'unavailable'}) is not embedded directly in text assembly.`;
      warnings.push(`${section.title}: ${warning}`);
      items.push({
        sectionId: section.id,
        title: section.title,
        versionNumber: version.versionNumber,
        versionLabel: `v${version.versionNumber}`,
        kind: 'link',
        content: '',
        url: version.url,
        warning,
        pageSpan,
      });
    } else {
      const fallbackKey = `${section.id}:${version.versionNumber}`;
      const extracted = (version.draftText ?? options.extractedFallbacks?.[fallbackKey] ?? '').trim();
      if (extracted) {
        items.push({
          sectionId: section.id,
          title: section.title,
          versionNumber: version.versionNumber,
          versionLabel: `v${version.versionNumber}`,
          kind: 'text',
          content: extracted,
          fileType: version.fileType,
          pageSpan,
        });
      } else {
        const format = version.fileType?.toUpperCase() || 'file';
        const warning = `${format} attachment has not been converted into an editable draft yet. Open the chapter or extract text to include its body.`;
        warnings.push(`${section.title}: ${warning}`);
        items.push({
          sectionId: section.id,
          title: section.title,
          versionNumber: version.versionNumber,
          versionLabel: `v${version.versionNumber}`,
          kind: 'binary-file',
          content: '',
          fileType: format,
          warning,
          pageSpan,
        });
      }
    }
  }

  const markdownParts = [`# ${title}\n`];
  const plainParts = [title];
  const htmlParts = [`<h1>${escapeHtml(title)}</h1>`];

  for (const item of items) {
    markdownParts.push(`## ${item.title}\n`);
    plainParts.push(item.title);
    htmlParts.push(`<h2>${escapeHtml(item.title)}</h2>`);

    if (item.kind === 'text' && item.content) {
      markdownParts.push(`${item.content}\n`);
      plainParts.push(item.content);
      const paragraphs = item.content
        .split(/\n{2,}/)
        .map(p => p.trim())
        .filter(Boolean)
        .map(p => `<p>${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`)
        .join('\n');
      htmlParts.push(paragraphs);
    } else if (item.warning) {
      markdownParts.push(`> *[${item.warning}]*\n`);
      htmlParts.push(`<p><em>[${escapeHtml(item.warning)}]</em></p>`);
    }
  }

  const plainText = plainParts.join('\n\n').trim();
  const stats = documentStats(plainText);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: Georgia, "Times New Roman", serif; max-width: 740px; margin: 40px auto; line-height: 1.7; color: #1c1917; padding: 0 24px; }
  h1 { font-size: 26px; margin-bottom: 24px; border-bottom: 1px solid #d6d3d1; padding-bottom: 12px; }
  h2 { font-size: 20px; margin-top: 32px; margin-bottom: 12px; page-break-after: avoid; }
  p { margin: 0 0 14px; text-align: justify; }
</style>
</head>
<body>
${htmlParts.join('\n')}
</body>
</html>`;

  return {
    title,
    items,
    members,
    markdown: markdownParts.join('\n').trim() + '\n',
    plainText,
    html,
    wordCount: stats.words,
    estimatedPages: stats.pages,
    warnings,
  };
}

export function isCompositionStale(
  latestComposition: ManuscriptCompositionMeta | undefined,
  sections: PaperSection[],
): { stale: boolean; reasons: string[] } {
  if (!latestComposition || !Array.isArray(latestComposition.includedSections)) {
    return { stale: false, reasons: [] };
  }

  const liveIncluded = getCanonicalChapters(sections).filter(
    s => s.includeInManuscript !== false && s.versions.length > 0,
  );
  const reasons: string[] = [];

  const savedById = new Map(latestComposition.includedSections.map(item => [item.sectionId, item]));
  const liveById = new Map(liveIncluded.map(section => [section.id, section]));

  // Check removed / excluded sections
  for (const saved of latestComposition.includedSections) {
    const live = liveById.get(saved.sectionId);
    if (!live) {
      reasons.push(`"${saved.title}" was excluded or removed since Composition v${latestComposition.compositionVersion}.`);
      continue;
    }
    const currentVersion = live.versions[0]?.versionNumber;
    if (currentVersion !== saved.versionNumber) {
      reasons.push(`"${live.title}" changed from v${saved.versionNumber} to v${currentVersion}.`);
    }
    if (live.title !== saved.title) {
      reasons.push(`"${saved.title}" was renamed to "${live.title}".`);
    }
  }

  // Check newly added / included sections
  for (const live of liveIncluded) {
    if (!savedById.has(live.id)) {
      reasons.push(`"${live.title}" was added to the manuscript.`);
    }
  }

  // Check chapter order changes (among shared sections)
  const savedOrder = latestComposition.includedSections
    .map(item => item.sectionId)
    .filter(id => liveById.has(id));
  const liveOrder = liveIncluded
    .map(section => section.id)
    .filter(id => savedById.has(id));
  if (
    savedOrder.length === liveOrder.length &&
    savedOrder.some((id, index) => id !== liveOrder[index])
  ) {
    reasons.push('Chapter order changed since the latest assembly.');
  }

  return { stale: reasons.length > 0, reasons };
}

export function saveManuscriptComposition(
  sections: PaperSection[],
  assembled: AssembledManuscript,
  authorName: string,
  noteOrOptions?: string | { note?: string; releaseName?: string },
): { sections: PaperSection[]; compositionVersion: number } {
  const options = typeof noteOrOptions === 'string'
    ? { note: noteOrOptions }
    : (noteOrOptions ?? {});
  const releaseName = options.releaseName?.trim() || undefined;
  const note = options.note?.trim() || undefined;

  const existingContainer = sections.find(s => s.id === UNIFIED_MANUSCRIPT_SECTION_ID);
  const existingCompositions = existingContainer?.versions ?? [];
  const nextCompVersion =
    1 + Math.max(0, ...existingCompositions.map(v => v.compositionMeta?.compositionVersion ?? v.versionNumber));
  const assembledAt = new Date().toISOString();

  const snapshotVersion: PaperVersion = {
    versionNumber: nextCompVersion,
    type: 'draft',
    url: '',
    title: assembled.title,
    draftText: assembled.markdown,
    draftSnapshot: true,
    uploadedBy: authorName,
    uploadedAt: new Date(assembledAt).toLocaleDateString(),
    changeNote:
      note ||
      (releaseName
        ? `${releaseName} — ${assembled.members.length} ${assembled.members.length === 1 ? 'section' : 'sections'} (${assembled.wordCount.toLocaleString()} words)`
        : `Assembled ${assembled.members.length} ${assembled.members.length === 1 ? 'section' : 'sections'} (${assembled.wordCount.toLocaleString()} words)`),
    compositionMeta: {
      compositionVersion: nextCompVersion,
      assembledAt,
      includedSections: assembled.members,
      note,
      releaseName,
    },
  };

  if (existingContainer) {
    return {
      compositionVersion: nextCompVersion,
      sections: sections.map(section =>
        section.id === UNIFIED_MANUSCRIPT_SECTION_ID
          ? { ...section, versions: [snapshotVersion, ...section.versions] }
          : section,
      ),
    };
  }

  return {
    compositionVersion: nextCompVersion,
    sections: [
      ...sections,
      {
        id: UNIFIED_MANUSCRIPT_SECTION_ID,
        title: 'Unified Manuscript',
        includeInManuscript: false,
        versions: [snapshotVersion],
      },
    ],
  };
}

export function renameManuscriptRelease(
  sections: PaperSection[],
  compositionVersion: number,
  releaseName: string,
  note?: string,
): PaperSection[] {
  const cleanName = releaseName.trim() || undefined;
  const cleanNote = note !== undefined ? note.trim() || undefined : undefined;
  return sections.map(section => {
    if (section.id !== UNIFIED_MANUSCRIPT_SECTION_ID) return section;
    return {
      ...section,
      versions: section.versions.map(version => {
        const verNum = version.compositionMeta?.compositionVersion ?? version.versionNumber;
        if (verNum !== compositionVersion || !version.compositionMeta) return version;
        return {
          ...version,
          changeNote: cleanNote ?? version.changeNote,
          compositionMeta: {
            ...version.compositionMeta,
            releaseName: cleanName,
            note: note !== undefined ? cleanNote : version.compositionMeta.note,
          },
        };
      }),
    };
  });
}

export function exportChapterMarkdown(section: PaperSection, version?: PaperVersion): string {
  const active = version ?? section.versions[0];
  const body = active?.type === 'draft' ? (active.draftText ?? '').trim() : '';
  return `# ${section.title}\n\n${body}\n`;
}

export function triggerTextDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
