// The TV. It owns all game state; phones only show what it sends them.
import { h, shuffle, sfx, store, wakeAudio, keepAwake, fmt } from './util.js';
import { createBot, readingTime, STUNTS, VOICES, confetti } from './bot.js';
import lines from './data/lines.js';
import closeEnough from './games/close-enough.js';
import doodleGuess from './games/doodle-guess.js';
import fibber from './games/fibber.js';
import oddArtist from './games/odd-artist.js';
import sameBrain from './games/same-brain.js';
import zoomedIn from './games/zoomed-in.js';

export const GAMES = [closeEnough, fibber, oddArtist, zoomedIn, sameBrain, doodleGuess];
export const PREFIX = 'guess-night-7q-';
const COLORS = ['#d7263d', '#1b7fd1', '#23924a', '#e07a00', '#8338c4', '#00959c', '#d6348f', '#7a4a21', '#3d4fd6', '#6f8a00', '#5b6470', '#111111'];
const LENGTHS = { short: 0.5, normal: 1, long: 1.75 };
const PACES = { quick: 0.7, normal: 1, relaxed: 1.6 };
const MAX = COLORS.length;
const SPEED = Number(new URLSearchParams(location.search).get('speed')) || 1; // for testing
class Quit extends Error {}

export function startHost(app) {
  const saved = store.get('gn-room', null, sessionStorage);
  let code = saved?.code ?? newCode();
  const players = new Map((saved?.players ?? []).map(p => [p.pid, { ...p, score: 0, online: false, k: 0, view: null }]));
  const cfg = { game: 'close-enough', length: 'normal', pace: 'normal', ...store.get('gn-cfg', {}) };
  if (!GAMES.some(g => g.id === cfg.game)) cfg.game = GAMES[0].id;
  let greeted = false, lastChat = Date.now(), lastPoke = 0;
  let crash = '', peer, playing = null, phase = null, keySeq = Date.now(), busyId = 0, netOk = false;

  document.documentElement.className = 'tv';
  app.innerHTML = h`<header><b class="brand">Game Night</b><small class="brand voicecredit">Voices: Jenny (Dioco), VCTK (CC BY 4.0)</small><span class="botslot"></span><span class="bubslot"></span><span id="where"></span><span id="timer" hidden></span>
    <span class="tools"><button id="skip" hidden>Skip</button><button id="quit" hidden>End game</button><button id="voice"></button><button id="full">Full screen</button><button id="close">Close room</button></span></header>
    <main id="stage"></main><footer id="strip"></footer>`;
  const $ = id => document.getElementById(id);
  let voiceState = 'loading', voicePct = 0;
  const bot = createBot(app, (state, pct = 0) => { voiceState = state; voicePct = pct; showVoice(); }), bags = {}, introduced = new Set();
  // Works through every line before repeating one.
  const line = (key, fill = {}, list = lines[key]) => {
    if (!bags[key]?.length) bags[key] = shuffle(list);
    const original = bags[key].pop(), text = original.replace(/\{(\w+)\}/g, (_, k) => fill[k] ?? '');
    if (text !== original) bot.cameFrom(text, original);
    return text;
  };
  function showVoice() { $('voice').textContent = bot.voice === 'off' ? 'Voice: off' : bot.voice === 'gent' ? 'Voice: Gent' : voiceState === 'loading' ? `Voice: Jenny ${voicePct}%` : voiceState === 'failed' ? 'Voice: Jenny (recorded)' : 'Voice: Jenny'; }
  function setVoice(v) {
    bot.setVoice(v); showVoice();
    if (playing) return;
    lastChat = Date.now(); lobby(); if (v !== 'off') bot.say(line('hello'), { move: 'boing' });
  }
  function greet() { if (!playing && netOk) bot.say(line('hello'), { move: 'boing' }); }
  $('voice').onclick = () => setVoice(VOICES[(VOICES.indexOf(bot.voice) + 1) % VOICES.length]);
  showVoice();
  $('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});
  $('skip').onclick = () => control('skip');
  $('quit').onclick = () => control('quit');
  $('close').onclick = () => { sessionStorage.removeItem('gn-room'); location.replace(location.pathname + location.search); };
  addEventListener('pointerdown', wakeAudio); addEventListener('keydown', wakeAudio); addEventListener('click', wakeAudio);
  wakeAudio(); keepAwake();

  function newCode() { return Array.from({ length: 4 }, () => 'BCDFGHJKLMNPQRSTVWXZ'[Math.floor(Math.random() * 20)]).join(''); }
  const save = () => store.set('gn-room', { code, players: [...players.values()].map(({ pid, name, avatar, color, wins }) => ({ pid, name, avatar, color, wins })) }, sessionStorage);
  const online = () => [...players.values()].filter(p => p.online);
  const captain = () => online()[0];

  // ---------- Connections ----------
  function openPeer() {
    peer = new Peer(PREFIX + code);
    peer.on('open', () => { busyId = 0; if (!greeted) { greeted = true; setTimeout(greet, 600); } netOk = true; save(); if (!playing) lobby(); });
    peer.on('connection', accept);
    peer.on('disconnected', () => { netOk = false; setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000); });
    peer.on('error', e => {
      if (e.type === 'unavailable-id') {
        // After a refresh the old code can stay reserved for a few seconds.
        if (++busyId > 8) { code = newCode(); busyId = 0; }
        peer.destroy(); setTimeout(openPeer, 1500);
      } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
        netOk = false; if (!playing) lobby();
        if (peer.destroyed) setTimeout(openPeer, 3000);
      } else if (e.type === 'browser-incompatible') {
        $('stage').innerHTML = h`<div class="center"><h1>This browser can't host</h1><p>Try Chrome or Edge on a laptop plugged into the TV.</p></div>`;
      } else console.warn('peer', e.type, e.message);
    });
  }

  function accept(conn) {
    let p;
    conn.on('data', m => {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'hello') { p = hello(conn, m); return; }
      if (!p || p.conn !== conn) return;
      p.seen = Date.now();
      if (!p.online) { p.online = true; rosterChanged(); }
      if (m.t === 'ping') conn.send({ t: 'pong' });
      else if (m.t === 'poke') poke(p);
      else if (m.t === 'ctl' && p === captain()) control(m.do, m.v);
      else if (m.t === 'in' && m.k === p.k && phase?.onInput) phase.onInput(p, m.d ?? {});
    });
    conn.on('close', () => { if (p?.conn === conn) drop(p); });
    conn.on('error', e => console.warn('conn', e));
  }

  function hello(conn, m) {
    const pid = String(m.pid).slice(0, 40);
    let p = players.get(pid), isNew = false;
    if (!p) {
      if (players.size >= MAX) {
        const gone = [...players.values()].find(x => !x.online);
        if (!gone || playing) { conn.send({ t: 'full' }); return; }
        players.delete(gone.pid);
      }
      const used = [...players.values()].map(x => x.color);
      p = { pid, color: COLORS.find(c => !used.includes(c)), wins: 0, score: 0, k: 0, view: null };
      players.set(pid, p);
      sfx.join(); isNew = true;
    }
    if (p.conn?.open && p.conn !== conn) { const old = p.conn; try { old.send({ t: 'replaced' }); } catch { /* gone */ } setTimeout(() => old.close(), 500); }
    p.name = (String(m.name ?? '').trim() || 'Player').slice(0, 12);
    p.avatar = String(m.avatar ?? '🙂').slice(0, 8);
    Object.assign(p, { conn, online: true, seen: Date.now() });
    if (playing && !p.view) setView(p, { type: 'wait', emoji: '👋', title: "You're in!", sub: 'You will join at the next round.' });
    save(); rosterChanged(); send(p);
    if (isNew && !playing) { lastChat = Date.now(); bot.say(line('join', { name: p.name }), { mood: 'wow', move: 'wave' }); }
    return p;
  }
  function poke(p) {
    if (playing || Date.now() - lastPoke < 900) return;
    lastPoke = lastChat = Date.now(); bot.poke(p.name, line('poke', { name: p.name }));
  }
  // Idle nonsense in the lobby: written, not spoken, so it never nags.
  setInterval(() => {
    if (playing || !netOk || Date.now() - lastChat < 13000) return;
    lastChat = Date.now();
    bot.wear('', shuffle(['', '🦆', '🎩', '🍍', '🧇', '🫖', '🧦', '🌵'])[0]);
    bot.say(line('idle'), { mood: shuffle(['happy', 'smirk', 'wow'])[0], move: shuffle(['wobble', 'boing', 'dance', 'spin'])[0], aloud: false });
  }, 1000);
  function drop(p) { if (p.online) { p.online = false; rosterChanged(); } }
  setInterval(() => { for (const p of players.values()) if (p.online && Date.now() - p.seen > 10000) drop(p); }, 2000);

  let lastCaptain;
  function rosterChanged() {
    if (!playing) lobby(); else strip();
    if (captain() !== lastCaptain) { lastCaptain = captain(); online().forEach(send); }
    phase?.check();
  }

  function setView(p, view) { p.view = view; p.k = ++keySeq; send(p); }
  function send(p) {
    if (!p.online || !p.conn?.open || !p.view) return;
    try {
      p.conn.send({ t: 'view', k: p.k, view: p.view, cap: p === captain(), playing: !!playing,
        left: phase?.deadline ? Math.max(0, phase.deadline - Date.now()) : null,
        me: { name: p.name, avatar: p.avatar, color: p.color, score: p.score } });
    } catch (e) { console.warn('send', e); }
  }

  // ---------- Lobby ----------
  function lobby() {
    const url = `${location.origin}${location.pathname}?room=${code}`;
    const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
    const game = GAMES.find(g => g.id === cfg.game), here = online();
    const need = game.min - here.length;
    app.classList.remove('playing');
    $('where').textContent = crash; $('timer').hidden = true; $('skip').hidden = $('quit').hidden = true; $('close').hidden = false;
    document.body.style.setProperty('--game', game.color);
    const seg = (key, options) => h`<div class="seg">${Object.keys(options).map(o => h`<button data-set="${key}" data-v="${o}" aria-pressed="${cfg[key] === o}">${o}</button>`)}</div>`;
    $('stage').innerHTML = h`<div class="lobby">
      <section class="card joinbox"><h2>Scan to join</h2><div class="qr">${netOk ? null : h`<p>Connecting…</p>`}</div>
        <p>or go to <b>${location.host + location.pathname.replace(/index\.html$/, '')}</b> and type</p><div class="roomcode">${code}</div></section>
      <section class="choose"><div class="hostrow"><span class="botslot"></span><span class="bubslot"></span></div><div class="games">${GAMES.map(g => h`<button class="game" data-set="game" data-v="${g.id}" aria-pressed="${g.id === cfg.game}" style="--c:${g.color}"><b>${g.name}</b><span>${g.blurb}</span></button>`)}</div>
        <div class="opts"><label>Length ${seg('length', LENGTHS)}</label><label>Timers ${seg('pace', PACES)}</label></div>
        <button class="btn big" id="go" ${need > 0 ? 'disabled' : ''}>${need > 0 ? `${game.name} needs ${need} more ${need === 1 ? 'player' : 'players'}` : `Play ${game.name}`}</button>
      </section></div>`;
    if (netOk) $('stage').querySelector('.qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    $('stage').querySelectorAll('[data-set]').forEach(b => b.onclick = () => control(b.dataset.set, b.dataset.v));
    $('go').onclick = () => control('start');
    bot.place();
    strip();
    const view = { type: 'lobby', cfg: { ...cfg, voice: bot.voice }, voices: VOICES, need, games: GAMES.map(({ id, name, blurb, color }) => ({ id, name, blurb, color })), lengths: Object.keys(LENGTHS), paces: Object.keys(PACES), captain: captain()?.name };
    here.forEach(p => { if (JSON.stringify(p.view) !== JSON.stringify(view)) setView(p, view); });
  }

  function control(action, value) {
    if (playing) {
      if (action === 'skip') { bot.hush(); phase?.end('skip'); }
      if (action === 'quit') { playing.quit = true; phase?.end('quit'); }
      return;
    }
    if (action === 'game' && GAMES.some(g => g.id === value)) cfg.game = value;
    else if (action === 'length' && value in LENGTHS) cfg.length = value;
    else if (action === 'pace' && value in PACES) cfg.pace = value;
    else if (action === 'voice' && VOICES.includes(value)) { setVoice(value); return; }
    else if (action === 'start') { play(); return; }
    else return;
    store.set('gn-cfg', cfg); lobby();
  }

  function strip(done) {
    const has = done ?? phase?.done;
    $('strip').innerHTML = h`${[...players.values()].filter(p => p.online || playing).map(p => h`<div class="chip ${p.online ? '' : 'off'} ${has?.has(p.pid) ? 'done' : ''}" style="--c:${p.color}">
      <i>${p.avatar}</i><div><span>${p.name}</span><b>${playing ? fmt(p.score) : p.wins ? '🏆'.repeat(Math.min(p.wins, 5)) : ''}</b></div></div>`)}`;
  }

  // ---------- What each game is given to work with ----------
  const ctx = {
    get players() { return online(); },
    all: players,
    stage(html) { $('stage').innerHTML = html; bot.place(); return $('stage'); },
    where(text) { $('where').textContent = text; },
    view: setView,
    views(fn) { online().forEach(p => setView(p, fn(p))); },
    note(p, text, good = false) { if (p.conn?.open) p.conn.send({ t: 'note', text, good }); },
    award(p, points) { p.score += points; strip(); },
    rounds: base => Math.max(2, Math.round(base * LENGTHS[cfg.length])),

    // Claude chips in without holding up the game.
    quip(key, fill, opts) { bot.say(line(key, fill), opts); },
    read(text) { bot.say(text, { show: false }); },
    prepare: bot.prepare,
    // Claude talks and everyone waits for him (or skips him).
    async speak(text, opts) {
      let over = false;
      const wait = ctx.phase({ secs: readingTime(text) * 2, timer: false, timed: false, complete: () => over });
      bot.say(text, opts).then(() => { over = true; ctx.check(); });
      return wait;
    },
    // Once per game, halfway through, the host loses control of the show.
    async stunt(round, total) {
      if (round !== Math.floor(total / 2)) return;
      if (!bags.stunt?.length) bags.stunt = shuffle(STUNTS);
      const s = bags.stunt.pop();
      ctx.where('We interrupt this game…');
      ctx.views(() => ({ type: 'wait', emoji: '🙃', title: 'Oh no', sub: 'Claude is doing something silly on the TV.' }));
      ctx.stage(h`<div class="show"><h2>${s.say}</h2>${s.html(online())}</div>`);
      bot.away(true); sfx.silly();
      try { if (await ctx.speak(s.say, { show: false }) !== 'skip') await ctx.pause(2.5); } finally { bot.away(false); }
    },

    // Picks unseen items first, remembering across evenings on this TV.
    deal(name, items, count, id = x => x.id) {
      const seen = new Set(store.get('gn-seen-' + name, []));
      let fresh = items.filter(x => !seen.has(id(x)));
      let picked = shuffle(fresh).slice(0, count);
      if (picked.length < count) { seen.clear(); picked = [...picked, ...shuffle(items.filter(x => !picked.includes(x))).slice(0, count - picked.length)]; }
      picked.forEach(x => seen.add(id(x)));
      store.set('gn-seen-' + name, [...seen]);
      return picked;
    },

    // One timed step. Ends on time-up, skip, or when complete() says so.
    phase({ secs, onInput, complete, done, timer = true, timed = true }) {
      if (playing.quit) return Promise.reject(new Quit());
      const ms = secs * 1000 * (timed ? PACES[cfg.pace] : 1) / SPEED;
      return new Promise((resolve, reject) => {
        const me = phase = {
          start: Date.now(), deadline: timer ? Date.now() + ms : null, done, onInput,
          check() { if (complete?.()) me.end('done'); },
          end(why) {
            if (phase !== me) return;
            phase = null; clearInterval(tick); clearTimeout(stop); $('timer').hidden = true;
            why === 'quit' || playing.quit ? reject(new Quit()) : resolve(why);
          },
        };
        let shown;
        const paint = () => {
          const left = Math.max(0, Math.ceil((me.deadline - Date.now()) / 1000));
          if (left === shown) return;
          shown = left; $('timer').hidden = false; $('timer').textContent = left; $('timer').classList.toggle('low', left <= 5);
          if (left <= 5 && left > 0) sfx.tick();
        };
        const tick = timer ? setInterval(paint, 200) : 0;
        if (timer) paint();
        const stop = setTimeout(() => me.end('time'), ms);
        online().forEach(send); strip();
      });
    },
    check() { phase?.check(); },
    clock: () => ({ start: phase.start, end: phase.deadline }),
    pause(secs) { return ctx.phase({ secs, timer: false, timed: false }); },

    // Ask people for one answer each. accept() returns {v} to take it or {err} to explain why not.
    async ask({ to = online(), secs, view, accept, after }) {
      const answers = new Map(), done = new Set();
      const take = (p, d) => {
        if (done.has(p.pid) || !to.includes(p)) return;
        const r = accept(p, d, answers);
        if (r.err) { ctx.note(p, r.err); return; }
        answers.set(p.pid, r.v); done.add(p.pid); sfx.lock();
        setView(p, after?.(p, r.v) ?? { type: 'wait', emoji: '✅', title: 'Got it!', sub: 'Waiting for the others…' });
        strip();
      };
      const complete = () => done.size > 0 && to.every(p => done.has(p.pid) || !p.online);
      to.forEach(p => setView(p, view(p)));
      const why = await ctx.phase({ secs, done, complete, onInput: (p, d) => { take(p, d); phase?.check(); } });
      if (why !== 'done') {
        // Time's up: collect whatever people had typed but not sent.
        to.forEach(p => { if (!done.has(p.pid) && p.conn?.open) p.conn.send({ t: 'flush', k: p.k }); });
        await ctx.phase({ secs: 0.8 * SPEED, timer: false, timed: false, done, complete, onInput: (p, d) => { take(p, d); phase?.check(); } });
      }
      return answers;
    },
  };

  async function play() {
    const game = GAMES.find(g => g.id === cfg.game);
    if (online().length < game.min) return;
    crash = ''; playing = {}; players.forEach(p => { p.score = 0; });
    $('skip').hidden = $('quit').hidden = false; $('close').hidden = true;
    try {
      ctx.where(game.name);
      ctx.views(() => ({ type: 'wait', emoji: '📺', title: game.name, sub: 'Look at the TV for how to play.' }));
      app.classList.add('playing'); if (!introduced.has(game.id)) bot.prepare(...game.how); bot.wear(game.id); sfx.reveal();
      ctx.stage(h`<div class="intro"><span class="botslot"></span><div><span class="bubslot"></span><h1>${game.name}</h1></div></div>`);
      let why = await ctx.speak(line('intro-' + game.id, {}, lines.intro[game.id]), { move: 'spin' });
      const rules = now => ctx.stage(h`<div class="intro"><span class="botslot"></span><div><h1>${game.name}</h1><ol>${game.how.map((x, i) => h`<li class="${now < 0 || i === now ? 'now' : ''}">${x}</li>`)}</ol></div></div>`);
      if (introduced.has(game.id)) { if (why !== 'skip') { rules(-1); await ctx.pause(5); } }
      else for (const [i, rule] of game.how.entries()) { if (why === 'skip') break; rules(i); why = await ctx.speak(rule, { show: false, move: ['wave', 'boing', 'dance'][i] }); }
      introduced.add(game.id); bot.hush();
      await game.run(ctx);
      await podium(game);
    } catch (e) {
      // A TV has no console, so the lobby shows what went wrong.
      if (!(e instanceof Quit)) { console.error(e); crash = `The game stopped. ${e} (Chrome ${navigator.userAgent.match(/Chrome\/(\d+)/)?.[1] ?? 'unknown'})`; }
    }
    playing = null; phase = null; lastChat = Date.now(); bot.hush(); bot.away(false); bot.wear(); save(); lobby();
  }

  async function podium(game) {
    const rank = [...players.values()].filter(p => p.online || p.score > 0).sort((a, b) => b.score - a.score);
    const place = p => rank.findIndex(x => x.score === p.score) + 1;
    const winners = rank.filter(p => place(p) === 1 && p.score > 0);
    winners.forEach(p => p.wins++);
    ctx.where(`${game.name}: final scores`);
    ctx.stage(h`${confetti()}<div class="podium"><span class="botslot"></span><div><span class="bubslot"></span><h1>${winners.length ? `${winners.map(p => p.name).join(' & ')} ${winners.length > 1 ? 'win' : 'wins'}!` : 'Nobody scored!'}</h1>
      <ol>${rank.map(p => h`<li class="${winners.length <= 2 && winners.includes(p) ? 'first' : ''}" style="--c:${p.color}"><em>${place(p)}</em><i>${p.avatar}</i><span>${p.name}</span><b>${fmt(p.score)}</b></li>`)}</ol></div></div>`);
    bot.wear('party');
    ctx.views(p => ({ type: 'wait', emoji: place(p) === 1 ? '🏆' : p.avatar, title: place(p) === 1 ? 'You won!' : `You came ${ordinal(place(p))}`, sub: `${fmt(p.score)} points` }));
    sfx.win();
    const champs = winners.map(p => p.name).join(' and ');
    bot.say(line(!winners.length ? 'zero' : winners.length > 1 ? 'tie' : 'win', { name: champs }), { mood: 'wow', move: 'dance' });
    await ctx.pause(20);
  }
  const ordinal = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');

  lobby(); openPeer();
}
