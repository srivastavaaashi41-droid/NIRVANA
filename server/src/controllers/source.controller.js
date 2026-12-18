import { MemorySource } from '../models/index.js';
import { checkFile, isAudio } from '../services/ingestion/fileChecks.js';
import { processSource } from '../services/ingestion/processSource.js';
import { removeSource } from '../services/memorial/remove.js';
import { hasPermission } from '../services/memorial/access.js';
import { audit } from '../services/audit.js';
import { HttpError } from '../utils/httpError.js';

const view = (s) => ({
  id: String(s._id), name: s.originalName, kind: s.kind, size: s.size,
  status: s.status, error: s.error, chunkCount: s.chunkCount, createdAt: s.createdAt,
});

async function requireVoiceForAudio(kind, memorialId) {
  if (isAudio(kind) && !(await hasPermission(memorialId, 'voice'))) {
    throw new HttpError(403, 'Audio needs the voice permission. Grant it in Settings first.');
  }
}

export function sourceController({ store, ai, tts }) {
  return {
    async list(req, res) {
      const sources = await MemorySource.find({ memorialId: req.memorial._id }).sort({ createdAt: -1 });
      res.json({ sources: sources.map(view) });
    },

    async upload(req, res) {
      const { name, kind } = checkFile(req.query.filename, req.body);
      await requireVoiceForAudio(kind, req.memorial._id);
      const fileKey = await store.save(req.body, kind);
      const source = await MemorySource.create({
        memorialId: req.memorial._id, uploadedBy: req.userId, fileKey,
        originalName: name, kind, size: req.body.length,
      }).catch(async (error) => { await store.remove(fileKey); throw error; });
      await audit(req.userId, 'source.upload', req.memorial._id);
      res.status(202).json({ source: view(source) });
      processSource(source, { store, ai }).catch((error) => console.error(error.message));
    },

    async reprocess(req, res) {
      const { source } = req;
      if (source.status === 'processing') throw new HttpError(409, 'Already processing.');
      if (!(await hasPermission(source.memorialId, 'data'))) throw new HttpError(403, 'The data permission is not active.');
      await requireVoiceForAudio(source.kind, source.memorialId);
      source.status = 'processing';
      source.error = '';
      await source.save();
      res.status(202).json({ source: view(source) });
      processSource(source, { store, ai }).catch((error) => console.error(error.message));
    },

    async download(req, res) {
      const buffer = await store.read(req.source.fileKey).catch(() => {
        throw new HttpError(404, 'The stored file is missing.');
      });
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(req.source.originalName)}"`);
      res.end(buffer);
    },

    async remove(req, res) {
      await removeSource(req.source, store, tts);
      await audit(req.userId, 'source.delete', req.source.memorialId);
      res.status(204).end();
    },
  };
}
