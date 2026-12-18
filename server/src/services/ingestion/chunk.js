// Splits long text into overlapping pieces, preferring to cut at paragraph or sentence ends.
export function chunkText(input, size = 800, overlap = 100) {
  const text = input.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  const chunks = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + size, text.length);
    if (end < text.length) {
      const window = text.slice(start, end);
      const cut = Math.max(window.lastIndexOf('\n\n'), window.lastIndexOf('. '), window.lastIndexOf('। '));
      if (cut > size / 2) end = start + cut + 1;
      else if (window.lastIndexOf(' ') > size / 2) end = start + window.lastIndexOf(' ');
    }
    const piece = text.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= text.length) break;
    start = end - overlap;
    // Do not begin in the middle of a word.
    const space = text.indexOf(' ', start);
    if (space !== -1 && space < end) start = space + 1;
  }
  return chunks;
}
