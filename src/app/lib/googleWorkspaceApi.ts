import {
  encodeMimeMessage,
  extractGmailBodyText,
  extractGmailHeader,
  extractGoogleDocPlainText,
  isValidGoogleFileId,
  type GmailMessagePart,
  type GoogleDocPayload,
} from './googleWorkspaceHelpers';

export class GoogleApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'GoogleApiError';
    this.status = status;
  }
}

async function googleFetch<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  if (init.body && typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(url, { ...init, headers });
  if (!response.ok) {
    let message = `Google API request failed (${response.status}).`;
    try {
      const payload = await response.json() as { error?: { message?: string } };
      if (payload?.error?.message) message = payload.error.message;
    } catch {
      // Keep status fallback message
    }
    throw new GoogleApiError(message, response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

// ── Google Drive v3 ──────────────────────────────────────────────────────────

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  size?: string;
  webViewLink?: string;
  iconLink?: string;
  owners?: { displayName?: string; emailAddress?: string }[];
}

export interface ListDriveOptions {
  query?: string;
  mimeFilter?: 'all' | 'docs' | 'sheets' | 'pdf' | 'docx';
  pageSize?: number;
}

export async function listDriveFiles(
  accessToken: string,
  options: ListDriveOptions = {},
): Promise<DriveFileItem[]> {
  const clauses: string[] = ['trashed = false'];
  if (options.mimeFilter === 'docs') {
    clauses.push("mimeType = 'application/vnd.google-apps.document'");
  } else if (options.mimeFilter === 'sheets') {
    clauses.push("mimeType = 'application/vnd.google-apps.spreadsheet'");
  } else if (options.mimeFilter === 'pdf') {
    clauses.push("mimeType = 'application/pdf'");
  } else if (options.mimeFilter === 'docx') {
    clauses.push("mimeType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'");
  }
  const search = options.query?.trim();
  if (search) {
    const escaped = search.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  }

  const params = new URLSearchParams({
    q: clauses.join(' and '),
    pageSize: String(Math.min(Math.max(options.pageSize ?? 25, 1), 100)),
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,mimeType,modifiedTime,size,webViewLink,owners(displayName,emailAddress))',
  });

  const data = await googleFetch<{ files?: DriveFileItem[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken,
  );
  return data.files ?? [];
}

export async function uploadFileToDrive(
  accessToken: string,
  file: File,
  customName?: string,
): Promise<DriveFileItem> {
  const metadata = {
    name: customName?.trim() || file.name,
    mimeType: file.type || 'application/octet-stream',
  };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', file);

  const params = new URLSearchParams({
    uploadType: 'multipart',
    fields: 'id,name,mimeType,modifiedTime,size,webViewLink',
  });

  return googleFetch<DriveFileItem>(
    `https://www.googleapis.com/upload/drive/v3/files?${params.toString()}`,
    accessToken,
    { method: 'POST', body: form },
  );
}

export async function trashDriveFile(accessToken: string, fileId: string): Promise<void> {
  if (!isValidGoogleFileId(fileId)) throw new Error('Invalid Google Drive file ID.');
  await googleFetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify({ trashed: true }),
    },
  );
}

// ── Google Docs v1 ───────────────────────────────────────────────────────────

export interface LoadedGoogleDoc {
  documentId: string;
  title: string;
  revisionId?: string;
  text: string;
  url: string;
}

export async function getGoogleDoc(
  accessToken: string,
  docId: string,
): Promise<LoadedGoogleDoc> {
  if (!isValidGoogleFileId(docId)) throw new Error('Invalid Google Doc ID.');
  const payload = await googleFetch<GoogleDocPayload>(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(docId)}`,
    accessToken,
  );
  return {
    documentId: payload.documentId ?? docId,
    title: payload.title || 'Untitled Google Doc',
    revisionId: payload.revisionId,
    text: extractGoogleDocPlainText(payload),
    url: `https://docs.google.com/document/d/${encodeURIComponent(docId)}/edit`,
  };
}

export async function createGoogleDocWithText(
  accessToken: string,
  title: string,
  initialText?: string,
): Promise<LoadedGoogleDoc> {
  const created = await googleFetch<GoogleDocPayload>(
    'https://docs.googleapis.com/v1/documents',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ title: title.trim() || 'Untitled Research Document' }),
    },
  );
  const documentId = created.documentId;
  if (!documentId) {
    throw new Error('Google Docs did not return a document ID.');
  }

  const trimmedText = initialText?.trim() ?? '';
  if (trimmedText) {
    await googleFetch(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              insertText: {
                location: { index: 1 },
                text: trimmedText,
              },
            },
          ],
        }),
      },
    );
  }

  return {
    documentId,
    title: created.title || title,
    revisionId: created.revisionId,
    text: trimmedText,
    url: `https://docs.google.com/document/d/${encodeURIComponent(documentId)}/edit`,
  };
}

// ── Gmail v1 ─────────────────────────────────────────────────────────────────

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  from: string;
  to: string;
  subject: string;
  date: string;
  snippet: string;
  unread: boolean;
  bodyText: string;
}

export async function listGmailMessages(
  accessToken: string,
  options: { query?: string; maxResults?: number } = {},
): Promise<GmailMessageSummary[]> {
  const params = new URLSearchParams({
    maxResults: String(Math.min(Math.max(options.maxResults ?? 15, 1), 30)),
    labelIds: 'INBOX',
  });
  if (options.query?.trim()) params.set('q', options.query.trim());

  const list = await googleFetch<{ messages?: { id: string; threadId: string }[] }>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`,
    accessToken,
  );
  const refs = list.messages ?? [];
  if (refs.length === 0) return [];

  const details = await Promise.all(
    refs.map(async ref => {
      const msg = await googleFetch<{
        id: string;
        threadId: string;
        snippet?: string;
        labelIds?: string[];
        payload?: GmailMessagePart;
      }>(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date`,
        accessToken,
      );
      return {
        id: msg.id,
        threadId: msg.threadId,
        from: extractGmailHeader(msg.payload?.headers, 'From') || 'Unknown sender',
        to: extractGmailHeader(msg.payload?.headers, 'To'),
        subject: extractGmailHeader(msg.payload?.headers, 'Subject') || '(No subject)',
        date: extractGmailHeader(msg.payload?.headers, 'Date'),
        snippet: msg.snippet ?? '',
        unread: Boolean(msg.labelIds?.includes('UNREAD')),
        bodyText: '',
      } satisfies GmailMessageSummary;
    }),
  );

  return details;
}

export async function getGmailMessageFull(
  accessToken: string,
  messageId: string,
): Promise<GmailMessageSummary> {
  const msg = await googleFetch<{
    id: string;
    threadId: string;
    snippet?: string;
    labelIds?: string[];
    payload?: GmailMessagePart;
  }>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}?format=full`,
    accessToken,
  );
  return {
    id: msg.id,
    threadId: msg.threadId,
    from: extractGmailHeader(msg.payload?.headers, 'From') || 'Unknown sender',
    to: extractGmailHeader(msg.payload?.headers, 'To'),
    subject: extractGmailHeader(msg.payload?.headers, 'Subject') || '(No subject)',
    date: extractGmailHeader(msg.payload?.headers, 'Date'),
    snippet: msg.snippet ?? '',
    unread: Boolean(msg.labelIds?.includes('UNREAD')),
    bodyText: extractGmailBodyText(msg.payload) || msg.snippet || '',
  };
}

export async function sendGmailMessage(
  accessToken: string,
  params: { to: string; subject: string; body: string; cc?: string },
): Promise<{ id: string; threadId: string }> {
  const raw = encodeMimeMessage(params);
  return googleFetch<{ id: string; threadId: string }>(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ raw }),
    },
  );
}

export async function createGmailDraft(
  accessToken: string,
  params: { to: string; subject: string; body: string; cc?: string },
): Promise<{ id: string }> {
  const raw = encodeMimeMessage(params);
  return googleFetch<{ id: string }>(
    'https://gmail.googleapis.com/gmail/v1/users/me/drafts',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ message: { raw } }),
    },
  );
}

export async function trashGmailMessage(
  accessToken: string,
  messageId: string,
): Promise<void> {
  await googleFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}/trash`,
    accessToken,
    { method: 'POST' },
  );
}
