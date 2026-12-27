import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { ArrowLeft, Plus, Minus, Download } from 'lucide-react';
import { toast } from 'sonner';
import { documents } from '../data/documents';

export function DocumentViewer() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [zoom, setZoom] = useState(() => {
    const vw = window.innerWidth;
    if (vw < 500) return 50;
    if (vw < 900) return 75;
    return 100;
  });

  const doc = documents.find((d) => d.id === Number(id));

  const zoomIn = () => setZoom((z) => Math.min(200, z + 25));
  const zoomOut = () => setZoom((z) => Math.max(25, z - 25));

  return (
    <div className="min-h-screen bg-[#e8eaed] flex flex-col">
      {/* Toolbar */}
      <div className="fixed top-0 left-0 right-0 h-14 bg-white border-b border-gray-200 z-50 flex items-center px-4 gap-3 shadow-sm">
        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 px-2.5 py-1.5 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="font-medium">Back</span>
        </button>

        <div className="w-px h-5 bg-gray-200" />

        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-800 truncate leading-tight">
            {doc?.title ?? `Document ${id}`}
          </p>
          <p className="text-[11px] text-gray-400 leading-tight">
            {doc?.documentType ?? 'Document'} · {doc?.fileInfo.size ?? '—'} · {doc?.term ?? '—'}
          </p>
        </div>

        {/* Zoom controls */}
        <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
          <button
            onClick={zoomOut}
            disabled={zoom <= 25}
            className="p-1.5 hover:bg-white rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            title="Zoom out"
          >
            <Minus className="w-3.5 h-3.5 text-gray-600" />
          </button>
          <span className="text-xs font-medium text-gray-700 min-w-[40px] text-center tabular-nums">
            {zoom}%
          </span>
          <button
            onClick={zoomIn}
            disabled={zoom >= 200}
            className="p-1.5 hover:bg-white rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            title="Zoom in"
          >
            <Plus className="w-3.5 h-3.5 text-gray-600" />
          </button>
        </div>

        <button
          onClick={() => toast.success('Download started', { description: doc?.title })}
          className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
          title="Download"
        >
          <Download className="w-4 h-4" />
          <span className="hidden sm:inline">Download</span>
        </button>
      </div>

      {/* Document scroll area — min-w-max prevents left-clipping when paper wider than viewport */}
      <div className="flex-1 overflow-auto pt-14 bg-[#e8eaed]">
        <div className="py-8 px-4 sm:px-10" style={{ minWidth: 'min-content' }}>
          <div style={{ zoom: `${zoom}%`, width: 'fit-content', margin: '0 auto' }}>
            <DocumentPage doc={doc} id={id} />
          </div>
        </div>
      </div>
    </div>
  );
}

function DocumentPage({
  doc,
  id,
}: {
  doc: ReturnType<typeof documents.find>;
  id: string | undefined;
}) {
  const statusColor =
    doc?.status === 'Approved'
      ? 'text-green-600'
      : doc?.status === 'Under Review'
      ? 'text-amber-600'
      : 'text-gray-400';

  return (
    <div className="w-[816px] bg-white shadow-xl rounded-sm mb-10" style={{ minHeight: '1056px' }}>
      {/* Page padding */}
      <div className="px-[72px] py-[64px]">
        {/* Document header */}
        <div className="pb-8 mb-8 border-b border-gray-200">
          {doc?.category && (
            <span className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider">
              {doc.category}
            </span>
          )}
          <h1 className="mt-1.5 text-[26px] font-bold text-gray-900 leading-tight mb-4">
            {doc?.title ?? `Document ${id}`}
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-400">
            <span>{doc?.uploader?.name ?? 'Faculty'}</span>
            <span>·</span>
            <span>Submitted {doc?.submissionDate ?? '2026'}</span>
            <span>·</span>
            <span>{doc?.term ?? 'Spring 2026'}</span>
            <span>·</span>
            <span className={`font-medium ${statusColor}`}>{doc?.status ?? 'Pending'}</span>
          </div>
        </div>

        {/* Abstract */}
        <Section label="Abstract">
          <p className="text-[15px] text-gray-700 leading-relaxed">
            {doc?.description ?? 'No description available.'} This document was prepared as part of
            the academic curriculum for the {doc?.term ?? 'current'} semester and is intended for
            faculty reference and repository archiving.
          </p>
        </Section>

        {/* Body */}
        <Section label="1. Introduction">
          <p className="text-[15px] text-gray-700 leading-relaxed">
            This document serves as an official academic resource within the Faculty Repository
            System. It has been submitted by a faculty member and reviewed through the standard
            departmental approval process. All content herein reflects the academic standards and
            guidelines set forth by the institution for the {doc?.academicYear ?? '2025–2026'}{' '}
            academic year.
          </p>
        </Section>

        <Section label="2. Scope and Objectives">
          <p className="text-[15px] text-gray-700 leading-relaxed">
            The primary objectives of this document are to provide clear, accurate, and accessible
            information to the intended audience within the academic community. Faculty members are
            encouraged to reference this document in their respective courses and research
            activities, ensuring alignment with the departmental curriculum framework for{' '}
            {doc?.term ?? 'Spring 2026'}.
          </p>
        </Section>

        <Section label="3. Methodology">
          <p className="text-[15px] text-gray-700 leading-relaxed">
            Content was developed in accordance with established academic guidelines and reviewed by
            relevant subject-matter experts within the {doc?.documentType ?? 'document'} domain.
            Feedback from peer reviewers and department chairs has been incorporated into this final
            version, which represents the consensus view of the contributing faculty.
          </p>
        </Section>

        {/* Metadata table */}
        <Section label="Document Metadata">
          <table className="w-full text-sm border-collapse">
            <tbody>
              {[
                ['Document Type', doc?.documentType ?? '—'],
                ['Category', doc?.category ?? '—'],
                ['Academic Year', doc?.academicYear ?? '—'],
                ['Term', doc?.term ?? '—'],
                ['Uploaded by', doc?.uploader?.name ?? '—'],
                ['Submission Date', doc?.submissionDate ?? '—'],
                ['File Format', doc?.fileInfo?.type ?? '—'],
                ['File Size', doc?.fileInfo?.size ?? '—'],
                ['Status', doc?.status ?? '—'],
              ].map(([key, value]) => (
                <tr key={key} className="border-b border-gray-100">
                  <td className="py-2.5 pr-8 text-gray-400 text-xs font-medium w-44 uppercase tracking-wide">
                    {key}
                  </td>
                  <td className="py-2.5 text-gray-800 text-[15px]">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section label="4. Conclusions">
          <p className="text-[15px] text-gray-700 leading-relaxed">
            This document contributes to the ongoing effort to maintain a comprehensive and
            accessible repository of academic materials. It is recommended that faculty review this
            document periodically and submit updates as required by academic policy. Any
            discrepancies should be reported to the department chair for resolution.
          </p>
        </Section>

        {/* References */}
        <div className="mt-10 pt-6 border-t border-gray-200">
          <h2 className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-4">
            References
          </h2>
          <ol className="list-decimal list-inside space-y-2 text-[13px] text-gray-500">
            <li>Institutional Academic Policy Manual, Edition 12 (2025). University Press.</li>
            <li>
              Faculty Handbook: Teaching and Research Guidelines (2024). Office of Academic Affairs.
            </li>
            <li>
              Curriculum Development Framework, {doc?.term ?? 'Spring 2026'}. Department of
              Academic Programs.
            </li>
          </ol>
        </div>

        {/* Page footer */}
        <div className="mt-16 pt-4 border-t border-gray-100 flex justify-between items-center text-[11px] text-gray-300">
          <span>Faculty Repository System</span>
          <span>Page 1 of 1</span>
        </div>
      </div>
    </div>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h2 className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-3">
        {label}
      </h2>
      {children}
    </div>
  );
}
