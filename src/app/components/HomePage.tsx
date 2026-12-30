import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  Plus,
  Upload,
  ArrowRight,
  ChevronRight,
  Clock,
  CheckCircle2,
  Circle,
  AlertCircle,
  Activity,
  FileText,
  BookOpen,
  Folder,
  ListChecks,
  Library,
  MessageSquareText,
  Globe2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CreateProjectModal } from './CreateProjectModal';
import { ResearchProject } from '../data/projects';
import { useProjects } from '../context/ProjectsContext';
import { useCurrentUser } from '../context/CurrentUser';
import { Task } from '../data/tasks';
import { usePaperSections } from '../context/AppStore';
import { toast } from 'sonner';
import { getActivity, readKV, type ActivityEntry, type ActivityType } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { PaperIllustration } from './WorkspaceIdentity';
import { UNIFIED_MANUSCRIPT_SECTION_ID, listUpdatedPaperSections, paperVersionLabel } from '../data/paper';
import { ProjectLoadState } from './ProjectLoadState';
import { displayProjectProgress, formatProjectProgress } from '../utils/projectProgress';
import { formatWorkspaceTimestamp } from '../utils/formatDate';

// ─── helpers ────────────────────────────────────────────────────────────────

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

const primaryBtn =
  'inline-flex min-h-11 sm:min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';
const secondaryBtn =
  'inline-flex min-h-11 sm:min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-input bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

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

const ACTIVITY_ICON: Partial<Record<ActivityType, React.ReactNode>> & { comment: React.ReactNode } = {
  upload: <Upload className="size-3.5 text-primary" aria-hidden="true" />,
  task: <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />,
  resource: <BookOpen className="size-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />,
  member: <Plus className="size-3.5 text-foreground" aria-hidden="true" />,
  status: <AlertCircle className="size-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />,
  comment: <FileText className="size-3.5 text-muted-foreground" aria-hidden="true" />,
};

// ─── panel header helper ─────────────────────────────────────────────────────

function SectionHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-13 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-border px-4 py-2.5 sm:px-5">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold tracking-tight text-foreground">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

// ─── sub-components ─────────────────────────────────────────────────────────

function ExecutiveMetricsStrip({
  activeProjects,
  planningProjects,
  totalProjects,
  openTasks,
  forReviewCount,
  highPriorityCount,
  taskStatus,
}: {
  activeProjects: number;
  planningProjects: number;
  totalProjects: number;
  openTasks: number;
  forReviewCount: number;
  highPriorityCount: number;
  taskStatus: 'loading' | 'ready' | 'error';
}) {
  const activeMeta =
    activeProjects === 0 && planningProjects > 0
      ? `${planningProjects} in planning · ${totalProjects} total`
      : `${totalProjects} total in workspace`;

  const metrics = [
    {
      label: 'Active projects',
      value: String(activeProjects),
      meta: activeMeta,
      ready: true,
    },
    {
      label: 'Open tasks',
      value: String(openTasks),
      meta: highPriorityCount > 0 ? `${highPriorityCount} high priority` : 'Across all projects',
      ready: taskStatus === 'ready',
      state: taskStatus,
    },
    {
      label: 'Awaiting review',
      value: String(forReviewCount),
      meta: forReviewCount > 0 ? 'Tasks marked For Review' : 'No review bottlenecks',
      ready: taskStatus === 'ready',
      state: taskStatus,
      highlight: forReviewCount > 0,
    },
  ];

  return (
    <section aria-label="Workspace metrics">
      <dl className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3">
        {metrics.map(metric => (
          <div key={metric.label} className="min-w-0 bg-card px-4 py-3.5 sm:px-5 sm:py-4">
            <dt className="text-xs font-medium text-muted-foreground">{metric.label}</dt>
            <dd className="mt-1.5 flex items-baseline gap-2">
              {metric.ready ? (
                <span
                  className={`text-2xl font-semibold leading-none tabular-nums ${
                    metric.highlight ? 'text-amber-700 dark:text-amber-400' : 'text-foreground'
                  }`}
                >
                  {metric.value}
                </span>
              ) : (
                <span className="text-sm font-medium text-muted-foreground">
                  {metric.state === 'loading' ? 'Loading…' : 'Unavailable'}
                </span>
              )}
            </dd>
            <p className="mt-1.5 truncate text-xs tabular-nums text-muted-foreground">{metric.meta}</p>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ActiveManuscriptBanner({ project }: { project: ResearchProject }) {
  const [sections, , status] = usePaperSections(project.id);
  const visibleSections = useMemo(
    () => sections.filter(s => s.id !== UNIFIED_MANUSCRIPT_SECTION_ID),
    [sections],
  );
  const updated = status === 'ready' ? listUpdatedPaperSections(sections) : [];
  const latest = updated[0];
  const destination = latest
    ? `/project/${project.id}/paper/${encodeURIComponent(latest.section.id)}`
    : `/project/${project.id}?tab=paper`;

  return (
    <section
      aria-labelledby="continue-title"
      className="rounded-xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span className="font-semibold text-primary">Resume manuscript</span>
            <span aria-hidden="true">·</span>
            <span>{project.field}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${statusTextTone(project.status)}`}>{project.status}</span>
          </div>
          <h2
            id="continue-title"
            className="text-balance wrap-anywhere font-serif text-2xl font-semibold leading-snug text-foreground sm:text-3xl"
          >
            {project.title}
          </h2>
          <p className="wrap-anywhere text-sm text-muted-foreground">
            {latest
              ? `Latest update: ${latest.section.title} · ${paperVersionLabel(latest.version)} · ${formatWorkspaceTimestamp(latest.version.uploadedAt)}`
              : status === 'loading'
                ? 'Checking saved manuscript sections…'
                : status === 'error'
                  ? 'Saved paper sections could not be loaded.'
                  : 'No draft has been added yet — open Your Paper to start writing or import chapters.'}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link to={destination} className={primaryBtn}>
            {latest ? 'Continue writing' : 'Open paper'}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link to={`/project/${project.id}`} className={secondaryBtn}>
            Overview
          </Link>
        </div>
      </div>

      {/* Compact recently updated chapters strip */}
      {status === 'ready' && updated.length > 0 && (
        <div className="mt-5 border-t border-border pt-4">
          <div className="mb-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="font-medium tabular-nums">
              {updated.length} of {visibleSections.length} sections have saved versions
            </span>
            <Link
              to={`/project/${project.id}?tab=paper`}
              className="font-semibold text-primary hover:underline"
            >
              All sections
            </Link>
          </div>
          <div className="divide-y divide-border overflow-hidden rounded-lg bg-muted/40 sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {updated.slice(0, 3).map(({ section, version }) => (
              <Link
                key={section.id}
                to={`/project/${project.id}/paper/${encodeURIComponent(section.id)}`}
                className="group flex min-h-12 items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-foreground group-hover:text-primary">
                    {section.title}
                  </span>
                  <span className="mt-0.5 block truncate text-xs tabular-nums text-muted-foreground">
                    {paperVersionLabel(version)}
                  </span>
                </span>
                <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function OpenTasksQueue({
  tasks,
  projectMap,
  status,
  onRetry,
}: {
  tasks: Array<Task & { projectId: number }>;
  projectMap: Record<number, ResearchProject>;
  status: 'loading' | 'ready' | 'error';
  onRetry: () => void;
}) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<'all' | 'high' | 'review'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const allOpen = useMemo(() => tasks.filter(t => t.status !== 'Completed'), [tasks]);
  const filtered = useMemo(() => {
    if (filter === 'high') return allOpen.filter(t => t.priority === 'High');
    if (filter === 'review') return allOpen.filter(t => t.status === 'For Review');
    return allOpen;
  }, [allOpen, filter]);

  const visible = showAll ? filtered : filtered.slice(0, 6);
  const toggle = (key: string) => setExpandedId(prev => (prev === key ? null : key));

  return (
    <section aria-label="Open tasks" className="overflow-hidden rounded-xl border border-border bg-card">
      <SectionHeader
        title="Action queue"
        subtitle={status === 'ready' ? `${allOpen.length} open across projects` : undefined}
        right={
          status === 'ready' && allOpen.length > 0 ? (
            <div role="group" aria-label="Filter open tasks" className="inline-flex items-center rounded-lg border border-border bg-muted/60 p-0.5">
              {(
                [
                  ['all', 'All'],
                  ['high', 'High'],
                  ['review', 'Review'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  aria-pressed={filter === key}
                  className={`min-h-8 whitespace-nowrap rounded-md px-2.5 text-xs font-semibold transition-colors ${
                    filter === key
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null
        }
      />

      {status === 'loading' ? (
        <p role="status" className="p-5 text-sm text-muted-foreground">
          Loading tasks…
        </p>
      ) : status === 'error' ? (
        <div className="space-y-3 p-5">
          <p className="text-sm text-muted-foreground">Couldn’t load all project tasks.</p>
          <button type="button" onClick={onRetry} className={secondaryBtn}>
            Retry tasks
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className="px-5 py-7">
          <p className="text-sm font-semibold text-foreground">
            {allOpen.length === 0 ? 'All caught up' : 'No tasks match this filter'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {allOpen.length === 0
              ? 'Tasks added to any project appear here until they are completed.'
              : 'Switch back to All to inspect remaining tasks.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {visible.map(task => {
            const key = `${task.projectId}-${task.id}`;
            const isExpanded = expandedId === key;
            const proj = projectMap[task.projectId];
            return (
              <div key={key}>
                <button
                  type="button"
                  onClick={() => toggle(key)}
                  aria-expanded={isExpanded}
                  className={`flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5 ${
                    isExpanded ? 'bg-muted/70' : 'hover:bg-muted/50'
                  }`}
                >
                  <span className="flex-none">{TASK_STATUS_ICON[task.status] ?? TASK_STATUS_ICON.Pending}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{task.title}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      {proj && <span className="truncate">{proj.title}</span>}
                      {task.due && (
                        <>
                          {proj && <span aria-hidden="true">·</span>}
                          <span className="tabular-nums">{task.due}</span>
                        </>
                      )}
                    </span>
                  </span>
                  <span className={`hidden shrink-0 text-xs font-semibold sm:inline ${priorityTextTone(task.priority)}`}>
                    {task.priority}
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className={`size-4 shrink-0 text-muted-foreground transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                  />
                </button>

                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      key="detail"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.14 }}
                      className="overflow-hidden"
                    >
                      <div className="space-y-2.5 border-t border-border bg-muted/35 px-4 py-3 sm:px-5">
                        {task.description && (
                          <p className="wrap-anywhere text-xs leading-relaxed text-muted-foreground">
                            {task.description}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <p className="text-muted-foreground">
                            <span className="font-medium text-foreground">{task.assignee || 'Unassigned'}</span>
                            <span aria-hidden="true"> · </span>
                            <span className={`font-semibold ${priorityTextTone(task.priority)}`}>{task.priority} priority</span>
                            <span aria-hidden="true"> · </span>
                            <span>{task.status}</span>
                          </p>
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              navigate(`/project/${task.projectId}?tab=tasks`);
                            }}
                            className="inline-flex min-h-9 items-center gap-1 font-semibold text-primary hover:underline"
                          >
                            Open project tasks <ChevronRight className="size-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}

      {status === 'ready' && filtered.length > 6 && (
        <button
          type="button"
          onClick={() => setShowAll(p => !p)}
          aria-expanded={showAll}
          className="min-h-11 w-full border-t border-border text-xs font-semibold text-primary transition-colors hover:bg-muted"
        >
          {showAll ? 'Show fewer tasks' : `Show all ${filtered.length} open tasks`}
        </button>
      )}
    </section>
  );
}

function ProjectsDirectoryCard({
  myProjects,
  taskMap,
}: {
  myProjects: ResearchProject[];
  taskMap: Record<number, Task[]>;
}) {
  const navigate = useNavigate();

  return (
    <section aria-label="Projects" className="overflow-hidden rounded-xl border border-border bg-card">
      <SectionHeader
        title="Projects"
        subtitle={`${myProjects.length} ${myProjects.length === 1 ? 'workspace' : 'workspaces'}`}
        right={
          <Link
            to="/projects"
            className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-xs font-semibold text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
          >
            View all <ChevronRight className="size-3.5" aria-hidden="true" />
          </Link>
        }
      />
      <div className="divide-y divide-border">
        {myProjects.slice(0, 6).map(proj => {
          const tasks = taskMap[proj.id] ?? [];
          const done = tasks.filter(t => t.status === 'Completed').length;
          const progress = displayProjectProgress(proj);

          return (
            <button
              key={proj.id}
              type="button"
              onClick={() => navigate(`/project/${proj.id}`)}
              className="flex min-h-14 w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{proj.title}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  <span className={`font-semibold ${statusTextTone(proj.status)}`}>{proj.status}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{proj.field}</span>
                  {tasks.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {done}/{tasks.length} tasks
                      </span>
                    </>
                  )}
                </p>
              </div>

              <div className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
                <span className="text-xs font-medium tabular-nums text-foreground">
                  {formatProjectProgress(proj)}
                </span>
                {progress != null && (
                  <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
                  </div>
                )}
              </div>

              <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </section>
  );
}

function RecentActivityRail({ myProjects }: { myProjects: ResearchProject[] }) {
  const navigate = useNavigate();
  const [feed, setFeed] = useState<(ActivityEntry & { projectId: number })[]>([]);
  const [feedState, setFeedState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setFeed([]);
    setFeedState('loading');
    void Promise.allSettled(
      myProjects.map(async project =>
        (await getActivity(project.id, signal)).map(entry => ({ ...entry, projectId: project.id })),
      ),
    ).then(result => {
      if (signal.aborted) return;
      setFeed(
        result
          .flatMap(entry => (entry.status === 'fulfilled' ? entry.value : []))
          .sort((a, b) => b.id - a.id)
          .slice(0, 6),
      );
      setFeedState(result.some(entry => entry.status === 'rejected') ? 'error' : 'ready');
    });
    return () => controller.abort();
  }, [myProjects, attempt]);

  return (
    <section aria-label="Recent activity" className="overflow-hidden rounded-xl border border-border bg-card">
      <SectionHeader title="Recent activity" subtitle="Latest changes across your projects" />

      {feedState === 'error' && (
        <div className="space-y-2 p-4 text-xs text-muted-foreground">
          <p role="alert">Some project activity couldn’t be loaded.</p>
          <button type="button" className={secondaryBtn} onClick={() => setAttempt(v => v + 1)}>
            Retry
          </button>
        </div>
      )}
      {feedState === 'loading' && (
        <p role="status" className="p-4 text-xs text-muted-foreground">
          Loading recent activity…
        </p>
      )}
      {feedState === 'ready' && feed.length === 0 && (
        <div className="px-4 py-7 text-center">
          <Activity className="mx-auto mb-2 size-4 text-muted-foreground/60" aria-hidden="true" />
          <p className="text-xs text-muted-foreground">No recent project activity yet.</p>
        </div>
      )}
      {feed.length > 0 && (
        <div className="divide-y divide-border">
          {feed.map((entry, idx) => (
            <button
              key={`${entry.projectId}-${entry.id}-${idx}`}
              type="button"
              onClick={() => navigate(`/project/${entry.projectId}`)}
              className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
            >
              <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md border border-border bg-background">
                {ACTIVITY_ICON[entry.type] ?? ACTIVITY_ICON.comment}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block wrap-anywhere text-xs leading-relaxed text-muted-foreground">
                  <strong className="font-semibold text-foreground">{entry.author.split(' ')[0]}</strong>{' '}
                  {entry.action}
                  {entry.detail && <span> · {entry.detail}</span>}
                </span>
                <span className="mt-0.5 block text-xs tabular-nums text-muted-foreground">
                  {entry.timestamp || entry.time}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function ResearchToolkitRail({ activeProjectId }: { activeProjectId?: number }) {
  const tools = [
    {
      label: 'Personal Library',
      detail: 'Store PDFs/DOCX and extract chapters with Paper Scraper.',
      to: '/library',
      icon: Library,
    },
    {
      label: 'Reference Checker',
      detail: 'Audit in-text citations and verify DOIs & URLs.',
      to: '/reference-checker',
      icon: ListChecks,
    },
    ...(activeProjectId
      ? [
          {
            label: 'Research AI',
            detail: 'Ask source-grounded questions across your active project.',
            to: `/project/${activeProjectId}?tab=ai`,
            icon: MessageSquareText,
          },
        ]
      : []),
    {
      label: 'Research Commons',
      detail: 'Browse and publish open academic records.',
      to: '/commons',
      icon: Globe2,
    },
  ];

  return (
    <section aria-labelledby="research-tools-title" className="overflow-hidden rounded-xl border border-border bg-card">
      <SectionHeader title="Research toolkit" subtitle="Quick access to workspace tools" />
      <div className="divide-y divide-border">
        {tools.map(({ label, detail, to, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex min-h-13 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted text-foreground">
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">{label}</span>
              <span className="block text-xs text-muted-foreground">{detail}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}

// ─── main ────────────────────────────────────────────────────────────────────

export function HomePage() {
  const navigate = useNavigate();
  const { projects: projectList, addProject, status, reload } = useProjects();
  const currentUser = useCurrentUser();
  const { user } = useAuth();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const myProjects = projectList;
  const activeProject =
    myProjects.find(p => p.status === 'Active') ?? myProjects.find(p => p.status === 'Planning') ?? myProjects[0];

  const [taskLoad, setTaskLoad] = useState<{
    projects: ResearchProject[];
    status: 'ready' | 'error';
    map: Record<number, Task[]>;
  }>();
  const [taskRetry, setTaskRetry] = useState(0);
  const taskStatus = taskLoad?.projects === myProjects ? taskLoad.status : 'loading';
  const taskMap = taskLoad?.projects === myProjects ? taskLoad.map : {};

  useEffect(() => {
    let active = true;
    if (user) {
      void Promise.all(
        myProjects.map(async project => [
          project.id,
          (await readKV<Task[]>(`${user.id}:tasks:${project.id}`)) ?? [],
        ] as const),
      )
        .then(entries => {
          if (active) setTaskLoad({ projects: myProjects, status: 'ready', map: Object.fromEntries(entries) });
        })
        .catch(() => {
          if (active) setTaskLoad({ projects: myProjects, status: 'error', map: {} });
        });
    }
    return () => {
      active = false;
    };
  }, [myProjects, user?.id, taskRetry]);

  const allMyTasks = useMemo(
    () => myProjects.flatMap(project => (taskMap[project.id] ?? []).map(task => ({ ...task, projectId: project.id }))),
    [myProjects, taskMap],
  );
  const projectMap = useMemo(
    () => Object.fromEntries(myProjects.map(p => [p.id, p])),
    [myProjects],
  );

  const openTasks = allMyTasks.filter(t => t.status !== 'Completed');
  const forReviewCount = openTasks.filter(t => t.status === 'For Review').length;
  const highPriorityCount = openTasks.filter(t => t.priority === 'High').length;
  const activeCount = myProjects.filter(p => p.status === 'Active').length;
  const planningCount = myProjects.filter(p => p.status === 'Planning').length;

  // Respect user's browser/international locale automatically
  const today = new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  const handleConfirmCreate = async (data: { title: string; description: string; field: string }) => {
    const newProject = await addProject(data, { name: currentUser.name, initials: currentUser.initials });
    toast.success('Project created', { description: newProject.title });
    navigate(`/project/${newProject.id}`);
  };

  return (
    <div className="min-h-[calc(100dvh-3.5rem)] bg-background">
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
        <div className="space-y-6">
          {/* Executive Console Header */}
          <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">{today}</p>
              <h1 className="mt-1 text-balance break-words font-serif text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
                {greeting()}, {currentUser.name.split(' ')[0]}
              </h1>
            </div>
            {status === 'ready' && myProjects.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <Link className={secondaryBtn} to="/projects/import">
                  <Upload className="size-4" aria-hidden="true" />
                  Import research
                </Link>
                <button type="button" className={primaryBtn} onClick={() => setIsCreateOpen(true)}>
                  <Plus className="size-4" aria-hidden="true" />
                  New project
                </button>
              </div>
            )}
          </header>

          {status !== 'ready' ? (
            <ProjectLoadState loading={status === 'loading'} onRetry={() => void reload().catch(() => {})} />
          ) : !myProjects.length ? (
            <section
              aria-labelledby="first-project-title"
              className="relative grid min-h-72 overflow-hidden rounded-xl border border-border bg-card p-6 sm:p-9 md:grid-cols-[1.15fr_1fr] md:items-center"
            >
              <div className="relative z-10 max-w-lg">
                <p className="mb-2 text-xs font-semibold text-primary">Getting started</p>
                <h2
                  id="first-project-title"
                  className="text-balance font-serif text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl"
                >
                  Start your first research project
                </h2>
                <p className="mb-6 mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
                  Organize independent chapters, assemble unified manuscripts, track co-author tasks, and verify references in one workspace.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setIsCreateOpen(true)} className={primaryBtn}>
                    <Plus className="size-4" aria-hidden="true" /> Create project
                  </button>
                  <Link to="/projects/import" className={secondaryBtn}>
                    <Upload className="size-4" aria-hidden="true" /> Bring in existing research
                  </Link>
                </div>
              </div>
              <PaperIllustration className="mx-auto mt-5 h-auto max-h-60 w-full max-w-sm md:mt-0" />
            </section>
          ) : (
            <>
              {/* Asymmetric 2-Column Operating Console (Resume action first, metrics below) */}
              <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
                <div className="min-w-0 space-y-6">
                  {activeProject && <ActiveManuscriptBanner project={activeProject} />}
                  <ExecutiveMetricsStrip
                    activeProjects={activeCount}
                    planningProjects={planningCount}
                    totalProjects={myProjects.length}
                    openTasks={openTasks.length}
                    forReviewCount={forReviewCount}
                    highPriorityCount={highPriorityCount}
                    taskStatus={taskStatus}
                  />
                  <OpenTasksQueue
                    tasks={allMyTasks}
                    projectMap={projectMap}
                    status={taskStatus}
                    onRetry={() => {
                      setTaskLoad(undefined);
                      setTaskRetry(count => count + 1);
                    }}
                  />
                  <ProjectsDirectoryCard myProjects={myProjects} taskMap={taskMap} />
                </div>

                <aside aria-label="Workspace context" className="min-w-0 space-y-6">
                  <ResearchToolkitRail activeProjectId={activeProject?.id} />
                  <RecentActivityRail myProjects={myProjects} />
                </aside>
              </div>
            </>
          )}
        </div>
      </main>

      <CreateProjectModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreate={handleConfirmCreate}
      />
    </div>
  );
}
