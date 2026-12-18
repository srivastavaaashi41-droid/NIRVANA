import { HttpError } from '../utils/httpError.js';

// Small in-memory limiter. Enough for one server process.
export function rateLimit({ max, windowMs = 60_000 }) {
  const hits = new Map();
  return (req, res, next) => {
    const key = req.userId || req.ip;
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry || entry.reset <= now) {
      if (hits.size > 5000) hits.clear();
      entry = { count: 0, reset: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) return next(new HttpError(429, 'Too many requests. Please wait a minute.'));
    next();
  };
}
