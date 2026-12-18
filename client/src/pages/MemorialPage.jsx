import { useEffect, useState } from 'react';
import { NavLink, Outlet, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import { Alert, Loading } from '../components/ui.jsx';

const tab = ({ isActive }) =>
  `whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium ${isActive ? 'bg-violet-600 text-white' : 'text-violet-200 hover:bg-white/5'}`;

// Loads one memorial and shares it with the tabs below.
export default function MemorialPage() {
  const { id } = useParams();
  const [memorial, setMemorial] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setMemorial(null);
    setError('');
    api.get(`/memorials/${id}`).then((d) => setMemorial(d.memorial)).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <div className="mx-auto max-w-xl p-8"><Alert>{error}</Alert></div>;
  if (!memorial) return <Loading />;
  const owner = memorial.role === 'owner';

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-4xl text-violet-50">{memorial.displayName}</h1>
      <p className="text-sm text-violet-200/60">{memorial.relationship}{owner ? '' : ' · shared with you'}</p>
      <nav className="mt-4 flex gap-1 overflow-x-auto pb-2">
        <NavLink to={`/memorials/${id}`} end className={tab}>Profile</NavLink>
        <NavLink to={`/memorials/${id}/memories`} className={tab}>Memories</NavLink>
        <NavLink to={`/memorials/${id}/chat`} className={tab}>Chat</NavLink>
        <NavLink to={`/memorials/${id}/voice`} className={tab}>Voice</NavLink>
        {owner && <NavLink to={`/memorials/${id}/settings`} className={tab}>Settings</NavLink>}
      </nav>
      <div className="mt-4">
        <Outlet context={{ memorial, setMemorial }} />
      </div>
    </div>
  );
}
