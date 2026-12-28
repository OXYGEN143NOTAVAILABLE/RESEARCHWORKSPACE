import { useEffect, useState } from 'react';
import { FolderOpen } from 'lucide-react';
import { getDriveConfig, type DriveConfig } from '../utils/api';

type PickerData = { action?: string; docs?: { id?: string; name?: string }[] };
type Builder = {
  addView(view: unknown): Builder; setOAuthToken(token: string): Builder; setDeveloperKey(key: string): Builder;
  setAppId(id: string): Builder; setOrigin(origin: string): Builder; setCallback(callback: (data: PickerData) => void): Builder;
  build(): { setVisible(open: boolean): void };
};
type GoogleApis = Window & {
  gapi?: { load(name: string, options: { callback: () => void; onerror: () => void; ontimeout: () => void; timeout: number }): void };
  google?: {
    accounts: { oauth2: { initTokenClient(options: { client_id: string; scope: string; callback: (response: { access_token?: string }) => void; error_callback: () => void }): { requestAccessToken(): void } } };
    picker: { PickerBuilder: new () => Builder; DocsView: new () => { setMimeTypes(value: string): unknown }; Action: { PICKED: string; CANCEL: string } };
  };
};
let scripts: Promise<void> | undefined;
function loadScript(url: string) {
  return new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => { script.remove(); reject(new Error('Couldn’t load Google Drive.')); };
    document.head.append(script);
  });
}
function loadPicker() {
  scripts ??= Promise.all([loadScript('https://accounts.google.com/gsi/client'), loadScript('https://apis.google.com/js/api.js')]).then(() =>
    new Promise<void>((resolve, reject) => {
      const gapi = (window as GoogleApis).gapi;
      const fail = () => reject(new Error('Couldn’t load Google Drive.'));
      if (!gapi) return fail();
      gapi.load('picker', { callback: resolve, onerror: fail, ontimeout: fail, timeout: 12_000 });
    }),
  ).catch(error => { scripts = undefined; throw error; });
  return scripts;
}

export function DrivePicker({ onPick, onPickerOpen }: { onPick: (value: { url: string; title: string }) => void; onPickerOpen: (open: boolean) => void }) {
  const [config, setConfig] = useState<DriveConfig | null>();
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setProblem('');
    void getDriveConfig(controller.signal).then(async ({ config }) => {
      if (config) await loadPicker();
      if (!controller.signal.aborted) setConfig(config);
    }).catch(() => { if (!controller.signal.aborted) setProblem('Google Drive couldn’t be loaded. You can still paste a link.'); });
    return () => controller.abort();
  }, [attempt]);

  function open() {
    const google = (window as GoogleApis).google;
    if (!config || !google?.picker || !google?.accounts) return;
    setBusy(true); setProblem(''); onPickerOpen(true);
    const finish = () => { setBusy(false); onPickerOpen(false); };
    const fail = () => { finish(); setProblem('Google sign-in or the Drive picker did not finish. Try again or paste a link.'); };
    try {
      google.accounts.oauth2.initTokenClient({
        client_id: config.clientId,
        scope: 'https://www.googleapis.com/auth/drive.file',
        error_callback: fail,
        callback: ({ access_token }) => {
          if (!access_token) { fail(); return; }
          try {
            const view = new google.picker.DocsView();
            view.setMimeTypes('application/vnd.google-apps.document');
            new google.picker.PickerBuilder().addView(view).setOAuthToken(access_token)
              .setDeveloperKey(config.developerKey).setAppId(config.appId).setOrigin(window.location.origin).setCallback(payload => {
                if (payload.action === google.picker.Action.CANCEL) finish();
                if (payload.action !== google.picker.Action.PICKED) return;
                finish();
                const doc = payload.docs?.[0];
                if (!doc?.id || !/^[A-Za-z0-9_-]{3,200}$/.test(doc.id)) { setProblem('The picker did not return a valid document.'); return; }
                onPick({ url: `https://docs.google.com/document/d/${doc.id}/edit`, title: doc.name?.slice(0, 200) || 'Google Doc' });
              }).build().setVisible(true);
          } catch { fail(); }
        },
      }).requestAccessToken();
    } catch { fail(); }
  }

  return <div className="space-y-1">
    <button type="button" onClick={open} disabled={!config || busy} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:text-muted-foreground">
      <FolderOpen className="size-4" aria-hidden="true" /> {busy ? 'Waiting for Google…' : 'Choose from Google Drive'}
    </button>
    {problem ? <p role="alert" className="text-sm text-muted-foreground">{problem} {!config && <button type="button" className="min-h-11 px-1 underline" onClick={() => setAttempt(value => value + 1)}>Retry</button>}</p> :
      config === null ? <p className="text-sm text-muted-foreground">Google Drive isn’t configured yet. Paste a Google Docs link below.</p> :
      !config ? <p role="status" className="text-sm text-muted-foreground">Checking Google Drive setup…</p> : null}
  </div>;
}
