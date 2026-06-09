# Tomato Clock — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a minimal Electron desktop Pomodoro timer with a dark-themed frameless window, 25min work / 5min break cycle, and system notifications.

**Architecture:** Single Electron window (320×380px, frameless). Main process handles window creation and native notifications via IPC. Renderer runs a state machine (`idle | working | paused | break`) driving a `setInterval`-based countdown timer. Plain HTML/CSS/JS — no frontend framework.

**Tech Stack:** Electron (latest), plain HTML/CSS/JS, electron-builder for packaging

---

## File Map

```
tomato-clock/
├── package.json       # Dependencies, scripts, electron-builder config
├── main.js            # Electron main: window, IPC notification handler
├── preload.js         # contextBridge: expose notification API to renderer
├── renderer/
│   ├── index.html     # DOM structure: title bar, timer, progress, buttons
│   ├── style.css      # Catppuccin Mocha theme, layout, button styles
│   └── app.js         # State machine, countdown timer, DOM rendering
└── assets/
    └── icon.png       # 512×512 tomato icon (generated via canvas in Task 2)
```

### Responsibility boundaries

| File | Responsibility | Depends on |
|------|---------------|------------|
| `main.js` | Window lifecycle, native Notification API, IPC listener | `preload.js` |
| `preload.js` | Safe API surface between main and renderer | — |
| `index.html` | Declares DOM elements, loads CSS/JS | `style.css`, `app.js` |
| `style.css` | All visual presentation | — |
| `app.js` | Timer ticks, state transitions, DOM mutation, calls `electronAPI.showNotification()` | `preload.js` (via `window.electronAPI`) |

---

### Task 1: Project Scaffold

**Files:**
- Create: `tomato-clock/package.json`

- [ ] **Step 1: Write package.json**

```json
{
  "name": "tomato-clock",
  "version": "1.0.0",
  "description": "Minimal desktop Pomodoro timer",
  "main": "main.js",
  "scripts": {
    "start": "electron .",
    "build": "electron-builder --mac"
  },
  "build": {
    "appId": "com.tomato.clock",
    "productName": "Tomato Clock",
    "mac": {
      "target": "dmg",
      "icon": "assets/icon.png"
    },
    "files": [
      "main.js",
      "preload.js",
      "renderer/**",
      "assets/**"
    ]
  },
  "devDependencies": {
    "electron": "^33.0.0",
    "electron-builder": "^25.0.0"
  }
}
```

- [ ] **Step 2: Install dependencies**

Run: `cd tomato-clock && npm install`
Expected: `node_modules/` created, no errors.

- [ ] **Step 3: Create directory structure**

```bash
mkdir -p tomato-clock/renderer tomato-clock/assets
```

- [ ] **Step 4: Commit**

```bash
git add tomato-clock/package.json tomato-clock/package-lock.json
git commit -m "chore: scaffold Electron project with package.json"
```

---

### Task 2: App Icon

**Files:**
- Create: `tomato-clock/assets/icon.png`
- Create: `tomato-clock/scripts/generate-icon.js`

- [ ] **Step 1: Write icon generation script**

This script uses a hidden Electron BrowserWindow to render a tomato emoji to a 512×512 PNG canvas.

```javascript
// scripts/generate-icon.js
const { app, BrowserWindow } = require('electron');

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 512,
    height: 512,
    show: false,
    transparent: true,
    webPreferences: { offscreen: true }
  });

  const html = `
    <html>
    <body style="margin:0;width:512px;height:512px;display:flex;
                align-items:center;justify-content:center;
                background:transparent;font-size:380px;">
      🍅
    </body>
    </html>
  `;

  await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);

  const image = await win.webContents.capturePage({
    x: 0, y: 0, width: 512, height: 512
  });

  const fs = require('fs');
  fs.writeFileSync('assets/icon.png', image.toPNG());
  console.log('Icon saved to assets/icon.png');
  app.quit();
});
```

- [ ] **Step 2: Generate the icon**

Run: `cd tomato-clock && npx electron scripts/generate-icon.js`
Expected: `assets/icon.png` created (512×512 PNG).

- [ ] **Step 3: Clean up the generator script**

```bash
rm tomato-clock/scripts/generate-icon.js
rmdir tomato-clock/scripts 2>/dev/null; true
```

- [ ] **Step 4: Verify icon exists**

Run: `ls -la tomato-clock/assets/icon.png`
Expected: file exists, > 0 bytes.

- [ ] **Step 5: Commit**

```bash
git add tomato-clock/assets/icon.png
git commit -m "feat: add app icon"
```

---

### Task 3: Main Process (Window + Notifications)

**Files:**
- Create: `tomato-clock/main.js`

- [ ] **Step 1: Write main.js**

```javascript
// main.js — Electron main process
const { app, BrowserWindow, ipcMain, Notification } = require('electron');
const path = require('path');

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 320,
    height: 380,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    frame: false,
    transparent: false,
    backgroundColor: '#1e1e2e',
    titleBarStyle: 'hidden',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.setMenuBarVisibility(false);
}

// IPC: handle notification requests from renderer
ipcMain.handle('show-notification', (_event, title, body) => {
  if (Notification.isSupported()) {
    new Notification({ title, body }).show();
    return true;
  }
  return false;
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
```

- [ ] **Step 2: Commit**

```bash
git add tomato-clock/main.js
git commit -m "feat: add Electron main process with window and notification IPC"
```

---

### Task 4: Preload Script

**Files:**
- Create: `tomato-clock/preload.js`

- [ ] **Step 1: Write preload.js**

```javascript
// preload.js — context bridge between main and renderer
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  showNotification: (title, body) => ipcRenderer.invoke('show-notification', title, body),
  closeWindow: () => ipcRenderer.invoke('close-window')
});
```

- [ ] **Step 2: Add close-window handler to main.js**

Edit `tomato-clock/main.js` — add this line after the existing `ipcMain.handle('show-notification', ...)` block:

```javascript
ipcMain.handle('close-window', () => {
  app.quit();
});
```

- [ ] **Step 3: Commit**

```bash
git add tomato-clock/preload.js tomato-clock/main.js
git commit -m "feat: add preload script with IPC bridge"
```

---

### Task 5: HTML Structure

**Files:**
- Create: `tomato-clock/renderer/index.html`

- [ ] **Step 1: Write index.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>番茄钟</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <!-- Custom title bar -->
  <div id="title-bar">
    <span id="title-label">🍅 番茄钟</span>
    <button id="btn-close" title="关闭">✕</button>
  </div>

  <!-- Main content -->
  <div id="container">
    <!-- State label -->
    <div id="state-label">FOCUS</div>

    <!-- Timer display -->
    <div id="timer">25:00</div>

    <!-- Progress bar -->
    <div id="progress-track">
      <div id="progress-fill"></div>
    </div>

    <!-- Sub label -->
    <div id="sub-label">准备开始专注</div>

    <!-- Buttons -->
    <div id="btn-row">
      <button id="btn-primary">开始</button>
      <button id="btn-secondary">重置</button>
    </div>
  </div>

  <script src="app.js"></script>
</body>
</html>
```

- [ ] **Step 2: Commit**

```bash
git add tomato-clock/renderer/index.html
git commit -m "feat: add HTML structure"
```

---

### Task 6: CSS Styles

**Files:**
- Create: `tomato-clock/renderer/style.css`

- [ ] **Step 1: Write style.css**

```css
/* === CSS Variables — Catppuccin Mocha === */
:root {
  --base: #1e1e2e;
  --surface: #313244;
  --surface-light: #45475a;
  --text: #cdd6f4;
  --text-muted: #6c7086;
  --green: #a6e3a1;
  --yellow: #f9e2af;
  --peach: #fab387;
  --border: #45475a;
}

/* === Reset === */
*, *::before, *::after {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

/* === Body === */
body {
  background: var(--base);
  color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', sans-serif;
  height: 100vh;
  display: flex;
  flex-direction: column;
  user-select: none;
  -webkit-app-region: no-drag;
  overflow: hidden;
}

/* === Title Bar === */
#title-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 36px;
  padding: 0 12px;
  -webkit-app-region: drag;
  flex-shrink: 0;
}

#title-label {
  font-size: 12px;
  color: var(--text-muted);
  letter-spacing: 1px;
}

#btn-close {
  -webkit-app-region: no-drag;
  background: none;
  border: none;
  color: var(--text-muted);
  font-size: 14px;
  cursor: pointer;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.15s, color 0.15s;
}

#btn-close:hover {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text);
}

/* === Container === */
#container {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0 32px 32px;
  gap: 12px;
}

/* === State Label === */
#state-label {
  font-size: 12px;
  color: var(--text-muted);
  letter-spacing: 2px;
  text-transform: uppercase;
  opacity: 0.5;
  transition: opacity 0.3s;
}

/* === Timer === */
#timer {
  font-size: 72px;
  font-weight: 200;
  letter-spacing: 6px;
  font-variant-numeric: tabular-nums;
  transition: color 0.3s;
}

/* === Progress Bar === */
#progress-track {
  width: 100%;
  height: 3px;
  background: var(--surface);
  border-radius: 2px;
  overflow: hidden;
}

#progress-fill {
  height: 100%;
  width: 0%;
  background: var(--green);
  border-radius: 2px;
  transition: width 1s linear;
}

/* === Sub Label === */
#sub-label {
  font-size: 13px;
  color: var(--text-muted);
  opacity: 0.5;
  transition: opacity 0.3s;
}

/* === Button Row === */
#btn-row {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}

#btn-row button {
  font-family: inherit;
  font-size: 13px;
  padding: 8px 28px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s, opacity 0.15s, border-color 0.15s;
  outline: none;
}

/* Primary button (start / resume) */
#btn-primary {
  background: var(--green);
  color: var(--base);
  border: none;
  font-weight: 600;
}

#btn-primary:hover {
  opacity: 0.9;
}

#btn-primary:active {
  opacity: 0.75;
}

/* Secondary button (reset / end / skip) */
#btn-secondary {
  background: transparent;
  color: var(--text-muted);
  border: 1px solid var(--border);
}

#btn-secondary:hover {
  color: var(--text);
  border-color: var(--text-muted);
}

#btn-secondary:active {
  opacity: 0.7;
}

/* Primary button in pause state */
#btn-primary.pause-state {
  background: rgba(250, 179, 135, 0.15);
  color: var(--peach);
  border: 1px solid var(--peach);
  font-weight: 400;
}

#btn-primary.pause-state:hover {
  background: rgba(250, 179, 135, 0.25);
}

/* Hidden button */
#btn-secondary.hidden {
  visibility: hidden;
}
```

- [ ] **Step 2: Commit**

```bash
git add tomato-clock/renderer/style.css
git commit -m "feat: add Catppuccin Mocha dark theme styles"
```

---

### Task 7: Timer Logic & State Machine

**Files:**
- Create: `tomato-clock/renderer/app.js`

- [ ] **Step 1: Write app.js**

```javascript
// app.js — Timer state machine and DOM rendering

// === Constants ===
const WORK_SECONDS = 25 * 60;   // 1500
const BREAK_SECONDS = 5 * 60;   // 300

// === State ===
let state = 'idle';          // 'idle' | 'working' | 'paused' | 'break'
let totalSeconds = WORK_SECONDS;
let remainingSeconds = WORK_SECONDS;
let timerInterval = null;

// === DOM refs ===
const elStateLabel   = document.getElementById('state-label');
const elTimer        = document.getElementById('timer');
const elProgress     = document.getElementById('progress-fill');
const elSubLabel     = document.getElementById('sub-label');
const elBtnPrimary   = document.getElementById('btn-primary');
const elBtnSecondary = document.getElementById('btn-secondary');
const elBtnClose     = document.getElementById('btn-close');

// === Helpers ===

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function minutesLeft(seconds) {
  return Math.ceil(seconds / 60);
}

function progressPercent() {
  const elapsed = totalSeconds - remainingSeconds;
  return Math.min(100, (elapsed / totalSeconds) * 100);
}

// === Rendering ===

function render() {
  // Update timer display
  elTimer.textContent = formatTime(remainingSeconds);

  // Update progress bar
  elProgress.style.width = `${progressPercent()}%`;

  // Update UI by state
  switch (state) {
    case 'idle':
      elStateLabel.textContent = 'FOCUS';
      elTimer.style.color = 'var(--text)';
      elProgress.style.background = 'var(--green)';
      elSubLabel.textContent = '准备开始专注';
      elBtnPrimary.textContent = '开始';
      elBtnPrimary.className = '';
      elBtnSecondary.textContent = '重置';
      elBtnSecondary.className = '';
      break;

    case 'working':
      elStateLabel.textContent = '🍅 专注中';
      elTimer.style.color = 'var(--text)';
      elProgress.style.background = 'var(--green)';
      elSubLabel.textContent = `还剩 ${minutesLeft(remainingSeconds)} 分钟`;
      elBtnPrimary.textContent = '暂停';
      elBtnPrimary.className = 'pause-state';
      elBtnSecondary.textContent = '结束';
      elBtnSecondary.className = '';
      break;

    case 'paused':
      elStateLabel.textContent = '⏸ 已暂停';
      elTimer.style.color = 'var(--peach)';
      elProgress.style.background = 'var(--peach)';
      elSubLabel.textContent = '暂停中';
      elBtnPrimary.textContent = '继续';
      elBtnPrimary.className = '';
      elBtnSecondary.textContent = '结束';
      elBtnSecondary.className = '';
      break;

    case 'break':
      elStateLabel.textContent = '☕ 休息';
      elTimer.style.color = 'var(--text)';
      elProgress.style.background = 'var(--yellow)';
      elSubLabel.textContent = '休息一下';
      elBtnPrimary.textContent = '跳过休息';
      elBtnPrimary.className = '';
      elBtnSecondary.textContent = '';
      elBtnSecondary.className = 'hidden';
      break;
  }
}

// === Timer ===

function startTimer() {
  stopTimer();
  timerInterval = setInterval(() => {
    remainingSeconds--;

    if (remainingSeconds <= 0) {
      stopTimer();
      onTimerComplete();
      return;
    }

    render();
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

// === Transitions ===

function onTimerComplete() {
  if (state === 'working') {
    // Work done → notify and switch to break
    window.electronAPI.showNotification('🍅 番茄钟', '工作完成！休息一下吧 ☕');
    state = 'break';
    totalSeconds = BREAK_SECONDS;
    remainingSeconds = BREAK_SECONDS;
    render();
    startTimer();
  } else if (state === 'break') {
    // Break done → notify and switch to idle
    window.electronAPI.showNotification('🍅 番茄钟', '休息结束，开始新的番茄！🍅');
    state = 'idle';
    totalSeconds = WORK_SECONDS;
    remainingSeconds = WORK_SECONDS;
    render();
  }
}

function goToIdle() {
  stopTimer();
  state = 'idle';
  totalSeconds = WORK_SECONDS;
  remainingSeconds = WORK_SECONDS;
  render();
}

// === Button handlers ===

elBtnPrimary.addEventListener('click', () => {
  switch (state) {
    case 'idle':
      state = 'working';
      totalSeconds = WORK_SECONDS;
      remainingSeconds = WORK_SECONDS;
      render();
      startTimer();
      break;

    case 'working':
      // Pause
      stopTimer();
      state = 'paused';
      render();
      break;

    case 'paused':
      // Resume
      state = 'working';
      render();
      startTimer();
      break;

    case 'break':
      // Skip break
      window.electronAPI.showNotification('🍅 番茄钟', '休息结束，开始新的番茄！🍅');
      goToIdle();
      break;
  }
});

elBtnSecondary.addEventListener('click', () => {
  // Reset / End from any active state → idle
  goToIdle();
});

// === Close button ===

elBtnClose.addEventListener('click', () => {
  if (window.electronAPI.closeWindow) {
    window.electronAPI.closeWindow();
  }
});

// === Initial render ===
render();
```

- [ ] **Step 2: Commit**

```bash
git add tomato-clock/renderer/app.js
git commit -m "feat: add timer state machine and DOM rendering"
```

---

### Task 8: Smoke Test

- [ ] **Step 1: Launch the app**

Run: `cd tomato-clock && npx electron .`
Expected: Window appears at 320×380px, dark background, timer showing "25:00", "FOCUS" label.

- [ ] **Step 2: Test start → countdown**

Click [开始]. Verify:
- Timer counts down (24:59, 24:58, ...)
- Progress bar fills from left
- State label shows "🍅 专注中"
- Sub-label shows "还剩 X 分钟"

- [ ] **Step 3: Test pause and resume**

Click [暂停]. Verify:
- Timer freezes at current value
- State label shows "⏸ 已暂停"
- Progress bar turns peach

Click [继续]. Verify:
- Timer resumes counting from frozen value
- State returns to "🍅 专注中"

- [ ] **Step 4: Test reset during active timer**

Click [结束] while timer running. Verify:
- Timer resets to 25:00
- State returns to "FOCUS"
- Progress bar empties

- [ ] **Step 5: Test work → break transition**

Change constant to speed test. Edit `tomato-clock/renderer/app.js`:
```javascript
const WORK_SECONDS = 5;    // 5s for testing
```
Run the app, start timer, wait 5 seconds. Verify:
- Notification fires: "🍅 番茄钟 / 工作完成！休息一下吧 ☕"
- Timer auto-switches to 05:00 break
- State label shows "☕ 休息"
- Progress bar turns yellow

- [ ] **Step 6: Test break → idle transition**

Also set in `app.js`:
```javascript
const BREAK_SECONDS = 3;   // 3s for testing
```
Wait for break to end. Verify:
- Notification fires: "🍅 番茄钟 / 休息结束，开始新的番茄！🍅"
- Timer resets to 25:00 in idle state

- [ ] **Step 7: Restore original timer values**

```javascript
const WORK_SECONDS = 25 * 60;
const BREAK_SECONDS = 5 * 60;
```

- [ ] **Step 8: Test skip break**

Start timer, after it transitions to break, click [跳过休息]. Verify:
- Timer resets to idle 25:00 immediately

- [ ] **Step 9: Test close button**

Click ✕ in the title bar. Verify app closes cleanly.

- [ ] **Step 10: Commit any fixes**

```bash
git add tomato-clock/renderer/app.js
git commit -m "fix: restore test timer constants after smoke test"
```

---

### Task 9: Packaging Config

**Files:**
- Modify: `tomato-clock/package.json`

- [ ] **Step 1: Verify package.json build config**

The `build` key in package.json from Task 1 already contains:
```json
"build": {
  "appId": "com.tomato.clock",
  "productName": "Tomato Clock",
  "mac": {
    "target": "dmg",
    "icon": "assets/icon.png"
  },
  "files": [
    "main.js",
    "preload.js",
    "renderer/**",
    "assets/**"
  ]
}
```

No changes needed — already configured.

- [ ] **Step 2: Add .gitignore**

Create `tomato-clock/.gitignore`:
```
node_modules/
dist/
out/
.DS_Store
```

- [ ] **Step 3: Commit**

```bash
git add tomato-clock/.gitignore
git commit -m "chore: add .gitignore"
```

---

## Plan Summary

| Task | What | Files | Est. Time |
|------|------|-------|-----------|
| 1 | Project scaffold | `package.json` | 3 min |
| 2 | App icon | `assets/icon.png` | 5 min |
| 3 | Main process | `main.js` | 5 min |
| 4 | Preload bridge | `preload.js` | 3 min |
| 5 | HTML structure | `renderer/index.html` | 3 min |
| 6 | CSS styles | `renderer/style.css` | 5 min |
| 7 | Timer logic | `renderer/app.js` | 10 min |
| 8 | Smoke test | manual | 8 min |
| 9 | Packaging | build config | 2 min |

**Total: ~45 min**
