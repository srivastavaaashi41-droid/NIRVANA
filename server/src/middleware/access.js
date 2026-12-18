import { findMemorialAccess, hasPermission } from '../services/memorial/access.js';
import { MemorySource } from '../models/index.js';
import { HttpError } from '../utils/httpError.js';
import { isId } from '../models/index.js';

async function check(req, memorialId, needed) {
  const access = await findMemorialAccess(memorialId, req.userId);
  // 404 (not 403) so strangers cannot discover which ids exist.
  if (!access) throw new HttpError(404, 'Memorial not found.');
  if (needed === 'owner' && access.role !== 'owner') {
    throw new HttpError(403, 'Only the owner can do that.');
  }
  req.memorial = access.memorial;
  req.role = access.role;
}

export const memorialAccess = (needed = 'viewer') => async (req, res, next) => {
  await check(req, req.params.id, needed);
  next();
};

export const sourceAccess = (needed = 'owner') => async (req, res, next) => {
  const source = isId(req.params.sourceId) ? await MemorySource.findById(req.params.sourceId) : null;
  if (!source) throw new HttpError(404, 'Source not found.');
  await check(req, String(source.memorialId), 'viewer').catch(() => {
    throw new HttpError(404, 'Source not found.');
  });
  if (needed === 'owner' && req.role !== 'owner') throw new HttpError(403, 'Only the owner can do that.');
  req.source = source;
  next();
};

export const requirePermission = (scope) => async (req, res, next) => {
  if (!(await hasPermission(req.memorial._id, scope))) {
    throw new HttpError(403, `The ${scope} permission for this memorial is not active. Grant it in Settings.`);
  }
  next();
};
