import type { PaperSection, PaperVersion } from '../data/paper';
import type { ProjectMember, ResearchProject } from '../data/projects';

export const BASELINE_SECTION = 'imported-research';
export const importStages = [
  { status: 'Planning', label: 'Proposal or notes' },
  { status: 'Active', label: 'In progress' },
  { status: 'Completed', label: 'Completed' },
] as const;

export type ImportStage = typeof importStages[number]['status'];
export type ImportSource = { kind: 'link'; url: string } | { kind: 'file'; file: File; fileType: string };
export type ImportDraft = { id: number; token: string; importedAt: string; version?: PaperVersion; paperSaved?: boolean };
type ImportDetails = { title: string; status: ImportStage; completedOn: string; nextStep: string; creator: ProjectMember };
type ImportOperations = {
  checkProjects: () => Promise<void>;
  upload: (file: File) => Promise<string>;
  savePaper: (sections: PaperSection[]) => Promise<void>;
  publish: (project: ResearchProject) => Promise<void>;
  onPhase: (phase: string) => void;
  onPrepared: () => void;
};

export async function completeResearchImport(draft: ImportDraft, details: ImportDetails, source: ImportSource, sectionTitles: string[], operations: ImportOperations) {
  operations.onPhase('Connecting to projects…');
  await operations.checkProjects().catch(() => { throw new Error('Couldn’t reach the project list. Your import details are still here; try again.'); });
  if (!draft.version) {
    const base = {
      versionNumber: 1, importedBaseline: true,
      uploadedBy: details.creator.name,
      uploadedAt: new Date(draft.importedAt).toLocaleDateString(),
    };
    if (source.kind === 'file') {
      operations.onPhase('Uploading your private file…');
      const fileId = await operations.upload(source.file).catch(() => { throw new Error('Couldn’t upload the baseline file. Select a valid file or try again.'); });
      draft.version = { ...base, type: 'file', fileId, fileType: source.fileType, url: '' };
    } else {
      draft.version = { ...base, type: 'link', url: source.url };
    }
    operations.onPrepared();
  }
  if (!draft.paperSaved) {
    operations.onPhase('Saving the imported baseline…');
    await operations.savePaper([
      { id: BASELINE_SECTION, title: 'Original research', versions: [draft.version] },
      ...sectionTitles.map((title, index) => ({ id: `section-${index}`, title, versions: [] })),
    ]).catch(() => { throw new Error('Couldn’t save the baseline. Retry to continue with the same file or link.'); });
    draft.paperSaved = true;
  }
  operations.onPhase('Saving your project…');
  const project: ResearchProject = {
    id: draft.id, title: details.title, description: '',
    field: 'Unspecified', status: details.status, progress: details.status === 'Completed' ? 100 : null,
    members: [details.creator], leader: details.creator,
    lastUpdated: 'Just now', createdDate: new Date(draft.importedAt).toLocaleDateString(),
    currentMilestone: details.status === 'Completed' ? 'Research completed' : 'Imported research',
    taskStats: { total: 0, completed: 0 },
    imported: {
      token: draft.token, importedAt: draft.importedAt,
      completedOn: details.status === 'Completed' ? details.completedOn || undefined : undefined,
      nextStep: details.nextStep || undefined,
    },
  };
  await operations.publish(project).catch(() => { throw new Error('The baseline is saved, but the project couldn’t be added to your list. Retry to finish the same import.'); });
  return project;
}
