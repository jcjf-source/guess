# Game Night

Party games for the TV, with everyone's phone as the controller. Up to 12 players, no accounts and no server.

- **Close Enough**: guess the number, nearest wins (2+)
- **Fibber**: invent a lie, spot the truth (2+)
- **Odd Artist Out**: one of you is only pretending to know the word (3+)
- **Zoomed In**: name the photo before it zooms out (2+)
- **Same Brain**: give the answer everyone else will give (2+)
- **Doodle Guess**: draw a word while everyone races to guess it; harder words multiply the points (3+)

## Playing
1. Open the site on the TV (or a laptop plugged into it) and choose **Start a room on this screen**.
2. Everyone scans the QR code.
3. The first person to join picks the games from their phone. The TV can be clicked too.

Phones talk straight to the TV over WebRTC; the free PeerJS service introduces them. Everyone should be on the same Wi-Fi, and not a "guest" network, as those often stop devices talking to each other.

Claude, the host, works from a script rather than a live AI, so there is no account and no cost. Edit the jokes in `js/data/lines.js`, and the new ones will be spoken too, as long as the screen can make the voice live (see below).

There are two voices, **Jenny** and **the gent**. Swap them with the **Voice** button at the top of the TV at any time, or from the first player's phone while choosing a game.

The gent only has recordings (`voice/gent/`), so he never says names, and lines you add or change are silent until recorded. Jenny is **Jenny (Dioco)**. Her voice is made live on the computer showing the TV screen, which downloads about 75 MB the first time and then keeps it. Phones never download it. Until it has loaded, or if a TV browser can't manage it, recordings in `voice/` are played instead. Those leave out sentences with a player's name in, and lines you add or change have no recording, so on such a TV they only appear in the speech bubble. If there is no sound at all, click once anywhere on the TV page: browsers stay silent until you do. To slow Jenny down, raise `SPEED` in `js/voice-worker.js`.

**Stuck on "Joining…"?** Newer Android phones block it until you allow **Nearby devices** for your browser: Settings > Apps > your browser > Permissions.

## Putting it on GitHub Pages
Push this folder to a repository, then Settings > Pages > Deploy from a branch > `main`, `/ (root)`. There is no build step.

## Running it locally
`npx serve` (or `python -m http.server`) in this folder. Opening `index.html` directly will not work.

## Adding your own content
Edit the lists in `js/data/`. For Zoomed In, put a picture in `photos/` and add a line to `js/data/photos.js`; `focus` is where the zoom starts, as % across and % down. For Same Brain, list different words for the same answer together in `js/data/same-brain.js`, like `'tv|telly'`. Doodle Guess words work the same way, in `js/data/doodles.js`. Anything you publish on GitHub Pages can be seen by anyone, so think twice before adding family photos.

Photo credits are in `photos/CREDITS.md`.

Voice credits and licences are in `vendor/voice/CREDITS.md`. Keep the "Voices" credit on screen, as both licences ask for one. The part that works out pronunciation includes eSpeak NG (GNU GPL v3), which matters if you ever want to release this as closed source.
