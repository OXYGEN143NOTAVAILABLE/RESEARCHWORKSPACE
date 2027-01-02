import { useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowLeft, ArrowRight, FileText, Link2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCurrentUser } from '../context/CurrentUser';
import { useProjects } from '../context/ProjectsContext';
import { SECTION_TITLES } from '../data/paper';
import type { ResearchProject } from '../data/projects';
import { safeWebUrl, uploadFile, writeKV } from '../utils/api';
import { extractDocumentFromBlob } from '../utils/documentExtractor';
import { applyScrapedSectionsToProject } from '../utils/manuscriptComposition';
import { completeResearchImport, importStages, type ImportDraft, type ImportSource, type ImportStage } from '../utils/researchImport';

const input = 'mt-1.5 block min-h-11 w-full rounded-lg border border-input bg-input-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground';
const secondary = 'inline-flex min-h-11 items-center gap-2 rounded-lg border border-input px-4 text-sm font-semibold hover:bg-muted';

export function ImportResearchPage() {
  const { user } = useAuth();
  const creator = useCurrentUser();
  const projects = useProjects();
  const navigate = useNavigate();
  const attempt = useRef<(ImportDraft & { owner: string }) | null>(null);
  const submitting = useRef(false);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<ImportStage>('Active');
  const [completedOn, setCompletedOn] = useState('');
  const [nextStep, setNextStep] = useState('');
  const [kind, setKind] = useState<'file' | 'link'>('file');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [extractChapters, setExtractChapters] = useState(true);
  const [phase, setPhase] = useState('');
  const [prepared, setPrepared] = useState(false);
  const [error, setError] = useState('');

  function showError(message: string) {
    setError(message);
    requestAnimationFrame(() => errorRef.current?.focus());
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting.current || !user) return;
    if (!title.trim()) return showError('Enter the research title.');
    let source: ImportSource;
    if (kind === 'file') {
      const fileType = file?.name.split('.').pop()?.toUpperCase();
      if (!file?.size || file.size > 20 * 1024 * 1024 || !fileType || !['PDF', 'DOCX', 'PPTX'].includes(fileType)) {
        return showError('Choose a non-empty PDF, DOCX, or PPTX up to 20 MB.');
      }
      source = { kind, file, fileType };
    } else {
      const link = safeWebUrl(url);
      if (!link || new URL(link).username || new URL(link).password) return showError('Enter a valid HTTP or HTTPS link without embedded credentials.');
      source = { kind, url: link };
    }
    const owner = user.id;
    if (attempt.current && attempt.current.owner !== owner) return showError('The active account changed. Leave this form and start a new import.');
    if (!attempt.current) {
      let id = Date.now();
      while (projects.projects.some(project => project.id === id)) id++;
      attempt.current = { id, token: crypto.randomUUID(), importedAt: new Date().toISOString(), owner };
    }
    const draft = attempt.current;
    submitting.current = true;
    setError('');
    try {
      if (source.kind === 'file' && extractChapters && ['PDF', 'DOCX'].includes(source.fileType)) {
        setPhase('Connecting to projects…');
        await projects.reload().catch(() => {
          throw new Error('Couldn’t reach the project list. Your import details are still here; try again.');
        });
        if (!draft.version) {
          setPhase('Uploading your private file…');
          const fileId = await uploadFile(source.file, owner).catch(() => {
            throw new Error('Couldn’t upload the baseline file. Select a valid file or try again.');
          });
          draft.version = {
            versionNumber: 1,
            importedBaseline: true,
            uploadedBy: creator.name,
            uploadedAt: new Date(draft.importedAt).toLocaleDateString(),
            type: 'file',
            fileId,
            fileType: source.fileType,
            url: '',
            title: source.file.name,
          };
          setPrepared(true);
        }

        if (draft.version.fileId && !draft.paperSaved) {
          setPhase('Detecting and separating chapters…');
          let extracted;
          try {
            extracted = await extractDocumentFromBlob(source.file, source.file.name, source.fileType);
          } catch {
            extracted = null;
          }
          if (extracted && extracted.sections.length >= 2) {
            const defaults = SECTION_TITLES.map((sectionTitle, index) => ({
              id: `section-${index}`,
              title: sectionTitle,
              versions: [],
            }));
            const separated = applyScrapedSectionsToProject(defaults, extracted.sections, {
              sourceFileId: draft.version.fileId,
              sourceFileName: source.file.name,
              sourceFileType: source.fileType,
              sourceFingerprint: extracted.fingerprint,
              uploadedBy: creator.name,
              importedAt: draft.importedAt,
              preserveExistingEmptyDefaults: status !== 'Completed',
            });
            setPhase('Saving chapters…');
            await writeKV(`${owner}:paper:${draft.id}`, separated, null, true);
            draft.paperSaved = true;
            setPhase('Saving your project…');
            const project: ResearchProject = {
              id: draft.id,
              title: title.trim(),
              description: '',
              field: 'Unspecified',
              status,
              progress: status === 'Completed' ? 100 : null,
              members: [{ name: creator.name, initials: creator.initials }],
              leader: { name: creator.name, initials: creator.initials },
              lastUpdated: 'Just now',
              createdDate: new Date(draft.importedAt).toLocaleDateString(),
              currentMilestone: status === 'Completed' ? 'Research completed' : 'Imported research',
              taskStats: { total: 0, completed: 0 },
              imported: {
                token: draft.token,
                importedAt: draft.importedAt,
                completedOn: status === 'Completed' ? completedOn || undefined : undefined,
                nextStep: nextStep.trim() || undefined,
              },
            };
            await projects.saveImportedProject(project);
            navigate(`/project/${project.id}?tab=paper`, { replace: true });
            return;
          }
        }
      }

      const project = await completeResearchImport(draft, {
        title: title.trim(), status, completedOn, nextStep: nextStep.trim(), creator: { name: creator.name, initials: creator.initials },
      }, source, SECTION_TITLES, {
        checkProjects: projects.reload,
        upload: value => uploadFile(value, owner),
        savePaper: async sections => { await writeKV(`${owner}:paper:${draft.id}`, sections, null, true); },
        publish: projects.saveImportedProject,
        onPhase: setPhase,
        onPrepared: () => setPrepared(true),
      });
      navigate(`/project/${project.id}?tab=paper`, { replace: true });
    } catch (failure) {
      showError(failure instanceof Error ? failure.message : 'Couldn’t finish the import. Try again.');
    } finally {
      submitting.current = false;
      setPhase('');
    }
  }

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:px-8 sm:py-10">
      <Link to="/projects" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent-foreground hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Projects</Link>
      <header className="space-y-2">
        <p className="text-sm font-semibold text-muted-foreground">Research projects</p>
        <h1 className="font-serif text-4xl tracking-tight sm:text-5xl">Bring in existing research</h1>
        <p className="max-w-lg text-sm leading-6 text-muted-foreground">Bring a proposal, draft, or completed manuscript into your workspace. Keep it whole now and organize chapters later.</p>
      </header>
      <form onSubmit={submit} className="space-y-5 rounded-xl border border-border bg-card p-4 sm:p-6">
        <fieldset disabled={!!phase} className="space-y-5">
          <label className="block text-sm font-semibold">Research title
            <input className={input} required maxLength={160} value={title} onChange={event => setTitle(event.target.value)} placeholder="Enter the title of your research" />
          </label>
          <fieldset>
            <legend className="text-sm font-semibold">Current stage</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {importStages.map(stage => <label key={stage.status} className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm has-checked:border-ring has-checked:bg-accent">
                <input type="radio" name="stage" className="accent-primary" checked={status === stage.status} onChange={() => setStatus(stage.status)} />{stage.label}
              </label>)}
            </div>
          </fieldset>
          {status === 'Completed' && <label className="block text-sm font-semibold">Original completion date <span className="font-normal text-muted-foreground">(optional)</span>
            <input type="date" className={input} value={completedOn} onChange={event => setCompletedOn(event.target.value)} />
          </label>}
          <fieldset disabled={prepared}>
            <legend className="text-sm font-semibold">Imported baseline</legend>
            <p className="mt-1 text-sm text-muted-foreground">Choose one existing file or link. It will be saved as your starting version, not labeled as a first draft.</p>
            <div className="my-3 flex flex-wrap gap-2">
              {([{ id: 'file', label: 'Upload a file', Icon: FileText }, { id: 'link', label: 'Use a link', Icon: Link2 }] as const).map(option => (
                <button key={option.id} type="button" aria-pressed={kind === option.id} onClick={() => { setKind(option.id); setError(''); }} className={`${secondary} ${kind === option.id ? 'border-ring bg-accent text-accent-foreground' : ''}`}><option.Icon className="size-4" aria-hidden="true" />{option.label}</button>
              ))}
            </div>
            {kind === 'file' ? <div key="file" className="space-y-3">
              <label className="block text-sm font-medium">Existing document
                <input type="file" accept=".pdf,.docx,.pptx" className={`${input} file:mr-3 file:rounded file:border-0 file:bg-accent file:px-2 file:py-1 file:text-accent-foreground`} onChange={event => setFile(event.target.files?.[0] ?? null)} />
                <span className="mt-1 block wrap-anywhere font-normal text-muted-foreground">{file ? file.name : 'PDF, DOCX, or PPTX up to 20 MB. Files are stored privately.'}</span>
              </label>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border bg-muted/50 px-3 py-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={extractChapters}
                  onChange={event => setExtractChapters(event.target.checked)}
                  className="mt-0.5 size-4 accent-primary"
                />
                <span className="space-y-0.5">
                  <span className="block font-semibold text-foreground">Automatically separate chapters into sections (PDF &amp; DOCX)</span>
                  <span className="block text-xs text-muted-foreground">Detects existing chapters for completed or in-progress papers and keeps the original PDF/DOCX format.</span>
                </span>
              </label>
            </div> : <label key="link" className="block text-sm font-medium">Existing document URL
              <input type="url" className={input} required value={url} onChange={event => setUrl(event.target.value)} placeholder="https://…" />
              <span className="mt-1 block font-normal text-muted-foreground">The document stays where it is and keeps its original permissions.</span>
            </label>}
          </fieldset>
          <label className="block text-sm font-semibold">Next step <span className="font-normal text-muted-foreground">(optional)</span>
            <textarea rows={2} maxLength={500} className={input} value={nextStep} onChange={event => setNextStep(event.target.value)} placeholder="What would you like to do next?" />
          </label>
        </fieldset>
        {error && <p ref={errorRef} tabIndex={-1} role="alert" className="rounded-lg border border-border bg-muted p-3 text-sm font-semibold">{error}</p>}
        {phase && <p role="status" className="text-sm text-muted-foreground">{phase}</p>}
        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
          {!phase && <Link to="/projects" className={secondary}>Cancel</Link>}
          <button type="submit" disabled={!!phase} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:bg-muted disabled:text-muted-foreground">
            {phase ? 'Importing…' : error && attempt.current ? 'Retry import' : 'Import research'}<ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </main>
  );
}
