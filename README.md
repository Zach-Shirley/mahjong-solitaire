# Mahjong Solitaire

Play: https://zach-shirley.github.io/mahjong-solitaire/

<img src="docs/screenshot.png" width="300" alt="The Summit layout on a phone">

Tap two matching tiles to clear them. A tile is free when nothing lies on it and its left or right side is open.

- **Every deal can be solved.** Boards are built by taking the layout apart two free tiles at a time, so at least one way to clear it always exists. You can still paint yourself into a corner, which is what undo and shuffle are for.
- **Three layouts:** Lantern (72 tiles), Twin Towers (108) and Summit (144).
- Hints that stay on a route to clearing the board (and say so when there is none), unlimited undo, and a shuffle that keeps the board clearable.
- 36 original tile pictures, drawn to read on a small screen.
- Best times, pause, mute, works offline, saves your game.

Keys: H hint, U undo, S shuffle, P pause, M mute.

## Development

```
npm install
npm run dev
npm test
npm run build
node scripts/smoke.mjs <folder-with-playwright>   # against `npm run preview`
```

All rights reserved; source is public to read.
