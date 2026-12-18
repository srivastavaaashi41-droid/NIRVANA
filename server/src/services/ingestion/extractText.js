import { isAudio, AUDIO_MIME } from './fileChecks.js';

async function pdfPages(buffer) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({ data: new Uint8Array(buffer), isEvalSupported: false, verbosity: 0 });
  try {
    const doc = await task.promise;
    if (doc.numPages > 200) throw new Error('PDF has more than 200 pages.');
    const pages = [];
    for (let number = 1; number <= doc.numPages; number += 1) {
      const content = await (await doc.getPage(number)).getTextContent();
      const text = content.items.map((item) => (item.str || '') + (item.hasEOL ? '\n' : '')).join('');
      pages.push({ page: number, text });
    }
    return pages;
  } finally {
    await task.destroy();
  }
}

// Returns [{ text, page? }]. Audio needs the AI provider for speech-to-text.
export async function extractText(kind, buffer, ai) {
  if (kind === 'txt') return [{ text: buffer.toString('utf8').replace(/^\uFEFF/, '') }];
  if (kind === 'pdf') return pdfPages(buffer);
  if (isAudio(kind)) {
    if (!ai) throw new Error('Audio transcription needs LLM_API_KEY. Add it, then press Retry.');
    return [{ text: await ai.transcribe(buffer, AUDIO_MIME[kind]) }];
  }
  throw new Error('Unsupported file type.');
}
