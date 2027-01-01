# Meme Chess 3D

A normal, good-looking 3D chess board — until somebody does something big. Then **that square turns into a tiny screen and plays a funny clip with sound** while the piece floats out of the way.

- **Pass & Play** (local hot-seat PvP, auto-flip camera on by default)
- **vs Stockfish** (real Stockfish 19 WASM running in a Web Worker, Easy / Normal / Hard, play White or Black)
- **Meme clips on the big events only** — captures, checks, castling, en passant, promotion, checkmate and draws
- Desktop + mobile (tap-tap to move), works fully offline once loaded, no backend

| Menu | Board | Capture clip |
| --- | --- | --- |
| ![Menu](docs/screenshots/menu.png) | ![Board](docs/screenshots/board.png) | ![Capture](docs/screenshots/capture-clip.png) |
| **Check** | **Checkmate** | **Mobile** |
| ![Check](docs/screenshots/check-clip.png) | ![Checkmate](docs/screenshots/checkmate.png) | ![Mobile](docs/screenshots/mobile.png) |

## Quick start

Requires Node 20+ (developed on Node 26 LTS).

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc --noEmit + vite build -> dist/
npm run preview    # serve dist/ on http://localhost:4173
npm test           # 27 unit tests (vitest)
npm run test:e2e   # builds nothing; drives dist/ in real Chrome via scripts/smoke.mjs
```

`npm run test:e2e` needs Chrome installed (`C:/Program Files/Google/Chrome/Application/chrome.exe` or set `CHROME_PATH`). It starts `vite preview` itself, plays real games with real mouse clicks / touch taps, and checks clips, sound, rules and layout (71 checks). To run it against a server you already started, set `BASE=http://127.0.0.1:5173`.

`npm run test:e2e:extra` is a second, shorter browser pass for edge flows (cancelling a Stockfish search with **New**, auto-flip off, starting muted then unmuting mid-clip, leaving through **Menu** during a clip — 15 checks). It expects a server to already be running (`npm run dev` → uses `http://127.0.0.1:5173`; set `BASE` to point somewhere else).

What the automated checks cover: manifest + all 44 clip files served; credits screen; menu switches and persistence; selection / deselect / illegal taps; quiet moves (no clip, immediate auto-flip); capture, check, castling, en passant, promotion (picker, cancel, clip), checkmate (skip + automatic modal, Play again, Main menu); real `<video>` playback with sound (unmuted, advancing, correct clip); mute/unmute during a clip; deferred auto-flip; Stockfish thinking state, reply, WASM loading; mobile viewport overflow, touch taps and mobile clip playback; zero page errors / console errors.

## How to play

1. **Menu** — pick *Pass & Play* or *vs Stockfish* (then side + difficulty), set Sound / Auto-flip, press **Start game**.
2. **Move** — tap a piece, then tap a highlighted square. Cyan dots are quiet moves, red frames are captures. Tap the piece again (or an empty square) to deselect. Promotion opens a picker first (Queen / Rook / Bishop / Knight, or `Q R B N` / `Esc` on a keyboard); cancelling leaves the pawn where it was.
3. **In game HUD** — Menu, Sound (mute/unmute), Auto-flip (Pass & Play only), New (restart same settings). The status chip always shows whose move it is, check, or "Stockfish is thinking…".
4. **Game over** — after a checkmate clip finishes (or **Skip clip**) a modal offers **Play again** or **Main menu**. Draws (stalemate, threefold repetition, insufficient material, fifty-move rule) work the same way.

### What plays where

| Event | Square that plays the clip | Extra |
| --- | --- | --- |
| Capture | Destination square | — |
| Check | The checked king's square | Alert ring/pulse on that square |
| Castling | King's destination square | Yellow pop ring on the rook's destination |
| En passant | Landing square | Orange/yellow pop ring on the captured pawn's square |
| Promotion | Promotion square (after the picker) | — |
| Checkmate | Mated king's square (3.2–3.6 s clip) | Skip button, then game-over modal |
| Stalemate / draw | Last move's destination square | Then game-over modal |
| Quiet move | Nothing — just the move animation and a soft wooden knock | — |

If a move qualifies for several events, the highest priority wins:
**checkmate / draw → check → promotion → en passant → castling → capture**.

### Playback rules

- **Inside the square.** The clip is a flat `VideoTexture` plane inside a dark bezel on the affected tile. It is real 3D geometry, so it stays glued to the square and turns with the board when the camera flips.
- **The piece gets out of the way.** A piece standing on that square floats up (~0.6 units) and bobs until the clip ends, leaving the whole square readable.
- **The game never waits for a clip.** Input unlocks as soon as the piece-movement animation finishes (~300 ms). A new big event replaces the clip that is playing. Quiet moves never interrupt a clip. Only promotion selection and the end of the game pause input.
- **One clip at a time, with audio.** A new clip stops the previous one. Clips are capped at their trimmed length (1.6–2.4 s; checkmate 3.2–3.6 s) and end themselves on the video's `ended` event, with a safety timer behind it.
- **Auto-flip in Pass & Play.** The camera swings 180° to the player about to move. If a clip is playing (or about to), the swing waits until the square goes quiet, so the meme plays in a steady, upright frame. The swing pulls the camera back slightly mid-turn so the board never clips the viewport.
- **Audio unlock.** Video and WebAudio are primed inside the **Start game** click. If a browser still blocks sound for a clip, the clip plays muted and a **"Tap for sound"** chip appears; the next tap enables audio for the rest of the session. A per-clip load failure falls back to a pop-art caption card drawn on the square (`BONK!`, `UH OH`, `GG EZ`, …) — the game never breaks on a missing asset.
- **Mute** stops both clip audio and the synthesised board sounds and persists in `localStorage`.

## The clip pack

22 clips ship in `public/memes/` (~9.8 MB total for both formats). Every clip has sound.

| Deck | Clips | Titles |
| --- | ---: | --- |
| `capture` | 6 | Cat with sunglasses turns to camera · Baby boy laughing · Kittens fighting in a field · Frustrated gamer yelling · Happy girl with a smoke flare · Grimacing IT engineer |
| `check` | 3 | Surprised man with hands on head · Animated screaming man with spiral glasses · Shocked woman in a park |
| `castle` | 2 | Two puppies side by side · Man breakdancing |
| `enPassant` | 2 | Kitten hiding outside · Whispering a funny secret |
| `promotion` | 3 | Entrepreneur fist pump · Champagne cork popping · Smoke flare spin |
| `checkmate` | 4 | Boxer knocked out · Man laughing at his phone · Man screaming on his knees · Friends toast at a party |
| `result` (draw) | 2 | Puppy in the grass + sad trombone · Sleepy kittens + losing piano |

### Where they come from (and the honest caveat)

- **Footage:** [Mixkit](https://mixkit.co/free-stock-video/) free stock video, under the **Mixkit Stock Video Free License** (free for commercial and non-commercial use, modification allowed, attribution not required).
- **Sound:** [Mixkit](https://mixkit.co/free-sound-effects/) free sound effects, under the **Mixkit Sound Effects Free License**. Mixkit stock footage is silent, so each clip was muxed with one or two sound effects (cartoon laugh, boing, donkey scream, sad trombone, crowd cheer, arcade game over, …).
- **No copyrighted internet memes.** These are free-license stock clips edited into meme-style reactions, not famous viral videos. That keeps the pack legal to ship. Full per-clip attribution, licenses and source links are in [`public/memes/CREDITS.md`](public/memes/CREDITS.md), in `public/memes/manifest.json`, and in the in-game **Clip credits & licenses** screen.
- **Each clip is an original edit:** centre-cropped to 512×512, trimmed to a chosen window, 25 fps, loudness-normalised (`-15 LUFS`), faded, and encoded as:
  - `*.mp4` — H.264 + AAC (Safari / iOS)
  - `*.webm` — VP9 + Opus (Chrome / Firefox / Android / Edge)
- **Selection:** per-square override if one is set, otherwise the event deck; the previous clip for that deck is avoided when there is an alternative. The choice is random among the remaining candidates.

### Swapping in your own memes

Everything is data-driven through `public/memes/manifest.json`; no code changes needed.

```json
{
  "version": 1,
  "decks": {
    "capture": [
      {
        "id": "my-cap-01",
        "title": "My favourite clip",
        "mp4": "memes/capture/my-cap-01.mp4",
        "webm": "memes/capture/my-cap-01.webm",
        "durationMs": 2200,
        "volume": 0.85,
        "caption": "BONK!",
        "license": "CC0",
        "author": "Me",
        "source": "https://example.com/source"
      }
    ]
  },
  "squareOverrides": {
    "e4": { "capture": ["my-cap-01"] }
  }
}
```

- Paths are relative to the site base. `mp4` and `webm` are both optional; the browser tries the formats it supports and falls back to the other. If both fail (or a deck is empty), the pop-art caption card is used.
- `durationMs` should be the real length of the clip. Normal clips are expected to be 1.5–2.5 s; checkmate clips up to ~4 s. A clip with a different length still plays; the safety timer just waits longer.
- Square overrides use clip ids from the same deck.
- The credits screen reads `title`, `author`, `license`, `source` and `notes` straight from the manifest.
- If you replace the whole pack and want to regenerate the credits markdown, edit `scripts/clips.spec.mjs` and run the asset pipeline below — or just edit the JSON.

### Rebuilding the stock pack from source (optional, dev only)

The repo contains the pipeline, not the multi-hundred-MB source downloads:

1. `scripts/commons.mjs` / `scripts/commons-cat.mjs` / `scripts/mixkit-list.mjs` / `scripts/mixkit-sfx-list.mjs` — research helpers used to shortlist candidates.
2. `scripts/clip-research.mjs` — downloads candidate clips and composes frame contact sheets for picking windows.
3. `scripts/clips.spec.mjs` — the 22 chosen clips: source id, trim window, crop, sound-effect ids/timings, captions, attribution.
4. `scripts/build-clips.mjs [pages] [sfx] [preview] [build] [manifest] [ids…]` — downloads the sound-effect previews, cuts/crops/normalises/encodes MP4 + WebM, then writes `public/memes/manifest.json` and `CREDITS.md`.

   It expects `ffmpeg`, `ffprobe` and `@napi-rs/canvas` in a tools folder (`FFMPEG_DIR`, default under the OS temp dir) and source videos in `CLIPS_DIR/src/<id>.mp4` (default under the OS temp dir). None of that is needed to run or build the game.

## Stockfish

- **Engine:** Stockfish 19, official npm package `stockfish@19.0.2`, "lite single-threaded" WASM build (1.85 MB `.wasm` + 28 KB loader) in `public/engine/`. Loaded lazily only when a bot move is requested. GPL-3.0; license text ships at `public/engine/STOCKFISH-LICENSE.txt`.
- **Protocol:** UCI over a Web Worker (`src/game/engine.ts`). `uci` → `uciok`, then per move `setoption name Skill Level`, `position fen …`, `go movetime …`; the reply is parsed from `bestmove`.
- **Levels:** Easy — skill 1, 220 ms · Normal — skill 8, 550 ms · Hard — skill 18, 1300 ms.
- **Robustness:** the returned move is validated against the legal moves before it is applied. Starting a new game, returning to the menu or restarting cancels the search by terminating the worker; the next request boots a fresh one (no stale `bestmove` can ever be applied). A watchdog (movetime + 10 s) shows an inline error with a **Retry** button if the engine stalls.
- **Thinking state:** after the player's piece lands there is a short 380 ms beat, then "Stockfish is thinking…" while the search runs. If the player chose Black, Stockfish opens after ~0.7 s.
- **Pace:** the bot's reply is applied as soon as it is ready; in PvB the camera stays on the player's side.

## Tech stack & structure

Vite 8 · React 19 · TypeScript 7 · three.js 0.188 · @react-three/fiber 9 · chess.js 1.4 · Zustand 5. No CSS framework, no asset CDN, no backend.

```
public/
  engine/                 Stockfish 19 lite single + GPL license
  memes/                  manifest.json, CREDITS.md, <deck>/*.{mp4,webm}
src/
  App.tsx, main.tsx, styles.css
  game/
    types.ts              shared types (decks, clips, store slices)
    chessEvents.ts        classifyMove(move, game) -> { deck, square, secondarySquare? }
    store.ts              Zustand store + applyMove flow (clocks, clips, bot, auto-flip)
    engine.ts             BotEngine (Stockfish UCI worker) + difficulty table
    testBridge.ts         window.__memeChess debug/e2e bridge (store + square projection)
    *.test.ts             unit tests
  memes/
    manifest.ts           fetch manifest, caption decks, pickClipFor (override/avoid-repeat/fallback)
    videoPool.ts          hidden <video>, VideoTexture, source probing, audio priming
    captionTexture.ts     original pop-art caption cards (canvas textures)
  audio/
    sfx.ts                synthesised WebAudio sound effects (no files)
    unlock.ts             audio unlock state + "tap for sound"
  three/
    BoardCanvas.tsx       Canvas, lights, studio environment, camera rig + auto-flip
    BoardLayer.tsx        tiles, frame, highlights, hover, invisible click/tap catcher
    Pieces.tsx            piece placement, move/castle/capture animation, hover-out-of-the-way
    PieceModel.tsx        procedural lathe/extrude pieces
    MemeScreen.tsx        in-square video/caption plane + playback logic
    Flashes.tsx           expanding pop-art square rings
    coords.ts             square <-> world mapping
  ui/
    Menu.tsx, GameShell.tsx, GameOverModal.tsx, PromotionPicker.tsx, CreditsModal.tsx
scripts/
  smoke.mjs               end-to-end test (real clicks/taps in Chrome)
  extra-checks.mjs        edge-flow browser checks (needs a running server via BASE)
  shoot.mjs               quick menu/game screenshot helper for local dev
  clips.spec.mjs, build-clips.mjs, clip-research.mjs   clip pack spec + asset pipeline
  commons.mjs, commons-cat.mjs, mixkit-list.mjs, mixkit-sfx-list.mjs   candidate research helpers
docs/screenshots/         screenshots used in this README
```

### How a move flows

1. `BoardLayer` raycasts the invisible plane over the board, converts the hit point to a square, and calls `store.onSquareClick`.
2. Selecting shows legal targets (from `chess.js`); choosing a legal target (after the promotion picker if needed) calls `applyMove`.
3. `applyMove`:
   - snaps a pre-move piece map for the animation, applies the move in `chess.js`, derives the `MoveAnim` (moving piece, captured ghost, castling rook), the `MoveEvent` (deck + square + secondary square) and the result (checkmate / stalemate / threefold / insufficient / fifty-move);
   - updates the store (position snapshot, turn, check square, last move, lock, auto-flip target);
   - if the event has a deck, asks `playMeme` for a clip and fires pop rings; plays a synthesised SFX;
   - unlocks input ~330 ms later in `settleAnim`, which either reveals the result, schedules the bot, or does nothing.
4. `MemeScreen` reacts to `activeClip`: loads the clip into the single hidden `<video>`, plays it (webm → mp4 fallback, muted fallback + prompt, caption-card fallback), and maps its `VideoTexture` onto the square. When the video ends, `stopClip` clears the clip, releases a deferred auto-flip, and (for a finished game) schedules the game-over modal.

## Scope decisions

Chosen in planning and kept deliberately tight:

- **Included:** local hot-seat PvP, Stockfish PvB, auto-flip, sound + mute, click/tap controls, mobile layout, promotion picker, checkmate/draw modal with Play again / Main menu, clip credits screen.
- **Not included:** online multiplayer, undo, clocks, move list / FEN / PGN export, bot trash talk, meme gallery, free orbit camera, full-screen or pop-out video (the clip always lives inside the square).
- **Auto-flip waits for the clip** instead of swinging underneath it. Input stays unlocked, so a fast opponent can still move during a clip; the camera will settle once the square is quiet again.
- The meme clips are free-license stock footage, not copyrighted viral memes — swap the manifest if you have your own clips.
- **Verified in Chrome only** (desktop 1440×900 and emulated touch devices at 390×844) in this environment. Firefox, desktop Safari and real iOS/Android hardware were not available to test. The code includes the usual compatibility work (MP4/H.264+AAC fallback for Safari, `playsinline`, tap-to-unlock audio, muted fallback with a "Tap for sound" prompt) but those paths have not been exercised here.
- Clip playback is driven by the browser's own video decoder through a `VideoTexture`; very old or low-end devices that cannot decode VP9 or H.264 will see the pop-art caption cards instead.

## Credits

- Chess engine: [Stockfish](https://stockfishchess.org/) 19 via [stockfish.js](https://github.com/nmrugg/stockfish.js) (GPL-3.0).
- Footage and sound effects: [Mixkit](https://mixkit.co) (Mixkit Stock Video Free License, Mixkit Sound Effects Free License) — see [`public/memes/CREDITS.md`](public/memes/CREDITS.md).
- Rules: [chess.js](https://github.com/jhlywa/chess.js). Rendering: [three.js](https://threejs.org/) + [React Three Fiber](https://r3f.docs.pmnd.rs/).
- Everything else (board, procedural pieces, UI, sound effects, caption cards, scripts) is original to this project.
