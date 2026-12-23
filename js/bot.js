// Claude, your host: the drawing, the voice, and where he stands on the TV.
import { h, sfx, store, liveAudio } from './util.js';

// Everything is built from square blocks: a chunky body, two eyes, stubby arms and four little legs.
const box = (x, y, w, hh, fill) => h`<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${fill}"/>`;
const CLAY = '#d97757', INK = '#1d1b19';
export const botSVG = ({ mood = 'happy', outfit = '', hat = '' } = {}) => h`<svg class="claude m-${mood} o-${outfit}" viewBox="-12 -34 224 256" aria-hidden="true">
  <g class="whole">
    ${[38, 66, 120, 148].map((x, i) => h`<g class="leg" style="--i:${i}">${box(x, 164, 14, 46, CLAY)}</g>`)}
    <g class="head">
      <g class="arm left">${box(0, 106, 32, 26, CLAY)}</g>
      <g class="arm right">${box(168, 106, 32, 26, CLAY)}<g class="only odd-artist-out">${box(184, 44, 8, 64, '#7a4a21')}${box(178, 20, 20, 26, '#6bbcea')}</g></g>
      ${box(28, 62, 144, 112, CLAY)}
      <g class="eyes" fill="${INK}"><g class="pupils">
        <g class="look happy sad">${box(60, 88, 14, 28, INK)}${box(126, 88, 14, 28, INK)}</g>
        <g class="look wow">${box(56, 80, 22, 38, INK)}${box(122, 80, 22, 38, INK)}${box(60, 85, 8, 8, '#fff')}${box(126, 85, 8, 8, '#fff')}</g>
        <g class="look smirk">${box(60, 88, 14, 28, INK)}${box(120, 100, 26, 9, INK)}</g>
      </g></g>
      <g class="look sad">${box(54, 74, 12, 8, INK)}${box(66, 68, 12, 8, INK)}${box(122, 68, 12, 8, INK)}${box(134, 74, 12, 8, INK)}</g>
      <g class="mouths"><g class="wow">${box(93, 124, 14, 14, INK)}</g><g class="smirk">${box(90, 128, 24, 7, INK)}${box(114, 121, 7, 7, INK)}</g><g class="sad">${box(90, 126, 20, 7, INK)}${box(83, 133, 7, 7, INK)}${box(110, 133, 7, 7, INK)}</g><g class="talk">${box(86, 122, 28, 18, INK)}${box(93, 133, 14, 7, '#ee6a50')}</g></g>
      ${box(78, 148, 16, 20, '#c9a3ec')}${box(106, 148, 16, 20, '#c9a3ec')}${box(94, 153, 12, 10, '#8d63b8')}
      <g class="only close-enough">${box(66, 46, 68, 18, INK)}${box(34, 34, 132, 14, INK)}${box(152, 48, 6, 26, '#f2b632')}${box(148, 74, 14, 14, '#f2b632')}<g fill="none" stroke="#d7263d" stroke-width="7"><rect x="47" y="80" width="40" height="42"/><rect x="113" y="80" width="40" height="42"/><path d="M87 98h26"/></g></g>
      <g class="only fibber"><g class="nose">${box(94, 112, 84, 15, '#a8452a')}${box(150, 98, 8, 14, '#23924a')}${box(158, 92, 14, 12, '#23924a')}</g></g>
      <g class="only odd-artist-out">${box(28, 48, 132, 16, '#d7263d')}${box(40, 34, 128, 16, '#d7263d')}${box(60, 24, 88, 12, '#d7263d')}${box(98, 10, 9, 16, '#d7263d')}${box(70, 132, 60, 9, INK)}${box(60, 123, 10, 10, INK)}${box(130, 123, 10, 10, INK)}</g>
      <g class="only zoomed-in">${box(22, 134, 14, 14, '#7a4a21')}${box(8, 148, 14, 14, '#7a4a21')}${box(-6, 162, 14, 14, '#7a4a21')}<rect x="32" y="66" width="70" height="70" fill="#fff" stroke="#8d63b8" stroke-width="10"/><g class="bigpupil">${box(53, 80, 26, 42, INK)}${box(58, 86, 9, 9, '#fff')}</g></g>
      <g class="only same-brain">${box(52, 38, 96, 26, '#f29bb2')}${box(62, 22, 76, 18, '#f29bb2')}${box(78, 10, 44, 14, '#f29bb2')}${box(96, 10, 8, 54, '#c9607e')}${box(66, 34, 20, 7, '#c9607e')}${box(114, 34, 20, 7, '#c9607e')}${box(60, 50, 24, 7, '#c9607e')}${box(116, 50, 24, 7, '#c9607e')}</g>
      <g class="only doodle-guess">${box(20, 48, 160, 12, '#f2b632')}${box(8, 48, 12, 12, '#f58fb4')}${box(180, 48, 12, 12, '#ffe2b8')}${box(192, 51, 7, 6, INK)}${box(40, 128, 14, 14, '#1b7fd1')}${box(54, 140, 9, 9, '#d7263d')}</g>
      <g class="only party">${box(66, 46, 68, 18, '#c9a3ec')}${box(76, 28, 48, 18, '#f2b632')}${box(86, 10, 28, 18, '#c9a3ec')}${box(94, -6, 12, 16, '#f2b632')}${box(92, -20, 16, 14, '#d7263d')}</g>
      ${hat && h`<text class="silly" x="100" y="62" text-anchor="middle" font-size="58">${hat}</text>`}
    </g>
  </g></svg>`;

const speakable = text => text.replace(/[^\p{L}\p{N}\p{P}\s£+°]/gu, '').replace(/_{2,}/g, 'hmm hmm hmm');
// Recorded lines in voice/, for TVs that can't make the voice live. Names can't be recorded ahead, so a
// sentence with a {gap} is left out and he says the rest. Each file is named after a hash of its words.
export const recordable = line => speakable(/\{\w+\}/.test(line) ? line.match(/[^.!?]+[.!?]*\s*/g).filter(s => !/\{\w+\}/.test(s)).join('') : line).trim();
export const clipName = words => { let n = 2166136261; for (const c of words) n = Math.imul(n ^ c.codePointAt(0), 16777619) >>> 0; return `${n.toString(16).padStart(8, '0')}.mp3`; };
export const readingTime = text => Math.max(2.4, text.length * 0.068 + 1);

// Jenny speaks live, with recordings as a backup. The gent only has recordings, in voice/gent/.
export const VOICES = ['jenny', 'gent', 'off'];

export function createBot(root, onVoice) {
  root.insertAdjacentHTML('beforeend', h`<div id="bot"></div><div id="bubble" hidden></div>`);
  const el = root.querySelector('#bot'), bubble = root.querySelector('#bubble');
  let look = {}, voice = store.get('gn-voice', 'jenny'), turn = 0, hide;
  if (!VOICES.includes(voice)) voice = voice === false ? 'off' : 'jenny'; // it used to be just on or off

  // He walks between ".botslot" spaces: one on the stage if there is one, otherwise the one in the header.
  function place() {
    const slot = root.querySelector('#stage .botslot') ?? root.querySelector('header .botslot');
    const words = root.querySelector('#stage .bubslot') ?? (slot.closest('header') ? root.querySelector('header .bubslot') : null);
    const r = slot.getBoundingClientRect(), size = Math.min(r.width / 224, r.height / 256);
    Object.assign(el.style, { width: `${224 * size}px`, height: `${256 * size}px`, left: `${r.left + (r.width - 224 * size) / 2}px`, top: `${r.bottom - 256 * size}px` });
    el.classList.toggle('mini', !!slot.closest('header'));
    bubble.classList.toggle('mini', !!slot.closest('header'));
    bubble.classList.toggle('nowhere', !words);
    if (words) { const w = words.getBoundingClientRect(); Object.assign(bubble.style, { left: `${w.left}px`, top: `${w.top + w.height / 2}px`, maxWidth: `${w.width}px` }); }
  }
  function draw() { el.innerHTML = botSVG(look); }
  function act(name) {
    if (!name) return;
    el.classList.remove(...[...el.classList].filter(c => c.startsWith('a-')));
    void el.offsetWidth; el.classList.add('a-' + name);
  }
  function quiet() { try { playing?.stop(); } catch { /* already stopped */ } playing = null; }
  function hush() { turn++; quiet(); clearTimeout(hide); el.classList.remove('talking'); bubble.hidden = true; }

  // The voice is made in a worker (see voice-worker.js) and played here. A line needed now always goes
  // ahead of lines being prepared for later, and if several are waiting only the newest matters.
  // Some TV browsers refuse to start one. The game must carry on without a voice.
  let worker;
  try { worker = new Worker(new URL('./voice-worker.js', import.meta.url), { type: 'module' }); }
  catch (e) { console.warn('voice', e); worker = {}; setTimeout(() => report('failed')); }
  const made = new Map(), later = [], player = new Audio(), originals = new Map();
  // Plays the recording of a line. Resolves to false if there isn't one or the TV won't play it.
  const playClip = text => new Promise(done => {
    const words = recordable(originals.get(text) ?? text);
    if (!words) return done(false);
    const over = ok => { clearTimeout(stuck); player.onended = player.onerror = null; done(ok); };
    const stuck = setTimeout(() => { player.pause(); over(false); }, readingTime(words) * 3000);
    player.onended = () => over(true); player.onerror = () => over(false);
    playing = { stop() { player.pause(); over(true); } };
    player.src = new URL(`../voice/${voice === 'gent' ? 'gent/' : ''}${clipName(words)}`, import.meta.url).href;
    player.play()?.catch(() => over(false));
  });
  let status = 'loading', busy = null, urgent = null, playing = null;
  const next = () => {
    if (busy || status !== 'ready') return;
    busy = urgent ?? later.shift() ?? null; urgent = null;
    if (busy && made.has(busy.text)) { const job = busy; busy = null; job.done?.(made.get(job.text)); next(); return; }
    if (busy) worker.postMessage({ text: busy.text });
  };
  const report = (state, pct) => { status = state; onVoice?.(state, pct); };
  worker.onmessage = ({ data }) => {
    if (data.type === 'loading') return report('loading', data.pct);
    if (data.type === 'failed') return report('failed');
    if (data.type === 'ready') { report('ready'); return next(); }
    const job = busy; busy = null;
    if (data.pcm) { made.set(job.text, data); if (made.size > 40) made.delete(made.keys().next().value); }
    if (urgent?.text === job.text) { urgent.done(data.pcm ? data : null); urgent = null; }
    job.done?.(data.pcm ? data : null);
    next();
  };
  worker.onerror = e => { console.warn('voice', e.message); report('failed'); busy?.done?.(null); urgent?.done(null); busy = urgent = null; };
  const makeVoice = text => new Promise(done => {
    if (made.has(text)) return done(made.get(text));
    urgent?.done(null); urgent = { text, done }; next();
  });
  function prepare(...texts) {
    if (voice !== 'jenny') return;
    for (const t of texts.map(speakable)) if (!made.has(t) && !later.some(j => j.text === t)) later.push({ text: t });
    next();
  }

  // Resolves when he has finished talking, or after a fair reading time if there is no voice.
  function say(text, { mood = 'happy', move, aloud = true, show = true } = {}) {
    hush();
    const mine = turn, secs = readingTime(text);
    if (look.mood !== mood) { look = { ...look, mood }; draw(); }
    act(move);
    if (show) { bubble.textContent = text; bubble.hidden = false; bubble.getAnimations?.().forEach(a => { a.cancel(); a.play(); }); }
    el.classList.add('talking');
    return new Promise(done => {
      const finish = () => { if (mine !== turn) return done(); el.classList.remove('talking'); done(); hide = setTimeout(() => { if (mine === turn) bubble.hidden = true; }, 2500); };
      const read = new Promise(r => setTimeout(r, secs * 1000));
      if (!aloud || voice === 'off') { read.then(finish); return; }
      const least = new Promise(r => setTimeout(r, secs * 600));
      if (voice === 'gent' || status !== 'ready' || !liveAudio()) { playClip(text).then(ok => (ok ? least : read).then(finish)); return; }
      makeVoice(speakable(text)).then(sound => {
        const out = liveAudio();
        if (mine !== turn) return done();
        if (!sound || !out) { read.then(finish); return; }
        const buffer = out.createBuffer(1, sound.pcm.length, sound.rate), source = out.createBufferSource();
        buffer.copyToChannel(sound.pcm, 0); source.buffer = buffer; source.connect(out.destination);
        source.onended = () => least.then(finish);
        playing = source; source.start();
      });
    });
  }

  addEventListener('resize', place);
  document.fonts?.ready.then(place);
  draw();
  return {
    say, place, hush, prepare,
    // Remembers which line a filled-in one came from, to find its recording.
    cameFrom(text, original) { originals.set(text, original); },
    move: act,
    wear(outfit = '', hat = '') { look = { ...look, outfit, hat }; draw(); },
    away(yes) { el.classList.toggle('away', yes); },
    get voice() { return voice; },
    setVoice(v) { if (!VOICES.includes(v)) return; voice = v; store.set('gn-voice', v); quiet(); },
    poke(name, line) { sfx.boing(); say(line, { mood: 'wow', move: ['spin', 'boing', 'squash', 'wobble'][Math.floor(Math.random() * 4)] }); },
  };
}

// ---- Stunts: short bits of nonsense between rounds ----
const crowd = n => Array.from({ length: n }, (_, i) => h`<div style="--i:${i}">${botSVG({ mood: ['happy', 'wow', 'smirk', 'happy', 'sad'][i % 5], hat: ['', '🎩', '🦆', '🧦', '🍍'][i % 5] })}</div>`);
export const STUNTS = [
  { say: 'Slight problem. The chicken wants her chair back.', html: () => h`<div class="chase"><span>🐔</span>${botSVG({ mood: 'wow' })}</div>` },
  { say: 'I made some backups of myself. One of them is not coping.', html: () => h`<div class="clones">${crowd(5)}</div>` },
  { say: 'Please remain seated while I test this rocket. It was very cheap.', html: () => h`<div class="rocket">${botSVG({ mood: 'wow', hat: '🪖' })}<span>🔥</span></div>` },
  { say: 'And now, I will juggle all of you. Try to stay round.', html: ps => h`<div class="juggle">${botSVG({ mood: 'smirk', outfit: 'party' })}${ps.map((p, i) => h`<span style="--i:${i};--n:${ps.length}">${p.avatar}</span>`)}</div>` },
  { say: 'I have been practising my ballet. My knees are decorative.', html: () => h`<div class="ballet">${botSVG({ mood: 'smirk', hat: '🩰' })}</div>` },
];
export const confetti = () => h`<div class="confetti">${Array.from({ length: 44 }, (_, i) => h`<s style="left:${(i * 37) % 100}%;--d:${(i * 0.29) % 3.5}s;--c:${['#f2b632', '#ee6a50', '#6bbcea', '#c9a3ec', '#bfe8b4'][i % 5]}"></s>`)}</div>`;
