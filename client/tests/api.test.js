import test from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from '../src/services/api.js';

const reply = (status, body) => ({ ok: status < 300, status, json: async () => body });

test('an expired token is refreshed once for many requests, then they are retried', async () => {
  let refreshes = 0;
  let current = 'old';
  const api = createApi(async (url, init) => {
    if (url === '/api/auth/login') return reply(200, { accessToken: 'old', user: {} });
    if (url === '/api/auth/refresh') { refreshes += 1; current = 'new'; return reply(200, { accessToken: 'new', user: {} }); }
    return init.headers.Authorization === 'Bearer new' && current === 'new' ? reply(200, { ok: url }) : reply(401, { error: 'expired' });
  });
  await api.login({});
  const results = await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);
  assert.deepEqual(results.map((r) => r.ok), ['/api/a', '/api/b', '/api/c']);
  assert.equal(refreshes, 1);
});

test('when refresh fails the app is told to sign out', async () => {
  let signedOut = false;
  const api = createApi(async (url) => (url === '/api/auth/login'
    ? reply(200, { accessToken: 't', user: {} }) : reply(401, { error: 'expired' })));
  api.onSignedOut(() => { signedOut = true; });
  await api.login({});
  await assert.rejects(api.get('/memorials'), /expired/);
  assert.equal(signedOut, true);
});

test('server error messages reach the screen', async () => {
  const api = createApi(async () => reply(409, { error: 'Already exists.' }));
  await assert.rejects(api.register({}), { message: 'Already exists.', status: 409 });
});
