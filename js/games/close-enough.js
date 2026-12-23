import { h, fmt, sfx } from '../util.js';
import questions from '../data/numbers.js';

const PRIZES = [1000, 700, 500, 300, 200];

export default {
  id: 'close-enough', name: 'Close Enough', color: '#f2b632', min: 2,
  blurb: 'Guess the number. Nearest wins.',
  how: ['A question with a number for an answer appears here.', 'Type your best guess on your phone.', 'The closest guesses score the most. Spot on earns a bonus.'],

  async run(ctx) {
    const list = ctx.deal('numbers', questions, ctx.rounds(8), x => x.q);
    for (const [i, item] of list.entries()) {
      await ctx.stunt(i, list.length);
      ctx.where(`Close Enough: question ${i + 1} of ${list.length}`);
      ctx.stage(h`<div class="center"><h1 class="ask">${item.q}</h1><p class="hint">${item.unit ? `Answer in ${item.unit}` : 'Type a number'}</p></div>`);
      ctx.read(item.q);
      if (list[i + 1]) ctx.prepare(list[i + 1].q);
      const guesses = await ctx.ask({
        secs: 40,
        view: () => ({ type: 'number', q: item.q, unit: item.unit ?? '' }),
        accept: (p, d) => {
          const n = Number(String(d.text ?? '').replace(/[,\s]/g, ''));
          return Number.isFinite(n) && Math.abs(n) < 1e12 && String(d.text).trim() ? { v: n } : { err: 'Just a number, please' };
        },
        after: (p, v) => ({ type: 'wait', emoji: '🔒', title: fmt(v), sub: 'Locked in. Waiting for the others…' }),
      });

      const off = g => Math.abs(g.n - item.a);
      const all = [...guesses].map(([pid, n]) => ({ p: ctx.all.get(pid), n }));
      const byDistance = [...all].sort((a, b) => off(a) - off(b));
      for (const g of all) {
        g.place = byDistance.findIndex(x => off(x) === off(g));
        g.points = (PRIZES[g.place] ?? 100) + (off(g) === 0 ? 500 : 0);
      }
      const line = [...all].sort((a, b) => a.n - b.n);
      const show = open => {
        const cards = line.map(g => h`<div class="guess ${open && g.place === 0 ? 'best' : ''}" style="--c:${g.p.color}"><i>${g.p.avatar}</i><span>${g.p.name}</span><b>${fmt(g.n)}</b><em>${open ? `+${g.points}` : ''}</em></div>`);
        if (open) cards.splice(line.filter(g => g.n < item.a).length, 0, h`<div class="truth"><span>Answer</span><b>${fmt(item.a)}</b></div>`);
        ctx.stage(h`<div class="center"><h2>${item.q}</h2><div class="line">${cards}</div>${open ? h`<p class="hint">${item.note ?? ''}</p>` : h`<p class="hint">${all.length ? 'And the answer is…' : 'No guesses this time!'}</p>`}</div>`);
      };
      show(false);
      await ctx.pause(3);
      show(true); sfx.reveal();
      all.forEach(g => ctx.award(g.p, g.points));
      const best = byDistance[0], worst = byDistance[byDistance.length - 1];
      if (!best) ctx.quip('noguess', {}, { mood: 'sad' });
      else if (off(best) === 0) ctx.quip('exact', { name: best.p.name }, { mood: 'wow', move: 'jump' });
      else if (all.length > 2 && off(worst) > 5 * Math.max(10, Math.abs(item.a)) && !/year/.test(item.q)) ctx.quip('wild', { name: worst.p.name, n: fmt(worst.n) }, { mood: 'smirk', move: 'wobble' });
      else ctx.quip('close', { name: best.p.name }, { move: 'boing' });
      ctx.views(p => {
        const g = all.find(x => x.p === p);
        return g ? { type: 'wait', emoji: g.place === 0 ? '🎯' : '👍', title: `+${g.points}`, sub: off(g) === 0 ? 'Spot on!' : `The answer was ${fmt(item.a)}` }
          : { type: 'wait', emoji: '⏰', title: 'No guess', sub: `The answer was ${fmt(item.a)}` };
      });
      await ctx.pause(9);
    }
  },
};
