# Mascot Mayhem · The Penny Promise Return

[Play on GitHub Pages](https://bit-rot.github.io/mascot-mayhem/).

A short Three.js point-and-click mystery. Explore an impossible office, learn what happens during a scripted dice shift, and use the evidence to find out who took responsibility for a returned mascot. The journal keeps clues between rooms and on reload.

## Run locally

Use Node 22.12 or newer.

```sh
npm ci
npm run dev
```

Open the dev server’s `/mascot-mayhem/` path. Click or tap the marked objects. Use Tab and Enter for keyboard navigation and Escape to close a panel.

## Verify

```sh
npm run check
npm run build
npx playwright install chromium
npm test
```

The browser tests play through the mystery in desktop and touch layouts. The Pages workflow deploys the static build from `main`.
