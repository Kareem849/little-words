// Little Words — on-device listening worker.
// The speech model is downloaded once from Hugging Face, then cached in the
// browser. Audio never leaves this device: it is only passed to this worker.
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';

env.allowLocalModels = false;
env.useBrowserCache = true;

// First choice hears letters as spoken (keeps "wabbit" as "wabbit").
// Fallback is a small Whisper model, which is more forgiving.
const MODELS = [
  { id: 'Xenova/wav2vec2-base-960h', kind: 'letters' },
  { id: 'Xenova/whisper-tiny.en', kind: 'words' },
];

let asr = null;
let kind = null;
const files = {};

function report(p) {
  if (p.status === 'progress' && p.file) {
    files[p.file] = { loaded: p.loaded || 0, total: p.total || 0 };
    let loaded = 0, total = 0;
    for (const f of Object.values(files)) { loaded += f.loaded; total += f.total; }
    self.postMessage({ type: 'progress', loaded, total });
  }
}

async function load() {
  for (const m of MODELS) {
    try {
      for (const k of Object.keys(files)) delete files[k];
      self.postMessage({ type: 'status', text: 'Loading ' + m.id });
      asr = await pipeline('automatic-speech-recognition', m.id, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: report,
      });
      kind = m.kind;
      self.postMessage({ type: 'ready', model: m.id, kind });
      return;
    } catch (e) {
      self.postMessage({ type: 'status', text: 'Could not load ' + m.id + ': ' + (e && e.message) });
    }
  }
  self.postMessage({ type: 'error', text: 'The listening model could not load. Check the internet connection for the first launch.' });
}

self.onmessage = async (e) => {
  const msg = e.data;
  if (msg.type === 'load') {
    if (!asr) await load();
    else self.postMessage({ type: 'ready', kind });
  } else if (msg.type === 'hear') {
    if (!asr) { self.postMessage({ type: 'heard', id: msg.id, text: '', error: 'not ready' }); return; }
    try {
      const t0 = performance.now();
      const out = await asr(msg.audio);
      self.postMessage({ type: 'heard', id: msg.id, text: (out && out.text) || '', ms: Math.round(performance.now() - t0) });
    } catch (err) {
      self.postMessage({ type: 'heard', id: msg.id, text: '', error: String(err && err.message || err) });
    }
  }
};
