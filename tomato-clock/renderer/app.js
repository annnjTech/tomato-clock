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
