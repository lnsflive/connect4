<p align="center">
  <a href="docs/cover-art/cover.png"><img src="docs/cover-art/cover.png" width="400" alt="Connect Four cover illustration with four yellow chips outlined on an indigo board"></a>
</p>

<h1 align="center">Connect Four</h1>

<p align="center">A browser game of four in a row with solo play, two-player matches, and local resume.</p>

<p align="center"><a href="https://portfolio.jaimegonzalezjr.com/work/connect4/">Play via the portfolio</a> · <a href="#run-locally">Run locally</a></p>

## Index

- [Screenshots](#screenshots)
- [Overview](#overview)
- [Features](#features)
- [Tools and environment](#tools-and-environment)
- [Process](#process)
- [Run locally](#run-locally)
- [Verification](#verification)

## Screenshots

<table>
  <tr>
    <td><a href="docs/media/solo-setup.png"><img src="docs/readme/screenshots/solo-setup.webp" width="240" alt="Solo setup with three CPU difficulties and the choice of who goes first"></a></td>
    <td><a href="docs/media/2d.webp"><img src="docs/readme/screenshots/2d.webp" width="240" alt="Connect Four desktop board with a white outline around four yellow chips in a rising diagonal"></a></td>
    <td><a href="docs/media/resume-phone.png"><img src="docs/readme/screenshots/resume-phone.webp" width="240" alt="Resume button and saved Connect Four board on a phone"></a></td>
  </tr>
</table>

Click a screenshot to see it full size. The captures show CPU setup, a diagonal win, and the Resume screen on a phone.

## Overview

Play against the CPU, share a device, or invite a friend online. Yellow always opens. In solo mode you open by default, and choosing CPU first gives you the red chips. Connect at least four chips in a row to win.

## Features

- Choose Easy, Normal, or Hard for a solo match and pick who goes first.
- Resume one unfinished match from the same browser, including the selected mode, difficulty, and turn.
- Hover over a column to see where the next chip will land. Click or tap to drop it.
- Tab to the board, aim with the arrow keys or WASD, and press Space or Enter to drop.
- See a continuous outline around each winning line, including two lines completed by one move.
- Play on a desktop or phone. Starting a new match replaces the saved match.

## Tools and environment

| Purpose | Tools |
| --- | --- |
| Application | Vue, JavaScript, and CSS |
| Build | Vite and npm |
| Verification | Node's test runner and Playwright in Chromium |

## Process

The remake replaces the original browser prototype with a responsive 2D board. The rules in `src/game.js` resolve gravity, turns, and outcomes independently of the interface. The interface draws each outline around the endpoints returned by the rules, so a run of five or more stays inside the same outline.

The save stores the settings and move history in browser storage. On resume, the game replays those moves through the same rules. Easy makes random legal moves, Normal looks for immediate wins and blocks, and Hard searches ahead in a web worker.

Choose Online to create a room or join with a six-character code or link. Yellow goes first. Refresh the same tab to reclaim your seat within 60 seconds. Leaving ends the match for both players. Online games leave your saved local game intact. Production uses Socket.IO namespace /games/connect4 on https://ws.jaimegonzalezjr.com with WebSocket transport at /. In local development proxy /?EIO=4 WebSocket upgrades to the realtime service. The shared server uses src/game.js to validate moves.

## Run locally

Use Node 22.12 or newer.

```sh
npm ci
npm run dev
```

Run `npm run build` to create the static site in `dist/`. Serve that directory at `/`.

## Verification

Run `npm test` to check move legality, wins, draws, CPU decisions, and save recovery. Run the checks below to exercise the production build with mouse, touch, and keyboard input in Chromium.

```sh
npx playwright install chromium
npm run build
npm run test:browser
```
