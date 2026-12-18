import test from 'node:test';
import assert from 'node:assert/strict';
import { rm, mkdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { fileProblem } from '../src/utils/files.js';

// Compiles a JSX component so plain Node can render it.
async function load(source) {
  const dir = fileURLToPath(new URL('../node_modules/.ui-test/', import.meta.url));
  await mkdir(dir, { recursive: true });
  const outfile = `${dir}${source.replace(/\W/g, '_')}.mjs`;
  await build({
    entryPoints: [fileURLToPath(new URL(`../src/${source}`, import.meta.url))],
    outfile, bundle: true, format: 'esm', jsx: 'automatic', external: ['react', 'react/jsx-runtime'],
  });
  const module = await import(pathToFileURL(outfile));
  await rm(outfile);
  return module;
}

test('every page carries the AI disclosure', async () => {
  const { default: AiDisclosure } = await load('components/AiDisclosure.jsx');
  assert.match(renderToStaticMarkup(createElement(AiDisclosure)), /not the real person/);
});

test('an AI reply shows its label and sources', async () => {
  const { default: Message } = await load('features/chat/Message.jsx');
  const html = renderToStaticMarkup(createElement(Message, { message: {
    role: 'assistant', mode: 'ai', content: 'She cooked rajma.', citations: [{ label: 'stories.txt', snippet: 'Sunday rajma' }],
  } }));
  assert.match(html, /AI-generated from saved memories/);
  assert.match(html, /Sources \(1\)/);
  assert.match(html, /stories\.txt/);
});

test('uploads are checked before sending', () => {
  assert.equal(fileProblem({ name: 'a.txt', size: 10 }), '');
  assert.match(fileProblem({ name: 'a.zip', size: 10 }), /supported/);
  assert.match(fileProblem({ name: 'a.pdf', size: 9e6 }), /5 MB/);
  assert.match(fileProblem({ name: 'a.txt', size: 0 }), /empty/);
});

test('waveform follows the level and idles without one', async () => {
  const { default: Waveform } = await load('components/Waveform.jsx');
  const heights = (props) => [...renderToStaticMarkup(createElement(Waveform, props)).matchAll(/height:([\d.]+)px/g)].map((m) => Number(m[1]));
  assert.ok(heights({ level: 0.9, active: true }).some((h) => h > 40));
  assert.ok(heights({ level: 0.9, active: false }).every((h) => h === 6));
});

test('typing indicator is announced to screen readers', async () => {
  const { TypingIndicator } = await load('components/ui.jsx');
  assert.match(renderToStaticMarkup(createElement(TypingIndicator)), /role="status"/);
});

test('recordings are converted to a valid mono 16-bit WAV', async () => {
  const { encodeWav } = await load('utils/wav.js');
  const blob = encodeWav(new Float32Array([0, 0.5, -0.5, 2]), 16000);
  const bytes = Buffer.from(await blob.arrayBuffer());
  assert.equal(bytes.subarray(0, 4).toString(), 'RIFF');
  assert.equal(bytes.subarray(8, 12).toString(), 'WAVE');
  assert.equal(bytes.readUInt32LE(24), 16000);
  assert.equal(bytes.length, 44 + 8);
  assert.equal(bytes.readInt16LE(50), 32767); // out-of-range samples are clipped
});
