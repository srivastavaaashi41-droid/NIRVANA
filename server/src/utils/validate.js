import { HttpError } from './httpError.js';

// Returns a trimmed string or throws a 400 with a readable message.
export function text(value, label, { min = 0, max = 200 } = {}) {
  if (value !== undefined && value !== null && typeof value !== 'string') {
    throw new HttpError(400, `${label} must be text.`);
  }
  const result = (value || '').trim();
  if (result.length < min) throw new HttpError(400, min === 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`);
  if (result.length > max) throw new HttpError(400, `${label} must be at most ${max} characters.`);
  return result;
}

export function email(value) {
  const result = text(value, 'Email', { min: 1, max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result)) throw new HttpError(400, 'Enter a valid email address.');
  return result;
}
