import { h, shuffle, sfx, drawing, pointsOf } from '../util.js';
import categories from '../data/words.js';

export default {
  id: 'odd-artist-out', name: 'Odd Artist Out', color: '#6bbcea', min: 3,
  blurb: 'One of you is only pretending to know.',
  how: ['Everyone gets the same secret word, except one person who only sees the category.', 'Take turns adding one line to a shared drawing. Show you know it, but not too clearly!', 'Vote for the odd one out. If caught, they can still steal points by guessing the word.'],

  async run(ctx) {
    const list = ctx.deal('categories', categories, Math.min(ctx.rounds(3), categories.length), x => x.name);
    for (const [i, cat] of list.entries()) {
      const label = `Odd Artist Out: drawing ${i + 1} of ${list.length}`;
      await ctx.stunt(i, list.length);
      ctx.where(label);
      const order = shuffle(ctx.players);
      if (order.length < 3) { ctx.stage(h`<div class="center"><h1>Not enough players left</h1><p class="hint">This game needs at least 3.</p></div>`); await ctx.pause(4); return; }
      const word = shuffle(cat.words)[0];
      // Never the first to draw: with an empty page they would have nothing to copy.
      const odd = order[1 + Math.floor(Math.random() * (order.length - 1))];
      const secret = p => ({ cat: cat.name, word: p === odd ? null : word });

      ctx.stage(h`<div class="center"><p class="hint">The category is</p><h1 class="ask">${cat.name}</h1><p class="hint">Hold the button on your phone to see your secret. Keep it hidden!</p></div>`);
      await ctx.ask({
        to: order, secs: 40, view: p => ({ type: 'secret', ...secret(p) }), accept: () => ({ v: 1 }),
        after: p => ({ type: 'wait', emoji: '🤫', title: 'Shh!', sub: 'Drawing starts soon.', ...secret(p) }),
      });

      const strokes = [], laps = order.length <= 6 ? 2 : 1;
      const turns = Array.from({ length: laps }, () => order).flat();
      for (const [t, artist] of turns.entries()) {
        if (!artist.online) continue;
        ctx.where(`${label}. Line ${t + 1} of ${turns.length}`);
        const now = { c: artist.color, a: artist.avatar, by: artist.pid, p: [] };
        const stage = ctx.stage(h`<div class="studio">${drawing([...strokes, now])}<aside><p>${cat.name}</p><h2>${artist.avatar} ${artist.name} is drawing</h2>
          <ol>${order.map(p => h`<li class="${p === artist ? 'now' : ''}" style="--c:${p.color}"><i>${p.avatar}</i>${p.name}</li>`)}</ol></aside></div>`);
        const line = stage.querySelector('polyline:last-of-type');
        for (const p of ctx.players) ctx.view(p, p === artist
          ? { type: 'draw', strokes: strokes.map(s => ({ c: s.c, p: s.p })), color: p.color, ...secret(p) }
          : { type: 'wait', emoji: '👀', title: `${artist.name} is drawing`, sub: 'Watch the TV.', ...(order.includes(p) ? secret(p) : {}) });
        if (t % 3 === 2) ctx.quip('drawing', {}, { mood: 'smirk', aloud: false });
        let kept = false;
        await ctx.phase({
          secs: 25, complete: () => kept || !artist.online,
          onInput: (p, d) => {
            if (p !== artist) return;
            if (d.redo) now.p = [];
            if (Array.isArray(d.ink) && now.p.length < 1700) now.p.push(...d.ink.slice(0, 1600).map(n => Math.max(0, Math.min(1000, Number(n) || 0))));
            if (now.p.length % 2) now.p.pop();
            line.setAttribute('points', pointsOf(now.p));
            if (d.keep) { kept = true; ctx.check(); }
          },
        });
        if (now.p.length) strokes.push(now);
      }

      ctx.where(label);
      const gallery = (title, sub) => ctx.stage(h`<div class="studio">${drawing(strokes, true)}<aside><p>${cat.name}</p><h2>${title}</h2><p class="big">${sub}</p></aside></div>`);
      gallery('Who was only pretending?', 'Talk it over, then vote on your phone.');
      ctx.quip('vote', {}, { mood: 'smirk', move: 'wobble' });
      const votes = await ctx.ask({
        to: ctx.players.filter(p => order.includes(p)), secs: 60,
        view: p => ({ type: 'pick', q: 'Who is the odd one out?', opts: order.filter(x => x !== p).map(x => ({ id: x.pid, label: x.name, a: x.avatar, c: x.color })) }),
        accept: (p, d) => { const x = order.find(o => o.pid === d.id); return x && x !== p ? { v: x } : { err: 'Pick someone else' }; },
      });
      const tally = order.map(p => ({ p, n: [...votes.values()].filter(v => v === p).length })).sort((a, b) => b.n - a.n);
      const top = tally[0].n, caught = top > 0 && tally[0].p === odd && tally[1].n < top;
      const tied = top > 0 && tally[1].n === top;

      ctx.views(() => ({ type: 'wait', emoji: '📺', title: 'Look up!', sub: 'The votes are in.' }));
      gallery(top === 0 ? 'Nobody voted!' : tied ? "It's a tie!" : `${tally[0].p.name} got the most votes`, h`${tally.filter(x => x.n).map(x => h`<span class="tally">${x.p.avatar} ${x.p.name}: ${x.n}</span>`)}`);
      await ctx.pause(5);

      const spotters = [...votes].filter(([, v]) => v === odd).map(([pid]) => ctx.all.get(pid));
      const gained = new Map(), give = (p, n) => { gained.set(p, (gained.get(p) ?? 0) + n); ctx.award(p, n); };
      let title, sub;
      if (caught) {
        gallery(`${odd.name} was the odd one out!`, `Can ${odd.name} guess the word and steal the points?`); sfx.wrong();
        ctx.quip('caught', { name: odd.name }, { mood: 'wow', move: 'jump' });
        for (const p of ctx.players) if (p !== odd) ctx.view(p, { type: 'wait', emoji: '🤞', title: 'You caught them!', sub: `${odd.name} gets one guess at the word.` });
        const options = shuffle([word, ...shuffle(cat.words.filter(w => w !== word)).slice(0, 5)]);
        const steal = await ctx.ask({
          to: [odd], secs: 30, view: () => ({ type: 'pick', q: 'What was everyone drawing?', opts: options.map(w => ({ id: w, label: w })) }),
          accept: (p, d) => options.includes(d.id) ? { v: d.id } : { err: 'Pick one' },
        });
        const pick = steal.get(odd.pid);
        if (pick === word) { title = `${odd.name} guessed it!`; sub = `The word was ${word}. ${odd.name} steals 750 points.`; give(odd, 750); }
        else { title = pick ? `"${pick}"? Nope!` : 'No guess!'; sub = `The word was ${word}. Every artist gets 500 points.`; order.filter(p => p !== odd).forEach(p => give(p, 500)); }
      } else {
        title = `${odd.name} got away with it!`; sub = `The word was ${word}. ${odd.name} earns 1500 points.`; give(odd, 1500);
        ctx.quip('escaped', { name: odd.name }, { mood: 'wow', move: 'spin' });
      }
      spotters.forEach(p => give(p, 500));
      gallery(title, h`${sub} ${spotters.length > 0 && h`<br>+500 for spotting them: ${spotters.map(p => p.name).join(', ')}`}`); sfx.reveal();
      ctx.views(p => ({ type: 'wait', emoji: p === odd ? '🎭' : '🎨', title: `+${gained.get(p) ?? 0}`, sub: `The word was ${word}. ${p === odd ? 'You were' : `${odd.name} was`} the odd one out.` }));
      await ctx.pause(10);
    }
  },
};
