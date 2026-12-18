import { HttpError } from '../../utils/httpError.js';

const BASE = 'https://api.elevenlabs.io/v1';

// The only file that talks to the voice provider. Returns null when no key is set.
export function createElevenLabs({ elevenLabsKey, ttsModel = 'eleven_multilingual_v2' }, fetchImpl = fetch) {
  if (!elevenLabsKey) return null;

  async function call(path, init) {
    let res;
    try {
      res = await fetchImpl(`${BASE}${path}`, {
        ...init, headers: { 'xi-api-key': elevenLabsKey, ...init.headers }, signal: AbortSignal.timeout(90_000),
      });
    } catch {
      throw new HttpError(502, 'Could not reach the voice service.', { expose: true });
    }
    if (!res.ok && !(init.method === 'DELETE' && res.status === 404)) {
      throw new HttpError(502, `The voice service refused the request (status ${res.status}). Check your key and plan.`, { expose: true });
    }
    return res;
  }

  return {
    async createVoice(name, samples) {
      const form = new FormData();
      form.append('name', name);
      for (const sample of samples) form.append('files', new Blob([sample.buffer]), sample.name);
      const data = await (await call('/voices/add', { method: 'POST', body: form })).json();
      return { voiceId: data.voice_id, needsVerification: Boolean(data.requires_verification) };
    },
    async speak(voiceId, text) {
      const res = await call(`/text-to-speech/${encodeURIComponent(voiceId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, model_id: ttsModel }),
      });
      return Buffer.from(await res.arrayBuffer());
    },
    deleteVoice: (voiceId) => call(`/voices/${encodeURIComponent(voiceId)}`, { method: 'DELETE' }),
  };
}
