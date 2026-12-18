// Finds messages the person wrote themselves (for example in a WhatsApp chat export),
// so the AI can copy HOW they talk. These are used for wording only, never as facts.

// "12/05/23, 9:41 pm - Name: text"  or  "[12/05/23, 9:41:02 PM] Name: text"
const WHATSAPP = /^[\u200e\u200f]?\[?\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}[:.]\d{2}(?::\d{2})?\s*(?:[ap]\.?m\.?)?\]?\s*[-–]?\s*([^:]{1,40}):\s+(.+)$/i;
const PLAIN = /^([^:\n]{1,30}):\s+(.+)$/;
const SKIP = /<media omitted>|this message was deleted|missed (voice|video) call|^null$|https?:\/\//i;

const firstNames = (memorial) => [memorial.displayName, memorial.simulatedName]
  .filter(Boolean)
  .map((n) => n.replace(/\(.*?\)/g, '').trim().split(/\s+/)[0]?.toLowerCase())
  .filter((n) => n && n.length >= 2);

export function styleSamples(chunks, memorial, max = 12) {
  const names = firstNames(memorial);
  if (!names.length) return [];
  const found = [];
  const seen = new Set();
  for (const chunk of chunks) {
    for (const line of chunk.text.split('\n')) {
      const match = line.trim().match(WHATSAPP) || line.trim().match(PLAIN);
      if (!match) continue;
      const speaker = match[1].toLowerCase();
      const message = match[2].trim();
      if (!names.some((n) => speaker.includes(n)) || SKIP.test(message) || message.length < 3 || message.length > 220) continue;
      if (seen.has(message)) continue;
      seen.add(message);
      found.push(message);
    }
  }
  // Spread the picks across the whole chat instead of taking only the first messages.
  const step = Math.max(1, Math.floor(found.length / max));
  return found.filter((_, i) => i % step === 0).slice(0, max);
}