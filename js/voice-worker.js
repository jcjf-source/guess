// Claude's voice: turns text into speech on this computer, using the Jenny (Dioco) voice.
// Runs in a worker so the animation never stutters. See vendor/voice/CREDITS.md.
import * as ort from '../vendor/voice/ort.wasm.min.js';
import { phonemize } from '../vendor/voice/phonemizer.js';
import IDS from '../vendor/voice/phoneme-ids.js';

const MODEL = new URL('../vendor/voice/jenny.onnx', import.meta.url).href, CACHE = 'guess-voice-1';
const RATE = 22050, SPEED = 1; // SPEED above 1 is slower
ort.env.wasm.wasmPaths = new URL('../vendor/voice/', import.meta.url).href;
ort.env.wasm.numThreads = 1;

// The voice is a big download (about 63 MB), so keep it for next time.
async function fetchModel() {
  const cache = await self.caches?.open(CACHE).catch(() => null);
  const kept = await cache?.match(MODEL);
  if (kept) return kept.arrayBuffer();
  const res = await fetch(MODEL);
  if (!res.ok) throw new Error(`voice download failed: ${res.status}`);
  const total = Number(res.headers.get('content-length')) || 63221984, parts = [];
  let got = 0, told = -1;
  for (const reader = res.body.getReader(); ;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length;
    const pct = Math.min(99, Math.floor(got / total * 100));
    if (pct !== told) { told = pct; postMessage({ type: 'loading', pct }); }
  }
  const blob = new Blob(parts);
  await cache?.put(MODEL, new Response(blob)).catch(() => {});
  return blob.arrayBuffer();
}

export async function soundsOf(sentence) {
  let out = '';
  for (const [, words, mark] of sentence.matchAll(/(.*?)([,:;.!?]+(?=\s|$)|$)/gs)) {
    if (words.trim()) out += (out ? ' ' : '') + (await phonemize(words.trim(), 'en-gb-x-rp')).join(' ').replace(/\(.*?\)/g, '');
    if (mark) out += mark[0];
  }
  return out;
}
export function idsOf(sounds) {
  const ids = [IDS['^'], IDS._];
  // Some sounds are written with two letters ("aɪ" as in "eye") but count as one, so try pairs first.
  const s = [...`${sounds} `.normalize('NFD')];
  for (let i = 0; i < s.length; i++) {
    const pair = s[i] + (s[i + 1] ?? '');
    if (pair.length > 1 && pair in IDS) { ids.push(IDS[pair], IDS._); i++; } else if (s[i] in IDS) ids.push(IDS[s[i]], IDS._);
  }
  ids.push(IDS.$);
  return ids;
}

const ready = fetchModel().then(buf => ort.InferenceSession.create(buf));
const big = list => new ort.Tensor('int64', BigInt64Array.from(list.map(BigInt)), list.length > 1 ? [1, list.length] : [1]);

async function speak(text) {
  const session = await ready, parts = [];
  for (const sentence of text.replace(/(\d),(?=\d)/g, '$1').match(/.+?(?:[.!?]+(?=\s|$)|$)/gs) ?? []) {
    if (!/[\p{L}\p{N}]/u.test(sentence)) continue;
    const ids = idsOf(await soundsOf(sentence));
    const r = await session.run({ input: big(ids), input_lengths: big([ids.length]), scales: new ort.Tensor('float32', Float32Array.from([0.5, SPEED, 0.333]), [3]) });
    parts.push(r[session.outputNames[0]].data, new Float32Array(RATE * 0.2));
  }
  const pcm = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0, peak = 0;
  for (const p of parts) { pcm.set(p, at); at += p.length; }
  for (const s of pcm) peak = Math.max(peak, Math.abs(s));
  if (peak) for (let i = 0; i < pcm.length; i++) pcm[i] *= 0.85 / peak;
  return pcm;
}

onmessage = async e => {
  let pcm = null;
  try { pcm = await speak(e.data.text); } catch (err) { console.warn('voice', err); }
  postMessage({ type: 'speech', pcm, rate: RATE }, pcm ? [pcm.buffer] : []);
};
ready.then(() => postMessage({ type: 'ready' }), err => { console.warn('voice', err); postMessage({ type: 'failed' }); });
