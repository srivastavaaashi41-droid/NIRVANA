const styles = {
  primary: 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white hover:brightness-110 hover:shadow-[0_0_24px_rgba(139,92,246,.55)] active:scale-95',
  secondary: 'border border-violet-300/30 bg-white/5 text-violet-100 hover:bg-white/10 active:scale-95',
  danger: 'border border-red-400/40 bg-red-500/10 text-red-200 hover:bg-red-500/20 active:scale-95',
};

export const buttonClass = (variant = 'primary') =>
  `inline-flex items-center justify-center rounded-full px-5 py-2 text-sm font-medium transition duration-200 disabled:opacity-50 disabled:pointer-events-none ${styles[variant]}`;

export function Button({ variant, className = '', type = 'button', ...props }) {
  return <button type={type} className={`${buttonClass(variant)} ${className}`} {...props} />;
}

export const inputClass = 'mt-1 w-full rounded-xl border border-violet-300/20 bg-white/5 px-3 py-2 font-normal text-violet-50 placeholder:text-violet-200/40 focus:border-violet-400';

export function Field({ label, textarea, hint, ...props }) {
  const Control = textarea ? 'textarea' : 'input';
  return (
    <label className="block text-sm font-medium text-violet-100">
      {label}
      <Control className={inputClass} rows={textarea ? 4 : undefined} {...props} />
      {hint && <span className="mt-1 block text-xs font-normal text-violet-200/60">{hint}</span>}
    </label>
  );
}

export function Select({ label, children, ...props }) {
  return (
    <label className="block text-sm font-medium text-violet-100">
      {label}
      <select className={`${inputClass} bg-night`} {...props}>{children}</select>
    </label>
  );
}

export const Card = ({ className = '', ...props }) => <div className={`glass rounded-2xl p-6 ${className}`} {...props} />;

export function Alert({ children, tone = 'error' }) {
  if (!children) return null;
  const color = tone === 'error' ? 'border-red-400/40 bg-red-500/10 text-red-200' : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200';
  return <p role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${color}`}>{children}</p>;
}

export const Loading = ({ label = 'Loading…' }) => (
  <p role="status" className="animate-pulse p-6 text-center text-sm text-violet-200/70">{label}</p>
);

export function EmptyState({ title, children }) {
  return (
    <div className="rounded-2xl border border-dashed border-violet-300/30 p-10 text-center">
      <h3 className="text-2xl text-violet-50">{title}</h3>
      <div className="mt-2 text-sm text-violet-200/70">{children}</div>
    </div>
  );
}

export const TypingIndicator = ({ label = 'Thinking' }) => (
  <div role="status" aria-label={label} className="glass inline-flex items-center gap-1.5 rounded-2xl px-4 py-3">
    <span className="dot" /><span className="dot" /><span className="dot" />
  </div>
);

// Particles use a fixed, small count and only transform/opacity, so they stay cheap.
export function Background() {
  const particles = Array.from({ length: 14 }, (_, i) => ({
    left: `${(i * 37) % 100}%`, size: 2 + (i % 3), duration: 14 + (i * 5) % 16, delay: -((i * 7) % 20),
  }));
  return (
    <>
      <div className="aurora" aria-hidden="true" />
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        {particles.map((p, i) => (
          <span key={i} className="particle" style={{ left: p.left, width: p.size, height: p.size, animationDuration: `${p.duration}s`, animationDelay: `${p.delay}s` }} />
        ))}
      </div>
    </>
  );
}
