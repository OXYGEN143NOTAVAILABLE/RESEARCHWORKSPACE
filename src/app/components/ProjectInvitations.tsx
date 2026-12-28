import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { acceptInvite, getProjectInvites, inviteTeammate, removeInvite, type Invite } from '../utils/api';
import { useSharedProjects } from '../context/ProjectsContext';
import type { ProjectMember, ResearchProject } from '../data/projects';

const action = 'inline-flex min-h-11 items-center rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:bg-muted disabled:text-muted-foreground';
const secondary = 'inline-flex min-h-11 items-center rounded-md px-2 text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring';
const inputClass = 'min-h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-2 focus-visible:outline-ring';

export function useProjectRoster(project?: ResearchProject) {
  const [result, setResult] = useState<{ id: number; invites: Invite[] }>();
  const id = project?.shared ? undefined : project?.id;
  useEffect(() => {
    if (!id) return;
    let live = true;
    const fetchRoster = () => void getProjectInvites(id).then(({ invites }) => {
      if (live) setResult({ id, invites });
    }).catch(() => {});
    fetchRoster();
    window.addEventListener('focus', fetchRoster);
    return () => { live = false; window.removeEventListener('focus', fetchRoster); };
  }, [id]);
  const members: ProjectMember[] = [...(project?.members ?? [])];
  if (result?.id === id) for (const invite of result?.invites ?? []) {
    if (invite.accepted && invite.name && !members.some(member => member.name === invite.name)) {
      members.push({ name: invite.name, initials: invite.name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase() });
    }
  }
  return members;
}

export function ProjectInvitations({ projectId }: { projectId: number }) {
  const [invites, setInvites] = useState<Invite[]>();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState('');
  const [copy, setCopy] = useState('');
  const [link, setLink] = useState('');
  async function load() {
    setIssue('');
    try { setInvites((await getProjectInvites(projectId)).invites); }
    catch (error) { setIssue(error instanceof Error ? error.message : 'Couldn’t load invitations.'); }
  }
  useEffect(() => { void load(); }, [projectId]);
  const inviteUrl = (id: string) => `${window.location.origin}/join-project#${id}`;
  async function share(id: string) {
    const url = inviteUrl(id);
    setLink(url);
    try { await navigator.clipboard.writeText(url); setCopy('Invitation link copied.'); }
    catch { setCopy('Copy the invitation link below.'); }
  }
  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setIssue('');
    try {
      const { id } = await inviteTeammate(projectId, email);
      setEmail('');
      await share(id);
      await load();
    } catch (error) { setIssue(error instanceof Error ? error.message : 'Couldn’t create an invitation.'); }
    finally { setBusy(false); }
  }
  async function revoke(invite: Invite) {
    setBusy(true);
    setIssue('');
    try { await removeInvite(projectId, invite.id); setLink(''); setCopy(''); await load(); }
    catch (error) { setIssue(error instanceof Error ? error.message : 'Couldn’t remove access.'); }
    finally { setBusy(false); }
  }
  return <section className="grid gap-2 border-t border-border pt-3">
    <h3 className="text-sm font-semibold">Invite someone by email</h3>
    <p className="text-sm text-muted-foreground">Copy and send the link yourself. Only the verified email you enter can accept it. Teammates can read papers, edit drafts, and work with comments and tasks.</p>
    <form onSubmit={send} className="flex flex-wrap items-end gap-2">
      <label className="grid min-w-0 flex-[1_1_12rem] gap-1 text-sm">Teammate email
        <input type="email" className={inputClass} value={email} onChange={event => setEmail(event.target.value)} required maxLength={254} />
      </label>
      <button className={action} disabled={busy || !invites}>Create invitation</button>
    </form>
    {issue && <p role="alert" className="text-sm text-destructive">{issue} <button type="button" className={secondary} onClick={() => void load()}>Retry</button></p>}
    {copy && <p role="status" className="text-sm">{copy}</p>}
    {link && <input aria-label="Invitation link" className={inputClass} value={link} readOnly onFocus={e => e.currentTarget.select()} />}
    {!invites && !issue && <p role="status" className="text-sm text-muted-foreground">Loading invitations…</p>}
    {!!invites?.length && <ul className="max-h-44 divide-y divide-border overflow-auto">
      {invites.map(invite => <li key={invite.id} className="flex flex-wrap items-center gap-2 py-1">
        <span className="min-w-0 flex-1 wrap-anywhere text-sm">{invite.name || invite.email}
          <span className="block text-muted-foreground">{invite.accepted ? 'Has access' : Date.parse(invite.expiresAt) > Date.now() ? 'Pending invitation' : 'Expired'}</span></span>
        {!invite.accepted && Date.parse(invite.expiresAt) > Date.now() && <button type="button" className={secondary} onClick={() => void share(invite.id)}>Copy link</button>}
        <button type="button" className={secondary} disabled={busy} onClick={() => void revoke(invite)}>{invite.accepted ? 'Revoke access' : 'Remove'}</button>
      </li>)}
    </ul>}
  </section>;
}

export function JoinProject() {
  const [token] = useState(() => window.location.hash.slice(1));
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState('');
  const shared = useSharedProjects();
  const navigate = useNavigate();
  const [joined, setJoined] = useState<number>();
  useEffect(() => {
    if (joined && shared.projects.some(project => project.id === joined)) navigate(`/project/${joined}`, { replace: true });
  }, [joined, navigate, shared.projects]);
  return <main className="mx-auto max-w-lg p-6">
    <div className="space-y-3 rounded-xl border border-border bg-card p-5">
      <h1 className="font-serif text-3xl">Join a research project</h1>
      <p className="text-sm text-muted-foreground">Use the verified email the project owner invited. Accepting will add this shared project to your workspace.</p>
      {issue && <p role="alert" className="text-sm text-destructive">{issue}</p>}
      {joined && <p role="status" className="text-sm">Invitation accepted. <Link className={secondary} to={`/project/${joined}`}>Open project</Link></p>}
      {!joined && <button type="button" className={action} disabled={!token || busy} onClick={async () => {
        setBusy(true); setIssue('');
        try { const { projectId } = await acceptInvite(token); setJoined(projectId); shared.refresh(); }
        catch (error) { setIssue(error instanceof Error ? error.message : 'Couldn’t join the project.'); }
        finally { setBusy(false); }
      }}>{busy ? 'Accepting…' : 'Accept invitation'}</button>}
      {!token && <p className="text-sm">No invitation found. Open the full link from the project owner.</p>}
    </div>
  </main>;
}
