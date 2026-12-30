import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  GitMerge,
  Layers,
  Plus,
  RefreshCw,
  Scissors,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import { useCurrentUser } from '../context/CurrentUser';
import { useProjects } from '../context/ProjectsContext';
import { SECTION_TITLES, type PaperSection } from '../data/paper';
import type { ResearchProject } from '../data/projects';
import { getFile, readKV, recordActivity, uploadFile, writeKV } from '../utils/api';
import { extractDocumentFromBlob } from '../utils/documentExtractor';
import {
  changeSectionType,
  mergeSections,
  renameSection,
  reorderSections,
  splitSectionAtParagraph,
  type DetectedDocumentPattern,
  type DetectedSection,
  type DetectedSectionType,
  type ExtractedDocument,
} from '../utils/documentIntelligence';
import {
  applyScrapedSectionsToProject,
  findDuplicateImport,
  type DuplicateImportMatch,
} from '../utils/manuscriptComposition';
import { importStages, type ImportStage } from '../utils/researchImport';

export type ScraperSource =
  | { kind: 'library'; fileId: string; title: string; fileName: string; fileType: string; libraryItemId?: string }
  | { kind: 'local'; file: File; title?: string; stage?: ImportStage; completedOn?: string; nextStep?: string };

type ProcessingState = 'uploaded' | 'extracting' | 'analyzing' | 'awaiting-confirmation' | 'importing' | 'completed' | 'failed';

const STEP_ORDER: Array<{ key: ProcessingState; label: string }> = [
  { key: 'uploaded', label: 'Uploaded' },
  { key: 'extracting', label: 'Extracting' },
  { key: 'analyzing', label: 'Analyzing' },
  { key: 'awaiting-confirmation', label: 'Review' },
  { key: 'importing', label: 'Importing' },
  { key: 'completed', label: 'Completed' },
];

const PATTERN_LABELS: Record<DetectedDocumentPattern, string> = {
  'five-chapter': '5-Chapter Thesis',
  'three-chapter': '3-Chapter Proposal',
  imrad: 'IMRaD Paper',
  custom: 'Custom Structure',
};

const SECTION_TYPE_OPTIONS: Array<{ value: DetectedSectionType; label: string }> = [
  { value: 'chapter', label: 'Chapter' },
  { value: 'proposal', label: 'Proposal' },
  { value: 'imrad', label: 'IMRaD section' },
  { value: 'references', label: 'References' },
  { value: 'appendix', label: 'Appendix' },
  { value: 'front-matter', label: 'Front matter' },
  { value: 'custom', label: 'Custom' },
];

function wordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
}

export function PaperScraperModal({
  source,
  onClose,
  onImported,
  defaultProjectId,
}: {
  source: ScraperSource | null;
  onClose: () => void;
  onImported?: (projectId: number, fingerprint: string) => void;
  defaultProjectId?: number;
}) {
  const { user } = useAuth();
  const currentUser = useCurrentUser();
  const { projects, saveImportedProject, reload } = useProjects();
  const navigate = useNavigate();

  const ownedProjects = useMemo(() => projects.filter(p => !p.shared), [projects]);

  const [state, setState] = useState<ProcessingState>('uploaded');
  const [statusDetail, setStatusDetail] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [extracted, setExtracted] = useState<ExtractedDocument | null>(null);
  const [sections, setSections] = useState<DetectedSection[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [attempt, setAttempt] = useState(0);

  // Destination state
  const [destinationMode, setDestinationMode] = useState<'existing' | 'new'>('new');
  const [targetProjectId, setTargetProjectId] = useState<number>(0);
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [newProjectStage, setNewProjectStage] = useState<ImportStage>('Active');
  const [duplicateMatch, setDuplicateMatch] = useState<DuplicateImportMatch | null>(null);
  const [duplicateConfirmed, setDuplicateConfirmed] = useState(false);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);

  const uploadedLocalFileId = useRef<string | undefined>(undefined);

  // Initialize destination defaults whenever source changes
  useEffect(() => {
    if (!source) return;
    uploadedLocalFileId.current = undefined;
    setDuplicateMatch(null);
    setDuplicateConfirmed(false);
    if (defaultProjectId) {
      setDestinationMode('existing');
      setTargetProjectId(defaultProjectId);
      setNewProjectTitle(source.kind === 'local' ? source.title?.trim() || source.file.name.replace(/\.[^.]+$/, '') : source.title);
      setNewProjectStage(source.kind === 'local' ? source.stage ?? 'Active' : 'Active');
    } else if (source.kind === 'local') {
      setDestinationMode('new');
      setNewProjectTitle(source.title?.trim() || source.file.name.replace(/\.[^.]+$/, ''));
      setNewProjectStage(source.stage ?? 'Active');
    } else {
      setDestinationMode(ownedProjects.length > 0 ? 'existing' : 'new');
      setTargetProjectId(ownedProjects[0]?.id ?? 0);
      setNewProjectTitle(source.title);
      setNewProjectStage('Active');
    }
  }, [source, ownedProjects, defaultProjectId]);

  // Run extraction pipeline
  useEffect(() => {
    if (!source) {
      setExtracted(null);
      setSections([]);
      setState('uploaded');
      return;
    }
    const controller = new AbortController();
    let alive = true;

    async function runExtraction() {
      setState('extracting');
      setErrorMessage('');
      setStatusDetail(source!.kind === 'library' ? 'Retrieving private document…' : 'Reading selected document…');
      try {
        let blob: Blob;
        let fileName: string;
        let fileType: string | undefined;
        let cacheKey: string | undefined;

        if (source!.kind === 'library') {
          blob = await getFile(source!.fileId, controller.signal);
          fileName = source!.fileName || source!.title;
          fileType = source!.fileType;
          cacheKey = source!.fileId;
        } else {
          blob = source!.file;
          fileName = source!.file.name;
          fileType = source!.file.name.split('.').pop()?.toUpperCase();
        }

        if (!alive || controller.signal.aborted) return;

        const result = await extractDocumentFromBlob(blob, fileName, fileType, {
          cacheKey,
          onStage: (stage, detail) => {
            if (!alive) return;
            setState(stage === 'extracting' ? 'extracting' : 'analyzing');
            setStatusDetail(detail);
          },
        });

        if (!alive || controller.signal.aborted) return;
        setExtracted(result);
        setSections(result.sections);
        setActiveId(result.sections[0]?.id ?? '');
        if (!newProjectTitle.trim()) {
          setNewProjectTitle(result.documentTitle);
        }
        setState('awaiting-confirmation');
        setStatusDetail('');
      } catch (failure) {
        if (!alive || controller.signal.aborted) return;
        setState('failed');
        setErrorMessage(
          failure instanceof Error
            ? failure.message
            : 'Could not extract chapters from this file. Your original file was not modified.',
        );
      }
    }

    void runExtraction();
    return () => {
      alive = false;
      controller.abort();
    };
  }, [source, attempt]);

  // Check duplicate import when targeting an existing project
  useEffect(() => {
    if (!user || !extracted || destinationMode !== 'existing' || !targetProjectId) {
      setDuplicateMatch(null);
      setDuplicateConfirmed(false);
      return;
    }
    let alive = true;
    setCheckingDuplicate(true);
    setDuplicateMatch(null);
    setDuplicateConfirmed(false);

    void readKV<PaperSection[]>(`${user.id}:paper:${targetProjectId}`)
      .then(existingSections => {
        if (!alive) return;
        const match = findDuplicateImport(
          Array.isArray(existingSections) ? existingSections : [],
          extracted.fingerprint,
          source?.kind === 'library' ? source.fileId : undefined,
        );
        setDuplicateMatch(match);
      })
      .catch(() => {
        if (alive) setDuplicateMatch(null);
      })
      .finally(() => {
        if (alive) setCheckingDuplicate(false);
      });

    return () => { alive = false; };
  }, [user, extracted, destinationMode, targetProjectId, source]);

  const activeSection = sections.find(s => s.id === activeId) ?? sections[0];
  const activeParagraphs = useMemo(
    () => (activeSection?.content ?? '').split(/\n{2,}/).map(p => p.trim()).filter(Boolean),
    [activeSection?.content],
  );
  const includedCount = sections.filter(s => s.included).length;

  function addManualSection() {
    const id = `manual-${Date.now().toString(36)}`;
    const nextSection: DetectedSection = {
      id,
      title: `Chapter ${sections.length + 1}`,
      sectionType: 'chapter',
      headingLevel: 1,
      content: '',
      startPage: 1,
      endPage: extracted?.pageCount ?? 1,
      included: true,
      confidence: 'medium',
    };
    setSections(prev => [...prev, nextSection]);
    setActiveId(id);
  }

  async function confirmImport() {
    if (!user || !extracted || !source) return;
    if (includedCount === 0 && !extracted.isLikelyScanned) {
      toast.error('Select at least one section to import.');
      return;
    }
    if (destinationMode === 'existing' && duplicateMatch && !duplicateConfirmed) {
      toast.error('Confirm how you want to handle the duplicate document warning before importing.');
      return;
    }
    if (destinationMode === 'new' && !newProjectTitle.trim()) {
      toast.error('Enter a title for the new research project.');
      return;
    }
    if (destinationMode === 'existing' && !targetProjectId) {
      toast.error('Choose an existing research project.');
      return;
    }

    setState('importing');
    setErrorMessage('');
    try {
      let sourceFileId: string;
      let sourceFileName: string;
      let sourceFileType: string;

      if (source.kind === 'library') {
        sourceFileId = source.fileId;
        sourceFileName = source.fileName || source.title;
        sourceFileType = source.fileType || extracted.fileType;
      } else {
        sourceFileName = source.file.name;
        sourceFileType = source.file.name.split('.').pop()?.toUpperCase() || extracted.fileType;
        if (uploadedLocalFileId.current) {
          sourceFileId = uploadedLocalFileId.current;
        } else {
          setStatusDetail('Uploading private original manuscript…');
          sourceFileId = await uploadFile(source.file, user.id);
          uploadedLocalFileId.current = sourceFileId;
        }
      }

      const importedAt = new Date().toISOString();

      if (destinationMode === 'existing') {
        setStatusDetail('Updating project chapters…');
        const key = `${user.id}:paper:${targetProjectId}`;
        const rawExisting = await readKV<PaperSection[]>(key);
        const existing =
          Array.isArray(rawExisting) && rawExisting.length > 0
            ? rawExisting
            : SECTION_TITLES.map((title, index) => ({ id: `section-${index}`, title, versions: [] }));
        const updated = applyScrapedSectionsToProject(
          existing,
          sections,
          {
            sourceFileId,
            sourceFileName,
            sourceFileType,
            sourceFingerprint: extracted.fingerprint,
            uploadedBy: currentUser.name,
            importedAt,
            preserveExistingEmptyDefaults: true,
          },
        );
        await writeKV(key, updated, rawExisting ?? null, true);
        void recordActivity(targetProjectId, {
          type: 'upload',
          author: currentUser.name,
          initials: currentUser.initials,
          action: 'imported extracted chapters',
          detail: `${includedCount} sections from ${sourceFileName}`,
        });
        setState('completed');
        toast.success(`Imported ${includedCount} ${includedCount === 1 ? 'section' : 'sections'} into project`);
        onImported?.(targetProjectId, extracted.fingerprint);
        onClose();
        navigate(`/project/${targetProjectId}?tab=paper`);
      } else {
        setStatusDetail('Creating new project with extracted chapters…');
        await reload();
        let projectId = Date.now();
        while (projects.some(p => p.id === projectId)) projectId++;

        const initialSections = applyScrapedSectionsToProject([], sections, {
          sourceFileId,
          sourceFileName,
          sourceFileType,
          sourceFingerprint: extracted.fingerprint,
          uploadedBy: currentUser.name,
          importedAt,
          preserveExistingEmptyDefaults: false,
        });

        await writeKV(`${user.id}:paper:${projectId}`, initialSections, null, true);
        const newProject: ResearchProject = {
          id: projectId,
          title: newProjectTitle.trim(),
          description: '',
          field: 'Unspecified',
          status: newProjectStage,
          progress: newProjectStage === 'Completed' ? 100 : null,
          members: [{ name: currentUser.name, initials: currentUser.initials }],
          leader: { name: currentUser.name, initials: currentUser.initials },
          lastUpdated: new Date().toISOString(),
          createdDate: new Date(importedAt).toLocaleDateString(),
          currentMilestone:
            newProjectStage === 'Completed'
              ? 'Research completed'
              : `Imported ${includedCount} ${includedCount === 1 ? 'section' : 'sections'}`,
          taskStats: { total: 0, completed: 0 },
          imported: {
            token: crypto.randomUUID(),
            importedAt,
            completedOn: source.kind === 'local' && newProjectStage === 'Completed' ? source.completedOn || undefined : undefined,
            nextStep: source.kind === 'local' ? source.nextStep?.trim() || undefined : undefined,
          },
        };
        await saveImportedProject(newProject);
        setState('completed');
        toast.success(`Created "${newProject.title}" with ${includedCount} extracted sections`);
        onImported?.(projectId, extracted.fingerprint);
        onClose();
        navigate(`/project/${projectId}?tab=paper`);
      }
    } catch (failure) {
      setState('awaiting-confirmation');
      setErrorMessage(
        failure instanceof Error
          ? failure.message
          : 'Could not finish importing sections. Your review edits are still here—retry when ready.',
      );
    } finally {
      setStatusDetail('');
    }
  }

  const activeStepIndex = STEP_ORDER.findIndex(step => step.key === state);

  return (
    <Dialog.Root open={!!source} onOpenChange={open => { if (!open && state !== 'importing') onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-2 z-50 flex flex-col overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-2xl focus:outline-none sm:inset-5"
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
                <Scissors className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <Dialog.Title className="truncate text-base font-semibold text-foreground">
                  Paper Scraper — Extract &amp; review chapters
                </Dialog.Title>
                <p className="truncate text-xs text-muted-foreground">
                  {source?.kind === 'library' ? source.fileName || source.title : source?.file.name}
                  {extracted && ` · ${PATTERN_LABELS[extracted.detectedPattern]} · ${extracted.pageCount} ${extracted.pageCount === 1 ? 'page' : 'pages'} · ${extracted.wordCount.toLocaleString()} words`}
                </p>
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                disabled={state === 'importing'}
                aria-label="Close Paper Scraper"
                className="grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          {/* Processing state stepper */}
          <div className="shrink-0 border-b border-border bg-muted/40 px-4 py-2 sm:px-5">
            <ol className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
              {STEP_ORDER.map((step, index) => {
                const done = activeStepIndex > index || state === 'completed';
                const current = step.key === state;
                return (
                  <li
                    key={step.key}
                    className={`flex items-center gap-1.5 whitespace-nowrap ${
                      current ? 'font-semibold text-foreground' : done ? 'text-primary' : 'text-muted-foreground'
                    }`}
                  >
                    <span className="inline-block">{index + 1}.</span>
                    <span>{step.label}</span>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Body */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {(state === 'extracting' || state === 'analyzing' || state === 'importing') && (
              <div role="status" className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
                <RefreshCw className="size-6 animate-spin text-primary" aria-hidden="true" />
                <p className="text-base font-semibold text-foreground">
                  {state === 'importing' ? 'Importing confirmed chapters…' : 'Analyzing document structure…'}
                </p>
                <p className="max-w-md text-sm text-muted-foreground">{statusDetail || 'Please wait…'}</p>
              </div>
            )}

            {state === 'failed' && (
              <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
                <span className="grid size-11 place-items-center rounded-lg border border-border bg-muted text-destructive">
                  <AlertTriangle className="size-5" aria-hidden="true" />
                </span>
                <p className="text-base font-semibold text-foreground">Extraction could not complete</p>
                <p className="max-w-md text-sm text-muted-foreground">{errorMessage}</p>
                <button
                  type="button"
                  onClick={() => setAttempt(value => value + 1)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <RefreshCw className="size-4" aria-hidden="true" /> Retry extraction
                </button>
              </div>
            )}

            {state === 'awaiting-confirmation' && extracted && (
              <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                {/* Warnings */}
                {(extracted.isLikelyScanned || errorMessage) && (
                  <div className="shrink-0 space-y-2 border-b border-border bg-muted/60 px-4 py-3 sm:px-5">
                    {extracted.isLikelyScanned && (
                      <div role="alert" className="flex items-start gap-2.5 text-sm text-foreground">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                        <p>{extracted.scannedWarning}</p>
                      </div>
                    )}
                    {errorMessage && (
                      <div role="alert" className="flex items-start gap-2.5 text-sm text-destructive">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        <p>{errorMessage}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Two-column review workspace */}
                <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-border overflow-hidden lg:grid-cols-[24rem_minmax(0,1fr)] lg:divide-x lg:divide-y-0">
                  {/* Left: detected section list */}
                  <div className="flex min-h-0 flex-col overflow-hidden">
                    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-2.5">
                      <p className="text-xs font-semibold tabular-nums text-muted-foreground">
                        {includedCount} of {sections.length} {sections.length === 1 ? 'section' : 'sections'} selected
                      </p>
                      <button
                        type="button"
                        onClick={addManualSection}
                        className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-xs font-semibold text-primary hover:bg-muted"
                      >
                        <Plus className="size-3.5" aria-hidden="true" /> Add section
                      </button>
                    </div>
                    <div className="flex-1 divide-y divide-border overflow-y-auto">
                      {sections.length === 0 ? (
                        <div className="p-6 text-center text-sm text-muted-foreground">
                          No sections detected automatically. Use <strong>Add section</strong> to outline chapters manually, or import the original file as-is.
                        </div>
                      ) : (
                        sections.map((section, index) => {
                          const isSelected = section.id === activeSection?.id;
                          const words = wordCount(section.content);
                          const pages =
                            section.startPage === section.endPage
                              ? `p. ${section.startPage}`
                              : `pp. ${section.startPage}–${section.endPage}`;

                          return (
                            <div
                              key={section.id}
                              onClick={() => setActiveId(section.id)}
                              className={`cursor-pointer space-y-2 px-4 py-3 transition-colors ${
                                isSelected ? 'bg-accent/55' : 'hover:bg-muted/60'
                              }`}
                            >
                              <div className="flex items-start gap-2">
                                <input
                                  type="checkbox"
                                  checked={section.included}
                                  onClick={e => e.stopPropagation()}
                                  onChange={event => {
                                    const checked = event.target.checked;
                                    setSections(prev =>
                                      prev.map(item => item.id === section.id ? { ...item, included: checked } : item),
                                    );
                                  }}
                                  aria-label={`Include ${section.title}`}
                                  className="mt-1 size-4 accent-primary"
                                />
                                <div className="min-w-0 flex-1 space-y-1.5">
                                  <input
                                    type="text"
                                    value={section.title}
                                    onClick={e => e.stopPropagation()}
                                    onChange={event => setSections(prev => renameSection(prev, section.id, event.target.value))}
                                    aria-label={`Section ${index + 1} title`}
                                    className="w-full rounded-md border border-input bg-background px-2 py-1 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                                  />
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums text-muted-foreground">
                                    <select
                                      value={section.sectionType}
                                      onClick={e => e.stopPropagation()}
                                      onChange={event =>
                                        setSections(prev =>
                                          changeSectionType(prev, section.id, event.target.value as DetectedSectionType),
                                        )
                                      }
                                      aria-label={`Type for ${section.title}`}
                                      className="rounded border border-input bg-background px-1.5 py-0.5 text-xs text-foreground"
                                    >
                                      {SECTION_TYPE_OPTIONS.map(opt => (
                                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                                      ))}
                                    </select>
                                    <span>{pages}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>{words.toLocaleString()} words</span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 pl-6" onClick={e => e.stopPropagation()}>
                                <button
                                  type="button"
                                  disabled={index === 0}
                                  onClick={() => setSections(prev => reorderSections(prev, index, index - 1))}
                                  aria-label={`Move ${section.title} up`}
                                  title="Move up"
                                  className="inline-flex h-8 items-center gap-1 rounded px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-35"
                                >
                                  <ArrowUp className="size-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  disabled={index === sections.length - 1}
                                  onClick={() => setSections(prev => reorderSections(prev, index, index + 1))}
                                  aria-label={`Move ${section.title} down`}
                                  title="Move down"
                                  className="inline-flex h-8 items-center gap-1 rounded px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-35"
                                >
                                  <ArrowDown className="size-3.5" aria-hidden="true" />
                                </button>
                                {index > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const prevId = sections[index - 1].id;
                                      setSections(prev => mergeSections(prev, index - 1, index));
                                      setActiveId(prevId);
                                    }}
                                    className="inline-flex h-8 items-center gap-1 rounded px-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                                  >
                                    <GitMerge className="size-3.5" aria-hidden="true" /> Merge up
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Right: preview & paragraph-level split */}
                  <div className="flex min-h-0 flex-col overflow-hidden bg-muted/35">
                    {activeSection ? (
                      <>
                        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-4 py-2.5 sm:px-5">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">{activeSection.title}</p>
                            <p className="text-xs tabular-nums text-muted-foreground">
                              Pages {activeSection.startPage}–{activeSection.endPage} · {activeParagraphs.length} {activeParagraphs.length === 1 ? 'paragraph' : 'paragraphs'}
                            </p>
                          </div>
                          <span className="text-xs text-muted-foreground">Click Split between paragraphs to adjust boundaries</span>
                        </div>
                        <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-8">
                          <div className="mx-auto max-w-2xl rounded border border-border bg-card px-6 py-6 shadow-sm sm:px-10 sm:py-8">
                            {activeParagraphs.length === 0 ? (
                              <textarea
                                value={activeSection.content}
                                onChange={event => {
                                  const val = event.target.value;
                                  setSections(prev =>
                                    prev.map(item => item.id === activeSection.id ? { ...item, content: val } : item),
                                  );
                                }}
                                rows={8}
                                placeholder="Paste or write content for this section…"
                                className="w-full rounded-md border border-input bg-background p-3 font-serif text-sm leading-relaxed text-foreground"
                              />
                            ) : (
                              <div className="space-y-3 font-serif text-sm leading-7 text-foreground">
                                {activeParagraphs.map((paragraph, index) => (
                                  <div key={index} className="space-y-2">
                                    {index > 0 && (
                                      <div className="group flex items-center gap-2 py-0.5">
                                        <span className="h-px flex-1 bg-border/70" />
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setSections(prev => splitSectionAtParagraph(prev, activeSection.id, index));
                                            toast.success('Section split into two chapters');
                                          }}
                                          className="inline-flex h-8 items-center gap-1 rounded border border-border bg-background px-2 font-sans text-xs font-medium text-muted-foreground hover:border-primary hover:text-primary"
                                        >
                                          <Scissors className="size-3" aria-hidden="true" /> Split here
                                        </button>
                                        <span className="h-px flex-1 bg-border/70" />
                                      </div>
                                    )}
                                    <p className="whitespace-pre-wrap wrap-anywhere">{paragraph}</p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
                        Select a section on the left to inspect or split its content.
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer: Destination picker + duplicate warning + confirm */}
                <div className="shrink-0 space-y-3 border-t border-border bg-card px-4 py-3 sm:px-5">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div className="flex flex-1 flex-wrap items-end gap-3">
                      <div role="group" aria-label="Import destination" className="inline-flex rounded-lg border border-border bg-muted/60 p-0.5">
                        <button
                          type="button"
                          onClick={() => setDestinationMode('existing')}
                          disabled={ownedProjects.length === 0}
                          className={`min-h-9 rounded-md px-3 text-xs font-semibold transition-colors disabled:opacity-40 ${
                            destinationMode === 'existing' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          Existing project
                        </button>
                        <button
                          type="button"
                          onClick={() => setDestinationMode('new')}
                          className={`min-h-9 rounded-md px-3 text-xs font-semibold transition-colors ${
                            destinationMode === 'new' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          New project
                        </button>
                      </div>

                      {destinationMode === 'existing' ? (
                        <label className="min-w-[14rem] flex-1 text-xs font-semibold text-muted-foreground">
                          <span className="mb-1 block">Target project</span>
                          <select
                            value={targetProjectId}
                            onChange={event => setTargetProjectId(Number(event.target.value))}
                            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium text-foreground"
                          >
                            {ownedProjects.map(project => (
                              <option key={project.id} value={project.id}>{project.title}</option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <>
                          <label className="min-w-[14rem] flex-1 text-xs font-semibold text-muted-foreground">
                            <span className="mb-1 block">New project title</span>
                            <input
                              type="text"
                              value={newProjectTitle}
                              onChange={event => setNewProjectTitle(event.target.value)}
                              maxLength={160}
                              placeholder="Enter research project title"
                              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
                            />
                          </label>
                          <label className="w-40 text-xs font-semibold text-muted-foreground">
                            <span className="mb-1 block">Stage</span>
                            <select
                              value={newProjectStage}
                              onChange={event => setNewProjectStage(event.target.value as ImportStage)}
                              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground"
                            >
                              {importStages.map(stage => (
                                <option key={stage.status} value={stage.status}>{stage.label}</option>
                              ))}
                            </select>
                          </label>
                        </>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={onClose}
                        className="min-h-11 rounded-lg border border-input bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={
                          checkingDuplicate ||
                          (destinationMode === 'existing' && !!duplicateMatch && !duplicateConfirmed) ||
                          (includedCount === 0 && !extracted.isLikelyScanned)
                        }
                        onClick={() => void confirmImport()}
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-45"
                      >
                        <Layers className="size-4" aria-hidden="true" />
                        {destinationMode === 'existing' ? `Import ${includedCount} sections` : 'Create project & import'}
                      </button>
                    </div>
                  </div>

                  {destinationMode === 'existing' && duplicateMatch && (
                    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-foreground">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                        <span>
                          This document matches an existing import in <strong>{duplicateMatch.sectionTitle}</strong> (v{duplicateMatch.versionNumber}). Original history will not be overwritten.
                        </span>
                      </div>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold">
                        <input
                          type="checkbox"
                          checked={duplicateConfirmed}
                          onChange={event => setDuplicateConfirmed(event.target.checked)}
                          className="size-4 accent-primary"
                        />
                        Re-import as new chapter versions
                      </label>
                    </div>
                  )}

                  {!duplicateMatch && (
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <CheckCircle2 className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                      Original file stays preserved privately as an immutable baseline; extracted chapters become canonical editable drafts.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
