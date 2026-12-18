import { Conversation, Message, MemoryChunk, MemorySource, isId } from '../models/index.js';
import { answerQuestion } from '../services/chat/answer.js';
import { findMemorialAccess, hasPermission } from '../services/memorial/access.js';
import { text } from '../utils/validate.js';
import { HttpError } from '../utils/httpError.js';

const conversationView = (c) => ({ id: String(c._id), title: c.title, createdAt: c.createdAt });
const messageView = (m) => ({
  id: String(m._id), role: m.role, content: m.content, mode: m.mode,
  citations: (m.citations || []).map(({ label, snippet }) => ({ label, snippet })),
  createdAt: m.createdAt,
});

// A conversation is visible only to its author, and only while they still have access.
async function loadConversation(req) {
  const conversation = isId(req.params.id) ? await Conversation.findById(req.params.id) : null;
  const access = conversation && String(conversation.userId) === req.userId
    ? await findMemorialAccess(String(conversation.memorialId), req.userId)
    : null;
  if (!access) throw new HttpError(404, 'Conversation not found.');
  return { conversation, memorial: access.memorial };
}

async function evidenceChunks(memorialId) {
  const sources = await MemorySource.find({ memorialId, status: 'processed' });
  const names = new Map(sources.map((s) => [String(s._id), s.originalName]));
  const chunks = await MemoryChunk.find({ memorialId, sourceId: { $in: sources.map((s) => s._id) } });
  return chunks.map((c) => ({
    text: c.text,
    embedding: c.embedding,
    sourceId: String(c.sourceId),
    label: `${names.get(String(c.sourceId))}${c.page ? `, page ${c.page}` : `, part ${c.chunkIndex + 1}`}`,
  }));
}

export function conversationController({ ai }) {
  return {
    async list(req, res) {
      const conversations = await Conversation.find({ memorialId: req.memorial._id, userId: req.userId })
        .sort({ createdAt: -1 });
      res.json({ conversations: conversations.map(conversationView) });
    },

    async create(req, res) {
      const conversation = await Conversation.create({
        memorialId: req.memorial._id, userId: req.userId, title: 'New conversation',
      });
      res.status(201).json({ conversation: conversationView(conversation) });
    },

    async messages(req, res) {
      const { conversation } = await loadConversation(req);
      const messages = await Message.find({ conversationId: conversation._id }).sort({ createdAt: 1, _id: 1 });
      res.json({ messages: messages.map(messageView) });
    },

    async send(req, res) {
      const { conversation, memorial } = await loadConversation(req);
      if (!(await hasPermission(memorial._id, 'data'))) {
        throw new HttpError(403, 'The data permission is not active, so chat is paused.');
      }
      const question = text(req.body?.content, 'Question', { min: 1, max: 1000 });
      const history = await Message.find({ conversationId: conversation._id }).sort({ createdAt: 1, _id: 1 });
      const answer = await answerQuestion({
        question, memorial, history, ai, chunks: await evidenceChunks(memorial._id),
      });
      // Saved only after an answer exists, so a failed AI call leaves no half conversation.
      const user = await Message.create({ conversationId: conversation._id, role: 'user', content: question });
      const reply = await Message.create({ conversationId: conversation._id, role: 'assistant', ...answer });
      if (!history.length) {
        conversation.title = question.slice(0, 60);
        await conversation.save();
      }
      res.status(201).json({ messages: [messageView(user), messageView(reply)] });
    },

    async remove(req, res) {
      const { conversation } = await loadConversation(req);
      await Message.deleteMany({ conversationId: conversation._id });
      await Conversation.deleteOne({ _id: conversation._id });
      res.status(204).end();
    },
  };
}
