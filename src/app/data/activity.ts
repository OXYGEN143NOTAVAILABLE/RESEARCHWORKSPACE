export type ActivityType = 'upload' | 'task' | 'resource' | 'member' | 'status' | 'comment';

export interface ActivityEntry {
  id: number;
  type: ActivityType;
  author: string;
  initials: string;
  action: string;
  detail?: string;
  time: string;
  timestamp: string;
}

export const activityByProject: Record<number, ActivityEntry[]> = {
  /*
  1: [
    { id: 1,  type: 'upload',   author: 'Maria Santos',  initials: 'MS', action: 'uploaded',          detail: 'Chapter 3 — Methodology v4',          time: '2 hours ago',   timestamp: 'Feb 28, 2026 · 10:14 AM' },
    { id: 2,  type: 'task',     author: 'David Park',    initials: 'DP', action: 'completed task',    detail: 'Set up Raspberry Pi nodes in parking lot', time: 'Yesterday',  timestamp: 'Feb 27, 2026 · 4:42 PM' },
    { id: 3,  type: 'resource', author: 'Jana Lim',      initials: 'JL', action: 'added resource',    detail: 'OpenCV Documentation',                time: '2 days ago',    timestamp: 'Feb 26, 2026 · 11:30 AM' },
    { id: 4,  type: 'upload',   author: 'Carlos Reyes',  initials: 'CR', action: 'uploaded',          detail: 'Chapter 2 — Review of Literature v3', time: '3 days ago',    timestamp: 'Feb 25, 2026 · 3:05 PM' },
    { id: 5,  type: 'task',     author: 'Jana Lim',      initials: 'JL', action: 'completed task',    detail: 'Update references to APA 7th edition', time: '2 weeks ago',  timestamp: 'Feb 15, 2026 · 9:00 AM' },
    { id: 6,  type: 'upload',   author: 'Jana Lim',      initials: 'JL', action: 'uploaded',          detail: 'References v2',                       time: '2 weeks ago',   timestamp: 'Feb 15, 2026 · 9:05 AM' },
    { id: 7,  type: 'resource', author: 'Maria Santos',  initials: 'MS', action: 'added resource',    detail: 'CNN Architecture Comparison Sheet',   time: '2 weeks ago',   timestamp: 'Feb 10, 2026 · 2:00 PM' },
    { id: 8,  type: 'upload',   author: 'Maria Santos',  initials: 'MS', action: 'uploaded',          detail: 'Chapter 3 — Methodology v3',          time: '3 weeks ago',   timestamp: 'Feb 10, 2026 · 2:15 PM' },
    { id: 9,  type: 'comment',  author: 'Carlos Reyes',  initials: 'CR', action: 'commented on',      detail: 'Chapter 2 — Review of Literature',    time: '3 weeks ago',   timestamp: 'Feb 8, 2026 · 11:00 AM' },
    { id: 10, type: 'member',   author: 'Maria Santos',  initials: 'MS', action: 'invited',           detail: 'David Park to the project',           time: '1 month ago',   timestamp: 'Jan 20, 2026 · 10:00 AM' },
    { id: 11, type: 'status',   author: 'Carlos Reyes',  initials: 'CR', action: 'changed status to', detail: 'Active',                              time: '5 months ago',  timestamp: 'Oct 1, 2025 · 9:00 AM' },
    { id: 12, type: 'member',   author: 'Carlos Reyes',  initials: 'CR', action: 'created the project', detail: undefined,                           time: '5 months ago',  timestamp: 'Oct 1, 2025 · 8:45 AM' },
  ],
  2: [
    { id: 1, type: 'upload',   author: 'Ana Cruz',      initials: 'AC', action: 'uploaded',          detail: 'Chapter 2 — Review of Literature v2', time: 'Yesterday',    timestamp: 'Feb 27, 2026 · 1:30 PM' },
    { id: 2, type: 'task',     author: 'Ben Torres',    initials: 'BT', action: 'completed task',    detail: 'Prepare microplastic solution sets',  time: '2 days ago',   timestamp: 'Feb 26, 2026 · 11:00 AM' },
    { id: 3, type: 'resource', author: 'Lea Mendoza',   initials: 'LM', action: 'added resource',    detail: 'Polystyrene Bead Supplier Data Sheet', time: '4 days ago',  timestamp: 'Feb 24, 2026 · 3:00 PM' },
    { id: 4, type: 'comment',  author: 'Ana Cruz',      initials: 'AC', action: 'commented on',      detail: 'Chapter 2 v1 draft',                 time: '5 days ago',   timestamp: 'Feb 23, 2026 · 9:45 AM' },
    { id: 5, type: 'upload',   author: 'Lea Mendoza',   initials: 'LM', action: 'uploaded',          detail: 'Chapter 2 — Review of Literature v1', time: '6 weeks ago',  timestamp: 'Jan 15, 2026 · 10:00 AM' },
    { id: 6, type: 'member',   author: 'Ana Cruz',      initials: 'AC', action: 'invited',           detail: 'Lea Mendoza to the project',          time: '4 months ago', timestamp: 'Oct 20, 2025 · 2:00 PM' },
    { id: 7, type: 'member',   author: 'Ana Cruz',      initials: 'AC', action: 'created the project', detail: undefined,                           time: '4 months ago', timestamp: 'Oct 20, 2025 · 1:45 PM' },
  ],
  3: [
    { id: 1,  type: 'upload',   author: 'Sofia Ramos',  initials: 'SR', action: 'uploaded',          detail: 'Chapter 4 — Results & Discussion v2', time: '3 days ago',   timestamp: 'Feb 25, 2026 · 4:00 PM' },
    { id: 2,  type: 'task',     author: 'Luis Tan',     initials: 'LT', action: 'completed task',    detail: 'Statistical analysis — SPSS run',    time: '4 days ago',   timestamp: 'Feb 24, 2026 · 5:30 PM' },
    { id: 3,  type: 'resource', author: 'Luis Tan',     initials: 'LT', action: 'added resource',    detail: 'Survey Data — Raw SPSS File',        time: '3 weeks ago',  timestamp: 'Feb 5, 2026 · 9:00 AM' },
    { id: 4,  type: 'task',     author: 'Kai Navarro',  initials: 'KN', action: 'completed task',    detail: 'Encode responses from hardcopy surveys', time: '1 week ago', timestamp: 'Feb 20, 2026 · 3:00 PM' },
    { id: 5,  type: 'upload',   author: 'Maria Santos', initials: 'MS', action: 'uploaded',          detail: 'Chapter 3 — Methodology v3',         time: '1 month ago',  timestamp: 'Jan 28, 2026 · 11:00 AM' },
    { id: 6,  type: 'upload',   author: 'Sofia Ramos',  initials: 'SR', action: 'uploaded',          detail: 'Chapter 4 — Results & Discussion v1', time: '3 weeks ago',  timestamp: 'Feb 10, 2026 · 2:00 PM' },
    { id: 7,  type: 'comment',  author: 'Trisha Go',    initials: 'TG', action: 'commented on',      detail: 'Chapter 3 methodology draft',        time: '5 weeks ago',  timestamp: 'Jan 22, 2026 · 10:00 AM' },
    { id: 8,  type: 'member',   author: 'Sofia Ramos',  initials: 'SR', action: 'invited',           detail: 'Kai Navarro to the project',         time: '2 weeks ago',  timestamp: 'Feb 13, 2026 · 9:00 AM' },
    { id: 9,  type: 'status',   author: 'Sofia Ramos',  initials: 'SR', action: 'changed status to', detail: 'Active',                             time: '5 months ago', timestamp: 'Aug 28, 2025 · 8:00 AM' },
    { id: 10, type: 'member',   author: 'Sofia Ramos',  initials: 'SR', action: 'created the project', detail: undefined,                           time: '6 months ago', timestamp: 'Aug 20, 2025 · 9:00 AM' },
  ],
  4: [
    { id: 1, type: 'upload',   author: 'Marco Villanueva', initials: 'MV', action: 'uploaded',       detail: 'Research Proposal v1',               time: '6 days ago',  timestamp: 'Feb 22, 2026 · 3:30 PM' },
    { id: 2, type: 'resource', author: 'Issa Bautista',    initials: 'IB', action: 'added resource', detail: 'First Flush Diverter Design reference', time: '1 week ago', timestamp: 'Feb 21, 2026 · 11:00 AM' },
    { id: 3, type: 'member',   author: 'Marco Villanueva', initials: 'MV', action: 'invited',        detail: 'Issa Bautista to the project',       time: '1 week ago',  timestamp: 'Feb 20, 2026 · 2:00 PM' },
    { id: 4, type: 'status',   author: 'Marco Villanueva', initials: 'MV', action: 'changed status to', detail: 'Planning',                        time: '1 week ago',  timestamp: 'Feb 20, 2026 · 1:55 PM' },
    { id: 5, type: 'member',   author: 'Marco Villanueva', initials: 'MV', action: 'created the project', detail: undefined,                        time: '1 week ago',  timestamp: 'Feb 20, 2026 · 1:50 PM' },
  ],
  5: [
    { id: 1, type: 'upload',   author: 'Nadia Flores',  initials: 'NF', action: 'uploaded',          detail: 'Final Manuscript v1',                time: '2 weeks ago',  timestamp: 'Dec 5, 2025 · 10:00 AM' },
    { id: 2, type: 'status',   author: 'Nadia Flores',  initials: 'NF', action: 'changed status to', detail: 'Completed',                          time: '2 weeks ago',  timestamp: 'Dec 5, 2025 · 10:15 AM' },
    { id: 3, type: 'task',     author: 'Nadia Flores',  initials: 'NF', action: 'completed task',    detail: 'Submit final manuscript for binding', time: '2 weeks ago',  timestamp: 'Feb 20, 2026 · 2:00 PM' },
    { id: 4, type: 'task',     author: 'Camille Ong',   initials: 'CO', action: 'completed task',    detail: 'Format references — APA 7th edition', time: '2 weeks ago', timestamp: 'Feb 18, 2026 · 4:30 PM' },
    { id: 5, type: 'upload',   author: 'Renz Diaz',     initials: 'RD', action: 'uploaded',          detail: 'Chapter 5 — Conclusions v2',         time: '3 weeks ago',  timestamp: 'Nov 10, 2025 · 11:00 AM' },
    { id: 6, type: 'upload',   author: 'Camille Ong',   initials: 'CO', action: 'uploaded',          detail: 'References v3',                      time: '3 weeks ago',  timestamp: 'Nov 20, 2025 · 9:00 AM' },
    { id: 7, type: 'comment',  author: 'Nadia Flores',  initials: 'NF', action: 'commented on',      detail: 'Chapter 4 results discussion',       time: '2 months ago', timestamp: 'Oct 20, 2025 · 3:00 PM' },
  ],
  6: [
    { id: 1, type: 'status',  author: 'Jolo Castillo',  initials: 'JC', action: 'changed status to', detail: 'On Hold',                            time: '3 weeks ago',  timestamp: 'Feb 7, 2026 · 5:00 PM' },
    { id: 2, type: 'upload',  author: 'Jolo Castillo',  initials: 'JC', action: 'uploaded',          detail: 'Chapter 2 — Review of Literature v1', time: '3 weeks ago', timestamp: 'Feb 7, 2026 · 4:00 PM' },
    { id: 3, type: 'resource', author: 'Maria Santos',  initials: 'MS', action: 'added resource',    detail: 'Student Motivation Scale (SMS)',      time: '1 month ago',  timestamp: 'Dec 1, 2025 · 10:00 AM' },
    { id: 4, type: 'member',   author: 'Jolo Castillo', initials: 'JC', action: 'invited',           detail: 'Maria Santos to the project',        time: '1 month ago',  timestamp: 'Nov 25, 2025 · 2:00 PM' },
    { id: 5, type: 'upload',   author: 'Rina dela Cruz', initials: 'RC', action: 'uploaded',         detail: 'Research Proposal v2',               time: '1 month ago',  timestamp: 'Dec 1, 2025 · 9:00 AM' },
    { id: 6, type: 'member',   author: 'Jolo Castillo', initials: 'JC', action: 'created the project', detail: undefined,                          time: '3 months ago', timestamp: 'Nov 10, 2025 · 9:00 AM' },
  ],
  */
};
