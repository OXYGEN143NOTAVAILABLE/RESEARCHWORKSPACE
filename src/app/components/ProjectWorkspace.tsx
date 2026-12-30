import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router';
import {
  FileText,
  CheckSquare,
  Link2,
  Activity,
  ChevronRight,
  LayoutGrid,
  ChevronDown,
  FolderOpen,
  Inbox,
  Trash2,
  ArrowRight,
  MessageSquareText,
  Layers,
  Clock,
  Circle,
  AlertCircle,
  CheckCircle2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { YourPaperTab } from './YourPaperTab';
import { ResourcesTab } from './ResourcesTab';
import { TasksTab } from './TasksTab';
import { ActivityLoadState, ActivityTab } from './ActivityTab';
import { InboxTab } from './InboxTab';
import { AskPaperAI } from './DraftTools';
import { useProjects } from '../context/ProjectsContext';
import { useLibraryItems, usePaperComments, usePaperSections, useResources, useTasks } from '../context/AppStore';
import { useProjectActivity } from '../context/useProjectActivity';
import { UNIFIED_MANUSCRIPT_SECTION_ID, paperVersionLabel } from '../data/paper';
import { computeProjectProgress, displayProjectProgress } from '../utils/projectProgress';
import { formatWorkspaceTimestamp } from '../utils/formatDate';
import { getManuscriptCompositions, isCompositionStale } from '../utils/manuscriptComposition';
import { ProjectTeam } from './PaperTeamActions';
import type { ResearchProject } from '../data/projects';

const navTabs = [
  { key: 'overview',  label: 'Overview',    icon: LayoutGrid },
  { key: 'paper',     label: 'Your Paper',  icon: FileText },
  { key: 'tasks',     label: 'Tasks',       icon: CheckSquare },
  { key: 'resources', label: 'Resources',   icon: Link2 },
  { key: 'ai',        label: 'Research AI', icon: MessageSquareText },
  { key: 'activity',  label: 'Activity',    icon: Activity },
  { key: 'inbox',     label: 'Inbox',       icon: Inbox },
];

function statusTextTone(status: string): string {
  switch (status) {
    case 'Active':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'Planning':
      return 'text-secondary-foreground';
    case 'On Hold':
      return 'text-amber-700 dark:text-amber-400';
    default:
      return 'text-muted-foreground';
  }
}

function priorityTextTone(priority: string): string {
  if (priority === 'High') return 'text-red-700 dark:text-red-400';
  if (priority === 'Medium') return 'text-amber-700 dark:text-amber-400';
  return 'text-muted-foreground';
}

const TASK_STATUS_ICON: Record<string, React.ReactNode> = {
  Pending: <Circle className="size-3.5 text-muted-foreground/60" aria-hidden="true" />,
  'In Progress': <Clock className="size-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />,
  'For Review': <AlertCircle className="size-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />,
  Completed: <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />,
};

function formatIntlDate(value: string): string {
  const normalized = value.length === 10 ? `${value}T00:00:00` : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

const overviewFocus = 'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';
const overviewRow = `flex min-h-11 items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/60 sm:px-5 ${overviewFocus}`;

function OverviewPanel({
  id,
  title,
  description,
  to,
  linkLabel,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  to?: string;
  linkLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
      <header className="flex min-h-13 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border px-4 py-2.5 sm:px-5">
        <div className="min-w-0">
          <h2 id={id} className="text-sm font-semibold tracking-tight text-foreground">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
        </div>
        {to && linkLabel && (
          <Link
            to={to}
            className={`inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-xs font-semibold text-primary hover:bg-accent ${overviewFocus}`}
          >
            {linkLabel} <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}

function OverviewListState({
  status,
  label,
  empty,
  retry,
}: {
  status: 'loading' | 'error' | 'ready';
  label: string;
  empty: string;
  retry: () => Promise<unknown>;
}) {
  return (
    <div className="space-y-2 px-4 py-5 text-sm text-muted-foreground sm:px-5">
      {status === 'loading' ? (
        <p role="status">Loading {label}…</p>
      ) : status === 'error' ? (
        <>
          <p role="alert">Could not load {label}.</p>
          <button
            type="button"
            onClick={() => void retry().catch(() => {})}
            className={`min-h-10 rounded-md border border-border px-3 text-xs font-semibold text-foreground hover:bg-muted ${overviewFocus}`}
          >
            Retry {label}
          </button>
        </>
      ) : (
        <p>{empty}</p>
      )}
    </div>
  );
}

function OverviewTab({
  project,
  displayProgress,
  progressDetail,
  feed,
}: {
  project: ResearchProject;
  displayProgress: number | null;
  progressDetail: string | undefined;
  feed: ReturnType<typeof useProjectActivity>;
}) {
  const base = `/project/${project.id}`;
  const paperUrl = `${base}?tab=paper`;
  const manuscriptUrl = `${base}?tab=paper&view=manuscript`;
  const aiUrl = `${base}?tab=ai`;
  const tasksUrl = `${base}?tab=tasks`;
  const sectionUrl = (id: string) => `${base}/paper/${encodeURIComponent(id)}`;

  const [sections, , sectionsStatus, retrySections] = usePaperSections(project.id);
  const [allTasks, , tasksStatus, retryTasks] = useTasks(project.id);
  const [comments, , commentsStatus, retryComments] = usePaperComments(project.id);

  const activity = feed.entries.slice(0, 5);
  const visibleSections = useMemo(
    () => sections.filter(section => section.id !== UNIFIED_MANUSCRIPT_SECTION_ID),
    [sections],
  );
  const compositions = useMemo(() => getManuscriptCompositions(sections), [sections]);
  const staleState = useMemo(
    () => isCompositionStale(compositions[0]?.compositionMeta, sections),
    [compositions, sections],
  );

  const recentSections = useMemo(
    () =>
      visibleSections
        .flatMap(section => {
          const version = section.versions[0];
          return version ? [{ section, version }] : [];
        })
        .sort((a, b) => (Date.parse(b.version.uploadedAt) || 0) - (Date.parse(a.version.uploadedAt) || 0)),
    [visibleSections],
  );

  const latest = sectionsStatus === 'ready' ? recentSections[0] : undefined;
  const openTasks = useMemo(() => allTasks.filter(task => task.status !== 'Completed'), [allTasks]);
  const forReviewTasks = useMemo(() => openTasks.filter(task => task.status === 'For Review').length, [openTasks]);
  const completedTasks = allTasks.length - openTasks.length;
  const openComments = useMemo(
    () => Object.values(comments).flat().filter(thread => !thread.resolved).length,
    [comments],
  );

  const vitals = [
    {
      label: 'Manuscript sections',
      value: `${recentSections.length} / ${visibleSections.length}`,
      detail:
        sectionsStatus !== 'ready'
          ? sectionsStatus === 'loading'
            ? 'Loading sections…'
            : 'Unavailable'
          : staleState.stale
            ? 'Unified manuscript needs refresh'
            : compositions.length > 0
              ? `${compositions.length} saved composition${compositions.length === 1 ? '' : 's'}`
              : 'Drafted chapters & sections',
      tone: staleState.stale ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground',
      status: sectionsStatus,
    },
    {
      label: 'Tasks completed',
      value: `${completedTasks} / ${allTasks.length}`,
      detail:
        tasksStatus !== 'ready'
          ? tasksStatus === 'loading'
            ? 'Loading tasks…'
            : 'Unavailable'
          : forReviewTasks > 0
            ? `${forReviewTasks} awaiting review`
            : openTasks.length > 0
              ? `${openTasks.length} open`
              : allTasks.length > 0
                ? 'All tasks completed'
                : 'No tasks scheduled',
      tone: forReviewTasks > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground',
      status: tasksStatus,
    },
    {
      label: 'Open comments',
      value: String(openComments),
      detail:
        commentsStatus !== 'ready'
          ? commentsStatus === 'loading'
            ? 'Loading review threads…'
            : 'Could not load threads'
          : openComments === 0
            ? 'All threads resolved'
            : 'Unresolved review discussions',
      tone: 'text-muted-foreground',
      status: commentsStatus,
      retry: commentsStatus === 'error' ? retryComments : undefined,
    },
    {
      label: 'Project progress',
      value: displayProgress != null ? `${displayProgress}%` : 'Baseline',
      detail: progressDetail || project.currentMilestone || (project.imported ? 'Imported baseline' : 'In progress'),
      tone: 'text-muted-foreground',
      status: 'ready' as const,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Asymmetric 2-Column Operating Console (~62% primary operational canvas / ~38% context rail) */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        {/* Left Primary Operational Column */}
        <div className="min-w-0 space-y-6">
          {/* Active Manuscript Focal Banner */}
          <section
            aria-labelledby="overview-resume"
            className="rounded-xl border border-border bg-card p-5 sm:p-6"
          >
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-primary">
                  {latest ? 'Latest manuscript update' : 'Manuscript workspace'}
                </p>
                <h2
                  id="overview-resume"
                  className="mt-1.5 text-balance wrap-anywhere font-serif text-2xl leading-snug tracking-tight text-foreground"
                >
                  {latest
                    ? latest.section.title
                    : sectionsStatus === 'ready'
                      ? 'Start drafting your manuscript'
                      : 'Your Paper'}
                </h2>
                <p className="mt-2 wrap-anywhere text-sm text-muted-foreground">
                  {latest
                    ? `${paperVersionLabel(latest.version)} · Updated ${formatWorkspaceTimestamp(latest.version.uploadedAt)}${
                        latest.section.sourceMapping?.startPage
                          ? ` · Source pp. ${latest.section.sourceMapping.startPage}${
                              latest.section.sourceMapping.endPage &&
                              latest.section.sourceMapping.endPage !== latest.section.sourceMapping.startPage
                                ? `–${latest.section.sourceMapping.endPage}`
                                : ''
                            }`
                          : ''
                      }`
                    : sectionsStatus === 'ready'
                      ? 'Upload a chapter draft, run Paper Scraper from your library, or link an existing document.'
                      : 'Open Your Paper to view chapters, versions, and unified manuscript assemblies.'}
                </p>
              </div>
              <Link
                to={latest ? sectionUrl(latest.section.id) : paperUrl}
                className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {latest ? 'Continue writing' : 'Open Your Paper'}{' '}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-3.5 text-xs">
              <Link
                to={manuscriptUrl}
                className={`inline-flex items-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground ${overviewFocus}`}
              >
                <Layers className="size-3.5 text-primary" aria-hidden="true" />
                <span>Unified Manuscript</span>
                {staleState.stale && (
                  <span className="font-semibold text-amber-700 dark:text-amber-400">· Needs refresh</span>
                )}
              </Link>
              <Link
                to={aiUrl}
                className={`inline-flex items-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground ${overviewFocus}`}
              >
                <MessageSquareText className="size-3.5 text-primary" aria-hidden="true" />
                <span>Ask Research AI</span>
              </Link>
            </div>
          </section>

          {/* Manuscript Sections List */}
          <OverviewPanel
            id="overview-paper"
            title="Manuscript sections"
            description="Recently edited chapters and baseline files"
            to={paperUrl}
            linkLabel="View all"
          >
            {sectionsStatus !== 'ready' || recentSections.length === 0 ? (
              <OverviewListState
                status={sectionsStatus}
                label="manuscript sections"
                empty="No chapter versions added yet."
                retry={retrySections}
              />
            ) : (
              <ul className="divide-y divide-border">
                {recentSections.slice(0, 5).map(({ section, version }) => (
                  <li key={section.id}>
                    <Link to={sectionUrl(section.id)} className={overviewRow}>
                      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
                        {version.type === 'link' ? (
                          <Link2 className="size-4" aria-hidden="true" />
                        ) : (
                          <FileText className="size-4" aria-hidden="true" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1 wrap-anywhere">
                        <span className="block truncate text-sm font-medium text-foreground">
                          {section.title}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                          {paperVersionLabel(version)} · {version.uploadedAt}
                          {section.sourceMapping?.startPage
                            ? ` · pp. ${section.sourceMapping.startPage}${
                                section.sourceMapping.endPage &&
                                section.sourceMapping.endPage !== section.sourceMapping.startPage
                                  ? `–${section.sourceMapping.endPage}`
                                  : ''
                              }`
                            : ''}
                        </span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </OverviewPanel>

          {/* Open Tasks Queue */}
          <OverviewPanel
            id="overview-tasks"
            title="Open tasks"
            description="Pending, in progress, or awaiting review"
            to={tasksUrl}
            linkLabel="Manage tasks"
          >
            {tasksStatus !== 'ready' || openTasks.length === 0 ? (
              <OverviewListState
                status={tasksStatus}
                label="tasks"
                empty={allTasks.length ? 'All project tasks are complete.' : 'No tasks added yet.'}
                retry={retryTasks}
              />
            ) : (
              <ul className="divide-y divide-border">
                {openTasks.slice(0, 5).map(task => (
                  <li key={task.id}>
                    <Link to={tasksUrl} className={overviewRow}>
                      <span className="shrink-0">
                        {TASK_STATUS_ICON[task.status] ?? TASK_STATUS_ICON.Pending}
                      </span>
                      <span className="min-w-0 flex-1 wrap-anywhere">
                        <span className="block truncate text-sm font-medium text-foreground">
                          {task.title}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                          {task.assignee || 'Unassigned'}
                          {task.due ? ` · Due ${task.due}` : ''}
                          {` · ${task.status}`}
                        </span>
                      </span>
                      <span className={`shrink-0 text-xs font-semibold ${priorityTextTone(task.priority)}`}>
                        {task.priority}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </OverviewPanel>
        </div>

        {/* Right Contextual Rail */}
        <aside aria-label="Project details" className="min-w-0 space-y-6">
          {/* Project Brief & Progress */}
          <OverviewPanel id="overview-brief" title="Project brief">
            <div className="px-4 py-4 sm:px-5">
              {project.description && (
                <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
                  {project.description}
                </p>
              )}
              <dl className="divide-y divide-border text-sm">
                <div className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
                  <dt className="text-xs font-medium text-muted-foreground">Status</dt>
                  <dd className={`text-xs font-semibold ${statusTextTone(project.status)}`}>
                    {project.status}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="text-xs font-medium text-muted-foreground">Discipline</dt>
                  <dd className="truncate text-right text-xs font-medium text-foreground">
                    {project.field}
                  </dd>
                </div>
                <div className="py-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-xs font-medium text-muted-foreground">Completion</dt>
                    <dd className="text-xs font-semibold tabular-nums text-foreground">
                      {displayProgress != null ? `${displayProgress}%` : 'Imported baseline'}
                    </dd>
                  </div>
                  {displayProgress != null && (
                    <div
                      role="progressbar"
                      aria-valuenow={displayProgress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Project completion"
                      className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${displayProgress}%` }}
                      />
                    </div>
                  )}
                  {progressDetail && (
                    <p className="mt-1.5 text-xs text-muted-foreground">{progressDetail}</p>
                  )}
                </div>
                {project.currentMilestone && (
                  <div className="flex items-start justify-between gap-3 py-2.5">
                    <dt className="shrink-0 text-xs font-medium text-muted-foreground">Milestone</dt>
                    <dd className="text-right text-xs font-medium text-foreground">
                      {project.currentMilestone}
                    </dd>
                  </div>
                )}
                {project.imported && (
                  <div className="space-y-1 py-2.5">
                    <dt className="text-xs font-medium text-muted-foreground">Import provenance</dt>
                    <dd className="text-xs text-foreground">
                      Imported <time dateTime={project.imported.importedAt}>{formatIntlDate(project.imported.importedAt)}</time>
                      {project.imported.completedOn && (
                        <span className="text-muted-foreground">
                          {' '}· Originally completed{' '}
                          <time dateTime={project.imported.completedOn}>
                            {formatIntlDate(project.imported.completedOn)}
                          </time>
                        </span>
                      )}
                    </dd>
                    {project.imported.nextStep && (
                      <p className="pt-1 text-xs text-muted-foreground">
                        <span className="font-semibold text-foreground">Next step:</span>{' '}
                        {project.imported.nextStep}
                      </p>
                    )}
                  </div>
                )}
              </dl>
            </div>
          </OverviewPanel>

          {/* Collaborators */}
          <OverviewPanel
            id="overview-team"
            title="Collaborators"
            description={`${project.members.length} researcher${project.members.length === 1 ? '' : 's'}`}
          >
            {project.members.length === 0 ? (
              <p className="px-4 py-4 text-sm text-muted-foreground sm:px-5">No collaborators added yet.</p>
            ) : (
              <ul className="divide-y divide-border">
                {project.members.map(member => {
                  const isLeader = member.name === project.leader.name;
                  return (
                    <li
                      key={member.name}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="grid size-7 shrink-0 place-items-center rounded-full border border-border bg-muted text-xs font-semibold text-foreground">
                          {member.initials}
                        </span>
                        <span className="truncate text-sm font-medium text-foreground">
                          {member.name}
                        </span>
                      </div>
                      {isLeader && (
                        <span className="shrink-0 text-xs font-medium text-muted-foreground">Lead</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </OverviewPanel>

          {/* Recent Activity */}
          <OverviewPanel
            id="overview-activity"
            title="Recent activity"
            to={`${base}?tab=activity`}
            linkLabel="View log"
          >
            {feed.status !== 'ready' ? (
              <div className="px-4 py-3 sm:px-5">
                <ActivityLoadState {...feed} />
              </div>
            ) : !activity.length ? (
              <p className="px-4 py-5 text-sm text-muted-foreground sm:px-5">
                No recent activity recorded.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {activity.map(item => (
                  <li key={item.id} className="px-4 py-3 text-xs sm:px-5">
                    <p className="wrap-anywhere leading-relaxed text-foreground">
                      <span className="font-semibold">{item.author}</span> {item.action}
                      {item.detail && <span className="text-muted-foreground"> — {item.detail}</span>}
                    </p>
                    <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                      {item.timestamp || item.time}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </OverviewPanel>
        </aside>
      </div>

      {/* 4-Metric Executive Vitals Strip (placed below primary resume action) */}
      <section aria-label="Project key metrics">
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border lg:grid-cols-4">
          {vitals.map(metric => (
            <div key={metric.label} className="min-w-0 bg-card px-4 py-3.5 sm:px-5 sm:py-4">
              <dt className="text-xs font-medium text-muted-foreground">{metric.label}</dt>
              <dd className="mt-1.5 flex items-baseline gap-2">
                {metric.status === 'ready' ? (
                  <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                    {metric.value}
                  </span>
                ) : (
                  <span className="text-sm font-medium text-muted-foreground">
                    {metric.status === 'loading' ? 'Loading…' : '—'}
                  </span>
                )}
              </dd>
              <p className={`mt-1 truncate text-xs ${metric.tone}`}>{metric.detail}</p>
              {metric.retry && (
                <button
                  type="button"
                  onClick={() => void metric.retry?.().catch(() => {})}
                  className={`mt-1.5 text-xs font-semibold text-primary hover:underline ${overviewFocus}`}
                >
                  Retry comments
                </button>
              )}
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

export function ProjectWorkspace() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { projects, updateProject, addProjectMember, deleteProject, status, reload } = useProjects();
  const [searchParams] = useSearchParams();
  const tabFromUrl = searchParams.get('tab');
  const paperInitialView = searchParams.get('view') === 'manuscript' ? 'manuscript' : 'chapters';
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);
  const lastSyncedProgress = useRef<string | null>(null);

  const projectId = Number(id) || 0;
  const project = projects.find(p => p.id === Number(id));
  const availableTabs = project?.shared
    ? navTabs.filter(tab => tab.key !== 'resources' && tab.key !== 'inbox')
    : navTabs;
  const activeTab = availableTabs.some(tab => tab.key === tabFromUrl) ? tabFromUrl : 'overview';
  const activityFeed = useProjectActivity(
    projectId,
    !!project && (activeTab === 'overview' || activeTab === 'activity'),
  );
  const otherProjects = projects.filter(p => p.id !== project?.id);
  const [sections, , sectionsStatus] = usePaperSections(project?.id ?? 0);
  const [tasks, , tasksStatus] = useTasks(project?.id ?? 0);
  const [projectResources] = useResources(project && !project.shared ? project.id : 0);
  const [libraryItems] = useLibraryItems();
  const derived = project
    ? computeProjectProgress({ status: project.status, imported: project.imported, sections, tasks })
    : null;
  const progressReady = sectionsStatus === 'ready' && tasksStatus === 'ready';

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) setSwitcherOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setSwitcherOpen(false);
    }
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    if (!project || project.shared || !derived || !progressReady) return;
    const syncKey = `${project.id}:${derived.progress}:${derived.completedTasks}/${derived.totalTasks}`;
    if (lastSyncedProgress.current === syncKey) return;
    const needsUpdate =
      derived.progress !== project.progress ||
      project.taskStats.total !== derived.totalTasks ||
      project.taskStats.completed !== derived.completedTasks;
    if (!needsUpdate) {
      lastSyncedProgress.current = syncKey;
      return;
    }
    lastSyncedProgress.current = syncKey;
    void updateProject(project.id, {
      progress: derived.progress,
      taskStats: { total: derived.totalTasks, completed: derived.completedTasks },
    }).catch(() => {
      if (lastSyncedProgress.current === syncKey) lastSyncedProgress.current = null;
    });
  }, [project, derived, progressReady, updateProject]);

  if (!project) {
    return (
      <div className="flex min-h-[calc(100dvh-3.5rem)] items-center justify-center bg-background px-4">
        <div className="max-w-sm rounded-xl border border-border bg-card p-6 text-center">
          <p role="status" className="text-sm text-muted-foreground">
            {status === 'loading'
              ? 'Loading project…'
              : status === 'error'
                ? 'Project data could not be loaded.'
                : 'Project not found.'}
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            {status === 'error' && (
              <button
                type="button"
                className="min-h-10 rounded-lg border border-border px-3.5 text-sm font-medium text-foreground hover:bg-muted"
                onClick={() => void reload().catch(() => {})}
              >
                Retry
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/projects')}
              className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Back to Projects
            </button>
          </div>
        </div>
      </div>
    );
  }

  const displayProgress = displayProjectProgress(
    progressReady ? { ...project, progress: derived?.progress ?? null } : project,
  );
  const progressDetail = progressReady
    ? derived?.detail ?? project.currentMilestone
    : project.progress == null && !project.imported
      ? 'Syncing…'
      : project.currentMilestone;

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] bg-background">
      <main className="mx-auto max-w-7xl px-4 pb-16 sm:px-8">
        {/* Top Utility Bar: Breadcrumb + Project Switcher + Team Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3 pt-5">
          <div className="flex min-w-0 items-center gap-1.5 text-sm">
            <button
              type="button"
              onClick={() => navigate('/projects')}
              aria-label="Back to Projects"
              className="flex min-h-10 items-center gap-1.5 rounded-md px-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <FolderOpen className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Projects</span>
            </button>
            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/60" aria-hidden="true" />
            <div className="relative min-w-0" ref={switcherRef}>
              <button
                type="button"
                onClick={() => setSwitcherOpen(p => !p)}
                className="flex min-h-10 items-center gap-1.5 rounded-md px-1.5 font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                aria-expanded={switcherOpen}
              >
                <span className="max-w-[180px] truncate sm:max-w-xs">{project.title}</span>
                <ChevronDown
                  className={`size-3.5 flex-none text-muted-foreground transition-transform duration-150 ${switcherOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
              {switcherOpen && (
                <div className="absolute left-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-xl border border-border bg-card py-1.5 shadow-lg">
                  <p className="px-3 pb-1.5 pt-1 text-xs font-semibold text-muted-foreground">
                    Switch project
                  </p>
                  {otherProjects.length === 0 ? (
                    <p className="px-3 py-2 text-xs text-muted-foreground">No other projects yet.</p>
                  ) : (
                    otherProjects.map(p => (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() => {
                          navigate(`/project/${p.id}`);
                          setSwitcherOpen(false);
                        }}
                        className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-muted"
                      >
                        <div className="flex size-8 flex-none items-center justify-center rounded-lg border border-border bg-muted">
                          <span className="text-xs font-semibold text-foreground">
                            {p.title
                              .split(' ')
                              .slice(0, 2)
                              .map((w: string) => w[0])
                              .join('')}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">{p.title}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {p.field} · {p.status}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-none flex-wrap items-center gap-2.5">
            <div className="hidden items-center -space-x-1.5 sm:flex" aria-label={`${project.members.length} team members`}>
              {project.members.slice(0, 4).map(m => (
                <div
                  key={m.name}
                  title={m.name}
                  className="flex size-7 items-center justify-center rounded-full border-2 border-background bg-muted"
                >
                  <span className="text-xs font-semibold text-foreground">{m.initials}</span>
                </div>
              ))}
              {project.members.length > 4 && (
                <div className="flex size-7 items-center justify-center rounded-full border-2 border-background bg-muted">
                  <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                    +{project.members.length - 4}
                  </span>
                </div>
              )}
            </div>

            <ProjectTeam
              key={project.id}
              project={project}
              onAdd={member => addProjectMember(project.id, member)}
            />

            {/* Delete — only user-created projects (id > 1_000_000) */}
            {!project.shared && project.id > 1_000_000 && (
              <div className="relative">
                {deleteConfirm ? (
                  <div className="flex items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-1">
                    <span className="text-xs font-medium text-destructive">Delete?</span>
                    <button
                      type="button"
                      onClick={() => {
                        void deleteProject(project.id)
                          .then(() => {
                            navigate('/projects');
                            toast.success('Project deleted');
                          })
                          .catch(() => {});
                      }}
                      className="min-h-8 px-1.5 text-xs font-semibold text-destructive hover:underline"
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirm(false)}
                      className="min-h-8 px-1.5 text-xs text-muted-foreground hover:text-foreground"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDeleteConfirm(true)}
                    aria-label="Delete project"
                    title="Delete project"
                    className="grid size-10 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Clean Editorial Project Title Header */}
        <header className="min-w-0 pb-6 pt-5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-muted-foreground">
            <span className="font-semibold text-foreground">{project.field}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${statusTextTone(project.status)}`}>{project.status}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Users className="size-3.5" aria-hidden="true" />
              {project.members.length} {project.members.length === 1 ? 'member' : 'members'}
            </span>
            {project.imported && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Imported{' '}
                  <time dateTime={project.imported.importedAt}>
                    {formatIntlDate(project.imported.importedAt)}
                  </time>
                </span>
              </>
            )}
          </div>
          <h1 className="mt-2 text-balance break-words font-serif text-3xl leading-[1.12] tracking-tight text-foreground sm:text-4xl">
            {project.title}
          </h1>
          {project.description && activeTab !== 'overview' && (
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">{project.description}</p>
          )}
        </header>

        {/* Project Navigation Tabs */}
        <nav
          aria-label="Project sections"
          className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-border bg-card p-1 min-[480px]:grid-cols-4 xl:grid-cols-7"
        >
          {availableTabs.map(({ key, label, icon: Icon }) => (
            <Link
              key={key}
              to={key === 'overview' ? `/project/${project.id}` : `/project/${project.id}?tab=${key}`}
              aria-current={activeTab === key ? 'page' : undefined}
              className={`flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                activeTab === key
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              <Icon className="size-3.5 shrink-0" aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <OverviewTab
            project={project}
            displayProgress={displayProgress}
            progressDetail={progressDetail}
            feed={activityFeed}
          />
        )}
        {activeTab === 'paper' && (
          <YourPaperTab
            projectId={project.id}
            projectTitle={project.title}
            shared={project.shared}
            initialView={paperInitialView}
          />
        )}
        {activeTab === 'resources' && <ResourcesTab key={project.id} projectId={project.id} />}
        {activeTab === 'ai' && (
          <AskPaperAI
            key={`project-ai-${project.id}`}
            projectId={project.id}
            selection=""
            sections={sections.filter(s => s.id !== UNIFIED_MANUSCRIPT_SECTION_ID)}
            resources={project.shared ? [] : projectResources}
            libraryItems={project.shared ? [] : libraryItems}
            fullWidth={true}
          />
        )}
        {activeTab === 'tasks' && <TasksTab projectId={project.id} />}
        {activeTab === 'activity' && <ActivityTab key={project.id} {...activityFeed} />}
        {activeTab === 'inbox' && <InboxTab projectId={project.id} />}
      </main>
    </div>
  );
}
