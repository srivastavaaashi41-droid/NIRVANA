import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { api } from '../../services/api.js';
import { useConversation } from '../chat/useConversation.js';
import Message from '../chat/Message.jsx';
import Waveform from '../../components/Waveform.jsx';
import { useVoice } from './useVoice.js';
import { Alert, Button, EmptyState, TypingIndicator } from '../../components/ui.jsx';

const STATUS = { idle: 'Ready', listening: 'Listening…', transcribing: 'Understanding…', thinking: 'Thinking…', speaking: 'Speaking (AI voice)' };
const VOICE_NOTE = {
  cloned: 'Approved synthetic voice, created with the voice owner’s consent.',
  standard: 'Standard synthetic voice. Not the person’s voice.',
  browser: 'Your browser’s standard voice. Not the person’s voice.',
};

function VoiceRoom({ memorial }) {
  const chat = useConversation(memorial.id);
  const [config, setConfig] = useState(null);
  const [typed, setTyped] = useState('');
  useEffect(() => { api.get('/config').then(setConfig).catch(() => setConfig({})); }, []);
  if (!config) return null;
  return <Room memorial={memorial} chat={chat} config={config} typed={typed} setTyped={setTyped} />;
}

function Room({ memorial, chat, config, typed, setTyped }) {
  const ask = async (text) => {
    voice.setState('thinking');
    const reply = await chat.send(text);
    voice.setState('idle');
    if (reply) await voice.speak(reply);
  };
  const voice = useVoice({ config, lang: memorial.language === 'hindi' ? 'hi-IN' : 'en-IN', onHeard: (t) => ask(t) });
  voice.ref.current.memorialId = memorial.id;
  const listening = voice.state === 'listening';
  const busy = ['transcribing', 'thinking'].includes(voice.state);
  const lastReply = [...chat.messages].reverse().find((m) => m.role === 'assistant');

  return (
    <div className="space-y-4">
      <div className="glass glow rounded-3xl p-6 text-center">
        <p className="text-sm uppercase tracking-[0.3em] text-gold">{STATUS[voice.state]}</p>
        <Waveform level={voice.level} active={listening || voice.state === 'speaking'} />
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={listening ? voice.stopListening : voice.startListening} disabled={busy}
            aria-pressed={listening} aria-label={listening ? 'Stop and send' : 'Start talking'}
            className={`h-20 w-20 rounded-full text-sm font-medium text-white transition active:scale-95 disabled:opacity-50 ${listening ? 'animate-pulse bg-red-600' : 'bg-gradient-to-br from-violet-600 to-fuchsia-600 glow'}`}>
            {listening ? 'Send' : 'Talk'}
          </button>
          <Button variant="secondary" onClick={voice.toggleMute} aria-pressed={voice.muted}>{voice.muted ? 'Unmute replies' : 'Mute replies'}</Button>
          <Button variant="secondary" onClick={voice.togglePause} disabled={voice.state !== 'speaking' && !voice.paused}>{voice.paused ? 'Play' : 'Pause'}</Button>
          <Button variant="secondary" onClick={() => lastReply && voice.speak(lastReply)} disabled={!lastReply || voice.muted}>Replay</Button>
        </div>
        {busy && <div className="mt-4"><TypingIndicator /></div>}
        <p className="mt-4 text-xs text-violet-200/60">
          {voice.voiceType ? VOICE_NOTE[voice.voiceType] : 'AI-generated memorial simulation. Speaking again interrupts the reply.'}
        </p>
        {!config.aiConfigured && <p className="mt-1 text-xs text-violet-200/60">No AI key on the server: your browser listens instead (Chrome or Edge) and replies are saved passages.</p>}
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = typed.trim(); if (t) { setTyped(''); ask(t); } }}>
        <input aria-label="Type instead" className="min-w-0 flex-1 rounded-full border border-violet-300/20 bg-white/5 px-4 py-2 text-sm" value={typed} maxLength={1000}
          onChange={(e) => setTyped(e.target.value)} placeholder="Or type here…" />
        <Button type="submit" disabled={!typed.trim() || busy}>Send</Button>
      </form>
      <Alert>{voice.error || chat.error}</Alert>
      <section aria-label="Voice conversation history" className="max-h-[40vh] space-y-3 overflow-y-auto" aria-live="polite">
        {chat.messages.map((m) => <Message key={m.id} message={m} />)}
      </section>
    </div>
  );
}

export default function Voice() {
  const { memorial } = useOutletContext();
  if (!memorial.permissions.voice) {
    return (
      <EmptyState title="Voice is off">
        {memorial.role === 'owner'
          ? <Link className="text-violet-200 underline" to={`/memorials/${memorial.id}/settings`}>Grant voice permission in Settings</Link>
          : 'The owner has not enabled voice features.'}
      </EmptyState>
    );
  }
  return <VoiceRoom memorial={memorial} />;
}