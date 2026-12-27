import React, { useState, useEffect } from 'react';
import { Upload, CheckCircle2, Link2, UserPlus, Tag, MessageSquare } from 'lucide-react';
import { activityByProject, ActivityEntry, ActivityType } from '../data/activity';
import { getActivity, ActivityEntry as LiveEntry } from '../utils/api';

const TYPE_FILTERS: Array<{ key: ActivityType | ''; label: string }> = [
  { key: '',         label: 'All' },
  { key: 'upload',   label: 'Uploads' },
  { key: 'task',     label: 'Tasks' },
  { key: 'resource', label: 'Resources' },
  { key: 'comment',  label: 'Comments' },
  { key: 'member',   label: 'Members' },
  { key: 'status',   label: 'Status' },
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
  const cfg = typeConfig[entry.type];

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

export function ActivityTab({ projectId }: { projectId: number }) {
  const [liveEntries, setLiveEntries] = useState<any[]>([]);
  const [filterType, setFilterType] = useState<ActivityType | ''>('');

  useEffect(() => {
    getActivity(projectId).then(setLiveEntries);
  }, [projectId]);

  const all = [...liveEntries, ...(activityByProject[projectId] ?? [])];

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
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all border whitespace-nowrap ${
                isActive ? 'bg-gray-800 text-white border-gray-800' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {label}
              <span className={`ml-1.5 text-[10px] ${isActive ? 'opacity-70' : 'text-gray-400'}`}>{count}</span>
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
          <p className="font-medium text-gray-700 mb-1">No activity yet</p>
          <p className="text-sm text-gray-400 max-w-xs">Activity from uploads, tasks, and team actions will appear here.</p>
        </div>
      )}
    </div>
  );
}
