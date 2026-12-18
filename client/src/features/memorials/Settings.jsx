import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useOutletContext } from 'react-router-dom';
import { api } from '../../services/api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import Consent, { emptyConsent } from './Consent.jsx';
import { Alert, Button, Card, Field } from '../../components/ui.jsx';
import MemorialForm from './MemorialForm.jsx';
import VoiceSetup from '../voice/VoiceSetup.jsx';

function PermissionCard({ scope, title, about, memorial, run }) {
  const [consent, setConsent] = useState(emptyConsent);
  const [statement, setStatement] = useState('');
  const active = memorial.permissions[scope];
  return (
    <Card>
      <h2 className="text-2xl text-violet-50">{title}: {active ? 'active' : 'off'}</h2>
      <p className="mb-3 text-sm text-violet-200/70">{about}</p>
      {active ? (
        <Button variant="danger" onClick={() => run(() => api.del(`/memorials/${memorial.id}/permissions/${scope}`), 'Permission revoked.')}>
          Revoke
        </Button>
      ) : (
        <form className="space-y-3" onSubmit={(e) => {
          e.preventDefault();
          run(() => api.post(`/memorials/${memorial.id}/permissions`, { scope, statement, ...consent }), 'Permission granted.');
        }}>
          {scope === 'voice' && (
            <Field label="Describe the consent you have" textarea required minLength={10} maxLength={1000}
              value={statement} onChange={(e) => setStatement(e.target.value)} />
          )}
          <Consent scope={scope} value={consent} onChange={setConsent} />
          <Button type="submit" disabled={!consent.confirmed}>Grant permission</Button>
        </form>
      )}
    </Card>
  );
}

export default function Settings() {
  const { memorial, setMemorial } = useOutletContext();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [email, setEmail] = useState('');
  const [config, setConfig] = useState({});
  useEffect(() => { api.get('/config').then(setConfig).catch(() => {}); }, []);

  if (memorial.role !== 'owner') return <Navigate to={`/memorials/${memorial.id}`} replace />;

  async function run(action, message) {
    setError('');
    setNotice('');
    try {
      const data = await action();
      if (data?.memorial) setMemorial(data.memorial);
      setNotice(message);
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="space-y-4">
      <Alert>{error}</Alert>
      <Alert tone="success">{notice}</Alert>
      <PermissionCard scope="data" title="Data use" about="Needed for uploads and chat." memorial={memorial} run={run} />
      <PermissionCard scope="voice" title="Voice features" about="Needed for audio uploads, push-to-talk and spoken replies." memorial={memorial} run={run} />

      <Card>
        <h2 className="mb-4 text-3xl text-violet-50">Personality and conversation</h2>
        <MemorialForm initial={memorial} submitLabel="Save" onSubmit={async (form) => { setMemorial((await api.patch(`/memorials/${memorial.id}`, form)).memorial); setNotice('Saved.'); }} />
      </Card>
      {memorial.permissions.voice && <VoiceSetup memorial={memorial} config={config} />}

      <Card>
        <h2 className="text-2xl text-violet-50">Sharing</h2>
        <p className="mb-3 text-sm text-violet-200/70">
          Viewers can read the profile, ask questions and see quoted passages. They cannot upload, edit, export or delete.
        </p>
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => {
          e.preventDefault();
          run(() => api.post(`/memorials/${memorial.id}/viewers`, { email }), 'Access granted.').then(() => setEmail(''));
        }}>
          <div className="min-w-0 flex-1"><Field label="Viewer's account email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <Button type="submit">Add viewer</Button>
        </form>
        <ul className="mt-3 space-y-2">
          {memorial.viewers.map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="break-all">{v.name} ({v.email})</span>
              <Button variant="danger" onClick={() => run(() => api.del(`/memorials/${memorial.id}/viewers/${v.id}`), 'Access revoked.')}>Revoke</Button>
            </li>
          ))}
          {!memorial.viewers.length && <li className="text-sm text-violet-200/60">Only you can see this memorial.</li>}
        </ul>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-2xl text-violet-50">Your data</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => run(() => api.download(`/memorials/${memorial.id}/export`, 'nirvana-export.json'), 'Export downloaded.')}>
            Export (JSON)
          </Button>
          <Button variant="secondary" onClick={() => logout(true).catch((e) => setError(e.message))}>Sign out on all devices</Button>
          <Button variant="danger" onClick={() => {
            if (!window.confirm(`Permanently delete ${memorial.displayName}, all files and all chats?`)) return;
            run(async () => { await api.del(`/memorials/${memorial.id}`); navigate('/dashboard'); }, '');
          }}>
            Delete memorial
          </Button>
        </div>
      </Card>
    </div>
  );
}
