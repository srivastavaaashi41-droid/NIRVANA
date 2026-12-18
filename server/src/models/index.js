// All database collections in one place so the data model is easy to read.
import mongoose from 'mongoose';

const { Schema } = mongoose;
const ref = { type: Schema.Types.ObjectId, required: true, index: true };
const string = { type: String, default: '' };
const options = { timestamps: true };

export const isId = (value) => mongoose.isValidObjectId(value);

export const User = mongoose.model('User', new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  emailVerified: { type: Boolean, default: false },
}, options));

export const EmailOtp = mongoose.model('EmailOtp', new Schema({
  email: { type: String, required: true, index: true },
  purpose: { type: String, enum: ['verify', 'reset'], required: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  sentAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, options));

export const RefreshToken = mongoose.model('RefreshToken', new Schema({
  userId: ref,
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, expires: 0 }, // MongoDB removes expired rows
  revokedAt: { type: Date, default: null },
}, options));

export const Memorial = mongoose.model('Memorial', new Schema({
  ownerId: ref,
  viewers: [{ type: Schema.Types.ObjectId }],
  displayName: { type: String, required: true },
  relationship: string,
  biography: string,
  personality: string,
  memories: string,
  importantDetails: string,
  // How the simulation talks. These shape wording only; they are never treated as facts.
  simulatedName: string,
  mode: { type: String, enum: ['companion', 'narrator'], default: 'companion' },
  language: { type: String, enum: ['auto', 'english', 'hinglish', 'hindi'], default: 'auto' },
  tone: { type: String, enum: ['warm', 'playful', 'calm'], default: 'warm' },
  communicationStyle: string,
  personalityPreferences: string,
}, options));

export const Permission = mongoose.model('Permission', new Schema({
  memorialId: ref,
  grantedBy: ref,
  scope: { type: String, enum: ['data', 'voice'], required: true },
  evidenceType: string,
  statement: string,
  status: { type: String, enum: ['active', 'revoked'], default: 'active' },
}, options));

export const MemorySource = mongoose.model('MemorySource', new Schema({
  memorialId: ref,
  uploadedBy: ref,
  fileKey: { type: String, required: true },
  originalName: { type: String, required: true },
  kind: { type: String, enum: ['txt', 'pdf', 'wav', 'mp3', 'ogg', 'flac'], required: true },
  size: Number,
  status: { type: String, enum: ['processing', 'processed', 'failed'], default: 'processing' },
  error: string,
  chunkCount: { type: Number, default: 0 },
}, options));

export const MemoryChunk = mongoose.model('MemoryChunk', new Schema({
  memorialId: ref,
  sourceId: ref,
  text: { type: String, required: true },
  embedding: { type: [Number], default: undefined },
  page: Number,
  chunkIndex: Number,
}, options));

export const Conversation = mongoose.model('Conversation', new Schema({
  memorialId: ref,
  userId: ref,
  title: string,
}, options));

export const Message = mongoose.model('Message', new Schema({
  conversationId: ref,
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true },
  mode: string,
  citations: [{ label: String, snippet: String, sourceId: String }],
}, options));

export const VoiceProfile = mongoose.model('VoiceProfile', new Schema({
  memorialId: ref,
  requestedBy: ref,
  ownerName: { type: String, required: true },
  ownerEmail: { type: String, required: true },
  type: { type: String, enum: ['living', 'estate'], required: true },
  evidence: string,
  sampleIds: [{ type: Schema.Types.ObjectId }],
  tokenHash: { type: String, required: true, unique: true },
  code: { type: String, required: true },
  status: { type: String, enum: ['awaiting_owner', 'pending_review', 'approved', 'creating', 'ready', 'revoked'], default: 'awaiting_owner' },
  consentKey: string,
  consentTranscript: string,
  consentedAt: Date,
  providerVoiceId: string,
}, options));

export const AuditEvent = mongoose.model('AuditEvent', new Schema({
  actorId: ref,
  memorialId: { type: Schema.Types.ObjectId, index: true },
  action: { type: String, required: true },
}, options));
