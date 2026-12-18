import { useEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api } from '../../services/api.js';
import { useConversation } from './useConversation.js';
import Message from './Message.jsx';
import { Alert, Button, EmptyState, Loading, TypingIndicator } from '../../components/ui.jsx';

export default function Chat() {
  const { memorial } = useOutletContext();
  const chat = useConversation(memorial.id);
  const [draft, setDraft] = useState('');
  const [aiConfigured, setAiConfigured] = useState(true);
  const end = useRef(null);

  useEffect(() => { api.get('/config').then((c) => setAiConfigured(c.aiConfigured)).catch(() => {}); }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [chat.messages]);

  async function submit(e) {
    e.preventDefault();
    const content = draft.trim();
    if (content && (await chat.send(content))) setDraft('');
  }

  return (
    <div className="space-y-3">
      {!aiConfigured && (
        <p className="rounded-xl bg-white/5 p-3 text-sm">No AI key is set on the server, so replies show matching passages only (no natural conversation).</p>
      )}
      <div className="flex flex-wrap gap-2">
        <select aria-label="Conversation" className="min-w-0 flex-1 rounded-full border border-violet-300/20 bg-night px-3 py-2 text-sm"
          value={chat.activeId || ''} disabled={chat.sending} onChange={(e) => chat.open(e.target.value || null)}>
          <option value="">New conversation</option>
          {chat.conversations.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        {chat.activeId && (
          <Button variant="danger" onClick={() => window.confirm('Delete this conversation?') && chat.remove()}>Delete</Button>
        )}
      </div>
      <div className="h-[50vh] space-y-3 overflow-y-auto rounded-2xl border border-violet-300/20 bg-white/[0.03] p-4" aria-live="polite">
        {chat.loading && <Loading />}
        {!chat.loading && !chat.messages.length && (
          <EmptyState title="Start a conversation">Try “Hey, aaj tumhari yaad aa rahi thi” or “What did {memorial.displayName} enjoy doing?”</EmptyState>
        )}
        {chat.messages.map((m) => <Message key={m.id} message={m} />)}
        {chat.sending && <TypingIndicator label="Looking through the memories" />}
        <div ref={end} />
      </div>
      <Alert>{chat.error}</Alert>
      <form onSubmit={submit} className="flex gap-2">
        <input aria-label="Your question" className="min-w-0 flex-1 rounded-full border border-violet-300/20 bg-white/5 px-4 py-2 text-sm"
          value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={1000} placeholder="Say hello, or ask about their life…" />
        <Button type="submit" disabled={chat.sending || !draft.trim()}>Send</Button>
      </form>
      <p className="text-xs text-violet-200/60">You can close this at any time. Talking with people who knew them can help too.</p>
    </div>
  );
}
