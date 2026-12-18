import { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api.js';

// Conversation list, history and sending. Used by both Chat and Voice.
export function useConversation(memorialId) {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const open = useCallback(async (id) => {
    setError('');
    setActiveId(id);
    setMessages([]);
    if (!id) return;
    setLoading(true);
    try {
      setMessages((await api.get(`/conversations/${id}/messages`)).messages);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    api.get(`/memorials/${memorialId}/conversations`)
      .then(async (d) => {
        setConversations(d.conversations);
        if (d.conversations[0]) await open(d.conversations[0].id);
        setLoading(false);
      })
      .catch((e) => { setError(e.message); setLoading(false); });
  }, [memorialId, open]);

  async function send(content) {
    setError('');
    setSending(true);
    try {
      let id = activeId;
      if (!id) {
        id = (await api.post(`/memorials/${memorialId}/conversations`)).conversation.id;
        setActiveId(id);
      }
      const { messages: added } = await api.post(`/conversations/${id}/messages`, { content });
      setMessages((current) => [...current, ...added]);
      setConversations((await api.get(`/memorials/${memorialId}/conversations`)).conversations);
      return added[1];
    } catch (e) {
      setError(e.message);
      return null;
    } finally {
      setSending(false);
    }
  }

  async function remove() {
    try {
      await api.del(`/conversations/${activeId}`);
      const rest = conversations.filter((c) => c.id !== activeId);
      setConversations(rest);
      await open(rest[0]?.id || null);
    } catch (e) {
      setError(e.message);
    }
  }

  return { conversations, activeId, messages, loading, sending, error, open, send, remove };
}
