// app.js — Timer state machine and DOM rendering

// === Constants ===
const WORK_SECONDS = 25 * 60;        // 1500
const SHORT_BREAK_SECONDS = 5 * 60;  // 300
const LONG_BREAK_SECONDS = 15 * 60;  // 900
const LONG_BREAK_INTERVAL = 4;       // every 4 work sessions → long break
const RING_RADIUS = 88;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS; // ~552.92

// === State ===
let state = 'idle';          // 'idle' | 'working' | 'paused' | 'break' | 'longBreak'
let totalSeconds = WORK_SECONDS;
let remainingSeconds = WORK_SECONDS;
let completedSessions = 0;   // internal counter for long-break scheduling
let timerInterval = null;

// === DOM refs ===
const elStateLabel   = document.getElementById('state-label');
const elRoundLabel   = document.getElementById('round-label');
const elInfoIcon     = document.getElementById('info-icon');
const elBreakTooltip = document.getElementById('break-tooltip');
const elTimer        = document.getElementById('timer');
const elRingFill     = document.getElementById('ring-fill');
const elSubLabel     = document.getElementById('sub-label');
const elBtnPrimary   = document.getElementById('btn-primary');
const elBtnSecondary = document.getElementById('btn-secondary');
const elBtnClose     = document.getElementById('btn-close');

let tooltipTimer = null;

// === Helpers ===

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function progressPercent() {
  const elapsed = totalSeconds - remainingSeconds;
  return Math.min(100, (elapsed / totalSeconds) * 100);
}

// Offset so ring depletes as time passes
function ringOffset() {
  const pct = progressPercent();
  return RING_CIRCUMFERENCE * (pct / 100);
}

// === Rendering ===

function render() {
  // Update timer display
  elTimer.textContent = formatTime(remainingSeconds);

  // Update ring progress
  elRingFill.setAttribute('stroke-dasharray', RING_CIRCUMFERENCE);
  elRingFill.setAttribute('stroke-dashoffset', ringOffset());

  // Update round label
  elRoundLabel.textContent = `第 ${completedSessions + 1} 轮`;

  // Update UI by state
  switch (state) {
    case 'idle':
      elStateLabel.textContent = 'FOCUS';
      elTimer.style.color = 'var(--text)';
      elRingFill.setAttribute('stroke', 'var(--green)');
      elSubLabel.textContent = '准备开始专注';
      elBtnPrimary.textContent = '开始';
      elBtnPrimary.className = '';
      elBtnSecondary.textContent = '';
      elBtnSecondary.className = 'hidden';
      break;

    case 'working':
      elStateLabel.textContent = '🍅 专注中';
      elTimer.style.color = 'var(--text)';
      elRingFill.setAttribute('stroke', 'var(--green)');
      elSubLabel.textContent = '保持专注';
      elBtnPrimary.textContent = '暂停';
      elBtnPrimary.className = 'pause-state';
      elBtnSecondary.textContent = '结束';
      elBtnSecondary.className = '';
      break;

    case 'paused':
      elStateLabel.textContent = '⏸ 已暂停';
      elTimer.style.color = 'var(--peach)';
      elRingFill.setAttribute('stroke', 'var(--peach)');
      elSubLabel.textContent = '随时可以继续';
      elBtnPrimary.textContent = '继续';
      elBtnPrimary.className = '';
      elBtnSecondary.textContent = '结束';
      elBtnSecondary.className = '';
      break;

    case 'break':
      elStateLabel.textContent = '☕ 短休息';
      elTimer.style.color = 'var(--text)';
      elRingFill.setAttribute('stroke', 'var(--yellow)');
      elSubLabel.textContent = '放松一下';
      elBtnPrimary.textContent = '跳过休息';
      elBtnPrimary.className = '';
      elBtnSecondary.textContent = '';
      elBtnSecondary.className = 'hidden';
      break;

    case 'longBreak':
      elStateLabel.textContent = '🍵 长休息';
      elTimer.style.color = 'var(--text)';
      elRingFill.setAttribute('stroke', 'var(--blue)');
      elSubLabel.textContent = '深度放松，你值得的';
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
    completedSessions++;
    const isLongBreak = completedSessions % LONG_BREAK_INTERVAL === 0;
    if (isLongBreak) {
      window.electronAPI.showNotification('🍅 番茄钟', '已完成 4 个番茄！来个长休息吧 🍵');
      state = 'longBreak';
      totalSeconds = LONG_BREAK_SECONDS;
      remainingSeconds = LONG_BREAK_SECONDS;
    } else {
      window.electronAPI.showNotification('🍅 番茄钟', '工作完成！休息一下吧 ☕');
      state = 'break';
      totalSeconds = SHORT_BREAK_SECONDS;
      remainingSeconds = SHORT_BREAK_SECONDS;
    }
    render();
    startTimer();
  } else if (state === 'break' || state === 'longBreak') {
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
      stopTimer();
      state = 'paused';
      render();
      break;

    case 'paused':
      state = 'working';
      render();
      startTimer();
      break;

    case 'break':
    case 'longBreak':
      window.electronAPI.showNotification('🍅 番茄钟', '休息结束，开始新的番茄！🍅');
      goToIdle();
      break;
  }
});

elBtnSecondary.addEventListener('click', () => {
  goToIdle();
});

elBtnClose.addEventListener('click', () => {
  if (window.electronAPI.closeWindow) {
    window.electronAPI.closeWindow();
  }
});

// === Tooltip ===

function showTooltip() {
  elBreakTooltip.classList.add('visible');
  if (tooltipTimer) clearTimeout(tooltipTimer);
  tooltipTimer = setTimeout(() => {
    elBreakTooltip.classList.remove('visible');
  }, 3000);
}

function hideTooltip() {
  elBreakTooltip.classList.remove('visible');
  if (tooltipTimer) clearTimeout(tooltipTimer);
}

elInfoIcon.addEventListener('click', (e) => {
  e.stopPropagation();
  if (elBreakTooltip.classList.contains('visible')) {
    hideTooltip();
  } else {
    showTooltip();
  }
});

document.addEventListener('click', () => {
  hideTooltip();
});

// === Initial render ===
render();
