// Email verification, password reset and the voice consent workflow, against a real (or stand-in) database.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDb, getDbStatus } from '../src/config/db.js';
import { createFileStore } from '../src/services/storage/fileStore.js';
import { EmailOtp, User, VoiceProfile } from '../src/models/index.js';

let mongo; let server; let base; let dir;
const outbox = [];
const mailer = { mode: 'test', send: async (m) => { outbox.push(m); } };
const code = (to) => outbox.filter((m) => m.to === to).at(-1)?.text.match(/\d{6}/)?.[0];
const cloned = [];
const deleted = [];
let transcript = 'I consent. My code is CODE.';
const ai = {
  embed: async (t) => t.map(() => [1, 0]),
  transcribe: async () => transcript,
  answer: async () => JSON.stringify({ type: 'chat', reply: 'Arey, kya hua?', citations: [] }),
};
const tts = {
  createVoice: async (name, samples) => { cloned.push(samples.length); return { voiceId: 'voice-1', needsVerification: false }; },
  speak: async (voiceId) => Buffer.from(`audio:${voiceId}`),
  deleteVoice: async (id) => { deleted.push(id); },
};

before(async () => {
  let uri = process.env.TEST_MONGODB_URI;
  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    mongo = await MongoMemoryServer.create();
    uri = mongo.getUri('nirvana_test2');
  }
  await connectDb(uri);
  assert.match(mongoose.connection.name, /test/);
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  dir = await mkdtemp(path.join(os.tmpdir(), 'nirvana-v-'));
  const config = { jwtSecret: 'test-secret-'.repeat(4), authLimit: 1000, chatLimit: 1000, uploadLimit: 1000, clientOrigin: 'http://localhost:5173', standardVoiceId: 'standard-1' };
  server = createApp({ clientOrigin: 'x', getDbStatus, config, store: createFileStore(dir), ai, tts, mailer }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => { server?.close(); await mongoose.disconnect(); await mongo?.stop(); if (dir) await rm(dir, { recursive: true, force: true }); });

async function api(method, url, { token, body, file, cookie } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;
  if (body) headers['Content-Type'] = 'application/json';
  if (file) headers['Content-Type'] = 'application/octet-stream';
  const res = await fetch(base + url, { method, headers, body: file || (body && JSON.stringify(body)) });
  const raw = await res.text();
  return { status: res.status, headers: res.headers, body: raw && res.headers.get('content-type')?.includes('json') ? JSON.parse(raw) : raw };
}
const pw = 'a-long-password';
const consent = { evidenceType: 'own-material', confirmed: true };
const wav = Buffer.from('RIFF0000WAVEfmt ');

test('email verification: account is inactive until the code is confirmed', async (t) => {
  const email = 'new@example.com';
  await t.test('register sends a code and gives no session', async () => {
    const r = await api('POST', '/auth/register', { body: { name: 'N', email, password: pw } });
    assert.equal(r.status, 202);
    assert.equal(r.body.accessToken, undefined);
    assert.match(code(email), /^\d{6}$/);
    assert.equal((await User.findOne({ email })).emailVerified, false);
  });
  await t.test('unverified login is blocked and cannot reach protected routes', async () => {
    const r = await api('POST', '/auth/login', { body: { email, password: pw } });
    assert.equal(r.status, 403);
    assert.equal(r.body.code, 'EMAIL_NOT_VERIFIED');
    assert.equal(r.body.accessToken, undefined);
  });
  await t.test('resend is limited by a cooldown that does not leak or break the flow', async () => {
    const before = outbox.length;
    const r = await api('POST', '/auth/resend-code', { body: { email } });
    assert.equal(r.status, 200);
    assert.equal(outbox.length, before); // too soon: no second email
    await EmailOtp.updateOne({ email, purpose: 'verify' }, { sentAt: new Date(Date.now() - 61_000) });
    await api('POST', '/auth/resend-code', { body: { email } });
    assert.equal(outbox.length, before + 1);
  });
  await t.test('wrong code, wrong password and too many tries are refused', async () => {
    const good = code(email);
    const wrong = good === '000000' ? '111111' : '000000';
    assert.equal((await api('POST', '/auth/verify-email', { body: { email, password: pw, code: wrong } })).status, 400);
    assert.equal((await api('POST', '/auth/verify-email', { body: { email, password: 'other-password', code: good } })).status, 400);
    for (let i = 0; i < 5; i += 1) await api('POST', '/auth/verify-email', { body: { email, password: pw, code: wrong } });
    assert.equal((await api('POST', '/auth/verify-email', { body: { email, password: pw, code: good } })).status, 429);
  });
  await t.test('an expired code is refused; a fresh one activates the account once', async () => {
    await EmailOtp.updateOne({ email, purpose: 'verify' }, { expiresAt: new Date(Date.now() - 1000), sentAt: new Date(Date.now() - 120_000) });
    assert.equal((await api('POST', '/auth/verify-email', { body: { email, password: pw, code: code(email) } })).status, 400);
    await api('POST', '/auth/resend-code', { body: { email } });
    const ok = await api('POST', '/auth/verify-email', { body: { email, password: pw, code: code(email) } });
    assert.equal(ok.status, 201);
    assert.equal((await api('GET', '/memorials', { token: ok.body.accessToken })).status, 200);
    assert.equal((await api('POST', '/auth/verify-email', { body: { email, password: pw, code: code(email) } })).status, 400);
    assert.equal((await api('POST', '/auth/login', { body: { email, password: pw } })).status, 200);
  });
  await t.test('registering a verified email again is refused', async () => {
    assert.equal((await api('POST', '/auth/register', { body: { name: 'N', email, password: pw } })).status, 409);
  });
});

test('password reset by email code ends old sessions', async () => {
  const email = 'new@example.com';
  const old = await api('POST', '/auth/login', { body: { email, password: pw } });
  const cookie = old.headers.get('set-cookie').split(';')[0];
  const unknown = await api('POST', '/auth/forgot-password', { body: { email: 'nobody@example.com' } });
  assert.equal(unknown.status, 200); // same answer, so accounts are not revealed
  assert.equal(code('nobody@example.com'), undefined);
  await EmailOtp.deleteMany({ email, purpose: 'reset' });
  await api('POST', '/auth/forgot-password', { body: { email } });
  await new Promise((r) => setTimeout(r, 50));
  assert.equal((await api('POST', '/auth/reset-password', { body: { email, code: '000000', password: 'brand-new-pass' } })).status, 400);
  const reset = await api('POST', '/auth/reset-password', { body: { email, code: code(email), password: 'brand-new-pass' } });
  assert.equal(reset.status, 204);
  assert.equal((await api('POST', '/auth/login', { body: { email, password: pw } })).status, 401);
  assert.equal((await api('POST', '/auth/login', { body: { email, password: 'brand-new-pass' } })).status, 200);
  assert.equal((await api('POST', '/auth/refresh', { cookie })).status, 401);
});

test('voice cloning needs real consent from the voice owner', async (t) => {
  const email = 'voice@example.com';
  await api('POST', '/auth/register', { body: { name: 'V', email, password: pw } });
  const { body: { accessToken: token } } = await api('POST', '/auth/verify-email', { body: { email, password: pw, code: code(email) } });
  const id = (await api('POST', '/memorials', { token, body: { displayName: 'Ravi', mode: 'companion', language: 'hinglish', tone: 'playful', simulatedName: 'Papa', ...consent } })).body.memorial.id;
  let sampleId; let link; let profileId;

  await t.test('personality settings are saved and validated', async () => {
    const got = (await api('GET', `/memorials/${id}`, { token })).body.memorial;
    assert.deepEqual([got.simulatedName, got.language, got.tone, got.mode], ['Papa', 'hinglish', 'playful', 'companion']);
    assert.equal((await api('PATCH', `/memorials/${id}`, { token, body: { tone: 'angry' } })).status, 400);
  });
  await t.test('audio upload and voice features need the voice permission', async () => {
    assert.equal((await api('POST', `/memorials/${id}/sources?filename=a.wav`, { token, file: wav })).status, 403);
    assert.equal((await api('POST', `/memorials/${id}/permissions`, { token, body: { scope: 'voice', statement: 'Family agreed in writing.', ...consent } })).status, 201);
    const up = await api('POST', `/memorials/${id}/sources?filename=a.wav`, { token, file: wav });
    assert.equal(up.status, 202);
    sampleId = up.body.source.id;
    const flac = await api('POST', `/memorials/${id}/sources?filename=b.flac`, { token, file: Buffer.from('fLaC0000') });
    assert.equal(flac.status, 202);
    await new Promise((r) => setTimeout(r, 200));
  });
  await t.test('a recording alone cannot create a voice', async () => {
    const asked = await api('POST', `/memorials/${id}/voice/profiles`, { token, body: { type: 'living', ownerName: 'Ravi', ownerEmail: 'ravi@example.com', sampleIds: [sampleId] } });
    assert.equal(asked.status, 201);
    profileId = asked.body.profile.id;
    link = outbox.at(-1).text.match(/voice-consent\/(\S+)/)[1];
    assert.equal((await api('POST', `/memorials/${id}/voice/profiles/${profileId}/create`, { token })).status, 409);
    assert.equal(cloned.length, 0);
  });
  await t.test('the owner link shows a phrase; a wrong phrase or tick-less answer is refused', async () => {
    const details = await api('GET', `/voice-consent/${link}`);
    assert.match(details.body.phrase, /consent/);
    assert.equal((await api('GET', '/voice-consent/not-a-real-token')).status, 404);
    transcript = 'Hello there';
    assert.equal((await api('POST', `/voice-consent/${link}/confirm?agree=yes&filename=c.wav`, { file: wav })).status, 400);
    transcript = `I consent. My code is ${(await VoiceProfile.findById(profileId)).code}.`;
    assert.equal((await api('POST', `/voice-consent/${link}/confirm?filename=c.wav`, { file: wav })).status, 400);
    assert.equal(cloned.length, 0);
  });
  await t.test('spoken consent approves; cloning then works and speech uses the cloned voice', async () => {
    assert.equal((await api('POST', `/voice-consent/${link}/confirm?agree=yes&filename=c.wav`, { file: wav })).body.status, 'approved');
    assert.equal((await api('POST', `/memorials/${id}/voice/profiles/${profileId}/create`, { token })).status, 201);
    assert.equal(cloned.length, 1);
    const chat = (await api('POST', `/memorials/${id}/conversations`, { token })).body.conversation.id;
    const reply = (await api('POST', `/conversations/${chat}/messages`, { token, body: { content: 'Hey, aaj tumhari yaad aa rahi thi.' } })).body.messages[1];
    assert.equal(reply.mode, 'chat');
    const speech = await api('POST', `/messages/${reply.id}/speech`, { token });
    assert.equal(speech.headers.get('x-voice-type'), 'cloned');
    assert.equal(speech.body, 'audio:voice-1');
  });
  await t.test('another account cannot speak or manage this voice', async () => {
    await api('POST', '/auth/register', { body: { name: 'X', email: 'x@example.com', password: pw } });
    const x = (await api('POST', '/auth/verify-email', { body: { email: 'x@example.com', password: pw, code: code('x@example.com') } })).body.accessToken;
    assert.equal((await api('DELETE', `/memorials/${id}/voice/profiles/${profileId}`, { token: x })).status, 404);
    assert.equal((await api('POST', `/memorials/${id}/voice/profiles`, { token: x, body: {} })).status, 404);
  });
  await t.test('the voice owner can withdraw consent, which deletes the cloned voice', async () => {
    assert.equal((await api('POST', `/voice-consent/${link}/revoke`)).body.status, 'revoked');
    assert.deepEqual(deleted, ['voice-1']);
    const chat = (await api('POST', `/memorials/${id}/conversations`, { token })).body.conversation.id;
    const reply = (await api('POST', `/conversations/${chat}/messages`, { token, body: { content: 'hello' } })).body.messages[1];
    assert.equal((await api('POST', `/messages/${reply.id}/speech`, { token })).headers.get('x-voice-type'), 'standard');
  });
  await t.test('revoking the voice permission or deleting the memorial also removes cloned voices', async () => {
    const again = await api('POST', `/memorials/${id}/voice/profiles`, { token, body: { type: 'living', ownerName: 'Ravi', ownerEmail: 'ravi@example.com', sampleIds: [sampleId] } });
    const link2 = outbox.at(-1).text.match(/voice-consent\/(\S+)/)[1];
    transcript = `I consent. My code is ${(await VoiceProfile.findById(again.body.profile.id)).code}.`;
    await api('POST', `/voice-consent/${link2}/confirm?agree=yes&filename=c.wav`, { file: wav });
    await api('POST', `/memorials/${id}/voice/profiles/${again.body.profile.id}/create`, { token });
    await api('DELETE', `/memorials/${id}/permissions/voice`, { token });
    assert.equal(deleted.length, 2);
    assert.equal((await api('POST', `/memorials/${id}/voice/profiles`, { token, body: {} })).status, 403);
    assert.equal((await api('DELETE', `/memorials/${id}`, { token })).status, 204);
    assert.equal(await VoiceProfile.countDocuments({}), 0);
  });
});
