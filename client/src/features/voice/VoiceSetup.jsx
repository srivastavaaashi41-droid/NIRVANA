import { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api.js';
import { Alert, Button, Card, Field, Select } from '../../components/ui.jsx';

const STATUS = {
  awaiting_owner: 'Waiting for the voice owner', pending_review: 'Consent recorded, awaiting review',
  approved: 'Approved, ready to create', creating: 'Creating…', ready: 'Cloned voice active', revoked: 'Withdrawn',
};

// Owner-only. Cloning needs: provider key, email, and the voice owner's spoken consent.
export default function VoiceSetup({ memorial, config }) {
  const [profiles, setProfiles] = useState([]);
  const [samples, setSamples] = useState([]);
  const [form, setForm] = useState({ type: 'living', ownerName: '', ownerEmail: '', evidence: '', sampleIds: [] });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    setProfiles((await api.get(`/memorials/${memorial.id}/voice/profiles`)).profiles);
    const { sources } = await api.get(`/memorials/${memorial.id}/sources`);
    setSamples(sources.filter((s) => ['wav', 'mp3', 'ogg', 'flac'].includes(s.kind)));
  }, [memorial.id]);
  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);

  const run = async (action, message) => {
    setError(''); setNotice('');
    try { await action(); setNotice(message); await load(); } catch (e) { setError(e.message); }
  };
  const toggle = (id) => setForm({ ...form, sampleIds: form.sampleIds.includes(id) ? form.sampleIds.filter((x) => x !== id) : [...form.sampleIds, id] });
  const missing = !config.voiceCloning ? 'Voice cloning is off: the server has no ELEVENLABS_API_KEY.' : !config.emailConfigured ? 'Email is not configured on the server.' : !config.aiConfigured ? 'Consent checking needs LLM_API_KEY.' : '';

  return (
    <Card className="space-y-4">
      <h2 className="text-3xl text-violet-50">Cloned voice (optional)</h2>
      <p className="text-sm text-violet-200/70">
        Uploading a recording is never consent. The voice owner receives an email link and must say a phrase with a one-time code.
        Without a cloned voice, replies use a clearly labelled standard voice.
      </p>
      <Alert>{missing}</Alert>
      <Alert>{error}</Alert>
      <Alert tone="success">{notice}</Alert>
      {profiles.map((p) => (
        <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/5 p-3 text-sm">
          <span>{p.ownerName} ({p.type}) · <em>{STATUS[p.status]}</em></span>
          <span className="flex gap-2">
            {p.status === 'approved' && <Button onClick={() => run(() => api.post(`/memorials/${memorial.id}/voice/profiles/${p.id}/create`), 'Voice created.')}>Create voice</Button>}
            {p.status !== 'revoked' && <Button variant="danger" onClick={() => run(() => api.del(`/memorials/${memorial.id}/voice/profiles/${p.id}`), 'Withdrawn.')}>Withdraw</Button>}
          </span>
        </div>
      ))}
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => api.post(`/memorials/${memorial.id}/voice/profiles`, form), 'Consent request emailed.'); }}>
        <Select label="Whose voice is it?" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
          <option value="living">A living person who will consent themselves</option>
          <option value="estate">A person who has died (I am their authorised representative)</option>
        </Select>
        <Field label="Voice owner's name" value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} required />
        <Field label="Email of the person who consents" type="email" value={form.ownerEmail} onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })} required />
        {form.type === 'estate' && <Field label="Your authority (reviewed by the operator)" textarea minLength={20} value={form.evidence} onChange={(e) => setForm({ ...form, evidence: e.target.value })} required />}
        <fieldset className="text-sm">
          <legend className="mb-1 font-medium">Recordings to learn from</legend>
          {samples.length === 0 && <p className="text-violet-200/60">Upload audio in Memories first.</p>}
          {samples.map((s) => (
            <label key={s.id} className="flex gap-2"><input type="checkbox" checked={form.sampleIds.includes(s.id)} onChange={() => toggle(s.id)} /> {s.name}</label>
          ))}
        </fieldset>
        <Button type="submit" disabled={Boolean(missing) || !form.sampleIds.length}>Email the consent request</Button>
      </form>
    </Card>
  );
}
