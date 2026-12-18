const MB = 1024 * 1024;
const LIMITS = { txt: MB, pdf: 5 * MB, wav: 10 * MB, mp3: 10 * MB, ogg: 10 * MB, flac: 10 * MB };
// Everyday recordings (phones, Windows Sound Recorder). The browser converts these to WAV before upload.
const CONVERTIBLE = ['m4a', 'aac', 'mp4', '3gp', 'amr', 'opus', 'webm', 'wma', 'aiff', 'aif'];
const CONVERTIBLE_LIMIT = 40 * MB;

export const extensionOf = (name) => name.split('.').pop().toLowerCase();
export const needsConversion = (file) => CONVERTIBLE.includes(extensionOf(file.name));
export const ACCEPT = ['txt', 'pdf', ...Object.keys(LIMITS).slice(2), ...CONVERTIBLE].map((e) => `.${e}`).join(',');

// Quick check in the browser. The server checks again and is the real protection.
export function fileProblem(file) {
  const kind = extensionOf(file.name);
  if (!file.size) return 'The file is empty.';
  if (CONVERTIBLE.includes(kind)) {
    return file.size > CONVERTIBLE_LIMIT ? `Recordings must be ${CONVERTIBLE_LIMIT / MB} MB or smaller.` : '';
  }
  if (!LIMITS[kind]) return 'Supported: .txt, .pdf and audio (.wav, .mp3, .ogg, .flac, .m4a, .aac, .webm, .opus, .amr, .wma).';
  if (file.size > LIMITS[kind]) return `.${kind} files must be ${LIMITS[kind] / MB} MB or smaller.`;
  return '';
}

// Turns a phone recording into a WAV file the server accepts. Other files pass through unchanged.
export async function prepareForUpload(file, toWav) {
  if (!needsConversion(file)) return file;
  let wav;
  try {
    wav = await toWav(file);
  } catch {
    throw new Error('This browser could not read that recording. Try Chrome or Edge, or convert it to MP3 first.');
  }
  if (wav.size > 10 * MB) throw new Error('This recording is too long (over about 5 minutes). Please trim it and try again.');
  return new File([wav], `${file.name.replace(/\.[^.]+$/, '')}.wav`, { type: 'audio/wav' });
}

export const formatSize = (bytes) => (bytes >= MB ? `${(bytes / MB).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);