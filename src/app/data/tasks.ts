export type TaskStatus = 'Pending' | 'In Progress' | 'For Review' | 'Completed';

export interface Task {
  id: number;
  title: string;
  description?: string;
  assignee: string;
  initials: string;
  status: TaskStatus;
  due: string;
  priority: 'Low' | 'Medium' | 'High';
}

export const tasksByProject: Record<number, Task[]> = {
  1: [
    { id: 1,  title: 'Finalize CNN model training script',         assignee: 'Maria Santos',    initials: 'MS', status: 'In Progress', due: 'Mar 5, 2026',  priority: 'High' },
    { id: 2,  title: 'Collect dataset from parking lot B',         assignee: 'Jana Lim',        initials: 'JL', status: 'Pending',     due: 'Mar 8, 2026',  priority: 'High' },
    { id: 3,  title: 'Review Chapter 2 revisions',                 assignee: 'Carlos Reyes',    initials: 'CR', status: 'For Review',  due: 'Mar 3, 2026',  priority: 'Medium' },
    { id: 4,  title: 'Set up Raspberry Pi nodes in parking lot',   assignee: 'David Park',      initials: 'DP', status: 'Completed',   due: 'Feb 28, 2026', priority: 'High' },
    { id: 5,  title: 'Draft Chapter 4 introduction',               assignee: 'Maria Santos',    initials: 'MS', status: 'Pending',     due: 'Mar 15, 2026', priority: 'Medium' },
    { id: 6,  title: 'Update references to APA 7th edition',       assignee: 'Jana Lim',        initials: 'JL', status: 'Completed',   due: 'Feb 15, 2026', priority: 'Low' },
    { id: 7,  title: 'Test detection accuracy on live camera feed', assignee: 'Carlos Reyes',   initials: 'CR', status: 'Pending',     due: 'Mar 20, 2026', priority: 'High' },
  ],
  2: [
    { id: 1, title: 'Record embryo observations — Day 6',           assignee: 'Ana Cruz',       initials: 'AC', status: 'In Progress', due: 'Mar 4, 2026',  priority: 'High' },
    { id: 2, title: 'Prepare microplastic solution sets (0.1–1 mg/L)', assignee: 'Ben Torres', initials: 'BT', status: 'Completed',   due: 'Mar 1, 2026',  priority: 'High' },
    { id: 3, title: 'Literature review — toxicity thresholds',      assignee: 'Lea Mendoza',    initials: 'LM', status: 'Pending',     due: 'Mar 10, 2026', priority: 'Medium' },
    { id: 4, title: 'Write methodology section',                    assignee: 'Ana Cruz',       initials: 'AC', status: 'Pending',     due: 'Mar 20, 2026', priority: 'Medium' },
    { id: 5, title: 'Submit Chapter 2 for adviser review',          assignee: 'Ana Cruz',       initials: 'AC', status: 'For Review',  due: 'Mar 7, 2026',  priority: 'High' },
  ],
  3: [
    { id: 1, title: 'Write discussion section for Chapter 4',       assignee: 'Sofia Ramos',    initials: 'SR', status: 'In Progress', due: 'Mar 6, 2026',  priority: 'High' },
    { id: 2, title: 'Statistical analysis — SPSS run',              assignee: 'Luis Tan',       initials: 'LT', status: 'Completed',   due: 'Feb 28, 2026', priority: 'High' },
    { id: 3, title: 'Proofread Chapter 3',                          assignee: 'Trisha Go',      initials: 'TG', status: 'For Review',  due: 'Mar 4, 2026',  priority: 'Medium' },
    { id: 4, title: 'Encode responses from hardcopy surveys',       assignee: 'Kai Navarro',    initials: 'KN', status: 'Completed',   due: 'Feb 20, 2026', priority: 'Medium' },
    { id: 5, title: 'Draft Chapter 5 — Conclusions',                assignee: 'Sofia Ramos',    initials: 'SR', status: 'Pending',     due: 'Mar 15, 2026', priority: 'Medium' },
    { id: 6, title: 'Prepare for final defense presentation',       assignee: 'Maria Santos',   initials: 'MS', status: 'Pending',     due: 'Apr 1, 2026',  priority: 'Low' },
  ],
  4: [
    { id: 1, title: 'Draft research proposal introduction',         assignee: 'Marco Villanueva', initials: 'MV', status: 'In Progress', due: 'Mar 15, 2026', priority: 'High' },
    { id: 2, title: 'Gather related literature',                    assignee: 'Issa Bautista',    initials: 'IB', status: 'Pending',     due: 'Mar 20, 2026', priority: 'Medium' },
    { id: 3, title: 'Identify suitable study site (barangay)',      assignee: 'Marco Villanueva', initials: 'MV', status: 'Pending',     due: 'Mar 25, 2026', priority: 'Medium' },
  ],
  5: [
    { id: 1, title: 'Submit final manuscript for binding',          assignee: 'Nadia Flores',   initials: 'NF', status: 'Completed',   due: 'Feb 20, 2026', priority: 'High' },
    { id: 2, title: 'Format references — APA 7th edition',          assignee: 'Camille Ong',    initials: 'CO', status: 'Completed',   due: 'Feb 18, 2026', priority: 'Medium' },
    { id: 3, title: 'Revise recommendations section in Chapter 5',  assignee: 'Renz Diaz',      initials: 'RD', status: 'Completed',   due: 'Nov 10, 2025', priority: 'Medium' },
    { id: 4, title: 'Final panel review presentation',              assignee: 'Nadia Flores',   initials: 'NF', status: 'Completed',   due: 'Jan 15, 2026', priority: 'High' },
  ],
  6: [
    { id: 1, title: 'Resume literature review',                     assignee: 'Rina dela Cruz', initials: 'RC', status: 'Pending',     due: 'TBD',          priority: 'Medium' },
    { id: 2, title: 'Contact school for app testing clearance',     assignee: 'Jolo Castillo',  initials: 'JC', status: 'Pending',     due: 'TBD',          priority: 'High' },
    { id: 3, title: 'Draft Chapter 3 — Methodology',                assignee: 'Jolo Castillo',  initials: 'JC', status: 'Pending',     due: 'TBD',          priority: 'Low' },
  ],
};
