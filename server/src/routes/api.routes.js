import express, { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { memorialAccess, sourceAccess, requirePermission } from '../middleware/access.js';
import { authController } from '../controllers/auth.controller.js';
import { memorialController } from '../controllers/memorial.controller.js';
import { sourceController } from '../controllers/source.controller.js';
import { conversationController } from '../controllers/conversation.controller.js';
import { voiceController } from '../controllers/voice.controller.js';

// The full list of endpoints. Each line reads: path, checks, handler.
export function apiRoutes({ config, store, ai, tts, mailer }) {
  const router = Router();
  const auth = authController(config, mailer);
  const voice = voiceController({ config, store, ai, tts, mailer });
  const memorials = memorialController({ store, tts });
  const sources = sourceController({ store, ai, tts });
  const chats = conversationController({ ai });

  const signedIn = requireAuth(config);
  const owner = memorialAccess('owner');
  const viewer = memorialAccess('viewer');
  const authLimit = rateLimit({ max: config.authLimit || 20 });
  const chatLimit = rateLimit({ max: config.chatLimit || 20 });
  const uploadLimit = rateLimit({ max: config.uploadLimit || 20 });
  const rawFile = express.raw({ type: 'application/octet-stream', limit: '10mb' });

  router.get('/config', (req, res) => res.json({
    aiConfigured: Boolean(ai),
    emailConfigured: Boolean(mailer),
    voiceCloning: Boolean(tts),
    serverSpeech: Boolean(tts),
  }));

  router.post('/auth/register', authLimit, auth.register);
  router.post('/auth/login', authLimit, auth.login);
  router.post('/auth/verify-email', authLimit, auth.verifyEmail);
  router.post('/auth/resend-code', authLimit, auth.resendCode);
  router.post('/auth/forgot-password', authLimit, auth.forgotPassword);
  router.post('/auth/reset-password', authLimit, auth.resetPassword);

  const needVoice = requirePermission('voice');
  router.post('/memorials/:id/voice/transcribe', signedIn, viewer, needVoice, chatLimit, rawFile, voice.transcribe);
  router.get('/memorials/:id/voice/profiles', signedIn, owner, voice.list);
  router.post('/memorials/:id/voice/profiles', signedIn, owner, needVoice, uploadLimit, voice.request);
  router.post('/memorials/:id/voice/profiles/:voiceId/create', signedIn, owner, needVoice, uploadLimit, voice.create);
  router.delete('/memorials/:id/voice/profiles/:voiceId', signedIn, owner, voice.revoke);
  router.post('/messages/:messageId/speech', signedIn, chatLimit, voice.speech);
  // Used by the voice owner, who may not have an account. The emailed token is the credential.
  router.get('/voice-consent/:token', authLimit, voice.consentDetails);
  router.post('/voice-consent/:token/confirm', authLimit, rawFile, voice.consentConfirm);
  router.post('/voice-consent/:token/revoke', authLimit, voice.consentRevoke);
  router.post('/auth/refresh', auth.refresh);
  router.post('/auth/logout', auth.logout);
  router.post('/auth/logout-all', signedIn, auth.logoutAll);
  router.get('/auth/me', signedIn, auth.me);

  router.get('/memorials', signedIn, memorials.list);
  router.post('/memorials', signedIn, memorials.create);
  router.get('/memorials/:id', signedIn, viewer, memorials.get);
  router.patch('/memorials/:id', signedIn, owner, memorials.update);
  router.delete('/memorials/:id', signedIn, owner, memorials.remove);
  router.post('/memorials/:id/permissions', signedIn, owner, memorials.grant);
  router.delete('/memorials/:id/permissions/:scope', signedIn, owner, memorials.revoke);
  router.post('/memorials/:id/viewers', signedIn, owner, authLimit, memorials.addViewer);
  router.delete('/memorials/:id/viewers/:userId', signedIn, owner, memorials.removeViewer);
  router.get('/memorials/:id/export', signedIn, owner, memorials.exportData);

  router.get('/memorials/:id/sources', signedIn, viewer, sources.list);
  router.post('/memorials/:id/sources', signedIn, owner, requirePermission('data'), uploadLimit, rawFile, sources.upload);
  router.get('/sources/:sourceId/file', signedIn, sourceAccess('owner'), sources.download);
  router.post('/sources/:sourceId/process', signedIn, sourceAccess('owner'), uploadLimit, sources.reprocess);
  router.delete('/sources/:sourceId', signedIn, sourceAccess('owner'), sources.remove);

  router.get('/memorials/:id/conversations', signedIn, viewer, chats.list);
  router.post('/memorials/:id/conversations', signedIn, viewer, chats.create);
  router.get('/conversations/:id/messages', signedIn, chats.messages);
  router.post('/conversations/:id/messages', signedIn, chatLimit, chats.send);
  router.delete('/conversations/:id', signedIn, chats.remove);

  return router;
}
