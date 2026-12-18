// For the server operator only, after checking the estate documents offline.
//   npm run approve-voice             lists requests waiting for review
//   npm run approve-voice -- <id>     approves one
import mongoose from 'mongoose';
import { loadEnv } from './config/env.js';
import { connectDb } from './config/db.js';
import { VoiceProfile, isId } from './models/index.js';

await connectDb(loadEnv().mongoUri);
const id = process.argv[2];
if (!id) {
  for (const p of await VoiceProfile.find({ status: 'pending_review' })) {
    console.log(`${p._id}  ${p.ownerName} <${p.ownerEmail}>\n  evidence: ${p.evidence}\n  said: ${p.consentTranscript}`);
  }
} else {
  const done = isId(id) && (await VoiceProfile.updateOne({ _id: id, status: 'pending_review' }, { status: 'approved' })).matchedCount;
  console.log(done ? 'Approved.' : 'No request with that id is waiting for review.');
}
await mongoose.disconnect();
