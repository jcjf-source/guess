// A phone. It shows whatever view the TV sends and sends answers back.
import { h, store, keepAwake, drawing, pointsOf, INKS } from './util.js';
import { botSVG } from './bot.js';
import { PREFIX } from './host.js';

const AVATARS = ['🦊', '🐼', '🐸', '🦁', '🐙', '🦄', '🐧', '🐝', '🦖', '🐨', '🐯', '🐷', '🦉', '🐢', '🐳', '🦋', '👑', '🤖', '👻', '🧙', '⚽', '🍕', '🌵', '🚀'];

export function startPlayer(app, code) {
  const me = store.get('gn-me', null) ?? { pid: Math.random().toString(36).slice(2) + Date.now().toString(36), name: '', avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)] };
  let peer, conn, k = null, shown = '', deadline = null, heard = 0, joined = false, stopped = false, tries = 0, retry, screen = {};
  history.replaceState(null, '', `?room=${code}`);
  document.documentElement.className = 'phone';

  function form(error) {
    joined = false; shown = '';
    app.innerHTML = h`<main class="joinform"><h1>Join room ${code}</h1>${error && h`<p class="error">${error}</p>`}
      <form><label for="name">Your name</label><input id="name" class="field" maxlength="12" autocomplete="off" value="${me.name}" required>
      <fieldset><legend>Pick your player</legend><div class="avatars">${AVATARS.map(a => h`<label><input type="radio" name="a" value="${a}" ${a === me.avatar ? 'checked' : ''}><span>${a}</span></label>`)}</div></fieldset>
      <button class="btn big">Join</button></form><a href="${location.pathname}">Use a different code</a></main>`;
    app.querySelector('form').onsubmit = e => {
      e.preventDefault();
      me.name = app.querySelector('#name').value.trim(); if (!me.name) return;
      me.avatar = app.querySelector('[name=a]:checked')?.value ?? me.avatar;
      store.set('gn-me', me); stopped = false; tries = 0; keepAwake();
      message('Joining…', '', '📡'); connect();
      setTimeout(() => { const t = app.querySelector('.wait p'); if (!joined && !stopped && t) t.textContent = stuckTip(); }, 5000);
    };
  }
  // Phones talk straight to the TV. Newer Android phones block that until the browser is allowed "Nearby devices"
  // (this is what stopped a Galaxy Z Fold 8), and otherwise the usual reason is being on another network.
  const stuckTip = () => navigator.connection?.type === 'cellular'
    ? 'Your phone is using mobile data. Turn mobile data off, join the same Wi-Fi as the TV, then try again.'
    : /Android/.test(navigator.userAgent)
      ? "Your phone may be blocking the TV. Go to Settings > Apps > your browser > Permissions > Nearby devices and tap Allow, then come back and refresh. Still stuck? Check you're on the same Wi-Fi as the TV, with any VPN off."
      : "Your phone can't reach the TV yet. Turn off mobile data and any VPN, and check you're on the same Wi-Fi as the TV.";
  function message(title, sub, emoji) { app.innerHTML = h`<main class="view"><div class="wait"><div class="emoji">${emoji}</div><h1>${title}</h1><p>${sub}</p></div></main>`; shown = ''; }
  const banner = on => document.body.classList.toggle('lost', on);

  // ---------- Connection, with automatic recovery when a phone locks or drops ----------
  function connect() {
    clearTimeout(retry); peer?.destroy(); heard = Date.now();
    const mine = peer = new Peer();
    mine.on('open', () => {
      if (mine !== peer) return;
      const c = conn = mine.connect(PREFIX + code, { reliable: true });
      c.on('open', () => { heard = Date.now(); c.send({ t: 'hello', ...me }); });
      c.on('data', m => { if (c === conn) receive(m); });
      c.on('close', () => { if (c === conn) lost(); });
    });
    mine.on('error', e => {
      if (mine !== peer) return;
      if (e.type === 'peer-unavailable' && !joined && tries >= 2) { stop(); form(`There's no room called ${code} right now. Check the code on the TV.`); }
      else if (e.type === 'browser-incompatible') { stop(); form('This browser is too old to join. Try updating it.'); }
      else lost();
    });
  }
  function stop() { stopped = true; clearTimeout(retry); const old = peer; peer = conn = null; old?.destroy(); banner(false); }
  function lost() {
    if (stopped) return;
    banner(joined); conn = null; clearTimeout(retry);
    if (!joined && ++tries > 2) { stop(); form(stuckTip()); return; }
    retry = setTimeout(connect, joined ? 1200 : 1500);
  }
  setInterval(() => {
    if (stopped || !peer) return;
    if (conn?.open) try { conn.send({ t: 'ping' }); } catch { /* handled below */ }
    if (Date.now() - heard > 8000) { if (!joined) tries++; heard = Date.now(); lost(); }
  }, 2000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && joined && !stopped && Date.now() - heard > 4000) lost();
  });

  function receive(m) {
    heard = Date.now();
    if (m.t === 'view') {
      joined = true; tries = 0; banner(false);
      deadline = m.left === null ? null : Date.now() + m.left;
      // Same view again (after a reconnect): keep whatever is being typed.
      const sig = JSON.stringify([m.k, m.cap, m.playing]);
      if (sig !== shown) {
        const draft = m.k === k ? app.querySelector('[data-draft]')?.value : null;
        k = m.k; shown = sig; render(m);
        if (draft) app.querySelector('[data-draft]').value = draft;
      }
      const s = app.querySelector('#score'); if (s) s.textContent = m.playing ? m.me.score : '';
    } else if (m.t === 'note') {
      const n = app.querySelector('#note'); if (!n) return;
      n.textContent = m.text; n.className = m.good ? 'good' : 'bad'; n.getAnimations?.().forEach(a => a.cancel());
      n.animate([{ transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'none' }], 180);
      const b = app.querySelector('.view .btn'); if (b) b.disabled = false;
    } else if (m.t === 'flush' && m.k === k) screen.flush?.();
    else if (m.t === 'full') { stop(); form('This room is full (12 players).'); }
    else if (m.t === 'replaced') { stop(); message('Playing somewhere else', 'You joined again in another tab, so this one has stopped.', '👯'); }
  }
  const answer = d => { if (conn?.open) conn.send({ t: 'in', k, d }); };
  const ctl = (action, v) => { if (conn?.open) conn.send({ t: 'ctl', do: action, v }); };

  setInterval(() => {
    const t = app.querySelector('#clock'); if (!t) return;
    const left = deadline ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) : null;
    t.textContent = left ?? ''; t.classList.toggle('low', left !== null && left <= 5);
  }, 250);

  // ---------- Screens ----------
  function render(m) {
    const v = m.view; screen = {};
    app.innerHTML = h`<div class="top" style="--c:${m.me.color}"><i>${m.me.avatar}</i><span>${m.me.name}</span><b id="score"></b><b id="clock"></b></div>
      <main class="view v-${v.type}">${(views[v.type] ?? views.wait).html(v, m)}</main>
      ${m.cap && m.playing && h`<div class="cap"><button id="skip">Skip this step</button><button id="quit">End game</button></div>`}`;
    views[v.type]?.wire?.(v, m);
    app.querySelector('#skip')?.addEventListener('click', () => ctl('skip'));
    const q = app.querySelector('#quit');
    if (q) q.onclick = () => { if (q.dataset.sure) ctl('quit'); else { q.dataset.sure = 1; q.textContent = 'Tap again to end'; setTimeout(() => { delete q.dataset.sure; q.textContent = 'End game'; }, 3000); } };
  }
  const $ = s => app.querySelector(s);

  const typed = (get, clear) => () => {
    const f = $('form'), input = $('[data-draft]'), btn = $('form .btn[type=submit]');
    const send = () => { const val = input.value.trim(); if (!val) return; answer(get(val)); if (clear) { input.value = ''; input.focus(); } else btn.disabled = true; };
    f.onsubmit = e => { e.preventDefault(); send(); };
    screen.flush = clear ? null : send;
    input.focus({ preventScroll: true });
  };
  // Secret words only show while a finger is on the button.
  const peek = v => h`<button type="button" class="peek" id="peek"><span class="hid">Hold to see your secret</span><span class="sec">${v.word ? h`<small>${v.cat}</small>${v.word}` : h`<small>${v.cat}</small>You're the odd one out!`}</span></button>`;
  const wirePeek = then => {
    const b = $('#peek'); if (!b) return;
    b.onpointerdown = () => { b.classList.add('on'); then?.(); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = () => b.classList.remove('on');
    b.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') b.onpointerdown(); };
    b.onkeyup = () => b.classList.remove('on');
    b.oncontextmenu = e => e.preventDefault();
  };

  // Where a finger is on the 1000 x 750 page.
  const spot = (svg, e) => {
    const r = svg.getBoundingClientRect(), on = (at, size, max) => Math.max(0, Math.min(max, Math.round(at / size * max)));
    return [on(e.clientX - r.left, r.width, 1000), on(e.clientY - r.top, r.height, 750)];
  };
  const newLine = (svg, colour) => { const l = document.createElementNS('http://www.w3.org/2000/svg', 'polyline'); l.setAttribute('stroke', colour); svg.appendChild(l); return l; };

  const poker = h`<button id="poke" class="poke">${botSVG()}<span>Poke Claude</span></button>`;
  const views = {
    wait: { html: v => h`<div class="wait"><div class="emoji">${v.emoji}</div><h1>${v.title}</h1><p>${v.sub}</p></div>${v.cat && peek(v)}`, wire: () => wirePeek() },

    lobby: {
      html: (v, m) => !m.cap ? h`<div class="wait">${poker}<h1>You're in, ${m.me.name}!</h1><p>${v.captain} is choosing the game.</p></div>`
        : h`<h2>You're in charge. Pick a game</h2><div class="games">${v.games.map(g => h`<button class="game" data-set="game" data-v="${g.id}" aria-pressed="${g.id === v.cfg.game}" style="--c:${g.color}"><b>${g.name}</b><span>${g.blurb}</span></button>`)}</div>
          ${[['length', 'Length', v.lengths], ['pace', 'Timers', v.paces], ['voice', 'Voice', v.voices]].map(([key, label, opts]) => h`<div class="opt"><span>${label}</span><div class="seg">${opts.map(o => h`<button data-set="${key}" data-v="${o}" aria-pressed="${v.cfg[key] === o}">${o}</button>`)}</div></div>`)}
          <button class="btn big" id="go" ${v.need > 0 ? 'disabled' : ''}>${v.need > 0 ? `Needs ${v.need} more` : 'Start'}</button>${poker}`,
      wire: () => { app.querySelectorAll('[data-set]').forEach(b => b.onclick = () => ctl(b.dataset.set, b.dataset.v)); if ($('#go')) $('#go').onclick = () => ctl('start');
        $('#poke').onclick = () => { if (conn?.open) conn.send({ t: 'poke' }); $('#poke').animate([{ transform: 'scale(1.25,.7)' }, { transform: 'scale(.85,1.2)' }, { transform: 'none' }], 350); }; },
    },

    number: {
      html: v => h`<h2>${v.q}</h2><form><div class="unit"><input data-draft class="field num" inputmode="decimal" autocomplete="off" maxlength="14" aria-label="Your guess"><span>${v.unit}</span></div><p id="note"></p><button class="btn big" type="submit">Lock it in</button></form>`,
      wire: typed(val => ({ text: val })),
    },
    text: {
      html: v => h`<h2>${v.q}</h2><form><input data-draft class="field" autocomplete="off" maxlength="${v.max}" aria-label="Your answer"><p id="note"></p><button class="btn big" type="submit">Send</button>${v.idea && h`<button type="button" class="btn soft" id="idea">Give me an idea</button>`}</form>`,
      wire: v => { typed(val => ({ text: val }))(); let i = 0; if (v.idea) $('#idea').onclick = () => { $('[data-draft]').value = v.idea[i++ % v.idea.length]; }; },
    },
    guess: {
      html: () => h`<h2>What is it?</h2><form><input data-draft class="field" autocomplete="off" autocorrect="off" maxlength="40" aria-label="Your guess"><p id="note">Guess as many times as you like</p><button class="btn big" type="submit">Guess</button></form>`,
      wire: typed(val => ({ text: val }), true),
    },
    pick: {
      html: v => h`<h2>${v.q}</h2><div class="picks">${v.opts.map(o => h`<button data-id="${o.id}" ${o.c ? h`style="--c:${o.c}" class="who"` : ''}>${o.a && h`<i>${o.a}</i>`}<span>${o.label}</span>${o.tag && h`<em>${o.tag}</em>`}</button>`)}</div><p id="note"></p>`,
      wire: () => app.querySelectorAll('[data-id]').forEach(b => b.onclick = () => answer({ id: b.dataset.id })),
    },
    secret: {
      html: v => h`<h2>Your secret</h2><p>Don't let anyone else see your screen.</p>${peek(v)}<button class="btn big" id="ok" disabled>I've seen it</button><p id="note"></p>`,
      wire: () => { wirePeek(() => { $('#ok').disabled = false; }); $('#ok').onclick = () => answer({ ready: 1 }); },
    },

    draw: {
      html: v => h`<h2>Your turn! Draw one line</h2><div class="canvas" id="canvas">${drawing(v.strokes)}</div><div class="row"><button class="btn soft" id="redo" disabled>Redo</button><button class="btn" id="keep" disabled>Keep it</button></div>${peek(v)}`,
      wire: v => {
        wirePeek();
        const svg = $('#canvas svg'), line = newLine(svg, v.color);
        let pts = [], unsent = [], pen = null, finished = false;
        const add = e => {
          const [px, py] = spot(svg, e);
          if (pts.length && Math.hypot(px - pts[pts.length - 2], py - pts[pts.length - 1]) < 4) return;
          if (pts.length >= 1600) return;
          pts.push(px, py); unsent.push(px, py); line.setAttribute('points', pointsOf(pts));
        };
        const flushInk = () => { if (unsent.length) { answer({ ink: unsent }); unsent = []; } };
        const timer = setInterval(() => { if (!svg.isConnected) clearInterval(timer); else flushInk(); }, 60);
        svg.onpointerdown = e => { if (finished || pen !== null) return; pen = e.pointerId; svg.setPointerCapture(pen); add(e); e.preventDefault(); };
        svg.onpointermove = e => { if (e.pointerId === pen) (e.getCoalescedEvents?.() ?? [e]).forEach(add); };
        svg.onpointerup = svg.onpointercancel = e => { if (e.pointerId !== pen) return; pen = null; finished = true; flushInk(); $('#redo').disabled = $('#keep').disabled = false; };
        $('#redo').onclick = () => { pts = []; unsent = []; finished = false; line.setAttribute('points', ''); answer({ redo: 1 }); $('#redo').disabled = $('#keep').disabled = true; };
        $('#keep').onclick = () => { flushInk(); answer({ keep: 1 }); };
      },
    },

    // Doodle Guess: as many lines as you like, in any colour.
    doodle: {
      html: v => h`<h2>Draw: <mark>${v.word}</mark></h2><div class="canvas" id="canvas">${drawing(v.strokes)}</div>
        <div class="inks">${INKS.map((c, i) => h`<button data-ink="${i}" aria-pressed="${i === 0}" aria-label="Colour ${i + 1}" style="--c:${c}"></button>`)}</div>
        <div class="row"><button class="btn soft" id="undo">Undo</button><button class="btn soft" id="clear">Clear</button></div><p id="note">No letters or numbers!</p>`,
      wire: () => {
        const svg = $('#canvas svg');
        let ink = 0, pen = null, line, pts = [], unsent = [], start = false;
        const flushInk = () => { if (unsent.length) { answer({ ink: unsent, c: ink, start }); unsent = []; start = false; } };
        const add = e => {
          const [x, y] = spot(svg, e);
          if (pts.length && Math.hypot(x - pts[pts.length - 2], y - pts[pts.length - 1]) < 4) return;
          pts.push(x, y); unsent.push(x, y); line.setAttribute('points', pointsOf(pts));
        };
        const timer = setInterval(() => { if (!svg.isConnected) clearInterval(timer); else flushInk(); }, 60);
        svg.onpointerdown = e => { e.preventDefault(); if (pen !== null) return; pen = e.pointerId; svg.setPointerCapture(pen); pts = []; start = true; line = newLine(svg, INKS[ink]); add(e); };
        svg.onpointermove = e => { if (e.pointerId === pen) (e.getCoalescedEvents?.() ?? [e]).forEach(add); };
        svg.onpointerup = svg.onpointercancel = e => { if (e.pointerId === pen) { flushInk(); pen = null; } };
        app.querySelectorAll('[data-ink]').forEach(b => b.onclick = () => { if (pen !== null) return; ink = Number(b.dataset.ink); app.querySelectorAll('[data-ink]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
        $('#undo').onclick = () => { if (pen !== null || !svg.lastElementChild) return; svg.lastElementChild.remove(); answer({ undo: 1 }); };
        $('#clear').onclick = () => { if (pen !== null) return; svg.innerHTML = ''; answer({ clear: 1 }); };
      },
    },
  };

  addEventListener('pagehide', () => { try { conn?.close(); } catch { /* leaving */ } });
  form();
}
