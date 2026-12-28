export interface CommentReply {
  id: string;
  author: string;
  initials: string;
  color: string;
  text: string;
  timestamp: string;
  createdAt?: string;
  authorAccountId?: string;
}

export interface CommentThread {
  id: string;
  quote?: string;
  anchor?: { version: number; kind: 'draft' | 'pdf' | 'docx'; start: number; page?: number };
  paragraphId?: string;
  author: string;
  initials: string;
  color: string;
  text: string;
  timestamp: string;
  createdAt?: string;
  authorAccountId?: string;
  resolved: boolean;
  replies: CommentReply[];
}

// projectId → sectionId → threads
const threadMap: Record<number, Record<string, CommentThread[]>> = {
  1: {
    ch3: [
      {
        id: 'c3-t1',
        quote: 'Fine-tuning was performed on 1,240 annotated images',
        paragraphId: 'c3-3',
        author: 'Prof. R. Domingo',
        initials: 'RD',
        color: 'bg-purple-100 text-purple-700',
        text: 'Can you elaborate on the annotation methodology? Were bounding boxes drawn by all team members? Any inter-annotator agreement check? This is critical for reproducibility.',
        timestamp: 'Feb 8, 2026 · 2:14 PM',
        resolved: false,
        replies: [
          {
            id: 'c3-t1-r1',
            author: 'Maria Santos',
            initials: 'MS',
            color: 'bg-indigo-100 text-indigo-700',
            text: 'We used Roboflow with three annotators. I\'ll add the IAA score in the next revision — Cohen\'s κ = 0.87, which is considered "strong" agreement.',
            timestamp: 'Feb 9, 2026 · 10:32 AM',
          },
          {
            id: 'c3-t1-r2',
            author: 'Prof. R. Domingo',
            initials: 'RD',
            color: 'bg-purple-100 text-purple-700',
            text: 'Good. Also include the Roboflow project link in the appendix for data access.',
            timestamp: 'Feb 9, 2026 · 11:05 AM',
          },
        ],
      },
      {
        id: 'c3-t2',
        quote: 'Three Pi nodes cover the three target parking lots',
        paragraphId: 'c3-2',
        author: 'Carlos Reyes',
        initials: 'CR',
        color: 'bg-green-100 text-green-700',
        text: 'We should add a network topology diagram here showing how the nodes connect to the central API server. I can draft one in draw.io this week.',
        timestamp: 'Feb 10, 2026 · 9:48 AM',
        resolved: false,
        replies: [
          {
            id: 'c3-t2-r1',
            author: 'Jana Lim',
            initials: 'JL',
            color: 'bg-blue-100 text-blue-700',
            text: 'Agreed — include the camera specs and IP range in the caption too. Also label Lots A, B, C clearly.',
            timestamp: 'Feb 10, 2026 · 11:20 AM',
          },
        ],
      },
      {
        id: 'c3-t3',
        quote: 'manually annotated ground-truth snapshots taken by research assistants',
        paragraphId: 'c3-5',
        author: 'Maria Santos',
        initials: 'MS',
        color: 'bg-indigo-100 text-indigo-700',
        text: 'Reminder for Chapter 5: discuss the labor cost of manual ground-truth collection as a limitation of the evaluation protocol. Approximately 4 person-hours per week.',
        timestamp: 'Feb 20, 2026 · 3:05 PM',
        resolved: false,
        replies: [],
      },
      {
        id: 'c3-t4',
        quote: undefined,
        paragraphId: undefined,
        author: 'David Park',
        initials: 'DP',
        color: 'bg-orange-100 text-orange-700',
        text: 'Section 3.2 is missing the Pi OS version and Python version. Reproducibility concern — these matter for ONNX Runtime compatibility.',
        timestamp: 'Feb 25, 2026 · 8:33 AM',
        resolved: true,
        replies: [
          {
            id: 'c3-t4-r1',
            author: 'Maria Santos',
            initials: 'MS',
            color: 'bg-indigo-100 text-indigo-700',
            text: 'Added to v4: Raspberry Pi OS 64-bit (Bookworm), Python 3.11.6, ONNX Runtime 1.16.3. Resolved.',
            timestamp: 'Feb 28, 2026 · 10:14 AM',
          },
        ],
      },
    ],

    ch2: [
      {
        id: 'c2-t1',
        quote: 'de Almeida et al. (2021) compared eight deep learning approaches',
        paragraphId: 'c2-2',
        author: 'Prof. R. Domingo',
        initials: 'RD',
        color: 'bg-purple-100 text-purple-700',
        text: 'Good citation. Make sure to also include the PKLot dataset paper by the same group — it\'s foundational for parking CV literature.',
        timestamp: 'Jan 12, 2026 · 4:00 PM',
        resolved: true,
        replies: [
          {
            id: 'c2-t1-r1',
            author: 'Carlos Reyes',
            initials: 'CR',
            color: 'bg-green-100 text-green-700',
            text: 'Added to References (r-2). Also added the CNRPark citation from Amato et al. Resolved.',
            timestamp: 'Jan 15, 2026 · 9:20 AM',
          },
        ],
      },
      {
        id: 'c2-t2',
        quote: 'No peer-reviewed study was identified addressing low-cost camera-only detection',
        paragraphId: 'c2-6',
        author: 'Jana Lim',
        initials: 'JL',
        color: 'bg-blue-100 text-blue-700',
        text: 'Strong gap statement — this is a good anchor for justifying the study. Consider softening "No peer-reviewed study" to "No published study" to avoid overstating our literature search coverage.',
        timestamp: 'Jan 18, 2026 · 2:15 PM',
        resolved: false,
        replies: [],
      },
    ],

    ch4: [
      {
        id: 'c4-t1',
        quote: '91.4% across 847 sampled ground-truth snapshots',
        paragraphId: 'c4-1',
        author: 'Prof. R. Domingo',
        initials: 'RD',
        color: 'bg-purple-100 text-purple-700',
        text: 'Report this with a confidence interval. For 847 samples at 91.4%, the 95% CI is approximately ±1.9%. This strengthens the statistical claim significantly.',
        timestamp: 'Feb 27, 2026 · 5:00 PM',
        resolved: false,
        replies: [
          {
            id: 'c4-t1-r1',
            author: 'Maria Santos',
            initials: 'MS',
            color: 'bg-indigo-100 text-indigo-700',
            text: 'Good point. I\'ll compute CIs for all accuracy metrics in the Week 2–4 update.',
            timestamp: 'Feb 28, 2026 · 9:00 AM',
          },
        ],
      },
    ],

    proposal: [
      {
        id: 'prop-t1',
        quote: 'reducing per-slot cost to an estimated ₱180',
        paragraphId: 'p-3',
        author: 'Prof. R. Domingo',
        initials: 'RD',
        color: 'bg-purple-100 text-purple-700',
        text: 'This is a strong selling point but needs sourcing. Where does the ₱180 estimate come from? Break down the component costs explicitly.',
        timestamp: 'Oct 10, 2025 · 3:30 PM',
        resolved: true,
        replies: [
          {
            id: 'prop-t1-r1',
            author: 'Carlos Reyes',
            initials: 'CR',
            color: 'bg-green-100 text-green-700',
            text: 'Added breakdown in v2: Pi node (₱4,800) amortized across ~32 slots = ₱150/slot + ₱30 LAN materials. Resolved.',
            timestamp: 'Oct 20, 2025 · 11:00 AM',
          },
        ],
      },
    ],
  },

  3: {
    ch3: [
      {
        id: 'p3-c1',
        quote: 'survey instrument',
        paragraphId: 'g-1',
        author: 'Prof. A. Reyes',
        initials: 'AR',
        color: 'bg-purple-100 text-purple-700',
        text: 'Include the complete instrument in Appendix A. Ethics approval number should also appear here.',
        timestamp: 'Jan 20, 2026 · 2:00 PM',
        resolved: false,
        replies: [
          {
            id: 'p3-r1',
            author: 'Sofia Ramos',
            initials: 'SR',
            color: 'bg-pink-100 text-pink-700',
            text: 'Appendix A has the GPS scale. Ethics approval: CHED-IRB-2025-0841. Adding to v3.',
            timestamp: 'Jan 22, 2026 · 10:00 AM',
          },
        ],
      },
    ],
  },
};

export function getComments(projectId: number, sectionId: string): CommentThread[] {
  return (threadMap[projectId] ?? {})[sectionId] ?? [];
}
