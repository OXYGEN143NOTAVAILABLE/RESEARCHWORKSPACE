import {
  UNIFIED_MANUSCRIPT_SECTION_ID,
  type PaperSection,
  type PaperVersion,
} from '../data/paper';
import type { Resource } from '../data/resources';

export type TrashItem =
  | {
      id: string;
      kind: 'section';
      title: string;
      deletedAt: string;
      deletedBy: string;
      originalIndex: number;
      section: PaperSection;
    }
  | {
      id: string;
      kind: 'version';
      title: string;
      deletedAt: string;
      deletedBy: string;
      sectionId: string;
      sectionTitle: string;
      version: PaperVersion;
    }
  | {
      id: string;
      kind: 'resource';
      title: string;
      deletedAt: string;
      deletedBy: string;
      originalIndex: number;
      resource: Resource;
    };

function makeTrashId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return `trash-${prefix}-${rand}`;
}

export function trashSection(
  sections: PaperSection[],
  sectionId: string,
  actor: string,
  now = new Date().toISOString(),
): { sections: PaperSection[]; item: TrashItem | null } {
  const index = sections.findIndex(s => s.id === sectionId);
  if (index < 0 || sectionId === UNIFIED_MANUSCRIPT_SECTION_ID) {
    return { sections, item: null };
  }
  const target = sections[index];
  const item: TrashItem = {
    id: makeTrashId('section'),
    kind: 'section',
    title: target.title,
    deletedAt: now,
    deletedBy: actor,
    originalIndex: index,
    section: {
      ...target,
      versions: [...target.versions],
    },
  };
  return {
    sections: sections.filter(s => s.id !== sectionId),
    item,
  };
}

export function restoreTrashedSection(
  sections: PaperSection[],
  item: Extract<TrashItem, { kind: 'section' }>,
): PaperSection[] {
  const existingIds = new Set(sections.map(s => s.id));
  const restoredSection: PaperSection = {
    ...item.section,
    id: existingIds.has(item.section.id) ? `${item.section.id}-restored-${Date.now().toString(36)}` : item.section.id,
    versions: [...item.section.versions],
  };

  const next = [...sections];
  const unifiedIdx = next.findIndex(s => s.id === UNIFIED_MANUSCRIPT_SECTION_ID);
  const maxIndex = unifiedIdx >= 0 ? unifiedIdx : next.length;
  const insertAt = Math.max(0, Math.min(item.originalIndex, maxIndex));
  next.splice(insertAt, 0, restoredSection);
  return next;
}

export function trashVersion(
  sections: PaperSection[],
  sectionId: string,
  versionNumber: number,
  actor: string,
  now = new Date().toISOString(),
): { sections: PaperSection[]; item: TrashItem | null } {
  const section = sections.find(s => s.id === sectionId);
  if (!section) return { sections, item: null };
  const target = section.versions.find(v => v.versionNumber === versionNumber);
  if (!target) return { sections, item: null };

  const item: TrashItem = {
    id: makeTrashId('version'),
    kind: 'version',
    title: `${section.title} · v${target.versionNumber}`,
    deletedAt: now,
    deletedBy: actor,
    sectionId: section.id,
    sectionTitle: section.title,
    version: { ...target },
  };

  const nextSections = sections.map(s =>
    s.id === sectionId
      ? { ...s, versions: s.versions.filter(v => v.versionNumber !== versionNumber) }
      : s,
  );
  return { sections: nextSections, item };
}

export function restoreTrashedVersion(
  sections: PaperSection[],
  item: Extract<TrashItem, { kind: 'version' }>,
): PaperSection[] {
  const targetIndex = sections.findIndex(s => s.id === item.sectionId);
  if (targetIndex < 0) {
    // Recreate section cleanly before unified-manuscript if the original section was also deleted
    const recreated: PaperSection = {
      id: item.sectionId,
      title: item.sectionTitle,
      includeInManuscript: true,
      versions: [{ ...item.version }],
    };
    const next = [...sections];
    const unifiedIdx = next.findIndex(s => s.id === UNIFIED_MANUSCRIPT_SECTION_ID);
    if (unifiedIdx >= 0) next.splice(unifiedIdx, 0, recreated);
    else next.push(recreated);
    return next;
  }

  return sections.map(s => {
    if (s.id !== item.sectionId) return s;
    const exists = s.versions.some(v => v.versionNumber === item.version.versionNumber);
    const restoredVersion: PaperVersion = exists
      ? {
          ...item.version,
          versionNumber: 1 + Math.max(0, ...s.versions.map(v => v.versionNumber)),
        }
      : { ...item.version };

    const merged = [...s.versions, restoredVersion].sort((a, b) => b.versionNumber - a.versionNumber);
    return { ...s, versions: merged };
  });
}

export function trashResource(
  resources: Resource[],
  resourceId: string,
  actor: string,
  now = new Date().toISOString(),
): { resources: Resource[]; item: TrashItem | null } {
  const index = resources.findIndex(r => r.id === resourceId);
  if (index < 0) return { resources, item: null };
  const target = resources[index];
  const item: TrashItem = {
    id: makeTrashId('resource'),
    kind: 'resource',
    title: target.title,
    deletedAt: now,
    deletedBy: actor,
    originalIndex: index,
    resource: { ...target },
  };
  return {
    resources: resources.filter(r => r.id !== resourceId),
    item,
  };
}

export function restoreTrashedResource(
  resources: Resource[],
  item: Extract<TrashItem, { kind: 'resource' }>,
): Resource[] {
  const existingIds = new Set(resources.map(r => r.id));
  const restored: Resource = existingIds.has(item.resource.id)
    ? { ...item.resource, id: `${item.resource.id}-restored-${Date.now().toString(36)}` }
    : { ...item.resource };
  const next = [...resources];
  const insertAt = Math.max(0, Math.min(item.originalIndex, next.length));
  next.splice(insertAt, 0, restored);
  return next;
}

export function removeTrashItem(trash: TrashItem[], trashId: string): TrashItem[] {
  return trash.filter(item => item.id !== trashId);
}
