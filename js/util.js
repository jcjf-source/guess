// h`...` builds HTML and escapes every value unless it is already h`...`.
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const put = v => v instanceof Safe ? v.s
  : Array.isArray(v) ? v.map(put).join('')
  : v === null || v === undefined || v === false ? ''
  : String(v).replace(/[&<>"']/g, c => ESC[c]);
export const h = (parts, ...vals) => new Safe(parts.reduce((out, s, i) => out + put(vals[i - 1]) + s));

export const shuffle = list => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
export const fmt = n => n.toLocaleString('en-GB', { maximumFractionDigits: 3, useGrouping: n >= 10000 || n <= -10000 });

export const store = {
  get(k, fallback, area = localStorage) { try { return JSON.parse(area.getItem(k)) ?? fallback; } catch { return fallback; } },
  set(k, v, area = localStorage) { try { area.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

// ---- Forgiving answer matching, so a seven-year-old's "jiraf" still counts ----
export const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, '')
  .replace(/[^a-z0-9]+/g, ' ').trim().replace(/^(a|an|the) /, '');
const sound = s => s.replace(/ /g, '').replace(/ph/g, 'f').replace(/([a-z])\1+/g, '$1').replace(/ck/g, 'k')
  .replace(/c(?=[eiy])/g, 's').replace(/c(?!h)/g, 'k').replace(/g(?=[ei])/g, 'j').replace(/z/g, 's')
  .replace(/y/g, 'i').replace(/e?s?$/, '');
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
function same(a, b) {
  if (a === b) return true;
  if (/\d/.test(a + b)) return false;
  const x = a.replace(/ /g, ''), y = b.replace(/ /g, '');
  const allowed = y.length >= 11 ? 3 : y.length >= 7 ? 2 : y.length >= 5 ? 1 : 0;
  if (distance(x, y) <= allowed) return true;
  const p = sound(a), q = sound(b);
  return p === q || (q.length >= 5 && distance(p, q) <= 1);
}
export function matches(guess, answer) {
  const g = norm(guess), a = norm(answer);
  if (!g || !a) return false;
  if (same(g, a)) return true;
  const words = g.split(' '), n = a.split(' ').length;
  for (let i = 0; i + n <= words.length; i++) if (same(words.slice(i, i + n).join(' '), a)) return true;
  return false;
}

// ---- Drawings: a stroke is {c: colour, p: [x,y,x,y,...]} on a 1000 x 750 page ----
export const INKS = ['#1d1b19', '#d7263d', '#1b7fd1', '#23924a', '#f2a900', '#7a4a21'];
export const pointsOf = p => { let s = ''; for (let i = 0; i < p.length; i += 2) s += `${p[i]},${p[i + 1]} `; return p.length === 2 ? s + s : s; };
export const drawing = (strokes, badges) => h`<svg class="paper" viewBox="0 0 1000 750">
  ${strokes.map(s => h`<polyline points="${pointsOf(s.p)}" stroke="${s.c}"/>`)}
  ${badges ? strokes.filter(s => s.p.length).map(s => h`<g transform="translate(${s.p[0]} ${s.p[1]})"><circle r="25" fill="${s.c}"/><text y="11" text-anchor="middle" font-size="31">${s.a}</text></g>`) : ''}
</svg>`;

// ---- Sounds, made on the fly so there are no files to load ----
let audio;
export const wakeAudio = () => { try { audio ??= new (window.AudioContext ?? window.webkitAudioContext)(); audio.resume(); } catch { /* silent */ } };
export const liveAudio = () => audio?.state === 'running' ? audio : null;
const note = (freq, at, len, type = 'triangle', vol = 0.13) => {
  if (!audio || audio.state !== 'running') return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
};
export const sfx = {
  join: () => [523, 784].forEach((f, i) => note(f, i * 0.09, 0.2)),
  lock: () => note(660, 0, 0.12),
  tick: () => note(880, 0, 0.05, 'square', 0.04),
  reveal: () => [392, 523, 659].forEach((f, i) => note(f, i * 0.08, 0.3)),
  wrong: () => [311, 233].forEach((f, i) => note(f, i * 0.13, 0.25)),
  boing: () => {
    if (!audio || audio.state !== 'running') return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(620, t + 0.12); o.frequency.exponentialRampToValueAtTime(220, t + 0.4);
    g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.45);
  },
  silly: () => [392, 370, 392, 523, 392, 659].forEach((f, i) => note(f, i * 0.13, 0.16, 'sawtooth', 0.05)),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(f, i * 0.12, 0.35)),
};
// A sound that won't play must never stop the game.
for (const [name, play] of Object.entries(sfx)) sfx[name] = () => { try { play(); } catch (e) { console.warn('sound', e); } };

export async function keepAwake() {
  const lock = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {}); };
  lock(); document.addEventListener('visibilitychange', lock);
}
