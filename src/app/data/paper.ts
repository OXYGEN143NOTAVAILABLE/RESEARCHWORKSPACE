export type VersionType = 'file' | 'link' | 'draft';

export type PaperSectionType =
  | 'front-matter'
  | 'proposal'
  | 'chapter'
  | 'imrad'
  | 'references'
  | 'appendix'
  | 'custom';

export interface PaperSourceMapping {
  sourceFileId?: string;
  sourceFileName?: string;
  sourceFingerprint?: string;
  startPage?: number;
  endPage?: number;
  extractedAt?: string;
  sectionTitle?: string;
  rawHeading?: string;
  nextSectionTitle?: string;
  nextRawHeading?: string;
}

export interface ManuscriptCompositionMember {
  sectionId: string;
  title: string;
  versionNumber: number;
}

export interface ManuscriptCompositionMeta {
  compositionVersion: number;
  assembledAt: string;
  includedSections: ManuscriptCompositionMember[];
  note?: string;
  releaseName?: string;
}

export const UNIFIED_MANUSCRIPT_SECTION_ID = 'unified-manuscript';

export interface PaperVersion {
  versionNumber: number;
  type: VersionType;
  fileType?: string;
  url: string;
  fileId?: string;
  uploadedBy: string;
  uploadedAt: string;
  changeNote?: string;
  importedBaseline?: boolean;
  title?: string;
  draftText?: string;
  draftSnapshot?: boolean;
  sourceFingerprint?: string;
  sourceMapping?: PaperSourceMapping;
  compositionMeta?: ManuscriptCompositionMeta;
}

export function paperVersionLabel(version: PaperVersion) {
  if (version.compositionMeta) {
    const num = version.compositionMeta.compositionVersion;
    return version.compositionMeta.releaseName
      ? `${version.compositionMeta.releaseName} (v${num})`
      : `Composition v${num}`;
  }
  if (version.type === 'draft') return version.draftSnapshot ? `Draft snapshot ${version.versionNumber}` : `Workspace draft ${version.versionNumber}`;
  return version.importedBaseline ? 'Imported baseline' : `Version ${version.versionNumber}`;
}

export interface PaperSection {
  id: string;
  title: string;
  versions: PaperVersion[]; // index 0 = current (newest)
  sectionType?: PaperSectionType;
  includeInManuscript?: boolean;
  sourceMapping?: PaperSourceMapping;
}

export function isCanonicalChapterSection(section: PaperSection): boolean {
  return section.id !== UNIFIED_MANUSCRIPT_SECTION_ID && section.id !== 'imported-research';
}

export function listUpdatedPaperSections(sections: PaperSection[]) {
  return sections.flatMap(section => {
    if (section.id === UNIFIED_MANUSCRIPT_SECTION_ID) return [];
    const version = section.versions[0];
    return version ? [{ section, version }] : [];
  }).sort((a, b) =>
    (Date.parse(b.version.uploadedAt) || 0) - (Date.parse(a.version.uploadedAt) || 0),
  );
}

export const SECTION_TITLES = [
  'Research Proposal',
  'Chapter 1 — Introduction',
  'Chapter 2 — Review of Literature',
  'Chapter 3 — Methodology',
  'Chapter 4 — Results & Discussion',
  'Chapter 5 — Conclusions',
  'References',
  'Appendices',
  'Final Manuscript',
];

const empty = (id: string, title: string): PaperSection => ({ id, title, versions: [] });

export const paperByProject: Record<number, PaperSection[]> = {
  /*
  1: [
    {
      id: 'proposal', title: 'Research Proposal',
      versions: [
        { versionNumber: 2, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Maria Santos', uploadedAt: 'Oct 20, 2025', changeNote: 'Revised scope and objectives.' },
        { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Maria Santos', uploadedAt: 'Oct 5, 2025' },
      ],
    },
    {
      id: 'ch1', title: 'Chapter 1 — Introduction',
      versions: [
        { versionNumber: 2, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Carlos Reyes', uploadedAt: 'Nov 15, 2025', changeNote: 'Added background on IoT parking systems.' },
        { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Maria Santos', uploadedAt: 'Nov 1, 2025' },
      ],
    },
    {
      id: 'ch2', title: 'Chapter 2 — Review of Literature',
      versions: [
        { versionNumber: 3, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Carlos Reyes', uploadedAt: 'Jan 10, 2026', changeNote: 'Added 12 new sources. Reorganized by topic.' },
        { versionNumber: 2, type: 'link', url: 'https://docs.google.com/document/d/ch2v2', uploadedBy: 'Jana Lim', uploadedAt: 'Dec 18, 2025', changeNote: 'Peer review draft.' },
        { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Carlos Reyes', uploadedAt: 'Dec 1, 2025' },
      ],
    },
    {
      id: 'ch3', title: 'Chapter 3 — Methodology',
      versions: [
        { versionNumber: 4, type: 'link', url: 'https://docs.google.com/document/d/ch3v4', uploadedBy: 'Maria Santos', uploadedAt: 'Feb 28, 2026', changeNote: 'Updated model architecture and training pipeline.' },
        { versionNumber: 3, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Maria Santos', uploadedAt: 'Feb 10, 2026', changeNote: 'Added system diagram.' },
        { versionNumber: 2, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'David Park', uploadedAt: 'Jan 25, 2026' },
        { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Maria Santos', uploadedAt: 'Jan 5, 2026' },
      ],
    },
    {
      id: 'ch4', title: 'Chapter 4 — Results & Discussion',
      versions: [
        { versionNumber: 1, type: 'link', url: 'https://docs.google.com/document/d/ch4v1', uploadedBy: 'Maria Santos', uploadedAt: 'Mar 1, 2026', changeNote: 'Initial draft — results pending.' },
      ],
    },
    empty('ch5', 'Chapter 5 — Conclusions'),
    {
      id: 'refs', title: 'References',
      versions: [
        { versionNumber: 2, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Jana Lim', uploadedAt: 'Feb 15, 2026', changeNote: 'Updated to APA 7th edition.' },
        { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Jana Lim', uploadedAt: 'Dec 10, 2025' },
      ],
    },
    empty('appendices', 'Appendices'),
    empty('final', 'Final Manuscript'),
  ],

  2: [
    {
      id: 'proposal', title: 'Research Proposal',
      versions: [
        { versionNumber: 1, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Ana Cruz', uploadedAt: 'Oct 20, 2025' },
      ],
    },
    {
      id: 'ch1', title: 'Chapter 1 — Introduction',
      versions: [
        { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Ben Torres', uploadedAt: 'Nov 5, 2025' },
      ],
    },
    {
      id: 'ch2', title: 'Chapter 2 — Review of Literature',
      versions: [
        { versionNumber: 2, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Ana Cruz', uploadedAt: 'Feb 10, 2026', changeNote: 'Added toxicity studies section.' },
        { versionNumber: 1, type: 'link', url: 'https://docs.google.com/document/d/bioch2', uploadedBy: 'Lea Mendoza', uploadedAt: 'Jan 15, 2026' },
      ],
    },
    empty('ch3', 'Chapter 3 — Methodology'),
    empty('ch4', 'Chapter 4 — Results & Discussion'),
    empty('ch5', 'Chapter 5 — Conclusions'),
    empty('refs', 'References'),
    empty('appendices', 'Appendices'),
    empty('final', 'Final Manuscript'),
  ],

  3: [
    {
      id: 'proposal', title: 'Research Proposal',
      versions: [
        { versionNumber: 2, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Sofia Ramos', uploadedAt: 'Sep 10, 2025', changeNote: 'Revised after adviser feedback.' },
        { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Sofia Ramos', uploadedAt: 'Aug 28, 2025' },
      ],
    },
    {
      id: 'ch1', title: 'Chapter 1 — Introduction',
      versions: [
        { versionNumber: 2, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Kai Navarro', uploadedAt: 'Nov 20, 2025', changeNote: 'Expanded problem statement.' },
        { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Sofia Ramos', uploadedAt: 'Oct 15, 2025' },
      ],
    },
    {
      id: 'ch2', title: 'Chapter 2 — Review of Literature',
      versions: [
        { versionNumber: 3, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Trisha Go', uploadedAt: 'Dec 18, 2025', changeNote: 'Final peer-reviewed draft.' },
        { versionNumber: 2, type: 'link', url: 'https://docs.google.com/document/d/psych2v2', uploadedBy: 'Maria Santos', uploadedAt: 'Dec 5, 2025' },
        { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Luis Tan', uploadedAt: 'Nov 10, 2025' },
      ],
    },
    {
      id: 'ch3', title: 'Chapter 3 — Methodology',
      versions: [
        { versionNumber: 3, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Maria Santos', uploadedAt: 'Jan 28, 2026', changeNote: 'Finalized survey instrument.' },
        { versionNumber: 2, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Sofia Ramos', uploadedAt: 'Jan 10, 2026' },
        { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Sofia Ramos', uploadedAt: 'Dec 20, 2025' },
      ],
    },
    {
      id: 'ch4', title: 'Chapter 4 — Results & Discussion',
      versions: [
        { versionNumber: 2, type: 'link', url: 'https://docs.google.com/document/d/psych4v2', uploadedBy: 'Sofia Ramos', uploadedAt: 'Feb 25, 2026', changeNote: 'Added statistical tables.' },
        { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Luis Tan', uploadedAt: 'Feb 10, 2026' },
      ],
    },
    empty('ch5', 'Chapter 5 — Conclusions'),
    {
      id: 'refs', title: 'References',
      versions: [
        { versionNumber: 1, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Trisha Go', uploadedAt: 'Jan 5, 2026' },
      ],
    },
    empty('appendices', 'Appendices'),
    empty('final', 'Final Manuscript'),
  ],

  4: [
    {
      id: 'proposal', title: 'Research Proposal',
      versions: [
        { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Marco Villanueva', uploadedAt: 'Jan 16, 2026' },
      ],
    },
    empty('ch1', 'Chapter 1 — Introduction'),
    empty('ch2', 'Chapter 2 — Review of Literature'),
    empty('ch3', 'Chapter 3 — Methodology'),
    empty('ch4', 'Chapter 4 — Results & Discussion'),
    empty('ch5', 'Chapter 5 — Conclusions'),
    empty('refs', 'References'),
    empty('appendices', 'Appendices'),
    empty('final', 'Final Manuscript'),
  ],

  5: [
    {
      id: 'proposal', title: 'Research Proposal',
      versions: [{ versionNumber: 2, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Nadia Flores', uploadedAt: 'Mar 15, 2025', changeNote: 'Approved by panel.' }, { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Nadia Flores', uploadedAt: 'Mar 1, 2025' }],
    },
    { id: 'ch1', title: 'Chapter 1 — Introduction', versions: [{ versionNumber: 2, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Renz Diaz', uploadedAt: 'Jun 10, 2025', changeNote: 'Final approved version.' }, { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Nadia Flores', uploadedAt: 'May 1, 2025' }] },
    { id: 'ch2', title: 'Chapter 2 — Review of Literature', versions: [{ versionNumber: 2, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Camille Ong', uploadedAt: 'Jul 5, 2025' }, { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Camille Ong', uploadedAt: 'Jun 1, 2025' }] },
    { id: 'ch3', title: 'Chapter 3 — Methodology', versions: [{ versionNumber: 3, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Nadia Flores', uploadedAt: 'Aug 20, 2025', changeNote: 'Final revision after panel review.' }, { versionNumber: 2, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Renz Diaz', uploadedAt: 'Aug 1, 2025' }, { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Nadia Flores', uploadedAt: 'Jul 10, 2025' }] },
    { id: 'ch4', title: 'Chapter 4 — Results & Discussion', versions: [{ versionNumber: 2, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Renz Diaz', uploadedAt: 'Oct 15, 2025' }, { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Nadia Flores', uploadedAt: 'Sep 20, 2025' }] },
    { id: 'ch5', title: 'Chapter 5 — Conclusions', versions: [{ versionNumber: 2, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Renz Diaz', uploadedAt: 'Nov 10, 2025', changeNote: 'Revised recommendations section.' }, { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Nadia Flores', uploadedAt: 'Oct 25, 2025' }] },
    { id: 'refs', title: 'References', versions: [{ versionNumber: 3, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Camille Ong', uploadedAt: 'Nov 20, 2025', changeNote: 'Final APA 7th edition format.' }, { versionNumber: 2, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Camille Ong', uploadedAt: 'Oct 30, 2025' }, { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Camille Ong', uploadedAt: 'Sep 10, 2025' }] },
    { id: 'appendices', title: 'Appendices', versions: [{ versionNumber: 1, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Nadia Flores', uploadedAt: 'Nov 25, 2025' }] },
    { id: 'final', title: 'Final Manuscript', versions: [{ versionNumber: 1, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Nadia Flores', uploadedAt: 'Dec 5, 2025', changeNote: 'Bound and submitted.' }] },
  ],

  6: [
    {
      id: 'proposal', title: 'Research Proposal',
      versions: [{ versionNumber: 2, type: 'file', fileType: 'PDF', url: '#', uploadedBy: 'Rina dela Cruz', uploadedAt: 'Dec 1, 2025', changeNote: 'Revised after feedback.' }, { versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Jolo Castillo', uploadedAt: 'Nov 10, 2025' }],
    },
    {
      id: 'ch1', title: 'Chapter 1 — Introduction',
      versions: [{ versionNumber: 1, type: 'file', fileType: 'DOCX', url: '#', uploadedBy: 'Jolo Castillo', uploadedAt: 'Dec 15, 2025' }],
    },
    {
      id: 'ch2', title: 'Chapter 2 — Review of Literature',
      versions: [{ versionNumber: 1, type: 'link', url: 'https://docs.google.com/document/d/edu-ch2', uploadedBy: 'Rina dela Cruz', uploadedAt: 'Jan 8, 2026', changeNote: 'Work in progress — on hold.' }],
    },
    empty('ch3', 'Chapter 3 — Methodology'),
    empty('ch4', 'Chapter 4 — Results & Discussion'),
    empty('ch5', 'Chapter 5 — Conclusions'),
    empty('refs', 'References'),
    empty('appendices', 'Appendices'),
    empty('final', 'Final Manuscript'),
  ],
  */
};
