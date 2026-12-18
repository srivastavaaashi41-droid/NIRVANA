import { MemorySource } from '../models/index.js';

// If the server stopped mid-processing, let the user retry instead of waiting forever.
export const recoverStale = () => MemorySource.updateMany(
  { status: 'processing' },
  { status: 'failed', error: 'Processing was interrupted. Press Retry.' },
);
