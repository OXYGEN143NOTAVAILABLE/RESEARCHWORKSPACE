import React from 'react';
import { Files, CheckCircle2, Clock, Hourglass } from 'lucide-react';
import { Document } from '../data/documents';

interface StatsBarProps {
  documents: Document[];
  filterStatus: string;
  onStatusChange: (status: string) => void;
}

const stats = [
  { key: '', label: 'Total', icon: Files, active: 'bg-gray-800 text-white', inactive: 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50' },
  { key: 'Approved', label: 'Approved', icon: CheckCircle2, active: 'bg-green-600 text-white', inactive: 'bg-white text-gray-700 border border-gray-200 hover:bg-green-50' },
  { key: 'Under Review', label: 'Under Review', icon: Clock, active: 'bg-amber-500 text-white', inactive: 'bg-white text-gray-700 border border-gray-200 hover:bg-amber-50' },
  { key: 'Pending', label: 'Pending', icon: Hourglass, active: 'bg-gray-400 text-white', inactive: 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-100' },
];

export function StatsBar({ documents, filterStatus, onStatusChange }: StatsBarProps) {
  const counts: Record<string, number> = {
    '': documents.length,
    Approved: documents.filter((d) => d.status === 'Approved').length,
    'Under Review': documents.filter((d) => d.status === 'Under Review').length,
    Pending: documents.filter((d) => d.status === 'Pending').length,
  };

  return (
    <div className="flex gap-2 flex-wrap">
      {stats.map(({ key, label, icon: Icon, active, inactive }) => {
        const isActive = filterStatus === key;
        return (
          <button
            key={label}
            onClick={() => onStatusChange(isActive && key !== '' ? '' : key)}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-medium transition-all shadow-sm whitespace-nowrap ${isActive ? active : inactive}`}
          >
            <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 flex-none" />
            <span>{label}</span>
            <span className={`text-xs font-semibold ${isActive ? 'opacity-80' : 'text-gray-400'}`}>
              {counts[key]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
