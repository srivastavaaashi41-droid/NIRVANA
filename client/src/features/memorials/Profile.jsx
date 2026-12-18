import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api } from '../../services/api.js';
import MemorialForm from './MemorialForm.jsx';
import { Button, Card, EmptyState } from '../../components/ui.jsx';

const SECTIONS = [['biography', 'Biography'], ['personality', 'Personality'], ['memories', 'Memories'], ['importantDetails', 'Important details']];

export default function Profile() {
  const { memorial, setMemorial } = useOutletContext();
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <Card>
        <MemorialForm initial={memorial} submitLabel="Save changes" onSubmit={async (form) => {
          setMemorial((await api.patch(`/memorials/${memorial.id}`, form)).memorial);
          setEditing(false);
        }} />
        <Button variant="secondary" className="mt-3" onClick={() => setEditing(false)}>Cancel</Button>
      </Card>
    );
  }

  const filled = SECTIONS.filter(([key]) => memorial[key]);
  return (
    <div className="space-y-4">
      {filled.length === 0 && <EmptyState title="Nothing written yet">Add a biography or a favourite memory.</EmptyState>}
      {filled.map(([key, label]) => (
        <Card key={key}>
          <h2 className="text-2xl text-violet-50">{label}</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{memorial[key]}</p>
        </Card>
      ))}
      {memorial.role === 'owner' && <Button onClick={() => setEditing(true)}>Edit profile</Button>}
    </div>
  );
}
