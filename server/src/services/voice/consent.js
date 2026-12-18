import { VoiceProfile } from '../../models/index.js';
import { HttpError } from '../../utils/httpError.js';

export const phraseFor = (profile) => {
  const digits = profile.code.split('').join(' ');
  return profile.type === 'living'
    ? `I consent to NIRVANA creating a synthetic copy of my voice. My code is ${digits}.`
    : `I am authorised to consent to a synthetic copy of this voice, and I consent. My code is ${digits}.`;
};

const WORDS = { zero: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };

// Speech-to-text may write digits as numbers or as words.
export function saidPhrase(transcript, code) {
  const lower = String(transcript).toLowerCase();
  const digits = (lower.match(/\d|\b[a-z]+\b/g) || [])
    .map((t) => (/\d/.test(t) ? t : WORDS[t])).filter((t) => t !== undefined).join('');
  const refused = /\b(do not|don't|never|not) consent\b/.test(lower);
  return !refused && /\bconsent\b/.test(lower) && digits.includes(code);
}

// Removes the cloned voice at the provider. If that fails, we say so and keep the record.
export async function revokeVoice(profile, tts) {
  if (profile.providerVoiceId) {
    if (!tts) throw new HttpError(503, 'Add ELEVENLABS_API_KEY so the cloned voice can be deleted first.', { expose: true });
    await tts.deleteVoice(profile.providerVoiceId);
  }
  await VoiceProfile.updateOne({ _id: profile._id }, { status: 'revoked', providerVoiceId: '' });
}

export async function revokeAll(filter, tts) {
  for (const profile of await VoiceProfile.find(filter)) {
    if (profile.status !== 'revoked') await revokeVoice(profile, tts);
  }
}
