const labels = { chat: 'AI simulation', ai: 'AI-generated from saved memories', excerpts: 'Saved passages (no AI)', unknown: 'Not found in memories', support: 'Support', removed: 'Removed' };

export default function Message({ message }) {
  const mine = message.role === 'user';
  return (
    <div className={mine ? 'flex justify-end' : 'flex justify-start'}>
      <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${mine ? 'bg-violet-600 text-white' : 'glass'}`}>
        {!mine && <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-gold/90">{labels[message.mode] || 'AI'}</p>}
        <p className="whitespace-pre-wrap break-words">{message.content}</p>
        {message.citations?.length > 0 && (
          <details className="mt-2 text-xs text-violet-200/70">
            <summary className="cursor-pointer font-medium text-violet-200">Sources ({message.citations.length})</summary>
            {message.citations.map((c, i) => (
              <blockquote key={i} className="mt-2 border-l-2 border-gold pl-2">
                <strong>{c.label}</strong>
                <p>{c.snippet}</p>
              </blockquote>
            ))}
          </details>
        )}
      </div>
    </div>
  );
}
