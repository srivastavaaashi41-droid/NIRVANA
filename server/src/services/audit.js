import { AuditEvent } from '../models/index.js';

// Records who did what. Never store secrets or memory text here.
export const audit = (actorId, action, memorialId) => AuditEvent.create({ actorId, action, memorialId });
