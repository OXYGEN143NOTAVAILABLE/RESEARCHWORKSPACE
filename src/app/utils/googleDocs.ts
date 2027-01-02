export type GoogleDocKind = 'document' | 'presentation' | 'spreadsheets';

export interface ParsedGoogleDoc {
  kind: GoogleDocKind;
  id: string;
  label: 'Google Docs' | 'Google Slides' | 'Google Sheets';
  previewUrl: string;
  editUrl: string;
  openUrl: string;
  exportMimeType: string;
  exportExtension: 'DOCX' | 'PPTX' | 'PDF';
}

const MAX_EXPORT_BYTES = 20 * 1024 * 1024;

const KIND_META: Record<
  GoogleDocKind,
  { label: ParsedGoogleDoc['label']; exportMimeType: string; exportExtension: ParsedGoogleDoc['exportExtension'] }
> = {
  document: {
    label: 'Google Docs',
    exportMimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    exportExtension: 'DOCX',
  },
  presentation: {
    label: 'Google Slides',
    exportMimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    exportExtension: 'PPTX',
  },
  spreadsheets: {
    label: 'Google Sheets',
    exportMimeType: 'application/pdf',
    exportExtension: 'PDF',
  },
};

export function parseGoogleDocUrl(rawUrl: string): ParsedGoogleDoc | null {
  try {
    const url = new URL(rawUrl.trim());
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    if (url.hostname.toLowerCase() !== 'docs.google.com') return null;

    const match = url.pathname.match(
      /^\/(document|presentation|spreadsheets)(?:\/u\/\d+)?\/d\/([A-Za-z0-9_-]{10,200})(?:\/|$)/,
    );
    if (!match) return null;

    const kind = match[1] as GoogleDocKind;
    const id = match[2];
    const meta = KIND_META[kind];

    return {
      kind,
      id,
      label: meta.label,
      previewUrl: `https://docs.google.com/${kind}/d/${id}/preview`,
      editUrl: `https://docs.google.com/${kind}/d/${id}/edit?rm=minimal`,
      openUrl: `https://docs.google.com/${kind}/d/${id}/edit`,
      exportMimeType: meta.exportMimeType,
      exportExtension: meta.exportExtension,
    };
  } catch {
    return null;
  }
}

export function buildGoogleDriveExportUrl(doc: ParsedGoogleDoc): string {
  return `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(doc.id)}/export?mimeType=${encodeURIComponent(doc.exportMimeType)}`;
}

type GoogleIdentityWindow = Window & {
  google?: {
    accounts?: {
      oauth2?: {
        initTokenClient(options: {
          client_id: string;
          scope: string;
          callback: (response: { access_token?: string; error?: string }) => void;
          error_callback: () => void;
        }): { requestAccessToken(): void };
      };
    };
  };
};

let gisLoader: Promise<void> | undefined;

function loadGoogleIdentityScript(): Promise<void> {
  if ((window as GoogleIdentityWindow).google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  gisLoader ??= new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => {
        gisLoader = undefined;
        reject(new Error('Could not load Google sign-in.'));
      }, { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      gisLoader = undefined;
      reject(new Error('Could not load Google sign-in.'));
    };
    document.head.append(script);
  });
  return gisLoader;
}

export async function requestGoogleDriveReadToken(clientId: string): Promise<string> {
  await loadGoogleIdentityScript();
  const oauth2 = (window as GoogleIdentityWindow).google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google sign-in is unavailable in this browser.');
  }
  return new Promise<string>((resolve, reject) => {
    try {
      const client = oauth2.initTokenClient({
        client_id: clientId,
        scope: 'https://www.googleapis.com/auth/drive.readonly',
        error_callback: () => reject(new Error('Google sign-in was cancelled or blocked.')),
        callback: response => {
          if (response.error || !response.access_token) {
            reject(new Error('Google sign-in did not grant read access to Drive.'));
            return;
          }
          resolve(response.access_token);
        },
      });
      client.requestAccessToken();
    } catch {
      reject(new Error('Could not start Google sign-in.'));
    }
  });
}

export async function exportGoogleDocSnapshot(
  doc: ParsedGoogleDoc,
  accessToken: string,
  title?: string,
  fetcher: typeof fetch = fetch,
): Promise<{ file: File; fileType: 'DOCX' | 'PPTX' | 'PDF' }> {
  const response = await fetcher(buildGoogleDriveExportUrl(doc), {
    method: 'GET',
    credentials: 'omit',
    signal: AbortSignal.timeout(15_000),
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status === 401 || response.status === 403 || response.status === 404) {
    throw new Error('Google Drive could not export this file. Confirm your signed-in Google account has access to it.');
  }
  if (!response.ok) {
    throw new Error('Google Drive export failed. Try again in a moment.');
  }

  const blob = await response.blob();
  if (!blob.size) {
    throw new Error('The exported Google document is empty.');
  }
  if (blob.size > MAX_EXPORT_BYTES) {
    throw new Error('The exported Google document exceeds the 20 MB workspace upload limit.');
  }

  const slug =
    (title || doc.label)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'google-doc-snapshot';
  const ext = doc.exportExtension;
  const file = new File([blob], `${slug}.${ext.toLowerCase()}`, { type: doc.exportMimeType });
  return { file, fileType: ext };
}
