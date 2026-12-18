import { text } from '../utils/validate.js';
import { HttpError } from '../utils/httpError.js';

const FIELDS = {
  displayName: ['Name', { min: 1, max: 80 }],
  relationship: ['Relationship', { max: 80 }],
  biography: ['Biography', { max: 4000 }],
  personality: ['Personality', { max: 2000 }],
  memories: ['Memories', { max: 6000 }],
  importantDetails: ['Important details', { max: 4000 }],
  simulatedName: ['Name they go by', { max: 40 }],
  communicationStyle: ['Communication style', { max: 500 }],
  personalityPreferences: ['Personality preferences', { max: 500 }],
};

const CHOICES = {
  mode: ['companion', 'narrator'],
  language: ['auto', 'english', 'hinglish', 'hindi'],
  tone: ['warm', 'playful', 'calm'],
};

// Only these fields can be set, so a request cannot change ownerId or viewers.
export function memorialFields(body = {}, { partial = false } = {}) {
  const result = {};
  for (const [key, [label, rules]] of Object.entries(FIELDS)) {
    if (partial && body[key] === undefined) continue;
    result[key] = text(body[key], label, rules);
  }
  for (const [key, allowed] of Object.entries(CHOICES)) {
    if (body[key] === undefined) continue;
    if (!allowed.includes(body[key])) throw new HttpError(400, `${key} must be one of: ${allowed.join(', ')}.`);
    result[key] = body[key];
  }
  return result;
}

export const EVIDENCE = ['own-material', 'family-consent', 'legal-representative'];

export function permissionFields(body = {}) {
  const { scope, evidenceType } = body;
  if (!['data', 'voice'].includes(scope)) throw new HttpError(400, 'Scope must be data or voice.');
  if (!EVIDENCE.includes(evidenceType)) throw new HttpError(400, 'Choose how you are authorised.');
  if (body.confirmed !== true) throw new HttpError(400, 'You must confirm that you are authorised.');
  return {
    scope,
    evidenceType,
    statement: text(body.statement, 'Statement', { min: scope === 'voice' ? 10 : 0, max: 1000 }),
  };
}
