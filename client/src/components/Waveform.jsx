// Bars follow a real level (0 to 1) from the microphone or the playing audio. Without one they idle.
export default function Waveform({ level = 0, active = false, bars = 28 }) {
  return (
    <div className="flex h-20 items-center justify-center gap-1" aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => {
        const shape = 0.35 + 0.65 * Math.abs(Math.sin(i * 1.7));
        const height = active ? 6 + level * 70 * shape : 6;
        return <span key={i} className={`bar ${active ? '' : 'idle'}`} style={{ height, animationDelay: `${i * 70}ms` }} />;
      })}
    </div>
  );
}
