import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverRoot = fileURLToPath(new URL('../../', import.meta.url));

// Reads settings once and fails early with a clear message.
export function loadEnv(source = process.env) {
  const mongoUri = source.MONGODB_URI?.trim();
  if (!mongoUri) {
    throw new Error('Missing MONGODB_URI. Copy server/.env.example to server/.env and fill it in.');
  }

  const port = Number(source.PORT || 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT must be a number between 1 and 65535, got "${source.PORT}".`);
  }

  const jwtSecret = source.JWT_ACCESS_SECRET?.trim() || '';
  if (jwtSecret.length < 32) {
    throw new Error('JWT_ACCESS_SECRET must be at least 32 characters. See server/.env.example.');
  }

  return {
    port,
    mongoUri,
    jwtSecret,
    clientOrigin: source.CLIENT_ORIGIN?.trim() || 'http://localhost:5173',
    production: source.NODE_ENV === 'production',
    uploadDir: path.resolve(serverRoot, source.UPLOAD_DIR?.trim() || 'uploads'),
    llmApiKey: source.LLM_API_KEY?.trim() || '',
    llmModel: source.LLM_MODEL?.trim() || 'gemini-3.1-flash-lite',
    embeddingModel: source.EMBEDDING_MODEL?.trim() || 'gemini-embedding-001',
    emailMode: source.EMAIL_MODE?.trim() || '',
    smtp: {
      host: source.SMTP_HOST?.trim() || '',
      port: Number(source.SMTP_PORT || 587),
      user: source.SMTP_USER?.trim() || '',
      pass: source.SMTP_PASS?.trim() || '',
      from: source.EMAIL_FROM?.trim() || '',
    },
    elevenLabsKey: source.ELEVENLABS_API_KEY?.trim() || '',
    ttsModel: source.ELEVENLABS_MODEL?.trim() || 'eleven_multilingual_v2',
    standardVoiceId: source.ELEVENLABS_STANDARD_VOICE_ID?.trim() || '',
  };
}
