import { h, norm, matches, shuffle, sfx, drawing, pointsOf, INKS } from '../util.js';
import words from '../data/doodles.js';

const LEVELS = [['easy', 1], ['medium', 1.5], ['hard', 2]];
const PLACES = [1000, 800, 600], LATER = 400, DRAWER = 300;
const MOST_INK = 24000; // numbers in one picture, so a scribbler can't slow the TV down

// Spelling is forgiven, but "clown" is not a misspelt "crown": a word that is in the game only counts as itself.
const known = new Set(Object.values(words).flat().flatMap(w => w.split('|')).map(norm));
export const isRight = (text, names) => names.some(a => norm(a) === norm(text)) || (!known.has(norm(text)) && names.some(a => matches(text, a)));

export default {
  id: 'doodle-guess', name: 'Doodle Guess', color: '#f58fb4', min: 3,
  blurb: 'One draws. Everyone races to guess.',
  how: ['Take turns to draw. Pick an easy, medium or hard word on your phone.', 'Everyone else types guesses as fast as they can. No shouting out, and no writing in the picture!', 'Quick guesses score most, and the artist scores for everyone who gets it. Medium words are worth one and a half times the points, and hard words double.'],

  async run(ctx) {
    const order = shuffle(ctx.players), size = ctx.rounds(4); // 2 for a short game, 4 for normal, 7 for long
    const laps = order.length <= 6 ? (size < 4 ? 1 : size > 4 ? 3 : 2) : size > 4 ? 2 : 1;
    const turns = Array.from({ length: laps }, () => order).flat();
    const decks = LEVELS.map(([level]) => ctx.deal('doodle-' + level, words[level], turns.length, x => x));

    for (const [t, artist] of turns.entries()) {
      if (ctx.players.length < 2) { ctx.stage(h`<div class="center"><h1>Not enough players left</h1></div>`); await ctx.pause(4); return; }
      if (!artist.online) continue;
      await ctx.stunt(t, turns.length);
      ctx.where(`Doodle Guess: drawing ${t + 1} of ${turns.length}`);
      const options = LEVELS.map(([level, times], i) => ({ id: level, times, names: decks[i][t].split('|') }));

      ctx.stage(h`<div class="center"><h1 class="ask">${artist.avatar} ${artist.name} is choosing a word</h1><p class="hint">Harder words are worth more points to everyone</p></div>`);
      for (const p of ctx.players) if (p !== artist) ctx.view(p, { type: 'wait', emoji: '✏️', title: 'Get ready to guess', sub: `${artist.name} is choosing a word.` });
      const chosen = await ctx.ask({
        to: [artist], secs: 20,
        view: () => ({ type: 'pick', q: 'What will you draw?', opts: options.map(o => ({ id: o.id, label: o.names[0], tag: o.times > 1 ? `×${o.times} points` : 'Easy' })) }),
        accept: (p, d) => { const o = options.find(x => x.id === d.id); return o ? { v: o } : { err: 'Pick one' }; },
      });
      if (!artist.online) continue;
      const { id: level, times, names } = chosen.get(artist.pid) ?? options[0], word = names[0];

      // The artist's phone is sent this same list, so a phone that drops out gets the picture back.
      const strokes = [], right = new Map(), done = new Set();
      const guessers = ctx.players.filter(p => p !== artist);
      const worth = times > 1 ? `${level[0].toUpperCase()}${level.slice(1)} word: ×${times} points` : 'Easy word';
      const stage = ctx.stage(h`<div class="studio">${drawing([])}<aside><p>${worth}</p><h2>${artist.avatar} ${artist.name} is drawing</h2><div id="feed"></div></aside></div>`);
      const svg = stage.querySelector('svg'), feed = stage.querySelector('#feed');
      ctx.view(artist, { type: 'doodle', word, strokes });
      guessers.forEach(p => ctx.view(p, { type: 'guess' }));

      const sketch = d => {
        if (d.clear) { strokes.length = 0; svg.innerHTML = ''; return; }
        if (d.undo) { if (strokes.pop()) svg.lastElementChild.remove(); return; }
        if (!Array.isArray(d.ink) || strokes.reduce((n, s) => n + s.p.length, 0) > MOST_INK) return;
        if (d.start) {
          strokes.push({ c: INKS[d.c] ?? INKS[0], p: [] });
          const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
          line.setAttribute('stroke', strokes[strokes.length - 1].c); svg.appendChild(line);
        }
        const now = strokes[strokes.length - 1]; if (!now) return;
        const ink = d.ink.slice(0, 1600).map(n => Math.max(0, Math.min(1000, Number(n) || 0)));
        if (ink.length % 2) ink.pop();
        now.p.push(...ink); svg.lastElementChild.setAttribute('points', pointsOf(now.p));
      };
      // A phone that locks or refreshes is usually back in seconds, so don't end the turn straight away.
      let gone = 0;
      const left = () => { if (artist.online) gone = 0; else gone = gone || Date.now(); return gone > 0 && Date.now() - gone > 8000; };
      const watch = setInterval(() => ctx.check(), 1000);
      try { await ctx.phase({
        secs: 60, done, complete: () => left() || (done.size > 0 && guessers.every(p => done.has(p.pid) || !p.online)),
        onInput: (p, d) => {
          if (p === artist) { sketch(d); return; }
          const text = String(d.text ?? '').trim().slice(0, 40);
          if (!text || done.has(p.pid) || !guessers.includes(p)) return;
          if (isRight(text, names)) {
            const points = (PLACES[right.size] ?? LATER) * times;
            right.set(p.pid, points); done.add(p.pid); ctx.award(p, points); ctx.award(artist, DRAWER * times); sfx.reveal();
            ctx.view(p, { type: 'wait', emoji: '🎉', title: `+${points}`, sub: `Yes, ${word}! Keep it secret.` });
            feed.insertAdjacentHTML('afterbegin', h`<p class="yes">${p.avatar} ${p.name} got it!</p>`);
            ctx.check();
          } else {
            ctx.note(p, `Not "${text}". Try again!`);
            feed.insertAdjacentHTML('afterbegin', h`<p>${p.avatar} ${text}</p>`);
          }
          while (feed.children.length > 7) feed.lastChild.remove();
        },
      }); } finally { clearInterval(watch); }

      const earned = right.size * DRAWER * times;
      ctx.stage(h`<div class="studio">${drawing(strokes)}<aside><p>${worth}</p><h2>It was ${word}!</h2>
        <p class="big ${right.size > 6 ? 'two' : ''}">${right.size ? h`${[...right].map(([pid, n]) => h`<span class="tally">${ctx.all.get(pid).avatar} ${ctx.all.get(pid).name}: +${n}</span>`)}<span class="tally">✏️ ${artist.name}: +${earned}</span>` : 'Nobody got it!'}</p></aside></div>`);
      if (right.size) ctx.quip('doodled', { name: ctx.all.get([...right.keys()][0]).name }, { move: 'jump' });
      else { sfx.wrong(); ctx.quip('undoodled', {}, { mood: 'sad', move: 'faint' }); }
      ctx.views(p => p === artist
        ? { type: 'wait', emoji: right.size ? '🎨' : '🙈', title: `+${earned}`, sub: right.size ? `${right.size} of ${guessers.length} guessed your ${word}` : `Nobody guessed your ${word}` }
        : { type: 'wait', emoji: right.has(p.pid) ? '🎉' : '🤔', title: `+${right.get(p.pid) ?? 0}`, sub: `It was ${word}` });
      await ctx.pause(7);
    }
  },
};
