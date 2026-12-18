import { useEffect, useRef, useState } from 'react';
import { api } from '../../services/api.js';
import { recordingToWav } from '../../utils/wav.js';

const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
export const canRecord = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined';

// Microphone, level meter and speech playback for the voice chat.
// state: idle | listening | transcribing | thinking | speaking
export function useVoice({ config, onHeard, lang = 'en-IN' }) {
  const [state, setState] = useState('idle');
  const [level, setLevel] = useState(0);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [voiceType, setVoiceType] = useState('');
  const [error, setError] = useState('');
  const ref = useRef({});

  const stopMeter = () => { cancelAnimationFrame(ref.current.raf); ref.current.ctx?.close().catch(() => {}); ref.current.ctx = null; setLevel(0); };

  function meter(source, ctx, playThrough = false) {
    // Playing audio must also go to the speakers; a microphone must not (it would echo).
    if (playThrough) source.connect(ctx.destination);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    source.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);
    const tick = () => {
      analyser.getByteFrequencyData(data);
      setLevel(Math.min(1, data.reduce((a, b) => a + b, 0) / data.length / 90));
      ref.current.raf = requestAnimationFrame(tick);
    };
    tick();
  }

  // Starting to talk interrupts any reply that is playing.
  function stopPlayback() {
    ref.current.audio?.pause();
    window.speechSynthesis?.cancel();
    stopMeter();
  }

  async function startListening() {
    setError('');
    stopPlayback();
    setPaused(false);
    try {
      if (config.aiConfigured && canRecord) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const ctx = new AudioContext();
        meter(ctx.createMediaStreamSource(stream), ctx);
        ref.current.ctx = ctx;
        const chunks = [];
        const recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (e) => chunks.push(e.data);
        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          stopMeter();
          const raw = new Blob(chunks, { type: recorder.mimeType });
          if (raw.size < 1000) { setState('idle'); return; }
          setState('transcribing');
          try {
            const wav = await recordingToWav(raw);
            const { text } = await api.sendAudio(`/memorials/${ref.current.memorialId}/voice/transcribe`, wav, 'speech.wav');
            setState('idle');
            if (text.trim()) await onHeard(text.trim());
          } catch (e) { setError(e.message); setState('idle'); }
        };
        ref.current.recorder = recorder;
        recorder.start();
        // Keep recordings short so they stay well under the upload limit.
        ref.current.limit = setTimeout(stopListening, 60_000);
      } else if (Recognition) {
        const r = new Recognition();
        r.lang = 'en-IN';
        r.onresult = (e) => { ref.current.heard = [...e.results].map((x) => x[0].transcript).join(' '); };
        r.onerror = (e) => setError(`Microphone problem: ${e.error}`);
        r.onend = async () => { setState('idle'); if (ref.current.heard) { const t = ref.current.heard; ref.current.heard = ''; await onHeard(t); } };
        ref.current.recognition = r;
        r.start();
      } else {
        setError('This browser cannot record. Type your message instead.');
        return;
      }
      setState('listening');
    } catch { setError('Microphone access was blocked.'); setState('idle'); }
  }

  const stopListening = () => { clearTimeout(ref.current.limit); ref.current.recorder?.state === 'recording' && ref.current.recorder.stop(); ref.current.recognition?.stop(); };

  // Speaks a saved reply. Uses the server voice when available, else the browser's standard voice.
  async function speak(message) {
    if (muted) return;
    stopPlayback();
    try {
      if (config.serverSpeech) {
        const { blob, voice } = await api.speech(message.id);
        setVoiceType(voice);
        const audio = new Audio(URL.createObjectURL(blob));
        ref.current.audio = audio;
        const ctx = new AudioContext();
        ref.current.ctx = ctx;
        meter(ctx.createMediaElementSource(audio), ctx, true);
        audio.onended = () => { setState('idle'); stopMeter(); };
        setState('speaking');
        await audio.play();
        return;
      }
      if (window.speechSynthesis) {
        const u = new SpeechSynthesisUtterance(`AI-generated memorial simulation. ${message.content}`);
        u.lang = lang;
        u.onend = () => setState('idle');
        setVoiceType('browser');
        setState('speaking');
        window.speechSynthesis.speak(u);
      }
    } catch (e) { setError(e.message); setState('idle'); }
  }

  function togglePause() {
    const audio = ref.current.audio;
    if (audio) { if (audio.paused) { audio.play(); setPaused(false); } else { audio.pause(); setPaused(true); } return; }
    if (window.speechSynthesis) { if (window.speechSynthesis.paused) { window.speechSynthesis.resume(); setPaused(false); } else { window.speechSynthesis.pause(); setPaused(true); } }
  }

  function toggleMute() {
    if (!muted) { stopPlayback(); setState((s) => (s === 'speaking' ? 'idle' : s)); }
    setMuted(!muted);
  }

  useEffect(() => () => { stopPlayback(); stopMeter(); ref.current.recorder?.stream?.getTracks().forEach((t) => t.stop()); }, []);

  return { state, setState, level, muted, paused, voiceType, error, setError, ref, startListening, stopListening, speak, togglePause, toggleMute, stopPlayback };
}