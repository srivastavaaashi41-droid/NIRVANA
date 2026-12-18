import { MemoryChunk, MemorySource } from '../../models/index.js';
import { extractText } from './extractText.js';
import { chunkText } from './chunk.js';

const MAX_CHUNKS = 600;

// Runs after the upload response is sent. The browser polls the status.
export async function processSource(source, { store, ai }) {
  try {
    const pages = await extractText(source.kind, await store.read(source.fileKey), ai);
    const pieces = pages.flatMap(({ text, page }) => chunkText(text).map((t) => ({ text: t, page })));
    if (!pieces.length) throw new Error('No readable text found (scanned PDFs are not supported).');
    if (pieces.length > MAX_CHUNKS) throw new Error('This document is too long. Split it into smaller files.');

    const vectors = ai ? await ai.embed(pieces.map((p) => p.text), 'RETRIEVAL_DOCUMENT') : [];

    // The user may have deleted the source while we were working.
    if (!(await MemorySource.findById(source._id))) return;
    await MemoryChunk.deleteMany({ sourceId: source._id });
    await MemoryChunk.insertMany(pieces.map((piece, index) => ({
      ...piece,
      memorialId: source.memorialId,
      sourceId: source._id,
      chunkIndex: index,
      embedding: vectors[index],
    })));
    const result = await MemorySource.updateOne(
      { _id: source._id },
      { status: 'processed', error: '', chunkCount: pieces.length },
    );
    if (!result.matchedCount) await MemoryChunk.deleteMany({ sourceId: source._id });
  } catch (error) {
    console.error('Processing failed:', error.message);
    await MemorySource.updateOne({ _id: source._id }, { status: 'failed', error: error.message.slice(0, 300) });
  }
}
