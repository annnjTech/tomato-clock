# Tomato Clock — Design Spec

**Date:** 2026-06-09
**Status:** Approved

## Overview

A minimal desktop Pomodoro timer built with Electron. Single small window showing a countdown timer with start/pause/reset controls. Alternates between 25-minute work sessions and 5-minute breaks.

## Technology

- **Framework:** Electron (latest stable)
- **Frontend:** Plain HTML/CSS/JS (no framework — minimal dependencies)
- **Packaging:** electron-builder (macOS .dmg)

## Visual Design

**Theme:** Catppuccin Mocha (dark)

| Token | Value | Usage |
|-------|-------|-------|
| `--base` | `#1e1e2e` | Background |
| `--surface` | `#313244` | Progress bar track |
| `--text` | `#cdd6f4` | Primary text |
| `--text-muted` | `#6c7086` | Secondary text, disabled |
| `--green` | `#a6e3a1` | Work progress, start button |
| `--yellow` | `#f9e2af` | Break progress |
| `--peach` | `#fab387` | Pause button accent |
| `--border` | `#45475a` | Button borders |

**Window:** 320×380px, fixed size, non-resizable, frameless with custom title bar.

**Typography:** System font stack (`-apple-system, ...`), large timer at 72px light weight, small labels at 12–13px.

## States

### 1. Idle (ready to start)
- Label: "FOCUS" (muted, uppercase, small)
- Timer: "25:00" (large)
- Progress bar: empty (0%)
- Sub-label: "准备开始专注"
- Buttons: [开始] (green filled), [重置] (bordered, muted)

### 2. Working (counting down 25→0 min)
- Label: "🍅 专注中"
- Timer: "MM:SS" counting down
- Progress bar: fills from left to right, green
- Sub-label: "还剩 X 分钟"
- Buttons: [暂停] (peach outline), [结束] (bordered, muted)

### 3. Paused (timer frozen)
- Label: "⏸ 已暂停"
- Timer: frozen at current value
- Progress bar: frozen
- Sub-label: "暂停中"
- Buttons: [继续] (green filled), [结束] (bordered, muted)

### 4. Break (counting down 5→0 min)
- Label: "☕ 休息"
- Timer: "MM:SS" counting down
- Progress bar: fills from left to right, yellow
- Sub-label: "休息一下"
- Buttons: [跳过休息] (bordered)

### Transitions
- **Idle → Working:** Click [开始]
- **Working → Break:** Timer reaches 00:00 → system notification ("工作完成！休息一下吧 ☕") → auto-switch
- **Break → Idle:** Timer reaches 00:00 → system notification ("休息结束，开始新的番茄！🍅") → auto-switch
- **Working → Paused:** Click [暂停]
- **Paused → Working:** Click [继续]
- **Any active state → Idle:** Click [结束] / [重置]

## Components

```
tomato-clock/
├── main.js           # Electron main process — window creation, notifications
├── preload.js        # Context bridge (if needed for notifications)
├── renderer/
│   ├── index.html    # Single-page UI
│   ├── style.css     # All styles
│   └── app.js        # Timer logic, state machine, DOM updates
├── assets/
│   └── icon.png      # App icon (simple tomato emoji rendered as PNG)
└── package.json
```

## Timer Logic (app.js)

- Use `setInterval` at 1-second ticks
- Store elapsed seconds as the source of truth (not wall-clock difference) — avoids drift
- On each tick: update display, update progress bar width
- Progress bar: `width = (elapsed / total) * 100%`
- When elapsed reaches total: trigger notification, transition state

## Notifications

- Use Electron's `Notification` API (native macOS notifications)
- Work complete: title "🍅 番茄钟", body "工作完成！休息一下吧 ☕"
- Break complete: title "🍅 番茄钟", body "休息结束，开始新的番茄！🍅"
- No custom sound — use system default notification sound

## Scope Boundaries

**In scope:**
- 25 min work / 5 min break timer
- Start, pause, resume, reset, skip break
- Progress bar
- System notifications on completion
- Single dark theme (Catppuccin Mocha)
- Frameless window with close button only (no minimize/maximize)

**Out of scope (YAGNI):**
- Custom time durations
- Long break after N cycles
- Task/todo list
- History or statistics
- System tray
- Multiple themes
- Sound effects beyond system notification
- Always-on-top toggle

## Testing

- Manual testing on macOS:
  - Start timer, verify countdown
  - Pause/resume cycle
  - Reset from various states
  - Let timer complete, verify notification fires
  - Break auto-transition to idle after completion
