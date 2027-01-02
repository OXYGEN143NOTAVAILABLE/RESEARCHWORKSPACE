import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeBase64Url,
  encodeMimeMessage,
  extractGmailBodyText,
  extractGmailHeader,
  extractGoogleDocId,
  extractGoogleDocPlainText,
  formatDriveMimeLabel,
  getGoogleDocUrls,
} from '../src/app/lib/googleWorkspaceHelpers.ts';

test('extractGoogleDocId parses valid Google Docs URLs and rejects other hosts', () => {
  assert.equal(
    extractGoogleDocId('https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit?usp=sharing'),
    '1AbCdEfGhIjKlMnOpQrStUvWxYz',
  );
  assert.equal(
    extractGoogleDocId('https://docs.google.com/document/u/1/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/preview'),
    '1AbCdEfGhIjKlMnOpQrStUvWxYz',
  );
  assert.equal(extractGoogleDocId('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit'), null);
  assert.equal(extractGoogleDocId('https://evil.example/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit'), null);
  assert.equal(extractGoogleDocId('javascript:alert(1)'), null);
});

test('getGoogleDocUrls builds preview, embedded edit, and canonical open URLs', () => {
  const urls = getGoogleDocUrls('https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit');
  assert.ok(urls);
  assert.equal(urls.previewUrl, 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/preview');
  assert.equal(urls.editEmbedUrl, 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit?embedded=true');
  assert.equal(urls.openUrl, 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/edit');
});

test('extractGoogleDocPlainText formats headings, bullets, paragraphs, and tables', () => {
  const text = extractGoogleDocPlainText({
    title: 'Chapter 1',
    body: {
      content: [
        {
          paragraph: {
            paragraphStyle: { namedStyleType: 'HEADING_1' },
            elements: [{ textRun: { content: 'Introduction\n' } }],
          },
        },
        {
          paragraph: {
            elements: [{ textRun: { content: 'Coastal microgrids face wind outages.\n' } }],
          },
        },
        {
          paragraph: {
            bullet: {},
            elements: [{ textRun: { content: 'Solar + battery resilience\n' } }],
          },
        },
        {
          table: {
            tableRows: [
              {
                tableCells: [
                  { content: [{ paragraph: { elements: [{ textRun: { content: 'Site\n' } }] } }] },
                  { content: [{ paragraph: { elements: [{ textRun: { content: 'Capacity\n' } }] } }] },
                ],
              },
            ],
          },
        },
      ],
    },
  });
  assert.equal(text, '# Introduction\nCoastal microgrids face wind outages.\n- Solar + battery resilience\nSite | Capacity');
});

test('encodeMimeMessage strips header CRLF and encodes UTF-8 cleanly', () => {
  const encoded = encodeMimeMessage({
    to: 'adviser@university.edu\r\nBcc: evil@example.com',
    subject: 'Chapter 1 — Review Request',
    body: 'Hello Dr. Reyes,\nPlease review the latest draft.',
  });
  const decoded = decodeBase64Url(encoded);
  assert.ok(decoded.includes('To: adviser@university.edu Bcc: evil@example.com'));
  assert.ok(decoded.includes('=?UTF-8?B?'));
  assert.ok(decoded.includes('Hello Dr. Reyes,\r\nPlease review the latest draft.'));
});

test('extractGmailHeader and extractGmailBodyText extract safe plain text', () => {
  assert.equal(
    extractGmailHeader([{ name: 'Subject', value: 'Defense Schedule' }], 'subject'),
    'Defense Schedule',
  );
  const htmlData = Buffer.from('<p>Hello <b>team</b></p><script>alert(1)</script><p>Meet at 2 PM.</p>').toString('base64url');
  const body = extractGmailBodyText({
    mimeType: 'multipart/alternative',
    parts: [{ mimeType: 'text/html', body: { data: htmlData } }],
  });
  assert.equal(body, 'Hello team\nMeet at 2 PM.');
  assert.equal(formatDriveMimeLabel('application/vnd.google-apps.document'), 'Google Doc');
});
