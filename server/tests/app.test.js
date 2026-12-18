import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

async function request(dbStatus, path) {
  const app = createApp({ clientOrigin: 'http://localhost:5173', getDbStatus: () => dbStatus });
  const server = app.listen(0); // 0 = any free port
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const res = await fetch(`http://localhost:${server.address().port}${path}`);
    return { status: res.status, body: await res.json() };
  } finally {
    server.close();
  }
}

test('health is ok when the database is connected', async () => {
  const res = await request('connected', '/api/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: 'ok', database: 'connected' });
});

test('health reports 503 when the database is down', async () => {
  const res = await request('disconnected', '/api/health');
  assert.equal(res.status, 503);
});

test('unknown routes return a JSON 404', async () => {
  const res = await request('connected', '/api/nope');
  assert.equal(res.status, 404);
  assert.equal(res.body.error, 'Route not found');
});
