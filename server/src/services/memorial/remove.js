import {
  Memorial, Permission, MemorySource, MemoryChunk, Conversation, Message,
  VoiceProfile,
} from '../../models/index.js';
import { revokeAll } from '../voice/consent.js';

async function removeConversations(filter) {
  const conversations = await Conversation.find(filter);
  await Message.deleteMany({ conversationId: { $in: conversations.map((c) => c._id) } });
  await Conversation.deleteMany(filter);
}

// Deletes the file, its chunks, and any chat answer that quoted it.
export async function removeSource(source, store, tts) {
  // A voice built from this recording is withdrawn with it.
  await revokeAll({ memorialId: source.memorialId, sampleIds: source._id }, tts);
  await store.remove(source.fileKey);
  await MemoryChunk.deleteMany({ sourceId: source._id });
  await Message.updateMany(
    { 'citations.sourceId': String(source._id) },
    { content: '[Answer removed because a memory it used was deleted.]', citations: [], mode: 'removed' },
  );
  await MemorySource.deleteOne({ _id: source._id });
}

export async function removeMemorial(memorialId, store, tts) {
  // First, so that a provider failure stops the deletion instead of leaving a voice behind.
  await revokeAll({ memorialId }, tts);
  for (const profile of await VoiceProfile.find({ memorialId })) {
    if (profile.consentKey) await store.remove(profile.consentKey);
  }
  await VoiceProfile.deleteMany({ memorialId });
  for (const source of await MemorySource.find({ memorialId })) await removeSource(source, store, tts);
  await removeConversations({ memorialId });
  await Permission.deleteMany({ memorialId });
  await Memorial.deleteOne({ _id: memorialId });
}

export const removeViewerChats = (memorialId, userId) => removeConversations({ memorialId, userId });
