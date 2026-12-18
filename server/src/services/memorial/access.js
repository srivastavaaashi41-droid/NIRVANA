import { Memorial, Permission, isId } from '../../models/index.js';

export async function findMemorialAccess(memorialId, userId) {
  if (!isId(memorialId)) return null;
  const memorial = await Memorial.findById(memorialId);
  if (!memorial) return null;
  if (String(memorial.ownerId) === userId) return { memorial, role: 'owner' };
  if (memorial.viewers.some((id) => String(id) === userId)) return { memorial, role: 'viewer' };
  return null;
}

export async function hasPermission(memorialId, scope) {
  return Boolean(await Permission.findOne({ memorialId, scope, status: 'active' }));
}
