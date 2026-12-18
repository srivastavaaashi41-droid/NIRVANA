// Creates a demo account with a FICTIONAL memorial. Safe to run again.
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { loadEnv } from './config/env.js';
import { connectDb } from './config/db.js';
import { User, Memorial, Permission, MemorySource } from './models/index.js';
import { hashPassword } from './utils/password.js';
import { createFileStore } from './services/storage/fileStore.js';
import { createGemini } from './services/ai/gemini.js';
import { processSource } from './services/ingestion/processSource.js';
import { removeMemorial } from './services/memorial/remove.js';

const STORY = `Every Sunday Meera cooked rajma and rice for the whole family, and she always saved the first bowl for the neighbour's children.

In 1998 the family travelled to Shimla by the toy train. Meera sang old film songs all the way up the hill.

She kept a small jasmine plant on the kitchen window and watered it before making her morning tea.`;

const env = loadEnv();
const store = createFileStore(env.uploadDir);
await connectDb(env.mongoUri);

const email = (process.env.DEMO_EMAIL || 'demo@example.com').toLowerCase();
const password = process.env.DEMO_PASSWORD || randomBytes(9).toString('base64url');
if (password.length < 8) throw new Error('DEMO_PASSWORD must be at least 8 characters.');

const passwordHash = await hashPassword(password);
let user = await User.findOne({ email });
if (user) {
  await User.updateOne({ _id: user._id }, { passwordHash, emailVerified: true });
  for (const m of await Memorial.find({ ownerId: user._id, displayName: 'Meera Rao (fictional)' })) {
    await removeMemorial(m._id, store);
  }
} else {
  user = await User.create({ name: 'Demo User', email, passwordHash, emailVerified: true });
}

const memorial = await Memorial.create({
  ownerId: user._id,
  displayName: 'Meera Rao (fictional)',
  relationship: 'Grandmother',
  biography: 'Meera was a school librarian in Kanpur for thirty years.',
  personality: 'Patient, funny and very fond of riddles.',
});
await Permission.create({
  memorialId: memorial._id, grantedBy: user._id, scope: 'data', evidenceType: 'own-material', statement: 'Invented demo data.',
});
const fileKey = await store.save(Buffer.from(STORY), 'txt');
const source = await MemorySource.create({
  memorialId: memorial._id, uploadedBy: user._id, fileKey, originalName: 'family-stories.txt', kind: 'txt', size: STORY.length,
});
await processSource(source, { store, ai: createGemini(env) });

console.log(`Demo account ready\n  email:    ${email}\n  password: ${password}`);
await mongoose.disconnect();
