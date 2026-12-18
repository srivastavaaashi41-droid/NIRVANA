import { HttpError } from '../../utils/httpError.js';

const MB = 1024 * 1024;
export const LIMITS = { txt: MB, pdf: 5 * MB, wav: 10 * MB, mp3: 10 * MB, ogg: 10 * MB, flac: 10 * MB };
export const AUDIO_MIME = { wav: 'audio/wav', mp3: 'audio/mp3', ogg: 'audio/ogg', flac: 'audio/flac' };

// We check the real first bytes, not just the file name the browser sends.
const looksLike = {
  txt: (b) => {
    if (b.includes(0)) return false;
    try { new TextDecoder('utf-8', { fatal: true }).decode(b); return true; } catch { return false; }
  },
  pdf: (b) => b.subarray(0, 5).toString() === '%PDF-',
  wav: (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WAVE',
  mp3: (b) => b.subarray(0, 3).toString() === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0),
  ogg: (b) => b.subarray(0, 4).toString() === 'OggS',
  flac: (b) => b.subarray(0, 4).toString() === 'fLaC',
};

export const isAudio = (kind) => Object.hasOwn(AUDIO_MIME, kind);

export function cleanName(name) {
  const base = String(name || '').split(/[\\/]/).pop();
  return base.replace(/[^\p{L}\p{M}\p{N} ._()-]/gu, '_').replace(/^\.+/, '').slice(-120);
}

export function checkFile(filename, buffer) {
  const name = cleanName(filename);
  const kind = name.split('.').pop().toLowerCase();
  if (!Object.hasOwn(LIMITS, kind)) throw new HttpError(415, 'Only .txt, .pdf, .wav, .mp3, .ogg and .flac files are supported.');
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw new HttpError(400, 'The file is empty.');
  if (buffer.length > LIMITS[kind]) throw new HttpError(413, `.${kind} files must be ${LIMITS[kind] / MB} MB or smaller.`);
  if (!looksLike[kind](buffer)) throw new HttpError(415, `This file is not a valid .${kind} file.`);
  return { name, kind };
}
