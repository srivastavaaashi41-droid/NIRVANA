import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../features/auth/AuthContext.jsx';
import { Alert, Card, EmptyState, Loading, buttonClass } from '../components/ui.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  const [memorials, setMemorials] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/memorials').then((d) => setMemorials(d.memorials)).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl text-violet-50">Your memorial spaces</h1>
          <p className="text-sm text-violet-200/60">Signed in as {user.name}</p>
        </div>
        <Link to="/memorials/new" className={buttonClass()}>New memorial</Link>
      </div>
      <div className="mt-6">
        <Alert>{error}</Alert>
        {!memorials && !error && <Loading />}
        {memorials?.length === 0 && <EmptyState title="No memorials yet">Create your first one to begin.</EmptyState>}
        <div className="grid gap-4 sm:grid-cols-2">
          {memorials?.map((m) => (
            <Link key={m.id} to={`/memorials/${m.id}`} className="block">
              <Card className="h-full hover:border-violet-300/30">
                <h2 className="text-2xl text-violet-50">{m.displayName}</h2>
                <p className="text-sm text-violet-200/60">{m.relationship}</p>
                <p className="mt-3 text-xs text-violet-200/60">
                  {m.sourceCount} memory file(s){m.processing ? ` · ${m.processing} processing` : ''}
                  {m.role === 'viewer' ? ' · shared with you' : ''}
                </p>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
