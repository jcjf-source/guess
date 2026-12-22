// Claude, your host: the drawing, the voice, and where he stands on the TV.
import { h, sfx, store, liveAudio } from './util.js';

const RAYS = Array.from({ length: 8 }, (_, i) => i * 45);
export const botSVG = ({ mood = 'happy', outfit = '', hat = '' } = {}) => h`<svg class="claude m-${mood} o-${outfit}" viewBox="-12 -34 224 256" aria-hidden="true">
  <g class="whole">
    <g class="legs" fill="none" stroke="#8f4027" stroke-width="12" stroke-linecap="round"><path d="M80 176v24"/><path d="M121 176v24"/></g>
    <path d="M52 212c0-11 9-17 20-17h17v17z" fill="#3f7fd6"/><path d="M52 211h38" stroke="#fff" stroke-width="5"/>
    <path d="M112 184h20v14c12 0 18 6 18 14h-38z" fill="#f2b632"/><path d="M112 190h20" stroke="#b9851a" stroke-width="4"/>
    <g class="arm left"><path d="M54 148q-34 2-38 26" fill="none" stroke="#c4623f" stroke-width="12" stroke-linecap="round"/><circle cx="15" cy="178" r="11" fill="#fff6e3"/></g>
    <g class="arm right"><path d="M146 148q34 0 40-32" fill="none" stroke="#c4623f" stroke-width="12" stroke-linecap="round"/><circle cx="187" cy="110" r="11" fill="#fff6e3"/>
      <g class="only odd-artist-out"><path d="M172 128l28-52" stroke="#7a4a21" stroke-width="6" stroke-linecap="round"/><path d="M197 82l-3-16 14-12 2 20z" fill="#6bbcea"/></g></g>
    <rect x="46" y="126" width="108" height="58" rx="27" fill="#c4623f"/>
    <circle cx="86" cy="164" r="5" fill="#f2b632"/><circle cx="101" cy="167" r="5" fill="#6bbcea"/><circle cx="116" cy="164" r="5" fill="#c9a3ec"/>
    <path d="M100 145l-24-11v22zM100 145l24-11v22z" fill="#c9a3ec"/><circle cx="100" cy="145" r="6" fill="#8d63b8"/>
    <g class="head">
      <g class="antenna"><path d="M100 40q-10-6 0-12t0-12" fill="none" stroke="#8f4027" stroke-width="5"/><g class="spark" stroke="#f2b632" stroke-width="7" stroke-linecap="round">${RAYS.map(a => h`<path d="M100 2v-17" transform="rotate(${a} 100 2)"/>`)}</g></g>
      <circle cx="26" cy="86" r="13" fill="#2f8f83"/><circle cx="174" cy="86" r="13" fill="#2f8f83"/>
      <rect x="28" y="36" width="144" height="100" rx="42" fill="#e07f5c"/><rect x="42" y="50" width="116" height="74" rx="30" fill="#fff6e3"/>
      <circle cx="58" cy="100" r="8" fill="#f7b3a0"/><circle cx="142" cy="100" r="8" fill="#f7b3a0"/>
      <g class="eyes" stroke="#1d1b19" stroke-width="4"><circle cx="78" cy="78" r="18" fill="#fff"/><circle cx="124" cy="80" r="13" fill="#fff"/><g class="pupils" stroke="none" fill="#1d1b19"><circle cx="81" cy="79" r="8"/><circle cx="125" cy="81" r="6"/></g></g>
      <g class="brows" stroke="#8f4027" stroke-width="6" stroke-linecap="round"><path d="M62 56l24-5"/><path d="M114 60l20 3"/></g>
      <g class="mouths" fill="#7a2418"><path class="happy" d="M82 102q20 5 38 0q-4 18-19 18t-19-18z"/><ellipse class="wow" cx="101" cy="110" rx="9" ry="10"/><path class="smirk sad" d="" fill="none"/>
        <path class="smirk" d="M84 110q22 8 36-6" fill="none" stroke="#7a2418" stroke-width="6" stroke-linecap="round"/><path class="sad" d="M84 115q17-14 34 0" fill="none" stroke="#7a2418" stroke-width="6" stroke-linecap="round"/><ellipse class="talk" cx="101" cy="109" rx="14" ry="9"/></g>
      <g class="only close-enough"><path d="M100 8l64 20-64 20-64-20z" fill="#1d1b19"/><path d="M154 30v26" stroke="#f2b632" stroke-width="4"/><circle cx="154" cy="60" r="6" fill="#f2b632"/><g fill="none" stroke="#d7263d" stroke-width="6"><circle cx="78" cy="78" r="24"/><circle cx="125" cy="80" r="20"/></g></g>
      <g class="only fibber"><g class="nose"><rect x="98" y="88" width="78" height="13" rx="6.500" fill="#e07f5c" stroke="#8f4027" stroke-width="3"/><path d="M150 88q0-16 15-17 1 14-15 17z" fill="#23924a"/></g></g>
      <g class="only odd-artist-out"><path d="M40 42q-8-34 54-36 74-2 66 32-60-14-120 4z" fill="#d7263d"/><path d="M98 6l4-14" stroke="#d7263d" stroke-width="7" stroke-linecap="round"/><path d="M101 101q-14-10-28 2-6 4-10-3M101 101q14-10 28 2 6 4 10-3" fill="none" stroke="#1d1b19" stroke-width="6" stroke-linecap="round"/></g>
      <g class="only zoomed-in"><path d="M56 104l-32 44" stroke="#7a4a21" stroke-width="12" stroke-linecap="round"/><circle cx="76" cy="78" r="37" fill="#fff" stroke="#8d63b8" stroke-width="9"/><circle class="bigpupil" cx="80" cy="80" r="19" fill="#1d1b19"/><circle cx="87" cy="72" r="6" fill="#fff"/></g>
      <g class="only party"><path d="M66 42L104-26l34 66q-36-12-72 2z" fill="#c9a3ec"/><path d="M80 18l40 2M92-4l22 2" stroke="#f2b632" stroke-width="7"/><circle cx="104" cy="-26" r="8" fill="#d7263d"/></g>
      ${hat && h`<text class="silly" x="100" y="38" text-anchor="middle" font-size="58">${hat}</text>`}
    </g>
  </g></svg>`;

const speakable = text => text.replace(/[^\p{L}\p{N}\p{P}\s£+°]/gu, '').replace(/_{2,}/g, 'hmm hmm hmm');
export const readingTime = text => Math.max(2.4, text.length * 0.068 + 1);

export function createBot(root, onVoice) {
  root.insertAdjacentHTML('beforeend', h`<div id="bot"></div><div id="bubble" hidden></div>`);
  const el = root.querySelector('#bot'), bubble = root.querySelector('#bubble');
  let look = {}, voiceOn = store.get('gn-voice', true), turn = 0, hide;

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
  const worker = new Worker(new URL('./voice-worker.js', import.meta.url), { type: 'module' });
  const made = new Map(), later = [];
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
    if (!voiceOn) return;
    for (const t of texts.map(speakable)) if (!made.has(t) && !later.some(j => j.text === t)) later.push({ text: t });
    next();
  }

  // Resolves when he has finished talking, or after a fair reading time if there is no voice.
  function say(text, { mood = 'happy', move, aloud = true, show = true } = {}) {
    hush();
    const mine = turn, secs = readingTime(text);
    if (look.mood !== mood) { look = { ...look, mood }; draw(); }
    act(move);
    if (show) { bubble.textContent = text; bubble.hidden = false; bubble.getAnimations().forEach(a => { a.cancel(); a.play(); }); }
    el.classList.add('talking');
    return new Promise(done => {
      const finish = () => { if (mine !== turn) return done(); el.classList.remove('talking'); done(); hide = setTimeout(() => { if (mine === turn) bubble.hidden = true; }, 2500); };
      const read = new Promise(r => setTimeout(r, secs * 1000));
      if (!aloud || !voiceOn || status !== 'ready' || !liveAudio()) { read.then(finish); return; }
      const least = new Promise(r => setTimeout(r, secs * 600));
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
    move: act,
    wear(outfit = '', hat = '') { look = { ...look, outfit, hat }; draw(); },
    away(yes) { el.classList.toggle('away', yes); },
    get voiceOn() { return voiceOn; },
    toggleVoice() { voiceOn = !voiceOn; store.set('gn-voice', voiceOn); if (!voiceOn) quiet(); },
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
