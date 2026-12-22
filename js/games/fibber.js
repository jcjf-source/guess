import { h, norm, matches, shuffle, sfx } from '../util.js';
import prompts from '../data/fibs.js';

export default {
  id: 'fibber', name: 'Fibber', color: '#ee6a50', min: 2,
  blurb: 'Invent a lie. Spot the truth.',
  how: ['A strange but true fact appears with a word missing.', 'Make up a believable fake answer. Stuck? Tap "Give me an idea".', 'Then find the real one: 1000 points if you do, and 500 for each person your fib fools.'],

  async run(ctx) {
    const list = ctx.deal('fibs', prompts, ctx.rounds(5), x => x.q);
    for (const [i, item] of list.entries()) {
      await ctx.stunt(i, list.length);
      ctx.where(`Fibber: fact ${i + 1} of ${list.length}`);
      const filled = word => { const [a, b] = item.q.split('___'); return h`${a}<mark>${word ?? '\u2003\u2003\u2003\u2003'}</mark>${b}`; };
      ctx.stage(h`<div class="center"><h1 class="ask">${filled()}</h1><p class="hint">Write a fib to fill the gap</p></div>`);

      ctx.read(item.q);
      if (list[i + 1]) ctx.prepare(list[i + 1].q);

      const who = ctx.players;
      // Spread the ideas out so two people rarely get the same one first.
      const ideas = shuffle(item.fibs);
      const lies = await ctx.ask({
        to: who, secs: 75,
        view: p => { const n = who.indexOf(p) % ideas.length; return { type: 'text', q: item.q, max: 40, idea: [...ideas.slice(n), ...ideas.slice(0, n)] }; },
        accept: (p, d) => {
          const text = String(d.text ?? '').trim().replace(/\s+/g, ' ').replace(/[.!?,]+$/, '').slice(0, 40).toLowerCase();
          if (!norm(text)) return { err: 'Write something first' };
          if ([item.a, ...(item.also ?? [])].some(a => matches(text, a))) return { err: "That's too close to the truth! Make something up." };
          return { v: text };
        },
        after: (p, v) => ({ type: 'wait', emoji: '🤫', title: 'Good fib!', sub: `You wrote "${v}"` }),
      });

      // Identical fibs share one option; small groups get extra fibs from the house.
      const options = [{ text: item.a.toLowerCase(), truth: true, by: [], picks: [] }];
      for (const [pid, text] of lies) {
        const twin = options.find(o => !o.truth && norm(o.text) === norm(text));
        if (twin) twin.by.push(pid); else options.push({ text, by: [pid], picks: [] });
      }
      for (const text of ideas) if (options.length < 5 && !options.some(o => norm(o.text) === norm(text))) options.push({ text, by: [], picks: [] });
      const board = shuffle(options); board.forEach((o, n) => { o.id = String(n); });

      const show = (lit, open) => ctx.stage(h`<div class="center"><h2>${filled(open ? item.a : null)}</h2><div class="options ${board.length > 8 ? 'many' : ''}">${board.map(o => h`<div class="option ${lit === o ? 'lit' : lit ? 'dim' : ''} ${open && o.truth ? 'true' : ''}">
        <b>${o.text}</b>${(lit === o || o.shown) && h`<span>${o.truth ? 'The truth!' : o.by.length ? `Fib by ${o.by.map(id => ctx.all.get(id).name).join(' & ')}` : 'Our fib'}</span>`}
        <i>${(lit === o || o.shown) && o.picks.map(id => ctx.all.get(id).avatar).join(' ')}</i></div>`)}</div></div>`);
      show();
      const votes = await ctx.ask({
        secs: 50,
        view: p => ({ type: 'pick', q: 'Which one is true?', opts: board.filter(o => !o.by.includes(p.pid)).map(o => ({ id: o.id, label: o.text })) }),
        accept: (p, d) => { const o = board.find(x => x.id === d.id); return o && !o.by.includes(p.pid) ? { v: o } : { err: 'Pick another one' }; },
      });
      for (const [pid, o] of votes) o.picks.push(pid);

      ctx.views(() => ({ type: 'wait', emoji: '📺', title: 'Look up!', sub: 'Who fooled who?' }));
      const gained = new Map(), give = (pid, n) => { gained.set(pid, (gained.get(pid) ?? 0) + n); ctx.award(ctx.all.get(pid), n); };
      for (const o of board.filter(x => !x.truth && x.picks.length).sort((a, b) => a.picks.length - b.picks.length)) {
        show(o); sfx.wrong(); o.shown = true;
        o.by.forEach(pid => give(pid, 500 * o.picks.length));
        if (o.by.length) ctx.quip('fooled', { name: o.by.map(id => ctx.all.get(id).name).join(' and ') }, { mood: 'smirk', move: 'wobble' });
        else ctx.quip('house', {}, { mood: 'smirk', move: 'dance' });
        await ctx.pause(5.5);
      }
      const truth = board.find(o => o.truth); truth.shown = true;
      truth.picks.forEach(pid => give(pid, 1000));
      show(truth, true); sfx.reveal();
      ctx.quip(truth.picks.length ? 'truth' : 'notruth', {}, { mood: 'wow', move: 'jump' });
      ctx.views(p => ({ type: 'wait', emoji: truth.picks.includes(p.pid) ? '🧠' : gained.get(p.pid) ? '😈' : '🙈', title: `+${gained.get(p.pid) ?? 0}`, sub: truth.picks.includes(p.pid) ? 'You found the truth!' : gained.get(p.pid) ? 'Your fib fooled someone!' : `It was "${item.a}"` }));
      await ctx.pause(8);
    }
  },
};
