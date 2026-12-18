import { useState } from 'react';
import { Alert, Button, Field, Select } from '../../components/ui.jsx';

const FIELDS = [
  ['displayName', "Person's name", { required: true, maxLength: 80 }],
  ['relationship', 'Your relationship', { maxLength: 80, placeholder: 'e.g. Grandmother' }],
  ['biography', 'Biography', { textarea: true, maxLength: 4000 }],
  ['personality', 'Personality', { textarea: true, maxLength: 2000 }],
  ['memories', 'Memories', { textarea: true, maxLength: 6000 }],
  ['importantDetails', 'Important details', { textarea: true, maxLength: 4000 }],
];
const STYLE_FIELDS = [
  ['simulatedName', 'Name they go by in chat', { maxLength: 40, placeholder: 'e.g. Nani' }],
  ['communicationStyle', 'Communication style', { maxLength: 500, placeholder: 'e.g. short sentences, calls me beta' }],
  ['personalityPreferences', 'Personality preferences', { maxLength: 500, placeholder: 'e.g. gentle humour' }],
];
const CHOICES = { mode: 'companion', language: 'auto', tone: 'warm' };

export default function MemorialForm({ initial = {}, submitLabel, onSubmit, children }) {
  const [form, setForm] = useState(() => ({ ...CHOICES, ...Object.fromEntries([...FIELDS, ...STYLE_FIELDS].map(([key]) => [key, initial[key] || ''])), ...Object.fromEntries(Object.keys(CHOICES).map((k) => [k, initial[k] || CHOICES[k]])) }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSubmit(form);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {FIELDS.map(([key, label, props]) => (
        <Field key={key} label={label} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
      ))}
      <fieldset className="space-y-4 rounded-xl border border-violet-300/20 p-4">
        <legend className="px-2 text-sm text-gold">Conversation style</legend>
        <p className="text-xs text-violet-200/60">Shapes how it talks. It is never used as a source of facts, and the AI always says it is a simulation.</p>
        {STYLE_FIELDS.map(([key, label, props]) => (
          <Field key={key} label={label} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
        ))}
        <Select label="Chat mode" value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}>
          <option value="companion">Companion: talks like them, always as an AI</option>
          <option value="narrator">Narrator: speaks about them in the third person</option>
        </Select>
        <Select label="Language" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}>
          <option value="auto">Match my language</option><option value="english">English</option>
          <option value="hinglish">Hinglish</option><option value="hindi">Hindi (Devanagari)</option>
        </Select>
        <Select label="Tone" value={form.tone} onChange={(e) => setForm({ ...form, tone: e.target.value })}>
          <option value="warm">Warm</option><option value="playful">Playful</option><option value="calm">Calm</option>
        </Select>
      </fieldset>
      {children}
      <Alert>{error}</Alert>
      <Button type="submit" disabled={busy}>{busy ? 'Saving…' : submitLabel}</Button>
    </form>
  );
}
