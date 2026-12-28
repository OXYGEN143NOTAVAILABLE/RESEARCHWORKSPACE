import assert from 'node:assert/strict';
import test from 'node:test';
import { locateQuote } from '../src/app/utils/paperAnchors.ts';
import { mergeProjectComments } from '../supabase/functions/server/paper-comments.ts';
import { availableProviders, askResearchAssistant } from '../supabase/functions/server/assistant.ts';

test('passages re-anchor only at a known offset or a unique occurrence', () => {
  assert.equal(locateQuote('study and study', 'study', 10), 10);
  assert.equal(locateQuote('study and study', 'study', 2), -1);
  assert.equal(locateQuote('a new study', 'study', 2), 6);
  assert.equal(locateQuote('a new study', 'removed text', 2), -1);
});

test('comments retain their passage and authentic authorship across edits and replies', () => {
  const anchor = { kind: 'pdf', page: 2, version: 1, start: 4 };
  const newThread = { id: 't1', text: 'Consider this', quote: 'the quote', anchor, authorAccountId: 'spoofed', replies: [] };
  const owner = { id: 'owner', name: 'Owner Name' };
  const guest = { id: 'member', name: 'Guest Name' };
  const first = mergeProjectComments(null, { intro: [newThread] }, owner);
  assert.equal(first.intro[0].authorAccountId, 'owner');
  assert.deepEqual(first.intro[0].anchor, anchor);
  assert.equal(first.intro[0].resolved, false);
  const edited = mergeProjectComments(first, { intro: [{ ...newThread, text: 'tampered', quote: '', resolved: true, replies: [{ id: 'r1', text: '@Owner Name Reply', authorAccountId: 'owner' }] }] }, guest);
  assert.equal(edited.intro[0].text, newThread.text);
  assert.equal(edited.intro[0].quote, newThread.quote);
  assert.equal(edited.intro[0].resolved, true);
  assert.equal(edited.intro[0].replies[0].authorAccountId, 'member');
  assert.deepEqual(mergeProjectComments(edited, { intro: [] }, guest), edited);
});

test('only configured AI providers are shown and all three response formats normalize', async t => {
  let config = 'invalid';
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const body = JSON.parse(init.body);
    const prompt = body.messages?.at(-1).content ?? body.contents[0].parts[0].text;
    assert.deepEqual(JSON.parse(prompt), { question: 'Why?', excerpt: 'Reviewed text.' });
    if (url.startsWith('https://api.openai.com/')) return Response.json({ choices: [{ message: { content: ' One ' } }] });
    if (url.startsWith('https://api.anthropic.com/')) return Response.json({ content: [{ type: 'text', text: ' Two ' }] });
    assert.ok(url.startsWith('https://generativelanguage.googleapis.com/'));
    return Response.json({ candidates: [{ content: { parts: [{ text: 'hidden', thought: true }, { text: ' Three ' }] } }] });
  });
  const original = globalThis.Deno;
  globalThis.Deno = { env: { get: () => config } };
  t.after(() => { if (original) globalThis.Deno = original; else delete globalThis.Deno; });
  assert.deepEqual(availableProviders(), []);
  config = JSON.stringify({ openai: 'mock', anthropic: '', other: 'mock' });
  assert.deepEqual(availableProviders(), [{ id: 'openai', label: 'OpenAI' }]);
  assert.equal((await askResearchAssistant('anthropic', 'Why?', '', async () => { throw new Error('not called'); })).status, 400);
  config = JSON.stringify({ openai: 'mock', anthropic: 'mock', gemini: 'mock' });
  for (const [provider, answer] of [['openai', 'One'], ['anthropic', 'Two'], ['gemini', 'Three']]) {
    assert.deepEqual(await askResearchAssistant(provider, ' Why? ', 'Reviewed text.', async () => true), { status: 200, answer });
  }
  assert.equal((await askResearchAssistant('openai', 'Why?', '', async () => false)).status, 429);
});
