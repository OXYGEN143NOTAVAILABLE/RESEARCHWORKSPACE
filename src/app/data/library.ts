export type LibraryItemType = 'paper' | 'link' | 'file';

export interface LibraryItem {
  id: string;
  type: LibraryItemType;
  title: string;
  url?: string;
  domain?: string;
  fileName?: string;
  fileType?: string;
  why?: string;
  tags: string[];
  bookmarked: boolean;
  linkedProjectIds: number[];
  savedAt: string;
}

export const libraryItems: LibraryItem[] = [
  {
    id: 'lib-1',
    type: 'paper',
    title: 'You Only Look Once: Unified, Real-Time Object Detection',
    url: 'https://arxiv.org/abs/1506.02640',
    domain: 'arxiv.org',
    why: 'Original YOLO paper — foundational for Chapter 2 comparison table',
    tags: ['object detection', 'yolo', 'deep learning'],
    bookmarked: true,
    linkedProjectIds: [1],
    savedAt: 'Mar 1, 2026',
  },
  {
    id: 'lib-2',
    type: 'paper',
    title: 'Deep Residual Learning for Image Recognition (ResNet)',
    url: 'https://arxiv.org/abs/1512.03385',
    domain: 'arxiv.org',
    why: 'ResNet is cited in almost every CV paper, need it for background section',
    tags: ['deep learning', 'cnn', 'image recognition'],
    bookmarked: false,
    linkedProjectIds: [1],
    savedAt: 'Feb 28, 2026',
  },
  {
    id: 'lib-3',
    type: 'link',
    title: 'APA 7th Edition Quick Reference — Scribbr',
    url: 'https://www.scribbr.com/apa-style/apa-seventh-edition-changes/',
    domain: 'scribbr.com',
    why: 'Prof. Domingo requires APA 7 strictly; keep this open when writing references',
    tags: ['apa', 'citation', 'reference'],
    bookmarked: true,
    linkedProjectIds: [],
    savedAt: 'Feb 25, 2026',
  },
  {
    id: 'lib-4',
    type: 'paper',
    title: 'Microsoft COCO: Common Objects in Context',
    url: 'https://arxiv.org/abs/1405.0312',
    domain: 'arxiv.org',
    tags: ['dataset', 'object detection', 'benchmark'],
    bookmarked: false,
    linkedProjectIds: [1],
    savedAt: 'Feb 22, 2026',
  },
  {
    id: 'lib-5',
    type: 'file',
    fileName: 'thesis_manual_dlsu_2025.pdf',
    fileType: 'PDF',
    title: 'DLSU Thesis Writing Manual 2025 Edition',
    why: 'Official formatting guidelines — check margins, font size, section ordering',
    tags: ['formatting', 'thesis', 'guidelines'],
    bookmarked: true,
    linkedProjectIds: [],
    savedAt: 'Feb 20, 2026',
  },
  {
    id: 'lib-6',
    type: 'link',
    title: 'Cohen\'s Kappa Calculator — Statistics How To',
    url: 'https://www.statisticshowto.com/cohens-kappa-statistic/',
    domain: 'statisticshowto.com',
    why: 'Need to verify our IAA formula matches this before submitting methodology chapter',
    tags: ['statistics', 'iaa', 'methodology'],
    bookmarked: false,
    linkedProjectIds: [1],
    savedAt: 'Feb 18, 2026',
  },
  {
    id: 'lib-7',
    type: 'paper',
    title: 'Microplastics in Freshwater Systems: A Review',
    url: 'https://www.sciencedirect.com/science/article/pii/example',
    domain: 'sciencedirect.com',
    tags: ['microplastics', 'freshwater', 'environmental'],
    bookmarked: false,
    linkedProjectIds: [2],
    savedAt: 'Feb 15, 2026',
  },
  {
    id: 'lib-8',
    type: 'link',
    title: 'Overleaf — LaTeX templates for thesis',
    url: 'https://www.overleaf.com/latex/templates',
    domain: 'overleaf.com',
    tags: ['latex', 'writing', 'templates'],
    bookmarked: false,
    linkedProjectIds: [],
    savedAt: 'Feb 12, 2026',
  },
  {
    id: 'lib-9',
    type: 'file',
    fileName: 'research_methods_notes_week7.docx',
    fileType: 'DOCX',
    title: 'Research Methods — Week 7 Lecture Notes',
    why: 'Covered mixed methods and triangulation — relevant for methodology justification',
    tags: ['methodology', 'mixed methods', 'lecture'],
    bookmarked: false,
    linkedProjectIds: [],
    savedAt: 'Feb 10, 2026',
  },
  {
    id: 'lib-10',
    type: 'paper',
    title: 'Attention Is All You Need (Transformer Architecture)',
    url: 'https://arxiv.org/abs/1706.03762',
    domain: 'arxiv.org',
    tags: ['deep learning', 'transformers', 'nlp'],
    bookmarked: false,
    linkedProjectIds: [],
    savedAt: 'Feb 5, 2026',
  },
  {
    id: 'lib-11',
    type: 'link',
    title: 'Procrastination and Self-Regulation: A Meta-Analysis',
    url: 'https://journals.sagepub.com/example',
    domain: 'journals.sagepub.com',
    why: 'Core meta-analysis for Chapter 2 of the social media study',
    tags: ['psychology', 'procrastination', 'meta-analysis'],
    bookmarked: true,
    linkedProjectIds: [3],
    savedAt: 'Jan 28, 2026',
  },
  {
    id: 'lib-12',
    type: 'file',
    fileName: 'adviser_feedback_proposal.pdf',
    fileType: 'PDF',
    title: 'Adviser Comments — Research Proposal v2',
    why: 'Dr. Cruz flagged the scope section and sampling strategy — revise before Chapter 3',
    tags: ['feedback', 'proposal', 'adviser'],
    bookmarked: true,
    linkedProjectIds: [1],
    savedAt: 'Jan 20, 2026',
  },
];
