import { randomInt } from 'node:crypto';
import { VoiceProfile, MemorySource, Memorial, Conversation, Message, isId } from '../models/index.js';
import { createRefreshToken as createToken, hashToken } from '../utils/tokens.js';
import { checkFile, isAudio, AUDIO_MIME } from '../services/ingestion/fileChecks.js';
import { phraseFor, saidPhrase, revokeVoice } from '../services/voice/consent.js';
import { findMemorialAccess, hasPermission } from '../services/memorial/access.js';
import { audit } from '../services/audit.js';
import { email, text } from '../utils/validate.js';
import { HttpError } from '../utils/httpError.js';

const view = (p) => ({
  id: String(p._id), ownerName: p.ownerName, ownerEmail: p.ownerEmail, type: p.type, status: p.status, createdAt: p.createdAt,
});
const unavailable = (message) => new HttpError(503, message, { expose: true });
// A cloned voice must not be used to say money or credential requests, or to parrot the user.
const RISKY = /\b(otp|password|pin|bank|upi|transfer|send money|paise|rupees)\b|₹/i;
function parrots(reply, question) {
  const words = (s) => (s.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).join(' ');
  const parts = words(question).split(' ');
  const said = words(reply);
  return parts.some((_, i) => i + 6 <= parts.length && said.includes(parts.slice(i, i + 6).join(' ')));
}

export function voiceController({ config, store, ai, tts, mailer }) {
  async function ownProfile(req) {
    const profile = isId(req.params.voiceId) ? await VoiceProfile.findById(req.params.voiceId) : null;
    if (!profile || String(profile.memorialId) !== String(req.memorial._id)) throw new HttpError(404, 'Voice request not found.');
    return profile;
  }

  // The link token is only ever emailed to the voice owner, so holding it shows control of that inbox.
  async function byToken(req) {
    const profile = await VoiceProfile.findOne({ tokenHash: hashToken(String(req.params.token)) });
    const memorial = profile && (await Memorial.findById(profile.memorialId));
    if (!memorial) throw new HttpError(404, 'This consent link is not valid.');
    return { profile, memorial };
  }

  return {
    async transcribe(req, res) {
      if (!ai) throw unavailable('Speech-to-text needs LLM_API_KEY on the server.');
      const { kind } = checkFile(req.query.filename, req.body);
      if (!isAudio(kind)) throw new HttpError(415, 'Send an audio recording.');
      res.json({ text: (await ai.transcribe(req.body, AUDIO_MIME[kind])).slice(0, 1000) });
    },

    async list(req, res) {
      const profiles = await VoiceProfile.find({ memorialId: req.memorial._id }).sort({ createdAt: -1 });
      res.json({ profiles: profiles.map(view) });
    },

    async request(req, res) {
      if (!mailer) throw unavailable('Email is not configured, so the voice owner cannot be asked.');
      if (!ai) throw unavailable('Checking spoken consent needs LLM_API_KEY.');
      const body = req.body || {};
      if (!['living', 'estate'].includes(body.type)) throw new HttpError(400, 'Choose living owner or estate.');
      const sampleIds = [...new Set(Array.isArray(body.sampleIds) ? body.sampleIds : [])];
      if (!sampleIds.length || sampleIds.length > 10 || !sampleIds.every(isId)) throw new HttpError(400, 'Choose 1 to 10 recordings.');
      const samples = await MemorySource.find({ _id: { $in: sampleIds }, memorialId: req.memorial._id });
      if (samples.length !== sampleIds.length || !samples.every((s) => isAudio(s.kind))) {
        throw new HttpError(400, 'Samples must be audio files from this memorial.');
      }
      const token = createToken();
      const profile = await VoiceProfile.create({
        memorialId: req.memorial._id,
        requestedBy: req.userId,
        ownerName: text(body.ownerName, "Voice owner's name", { min: 1, max: 80 }),
        ownerEmail: email(body.ownerEmail),
        type: body.type,
        evidence: text(body.evidence, 'Evidence of your authority', { min: body.type === 'estate' ? 20 : 0, max: 1000 }),
        sampleIds,
        tokenHash: hashToken(token),
        code: String(randomInt(1_000_000)).padStart(6, '0'),
      });
      await mailer.send({
        to: profile.ownerEmail,
        subject: 'NIRVANA: permission to create a synthetic voice',
        text: `Hello ${profile.ownerName},\n\nSomeone is asking to create a synthetic AI voice for the memorial "${req.memorial.displayName}".\nNothing happens unless you agree. Read the details, agree or ignore, and withdraw at any time here:\n${config.clientOrigin}/voice-consent/${token}`,
      }).catch(async (error) => { await VoiceProfile.deleteOne({ _id: profile._id }); throw error; });
      await audit(req.userId, 'voice.consent.request', req.memorial._id);
      res.status(201).json({ profile: view(profile) });
    },

    async consentDetails(req, res) {
      const { profile, memorial } = await byToken(req);
      res.json({
        memorialName: memorial.displayName, ownerName: profile.ownerName, type: profile.type,
        status: profile.status, phrase: phraseFor(profile),
      });
    },

    // A tick box is not enough: the owner must speak a phrase with a one-time code.
    async consentConfirm(req, res) {
      const { profile } = await byToken(req);
      if (profile.status !== 'awaiting_owner') throw new HttpError(409, 'This request has already been answered.');
      if (req.query.agree !== 'yes') throw new HttpError(400, 'You must tick that you agree.');
      if (!ai) throw unavailable('Consent cannot be checked right now.');
      const { kind } = checkFile(req.query.filename, req.body);
      if (!isAudio(kind)) throw new HttpError(415, 'Send an audio recording.');
      const transcript = await ai.transcribe(req.body, AUDIO_MIME[kind]);
      if (!saidPhrase(transcript, profile.code)) {
        throw new HttpError(400, 'We did not hear the phrase and code clearly. Please record again.');
      }
      profile.consentKey = await store.save(req.body, kind);
      profile.consentTranscript = transcript.slice(0, 1000);
      profile.consentedAt = new Date();
      // Consent for someone else's voice also needs a human to check the documents.
      profile.status = profile.type === 'living' ? 'approved' : 'pending_review';
      await profile.save();
      res.json({ status: profile.status });
    },

    async consentRevoke(req, res) {
      const { profile } = await byToken(req);
      await revokeVoice(profile, tts);
      res.json({ status: 'revoked' });
    },

    async create(req, res) {
      const profile = await ownProfile(req);
      if (!tts) throw unavailable('Voice cloning needs ELEVENLABS_API_KEY.');
      const claimed = await VoiceProfile.updateOne({ _id: profile._id, status: 'approved' }, { status: 'creating' });
      if (!claimed.matchedCount) throw new HttpError(409, 'The voice owner has not completed consent.');
      try {
        const sources = await MemorySource.find({ _id: { $in: profile.sampleIds }, memorialId: req.memorial._id });
        if (!sources.length) throw new HttpError(400, 'The sample recordings were deleted.');
        const samples = [];
        for (const s of sources) samples.push({ name: s.originalName, buffer: await store.read(s.fileKey) });
        const made = await tts.createVoice(`NIRVANA ${profile._id}`, samples);
        if (made.needsVerification) {
          await tts.deleteVoice(made.voiceId);
          throw new HttpError(409, 'The provider requires its own verification for this voice.');
        }
        // The owner may have withdrawn while the provider was working.
        const saved = await VoiceProfile.updateOne(
          { _id: profile._id, status: 'creating' }, { status: 'ready', providerVoiceId: made.voiceId },
        );
        if (!saved.matchedCount) {
          await tts.deleteVoice(made.voiceId);
          throw new HttpError(409, 'Consent was withdrawn.');
        }
      } catch (error) {
        await VoiceProfile.updateOne({ _id: profile._id, status: 'creating' }, { status: 'approved' });
        throw error;
      }
      await audit(req.userId, 'voice.create', req.memorial._id);
      res.status(201).json({ profile: view(await VoiceProfile.findById(profile._id)) });
    },

    async revoke(req, res) {
      await revokeVoice(await ownProfile(req), tts);
      await audit(req.userId, 'voice.revoke', req.memorial._id);
      res.status(204).end();
    },

    // Only replies already saved by the server can be spoken, never text sent by the browser.
    async speech(req, res) {
      const message = isId(req.params.messageId) ? await Message.findById(req.params.messageId) : null;
      const conversation = message && (await Conversation.findById(message.conversationId));
      const access = conversation && String(conversation.userId) === req.userId
        ? await findMemorialAccess(String(conversation.memorialId), req.userId)
        : null;
      if (!access || message.role !== 'assistant') throw new HttpError(404, 'Message not found.');
      if (!(await hasPermission(access.memorial._id, 'voice'))) throw new HttpError(403, 'Voice permission is not active.');
      if (!tts) throw unavailable('No voice provider is configured.');

      const history = await Message.find({ conversationId: conversation._id }).sort({ createdAt: 1, _id: 1 });
      const question = history[history.findIndex((m) => String(m._id) === String(message._id)) - 1]?.content || '';
      const cloned = await VoiceProfile.findOne({ memorialId: access.memorial._id, status: 'ready' });
      const useClone = cloned && ['ai', 'chat', 'unknown'].includes(message.mode)
        && !RISKY.test(message.content) && !parrots(message.content, question);
      const voiceId = useClone ? cloned.providerVoiceId : config.standardVoiceId;
      if (!voiceId) throw unavailable('No standard voice is configured.');

      const audio = await tts.speak(voiceId, `AI voice. ${message.content.slice(0, 1500)}`);
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Voice-Type', useClone ? 'cloned' : 'standard');
      res.end(audio);
    },
  };
}
