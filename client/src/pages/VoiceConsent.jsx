import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { Alert, Button, Card, Loading } from '../components/ui.jsx';
import { recordingToWav } from '../utils/wav.js';

// Opened by the voice owner from an emailed link. No account is needed.
export default function VoiceConsent() {
  const { token } = useParams();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [agree, setAgree] = useState(false);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const recorder = useRef(null);

  const call = (method, path, body) => fetch(`/api/voice-consent/${token}${path}`, { method, body })
    .then(async (r) => { const d = await r.json().catch(() => null); if (!r.ok) throw new Error(d?.error || 'Something went wrong.'); return d; });

  useEffect(() => { call('GET', '').then(setInfo).catch((e) => setError(e.message)); }, [token]);

  async function start() {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      const r = new MediaRecorder(stream);
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setBusy(true);
        try {
          const blob = await recordingToWav(new Blob(chunks, { type: r.mimeType }));
          const res = await fetch(`/api/voice-consent/${token}/confirm?agree=yes&filename=consent.wav`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: blob });
          const d = await res.json().catch(() => null);
          if (!res.ok) throw new Error(d?.error || 'Upload failed.');
          setDone(d.status === 'approved' ? 'Thank you. Your consent was recorded.' : 'Thank you. Your consent was recorded and will be reviewed before any voice is created.');
        } catch (e) { setError(e.message); }
        setBusy(false);
      };
      recorder.current = r;
      r.start();
      setRecording(true);
    } catch { setError('Microphone access was blocked.'); }
  }
  const stop = () => { recorder.current?.stop(); setRecording(false); };

  async function withdraw() {
    setBusy(true);
    try { await call('POST', '/revoke'); setDone('Consent withdrawn. Any synthetic voice has been deleted.'); } catch (e) { setError(e.message); }
    setBusy(false);
  }

  if (!info && !error) return <Loading />;
  return (
    <div className="page-in mx-auto max-w-lg px-4 py-12">
      <Card className="glow space-y-4">
        <h1 className="text-4xl text-violet-50">Voice permission</h1>
        {info && (
          <>
            <p className="text-sm text-violet-200/80">
              Hello {info.ownerName}. Someone has asked NIRVANA to create a synthetic AI voice for the memorial “{info.memorialName}”
              {info.type === 'estate' ? ', using the voice of a person who has died. You are being asked as their authorised representative.' : ', using your voice.'}
            </p>
            <p className="text-sm text-violet-200/80">The voice would be labelled as AI. You can withdraw at any time from this page, which deletes it. If you did not expect this, close the page.</p>
            {info.status === 'awaiting_owner' && !done && (
              <>
                <label className="flex gap-2 text-sm"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I understand and I agree.</label>
                <p className="rounded-xl bg-white/5 p-3 text-sm">Please press record and say clearly:<br /><strong className="text-gold">“{info.phrase}”</strong></p>
                <Button onClick={recording ? stop : start} disabled={!agree || busy}>{recording ? 'Stop and send' : busy ? 'Checking…' : 'Record my consent'}</Button>
              </>
            )}
            {info.status !== 'awaiting_owner' && info.status !== 'revoked' && !done && <p className="text-sm">Consent is recorded.</p>}
            {info.status !== 'revoked' && !done?.includes('withdrawn') && <Button variant="danger" onClick={withdraw} disabled={busy}>Withdraw consent and delete the voice</Button>}
            {info.status === 'revoked' && <p className="text-sm">This permission has been withdrawn.</p>}
          </>
        )}
        <Alert>{error}</Alert>
        <Alert tone="success">{done}</Alert>
      </Card>
    </div>
  );
}
