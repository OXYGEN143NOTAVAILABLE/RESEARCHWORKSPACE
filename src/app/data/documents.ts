export interface Document {
  id: number;
  title: string;
  description: string;
  category: string;
  type: 'pdf' | 'image';
  thumbnail?: string;
  uploader: { name: string; avatar: string };
  status: 'Approved' | 'Under Review' | 'Pending';
  submissionDate: string;
  documentType: string;
  academicYear: string;
  term: string;
  fileInfo: { type: string; size: string };
  activityLog: Array<{ date: string; action: string }>;
}

export const documents: Document[] = [
  {
    id: 1,
    title: 'Introduction to Computer Science — Spring 2026 Syllabus',
    description: 'Official course syllabus for CS101 covering course objectives, grading policy, weekly schedule, and required readings for the Spring 2026 semester.',
    category: 'Course Materials',
    type: 'pdf',
    uploader: { name: 'Dr. Sarah Johnson', avatar: '' },
    status: 'Approved',
    submissionDate: 'January 15, 2026',
    documentType: 'Course Syllabus',
    academicYear: '2025–2026',
    term: 'Spring 2026',
    fileInfo: { type: 'PDF', size: '2.4 MB' },
    activityLog: [
      { date: 'January 15, 2026', action: 'Document uploaded' },
      { date: 'January 16, 2026', action: 'Reviewed and approved by department chair' },
      { date: 'January 18, 2026', action: 'Published to repository' },
    ],
  },
  {
    id: 2,
    title: 'Data Structures — Week 3 Lecture Notes',
    description: 'Comprehensive lecture notes covering binary trees, AVL trees, and balanced search trees with annotated diagrams and pseudocode examples.',
    category: 'Course Materials',
    type: 'image',
    thumbnail: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400',
    uploader: { name: 'Prof. Michael Chen', avatar: '' },
    status: 'Under Review',
    submissionDate: 'January 18, 2026',
    documentType: 'Lecture Notes',
    academicYear: '2025–2026',
    term: 'Spring 2026',
    fileInfo: { type: 'JPG', size: '1.8 MB' },
    activityLog: [
      { date: 'January 18, 2026', action: 'Document uploaded' },
      { date: 'January 19, 2026', action: 'Submitted for peer review' },
    ],
  },
  {
    id: 3,
    title: 'Cognitive Load Theory in Instructional Design',
    description: 'Research paper examining applications of cognitive load theory in designing effective instructional materials for undergraduate engineering courses.',
    category: 'Research Papers',
    type: 'pdf',
    uploader: { name: 'Dr. Emily Watson', avatar: '' },
    status: 'Approved',
    submissionDate: 'January 12, 2026',
    documentType: 'Research Paper',
    academicYear: '2025–2026',
    term: 'Spring 2026',
    fileInfo: { type: 'PDF', size: '3.1 MB' },
    activityLog: [
      { date: 'January 12, 2026', action: 'Document uploaded' },
      { date: 'January 13, 2026', action: 'Submitted to research review board' },
      { date: 'January 15, 2026', action: 'Approved and published' },
    ],
  },
  {
    id: 4,
    title: 'Departmental Meeting — Q1 2026 Presentation',
    description: 'Slide deck from the Q1 faculty departmental meeting covering strategic initiatives, curriculum updates, and budget allocation for the academic year.',
    category: 'Administrative',
    type: 'image',
    thumbnail: 'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=400',
    uploader: { name: 'Prof. David Martinez', avatar: '' },
    status: 'Approved',
    submissionDate: 'January 10, 2026',
    documentType: 'Presentation Slides',
    academicYear: '2025–2026',
    term: 'Spring 2026',
    fileInfo: { type: 'PNG', size: '3.2 MB' },
    activityLog: [
      { date: 'January 10, 2026', action: 'Document uploaded' },
      { date: 'January 11, 2026', action: 'Reviewed and approved by dean' },
    ],
  },
  {
    id: 5,
    title: 'Advanced Statistics — Problem Set 2',
    description: 'Assignment sheet for STAT301 covering hypothesis testing, confidence intervals, and regression analysis. Due date: February 12, 2026.',
    category: 'Student Resources',
    type: 'pdf',
    uploader: { name: 'Dr. Lisa Anderson', avatar: '' },
    status: 'Pending',
    submissionDate: 'January 20, 2026',
    documentType: 'Assignment Sheet',
    academicYear: '2025–2026',
    term: 'Spring 2026',
    fileInfo: { type: 'PDF', size: '0.5 MB' },
    activityLog: [
      { date: 'January 20, 2026', action: 'Document uploaded' },
    ],
  },
  {
    id: 6,
    title: 'Biology Lab Safety Protocols — Visual Guide',
    description: 'Infographic outlining safety protocols, emergency procedures, and equipment usage guidelines for students working in laboratory environments.',
    category: 'Student Resources',
    type: 'image',
    thumbnail: 'https://images.unsplash.com/photo-1578496780896-7082b3d675a0?w=400',
    uploader: { name: 'Prof. Robert Taylor', avatar: '' },
    status: 'Approved',
    submissionDate: 'January 8, 2026',
    documentType: 'Infographic',
    academicYear: '2025–2026',
    term: 'Spring 2026',
    fileInfo: { type: 'JPG', size: '2.1 MB' },
    activityLog: [
      { date: 'January 8, 2026', action: 'Document uploaded' },
      { date: 'January 9, 2026', action: 'Reviewed and approved by lab coordinator' },
    ],
  },
  {
    id: 7,
    title: 'Machine Learning in Healthcare — Systematic Review',
    description: 'Systematic review of 47 studies on machine learning algorithms applied to clinical diagnosis, patient outcome prediction, and medical imaging analysis.',
    category: 'Research Papers',
    type: 'pdf',
    uploader: { name: 'Dr. Sarah Johnson', avatar: '' },
    status: 'Under Review',
    submissionDate: 'January 22, 2026',
    documentType: 'Research Paper',
    academicYear: '2025–2026',
    term: 'Spring 2026',
    fileInfo: { type: 'PDF', size: '5.7 MB' },
    activityLog: [
      { date: 'January 22, 2026', action: 'Document uploaded' },
      { date: 'January 23, 2026', action: 'Assigned to review panel' },
    ],
  },
  {
    id: 8,
    title: 'Faculty Development Workshop — Blended Learning Strategies',
    description: 'Workshop materials and handouts from the Spring 2026 faculty development session on integrating blended learning approaches in on-campus courses.',
    category: 'Administrative',
    type: 'pdf',
    uploader: { name: 'Prof. Michael Chen', avatar: '' },
    status: 'Approved',
    submissionDate: 'January 5, 2026',
    documentType: 'Administrative',
    academicYear: '2025–2026',
    term: 'Spring 2026',
    fileInfo: { type: 'PDF', size: '1.9 MB' },
    activityLog: [
      { date: 'January 5, 2026', action: 'Document uploaded' },
      { date: 'January 6, 2026', action: 'Approved for distribution' },
    ],
  },
];
