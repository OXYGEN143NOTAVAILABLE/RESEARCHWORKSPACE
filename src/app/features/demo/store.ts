import type { ResearchProject } from '../../data/projects';
import type { Task } from '../../data/tasks';
import type { Resource } from '../../data/resources';
import type { CommentThread } from '../../data/comments';
import type { InboxItem } from '../../data/inbox';
import { SECTION_TITLES, type PaperSection } from '../../data/paper';
import type { ActivityEntry, ActivityLogEntry } from '../../utils/api';
import { demoOwner } from './mode';

const reviewer = { name: 'Jordan Reyes', initials: 'JR' };
const day = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const samples = [
  {
    id: 1000101, title: 'Mapping shade along campus walking routes', short: 'Campus shade',
    field: 'Environmental Science', status: 'Active', progress: 50,
    description: 'Compare shade coverage along three campus paths using a fictional set of observation logs.',
    milestone: 'Chapter 3 — Methodology',
    objective: 'Compare the three routes at the same times of day.',
    method: 'The sample log uses six predefined observation points.',
    finding: 'The garden route had the most shade in this fictional dataset.',
    source: { title: 'USGS Landsat program', url: 'https://www.usgs.gov/landsat-missions' },
  },
  {
    id: 1000102, title: 'How students find books in the campus library', short: 'Library wayfinding',
    field: 'Education', status: 'Planning', progress: 0,
    description: 'Plan a usability study comparing shelf signs and the online catalog in a fictional campus library.',
    milestone: 'Research Proposal',
    objective: 'Identify where students need clearer directions.',
    method: 'The proposal compares two sample search tasks.',
    finding: 'The study is still at the planning stage.',
    source: { title: 'Usability testing methods', url: 'https://www.nngroup.com/articles/usability-testing-101/' },
  },
  {
    id: 1000103, title: 'Comparing layouts for a community events calendar', short: 'Events calendar',
    field: 'Human–Computer Interaction', status: 'Completed', progress: 100,
    description: 'A fictional comparison of how quickly readers locate an event in list and calendar views.',
    milestone: 'Final Manuscript',
    objective: 'Compare event discovery in two interface layouts.',
    method: 'The sample uses the same fictional events in both layouts.',
    finding: 'The list made upcoming events easier to find in this sample.',
    source: { title: 'W3C accessibility fundamentals', url: 'https://www.w3.org/WAI/fundamentals/' },
  },
] as const;

// Small, valid single-page PDF. Keep content ASCII so PDF byte offsets match string offsets.
function samplePdf(title: string, heading: string, lines: readonly string[]) {
  const escape = (line: string) => line.replace(/[\\()]/g, '\\$&');
  const text = [
    'BT /F1 12 Tf 54 740 Td (FICTIONAL RESEARCH / UI DEMO) Tj',
    `0 -42 Td /F1 19 Tf (${escape(title)}) Tj`,
    `0 -30 Td /F1 14 Tf (${escape(heading)}) Tj`,
    '/F1 12 Tf',
    ...lines.map(line => `0 -24 Td (${escape(line)}) Tj`),
    '0 -48 Td (Synthetic examples only. No actual study was conducted.) Tj ET',
  ].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  return new Blob([`${pdf}xref\n0 6\n0000000000 65535 f \n${offsets.map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`], { type: 'application/pdf' });
}

const records = new Map<string, unknown>();
const files = new Map<string, Blob>();
const activity = new Map<number, ActivityEntry[]>();

const projects = samples.map((sample): ResearchProject => {
  const { id, title, status, progress } = sample;
  const tasks: Task[] = [
    { id: 1, title: 'Outline the research question', description: sample.objective, status: status === 'Planning' ? 'In Progress' : 'Completed', assignee: demoOwner.name, initials: demoOwner.initials, due: day(3), priority: 'High' },
    { id: 2, title: 'Review the sample materials', description: sample.method, status: status === 'Completed' ? 'Completed' : 'Pending', assignee: reviewer.name, initials: reviewer.initials, due: day(7), priority: 'Medium' },
  ];
  const sections: PaperSection[] = SECTION_TITLES.map((section, index) => {
    const sectionId = `section-${index}`;
    if (index !== 0 && !(status === 'Active' && index === 3) && !(status === 'Completed' && index === 8)) {
      return { id: sectionId, title: section, versions: [] };
    }
    const versions = (index === 0 && status !== 'Planning' ? [2, 1] : [1]).map(versionNumber => {
      const fileId = `${id}-${sectionId}-v${versionNumber}`;
      const heading = index === 3 ? 'Methodology' : index === 8 ? 'Final manuscript' : 'Research proposal';
      files.set(fileId, samplePdf(sample.short, `${heading} / Version ${versionNumber}`, [
        sample.objective, sample.method, ...(index === 8 ? [sample.finding] : []),
        versionNumber === 2 ? 'Revision note: clarified the scope after peer review.' : 'Revision note: initial sample draft.',
      ]));
      return { versionNumber, type: 'file' as const, fileType: 'PDF', fileId, url: '', uploadedBy: demoOwner.name, uploadedAt: day(-5 + versionNumber), changeNote: versionNumber === 2 ? 'Clarified the scope after peer review.' : 'Initial sample draft.' };
    });
    return { id: sectionId, title: section, versions };
  });
  const handout = `${id}-handout`;
  files.set(handout, samplePdf(sample.short, 'Project brief', [sample.objective, sample.method]));
  const resources: Resource[] = [
    { id: handout, type: 'file', fileId: handout, fileType: 'PDF', fileName: 'sample-project-brief.pdf', title: 'Sample project brief', url: '', category: 'General Resources', addedBy: demoOwner.name, addedAt: day(-3), description: 'A fictional one-page handout for trying the private download UI.' },
    { id: `${id}-source`, type: 'link', ...sample.source, category: 'Methodology', addedBy: reviewer.name, addedAt: day(-2), description: 'A real public reference used as an example link.' },
  ];
  const inbox: InboxItem[] = [
    { id: `${id}-note`, type: 'note', title: 'Ideas for the next review', content: 'Check that the scope is clear and identify one limitation to discuss.', tags: ['review'], bookmarked: true, createdAt: day(-2) },
  ];
  const comments: Record<string, CommentThread[]> = {
    'section-0': [{ id: `${id}-comment`, author: reviewer.name, initials: reviewer.initials, color: 'bg-accent text-accent-foreground', text: 'Could we describe one limitation of the sample comparison in the introduction?', timestamp: day(-2), resolved: false, replies: [] }],
  };
  records.set(`tasks:${id}`, tasks);
  records.set(`paper:${id}`, sections);
  records.set(`resources:${id}`, resources);
  records.set(`inbox:${id}`, inbox);
  records.set(`comments:${id}`, comments);
  activity.set(id, [{ id: id + 1, type: 'resource', author: demoOwner.name, initials: demoOwner.initials, action: 'added a resource', detail: resources[0].title, time: day(-3), timestamp: day(-3) }]);
  return { id, title, status, progress, field: sample.field, description: sample.description, currentMilestone: sample.milestone,
    members: [demoOwner, reviewer], leader: demoOwner, lastUpdated: day(-2), createdDate: day(-20),
    taskStats: { total: tasks.length, completed: tasks.filter(task => task.status === 'Completed').length } };
});
records.set('projects:user-created', projects);

export const demoStore = {
  read<T>(key: string) { return structuredClone((records.get(key) ?? null) as T | null); },
  write(key: string, value: unknown) { records.set(key, structuredClone(value)); },
  upload(file: File) {
    const id = crypto.randomUUID();
    files.set(id, file);
    return id;
  },
  file(id: string) {
    const file = files.get(id);
    if (!file) throw new Error('Sample file unavailable.');
    return file;
  },
  log(projectId: number, entry: ActivityLogEntry) {
    const entries = activity.get(projectId) ?? [];
    const id = Math.max(Date.now(), (entries[0]?.id ?? 0) + 1);
    activity.set(projectId, [{ ...entry, id, time: 'Just now', timestamp: day(0) }, ...entries]);
  },
  activity(projectId: number) { return structuredClone(activity.get(projectId) ?? []); },
};
