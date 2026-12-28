import React, { useState } from 'react';
import { Upload, CheckCircle2, Link2, UserPlus, Tag, MessageSquare, Inbox } from 'lucide-react';
import type { ActivityEntry, ActivityType } from '../utils/api';
import type { useProjectActivity } from '../context/useProjectActivity';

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
  upload:   { icon: <Upload className="w-3.5 h-3.5" />,        bg: 'bg-blue-50 text-blue-500',   verb: 'uploaded' },
  task:     { icon: <CheckCircle2 className="w-3.5 h-3.5" />,  bg: 'bg-green-50 text-green-500', verb: 'completed task' },
  resource: { icon: <Link2 className="w-3.5 h-3.5" />,         bg: 'bg-indigo-50 text-indigo-500', verb: 'added resource' },
  member:   { icon: <UserPlus className="w-3.5 h-3.5" />,      bg: 'bg-purple-50 text-purple-500', verb: 'member' },
  status:   { icon: <Tag className="w-3.5 h-3.5" />,           bg: 'bg-amber-50 text-amber-500', verb: 'status' },
  comment:  { icon: <MessageSquare className="w-3.5 h-3.5" />, bg: 'bg-gray-100 text-gray-500',  verb: 'commented' },
  inbox:    { icon: <Inbox className="size-4" />, bg: 'bg-accent text-accent-foreground', verb: 'added to Inbox' },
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
    <div className="flex items-start gap-3 py-3">
      {/* Type icon */}
      <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-none mt-0.5 ${cfg.bg}`}>
        {cfg.icon}
      </div>

      {/* Author avatar + content */}
      <div className="flex-1 min-w-0">
        <p className="text-sm text-gray-700 leading-snug">
          <span className="font-semibold text-gray-800">{entry.author.split(' ')[0]}</span>
          {' '}
          <span className="text-gray-500">{entry.action}</span>
          {entry.detail && (
            <>
              {' '}
              <span className="font-medium text-gray-700">{entry.detail}</span>
            </>
          )}
        </p>
        <p className="text-[10px] text-gray-400 mt-0.5">{entry.timestamp}</p>
      </div>

      {/* Relative time */}
      <span className="text-[10px] text-gray-400 flex-none whitespace-nowrap mt-1">{entry.time}</span>
    </div>
  );
}

export function ActivityLoadState({ status, retry }: Pick<ReturnType<typeof useProjectActivity>, 'status' | 'retry'>) {
  if (status === 'ready') return null;
  return <div className="space-y-2 rounded-xl border border-border bg-card p-4 text-sm text-foreground">
    {status === 'loading'
      ? <p role="status">Loading project activity…</p>
      : <><p role="alert">Couldn’t load project activity.</p><button type="button" onClick={retry} className="min-h-11 rounded-lg border border-input px-3 font-semibold hover:bg-muted">Retry</button></>}
  </div>;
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

  return (
    <div className="space-y-4">
      {/* Type filters */}
      <div className="flex gap-2 flex-wrap">
        {TYPE_FILTERS.map(({ key, label }) => {
          const count = counts[key] ?? 0;
          if (key !== '' && count === 0) return null;
          const isActive = filterType === key;
          return (
            <button
              key={key}
              onClick={() => setFilterType(isActive && key !== '' ? '' : key as ActivityType | '')}
              aria-pressed={isActive}
              className={`min-h-11 px-3 rounded-xl text-sm font-medium border whitespace-nowrap ${
                isActive ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-foreground border-border hover:bg-muted'
              }`}
            >
              {label}
              <span className="ml-1.5">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Feed */}
      {filtered.length > 0 ? (
        <div className="space-y-2">
          {groups.map(({ label, items }) => (
            <div key={label} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              {/* Date header */}
              <div className="px-4 py-2 border-b border-gray-100 bg-gray-50">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</p>
              </div>
              {/* Entries */}
              <div className="px-4 divide-y divide-gray-50">
                {items.map(entry => (
                  <ActivityRow key={entry.id} entry={entry} />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center mb-4">
            <CheckCircle2 className="w-5 h-5 text-gray-400" />
          </div>
          <p className="font-medium text-foreground mb-1">{filterType ? 'No activity of this type' : 'No activity yet'}</p>
          {filterType && <button type="button" className="min-h-11 rounded-lg px-3 text-sm font-semibold hover:bg-muted" onClick={() => setFilterType('')}>Clear filter</button>}
          <p className="text-sm text-gray-400 max-w-xs">Activity from uploads, tasks, and team actions will appear here.</p>
        </div>
      )}
    </div>
  );
}
