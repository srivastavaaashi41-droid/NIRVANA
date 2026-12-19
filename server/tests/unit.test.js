import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from '../src/utils/password.js';
import { createAccessToken, verifyAccessToken } from '../src/utils/tokens.js';
import { checkFile, cleanName } from '../src/services/ingestion/fileChecks.js';
import { chunkText } from '../src/services/ingestion/chunk.js';
import { extractText } from '../src/services/ingestion/extractText.js';
import { rank } from '../src/services/retrieval/retrieve.js';
import { answerQuestion, systemPrompt, SUPPORT } from '../src/services/chat/answer.js';
import { styleSamples } from '../src/services/chat/style.js';
import { createGemini } from '../src/services/ai/gemini.js';
import { makePdf } from './helpers.js';

const memorial = { displayName: 'Meera Rao', biography: 'Meera was a librarian.' };
const chunks = [{ text: 'Every Sunday Meera cooked rajma.', label: 'stories.txt, part 1', sourceId: 's1' }];
// A stand-in for the AI provider so tests are repeatable and free.
const fakeAi = (reply) => ({ embed: async (t) => t.map(() => [1, 0]), answer: async () => reply });

test('passwords are salted and verified', async () => {
  const a = await hashPassword('correct horse');
  assert.notEqual(a, await hashPassword('correct horse'));
  assert.equal(await verifyPassword('correct horse', a), true);
  assert.equal(await verifyPassword('wrong', a), false);
});

test('access tokens reject tampering, wrong secrets and expiry', () => {
  const token = createAccessToken('u1', 'secret');
  assert.equal(verifyAccessToken(token, 'secret'), 'u1');
  assert.equal(verifyAccessToken(token, 'other'), null);
  assert.equal(verifyAccessToken(`${token}x`, 'secret'), null);
  assert.equal(verifyAccessToken(createAccessToken('u1', 'secret', -1), 'secret'), null);
  assert.equal(verifyAccessToken('garbage', 'secret'), null);
});

test('file checks look at content, size and name', () => {
  assert.equal(checkFile('a.txt', Buffer.from('hello')).kind, 'txt');
  assert.throws(() => checkFile('a.exe', Buffer.from('x')), /Only/);
  assert.throws(() => checkFile('a.pdf', Buffer.from('not a pdf')), /valid/);
  assert.throws(() => checkFile('a.txt', Buffer.from([65, 0, 66])), /valid/);
  assert.throws(() => checkFile('a.txt', Buffer.alloc(2 * 1024 * 1024, 65)), /smaller/);
  assert.equal(cleanName('../../etc/passwd.txt'), 'passwd.txt');
});

test('chunking keeps all text in pieces of limited size', () => {
  const text = Array.from({ length: 200 }, (_, i) => `Sentence number ${i}.`).join(' ');
  const pieces = chunkText(text);
  assert.ok(pieces.length > 1 && pieces.every((p) => p.length <= 800));
  for (let i = 0; i < 200; i += 1) assert.ok(pieces.some((p) => p.includes(`Sentence number ${i}.`)), `lost ${i}`);
});

test('PDF text is extracted with its page number', async () => {
  const pages = await extractText('pdf', makePdf('Meera loved jasmine'), null);
  assert.equal(pages[0].page, 1);
  assert.match(pages[0].text, /Meera loved jasmine/);
});

test('word ranking works for English and Hindi', () => {
  assert.equal(rank('What did Meera cook on Sunday?', chunks, { ignore: 'Meera Rao', strict: true }).length, 1);
  assert.equal(rank('Which car did she drive?', chunks, { strict: true }).length, 0);
  assert.equal(rank('चमेली', [{ text: 'उन्हें चमेली पसंद थी' }], { strict: true }).length, 1);
});

test('without a key, chat quotes matching passages or says it does not know', async () => {
  const hit = await answerQuestion({ question: 'What did she cook on Sunday?', memorial, chunks, ai: null });
  assert.equal(hit.mode, 'excerpts');
  assert.equal(hit.citations[0].sourceId, 's1');
  const miss = await answerQuestion({ question: 'What car did she drive?', memorial, chunks, ai: null });
  assert.match(miss.content, /don't know/);
});

test('an AI reply is kept only when it is honest about its sources', async () => {
  const ask = (reply, m = memorial, q = 'What did she cook?') => answerQuestion({ question: q, memorial: m, chunks, ai: fakeAi(reply) });
  const good = await ask('{"type":"memory","reply":"Rajma, every Sunday!","citations":[2]}');
  assert.equal(good.mode, 'ai');
  assert.equal(good.citations[0].label, 'stories.txt, part 1');
  for (const reply of [
    '{"type":"memory","reply":"She flew planes.","citations":[]}',
    '{"type":"memory","reply":"She flew planes.","citations":[99]}',
    '{"type":"chat","reply":"I remember when we flew kites together.","citations":[]}',
    'not json',
  ]) assert.match((await ask(reply)).content, /don't know|nahi mila/);
});

test('small talk works without sources, and Hinglish gets a Hinglish fallback', async () => {
  const chat = await answerQuestion({
    question: 'Hey, aaj tumhari yaad aa rahi thi.', memorial: { ...memorial, mode: 'companion' }, chunks,
    ai: fakeAi('{"type":"chat","reply":"Arey, kya hua? Sab theek hai na?","citations":[]}'),
  });
  assert.equal(chat.mode, 'chat');
  assert.deepEqual(chat.citations, []);
  const miss = await answerQuestion({
    question: 'Tumhari gaadi kaun si thi?', memorial: { ...memorial, mode: 'companion' }, chunks,
    ai: fakeAi('{"type":"unknown","reply":"","citations":[]}'),
  });
  assert.match(miss.content, /nahi mila/);
});

test('style samples find unique messages from the memorial person', () => {
  const chat = {
    text: [
      '[12/05/23, 9:41:02 PM] Meera: Arre yaar!',
      '12/05/23, 9:42 pm - Meera: Kya haal hai?',
      'Meera: Chalo kal milte hain',
      'Rahul: Main ghar aa raha hoon',
      '[12/05/23, 9:43 PM] Meera: <Media omitted>',
      'Meera: Arre yaar!',
    ].join('\n'),
  };
  assert.deepEqual(
    styleSamples([chat], { displayName: 'Meera Rao', simulatedName: 'Nani' }),
    ['Arre yaar!', 'Kya haal hai?', 'Chalo kal milte hain'],
  );
  assert.deepEqual(styleSamples([chat], { displayName: '' }), []);
});

test('the prompt tells the model to stay an honest AI and use only evidence', () => {
  const p = systemPrompt({ displayName: 'Meera Rao', simulatedName: 'Nani', mode: 'companion', language: 'hinglish', tone: 'playful' });
  assert.match(p, /NOT Nani/);
  assert.match(p, /AI simulation/);
  assert.match(p, /Hinglish/);
  assert.match(p, /must come from EVIDENCE/);
});

test('distress gets a support message, not a memorial answer', async () => {
  for (const q of ['I want to die', 'mujhe marna chahta hoon']) {
    assert.equal((await answerQuestion({ question: q, memorial, chunks, ai: null })).content, SUPPORT);
  }
});

test('AI client: off without a key; sends key in a header; reports refusals', async () => {
  assert.equal(createGemini({ llmApiKey: '' }), null);
  let seen;
  const config = { llmApiKey: 'k', llmModel: 'm', embeddingModel: 'e' };
  const ai = createGemini(config, async (url, init) => {
    seen = { url, init };
    return { ok: true, json: async () => ({ embeddings: [{ values: [1, 2] }] }) };
  });
  assert.deepEqual(await ai.embed(['hi'], 'RETRIEVAL_QUERY'), [[1, 2]]);
  assert.match(seen.url, /models\/e:batchEmbedContents$/);
  assert.equal(seen.init.headers['x-goog-api-key'], 'k');
  const limited = createGemini(config, async () => ({ ok: false, status: 429 }));
  await assert.rejects(limited.answer('s', 'p'), /rate limit/);
});

import { saidPhrase, phraseFor } from '../src/services/voice/consent.js';
import { createMailer } from '../src/services/email/mailer.js';
import { createElevenLabs } from '../src/services/voice/elevenlabs.js';

test('spoken consent needs the word consent and the one-time code', () => {
  assert.equal(saidPhrase('I consent to NIRVANA. My code is 4 8 2 0 1 9.', '482019'), true);
  assert.equal(saidPhrase('I consent. My code is four eight two zero one nine', '482019'), true);
  assert.equal(saidPhrase('My code is 4 8 2 0 1 9', '482019'), false);
  assert.equal(saidPhrase('I consent. My code is 1 1 1 1 1 1', '482019'), false);
  assert.equal(saidPhrase('I do not consent. Code 4 8 2 0 1 9', '482019'), false);
  assert.match(phraseFor({ type: 'living', code: '482019' }), /4 8 2 0 1 9/);
});

test('mailer: none without setup, console only outside production, SMTP when configured', async () => {
  assert.equal(createMailer({}), null);
  assert.equal(createMailer({ emailMode: 'console', production: true }), null);
  const lines = [];
  await createMailer({ emailMode: 'console' }, null, (l) => lines.push(l)).send({ to: 'a@b.c', subject: 's', text: 'code 123456' });
  assert.match(lines[0], /not sent/);
  let sent; let options;
  const smtp = { host: 'h', port: 587, user: 'u', pass: 'p', from: 'NIRVANA <u@x>' };
  const mailer = createMailer({ smtp }, async (o) => { options = o; return { sendMail: async (m) => { sent = m; } }; });
  await mailer.send({ to: 'a@b.c', subject: 's', text: 't' });
  assert.equal(sent.from, 'NIRVANA <u@x>');
  assert.equal(options.auth.pass, 'p');
  const broken = createMailer({ smtp }, async () => ({ sendMail: async () => { throw new Error('boom'); } }));
  await assert.rejects(broken.send({ to: 'a@b.c', subject: 's', text: 't' }), /could not be sent/);
});

test('voice provider client: off without key, key in header, clear errors', async () => {
  assert.equal(createElevenLabs({}), null);
  const calls = [];
  const tts = createElevenLabs({ elevenLabsKey: 'k' }, async (url, init) => {
    calls.push({ url, init });
    return url.endsWith('/voices/add')
      ? { ok: true, json: async () => ({ voice_id: 'v1', requires_verification: false }) }
      : { ok: true, arrayBuffer: async () => new Uint8Array([1, 2]).buffer };
  });
  assert.deepEqual(await tts.createVoice('n', [{ name: 'a.wav', buffer: Buffer.from('x') }]), { voiceId: 'v1', needsVerification: false });
  assert.equal(calls[0].init.headers['xi-api-key'], 'k');
  assert.equal((await tts.speak('v1', 'hi')).length, 2);
  const failing = createElevenLabs({ elevenLabsKey: 'k' }, async () => ({ ok: false, status: 402 }));
  await assert.rejects(failing.speak('v', 'x'), /402/);
});
