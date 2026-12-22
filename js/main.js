import { h } from './util.js';
import { botSVG } from './bot.js';
import { startHost } from './host.js';
import { startPlayer } from './player.js';

const app = document.getElementById('app');
const room = new URLSearchParams(location.search).get('room');

function home() {
  app.innerHTML = h`<main class="home"><div class="homebot">${botSVG({ hat: '🎩' })}</div>
    <h1>Guess Night</h1>
    <p>Hosted by Claude, who is doing their best. Put this page on the TV. Everyone else joins on their phone.</p>
    <button class="btn big" id="host">Start a room on this screen</button>
    <form id="join">
      <label for="code">Joining on a phone? Type the code from the TV</label>
      <div class="row"><input id="code" class="field code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD">
      <button class="btn">Join</button></div>
    </form><small class="voicecredit">Voice: Jenny (Dioco)</small></main>`;
  document.getElementById('host').onclick = () => { history.replaceState(null, '', '#host'); startHost(app); };
  document.getElementById('join').onsubmit = e => {
    e.preventDefault();
    const c = document.getElementById('code').value.trim().toUpperCase();
    if (c.length === 4) startPlayer(app, c);
  };
}

// Refreshing the TV or a phone picks up where it was.
if (room) startPlayer(app, room.toUpperCase());
else if (location.hash === '#host') startHost(app);
else home();
