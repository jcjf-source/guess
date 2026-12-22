import { h, matches, sfx } from '../util.js';
import photos from '../data/photos.js';

const load = src => new Promise(done => { const i = new Image(); i.onload = () => done(true); i.onerror = () => done(false); i.src = src; });

export default {
  id: 'zoomed-in', name: 'Zoomed In', color: '#c9a3ec', min: 2,
  blurb: 'Name the photo before it zooms out.',
  how: ['A photo starts very close up, then slowly zooms out.', 'Type what you think it is. Guess as often as you like.', "The sooner you get it, the more you score. Don't shout it out!"],

  async run(ctx) {
    const list = ctx.deal('photos', photos, ctx.rounds(8), x => x.file);
    for (const [i, item] of list.entries()) {
      await ctx.stunt(i, list.length);
      ctx.where(`Zoomed In: photo ${i + 1} of ${list.length}`);
      const src = `photos/${item.file}`;
      if (!await load(src)) continue;
      const frame = () => ctx.stage(h`<div class="zoom"><div class="frame"><img src="${src}" alt="" style="transform:scale(60)"></div><aside><h2 id="zt">What is it?</h2><div id="feed"></div></aside></div>`);
      const stage = frame(), img = stage.querySelector('img'), feed = stage.querySelector('#feed');
      const [fx, fy] = item.focus ?? [50, 50], from = item.zoom ?? 11;
      await img.decode().catch(() => {});
      // The photo sits letterboxed in its box, so find the focus point within the photo itself.
      const aim = () => {
        const W = img.offsetWidth, H = img.offsetHeight, fit = Math.min(W / img.naturalWidth, H / img.naturalHeight);
        img.style.transformOrigin = `${W / 2 + (fx / 100 - 0.5) * img.naturalWidth * fit}px ${H / 2 + (fy / 100 - 0.5) * img.naturalHeight * fit}px`;
      };
      aim(); img.style.transform = `scale(${from})`;

      const right = new Map(), done = new Set();
      ctx.views(() => ({ type: 'guess' }));
      const wait = ctx.phase({
        secs: 45, done, complete: () => done.size > 0 && ctx.players.every(p => done.has(p.pid)),
        onInput: (p, d) => {
          const text = String(d.text ?? '').trim().slice(0, 40);
          if (!text || done.has(p.pid)) return;
          if ([item.name, ...(item.also ?? [])].some(a => matches(text, a))) {
            const points = Math.round((1000 - 800 * progress()) / 10) * 10;
            right.set(p.pid, points); done.add(p.pid); ctx.award(p, points); sfx.reveal();
            ctx.view(p, { type: 'wait', emoji: '🎉', title: `+${points}`, sub: `Yes, ${item.name}! Keep it secret.` });
            feed.insertAdjacentHTML('afterbegin', h`<p class="yes" style="--c:${p.color}">${p.avatar} ${p.name} got it!</p>`);
            ctx.check();
          } else {
            ctx.note(p, `Not "${text}". Try again!`);
            feed.insertAdjacentHTML('afterbegin', h`<p>${p.avatar} ${text}</p>`);
          }
          while (feed.children.length > 9) feed.lastChild.remove();
        },
      });
      const { start, end } = ctx.clock(), progress = () => Math.min(1, Math.max(0, (Date.now() - start) / (end - start)));
      let running = true;
      const step = () => {
        if (!running || !img.isConnected) return;
        aim();
        // Fully zoomed out with a fifth of the time left, so everyone gets a fair look.
        img.style.transform = `scale(${from ** (1 - Math.min(1, progress() / 0.8))})`;
        requestAnimationFrame(step);
      };
      step();
      try { await wait; } finally { running = false; }

      img.style.transition = 'transform .7s ease-out'; img.style.transform = 'scale(1)';
      stage.querySelector('#zt').textContent = `It's ${item.name}!`;
      if (!right.size) { sfx.wrong(); feed.innerHTML = h`<p>Nobody got it!</p>`; }
      feed.insertAdjacentHTML('afterend', h`<small>Photo: ${item.credit}</small>`);
      if (right.size) ctx.quip('fast', { name: ctx.all.get([...right.keys()][0]).name }, { move: 'jump' });
      else ctx.quip('nobody', {}, { mood: 'sad', move: 'faint' });
      ctx.views(p => ({ type: 'wait', emoji: right.has(p.pid) ? '🎉' : '🔍', title: `+${right.get(p.pid) ?? 0}`, sub: `It was ${item.name}` }));
      await ctx.pause(7.5);
    }
  },
};
