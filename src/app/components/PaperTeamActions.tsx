import { useId, useRef, useState, type FormEvent } from 'react';
import { AtSign, Plus, Users } from 'lucide-react';
import type { ProjectMember, ResearchProject } from '../data/projects';
import type { Task } from '../data/tasks';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './ui/dialog';
import { ProjectInvitations, useProjectRoster } from './ProjectInvitations';

const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground';
const secondary = `${button} text-foreground hover:bg-muted`;
const primary = `${button} bg-primary text-primary-foreground hover:bg-primary/90`;
const field = 'w-full min-h-11 rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring';

export function ProjectTeam({ project, onAdd }: { project: ResearchProject; onAdd: (member: ProjectMember) => Promise<void> }) {
  const [name, setName] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const members = useProjectRoster(project);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const value = name.trim().replace(/\s+/g, ' ');
    if (!value || pending) return;
    setMessage('');
    if (project.members.some(member => member.name.toLowerCase() === value.toLowerCase())) {
      setError('That name is already on the roster.');
      return;
    }
    setError('');
    setPending(true);
    try {
      await onAdd({ name: value, initials: value.split(' ').slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase() });
      setName('');
      setMessage(`${value} was added to the roster.`);
    } catch {
      setError('Could not add the team member. Try again.');
    } finally { setPending(false); }
  }
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className={`${secondary} border border-border bg-card`}><Users className="size-4" aria-hidden="true" /> Team <span className="rounded-full bg-muted px-1.5 text-xs">{members.length}</span></button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto bg-card">
        <DialogTitle className="pr-8 text-lg font-semibold">Project team</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">Invite signed-in collaborators, or keep names on the roster for assignments without granting access.</DialogDescription>
        <ul className="max-h-44 overflow-auto divide-y divide-border rounded-lg border border-border">
          {members.map(member => (
            <li key={member.name} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-foreground" aria-hidden="true">{member.initials}</span>
              <span className="min-w-0 flex-1 wrap-anywhere">{member.name}</span>
              {member.name === project.leader.name && <span className="text-xs text-muted-foreground">Project lead</span>}
            </li>
          ))}
        </ul>
        {!project.shared && <ProjectInvitations projectId={project.id} />}
        {!project.shared && <form onSubmit={submit} className="grid gap-2 border-t border-border pt-3">
          <label className="grid gap-1 text-sm font-medium">Team member name
            <input className={field} value={name} onChange={event => { setName(event.target.value); setError(''); }} required maxLength={80} />
          </label>
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
          {message && <p className="text-sm text-foreground" role="status">{message}</p>}
          <button className={`${primary} justify-self-start`} disabled={pending || !name.trim()}><Plus className="size-4" aria-hidden="true" /> {pending ? 'Adding…' : 'Add name only'}</button>
        </form>}
      </DialogContent>
    </Dialog>
  );
}

export type PaperTaskDraft = {
  title: string; description: string; assignee: string; priority: Task['priority']; due: string;
};

export function PaperTaskDialog({ members, section, defaults, onClose, onSave }: {
  members: ProjectMember[]; section: string; defaults?: { title: string; description: string };
  onClose: () => void; onSave: (task: PaperTaskDraft) => Promise<void>;
}) {
  const openerRef = useRef(document.activeElement instanceof HTMLElement ? document.activeElement : null);
  const [draft, setDraft] = useState<PaperTaskDraft>({
    title: defaults?.title ?? '', description: defaults?.description ?? '', assignee: '', priority: 'Medium', due: '',
  });
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!draft.title.trim() || pending) return;
    setPending(true);
    setFailed(false);
    try { await onSave(draft); onClose(); }
    catch { setFailed(true); }
    finally { setPending(false); }
  }
  return (
    <Dialog open onOpenChange={open => { if (!open && !pending) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto bg-card" onCloseAutoFocus={event => {
        event.preventDefault();
        const opener = openerRef.current;
        (opener?.isConnected ? opener : document.querySelector<HTMLElement>('[data-paper-task-trigger]'))?.focus();
      }}>
        <DialogTitle className="pr-8 text-lg font-semibold">{defaults ? 'Turn comment into a task' : 'New paper task'}</DialogTitle>
        <DialogDescription className="wrap-anywhere text-sm text-muted-foreground">This task will appear in Project Tasks and link back to {section}.</DialogDescription>
        <form onSubmit={submit} className="grid gap-3">
          <label className="grid gap-1 text-sm font-medium">Task title<input autoFocus className={field} value={draft.title} maxLength={140} required onChange={e => setDraft({ ...draft, title: e.target.value })} /></label>
          <label className="grid gap-1 text-sm font-medium">Details<textarea className={field} rows={3} maxLength={4000} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} /></label>
          <label className="grid gap-1 text-sm font-medium">Assign to<select className={field} value={draft.assignee} onChange={e => setDraft({ ...draft, assignee: e.target.value })}>
            <option value="">Unassigned</option>
            {members.map(member => <option key={member.name} value={member.name}>{member.name}</option>)}
          </select></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid min-w-0 gap-1 text-sm font-medium">Due date<input type="date" className={`${field} min-w-0`} value={draft.due} onChange={e => setDraft({ ...draft, due: e.target.value })} /></label>
            <label className="grid gap-1 text-sm font-medium">Priority<select className={field} value={draft.priority} onChange={e => setDraft({ ...draft, priority: e.target.value as Task['priority'] })}>{['Low', 'Medium', 'High'].map(priority => <option key={priority}>{priority}</option>)}</select></label>
          </div>
          {failed && <p role="alert" className="text-sm text-destructive">Couldn’t save the task. Your draft is still here.</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className={secondary} onClick={onClose} disabled={pending}>Cancel</button>
            <button className={primary} disabled={pending || !draft.title.trim()}>{pending ? 'Creating…' : 'Create task'}</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function MentionComposer({ members, label, submitLabel, onSubmit, onCancel }: {
  members: ProjectMember[]; label: string; submitLabel: string; onSubmit: (text: string) => Promise<void>; onCancel: () => void;
}) {
  const [text, setText] = useState('');
  const [mentionOpen, setMentionOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const selectId = useId();
  function insert(name: string) {
    const start = input.current?.selectionStart ?? text.length;
    const end = input.current?.selectionEnd ?? start;
    const prefix = text.slice(0, start).replace(/(^|\s)@$/, '$1');
    const mention = `${prefix && !/\s$/.test(prefix) ? ' ' : ''}@${name} `;
    setText(`${prefix}${mention}${text.slice(end)}`.slice(0, 4000));
    setMentionOpen(false);
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(prefix.length + mention.length, prefix.length + mention.length);
    });
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() || pending) return;
    setPending(true);
    setError(false);
    try { await onSubmit(text.trim()); onCancel(); }
    catch { setError(true); }
    finally { setPending(false); }
  }
  return (
    <form className="grid gap-2" onSubmit={save}>
      <label className="grid gap-1 text-sm font-medium">{label}
        <textarea autoFocus ref={input} className={field} rows={3} maxLength={4000} value={text}
          onChange={e => {
            setText(e.target.value);
            if (/(^|\s)@$/.test(e.target.value.slice(0, e.target.selectionStart ?? undefined))) setMentionOpen(true);
          }} />
      </label>
      <button type="button" className={`${secondary} justify-self-start`} aria-expanded={mentionOpen} onClick={() => setMentionOpen(open => !open)}>
        <AtSign className="size-4" aria-hidden="true" /> Mention someone
      </button>
      {mentionOpen && <div className="grid gap-1">
        <label htmlFor={selectId} className="text-sm font-medium">Add a mention</label>
        <select id={selectId} className={field} value="" onChange={e => { if (e.target.value) insert(e.target.value); }}>
          <option value="">Choose a team member</option>
          {members.map(member => <option key={member.name} value={member.name}>{member.name}</option>)}
        </select>
        <p className="text-sm text-muted-foreground">Project members who have accepted an invitation can see mentions in the app. Roster-only names don’t get access or notifications.</p>
      </div>}
      {error && <p className="text-sm text-destructive" role="alert">Couldn’t save. Your text is still here.</p>}
      <div className="flex flex-wrap gap-1">
        <button className={primary} disabled={pending || !text.trim()}>{pending ? 'Saving…' : submitLabel}</button>
        <button type="button" className={secondary} onClick={onCancel} disabled={pending}>Cancel</button>
      </div>
    </form>
  );
}
