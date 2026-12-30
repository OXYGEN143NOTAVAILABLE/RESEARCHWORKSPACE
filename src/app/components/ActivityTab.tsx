import React, { useState } from 'react';
import { Upload, CheckCircle2, Link2, UserPlus, Tag, MessageSquare, Inbox } from 'lucide-react';
import type { ActivityEntry, ActivityType } from '../utils/api';
import type { useProjectActivity } from '../context/useProjectActivity';
import { FilterSegmentedBar, WorkspaceEmptyState } from './ui/WorkspacePrimitives';

const TYPE_FILTERS: Array<{ key: ActivityType | ''; label: string }> = [
  { key: '',         label: 'All' },
  { key: 'upload',   label: 'Uploads' },
  { key: 'task',     label: 'Tasks' },
  { key: 'resource', label: 'Resources' },
  { key: 'comment',  label: 'Comments' },
  { key: 'member',   label: 'Members' },
  { key: 'status',   label: 'Status' },
  { key: 'inbox',    label: 'Inbox' },
];

const typeConfig: Record<ActivityType, {
  icon: React.ReactNode;
  bg: string;
  verb: string;
}> = {
  upload:   { icon: <Upload className="h-3.5 w-3.5" />,        bg: 'bg-blue-50 text-blue-600',          verb: 'uploaded' },
  task:     { icon: <CheckCircle2 className="h-3.5 w-3.5" />,  bg: 'bg-green-50 text-green-600',        verb: 'completed task' },
  resource: { icon: <Link2 className="h-3.5 w-3.5" />,         bg: 'bg-accent text-accent-foreground',  verb: 'added resource' },
  member:   { icon: <UserPlus className="h-3.5 w-3.5" />,      bg: 'bg-secondary text-secondary-foreground', verb: 'member' },
  status:   { icon: <Tag className="h-3.5 w-3.5" />,           bg: 'bg-amber-50 text-amber-600',        verb: 'status' },
  comment:  { icon: <MessageSquare className="h-3.5 w-3.5" />, bg: 'bg-muted text-muted-foreground',    verb: 'commented' },
  inbox:    { icon: <Inbox className="h-3.5 w-3.5" />,         bg: 'bg-accent text-accent-foreground',  verb: 'added to Inbox' },
};

function groupByDate(entries: ActivityEntry[]): Array<{ label: string; items: ActivityEntry[] }> {
  const groups: Record<string, ActivityEntry[]> = {};
  for (const e of entries) {
    const key = e.timestamp.split(' · ')[0];
    if (!groups[key]) groups[key] = [];
    groups[key].push(e);
  }
  return Object.entries(groups).map(([label, items]) => ({ label, items }));
}

function ActivityRow({ entry }: { entry: ActivityEntry }) {
  const cfg = typeConfig[entry.type] ?? typeConfig.status;

  return (
    <div className="flex items-start gap-3 py-3.5">
      <div className={`mt-0.5 flex h-8 w-8 flex-none items-center justify-center rounded-lg ${cfg.bg}`}>
        {cfg.icon}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm leading-snug text-secondary-foreground">
          <span className="font-semibold text-foreground">{entry.author.split(' ')[0]}</span>
          {' '}
          <span className="text-muted-foreground">{entry.action}</span>
          {entry.detail && (
            <>
              {' '}
              <span className="font-medium text-foreground">{entry.detail}</span>
            </>
          )}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">{entry.timestamp}</p>
      </div>

      <span className="mt-0.5 flex-none whitespace-nowrap text-xs text-muted-foreground tabular-nums">{entry.time}</span>
    </div>
  );
}

export function ActivityLoadState({ status, retry }: Pick<ReturnType<typeof useProjectActivity>, 'status' | 'retry'>) {
  if (status === 'ready') return null;
  if (status === 'loading') {
    return (
      <div className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
        <p role="status">Loading project activity…</p>
      </div>
    );
  }
  return (
    <WorkspaceEmptyState
      tone="error"
      title="Couldn’t load project activity"
      description="Refresh to fetch the latest uploads, task updates, and team actions."
      action={
        <button
          type="button"
          onClick={retry}
          className="min-h-10 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
        >
          Retry
        </button>
      }
    />
  );
}

export function ActivityTab({ entries: all, status, retry }: ReturnType<typeof useProjectActivity>) {
  const [filterType, setFilterType] = useState<ActivityType | ''>('');
  if (status !== 'ready') return <ActivityLoadState status={status} retry={retry} />;

  const filtered = filterType ? all.filter(e => e.type === filterType) : all;
  const groups = groupByDate(filtered);

  const counts = TYPE_FILTERS.reduce<Record<string, number>>((acc, f) => {
    acc[f.key] = f.key === '' ? all.length : all.filter(e => e.type === f.key).length;
    return acc;
  }, {});

  const filterOptions = TYPE_FILTERS
    .filter(({ key }) => key === '' || (counts[key] ?? 0) > 0 || filterType === key)
    .map(({ key, label }) => ({ value: key, label, count: counts[key] ?? 0 }));

  return (
    <div className="space-y-4">
      {all.length > 0 && (
        <FilterSegmentedBar
          label="Filter project activity by event type"
          options={filterOptions}
          value={filterType}
          onChange={setFilterType}
        />
      )}

      {filtered.length > 0 ? (
        <div className="space-y-3">
          {groups.map(({ label, items }) => (
            <div key={label} className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="border-b border-border bg-muted/50 px-4 py-2">
                <p className="text-xs font-semibold text-muted-foreground tabular-nums">{label}</p>
              </div>
              <div className="divide-y divide-border px-4">
                {items.map(entry => (
                  <ActivityRow key={entry.id} entry={entry} />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <WorkspaceEmptyState
          icon={<CheckCircle2 className="h-5 w-5" />}
          title={filterType ? 'No activity of this type' : 'No activity yet'}
          description="Uploads, chapter edits, completed tasks, and team actions will appear here chronologically."
          action={
            filterType ? (
              <button
                type="button"
                onClick={() => setFilterType('')}
                className="min-h-10 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
              >
                Clear filter
              </button>
            ) : undefined
          }
        />
      )}
    </div>
  );
}
