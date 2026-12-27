export type InboxItemType = 'note' | 'link' | 'file';

export interface InboxItem {
  id: string;
  type: InboxItemType;
  title?: string;
  content?: string;
  url?: string;
  domain?: string;
  fileType?: string;
  fileName?: string;
  tags: string[];
  bookmarked: boolean;
  createdAt: string;
  suggestion?: { text: string; action: string; destination: string };
}

export const inboxByProject: Record<number, InboxItem[]> = {
  /*
  1: [
    {
      id: 'i1',
      type: 'note',
      title: 'Possible fix for IAA discrepancy',
      content: 'Maybe the annotation disagreement in the test set is because annotators used different criteria for partial occlusion. Try re-running IAA after adding explicit occlusion guidelines to the labeling manual.',
      tags: ['methodology', 'annotation'],
      bookmarked: false,
      createdAt: 'Feb 28, 2026',
      suggestion: { text: 'Looks related to Chapter 3 — Methodology', action: 'Add to Paper', destination: 'ch3' },
    },
    {
      id: 'i2',
      type: 'link',
      title: 'YOLOv8 Custom Training — Full Walkthrough',
      url: 'https://www.youtube.com/watch?v=example',
      domain: 'youtube.com',
      tags: [],
      bookmarked: true,
      createdAt: 'Feb 26, 2026',
    },
    {
      id: 'i3',
      type: 'file',
      fileName: 'parking_occupancy_benchmarks_2024.pdf',
      fileType: 'PDF',
      title: 'Parking Occupancy Benchmarks (2024)',
      content: 'Benchmark paper comparing 6 detection models on the ACMPS dataset. Might be useful for Chapter 2 comparison table.',
      tags: ['related literature'],
      bookmarked: false,
      createdAt: 'Feb 20, 2026',
      suggestion: { text: 'You have 3 items tagged Related Literature in Resources', action: 'Move to Resources', destination: 'resources' },
    },
    {
      id: 'i4',
      type: 'note',
      content: 'Ask Prof. Domingo if we need ethical clearance for the camera footage collected at Lot B. Check university research office guidelines.',
      tags: [],
      bookmarked: false,
      createdAt: 'Feb 18, 2026',
    },
    {
      id: 'i5',
      type: 'link',
      title: 'Confusion Matrix Visualization Tool',
      url: 'https://scikit-learn.org/stable/modules/generated/sklearn.metrics.confusion_matrix.html',
      domain: 'scikit-learn.org',
      tags: ['methodology'],
      bookmarked: false,
      createdAt: 'Feb 15, 2026',
    },
    {
      id: 'i6',
      type: 'note',
      title: 'Camera placement idea',
      content: 'What if we mount the Pi cameras at a 30° angle instead of 45°? Might reduce glare during peak hours. Need to test.',
      tags: ['idea'],
      bookmarked: false,
      createdAt: 'Feb 10, 2026',
    },
  ],
  2: [
    {
      id: 'i1',
      type: 'note',
      content: 'Check if 0.5 mg/L concentration shows statistically different results from the control group — ANOVA hasn\'t been run yet.',
      tags: [],
      bookmarked: false,
      createdAt: 'Feb 27, 2026',
    },
    {
      id: 'i2',
      type: 'link',
      title: 'WHO Microplastics in Drinking Water Report',
      url: 'https://www.who.int/publications/i/item/9789241516198',
      domain: 'who.int',
      tags: ['related literature'],
      bookmarked: true,
      createdAt: 'Feb 10, 2026',
    },
  ],
  3: [
    {
      id: 'i1',
      type: 'note',
      title: 'Framing for discussion section',
      content: 'Lead with the surprising finding that high-frequency users don\'t always score higher on procrastination — discuss the "checking habit" vs "escape behavior" distinction.',
      tags: ['idea', 'chapter 4'],
      bookmarked: false,
      createdAt: 'Feb 25, 2026',
    },
    {
      id: 'i2',
      type: 'file',
      fileName: 'self_regulation_theory_notes.docx',
      fileType: 'DOCX',
      title: 'Self-regulation theory reading notes',
      tags: ['theories'],
      bookmarked: false,
      createdAt: 'Jan 30, 2026',
    },
  ],
  4: [], 5: [], 6: [],
  */
};
