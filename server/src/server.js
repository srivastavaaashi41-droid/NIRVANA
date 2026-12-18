import { loadEnv } from './config/env.js';
import { connectDb, getDbStatus } from './config/db.js';
import { createApp } from './app.js';
import { createFileStore } from './services/storage/fileStore.js';
import { createGemini } from './services/ai/gemini.js';
import { createElevenLabs } from './services/voice/elevenlabs.js';
import { createMailer } from './services/email/mailer.js';
import { recoverStale } from './jobs/recoverStale.js';

try {
  const env = loadEnv();
  await connectDb(env.mongoUri);
  await recoverStale();
  const ai = createGemini(env);
  const tts = createElevenLabs(env);
  const mailer = createMailer(env);
  const app = createApp({
    clientOrigin: env.clientOrigin, getDbStatus, config: env, store: createFileStore(env.uploadDir), ai, tts, mailer,
  });
  app.listen(env.port, (error) => {
    if (error) throw error;
    console.log(`API running on http://localhost:${env.port}`);
    console.log(mailer ? `Email: ${mailer.mode}` : 'Email not configured: signup is disabled.');
    console.log(tts ? 'Voice provider configured' : 'No voice provider: browser voice only.');
    console.log(ai ? `AI enabled (${env.llmModel})` : 'No LLM_API_KEY: chat shows matching excerpts only.');
  });
} catch (error) {
  console.error('Startup failed:', error.message);
  process.exit(1);
}
