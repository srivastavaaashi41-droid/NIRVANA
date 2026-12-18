import test from 'node:test';
import assert from 'node:assert/strict';
import { loadEnv } from '../src/config/env.js';

const base = { MONGODB_URI: 'mongodb://localhost/nirvana', JWT_ACCESS_SECRET: 'x'.repeat(32) };

test('uses defaults when only the required settings are given', () => {
  const env = loadEnv(base);
  assert.equal(env.port, 5000);
  assert.equal(env.clientOrigin, 'http://localhost:5173');
  assert.equal(env.llmApiKey, '');
});

test('refuses to start without a database address or a strong secret', () => {
  assert.throws(() => loadEnv({}), /MONGODB_URI/);
  assert.throws(() => loadEnv({ ...base, MONGODB_URI: '   ' }), /MONGODB_URI/);
  assert.throws(() => loadEnv({ ...base, JWT_ACCESS_SECRET: 'short' }), /JWT_ACCESS_SECRET/);
});

test('rejects an invalid port', () => {
  for (const PORT of ['abc', '0', '70000', '50.5']) {
    assert.throws(() => loadEnv({ ...base, PORT }), /PORT/);
  }
});
