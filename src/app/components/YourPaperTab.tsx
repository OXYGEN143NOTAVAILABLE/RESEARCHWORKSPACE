import React, { useState } from 'react';
import { Link } from 'react-router';
import { FileText, Link2, Plus, ChevronDown, RotateCcw, ExternalLink, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { PaperSection, PaperVersion, paperVersionLabel } from '../data/paper';
import { usePaperSections } from '../context/AppStore';
import { AddVersionModal } from './AddVersionModal';
import { useCurrentUser } from '../context/CurrentUser';
import { recordActivity as logActivity, safeWebUrl } from '../utils/api';

interface YourPaperTabProps {
  projectId: number;
  shared?: boolean;
}

const fileTypeColors: Record<string, string> = {
  PDF:  'bg-red-50 text-red-600',
  DOCX: 'bg-blue-50 text-blue-600',
  PPTX: 'bg-orange-50 text-orange-600',
};

function VersionBadge({ version }: { version: PaperVersion }) {
  if (version.type === 'draft') return <span className="rounded bg-accent px-2 py-0.5 text-xs font-semibold text-accent-foreground">Workspace draft</span>;
  if (version.type === 'link') {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600 font-medium">
        <Link2 className="w-2.5 h-2.5" /> Link
      </span>
    );
  }
  const colors = fileTypeColors[version.fileType ?? ''] ?? 'bg-gray-100 text-gray-500';
  return (
    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${colors}`}>
      {version.fileType}
    </span>
  );
}

interface SectionRowProps {
  section: PaperSection;
  onAddVersion: (sectionId: string) => void;
  onRestore: (sectionId: string, version: PaperVersion) => void;
}

function SectionRow({ section, onAddVersion, onRestore, projectId }: SectionRowProps & { projectId: number }) {
  const [expanded, setExpanded] = useState(false);
  const current = section.versions[0];
  const originalUrl = current?.type === 'link' ? safeWebUrl(current.url) : null;
  const history = section.versions.slice(1);
  const isEmpty = section.versions.length === 0;

  return (
    <div className="border-b border-gray-100 last:border-0">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <div className="flex-none">
          {isEmpty ? (
            <div className="w-8 h-8 rounded-lg border-2 border-dashed border-gray-200 flex items-center justify-center">
              <Plus className="w-3.5 h-3.5 text-gray-300" />
            </div>
          ) : current?.type === 'link' ? (
            <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center">
              <Link2 className="w-4 h-4 text-indigo-400" />
            </div>
          ) : (
            <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center">
              <FileText className="w-4 h-4 text-gray-400" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {isEmpty ? <span className="text-sm font-medium text-muted-foreground">{section.title}</span> :
              <Link to={`/project/${projectId}/paper/${section.id}`} className="inline-flex min-h-11 items-center rounded-md text-sm font-semibold text-foreground underline-offset-4 hover:underline">{section.title}</Link>}
            {!isEmpty && (
              <>
                <VersionBadge version={current} />
                <span className="text-sm text-muted-foreground">
                  {paperVersionLabel(current)} · {current.uploadedAt}
                </span>
              </>
            )}
          </div>
          {!isEmpty && current.changeNote && (
            <p className="text-xs text-gray-400 mt-0.5 truncate">{current.changeNote}</p>
          )}
          {isEmpty && <p className="text-xs text-gray-400">No version yet</p>}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {originalUrl && (
            <a
              href={originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              className="grid size-11 place-items-center rounded-lg text-accent-foreground hover:bg-accent"
              aria-label={`Open original for ${section.title} in a new tab`}
              title="Open original"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          {!isEmpty && (
            <button
              onClick={e => { e.stopPropagation(); onAddVersion(section.id); }}
              className="grid size-11 place-items-center rounded-lg text-accent-foreground hover:bg-accent"
              aria-label={`Add version for ${section.title}`}
              title="Add new version"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
          )}

          {isEmpty && (
            <Link to={`/project/${projectId}/paper/${encodeURIComponent(section.id)}`} className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring">Write draft</Link>
          )}
          {isEmpty && (
            <button
              onClick={() => onAddVersion(section.id)}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors"
            >
              <Plus className="w-3 h-3" /> Add
            </button>
          )}

          {history.length > 0 && (
            <button
              aria-expanded={expanded}
              onClick={e => { e.stopPropagation(); setExpanded(p => !p); }}
              className="flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm text-muted-foreground hover:bg-muted"
              aria-label={`Version history for ${section.title}`}
            >
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
              <span className="hidden sm:inline">{history.length} older</span>
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mx-4 mb-3 border border-gray-100 rounded-xl overflow-hidden">
              {history.map((v, i) => (
                <div
                  key={v.versionNumber}
                  className={`flex items-center gap-3 px-3 py-2.5 ${i < history.length - 1 ? 'border-b border-gray-100' : ''} bg-gray-50`}
                >
                  <div className="flex-none w-6 h-6 rounded bg-white border border-gray-200 flex items-center justify-center">
                    <span className="text-[9px] font-semibold text-gray-500">v{v.versionNumber}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <VersionBadge version={v} />
                      <span className="text-sm text-muted-foreground">{paperVersionLabel(v)} · {v.uploadedAt}</span>
                    </div>
                    {v.changeNote && (
                      <p className="text-xs text-gray-400 mt-0.5 truncate">{v.changeNote}</p>
                    )}
                  </div>
                  <button
                    onClick={() => onRestore(section.id, v)}
                    className="flex-none flex items-center gap-1 px-2 py-1 text-[11px] text-gray-500 hover:text-blue-600 border border-gray-200 hover:border-blue-200 rounded-lg bg-white hover:bg-blue-50 transition-colors"
                  >
                    <RotateCcw className="w-2.5 h-2.5" /> Restore
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function YourPaperTab({ projectId, shared = false }: YourPaperTabProps) {
  const [sections, setSections, status, reload] = usePaperSections(projectId);
  const [modalOpen, setModalOpen] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const currentUser = useCurrentUser();

  const activeSection = sections.find(s => s.id === activeSectionId);
  const nextVersion = 1 + Math.max(0, ...(activeSection?.versions.map(v => v.versionNumber) ?? []));
  const filled = sections.filter(s => s.versions.length > 0).length;

  const openModal = (sectionId: string) => {
    setActiveSectionId(sectionId);
    setModalOpen(true);
  };

  const handleAdd = async (version: PaperVersion) => {
    let versionNumber = version.versionNumber;
    await setSections(prev =>
      prev.map(s =>
        s.id === activeSectionId
          ? { ...s, versions: [{ ...version, versionNumber: (versionNumber = 1 + Math.max(0, ...s.versions.map(v => v.versionNumber))) }, ...s.versions] }
          : s
      )
    );
    toast.success(`v${versionNumber} added to ${activeSection?.title ?? 'section'}`);
    void logActivity(projectId, {
      type: 'upload',
      author: currentUser.name,
      initials: currentUser.initials,
      action: version.type === 'link' ? 'added a linked version' : 'uploaded a version',
      detail: `${activeSection?.title ?? 'section'} v${versionNumber}`,
    });
  };

  const handleRestore = (sectionId: string, version: PaperVersion) => {
    void setSections(prev =>
      prev.map(s => {
        if (s.id !== sectionId) return s;
        const latest = s.versions.find(v => v.versionNumber === version.versionNumber);
        if (!latest) throw new Error('This version is no longer available.');
        const others = s.versions.filter(v => v.versionNumber !== version.versionNumber);
        return { ...s, versions: [latest, ...others] };
      })
    ).then(() => toast.success(`Restored to v${version.versionNumber}`)).catch(() => {});
  };

  if (status === 'loading') return <p role="status" className="text-sm text-gray-600">Loading paper sections…</p>;
  if (status === 'error') return (
    <div className="text-sm text-gray-700">
      <p role="alert">Paper sections could not be loaded.</p>
      <button className="min-h-11 text-blue-700 underline" onClick={() => void reload().catch(() => toast.error('Paper sections could not be loaded.'))}>Retry</button>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-gray-400">
          {filled} of {sections.length} sections have content
        </p>
        <div className="flex flex-wrap gap-2">
          {!shared && <Link to="/commons/publish" className="inline-flex min-h-11 items-center rounded-lg border border-input px-3 text-sm font-semibold text-foreground hover:bg-muted">Publish a public link</Link>}
          <button
            onClick={() => {
              const first = sections.find(s => s.versions.length === 0) ?? sections[0];
              if (first) openModal(first.id);
            }}
            className="flex min-h-11 items-center gap-1.5 rounded-lg border border-input px-3 text-sm font-semibold text-foreground hover:bg-muted"
          >
            <Plus className="w-3 h-3" /> Add version
          </button>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        {sections.map(section => (
          <SectionRow
            key={section.id}
            section={section}
            projectId={projectId}
            onAddVersion={openModal}
            onRestore={handleRestore}
          />
        ))}
      </div>

      {activeSection && (
        <AddVersionModal
          isOpen={modalOpen}
          sectionTitle={activeSection.title}
          nextVersion={nextVersion}
          onClose={() => setModalOpen(false)}
          onAdd={handleAdd}
          allowUpload={!shared}
        />
      )}
    </div>
  );
}
