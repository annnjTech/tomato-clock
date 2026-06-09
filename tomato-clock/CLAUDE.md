# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm start              # Run the app (electron .)
npm run build          # Package macOS .dmg via electron-builder
```

No tests or linter are configured.

## Architecture

```
main.js          — Electron main process, window creation, IPC handlers
preload.js       — contextBridge exposing showNotification + closeWindow
renderer/
  index.html     — HTML structure (title bar, SVG ring, timer, dots, buttons)
  style.css      — Catppuccin Mocha theme, frameless layout, ring animation
  app.js         — Pomodoro state machine, timer, DOM rendering
assets/
  icon.png       — 512×512 app icon (generated via Pillow)
```

**Window:** 320×380 frameless (`frame: false`, `titleBarStyle: 'hidden'`), non-resizable, Catppuccin Mocha `#1e1e2e` background.

**Title bar:** CSS grid `62px 1fr 36px` — the 62px column reserves space for macOS traffic lights (red/yellow/green). The title label is centered in the middle column. Close button (`✕`) in the right column. `-webkit-app-region: drag` on the bar, `no-drag` on the button.

**IPC:** Renderer calls `window.electronAPI.showNotification(title, body)` and `closeWindow()` — these go through preload.js to main process handlers. `contextIsolation: true`, `nodeIntegration: false`.

## State Machine

```
idle → working → paused → working → … → timer expires → break → idle
```

- **idle:** WORK_SECONDS (25min) displayed, "开始" starts working
- **working:** Timer counts down, "暂停" pauses, "结束" returns to idle
- **paused:** Timer frozen, "继续" resumes, "结束" returns to idle
- **break:** BREAK_SECONDS (5min) counts down, "跳过休息" returns to idle early

On timer expiry: working → break (notification, session counter increments), break → idle (notification).

Session counter: `completedSessions` capped at 8 dots (🍅 emoji row). Overflow silently ignored.

## SVG Circular Progress Ring

Radius 88, circumference ~552.92. The fill ring is rotated `-90°` so depletion starts from 12 o'clock. Progress uses `stroke-dashoffset`:

```js
ringOffset() = RING_CIRCUMFERENCE * (elapsed / total)
```

The CSS transition is `stroke-dashoffset 1s linear` — the smooth countdown animation. Ring stroke color changes by state: green (idle/working), peach (paused), yellow (break).

## Layout Stability Rules

**Every element in the flex column must have a fixed height.** The container uses `justify-content: center` with `gap: 10px` — if any child's height changes between states, the ring shifts vertically. Current fixed heights:

| Element | Height |
|---------|--------|
| `#state-label` | 18px |
| `#ring-container` | 188px (180 + 4+4 margin) |
| `#session-dots` | 22px |
| `#sub-label` | 18px + `white-space: nowrap` |
| `#btn-row` | 33px |

**Buttons** share `min-width: 108px` (widest text: "跳过休息") and `font-weight: 600` via the `#btn-row button` rule. Hidden secondary button uses `display: none` (not `visibility: hidden`) so it doesn't occupy flex space. `justify-content: center` keeps the single visible button centered.

**Primary vs secondary:** Primary is green filled (`#a6e3a1` on `#1e1e2e`), secondary is outlined (`transparent` bg, `#45475a` border). `.pause-state` overrides primary to peach outlined style.
