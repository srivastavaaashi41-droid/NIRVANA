// End-to-end API tests against a real (temporary, in-memory) MongoDB.
// Set TEST_MONGODB_URI to use your own server instead; its name must contain "test".
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDb, getDbStatus } from '../src/config/db.js';
import { createFileStore } from '../src/services/storage/fileStore.js';
import { MemoryChunk, User } from '../src/models/index.js';
import { makePdf } from './helpers.js';

// Captures emails instead of sending them, so tests can read the codes.
const outbox = [];
const mailer = { mode: 'test', send: async (m) => { outbox.push(m); } };
const lastCode = (to) => outbox.filter((m) => m.to === to).at(-1)?.text.match(/\d{6}/)?.[0];

let mongo; let server; let base; let dir;

before(async () => {
  let uri = process.env.TEST_MONGODB_URI;
  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    mongo = await MongoMemoryServer.create();
    uri = mongo.getUri('nirvana_test');
  }
  await connectDb(uri);
  assert.match(mongoose.connection.name, /test/, 'Refusing to erase a database without "test" in its name');
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  dir = await mkdtemp(path.join(os.tmpdir(), 'nirvana-'));
  const config = { jwtSecret: 'test-secret-'.repeat(4), authLimit: 1000, chatLimit: 1000, uploadLimit: 1000 };
  const app = createApp({
    clientOrigin: 'http://localhost:5173', getDbStatus, config, store: createFileStore(dir), ai: null, mailer,
  });
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://localhost:${server.address().port}/api`;
});

after(async () => {
  server?.close();
  await mongoose.disconnect();
  await mongo?.stop();
  if (dir) await rm(dir, { recursive: true, force: true });
});

async function api(method, url, { token, body, file, cookie } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (cookie) headers.Cookie = cookie;
  if (body) headers['Content-Type'] = 'application/json';
  if (file) headers['Content-Type'] = 'application/octet-stream';
  const res = await fetch(base + url, { method, headers, body: file || (body && JSON.stringify(body)) });
  const raw = await res.text();
  return {
    status: res.status,
    body: raw && res.headers.get('content-type')?.includes('json') ? JSON.parse(raw) : raw,
    cookie: res.headers.get('set-cookie')?.split(';')[0],
  };
}

const password = 'a-long-password';
const signUp = (email) => api('POST', '/auth/register', { body: { name: 'Test', email, password } });
// Full signup: register, read the emailed code, confirm.
async function register(email) {
  const first = await signUp(email);
  if (first.status !== 202) return first;
  return api('POST', '/auth/verify-email', { body: { email, password, code: lastCode(email.toLowerCase()) } });
}
const consent = { evidenceType: 'own-material', confirmed: true };

async function waitForSources(token, id) {
  for (let i = 0; i < 100; i += 1) {
    const { body } = await api('GET', `/memorials/${id}/sources`, { token });
    if (body.sources.every((s) => s.status !== 'processing')) return body.sources;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('processing did not finish');
}

test('full journey with access control and deletion', async (t) => {
  let a; let b; let id; let sourceId; let conversationId;

  await t.test('register, duplicate, wrong password, me', async () => {
    a = await register('a@example.com');
    b = await register('b@example.com');
    assert.equal(a.status, 201);
    assert.equal((await register('A@Example.com')).status, 409);
    assert.equal((await register('bad')).status, 400);
    assert.equal((await api('POST', '/auth/login', { body: { email: 'a@example.com', password: 'nope' } })).status, 401);
    assert.equal((await api('GET', '/auth/me', { token: a.body.accessToken })).body.user.email, 'a@example.com');
    assert.equal((await api('GET', '/auth/me', { token: 'bad' })).status, 401);
    assert.notEqual((await User.findOne({ email: 'a@example.com' })).passwordHash, password);
  });

  await t.test('refresh rotates, reuse ends sessions, logout works', async () => {
    const first = await api('POST', '/auth/login', { body: { email: 'a@example.com', password } });
    const second = await api('POST', '/auth/refresh', { cookie: first.cookie });
    assert.equal(second.status, 200);
    assert.notEqual(second.cookie, first.cookie);
    assert.equal((await api('POST', '/auth/refresh', { cookie: first.cookie })).status, 401);
    assert.equal((await api('POST', '/auth/refresh', { cookie: second.cookie })).status, 401);
    const again = await api('POST', '/auth/login', { body: { email: 'a@example.com', password } });
    assert.equal((await api('POST', '/auth/logout', { cookie: again.cookie })).status, 204);
    assert.equal((await api('POST', '/auth/refresh', { cookie: again.cookie })).status, 401);
    a = await api('POST', '/auth/login', { body: { email: 'a@example.com', password } });
  });

  const A = () => a.body.accessToken;
  const B = () => b.body.accessToken;

  await t.test('create needs consent; edit cannot change owner', async () => {
    assert.equal((await api('POST', '/memorials', { token: A(), body: { displayName: 'Meera' } })).status, 400);
    const made = await api('POST', '/memorials', {
      token: A(), body: { displayName: 'Meera', relationship: 'Grandmother', ...consent },
    });
    assert.equal(made.status, 201);
    id = made.body.memorial.id;
    const edited = await api('PATCH', `/memorials/${id}`, {
      token: A(), body: { biography: 'A librarian.', ownerId: '000000000000000000000000' },
    });
    assert.equal(edited.body.memorial.biography, 'A librarian.');
    assert.equal(edited.body.memorial.role, 'owner');
  });

  await t.test('upload TXT and PDF, reject bad files', async () => {
    const up = (name, file) => api('POST', `/memorials/${id}/sources?filename=${name}`, { token: A(), file });
    const txt = await up('stories.txt', Buffer.from('Every Sunday Meera cooked rajma for the family.'));
    assert.equal(txt.status, 202);
    sourceId = txt.body.source.id;
    assert.equal((await up('garden.pdf', makePdf('She grew jasmine in the garden'))).status, 202);
    assert.equal((await up('virus.exe', Buffer.from('x'))).status, 415);
    assert.equal((await up('fake.pdf', Buffer.from('hello'))).status, 415);
    assert.equal((await up('big.txt', Buffer.alloc(2 * 1024 * 1024, 65))).status, 413);
    assert.equal((await up('voice.wav', Buffer.from('RIFF0000WAVEfmt '))).status, 403);
    const sources = await waitForSources(A(), id);
    assert.deepEqual(sources.map((s) => s.status), ['processed', 'processed']);
    assert.equal((await readdir(dir)).length, 2);
  });

  await t.test('corrupt PDF is marked failed', async () => {
    const bad = await api('POST', `/memorials/${id}/sources?filename=bad.pdf`, { token: A(), file: Buffer.from('%PDF-1.4 broken') });
    const sources = await waitForSources(A(), id);
    assert.equal(sources.find((s) => s.id === bad.body.source.id).status, 'failed');
    assert.equal((await api('DELETE', `/sources/${bad.body.source.id}`, { token: A() })).status, 204);
  });

  await t.test('chat cites sources, admits ignorance, keeps history', async () => {
    conversationId = (await api('POST', `/memorials/${id}/conversations`, { token: A() })).body.conversation.id;
    const ask = (content) => api('POST', `/conversations/${conversationId}/messages`, { token: A(), body: { content } });
    const known = await ask('What did she cook on Sunday?');
    assert.match(known.body.messages[1].citations[0].label, /stories\.txt/);
    assert.equal((await ask('What car did she drive?')).body.messages[1].mode, 'unknown');
    assert.equal((await ask('')).status, 400);
    const history = await api('GET', `/conversations/${conversationId}/messages`, { token: A() });
    assert.equal(history.body.messages.length, 4);
  });

  await t.test('account B cannot reach anything of account A', async () => {
    const attempts = [
      ['GET', `/memorials/${id}`], ['PATCH', `/memorials/${id}`], ['DELETE', `/memorials/${id}`],
      ['GET', `/memorials/${id}/sources`], ['GET', `/memorials/${id}/export`],
      ['GET', `/memorials/${id}/conversations`], ['POST', `/memorials/${id}/conversations`],
      ['GET', `/conversations/${conversationId}/messages`], ['DELETE', `/conversations/${conversationId}`],
      ['GET', `/sources/${sourceId}/file`], ['DELETE', `/sources/${sourceId}`], ['POST', `/sources/${sourceId}/process`],
    ];
    for (const [method, url] of attempts) {
      assert.equal((await api(method, url, { token: B() })).status, 404, `${method} ${url}`);
    }
    assert.equal((await api('GET', '/memorials', { token: B() })).body.memorials.length, 0);
    assert.equal((await api('GET', '/memorials/not-an-id', { token: B() })).status, 404);
  });

  await t.test('viewer access can be granted, is limited, and can be revoked', async () => {
    const granted = await api('POST', `/memorials/${id}/viewers`, { token: A(), body: { email: 'b@example.com' } });
    assert.equal(granted.status, 201);
    assert.equal((await api('GET', `/memorials/${id}`, { token: B() })).body.memorial.role, 'viewer');
    assert.equal((await api('DELETE', `/sources/${sourceId}`, { token: B() })).status, 403);
    assert.equal((await api('GET', `/memorials/${id}/export`, { token: B() })).status, 403);
    assert.equal((await api('GET', `/conversations/${conversationId}/messages`, { token: B() })).status, 404);
    await api('DELETE', `/memorials/${id}/viewers/${b.body.user.id}`, { token: A() });
    assert.equal((await api('GET', `/memorials/${id}`, { token: B() })).status, 404);
  });

  await t.test('revoking data permission pauses uploads and chat', async () => {
    await api('DELETE', `/memorials/${id}/permissions/data`, { token: A() });
    const chat = await api('POST', `/conversations/${conversationId}/messages`, { token: A(), body: { content: 'hi' } });
    assert.equal(chat.status, 403);
    const up = await api('POST', `/memorials/${id}/sources?filename=x.txt`, { token: A(), file: Buffer.from('x') });
    assert.equal(up.status, 403);
    await api('POST', `/memorials/${id}/permissions`, { token: A(), body: { scope: 'data', ...consent } });
  });

  await t.test('export, delete source, delete memorial', async () => {
    const out = await api('GET', `/memorials/${id}/export`, { token: A() });
    assert.equal(out.body.sources.length, 2);
    assert.ok(out.body.conversations[0].messages.length);
    assert.equal((await api('DELETE', `/sources/${sourceId}`, { token: A() })).status, 204);
    assert.equal(await MemoryChunk.countDocuments({ sourceId }), 0);
    const history = await api('GET', `/conversations/${conversationId}/messages`, { token: A() });
    assert.doesNotMatch(JSON.stringify(history.body), /rajma for the family/);
    assert.equal((await api('DELETE', `/memorials/${id}`, { token: A() })).status, 204);
    assert.equal(await MemoryChunk.countDocuments({}), 0);
    assert.equal((await readdir(dir)).length, 0);
  });
});

test('with an AI provider: audio is transcribed and answers cite it', async () => {
  const ai = {
    embed: async (texts) => texts.map(() => [1, 0]),
    transcribe: async () => 'Grandfather loved playing the flute at dawn.',
    answer: async (system, prompt) => {
      const number = prompt.match(/\[(\d+)\] \(voice\.wav/)[1];
      return JSON.stringify({ type: 'memory', reply: 'He loved playing the flute.', citations: [Number(number)] });
    },
  };
  const config = { jwtSecret: 'test-secret-'.repeat(4), authLimit: 1000, chatLimit: 1000, uploadLimit: 1000 };
  const aiServer = createApp({ clientOrigin: 'x', getDbStatus, config, store: createFileStore(dir), ai, mailer }).listen(0);
  await new Promise((resolve) => aiServer.once('listening', resolve));
  const original = base;
  base = `http://localhost:${aiServer.address().port}/api`;
  try {
    const user = await register('c@example.com');
    const token = user.body.accessToken;
    const made = await api('POST', '/memorials', { token, body: { displayName: 'Ravi', ...consent } });
    const { id } = made.body.memorial;
    await api('POST', `/memorials/${id}/permissions`, {
      token, body: { scope: 'voice', statement: 'The family agreed in writing.', ...consent },
    });
    await api('POST', `/memorials/${id}/sources?filename=voice.wav`, { token, file: Buffer.from('RIFF0000WAVEfmt ') });
    assert.equal((await waitForSources(token, id))[0].status, 'processed');
    const chat = await api('POST', `/memorials/${id}/conversations`, { token });
    const reply = await api('POST', `/conversations/${chat.body.conversation.id}/messages`, {
      token, body: { content: 'What did he love?' },
    });
    assert.equal(reply.body.messages[1].mode, 'ai');
    assert.match(reply.body.messages[1].citations[0].label, /voice\.wav/);
  } finally {
    base = original;
    aiServer.close();
  }
});
