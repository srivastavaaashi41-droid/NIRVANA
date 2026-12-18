import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const sign = (data, secret) => createHmac('sha256', secret).update(data).digest('base64url');
const HEADER = encode({ alg: 'HS256', typ: 'JWT' });

// Short-lived access token in standard JWT (HS256) format.
export function createAccessToken(userId, secret, ttlSeconds = 15 * 60) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${HEADER}.${encode({ sub: userId, iat: now, exp: now + ttlSeconds })}`;
  return `${body}.${sign(body, secret)}`;
}

// Returns the user id, or null if the token is altered or expired.
export function verifyAccessToken(token, secret) {
  const [header, payload, signature, extra] = String(token).split('.');
  if (header !== HEADER || !payload || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(`${header}.${payload}`, secret));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  const { sub, exp } = JSON.parse(Buffer.from(payload, 'base64url'));
  return exp > Date.now() / 1000 ? sub : null;
}

export const createRefreshToken = () => randomBytes(48).toString('base64url');
// Only the hash is stored, so a database leak does not expose usable sessions.
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');
