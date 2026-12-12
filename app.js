/* ==========================================================================
   MoveWell 48+ — Interactive Application Controller, Timers, Tests & PWA
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'movewell_48_state_v1';
  const DATA = window.MOVEWELL_DATA;

  // -------------------- Default Persistent State --------------------
  const defaultState = {
    exerciseLogs: [],
    testLogs: [],
    scoreSnapshots: [],
    prefs: {
      theme: 'light',
      sound: true,
      vibrate: true
    }
  };

  let state = loadState();
  let activeRegionFilter = 'all';
  let searchQuery = '';

  // Guided Player runtime state
  let player = {
    isOpen: false,
    flowName: null,
    queue: [],
    queueIndex: 0,
    exercise: null,
    sidePhase: 'both', // 'left' | 'switch' | 'right' | 'both'
    totalSecondsTarget: 30,
    remainingSeconds: 30,
    elapsedActiveSeconds: 0,
    repsDone: 10,
    setsTarget: 2,
    currentSet: 1,
    feel: 3,
    isRunning: false,
    intervalId: null
  };

  // Quick-log & Test modal state
  let quickLogExercise = null;
  let quickLogFeel = 3;
  let activeTest = null;
  let activeTestValue = null;
  let testTimerInterval = null;

  // Screen Wake Lock & PWA deferred install prompt
  let wakeLockSentinel = null;
  let deferredInstallPrompt = null;
  let audioCtx = null;

  // -------------------- State Helpers --------------------
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredCloneFallback(defaultState);
      const parsed = JSON.parse(raw);
      return {
        exerciseLogs: Array.isArray(parsed.exerciseLogs) ? parsed.exerciseLogs : [],
        testLogs: Array.isArray(parsed.testLogs) ? parsed.testLogs : [],
        scoreSnapshots: Array.isArray(parsed.scoreSnapshots) ? parsed.scoreSnapshots : [],
        prefs: Object.assign({}, defaultState.prefs, parsed.prefs || {})
      };
    } catch (_) {
      return structuredCloneFallback(defaultState);
    }
  }

  function structuredCloneFallback(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      showToast('Storage full — export a backup in Progress.');
    }
  }

  function getLocalDateKey(ts = Date.now()) {
    const d = new Date(ts);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatShortDate(ts) {
    return new Date(ts).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric'
    });
  }

  // -------------------- Audio, Haptics & Wake Lock --------------------
  function playChime(kind) {
    if (!state.prefs.sound) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const now = audioCtx.currentTime;
      const notes =
        kind === 'complete'
          ? [523.25, 659.25, 783.99]
          : kind === 'switch'
          ? [440, 587.33]
          : [587.33];

      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.11);
        gain.gain.setValueAtTime(0.001, now + idx * 0.11);
        gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.11 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.28);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.11);
        osc.stop(now + idx * 0.11 + 0.3);
      });
    } catch (_) {}
  }

  function triggerHaptic(pattern = 35) {
    if (!state.prefs.vibrate) return;
    if (navigator.vibrate) {
      try {
        navigator.vibrate(pattern);
      } catch (_) {}
    }
  }

  async function requestWakeLock() {
    if ('wakeLock' in navigator && !wakeLockSentinel) {
      try {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        wakeLockSentinel.addEventListener('release', () => {
          wakeLockSentinel = null;
        });
      } catch (_) {}
    }
  }

  function releaseWakeLock() {
    if (wakeLockSentinel) {
      wakeLockSentinel.release().catch(() => {});
      wakeLockSentinel = null;
    }
  }

  function showToast(msg) {
    const el = document.getElementById('app-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-visible');
    clearTimeout(showToast._tid);
    showToast._tid = setTimeout(() => {
      el.classList.remove('is-visible');
    }, 2800);
  }

  // -------------------- Theme & Preferences --------------------
  function applyPreferences() {
    const isDark = state.prefs.theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    const metaTheme = document.getElementById('meta-theme-color');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#121B18' : '#1F4D3D');
    }
    const themeSvg = document.getElementById('theme-icon-svg');
    if (themeSvg) {
      themeSvg.innerHTML = isDark
        ? '<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>'
        : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
    }

    const soundChk = document.getElementById('pref-sound');
    const vibChk = document.getElementById('pref-vibrate');
    if (soundChk) soundChk.checked = !!state.prefs.sound;
    if (vibChk) vibChk.checked = !!state.prefs.vibrate;
  }

  // -------------------- Navigation --------------------
  function switchTab(targetName) {
    const valid = ['exercises', 'assess', 'progress', 'settings'];
    const tab = valid.includes(targetName) ? targetName : 'exercises';

    document.querySelectorAll('.view-panel').forEach((panel) => {
      panel.classList.toggle('is-active', panel.id === `view-${tab}`);
    });
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.target === tab);
    });

    if (tab === 'assess') renderAssessmentsView();
    if (tab === 'progress') renderProgressView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // -------------------- Compute Metrics & Scores --------------------
  function computeStreak() {
    const activeDays = new Set();
    state.exerciseLogs.forEach((l) => activeDays.add(l.dateKey));
    state.testLogs.forEach((l) => activeDays.add(l.dateKey));
    if (activeDays.size === 0) return 0;

    let streak = 0;
    const cursor = new Date();
    const todayKey = getLocalDateKey(cursor.getTime());
    if (!activeDays.has(todayKey)) {
      cursor.setDate(cursor.getDate() - 1);
      if (!activeDays.has(getLocalDateKey(cursor.getTime()))) return 0;
    }

    while (activeDays.has(getLocalDateKey(cursor.getTime()))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  function getLatestTestsByTestId() {
    const map = {};
    state.testLogs.forEach((log) => {
      if (!map[log.testId] || log.timestamp > map[log.testId].timestamp) {
        map[log.testId] = log;
      }
    });
    return map;
  }

  function getBaselineTestsByTestId() {
    const map = {};
    state.testLogs.forEach((log) => {
      if (!map[log.testId] || log.timestamp < map[log.testId].timestamp) {
        map[log.testId] = log;
      }
    });
    return map;
  }

  function computeOverallMobilityScore() {
    const latest = getLatestTestsByTestId();
    const entries = Object.values(latest);
    if (entries.length === 0) return null;

    const levelPoints = { 1: 36, 2: 62, 3: 84, 4: 100 };
    const total = entries.reduce((acc, item) => acc + (levelPoints[item.level] || 60), 0);
    return Math.round(total / entries.length);
  }

  function evaluateTestBenchmark(test, numericVal) {
    for (const b of test.benchmarks) {
      if (b.check(numericVal)) return b;
    }
    return test.benchmarks[0];
  }

  function updateHeroMetrics() {
    const streak = computeStreak();
    const sevenDaysAgo = Date.now() - 7 * 86400000;
    const weekSecs = state.exerciseLogs
      .filter((l) => l.timestamp >= sevenDaysAgo)
      .reduce((acc, l) => acc + (Number(l.durationSec) || 0), 0);
    const weekMins = Math.round(weekSecs / 60);
    const score = computeOverallMobilityScore();

    document.getElementById('hero-metric-streak').textContent = `${streak}d`;
    document.getElementById('hero-metric-week-mins').textContent = `${weekMins}m`;
    document.getElementById('hero-metric-score').textContent = score !== null ? `${score}` : '--';
  }

  // -------------------- Render Guided Flows & Exercises --------------------
  function renderFlows() {
    const container = document.getElementById('flows-container');
    if (!container) return;

    container.innerHTML = DATA.flows
      .map(
        (flow) => `
      <article class="flow-card">
        <div>
          <div class="flow-meta">
            <span>${escapeHtml(flow.tag)}</span>
            <span class="flow-duration">${escapeHtml(flow.durationLabel)}</span>
          </div>
          <h3 class="flow-name">${escapeHtml(flow.name)}</h3>
          <p class="flow-desc">${escapeHtml(flow.description)}</p>
        </div>
        <button type="button" class="flow-start-btn" id="btn-start-${flow.id}" data-flow-id="${flow.id}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>
          Start Guided Flow
        </button>
      </article>
    `
      )
      .join('');

    container.querySelectorAll('.flow-start-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const flow = DATA.flows.find((f) => f.id === btn.dataset.flowId);
        if (!flow) return;
        const queue = flow.exerciseIds
          .map((id) => DATA.exercises.find((e) => e.id === id))
          .filter(Boolean);
        if (queue.length) openGuidedPlayer(queue, flow.name);
      });
    });
  }

  function renderCategoryPills() {
    const bar = document.getElementById('category-pills-bar');
    if (!bar) return;

    bar.innerHTML = DATA.regions
      .map((reg) => {
        const count =
          reg.id === 'all'
            ? DATA.exercises.length
            : DATA.exercises.filter((e) => e.region === reg.id).length;
        const isActive = activeRegionFilter === reg.id;
        return `
        <button type="button" role="tab" aria-selected="${isActive}"
          id="pill-region-${reg.id}"
          class="cat-pill ${isActive ? 'is-active' : ''}"
          data-region="${reg.id}">
          <span>${escapeHtml(reg.shortLabel)}</span>
          <span class="cat-count">${count}</span>
        </button>
      `;
      })
      .join('');

    bar.querySelectorAll('.cat-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        setRegionFilter(btn.dataset.region);
      });
    });

    // Sync SVG Body Map hotspots
    document.querySelectorAll('.joint-hotspot').forEach((g) => {
      g.classList.toggle('is-selected', g.dataset.region === activeRegionFilter);
    });
    const resetBtn = document.getElementById('btn-reset-body-filter');
    if (resetBtn) {
      resetBtn.style.display = activeRegionFilter === 'all' ? 'none' : 'inline-flex';
    }
  }

  function setRegionFilter(regionId) {
    activeRegionFilter = regionId;
    renderCategoryPills();
    renderExerciseCards();
  }

  function renderExerciseCards() {
    const grid = document.getElementById('exercise-cards-grid');
    if (!grid) return;

    const todayKey = getLocalDateKey();
    const doneTodayIds = new Set(
      state.exerciseLogs.filter((l) => l.dateKey === todayKey).map((l) => l.exerciseId)
    );

    const q = searchQuery.trim().toLowerCase();
    const filtered = DATA.exercises.filter((ex) => {
      const regionMatch = activeRegionFilter === 'all' || ex.region === activeRegionFilter;
      if (!regionMatch) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.regionLabel.toLowerCase().includes(q) ||
        ex.why48.toLowerCase().includes(q) ||
        ex.steps.some((s) => s.toLowerCase().includes(q))
      );
    });

    const countLabel = document.getElementById('showing-count-label');
    if (countLabel) {
      countLabel.textContent = `${filtered.length} ${filtered.length === 1 ? 'drill' : 'drills'}`;
    }

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="panel-card" style="grid-column: 1 / -1; text-align:center;">
          <p style="margin:0 0 10px; font-weight:600;">No exercises matched your filter.</p>
          <button type="button" class="btn-secondary" id="btn-clear-filters">Reset Filters</button>
        </div>
      `;
      const clearBtn = document.getElementById('btn-clear-filters');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          searchQuery = '';
          const inp = document.getElementById('exercise-search-input');
          if (inp) inp.value = '';
          setRegionFilter('all');
        });
      }
      return;
    }

    grid.innerHTML = filtered
      .map((ex) => {
        const iconSvg = DATA.regionIcons[ex.region] || '';
        const isDoneToday = doneTodayIds.has(ex.id);
        return `
        <article class="exercise-card" id="card-${ex.id}">
          <div>
            <div class="ex-top">
              <div class="ex-visual">${iconSvg}</div>
              <div style="flex:1;">
                <div class="ex-badge-row">
                  <span class="region-tag">${escapeHtml(ex.regionLabel)}</span>
                  <span class="prescription-tag">${escapeHtml(ex.prescriptionText)}</span>
                  ${isDoneToday ? '<span class="done-today-tag">✓ Done Today</span>' : ''}
                </div>
                <h3 class="ex-title">${escapeHtml(ex.name)}</h3>
              </div>
            </div>

            <p class="ex-why" style="margin-top:10px;">
              <strong>Why at 48+:</strong> ${escapeHtml(ex.why48)}
            </p>

            <button type="button" class="ex-details-toggle" data-toggle-steps="${ex.id}" aria-expanded="false">
              <span>Form cues &amp; chair/wall option</span>
              <span aria-hidden="true">▾</span>
            </button>

            <div class="ex-instructions" id="steps-${ex.id}">
              <ol class="ex-steps">
                ${ex.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
              </ol>
              <p class="ex-mod-note"><strong>Easier / Supported Option:</strong> ${escapeHtml(ex.modification)}</p>
              <p class="ex-mod-note"><strong>Safety Cue:</strong> ${escapeHtml(ex.safetyCue)}</p>
            </div>
          </div>

          <div class="ex-actions">
            <button type="button" class="btn-primary" id="btn-guide-${ex.id}" data-guide-id="${ex.id}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
              </svg>
              Guided Timer
            </button>
            <button type="button" class="btn-secondary" id="btn-log-${ex.id}" data-log-id="${ex.id}">
              + Log Set
            </button>
          </div>
        </article>
      `;
      })
      .join('');

    grid.querySelectorAll('[data-toggle-steps]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const box = document.getElementById(`steps-${btn.dataset.toggleSteps}`);
        if (!box) return;
        const open = box.classList.toggle('is-open');
        btn.setAttribute('aria-expanded', String(open));
      });
    });

    grid.querySelectorAll('[data-guide-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ex = DATA.exercises.find((e) => e.id === btn.dataset.guideId);
        if (ex) openGuidedPlayer([ex], null);
      });
    });

    grid.querySelectorAll('[data-log-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ex = DATA.exercises.find((e) => e.id === btn.dataset.logId);
        if (ex) openQuickLogModal(ex);
      });
    });
  }

  // -------------------- Guided Timer & Rep Player --------------------
  function openGuidedPlayer(exerciseQueue, flowName) {
    stopPlayerInterval();
    player.isOpen = true;
    player.flowName = flowName;
    player.queue = exerciseQueue;
    player.queueIndex = 0;

    loadPlayerQueueStep(0);
    document.getElementById('modal-player').classList.add('is-open');
  }

  function loadPlayerQueueStep(idx) {
    stopPlayerInterval();
    const ex = player.queue[idx];
    player.queueIndex = idx;
    player.exercise = ex;
    player.sidePhase = ex.unilateral ? 'left' : 'both';
    player.totalSecondsTarget = ex.holdSeconds || 30;
    player.remainingSeconds = player.totalSecondsTarget;
    player.elapsedActiveSeconds = 0;
    player.repsDone = ex.reps || 10;
    player.setsTarget = ex.sets || 2;
    player.currentSet = 1;
    player.feel = 3;
    player.isRunning = false;

    const badge = document.getElementById('player-step-badge');
    if (player.flowName && player.queue.length > 1) {
      badge.textContent = `${player.flowName} · Move ${idx + 1} of ${player.queue.length}`;
    } else {
      badge.textContent = `${ex.regionLabel} · Guided Practice`;
    }

    document.getElementById('player-title').textContent = ex.name;
    document.getElementById('player-cue-text').textContent = ex.steps[0] || '';
    document.getElementById('player-rep-count').textContent = String(player.repsDone);

    const nextFlowBtn = document.getElementById('btn-player-next-flow');
    if (player.queue.length > 1 && idx < player.queue.length - 1) {
      nextFlowBtn.style.display = 'inline-flex';
      document.getElementById('btn-player-save').textContent = 'Log & Next Move →';
    } else {
      nextFlowBtn.style.display = 'none';
      document.getElementById('btn-player-save').textContent = 'Log & Complete';
    }

    syncFeelButtons('player-feel-selector', 3);
    updatePlayerUI();
  }

  function updatePlayerUI() {
    const ex = player.exercise;
    if (!ex) return;

    const pill = document.getElementById('player-side-pill');
    if (player.sidePhase === 'left') {
      pill.textContent = `Left Side · Hold / Move`;
    } else if (player.sidePhase === 'switch') {
      pill.textContent = `Switch Sides · Get Ready`;
    } else if (player.sidePhase === 'right') {
      pill.textContent = `Right Side · Hold / Move`;
    } else {
      pill.textContent = `Smooth Controlled Range · ${ex.prescriptionText}`;
    }

    const mins = Math.floor(player.remainingSeconds / 60);
    const secs = player.remainingSeconds % 60;
    document.getElementById('player-timer-digits').textContent =
      `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    const circumference = 578;
    const progressRatio =
      player.totalSecondsTarget > 0
        ? Math.max(0, Math.min(1, 1 - player.remainingSeconds / player.totalSecondsTarget))
        : 0;
    const ring = document.getElementById('player-ring-circle');
    ring.style.strokeDashoffset = String(circumference * (1 - progressRatio));

    const toggleBtn = document.getElementById('btn-player-toggle');
    const statusLbl = document.getElementById('player-timer-status');
    if (player.isRunning) {
      toggleBtn.textContent = 'Pause Timer';
      statusLbl.textContent =
        player.sidePhase === 'switch' ? 'Switching to Right Side...' : 'Breathe slowly & steady';
    } else {
      toggleBtn.textContent =
        player.remainingSeconds === 0 ? 'Restart Timer' : 'Start Timer';
      statusLbl.textContent =
        player.remainingSeconds === 0 ? 'Interval complete!' : 'Screen stays awake while running';
    }
  }

  function togglePlayerTimer() {
    if (player.isRunning) {
      stopPlayerInterval();
      updatePlayerUI();
      return;
    }

    if (player.remainingSeconds <= 0) {
      player.sidePhase = player.exercise.unilateral ? 'left' : 'both';
      player.totalSecondsTarget = player.exercise.holdSeconds || 30;
      player.remainingSeconds = player.totalSecondsTarget;
    }

    player.isRunning = true;
    requestWakeLock();
    playChime('tick');
    updatePlayerUI();

    player.intervalId = setInterval(() => {
      if (player.remainingSeconds > 0) {
        player.remainingSeconds -= 1;
        if (player.sidePhase !== 'switch') {
          player.elapsedActiveSeconds += 1;
        }
        updatePlayerUI();
      }

      if (player.remainingSeconds <= 0) {
        if (player.sidePhase === 'left') {
          // Transition automatically to 4-second side switch buffer
          playChime('switch');
          triggerHaptic([60, 50, 60]);
          player.sidePhase = 'switch';
          player.totalSecondsTarget = 4;
          player.remainingSeconds = 4;
          updatePlayerUI();
        } else if (player.sidePhase === 'switch') {
          playChime('tick');
          player.sidePhase = 'right';
          player.totalSecondsTarget = player.exercise.holdSeconds || 30;
          player.remainingSeconds = player.totalSecondsTarget;
          updatePlayerUI();
        } else {
          // Interval done!
          stopPlayerInterval();
          playChime('complete');
          triggerHaptic([80, 60, 120]);
          updatePlayerUI();
        }
      }
    }, 1000);
  }

  function stopPlayerInterval() {
    if (player.intervalId) {
      clearInterval(player.intervalId);
      player.intervalId = null;
    }
    player.isRunning = false;
    releaseWakeLock();
  }

  function closeGuidedPlayer() {
    stopPlayerInterval();
    player.isOpen = false;
    document.getElementById('modal-player').classList.remove('is-open');
  }

  function saveCurrentPlayerExercise() {
    const ex = player.exercise;
    if (!ex) return;

    const fallbackSec = ex.unilateral ? (ex.holdSeconds || 30) * 2 : ex.holdSeconds || 30;
    const durationSec =
      player.elapsedActiveSeconds >= 5 ? player.elapsedActiveSeconds : fallbackSec;

    recordExerciseSession({
      exercise: ex,
      sets: 1,
      reps: player.repsDone,
      durationSec,
      feel: player.feel,
      note: player.flowName ? `Part of ${player.flowName}` : ''
    });

    if (player.queue.length > 1 && player.queueIndex < player.queue.length - 1) {
      loadPlayerQueueStep(player.queueIndex + 1);
      showToast(`Logged ${ex.name} — next drill loaded`);
    } else {
      closeGuidedPlayer();
      showToast(
        player.flowName
          ? `Completed ${player.flowName}!`
          : `Logged ${ex.name} to Progress`
      );
    }
  }

  // -------------------- Quick Log Modal --------------------
  function openQuickLogModal(ex) {
    quickLogExercise = ex;
    quickLogFeel = 3;
    document.getElementById('quicklog-title').textContent = ex.name;
    document.getElementById('ql-sets').value = ex.sets || 2;
    document.getElementById('ql-reps').value = ex.reps || 10;
    const defaultTotalSec =
      (ex.sets || 2) * (ex.holdSeconds || 30) * (ex.unilateral ? 2 : 1);
    document.getElementById('ql-seconds').value = defaultTotalSec;
    document.getElementById('ql-note').value = '';
    syncFeelButtons('ql-feel-selector', 3);
    document.getElementById('modal-quicklog').classList.add('is-open');
  }

  function recordExerciseSession({ exercise, sets, reps, durationSec, feel, note }) {
    const now = Date.now();
    state.exerciseLogs.unshift({
      id: `ex_${now}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: now,
      dateKey: getLocalDateKey(now),
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      region: exercise.region,
      regionLabel: exercise.regionLabel,
      sets: Number(sets) || 1,
      reps: Number(reps) || 0,
      totalReps: (Number(sets) || 1) * (Number(reps) || 0),
      durationSec: Number(durationSec) || 30,
      feel: Number(feel) || 3,
      note: (note || '').trim()
    });
    saveState();
    updateHeroMetrics();
    renderExerciseCards();
  }

  function syncFeelButtons(containerId, selectedVal) {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    wrap.querySelectorAll('.feel-btn').forEach((b) => {
      b.classList.toggle('is-selected', Number(b.dataset.feel) === Number(selectedVal));
    });
  }

  // -------------------- Mobility Level Assessments --------------------
  function renderAssessmentsView() {
    const latestMap = getLatestTestsByTestId();
    const baselineMap = getBaselineTestsByTestId();
    const score = computeOverallMobilityScore();

    // Update top gauge
    const scoreNumEl = document.getElementById('overall-score-number');
    const scoreArcEl = document.getElementById('overall-score-arc');
    const badgeEl = document.getElementById('overall-tier-badge');
    const adviceEl = document.getElementById('overall-score-advice');

    const circumference = 282.7;
    if (score === null) {
      scoreNumEl.textContent = '--';
      scoreArcEl.style.strokeDashoffset = String(circumference);
      badgeEl.textContent = '0 of 6 Checks Logged';
    } else {
      scoreNumEl.textContent = String(score);
      scoreArcEl.style.strokeDashoffset = String(circumference * (1 - score / 100));
      const testedCount = Object.keys(latestMap).length;
      const tierText =
        score >= 85
          ? 'Optimal 48+ Longevity'
          : score >= 70
          ? 'Healthy 48+ Functional'
          : score >= 50
          ? 'Developing Mobility'
          : 'Priority Stiffness Focus';
      badgeEl.textContent = `${tierText} (${testedCount}/6 tested)`;

      // Identify lowest-level tested body region for tailored recommendation
      const sorted = Object.values(latestMap).sort((a, b) => a.level - b.level);
      const weakest = sorted[0];
      if (weakest && weakest.level <= 2) {
        adviceEl.textContent = `Your biggest mobility opportunity right now is ${weakest.testName} (${weakest.levelLabel}). Consistency with 2–3 drills there 4×/week typically lifts 1 full level within 3–4 weeks.`;
      } else {
        adviceEl.textContent = `Strong baseline across tested joints! Re-test every 2–3 weeks under similar warm-up conditions to measure your range-of-motion gains.`;
      }
    }

    const grid = document.getElementById('mobility-tests-grid');
    grid.innerHTML = DATA.tests
      .map((test) => {
        const latest = latestMap[test.id];
        const baseline = baselineMap[test.id];
        let pillClass = 'level-untested';
        let pillText = 'Not Tested Yet';
        let deltaHtml = '';

        if (latest) {
          pillClass = `level-${latest.level}`;
          const valDisplay =
            test.unit === 'tier'
              ? `Tier ${latest.rawValue}`
              : `${latest.rawValue}${test.unit === '°' ? '°' : ' ' + test.unit}`;
          pillText = `Lvl ${latest.level} · ${latest.levelLabel} (${valDisplay})`;

          if (baseline && baseline.id !== latest.id) {
            const diff = Number((latest.rawValue - baseline.rawValue).toFixed(1));
            if (diff !== 0) {
              const sign = diff > 0 ? '+' : '';
              deltaHtml = `<span class="done-today-tag" style="margin-left:6px;">${sign}${diff} ${test.unit === 'tier' ? 'lvl' : test.unit} vs first</span>`;
            }
          }
        }

        const benchHtml = test.benchmarks
          .map(
            (b) => `
          <div class="bench-cell ${latest && latest.level === b.level ? 'is-current' : ''}">
            <span class="bench-lvl">Lvl ${b.level}</span>
            <span>${escapeHtml(b.rangeText)}</span>
          </div>
        `
          )
          .join('');

        return `
        <article class="test-card" id="test-card-${test.id}">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:8px;">
              <span class="region-tag">${escapeHtml(test.regionLabel)}</span>
              <div>
                <span class="level-pill ${pillClass}">${escapeHtml(pillText)}</span>
                ${deltaHtml}
              </div>
            </div>
            <h3 class="ex-title">${escapeHtml(test.name)}</h3>
            <p class="ex-why" style="margin-bottom:10px;">${escapeHtml(test.shortGoal)}</p>
            <div class="test-benchmark-table" aria-label="48+ Mobility Level Benchmarks">
              ${benchHtml}
            </div>
          </div>

          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn-primary" id="btn-run-${test.id}" data-test-id="${test.id}">
              ${latest ? 'Re-Test Mobility Level' : 'Take 1-Min Test'}
            </button>
            <button type="button" class="btn-secondary" data-jump-region="${test.region}">
              Drills →
            </button>
          </div>
        </article>
      `;
      })
      .join('');

    grid.querySelectorAll('[data-test-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const test = DATA.tests.find((t) => t.id === btn.dataset.testId);
        if (test) openTestRunnerModal(test);
      });
    });

    grid.querySelectorAll('[data-jump-region]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setRegionFilter(btn.dataset.jumpRegion);
        switchTab('exercises');
      });
    });
  }

  function openTestRunnerModal(test) {
    clearTestRunnerTimer();
    activeTest = test;
    const latest = getLatestTestsByTestId()[test.id];
    activeTestValue = latest ? latest.rawValue : test.defaultVal;

    document.getElementById('test-modal-region').textContent = `${test.regionLabel} Check`;
    document.getElementById('test-modal-title').textContent = test.name;
    document.getElementById('test-modal-steps').innerHTML = test.protocol
      .map((p) => `<li>${escapeHtml(p)}</li>`)
      .join('');

    renderTestInteractiveWidget(test);
    document.getElementById('modal-test-runner').classList.add('is-open');
  }

  function renderTestInteractiveWidget(test) {
    const box = document.getElementById('test-interactive-widget');

    if (test.inputType === 'tier') {
      box.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:16px;" id="tier-choices-list">
          ${test.tierOptions
            .map(
              (opt) => `
            <button type="button" class="history-item" data-tier-val="${opt.value}"
              style="text-align:left; cursor:pointer; border-width:2px; border-color:${
                activeTestValue === opt.value ? 'var(--brand-primary)' : 'var(--border-hairline)'
              }; background:${
                activeTestValue === opt.value ? 'var(--bg-sage-soft)' : 'var(--bg-canvas)'
              };">
              <div>
                <div class="history-item-title">${escapeHtml(opt.title)}</div>
                <div style="font-size:0.8rem; color:var(--ink-secondary);">${escapeHtml(opt.desc)}</div>
              </div>
            </button>
          `
            )
            .join('')}
        </div>
      `;
      box.querySelectorAll('[data-tier-val]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeTestValue = Number(btn.dataset.tierVal);
          renderTestInteractiveWidget(test);
        });
      });
      return;
    }

    if (test.inputType === 'slider') {
      const bench = evaluateTestBenchmark(test, activeTestValue);
      const rad = ((activeTestValue - 90) * Math.PI) / 180;
      const x2 = (80 + 52 * Math.cos(rad)).toFixed(1);
      const y2 = (74 + 52 * Math.sin(rad)).toFixed(1);

      box.innerHTML = `
        <div class="live-test-box">
          <svg width="160" height="90" viewBox="0 0 160 90" style="margin:0 auto 6px; display:block;" aria-hidden="true">
            <line x1="80" y1="74" x2="80" y2="18" stroke="var(--border-strong)" stroke-width="2" stroke-dasharray="3 3"/>
            <line x1="80" y1="74" x2="${x2}" y2="${y2}" stroke="var(--accent-warm)" stroke-width="4" stroke-linecap="round"/>
            <circle cx="80" cy="74" r="6" fill="var(--brand-primary)"/>
          </svg>
          <div class="rep-big-num" id="slider-live-val">${activeTestValue}°</div>
          <span class="level-pill level-${bench.level}" id="slider-live-pill" style="margin:6px 0 10px;">
            Level ${bench.level} · ${bench.label}
          </span>
          <input type="range" id="test-angle-slider" min="${test.min}" max="${test.max}" step="${test.step}" value="${activeTestValue}"
            style="width:100%; accent-color:var(--brand-primary); height:32px;" aria-label="Rotation angle in degrees" />
        </div>
      `;
      document.getElementById('test-angle-slider').addEventListener('input', (e) => {
        activeTestValue = Number(e.target.value);
        renderTestInteractiveWidget(test);
      });
      return;
    }

    if (test.inputType === 'number') {
      const bench = evaluateTestBenchmark(test, activeTestValue);
      box.innerHTML = `
        <div class="live-test-box">
          <div class="rep-stepper-row" style="margin:4px 0 8px;">
            <button type="button" class="stepper-btn" id="test-num-minus" aria-label="Decrease value">−</button>
            <div class="rep-count-display">
              <input type="number" id="test-num-input" class="field-input" style="width:105px; text-align:center; font-size:1.35rem; font-weight:700;"
                min="${test.min}" max="${test.max}" step="${test.step}" value="${activeTestValue}" />
              <span class="rep-unit-lbl" style="display:block; margin-top:4px;">Distance (${test.unit})</span>
            </div>
            <button type="button" class="stepper-btn" id="test-num-plus" aria-label="Increase value">+</button>
          </div>
          <span class="level-pill level-${bench.level}">Level ${bench.level} · ${bench.label}</span>
        </div>
      `;
      document.getElementById('test-num-minus').addEventListener('click', () => {
        activeTestValue = Math.max(test.min, Number((activeTestValue - test.step).toFixed(1)));
        renderTestInteractiveWidget(test);
      });
      document.getElementById('test-num-plus').addEventListener('click', () => {
        activeTestValue = Math.min(test.max, Number((activeTestValue + test.step).toFixed(1)));
        renderTestInteractiveWidget(test);
      });
      document.getElementById('test-num-input').addEventListener('change', (e) => {
        activeTestValue = Math.max(test.min, Math.min(test.max, Number(e.target.value) || 0));
        renderTestInteractiveWidget(test);
      });
      return;
    }

    if (test.inputType === 'rep_timer') {
      let secsLeft = 30;
      let running = false;
      const bench = evaluateTestBenchmark(test, activeTestValue);

      box.innerHTML = `
        <div class="live-test-box">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span class="timer-digits" id="chair-timer-readout" style="font-size:1.9rem;">00:30</span>
            <button type="button" class="btn-secondary" id="btn-chair-timer-start" style="min-height:38px;">Start 30s Timer</button>
          </div>

          <button type="button" class="giant-tap-btn" id="btn-giant-rep-tap">
            TAP EACH STAND (+1) · Current: <span id="chair-rep-live">${activeTestValue}</span> reps
          </button>

          <div style="display:flex; align-items:center; justify-content:space-between; margin-top:12px;">
            <label for="chair-manual-reps" class="field-label">Or enter reps directly:</label>
            <input type="number" id="chair-manual-reps" class="field-input" style="width:90px; height:38px; text-align:center;"
              min="0" max="50" value="${activeTestValue}" />
          </div>
          <div style="margin-top:10px;">
            <span class="level-pill level-${bench.level}" id="chair-live-pill">Level ${bench.level} · ${bench.label}</span>
          </div>
        </div>
      `;

      const updateRepBadge = (val) => {
        activeTestValue = val;
        document.getElementById('chair-rep-live').textContent = String(val);
        document.getElementById('chair-manual-reps').value = String(val);
        const b = evaluateTestBenchmark(test, val);
        const pill = document.getElementById('chair-live-pill');
        pill.className = `level-pill level-${b.level}`;
        pill.textContent = `Level ${b.level} · ${b.label}`;
      };

      document.getElementById('btn-chair-timer-start').addEventListener('click', (e) => {
        const btn = e.currentTarget;
        if (running) {
          clearTestRunnerTimer();
          running = false;
          btn.textContent = 'Resume 30s';
          return;
        }
        if (secsLeft === 30 || secsLeft <= 0) {
          secsLeft = 30;
          updateRepBadge(0);
        }
        running = true;
        requestWakeLock();
        playChime('tick');
        btn.textContent = 'Pause';

        testTimerInterval = setInterval(() => {
          secsLeft -= 1;
          const el = document.getElementById('chair-timer-readout');
          if (el) el.textContent = `00:${String(Math.max(0, secsLeft)).padStart(2, '0')}`;
          if (secsLeft <= 0) {
            clearTestRunnerTimer();
            running = false;
            playChime('complete');
            triggerHaptic([90, 60, 120]);
            btn.textContent = 'Restart 30s';
          }
        }, 1000);
      });

      document.getElementById('btn-giant-rep-tap').addEventListener('click', () => {
        triggerHaptic(25);
        updateRepBadge(activeTestValue + 1);
      });

      document.getElementById('chair-manual-reps').addEventListener('input', (e) => {
        updateRepBadge(Math.max(0, Number(e.target.value) || 0));
      });
      return;
    }

    if (test.inputType === 'stopwatch') {
      let elapsedTenths = activeTestValue * 10;
      let running = false;
      const bench = evaluateTestBenchmark(test, activeTestValue);

      box.innerHTML = `
        <div class="live-test-box">
          <div class="timer-digits" id="sw-readout" style="font-size:2.3rem; margin-bottom:10px;">
            ${activeTestValue.toFixed(1)}s
          </div>
          <div style="display:flex; gap:8px; justify-content:center; margin-bottom:12px;">
            <button type="button" class="btn-primary btn-warm" id="btn-sw-toggle" style="max-width:170px;">Start Stopwatch</button>
            <button type="button" class="btn-secondary" id="btn-sw-zero">Zero</button>
          </div>
          <div style="display:flex; align-items:center; justify-content:space-between;">
            <label for="sw-manual-sec" class="field-label">Or enter seconds held:</label>
            <input type="number" id="sw-manual-sec" class="field-input" style="width:90px; height:38px; text-align:center;"
              min="1" max="120" value="${Math.round(activeTestValue)}" />
          </div>
          <div style="margin-top:10px;">
            <span class="level-pill level-${bench.level}" id="sw-live-pill">Level ${bench.level} · ${bench.label}</span>
          </div>
        </div>
      `;

      const syncStopwatchVal = (secs) => {
        activeTestValue = Math.round(secs);
        const b = evaluateTestBenchmark(test, activeTestValue);
        const pill = document.getElementById('sw-live-pill');
        pill.className = `level-pill level-${b.level}`;
        pill.textContent = `Level ${b.level} · ${b.label}`;
      };

      document.getElementById('btn-sw-toggle').addEventListener('click', (e) => {
        const btn = e.currentTarget;
        if (running) {
          clearTestRunnerTimer();
          running = false;
          playChime('complete');
          triggerHaptic(50);
          btn.textContent = 'Start Stopwatch';
          document.getElementById('sw-manual-sec').value = String(activeTestValue);
          return;
        }
        elapsedTenths = 0;
        running = true;
        requestWakeLock();
        playChime('tick');
        btn.textContent = 'Stop (Foot Touched)';

        testTimerInterval = setInterval(() => {
          elapsedTenths += 1;
          const secs = elapsedTenths / 10;
          const el = document.getElementById('sw-readout');
          if (el) el.textContent = `${secs.toFixed(1)}s`;
          syncStopwatchVal(secs);
        }, 100);
      });

      document.getElementById('btn-sw-zero').addEventListener('click', () => {
        clearTestRunnerTimer();
        running = false;
        elapsedTenths = 0;
        document.getElementById('sw-readout').textContent = '0.0s';
        document.getElementById('btn-sw-toggle').textContent = 'Start Stopwatch';
        document.getElementById('sw-manual-sec').value = '0';
        syncStopwatchVal(0);
      });

      document.getElementById('sw-manual-sec').addEventListener('input', (e) => {
        const v = Math.max(0, Number(e.target.value) || 0);
        document.getElementById('sw-readout').textContent = `${v.toFixed(1)}s`;
        syncStopwatchVal(v);
      });
    }
  }

  function clearTestRunnerTimer() {
    if (testTimerInterval) {
      clearInterval(testTimerInterval);
      testTimerInterval = null;
    }
    releaseWakeLock();
  }

  function saveActiveTestResult() {
    if (!activeTest) return;
    clearTestRunnerTimer();

    const val = Number(activeTestValue) || 0;
    const bench = evaluateTestBenchmark(activeTest, val);
    const now = Date.now();

    state.testLogs.unshift({
      id: `tst_${now}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: now,
      dateKey: getLocalDateKey(now),
      testId: activeTest.id,
      testName: activeTest.name,
      region: activeTest.region,
      regionLabel: activeTest.regionLabel,
      rawValue: val,
      unit: activeTest.unit,
      level: bench.level,
      levelLabel: bench.label
    });

    const newOverall = computeOverallMobilityScore();
    if (newOverall !== null) {
      state.scoreSnapshots.push({
        timestamp: now,
        dateKey: getLocalDateKey(now),
        score: newOverall
      });
    }

    saveState();
    updateHeroMetrics();
    document.getElementById('modal-test-runner').classList.remove('is-open');
    renderAssessmentsView();
    showToast(`Recorded Level ${bench.level} (${bench.label}) for ${activeTest.regionLabel}`);
  }

  // -------------------- Progress & SVG Charts View --------------------
  function renderProgressView() {
    const totalSessions = state.exerciseLogs.length;
    const totalReps = state.exerciseLogs.reduce((acc, l) => acc + (Number(l.totalReps) || 0), 0);
    const totalSecs = state.exerciseLogs.reduce((acc, l) => acc + (Number(l.durationSec) || 0), 0);

    document.getElementById('prog-total-sessions').textContent = String(totalSessions);
    document.getElementById('prog-total-reps').textContent = String(totalReps);
    document.getElementById('prog-total-minutes').textContent = `${Math.round(totalSecs / 60)}m`;

    render14DayHeatmap();
    renderScoreTrendChart();
    renderRegionBalanceBars();
    renderActivityHistoryList();
  }

  function render14DayHeatmap() {
    const wrap = document.getElementById('heatmap-14d');
    if (!wrap) return;

    const countsByDay = {};
    state.exerciseLogs.forEach((l) => {
      countsByDay[l.dateKey] = (countsByDay[l.dateKey] || 0) + 1;
    });
    state.testLogs.forEach((l) => {
      countsByDay[l.dateKey] = (countsByDay[l.dateKey] || 0) + 1;
    });

    const cells = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = getLocalDateKey(d.getTime());
      const cnt = countsByDay[key] || 0;
      const lvl = cnt === 0 ? '' : cnt === 1 ? 'lvl-1' : cnt <= 3 ? 'lvl-2' : 'lvl-3';
      const dayLbl = d.toLocaleDateString(undefined, { weekday: 'narrow' });
      cells.push(`
        <div class="heat-day" title="${key}: ${cnt} logged activities">
          <div class="heat-box ${lvl}"></div>
          <span class="heat-lbl">${escapeHtml(dayLbl)}</span>
        </div>
      `);
    }
    wrap.innerHTML = cells.join('');
  }

  function renderScoreTrendChart() {
    const wrap = document.getElementById('score-trend-svg-wrap');
    const cap = document.getElementById('score-trend-caption');
    if (!wrap) return;

    const pts = state.scoreSnapshots.slice(-10);
    if (pts.length === 0) {
      cap.textContent = 'Take your first 1-minute Mobility Test to plot your baseline score.';
      wrap.innerHTML = `
        <div style="height:100%; display:flex; align-items:center; justify-content:center; background:var(--bg-canvas); border-radius:var(--radius-md); border:1px dashed var(--border-strong); font-size:0.84rem; color:var(--ink-muted);">
          No mobility test snapshots yet
        </div>
      `;
      return;
    }

    const first = pts[0].score;
    const last = pts[pts.length - 1].score;
    const delta = last - first;
    cap.textContent =
      pts.length > 1
        ? `Latest Index: ${last}/100 (${delta >= 0 ? '+' : ''}${delta} pts since first snapshot)`
        : `Baseline Index recorded: ${last}/100 — re-test after 2 weeks of practice!`;

    const w = 420;
    const h = 125;
    const padX = 28;
    const padY = 18;
    const plotW = w - padX * 2;
    const plotH = h - padY * 2;

    const coords = pts.map((p, idx) => {
      const x = pts.length === 1 ? w / 2 : padX + (idx / (pts.length - 1)) * plotW;
      const y = padY + plotH - (Math.max(0, Math.min(100, p.score)) / 100) * plotH;
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), score: p.score };
    });

    const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');

    wrap.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" role="img" aria-label="Mobility score progression line chart">
        <line x1="${padX}" y1="${padY}" x2="${w - padX}" y2="${padY}" stroke="var(--border-hairline)" stroke-dasharray="3 3"/>
        <line x1="${padX}" y1="${padY + plotH / 2}" x2="${w - padX}" y2="${padY + plotH / 2}" stroke="var(--border-hairline)" stroke-dasharray="3 3"/>
        <line x1="${padX}" y1="${h - padY}" x2="${w - padX}" y2="${h - padY}" stroke="var(--border-strong)"/>
        ${
          coords.length > 1
            ? `<polyline fill="none" stroke="var(--brand-primary)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${polyline}" />`
            : ''
        }
        ${coords
          .map(
            (c) => `
          <circle cx="${c.x}" cy="${c.y}" r="5" fill="var(--accent-warm)" stroke="var(--bg-surface)" stroke-width="2" />
          <text x="${c.x}" y="${Math.max(12, c.y - 9)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--ink-primary)">${c.score}</text>
        `
          )
          .join('')}
      </svg>
    `;
  }

  function renderRegionBalanceBars() {
    const wrap = document.getElementById('region-balance-bars');
    if (!wrap) return;

    const regions = DATA.regions.filter((r) => r.id !== 'all');
    const counts = {};
    regions.forEach((r) => (counts[r.id] = 0));
    state.exerciseLogs.forEach((l) => {
      if (counts[l.region] !== undefined) counts[l.region] += 1;
    });

    const maxCnt = Math.max(1, ...Object.values(counts));
    const latestTests = getLatestTestsByTestId();

    wrap.innerHTML = regions
      .map((reg) => {
        const cnt = counts[reg.id];
        const pct = Math.round((cnt / maxCnt) * 100);
        const regTest = Object.values(latestTests).find((t) => t.region === reg.id);
        const lvlNote = regTest ? ` · Lvl ${regTest.level}` : '';
        return `
        <div class="region-bar-row">
          <div class="region-bar-head">
            <span>${escapeHtml(reg.shortLabel)}${escapeHtml(lvlNote)}</span>
            <span style="font-family:var(--font-mono); color:var(--ink-muted);">${cnt} ${cnt === 1 ? 'set' : 'sets'}</span>
          </div>
          <div class="region-bar-track">
            <div class="region-bar-fill" style="width:${cnt === 0 ? 3 : pct}%; opacity:${cnt === 0 ? 0.25 : 1};"></div>
          </div>
        </div>
      `;
      })
      .join('');
  }

  function renderActivityHistoryList() {
    const list = document.getElementById('activity-history-list');
    if (!list) return;

    const combined = [
      ...state.exerciseLogs.map((e) => ({ kind: 'exercise', ...e })),
      ...state.testLogs.map((t) => ({ kind: 'test', ...t }))
    ].sort((a, b) => b.timestamp - a.timestamp);

    if (combined.length === 0) {
      list.innerHTML = `
        <div style="text-align:center; padding:20px 12px; color:var(--ink-muted); font-size:0.88rem;">
          Your completed mobility exercises, repetitions, hold durations, and mobility test results will appear here.
        </div>
      `;
      return;
    }

    const feelLabels = { 1: 'Tight', 2: 'Stiff', 3: 'Good', 4: 'Open', 5: 'Fluid' };

    list.innerHTML = combined
      .slice(0, 40)
      .map((item) => {
        if (item.kind === 'test') {
          const valDisp =
            item.unit === 'tier' ? `Tier ${item.rawValue}` : `${item.rawValue} ${item.unit}`;
          return `
          <div class="history-item">
            <div>
              <div class="history-item-title">
                <span class="level-pill level-${item.level}" style="margin-right:6px;">Lvl ${item.level}</span>
                ${escapeHtml(item.testName)}
              </div>
              <div class="history-item-meta">
                ${escapeHtml(formatShortDate(item.timestamp))} · Score: ${escapeHtml(valDisp)} (${escapeHtml(item.levelLabel)})
              </div>
            </div>
            <button type="button" class="delete-log-btn" data-del-kind="test" data-del-id="${item.id}" aria-label="Delete test entry">✕</button>
          </div>
        `;
        }

        const noteTxt = item.note ? ` · "${item.note}"` : '';
        return `
        <div class="history-item">
          <div>
            <div class="history-item-title">${escapeHtml(item.exerciseName)}</div>
            <div class="history-item-meta">
              ${escapeHtml(formatShortDate(item.timestamp))} · ${item.sets}×${item.reps} reps · ${item.durationSec}s · Feel: ${feelLabels[item.feel] || 'Good'}${escapeHtml(noteTxt)}
            </div>
          </div>
          <button type="button" class="delete-log-btn" data-del-kind="exercise" data-del-id="${item.id}" aria-label="Delete exercise log">✕</button>
        </div>
      `;
      })
      .join('');

    list.querySelectorAll('[data-del-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.delId;
        if (btn.dataset.delKind === 'test') {
          state.testLogs = state.testLogs.filter((t) => t.id !== id);
        } else {
          state.exerciseLogs = state.exerciseLogs.filter((e) => e.id !== id);
        }
        saveState();
        updateHeroMetrics();
        renderProgressView();
        renderExerciseCards();
      });
    });
  }

  // -------------------- Export / Import Backup --------------------
  function exportBackupJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `movewell-48-backup-${getLocalDateKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Progress backup downloaded');
  }

  function importBackupJson(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed.exerciseLogs) && !Array.isArray(parsed.testLogs)) {
          throw new Error('Invalid format');
        }
        state = {
          exerciseLogs: Array.isArray(parsed.exerciseLogs) ? parsed.exerciseLogs : [],
          testLogs: Array.isArray(parsed.testLogs) ? parsed.testLogs : [],
          scoreSnapshots: Array.isArray(parsed.scoreSnapshots) ? parsed.scoreSnapshots : [],
          prefs: Object.assign({}, defaultState.prefs, parsed.prefs || {})
        };
        saveState();
        applyPreferences();
        updateHeroMetrics();
        renderExerciseCards();
        renderProgressView();
        showToast('Backup restored successfully');
      } catch (_) {
        showToast('Could not read backup file');
      }
    };
    reader.readAsText(file);
  }

  // -------------------- Android PWA Install Handling --------------------
  function setupPwaInstall() {
    const topBtn = document.getElementById('btn-install-app');
    const topLabel = document.getElementById('install-btn-label');
    const settingsBtn = document.getElementById('btn-settings-install');
    const settingsLabel = document.getElementById('settings-install-label');

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;

    if (isStandalone) {
      topBtn.classList.add('is-installed');
      topLabel.textContent = 'Installed';
      settingsLabel.textContent = 'App Installed on Device ✓';
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      topLabel.textContent = 'Install App';
      settingsLabel.textContent = 'Install MoveWell 48+ Now';
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      topBtn.classList.add('is-installed');
      topLabel.textContent = 'Installed';
      settingsLabel.textContent = 'App Installed on Device ✓';
      showToast('MoveWell 48+ added to your Home Screen!');
    });

    const handleInstallClick = async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice.catch(() => {});
        deferredInstallPrompt = null;
      } else {
        switchTab('settings');
        showToast('Use Chrome ⋮ menu → "Add to Home screen" on Android');
      }
    };

    topBtn.addEventListener('click', handleInstallClick);
    settingsBtn.addEventListener('click', handleInstallClick);

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
      });
    }
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // -------------------- Wire Event Listeners & Boot --------------------
  function init() {
    applyPreferences();
    updateHeroMetrics();
    renderFlows();
    renderCategoryPills();
    renderExerciseCards();
    setupPwaInstall();

    // Bottom Navigation Tabs
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.target));
    });

    // Hash shortcut support (#assess, #progress, #exercises)
    const hashTab = window.location.hash.replace('#', '');
    if (['exercises', 'assess', 'progress', 'settings'].includes(hashTab)) {
      switchTab(hashTab);
    }

    // Theme & Prefs toggles
    document.getElementById('btn-toggle-theme').addEventListener('click', () => {
      state.prefs.theme = state.prefs.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applyPreferences();
    });

    document.getElementById('pref-sound').addEventListener('change', (e) => {
      state.prefs.sound = e.target.checked;
      saveState();
      if (state.prefs.sound) playChime('tick');
    });

    document.getElementById('pref-vibrate').addEventListener('change', (e) => {
      state.prefs.vibrate = e.target.checked;
      saveState();
      if (state.prefs.vibrate) triggerHaptic(40);
    });

    // Interactive Body Map Hotspots
    document.querySelectorAll('.joint-hotspot').forEach((hotspot) => {
      const toggle = () => {
        const reg = hotspot.dataset.region;
        setRegionFilter(activeRegionFilter === reg ? 'all' : reg);
      };
      hotspot.addEventListener('click', toggle);
      hotspot.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggle();
        }
      });
    });

    document.getElementById('btn-reset-body-filter').addEventListener('click', () => {
      setRegionFilter('all');
    });

    // Search Input
    document.getElementById('exercise-search-input').addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderExerciseCards();
    });

    // Guided Player Controls
    document.getElementById('btn-close-player').addEventListener('click', closeGuidedPlayer);
    document.getElementById('btn-player-toggle').addEventListener('click', togglePlayerTimer);
    document.getElementById('btn-player-reset').addEventListener('click', () => {
      stopPlayerInterval();
      if (player.exercise) {
        player.sidePhase = player.exercise.unilateral ? 'left' : 'both';
        player.totalSecondsTarget = player.exercise.holdSeconds || 30;
        player.remainingSeconds = player.totalSecondsTarget;
        updatePlayerUI();
      }
    });
    document.getElementById('btn-rep-minus').addEventListener('click', () => {
      player.repsDone = Math.max(0, player.repsDone - 1);
      document.getElementById('player-rep-count').textContent = String(player.repsDone);
      triggerHaptic(20);
    });
    document.getElementById('btn-rep-plus').addEventListener('click', () => {
      player.repsDone += 1;
      document.getElementById('player-rep-count').textContent = String(player.repsDone);
      triggerHaptic(20);
    });
    document.querySelectorAll('#player-feel-selector .feel-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        player.feel = Number(btn.dataset.feel);
        syncFeelButtons('player-feel-selector', player.feel);
      });
    });
    document.getElementById('btn-player-save').addEventListener('click', saveCurrentPlayerExercise);
    document.getElementById('btn-player-next-flow').addEventListener('click', () => {
      if (player.queueIndex < player.queue.length - 1) {
        loadPlayerQueueStep(player.queueIndex + 1);
      }
    });

    // Quick Log Controls
    document.getElementById('btn-close-quicklog').addEventListener('click', () => {
      document.getElementById('modal-quicklog').classList.remove('is-open');
    });
    document.querySelectorAll('#ql-feel-selector .feel-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        quickLogFeel = Number(btn.dataset.feel);
        syncFeelButtons('ql-feel-selector', quickLogFeel);
      });
    });
    document.getElementById('form-quicklog').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!quickLogExercise) return;
      recordExerciseSession({
        exercise: quickLogExercise,
        sets: Number(document.getElementById('ql-sets').value) || 1,
        reps: Number(document.getElementById('ql-reps').value) || 0,
        durationSec: Number(document.getElementById('ql-seconds').value) || 30,
        feel: quickLogFeel,
        note: document.getElementById('ql-note').value
      });
      document.getElementById('modal-quicklog').classList.remove('is-open');
      showToast(`Logged ${quickLogExercise.name}`);
    });

    // Assessment Runner Modal Controls
    document.getElementById('btn-close-test-modal').addEventListener('click', () => {
      clearTestRunnerTimer();
      document.getElementById('modal-test-runner').classList.remove('is-open');
    });
    document.getElementById('btn-save-test-result').addEventListener('click', saveActiveTestResult);

    // Close modals when clicking backdrop outside sheet
    ['modal-player', 'modal-quicklog', 'modal-test-runner'].forEach((id) => {
      const backdrop = document.getElementById(id);
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          if (id === 'modal-player') closeGuidedPlayer();
          else if (id === 'modal-test-runner') {
            clearTestRunnerTimer();
            backdrop.classList.remove('is-open');
          } else {
            backdrop.classList.remove('is-open');
          }
        }
      });
    });

    // Export / Import
    document.getElementById('btn-export-data').addEventListener('click', exportBackupJson);
    document.getElementById('input-import-data').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) importBackupJson(file);
      e.target.value = '';
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
