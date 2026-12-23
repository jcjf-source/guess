import { h, norm, matches, sfx } from '../util.js';
import prompts from '../data/same-brain.js';

const EACH = 300;
const plain = s => norm(s).replace(/s$/, '');

// Puts people who meant the same thing together, biggest group first. answers: Map of pid -> what they typed.
export function group(answers, known) {
  const names = known.map(k => k.split('|')), groups = new Map();
  for (const [pid, text] of answers) {
    const near = () => names.map(list => ({ list, n: Math.max(0, ...list.filter(x => matches(text, x)).map(x => x.length)) })).sort((a, b) => b.n - a.n)[0];
    let found = names.find(list => list.some(x => plain(x) === plain(text)));
    if (!found) { const best = near(); if (best?.n) found = best.list; }
    let key = found?.[0];
    // Not one we expected: see if anyone else thought of it too.
    if (!key) key = [...groups.values()].find(g => g.odd && (matches(text, g.text) || matches(g.text, text)))?.text ?? text;
    if (!groups.has(key)) groups.set(key, { text: key, odd: !found, by: [] });
    groups.get(key).by.push(pid);
  }
  return [...groups.values()].sort((a, b) => b.by.length - a.by.length);
}

export default {
  id: 'same-brain', name: 'Same Brain', color: '#8fd06f', min: 2,
  blurb: 'Think of what everyone else will say.',
  how: ['Everyone gets the same easy question, like "Name a fruit".', 'Type the answer you think most people will give. No talking!', `Score ${EACH} points for every other person who said the same. Being original gets you nothing!`],

  async run(ctx) {
    const list = ctx.deal('same-brain', prompts, ctx.rounds(8), x => x.q);
    for (const [i, item] of list.entries()) {
      await ctx.stunt(i, list.length);
      ctx.where(`Same Brain: question ${i + 1} of ${list.length}`);
      ctx.stage(h`<div class="center"><h1 class="ask">${item.q}</h1><p class="hint">Say what you think everyone else will say</p></div>`);
      ctx.read(item.q);
      if (list[i + 1]) ctx.prepare(list[i + 1].q);
      const answers = await ctx.ask({
        secs: 45,
        view: () => ({ type: 'text', q: item.q, max: 30 }),
        accept: (p, d) => {
          const text = String(d.text ?? '').trim().replace(/\s+/g, ' ').replace(/[.!?,]+$/, '').slice(0, 30).toLowerCase();
          return norm(text) ? { v: text } : { err: 'Write something first' };
        },
        after: (p, v) => ({ type: 'wait', emoji: '🤫', title: 'Shh!', sub: `You said "${v}". Who else did?` }),
      });

      const groups = group(answers, item.a), top = groups[0]?.by.length ?? 0;
      const worth = g => (g.by.length - 1) * EACH;
      const person = pid => ctx.all.get(pid);
      const show = (seen, hint) => ctx.stage(h`<div class="center"><h2>${item.q}</h2>${groups.length > 0 && h`<div class="options ${groups.length > 8 ? 'many' : ''}">${groups.map(g => seen(g)
        ? h`<div class="option ${g.by.length > 1 && g.by.length === top ? 'true' : ''}"><b>${g.text}</b><span>${g.by.length > 1 ? `+${worth(g)} each` : `Just ${person(g.by[0]).name}`}</span><i>${g.by.map(pid => person(pid).avatar).join(' ')}</i></div>`
        : h`<div class="option"><b>?</b></div>`)}</div>`}<p class="hint">${hint}</p></div>`);

      ctx.views(() => ({ type: 'wait', emoji: '📺', title: 'Look up!', sub: 'Who had the same brain?' }));
      // Loners first, then the smaller groups, then the biggest.
      if (top > 1) {
        const steps = [
          [g => g.by.length === 1, 'Out on their own…'],
          [g => g.by.length > 1 && g.by.length < top, 'Some brains were sharing…'],
        ].filter(([test]) => groups.some(test));
        let shown = () => false;
        if (!steps.length) { show(shown, 'And you said…'); await ctx.pause(2); }
        for (const [test, hint] of steps) {
          const before = shown; shown = g => before(g) || test(g);
          show(shown, hint); sfx.lock(); await ctx.pause(3.5);
        }
      }
      for (const g of groups) if (g.by.length > 1) g.by.forEach(pid => ctx.award(person(pid), worth(g)));
      const all = top > 1 && groups.length === 1;
      show(() => true, !top ? 'No answers this time!' : top === 1 ? 'No matches. No points!' : all ? 'One giant brain!' : '');
      if (top > 1) sfx.reveal(); else sfx.wrong();
      if (!top) ctx.quip('noguess', {}, { mood: 'sad' });
      else if (top === 1) ctx.quip('nobrain', {}, { mood: 'sad', move: 'wobble' });
      else if (all) ctx.quip('onebrain', {}, { mood: 'wow', move: 'jump' });
      else ctx.quip('samebrain', {}, { mood: 'happy', move: 'boing' });
      ctx.views(p => {
        const g = groups.find(x => x.by.includes(p.pid));
        if (!g) return { type: 'wait', emoji: '⏰', title: 'No answer', sub: 'Be quick on the next one!' };
        const others = g.by.filter(pid => pid !== p.pid).map(pid => person(pid).name);
        return others.length ? { type: 'wait', emoji: '🧠', title: `+${worth(g)}`, sub: `Same brain as ${others.join(', ')}` }
          : { type: 'wait', emoji: '🦄', title: '+0', sub: `Nobody else said "${answers.get(p.pid)}"` };
      });
      await ctx.pause(7);
    }
  },
};
