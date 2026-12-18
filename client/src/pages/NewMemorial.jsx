import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import MemorialForm from '../features/memorials/MemorialForm.jsx';
import Consent, { emptyConsent } from '../features/memorials/Consent.jsx';
import { Card } from '../components/ui.jsx';

export default function NewMemorial() {
  const navigate = useNavigate();
  const [consent, setConsent] = useState(emptyConsent);
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <Card>
        <h1 className="text-3xl text-violet-50">Create a memorial</h1>
        <p className="mb-6 text-sm text-violet-200/60">Private to you unless you choose to share it.</p>
        <MemorialForm submitLabel="Create memorial" onSubmit={async (form) => {
          const { memorial } = await api.post('/memorials', { ...form, ...consent });
          navigate(`/memorials/${memorial.id}/memories`);
        }}>
          <Consent scope="data" value={consent} onChange={setConsent} />
        </MemorialForm>
      </Card>
    </div>
  );
}
