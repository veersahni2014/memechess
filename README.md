# Meme Chess 3D

**Made by SAMAR SAHNI** — his animated byline (gradient shine, twinkling stars, gentle bob) sits right above the wordmark and as a small watermark on the play screen.

A normal, good-looking wooden chess board seen from straight above — classic chess.com-style pieces on oak and walnut squares — until somebody does something big. Then **that square turns into a tiny screen and plays a real meme clip with its original sound** while the piece on it fades see-through.

- **Pass & Play** (local hot-seat PvP, auto-flip camera on by default)
- **vs Stockfish** (real Stockfish 19 WASM running in a Web Worker, Easy / Normal / Hard, play White or Black)
- **Meme clips on the big events only** — captures, checks, castling, en passant, promotion, checkmate and draws
- **Top-down view with clear pieces** — the camera looks straight down (like chess.com), and every piece is a crisp classic piece sprite (white with ink outlines, black with light detail) that stays upright on screen when the board spins in Pass & Play
- **Captured-pieces cards + material score** — a White card and a Black card, each listing the pieces that side has taken (grouped by value) with its material balance (`+3`, `−1`, `Even`). They sit beside the board in landscape and side-by-side under the status chip in portrait, and the board is fitted so they never cover it
- **Wood-grain board** — procedural oak / walnut tiles and a mahogany frame, brass inlay and rank/file coordinates printed in the corner of the edge squares (always oriented for the player at the bottom)
- Desktop + mobile (tap-tap to move), works fully offline once loaded, no backend

| Menu | Board & captured tray | Capture clip |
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
npm test           # 32 unit tests (vitest)
npm run test:e2e   # builds nothing; drives dist/ in real Chrome via scripts/smoke.mjs
```

`npm run test:e2e` needs Chrome installed (`C:/Program Files/Google/Chrome/Application/chrome.exe` or set `CHROME_PATH`). It starts `vite preview` itself, plays real games with real mouse clicks / touch taps, and checks clips, sound, rules and layout (84 checks). To run it against a server you already started, set `BASE=http://127.0.0.1:5173`.

`npm run test:e2e:extra` is a second, shorter browser pass for edge flows (cancelling a Stockfish search with **New**, auto-flip off, starting muted then unmuting mid-clip, leaving through **Menu** during a clip — 17 checks). It expects a server to already be running (`npm run dev` → uses `http://127.0.0.1:5173`; set `BASE` to point somewhere else).

What the automated checks cover: manifest + all 50 clip files served; credits screen; the animated "by SAMAR SAHNI" byline above the logo and the play-screen watermark; the straight-down top-view camera; menu switches and persistence; selection / deselect / illegal taps; quiet moves (no clip, immediate auto-flip); capture, check, castling, en passant, promotion (picker, cancel, clip), checkmate (skip + automatic modal, Play again, Main menu); the captured-pieces cards and material score (both `Even`, White `+1` / Black `−1` after a capture and after en passant, cleared by New, Black `+1` in the extra pass); cards and HUD stay clear of the board (desktop rail + mobile); real `<video>` playback with sound (unmuted, advancing, correct clip); the piece on the clip square going transparent and the meme screen popping to 120% while a clip plays, then resetting after; mute/unmute during a clip; deferred auto-flip; Stockfish thinking state, reply, WASM loading; mobile viewport overflow, touch taps and mobile clip playback; zero page errors / console errors.

## How to play

1. **Menu** — pick *Pass & Play* or *vs Stockfish* (then side + difficulty), set Sound / Auto-flip, press **Start game**.
2. **Move** — tap a piece, then tap a highlighted square. Cyan dots are quiet moves, red frames are captures. Tap the piece again (or an empty square) to deselect. Promotion opens a picker first (Queen / Rook / Bishop / Knight, or `Q R B N` / `Esc` on a keyboard); cancelling leaves the pawn where it was.
3. **In game HUD** — Menu, Sound (mute/unmute), Auto-flip (Pass & Play only), New (restart same settings), and the **White / Black capture cards**. The status chip always shows whose move it is, check, or "Stockfish is thinking…".
   - **Capture cards.** One card per side. The **White** card lists the black pieces White has captured (solid ink glyphs, queens first); the **Black** card lists the white pieces Black has captured (cream glyphs with an ink outline). Each card's chip shows that side's material balance (pawn 1, knight/bishop 3, rook 5, queen 9): **`+N`** highlighted (yellow for White, ink + pink shadow for Black) when that side is ahead, a muted **`−N`** when behind, **`Even`** when level. Counts come from the move history, so en passant and captures by promoting pawns are exact; both cards reset with every new game.
   - **Never over the board.** In landscape (window ≥ 860 px wide and > 560 px tall) the two cards stack in a left rail beside the board; in portrait, narrow windows and short landscape they sit side by side right under the status chip. The camera fit in `BoardCanvas.tsx` reserves that space (and keeps the status chip and footer clear too), so the board is centred in the free area instead of underneath the HUD.
   - **Board coordinates.** The rank numbers (left column) and file letters (bottom row) are printed inside the edge squares, like a tournament board, and flip with the camera so they always read upright for the player at the bottom.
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
- **20% bigger than the square while it plays.** The clip panel itself (video or caption card) is exactly one tile wide at rest and pops to **120% of the tile** with a quick eased grow for as long as the clip is on screen, so the meme is 20% bigger than the square it plays on; a dark bezel (~1.31 tiles) and deck-coloured rim frame it. It vanishes with the clip.
- **The piece gets out of the way.** A piece standing on that square fades to ~12% opacity for as long as the clip — or falling-back caption card — plays, then fades back in. Nothing floats or hops; the piece is a faint ghost over the corner of the clip.
- **The game never waits for a clip.** Input unlocks as soon as the piece-movement animation finishes (~300 ms). A new big event replaces the clip that is playing. Quiet moves never interrupt a clip. Only promotion selection and the end of the game pause input.
- **One clip at a time, with audio.** A new clip stops the previous one. Clips are capped at their trimmed length (2.0–2.8 s; checkmate 3.2–3.6 s) and end themselves on the video's `ended` event, with a safety timer behind it. **Anything longer than 6.5 s is discarded** — see the clip pack below.
- **Auto-flip in Pass & Play.** The top-down view spins 180° to the player about to move. The piece sprites counter-rotate during the spin so they stay upright on screen while the board turns underneath — just like flipping the board on chess.com. If a clip is playing (or about to), the swing waits until the square goes quiet, so the meme plays in a steady, upright frame. The view zooms out a touch mid-spin.
- **Audio unlock.** Video and WebAudio are primed inside the **Start game** click. If a browser still blocks sound for a clip, the clip plays muted and a **"Tap for sound"** chip appears; the next tap enables audio for the rest of the session. A per-clip load failure falls back to a pop-art caption card drawn on the square (`BONK!`, `UH OH`, `GG EZ`, …) — the game never breaks on a missing asset.
- **Mute** stops both clip audio and the synthesised board sounds and persists in `localStorage`.

## The clip pack

25 real meme clips ship in `public/memes/` (50 files, ~9.1 MB total for both formats). Every clip keeps its **original sound** — the actual meme audio, not stock sound effects.

**Length cap: memes longer than 6.5 s are discarded.** The build pipeline refuses to encode or list a clip over 6.5 s, and the game ignores any manifest entry over 6.5 s at runtime (square overrides included). Every clip in the current pack is 2.0–3.6 s, so the whole pack is within the cap.

| Deck | Clips | Titles |
| --- | ---: | --- |
| `capture` | 7 | Emotional Damage · Bruh (Tony Farmer) · Damn Son, where'd you find this? · OH HELL NAH! · GTA V — Wasted · It's free real estate · THIS BITCH EMPTY — YEET |
| `check` | 4 | Huh? Cat · Oh no no no (laugh) · It's a trap! (Admiral Ackbar) · No God, please no! (Michael Scott) |
| `castle` | 2 | Two bros chillin' in a hot tub · It's morphin' time! (Power Rangers) |
| `enPassant` | 2 | RKO outta nowhere · You've been gnomed |
| `promotion` | 3 | UNLIMITED POWER! (Palpatine) · IT'S OVER 9000! · I am the danger (Breaking Bad) |
| `checkmate` | 4 | And then along came Zeus · Coffin Dance (Astronomia) · To be continued (lion opens car door) · You got knocked the f\*\*\* out (Friday) |
| `result` (draw) | 3 | Sad Hamster violin · Hello darkness (Sad Affleck) · Curb Your Enthusiasm credits |

### Where they come from (and the honest caveat)

- **Real memes, original audio.** Each clip is cut from a public YouTube upload of the meme with its own sound — Steven He's "Emotional Damage", the "bruh" Vine, Palpatine's "Unlimited Power", "It's over 9000", the coffin dance, "To be continued", and so on.
- **Copyright stays with the creators.** These are copyrighted meme videos, bundled here for **personal, local use only** — don't redistribute the pack commercially. Every clip's source upload and channel are linked in [`public/memes/CREDITS.md`](public/memes/CREDITS.md), in `public/memes/manifest.json`, and in the in-game **Clip credits & licenses** screen.
- **How each clip is edited:** the chosen moment is trimmed from the source (window recorded in the manifest/credits), centre-cropped to 512×512, 25 fps, original audio loudness-normalised (`-15 LUFS`) with short fades, and encoded as:
  - `*.mp4` — H.264 + AAC (Safari / iOS)
  - `*.webm` — VP9 + Opus (Chrome / Firefox / Android / Edge)
- **Durations:** normal events 2.0–2.8 s, checkmate 3.2–3.6 s.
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
- `durationMs` should be the real length of the clip. Clips longer than **6.5 s** (`6500` ms) are discarded and never played; the bundled clips are 2.0–3.6 s. A clip under the cap with a different length still plays; the safety timer just waits longer.
- Square overrides use clip ids from the same deck.
- The credits screen reads `title`, `author`, `license`, `source` and `notes` straight from the manifest.
- If you replace the whole pack and want to regenerate the credits markdown, edit `scripts/memes.spec.mjs` and run the asset pipeline below — or just edit the JSON.

### Rebuilding the clip pack from source (optional, dev only)

The repo contains the pipeline, not the multi-hundred-MB source downloads:

1. `scripts/memes.spec.mjs` — the 25 chosen clips: YouTube id, channel, trim window (`start`, `duration`), title, caption, source note.
2. `scripts/build-memes.mjs [--clean] [--manifest-only] [ids…]` — finds the source videos in `MEMES_DIR/src/*__<youtubeId>/*.mp4` (default under the OS temp dir; downloads them with `yt-dlp` if missing), cuts the window, centre-crops to 512×512 @ 25 fps, loudness-normalises the original audio, encodes MP4 + WebM, then writes `public/memes/manifest.json` and `public/memes/CREDITS.md`.

   It expects `ffmpeg` / `ffprobe` in `FFMPEG_DIR` and `yt-dlp` at `YTDLP` (defaults under the OS temp dir). None of that is needed to run or build the game.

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
  pieces/                 12 classic piece sprites (wp.png … bk.png), CREDITS.md, src/*.svg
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
    BoardCanvas.tsx       Canvas, lights, studio environment, top-down camera rig + 180° spin flip
    BoardLayer.tsx        tiles, frame, coordinate labels, highlights, hover, invisible click/tap catcher
    boardTextures.ts      procedural wood-grain textures + coordinate glyphs (canvas, no image assets)
    Pieces.tsx            flat piece sprites: placement, slide/castle/capture animation, ghost fade, upright counter-rotation
    pieceTextures.ts      loads the 12 classic piece sprites from public/pieces/ (cached textures)
    MemeScreen.tsx        in-square video/caption plane + playback logic
    Flashes.tsx           expanding pop-art square rings
    coords.ts             square <-> world mapping
  ui/
    Menu.tsx, GameShell.tsx, BySamar.tsx, CapturedTray.tsx, GameOverModal.tsx, PromotionPicker.tsx, CreditsModal.tsx
scripts/
  smoke.mjs               end-to-end test (real clicks/taps in Chrome)
  extra-checks.mjs        edge-flow browser checks (needs a running server via BASE)
  shoot.mjs               quick menu/game screenshot helper for local dev
  memes.spec.mjs, build-memes.mjs   meme clip list + asset pipeline (YouTube source -> MP4/WebM + manifest)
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
- The meme clips are real copyrighted meme videos from YouTube, bundled for personal, local use — swap the manifest if you want a different pack.
- **Verified in Chrome only** (desktop 1440×900 and emulated touch devices at 390×844) in this environment. Firefox, desktop Safari and real iOS/Android hardware were not available to test. The code includes the usual compatibility work (MP4/H.264+AAC fallback for Safari, `playsinline`, tap-to-unlock audio, muted fallback with a "Tap for sound" prompt) but those paths have not been exercised here.
- Clip playback is driven by the browser's own video decoder through a `VideoTexture`; very old or low-end devices that cannot decode VP9 or H.264 will see the pop-art caption cards instead.

## Credits

**Made by SAMAR SAHNI.**

- Chess engine: [Stockfish](https://stockfishchess.org/) 19 via [stockfish.js](https://github.com/nmrugg/stockfish.js) (GPL-3.0).
- Meme clips: real meme videos with their original sound, cut from the YouTube uploads listed per clip in [`public/memes/CREDITS.md`](public/memes/CREDITS.md) — copyright remains with the original creators; bundled for personal, local use.
- Chess piece artwork: classic **Cburnett** chess set, CC BY-SA 3.0, via Wikimedia Commons — rasterised to the 12 PNG sprites in `public/pieces/` (see [`public/pieces/CREDITS.md`](public/pieces/CREDITS.md)).
- Rules: [chess.js](https://github.com/jhlywa/chess.js). Rendering: [three.js](https://threejs.org/) + [React Three Fiber](https://r3f.docs.pmnd.rs/).
- Everything else (board geometry and wood textures, coordinate labels, UI, sound effects, caption cards, scripts) is original to this project.
