// app.js — Timer state machine and DOM rendering

// === Constants ===
const WORK_SECONDS = 25 * 60;   // 1500
const BREAK_SECONDS = 5 * 60;   // 300
const DOT_MAX = 8;
const RING_RADIUS = 88;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS; // ~552.92

// === State ===
let state = 'idle';          // 'idle' | 'working' | 'paused' | 'break'
let totalSeconds = WORK_SECONDS;
let remainingSeconds = WORK_SECONDS;
let completedSessions = 0;
let timerInterval = null;

// === DOM refs ===
const elStateLabel   = document.getElementById('state-label');
const elTimer        = document.getElementById('timer');
const elRingFill     = document.getElementById('ring-fill');
const elSessionDots  = document.getElementById('session-dots');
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

function progressPercent() {
  const elapsed = totalSeconds - remainingSeconds;
  return Math.min(100, (elapsed / totalSeconds) * 100);
}

// Offset so ring depletes as time passes
function ringOffset() {
  const pct = progressPercent();
  return RING_CIRCUMFERENCE * (pct / 100);
}

function renderDots() {
  const show = Math.min(completedSessions, DOT_MAX);
  let html = '';
  for (let i = 0; i < DOT_MAX; i++) {
    if (i < show) {
      html += '<span class="dot-filled">🍅</span>';
    } else {
      html += '<span class="dot-empty">🍅</span>';
    }
  }
  elSessionDots.innerHTML = html;
}

// === Rendering ===

function render() {
  // Update timer display
  elTimer.textContent = formatTime(remainingSeconds);

  // Update ring progress
  elRingFill.setAttribute('stroke-dasharray', RING_CIRCUMFERENCE);
  elRingFill.setAttribute('stroke-dashoffset', ringOffset());

  // Update session dots
  renderDots();

  // Update UI by state
  switch (state) {
    case 'idle':
      elStateLabel.textContent = 'FOCUS';
      elTimer.style.color = 'var(--text)';
      elRingFill.setAttribute('stroke', 'var(--green)');
      elSubLabel.textContent = completedSessions > 0
        ? `已完成 ${completedSessions} 个番茄`
        : '准备开始专注';
      elBtnPrimary.textContent = '开始';
      elBtnPrimary.className = '';
      elBtnSecondary.textContent = '';
      elBtnSecondary.className = 'hidden';
      break;

    case 'working':
      elStateLabel.textContent = '🍅 专注中';
      elTimer.style.color = 'var(--text)';
      elRingFill.setAttribute('stroke', 'var(--green)');
      elSubLabel.textContent = `第 ${completedSessions + 1} 轮 · 保持专注`;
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
      elStateLabel.textContent = '☕ 休息';
      elTimer.style.color = 'var(--text)';
      elRingFill.setAttribute('stroke', 'var(--yellow)');
      elSubLabel.textContent = '放松一下，你值得的';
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
    window.electronAPI.showNotification('🍅 番茄钟', '工作完成！休息一下吧 ☕');
    state = 'break';
    totalSeconds = BREAK_SECONDS;
    remainingSeconds = BREAK_SECONDS;
    render();
    startTimer();
  } else if (state === 'break') {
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

// === Initial render ===
render();
