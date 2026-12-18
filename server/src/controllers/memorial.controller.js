import { Memorial, Permission, MemorySource, MemoryChunk, Conversation, Message, User, isId } from '../models/index.js';
import { memorialFields, permissionFields } from '../validators/memorial.js';
import { removeMemorial, removeViewerChats } from '../services/memorial/remove.js';
import { revokeAll } from '../services/voice/consent.js';
import { audit } from '../services/audit.js';
import { email } from '../utils/validate.js';
import { HttpError } from '../utils/httpError.js';

const view = (m, userId) => ({
  id: String(m._id),
  role: String(m.ownerId) === userId ? 'owner' : 'viewer',
  displayName: m.displayName,
  relationship: m.relationship,
  biography: m.biography,
  personality: m.personality,
  memories: m.memories,
  importantDetails: m.importantDetails,
  simulatedName: m.simulatedName,
  mode: m.mode,
  language: m.language,
  tone: m.tone,
  communicationStyle: m.communicationStyle,
  personalityPreferences: m.personalityPreferences,
  createdAt: m.createdAt,
});

async function fullView(memorial, userId) {
  const result = view(memorial, userId);
  const permissions = await Permission.find({ memorialId: memorial._id });
  result.permissions = { data: false, voice: false };
  for (const p of permissions) result.permissions[p.scope] = p.status === 'active';
  if (result.role === 'owner') {
    const users = await User.find({ _id: { $in: memorial.viewers } });
    result.viewers = users.map((u) => ({ id: String(u._id), name: u.name, email: u.email }));
  }
  return result;
}

export function memorialController({ store, tts }) {
  return {
    async list(req, res) {
      const memorials = await Memorial.find({ $or: [{ ownerId: req.userId }, { viewers: req.userId }] })
        .sort({ createdAt: -1 });
      const result = [];
      for (const m of memorials) {
        const sources = await MemorySource.find({ memorialId: m._id });
        result.push({
          ...view(m, req.userId),
          sourceCount: sources.length,
          processing: sources.filter((s) => s.status === 'processing').length,
        });
      }
      res.json({ memorials: result });
    },

    async create(req, res) {
      const fields = memorialFields(req.body);
      // Creating a memorial needs an explicit data-use confirmation.
      const permission = permissionFields({ ...req.body, scope: 'data' });
      const memorial = await Memorial.create({ ...fields, ownerId: req.userId });
      await Permission.create({ ...permission, memorialId: memorial._id, grantedBy: req.userId });
      await audit(req.userId, 'memorial.create', memorial._id);
      res.status(201).json({ memorial: await fullView(memorial, req.userId) });
    },

    async get(req, res) {
      res.json({ memorial: await fullView(req.memorial, req.userId) });
    },

    async update(req, res) {
      Object.assign(req.memorial, memorialFields(req.body, { partial: true }));
      await req.memorial.save();
      res.json({ memorial: await fullView(req.memorial, req.userId) });
    },

    async remove(req, res) {
      await removeMemorial(req.memorial._id, store, tts);
      await audit(req.userId, 'memorial.delete', req.memorial._id);
      res.status(204).end();
    },

    async grant(req, res) {
      const fields = permissionFields(req.body);
      const filter = { memorialId: req.memorial._id, scope: fields.scope };
      await Permission.deleteMany(filter);
      await Permission.create({ ...fields, ...filter, grantedBy: req.userId });
      await audit(req.userId, `permission.grant.${fields.scope}`, req.memorial._id);
      res.status(201).json({ memorial: await fullView(req.memorial, req.userId) });
    },

    async revoke(req, res) {
      const { scope } = req.params;
      if (!['data', 'voice'].includes(scope)) throw new HttpError(404, 'Unknown permission.');
      await Permission.updateMany({ memorialId: req.memorial._id, scope }, { status: 'revoked' });
      // Both permissions cover the recordings, so either one withdraws a cloned voice.
      await revokeAll({ memorialId: req.memorial._id }, tts);
      await audit(req.userId, `permission.revoke.${scope}`, req.memorial._id);
      res.json({ memorial: await fullView(req.memorial, req.userId) });
    },

    async addViewer(req, res) {
      const user = await User.findOne({ email: email(req.body?.email), emailVerified: true });
      if (!user) throw new HttpError(404, 'No verified account uses that email. Ask them to register first.');
      const id = String(user._id);
      if (id === req.userId) throw new HttpError(400, 'You already own this memorial.');
      if (!req.memorial.viewers.some((v) => String(v) === id)) req.memorial.viewers.push(user._id);
      await req.memorial.save();
      await audit(req.userId, 'access.grant', req.memorial._id);
      res.status(201).json({ memorial: await fullView(req.memorial, req.userId) });
    },

    async removeViewer(req, res) {
      const { userId } = req.params;
      if (!isId(userId)) throw new HttpError(404, 'Viewer not found.');
      req.memorial.viewers = req.memorial.viewers.filter((v) => String(v) !== userId);
      await req.memorial.save();
      await removeViewerChats(req.memorial._id, userId);
      await audit(req.userId, 'access.revoke', req.memorial._id);
      res.json({ memorial: await fullView(req.memorial, req.userId) });
    },

    async exportData(req, res) {
      const memorialId = req.memorial._id;
      const sources = await MemorySource.find({ memorialId });
      const conversations = await Conversation.find({ memorialId, userId: req.userId });
      const data = {
        exportedAt: new Date().toISOString(),
        notice: 'AI-generated memorial simulation — not the real person.',
        memorial: await fullView(req.memorial, req.userId),
        permissions: (await Permission.find({ memorialId })).map((p) => ({
          scope: p.scope, status: p.status, evidenceType: p.evidenceType, statement: p.statement, at: p.createdAt,
        })),
        sources: [],
        conversations: [],
      };
      for (const s of sources) {
        const chunks = await MemoryChunk.find({ sourceId: s._id }).sort({ chunkIndex: 1 });
        data.sources.push({
          id: String(s._id), name: s.originalName, status: s.status,
          extractedPassages: chunks.map((c) => c.text),
        });
      }
      for (const c of conversations) {
        const messages = await Message.find({ conversationId: c._id }).sort({ createdAt: 1, _id: 1 });
        data.conversations.push({
          title: c.title,
          messages: messages.map((m) => ({ role: m.role, content: m.content, citations: m.citations, at: m.createdAt })),
        });
      }
      await audit(req.userId, 'memorial.export', memorialId);
      res.setHeader('Content-Disposition', 'attachment; filename="nirvana-export.json"');
      res.json(data);
    },
  };
}
