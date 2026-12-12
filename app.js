/* ==========================================================================
   MoveWell 48+ — Hands-Free Session Builder, Automated Player & Visual Scale
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'movewell_48_state_v2';
  const LEGACY_KEY = 'movewell_48_state_v1';
  const DATA = window.MOVEWELL_DATA;
  const MEDIA = window.MOVEWELL_MEDIA;

  const ALL_BODY_IDS = ['neck', 'shoulders', 'spine', 'hips', 'knees', 'ankles'];

  const defaultState = {
    exerciseLogs: [],
    testLogs: [],
    scoreSnapshots: [],
    prefs: {
      theme: 'light',
      sound: true,
      vibrate: true,
      voiceProfile: 'calm',
      musicStyle: 'motivating',
      musicVol: 0.35,
      builderMins: 10,
      builderRegions: [...ALL_BODY_IDS],
      includeWarmup: true,
      includeTeardown: true,
      restSeconds: 12
    }
  };

  let state = loadState();
  let activeRegionFilter = 'all';
  let searchQuery = '';
  let planShuffleSeed = 1;
  let currentGeneratedPlan = [];
  let isPreviewingMusic = false;
  let musicPreviewTimeout = null;

  // Hands-Free Automated Session Player state
  // stages: 'prep' | 'work_left' | 'switch_side' | 'work_right' | 'work_both' | 'complete'
  let player = {
    isOpen: false,
    sessionTitle: 'Mobility Session',
    queue: [],
    queueIndex: 0,
    restSec: 12,
    stage: 'prep',
    stageTotalSec: 10,
    remainingSec: 10,
    halfwaySpoken: false,
    isRunning: false,
    intervalId: null,
    loggedIdsThisSession: [],
    totalCompletedMoves: 0,
    totalActiveSecLogged: 0
  };

  // Quick-log & Scale Test Wizard state
  let quickLogExercise = null;
  let quickLogFeel = 3;

  let wizard = {
    mode: 'full', // 'full' | 'single'
    tests: [],
    stepIndex: 0,
    picks: {}, // testId -> scale (1..5)
    helperTimerId: null,
    helperSecs: 0
  };

  let wakeLockSentinel = null;
  let deferredInstallPrompt = null;
  let chimeCtx = null;

  // -------------------- State Persistence & Migration --------------------
  function loadState() {
    try {
      let raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) raw = localStorage.getItem(LEGACY_KEY);
      if (!raw) return cloneObj(defaultState);
      const parsed = JSON.parse(raw);
      const mergedPrefs = Object.assign({}, defaultState.prefs, parsed.prefs || {});
      if (!Array.isArray(mergedPrefs.builderRegions) || mergedPrefs.builderRegions.length === 0) {
        mergedPrefs.builderRegions = [...ALL_BODY_IDS];
      }
      return {
        exerciseLogs: Array.isArray(parsed.exerciseLogs) ? parsed.exerciseLogs : [],
        testLogs: Array.isArray(parsed.testLogs) ? parsed.testLogs : [],
        scoreSnapshots: Array.isArray(parsed.scoreSnapshots) ? parsed.scoreSnapshots : [],
        prefs: mergedPrefs
      };
    } catch (_) {
      return cloneObj(defaultState);
    }
  }

  function cloneObj(o) {
    return JSON.parse(JSON.stringify(o));
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      showToast('Device storage full — export a backup in Progress.');
    }
  }

  function getLocalDateKey(ts = Date.now()) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function formatShortDate(ts) {
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  // -------------------- Chimes, Haptics & Screen Wake Lock --------------------
  function playChime(kind) {
    if (!state.prefs.sound) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!chimeCtx) chimeCtx = new Ctx();
      if (chimeCtx.state === 'suspended') chimeCtx.resume();

      const now = chimeCtx.currentTime;
      const notes =
        kind === 'complete'
          ? [523.25, 659.25, 783.99, 1046.5]
          : kind === 'switch'
          ? [440, 587.33]
          : kind === 'countdown'
          ? [493.88]
          : [659.25];

      notes.forEach((freq, idx) => {
        const osc = chimeCtx.createOscillator();
        const g = chimeCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.1);
        g.gain.setValueAtTime(0.001, now + idx * 0.1);
        g.gain.exponentialRampToValueAtTime(kind === 'countdown' ? 0.08 : 0.15, now + idx * 0.1 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.1 + 0.25);
        osc.connect(g);
        g.connect(chimeCtx.destination);
        osc.start(now + idx * 0.1);
        osc.stop(now + idx * 0.1 + 0.28);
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
    showToast._tid = setTimeout(() => el.classList.remove('is-visible'), 2900);
  }

  // -------------------- Preferences, Voice & Music Sync --------------------
  function populateAudioSelectors() {
    const voiceSelects = [
      document.getElementById('builder-voice-select'),
      document.getElementById('player-voice-select')
    ];
    voiceSelects.forEach((sel) => {
      if (!sel) return;
      sel.innerHTML = MEDIA.VoiceCoach.profiles
        .map((p) => `<option value="${p.id}">${escapeHtml(p.label)}</option>`)
        .join('');
      sel.value = state.prefs.voiceProfile;
    });

    const musicSelects = [
      document.getElementById('builder-music-select'),
      document.getElementById('player-music-select')
    ];
    musicSelects.forEach((sel) => {
      if (!sel) return;
      sel.innerHTML = MEDIA.MusicEngine.tracks
        .map((t) => `<option value="${t.id}">${escapeHtml(t.label)}</option>`)
        .join('');
      sel.value = state.prefs.musicStyle;
    });
  }

  function applyPreferences() {
    const isDark = state.prefs.theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    const metaTheme = document.getElementById('meta-theme-color');
    if (metaTheme) metaTheme.setAttribute('content', isDark ? '#121B18' : '#1F4D3D');

    const themeSvg = document.getElementById('theme-icon-svg');
    if (themeSvg) {
      themeSvg.innerHTML = isDark
        ? '<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>'
        : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
    }

    MEDIA.VoiceCoach.setProfile(state.prefs.voiceProfile);
    MEDIA.MusicEngine.setVolume(state.prefs.musicVol);

    ['builder-voice-select', 'player-voice-select'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = state.prefs.voiceProfile;
    });
    ['builder-music-select', 'player-music-select'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = state.prefs.musicStyle;
    });

    const soundChk = document.getElementById('pref-sound');
    const vibChk = document.getElementById('pref-vibrate');
    const volRange = document.getElementById('pref-music-vol');
    const volLbl = document.getElementById('pref-music-vol-lbl');

    if (soundChk) soundChk.checked = !!state.prefs.sound;
    if (vibChk) vibChk.checked = !!state.prefs.vibrate;
    if (volRange) volRange.value = String(Math.round(state.prefs.musicVol * 100));
    if (volLbl) volLbl.textContent = `${Math.round(state.prefs.musicVol * 100)}%`;
  }

  // -------------------- Tab Navigation --------------------
  function switchTab(targetName) {
    const valid = ['session', 'exercises', 'assess', 'progress', 'settings'];
    const tab = valid.includes(targetName) ? targetName : 'session';

    document.querySelectorAll('.view-panel').forEach((panel) => {
      panel.classList.toggle('is-active', panel.id === `view-${tab}`);
    });
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.target === tab);
    });

    if (tab === 'session') renderSessionBuilder();
    if (tab === 'exercises') renderExerciseCards();
    if (tab === 'assess') renderAssessmentsView();
    if (tab === 'progress') renderProgressView();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // -------------------- Score & Scale Calculations --------------------
  function normalizeScaleValue(logEntry) {
    if (typeof logEntry.scale === 'number') return logEntry.scale;
    // Legacy v1 1-4 level compatibility -> map onto 1-5 scale
    if (typeof logEntry.level === 'number') {
      return Math.min(5, Math.max(1, logEntry.level === 4 ? 5 : logEntry.level === 3 ? 4 : logEntry.level));
    }
    return 3;
  }

  function getLatestTestsByRegion() {
    const map = {};
    state.testLogs.forEach((log) => {
      if (!map[log.region] || log.timestamp > map[log.region].timestamp) {
        map[log.region] = log;
      }
    });
    return map;
  }

  function getFirstTestsByRegion() {
    const map = {};
    state.testLogs.forEach((log) => {
      if (!map[log.region] || log.timestamp < map[log.region].timestamp) {
        map[log.region] = log;
      }
    });
    return map;
  }

  function computeOverallMobilityScore() {
    const latest = getLatestTestsByRegion();
    const entries = Object.values(latest);
    if (entries.length === 0) return null;

    const scaleToPoints = { 1: 25, 2: 48, 3: 68, 4: 86, 5: 100 };
    const sum = entries.reduce((acc, item) => {
      const sc = normalizeScaleValue(item);
      return acc + (scaleToPoints[sc] || 68);
    }, 0);
    return Math.round(sum / entries.length);
  }

  function computeStreak() {
    const activeDays = new Set();
    state.exerciseLogs.forEach((l) => activeDays.add(l.dateKey));
    state.testLogs.forEach((l) => activeDays.add(l.dateKey));
    if (activeDays.size === 0) return 0;

    let streak = 0;
    const cursor = new Date();
    if (!activeDays.has(getLocalDateKey(cursor.getTime()))) {
      cursor.setDate(cursor.getDate() - 1);
      if (!activeDays.has(getLocalDateKey(cursor.getTime()))) return 0;
    }
    while (activeDays.has(getLocalDateKey(cursor.getTime()))) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }

  function updateHeroMetrics() {
    const streak = computeStreak();
    const sevenDaysAgo = Date.now() - 7 * 86400000;
    const weekSecs = state.exerciseLogs
      .filter((l) => l.timestamp >= sevenDaysAgo)
      .reduce((acc, l) => acc + (Number(l.durationSec) || 0), 0);
    const score = computeOverallMobilityScore();

    document.getElementById('hero-metric-streak').textContent = `${streak}d`;
    document.getElementById('hero-metric-week-mins').textContent = `${Math.round(weekSecs / 60)}m`;
    document.getElementById('hero-metric-score').textContent = score !== null ? `${score}` : '--';
  }

  // -------------------- 1. CUSTOM TRAINING SESSION BUILDER --------------------
  function renderSessionBuilder() {
    // Sync duration chips
    document.querySelectorAll('#builder-duration-chips .dur-chip').forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.mins) === Number(state.prefs.builderMins));
    });

    // Sync multi-select body-part chips
    const partsWrap = document.getElementById('builder-parts-chips');
    const selectedSet = new Set(state.prefs.builderRegions);
    const allSelected = ALL_BODY_IDS.every((id) => selectedSet.has(id));

    const chipsHtml = [
      `<button type="button" class="part-chip ${allSelected ? 'is-selected' : ''}" data-part="all">
        ${allSelected ? '✓ ' : ''}Full Body (All 6)
      </button>`,
      ...DATA.regions
        .filter((r) => r.id !== 'all')
        .map((r) => {
          const isSel = selectedSet.has(r.id);
          return `<button type="button" class="part-chip ${isSel ? 'is-selected' : ''}" data-part="${r.id}">
            ${isSel ? '✓ ' : ''}${escapeHtml(r.shortLabel)}
          </button>`;
        })
    ].join('');
    partsWrap.innerHTML = chipsHtml;

    partsWrap.querySelectorAll('.part-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const part = btn.dataset.part;
        if (part === 'all') {
          state.prefs.builderRegions = [...ALL_BODY_IDS];
        } else {
          const cur = new Set(state.prefs.builderRegions);
          if (cur.size === ALL_BODY_IDS.length) {
            // Switching from All to a single focused body part on first tap
            state.prefs.builderRegions = [part];
          } else if (cur.has(part)) {
            if (cur.size > 1) cur.delete(part);
            state.prefs.builderRegions = Array.from(cur);
          } else {
            cur.add(part);
            state.prefs.builderRegions = Array.from(cur);
          }
        }
        saveState();
        renderSessionBuilder();
      });
    });

    document.getElementById('chk-include-warmup').checked = !!state.prefs.includeWarmup;
    document.getElementById('chk-include-teardown').checked = !!state.prefs.includeTeardown;
    document.getElementById('sel-rest-seconds').value = String(state.prefs.restSeconds || 12);

    buildAndRenderPlanPreview();
  }

  function buildAndRenderPlanPreview() {
    const mins = Number(state.prefs.builderMins) || 10;
    const totalTargetSec = mins * 60;
    const regions = state.prefs.builderRegions.length ? state.prefs.builderRegions : ALL_BODY_IDS;
    const restSec = Number(state.prefs.restSeconds) || 12;
    const includeWarmup = !!state.prefs.includeWarmup;
    const includeTeardown = !!state.prefs.includeTeardown;

    // 1. Select matching Warm-Ups
    let warmupItems = [];
    if (includeWarmup) {
      const matchingWu = DATA.warmups.filter((w) => w.targets.some((t) => regions.includes(t)));
      const pool = matchingWu.length ? matchingWu : DATA.warmups;
      const wuCount = mins <= 10 ? 1 : mins <= 20 ? 2 : 3;
      for (let i = 0; i < Math.min(wuCount, pool.length); i++) {
        const item = pool[(i + planShuffleSeed) % pool.length];
        if (!warmupItems.some((x) => x.id === item.id)) {
          warmupItems.push({
            ...item,
            phase: 'warmup',
            phaseLabel: 'Warm-Up',
            workSec: mins === 5 ? 35 : 45
          });
        }
      }
    }

    // 2. Select matching Tear-Downs
    let teardownItems = [];
    if (includeTeardown) {
      const matchingTd = DATA.teardowns.filter((t) => t.targets.some((r) => regions.includes(r)));
      const pool = matchingTd.length ? matchingTd : DATA.teardowns;
      const tdCount = mins <= 10 ? 1 : 2;
      for (let i = 0; i < Math.min(tdCount, pool.length); i++) {
        const item = pool[(i + planShuffleSeed) % pool.length];
        if (!teardownItems.some((x) => x.id === item.id)) {
          teardownItems.push({
            ...item,
            phase: 'teardown',
            phaseLabel: 'Tear-Down',
            workSec: mins === 5 ? 35 : 45
          });
        }
      }
    }

    // 3. Calculate remaining budget for Main Mobility drills
    const wuTotal = warmupItems.reduce((a, x) => a + x.workSec + restSec, 0);
    const tdTotal = teardownItems.reduce((a, x) => a + x.workSec + restSec, 0);
    const mainBudgetSec = Math.max(120, totalTargetSec - wuTotal - tdTotal);

    // Prioritize regions that scored lower on the 1-5 scale test
    const latestTests = getLatestTestsByRegion();
    const sortedRegions = [...regions].sort((a, b) => {
      const scoreA = latestTests[a] ? normalizeScaleValue(latestTests[a]) : 3.2;
      const scoreB = latestTests[b] ? normalizeScaleValue(latestTests[b]) : 3.2;
      return scoreA - scoreB;
    });

    // Interleave exercises round-robin across selected regions
    const buckets = sortedRegions.map((reg) => {
      const list = DATA.exercises.filter((e) => e.region === reg);
      // Deterministic shuffle shift
      return list.map((_, idx) => list[(idx + planShuffleSeed) % list.length]);
    });

    const candidatePool = [];
    for (let depth = 0; depth < 5; depth++) {
      buckets.forEach((b) => {
        if (b[depth] && !candidatePool.some((x) => x.id === b[depth].id)) {
          candidatePool.push(b[depth]);
        }
      });
    }

    // Pick ideal count of main exercises to match mainBudgetSec cleanly
    const targetMainCount =
      mins <= 5 ? 2 : mins <= 10 ? 4 : mins <= 15 ? 6 : mins <= 20 ? 8 : 11;
    const chosenMain = [];
    for (let i = 0; i < targetMainCount; i++) {
      const baseEx = candidatePool[i % candidatePool.length];
      if (!baseEx) break;
      chosenMain.push({
        ...baseEx,
        phase: 'main',
        phaseLabel: 'Main Mobility'
      });
    }

    // Scale per-side workSec on main exercises so total session duration matches target mins
    const totalRestForMain = chosenMain.length * restSec;
    const totalSidesUnits = chosenMain.reduce((acc, ex) => acc + (ex.unilateral ? 2.15 : 1), 0);
    const rawUnitSec = Math.round((mainBudgetSec - totalRestForMain) / Math.max(1, totalSidesUnits));
    const unitSec = Math.max(22, Math.min(55, rawUnitSec));

    const mainItems = chosenMain.map((ex) => ({
      ...ex,
      workSec: ex.unilateral ? unitSec : Math.min(60, Math.round(unitSec * 1.25))
    }));

    currentGeneratedPlan = [...warmupItems, ...mainItems, ...teardownItems];

    // Render summary header, proportional bar & timeline
    const regionLabelSummary =
      regions.length === ALL_BODY_IDS.length
        ? 'Full Body'
        : regions
            .map((id) => {
              const r = DATA.regions.find((x) => x.id === id);
              return r ? r.shortLabel : id;
            })
            .join(', ');

    document.getElementById('generated-plan-title').textContent =
      `${mins}-Min ${regionLabelSummary} Session`;

    const phaseParts = [];
    if (warmupItems.length) phaseParts.push(`${warmupItems.length} Warm-Up`);
    phaseParts.push(`${mainItems.length} Main`);
    if (teardownItems.length) phaseParts.push(`${teardownItems.length} Tear-Down`);
    document.getElementById('generated-plan-meta').textContent =
      `${currentGeneratedPlan.length} automated drills · ${phaseParts.join(' · ')}`;

    const barEl = document.getElementById('generated-phase-bar');
    barEl.innerHTML = [
      warmupItems.length
        ? `<div class="phase-seg-warmup" style="flex:${warmupItems.length};" title="Warm-Up"></div>`
        : '',
      `<div class="phase-seg-main" style="flex:${Math.max(1, mainItems.length * 1.4)};" title="Main Mobility"></div>`,
      teardownItems.length
        ? `<div class="phase-seg-teardown" style="flex:${teardownItems.length};" title="Tear-Down"></div>`
        : ''
    ].join('');

    const listEl = document.getElementById('generated-timeline-list');
    listEl.innerHTML = currentGeneratedPlan
      .map((item, idx) => {
        const tagCls =
          item.phase === 'warmup'
            ? 'phase-tag-warmup'
            : item.phase === 'teardown'
            ? 'phase-tag-teardown'
            : 'phase-tag-main';
        const durTxt = item.unilateral ? `${item.workSec}s × 2 sides` : `${item.workSec}s`;
        return `
        <div class="timeline-row">
          <div>
            <span class="phase-tag ${tagCls}">${escapeHtml(item.phaseLabel)} · ${escapeHtml(item.regionLabel)}</span>
            <div class="timeline-ex-name">${idx + 1}. ${escapeHtml(item.name)}</div>
          </div>
          <span class="timeline-ex-dur">${escapeHtml(durTxt)}</span>
        </div>
      `;
      })
      .join('');
  }

  // -------------------- 2. HANDS-FREE AUTOMATED SESSION ENGINE --------------------
  function openHandsFreeSession(planQueue, title) {
    stopHandsFreeLoop();
    if (isPreviewingMusic) {
      isPreviewingMusic = false;
      clearTimeout(musicPreviewTimeout);
    }

    player.isOpen = true;
    player.sessionTitle = title || 'Hands-Free Mobility Session';
    player.queue = planQueue.map((item) => ({
      ...item,
      phase: item.phase || 'main',
      phaseLabel: item.phaseLabel || 'Main Mobility',
      workSec: item.workSec || item.holdSeconds || 30
    }));
    player.queueIndex = 0;
    player.restSec = Number(state.prefs.restSeconds) || 12;
    player.loggedIdsThisSession = [];
    player.totalCompletedMoves = 0;
    player.totalActiveSecLogged = 0;

    document.getElementById('player-active-view').style.display = 'flex';
    document.getElementById('player-complete-view').style.display = 'none';
    document.getElementById('modal-player').classList.add('is-open');

    requestWakeLock();
    MEDIA.MusicEngine.start(state.prefs.musicStyle, state.prefs.musicVol);

    startExercisePrepStage(0, true);
  }

  function startExercisePrepStage(idx, isFirstOfSession) {
    clearInterval(player.intervalId);
    player.queueIndex = idx;
    const item = player.queue[idx];
    player.stage = 'prep';
    player.stageTotalSec = isFirstOfSession ? Math.max(9, player.restSec) : player.restSec;
    player.remainingSec = player.stageTotalSec;
    player.halfwaySpoken = false;
    player.isRunning = true;

    renderPlayerStageUI();

    const introPrefix = isFirstOfSession
      ? `Starting ${player.sessionTitle}. First up, ${item.phaseLabel}: ${item.name}. `
      : `Rest and get ready for ${item.phaseLabel}: ${item.name}. `;
    MEDIA.VoiceCoach.speak(`${introPrefix}${item.steps[0] || ''}`);

    player.intervalId = setInterval(tickHandsFreeEngine, 1000);
  }

  function enterWorkStage(sideMode) {
    const item = player.queue[player.queueIndex];
    player.stage = sideMode; // 'work_left' | 'work_right' | 'work_both'
    player.stageTotalSec = item.workSec;
    player.remainingSec = item.workSec;
    player.halfwaySpoken = false;

    playChime('start');
    triggerHaptic(45);
    renderPlayerStageUI();

    if (sideMode === 'work_left') {
      MEDIA.VoiceCoach.speak(`Begin left side. ${item.name}.`);
    } else if (sideMode === 'work_right') {
      MEDIA.VoiceCoach.speak(`Begin right side. Smooth, steady breathing.`);
    } else {
      MEDIA.VoiceCoach.speak(`Begin. ${item.prescriptionText || ''}`);
    }
  }

  function enterSideSwitchStage() {
    player.stage = 'switch_side';
    player.stageTotalSec = 6;
    player.remainingSec = 6;
    playChime('switch');
    triggerHaptic([60, 50, 60]);
    renderPlayerStageUI();
    MEDIA.VoiceCoach.speak('Switch sides. Prepare for your right side.');
  }

  function tickHandsFreeEngine() {
    if (!player.isRunning) return;
    const item = player.queue[player.queueIndex];
    if (!item) return;

    if (player.remainingSec > 0) {
      player.remainingSec -= 1;

      // Soft 3-2-1 countdown audio ticks
      if (player.remainingSec > 0 && player.remainingSec <= 3) {
        playChime('countdown');
      }

      // Mid-exercise spoken coaching cue
      const isWork =
        player.stage === 'work_left' ||
        player.stage === 'work_right' ||
        player.stage === 'work_both';

      if (
        isWork &&
        !player.halfwaySpoken &&
        player.stageTotalSec >= 20 &&
        player.remainingSec === Math.floor(player.stageTotalSec / 2)
      ) {
        player.halfwaySpoken = true;
        const midCue =
          player.stage === 'work_right'
            ? item.safetyCue
            : item.steps[1] || item.safetyCue;
        MEDIA.VoiceCoach.speak(midCue, { interrupt: false });
      }

      renderPlayerStageUI();
    }

    if (player.remainingSec <= 0) {
      if (player.stage === 'prep') {
        enterWorkStage(item.unilateral ? 'work_left' : 'work_both');
      } else if (player.stage === 'work_left') {
        enterSideSwitchStage();
      } else if (player.stage === 'switch_side') {
        enterWorkStage('work_right');
      } else if (player.stage === 'work_both' || player.stage === 'work_right') {
        // Auto-log completed drill hands-free!
        autoLogCompletedPlayerItem(item);

        if (player.queueIndex < player.queue.length - 1) {
          playChime('switch');
          triggerHaptic([50, 40, 50]);
          startExercisePrepStage(player.queueIndex + 1, false);
        } else {
          completeHandsFreeSession();
        }
      }
    }
  }

  function autoLogCompletedPlayerItem(item) {
    const activeSec = item.unilateral ? item.workSec * 2 : item.workSec;
    const now = Date.now();
    const logId = `ex_${now}_${Math.random().toString(36).slice(2, 6)}`;

    state.exerciseLogs.unshift({
      id: logId,
      timestamp: now,
      dateKey: getLocalDateKey(now),
      exerciseId: item.id,
      exerciseName: item.name,
      region: item.region,
      regionLabel: item.regionLabel,
      sets: 1,
      reps: item.reps || 1,
      totalReps: item.reps || 1,
      durationSec: activeSec,
      feel: 4,
      note: `${item.phaseLabel} · ${player.sessionTitle}`
    });

    player.loggedIdsThisSession.push(logId);
    player.totalCompletedMoves += 1;
    player.totalActiveSecLogged += activeSec;

    saveState();
    updateHeroMetrics();
  }

  function completeHandsFreeSession() {
    clearInterval(player.intervalId);
    player.intervalId = null;
    player.isRunning = false;
    player.stage = 'complete';

    playChime('complete');
    triggerHaptic([90, 60, 90, 60, 140]);
    MEDIA.MusicEngine.stop();
    releaseWakeLock();

    MEDIA.VoiceCoach.speak(
      `Session complete! Great job completing ${player.totalCompletedMoves} mobility drills. Everything has been saved to your progress.`
    );

    document.getElementById('player-step-badge').textContent = 'Session Finished';
    document.getElementById('player-title').textContent = player.sessionTitle;
    document.getElementById('player-active-view').style.display = 'none';
    document.getElementById('player-complete-view').style.display = 'block';

    const minsTxt = Math.max(1, Math.round(player.totalActiveSecLogged / 60));
    document.getElementById('player-complete-summary').textContent =
      `You completed ${player.totalCompletedMoves} automated drills (~${minsTxt} min active joint time). Your streak and body-part balance are updated!`;

    syncFeelButtons('player-feel-selector', 4);
    renderExerciseCards();
  }

  function renderPlayerStageUI() {
    const item = player.queue[player.queueIndex];
    if (!item) return;

    document.getElementById('player-step-badge').textContent =
      `${item.phaseLabel} · ${player.queueIndex + 1}/${player.queue.length}`;

    // Mount live 3D WebGL male trainer stage (isPlayer = true)
    const animBox = document.getElementById('player-anim-box');
    if (animBox.dataset.renderedId !== item.id) {
      animBox.innerHTML = MEDIA.getExerciseAnimationSvg(item.id, item.name, true);
      animBox.dataset.renderedId = item.id;
      if (MEDIA.hydrateAnimations) {
        requestAnimationFrame(() => MEDIA.hydrateAnimations(animBox));
      }
    }

    const pill = document.getElementById('player-side-pill');
    const titleEl = document.getElementById('player-title');
    const cueEl = document.getElementById('player-cue-text');
    const shortCueEl = document.getElementById('player-live-short-cue');

    if (player.stage === 'prep') {
      pill.textContent = `NEXT: ${item.name}`;
      titleEl.textContent = 'GET READY!';
      shortCueEl.textContent = item.steps[0] ? item.steps[0].slice(0, 48) + '…' : 'Get in position';
      cueEl.innerHTML = `<strong>${escapeHtml(item.name)}:</strong> ${escapeHtml(item.steps[0] || '')}<br/><span style="font-size:0.78rem; color:#5A626A;">Tip: ${escapeHtml(item.modification)}</span>`;
    } else if (player.stage === 'work_left') {
      pill.textContent = 'ACTIVE · LEFT SIDE';
      titleEl.textContent = item.name;
      shortCueEl.textContent = 'Left side · breathe steady';
      cueEl.innerHTML = `<strong>Left Side:</strong> ${escapeHtml(item.steps[1] || item.steps[0])}`;
    } else if (player.stage === 'switch_side') {
      pill.textContent = 'TRANSITION';
      titleEl.textContent = 'SWITCH SIDES!';
      shortCueEl.textContent = 'Prepare for your right side';
      cueEl.innerHTML = `<strong>Transition:</strong> Smoothly switch position to your right side.`;
    } else if (player.stage === 'work_right') {
      pill.textContent = 'ACTIVE · RIGHT SIDE';
      titleEl.textContent = item.name;
      shortCueEl.textContent = 'Right side · pain-free range';
      cueEl.innerHTML = `<strong>Right Side:</strong> ${escapeHtml(item.safetyCue)}`;
    } else {
      pill.textContent = `ACTIVE · ${item.phaseLabel.toUpperCase()}`;
      titleEl.textContent = item.name;
      shortCueEl.textContent = item.prescriptionText || 'Smooth controlled motion';
      cueEl.innerHTML = `<strong>Form Cue:</strong> ${escapeHtml(item.steps[1] || item.steps[0])}<br/><span style="font-size:0.78rem; color:#5A626A;">Safety: ${escapeHtml(item.safetyCue)}</span>`;
    }

    // Segmented horizontal dashes (matching reference aesthetic)
    const dashBar = document.getElementById('player-dash-bar');
    if (dashBar) {
      if (player.queue.length === 1) {
        const stages = item.unilateral
          ? ['prep', 'work_left', 'switch_side', 'work_right']
          : ['prep', 'work_both'];
        const curIdx = Math.max(0, stages.indexOf(player.stage));
        dashBar.innerHTML = stages
          .map((_, idx) => {
            const cls = idx < curIdx ? 'is-done' : idx === curIdx ? 'is-current' : '';
            return `<span class="studio-dash-seg ${cls}"></span>`;
          })
          .join('');
      } else {
        dashBar.innerHTML = player.queue
          .map((_, idx) => {
            const cls =
              idx < player.queueIndex
                ? 'is-done'
                : idx === player.queueIndex
                ? 'is-current'
                : '';
            return `<span class="studio-dash-seg ${cls}"></span>`;
          })
          .join('');
      }
    }

    // Highlight active anatomical body-system circle
    const reg = item.region;
    const lowerEl = document.getElementById('anat-badge-lower');
    const coreEl = document.getElementById('anat-badge-core');
    const upperEl = document.getElementById('anat-badge-upper');
    if (lowerEl) lowerEl.classList.toggle('is-highlighted', ['hips', 'knees', 'ankles'].includes(reg));
    if (coreEl) coreEl.classList.toggle('is-highlighted', ['spine', 'hips'].includes(reg));
    if (upperEl) upperEl.classList.toggle('is-highlighted', ['neck', 'shoulders'].includes(reg));

    // Big Countdown Clock & Total Elapsed Time
    const mins = Math.floor(player.remainingSec / 60);
    const secs = player.remainingSec % 60;
    document.getElementById('player-timer-digits').textContent =
      `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    const elapsedCurrent = Math.max(0, player.stageTotalSec - player.remainingSec);
    const totElapsed = player.totalActiveSecLogged + (player.stage.startsWith('work') ? elapsedCurrent : 0);
    const elMins = Math.floor(totElapsed / 60);
    const elSecs = totElapsed % 60;
    const elSpan = document.getElementById('player-elapsed-total');
    if (elSpan) {
      elSpan.textContent = `${String(elMins).padStart(2, '0')}:${String(elSecs).padStart(2, '0')}`;
    }

    // Golden Transport Pill Fill Width
    const ratio =
      player.stageTotalSec > 0
        ? Math.max(0, Math.min(1, 1 - player.remainingSec / player.stageTotalSec))
        : 0;
    const fillEl = document.getElementById('player-pill-fill');
    if (fillEl) {
      fillEl.style.width = `${Math.max(12, Math.round(ratio * 100))}%`;
    }

    // Pause / Play SVG icon
    const iconSvg = document.getElementById('player-toggle-icon');
    if (iconSvg) {
      iconSvg.innerHTML = player.isRunning
        ? '<path d="M6 5h4v14H6zm8 0h4v14h-4z"/>'
        : '<polygon points="6 4 20 12 6 20 6 4"/>';
    }
  }

  function stopHandsFreeLoop() {
    if (player.intervalId) {
      clearInterval(player.intervalId);
      player.intervalId = null;
    }
    player.isRunning = false;
    MEDIA.VoiceCoach.stop();
    MEDIA.MusicEngine.stop();
    releaseWakeLock();
  }

  function closeHandsFreePlayer() {
    stopHandsFreeLoop();
    player.isOpen = false;
    document.getElementById('modal-player').classList.remove('is-open');
    renderExerciseCards();
  }

  // -------------------- Preset Flows & Animated Exercise Library --------------------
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
          Start Hands-Free Flow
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
          .filter(Boolean)
          .map((e) => ({ ...e, phase: 'main', phaseLabel: 'Guided Flow', workSec: e.holdSeconds || 30 }));
        if (queue.length) openHandsFreeSession(queue, flow.name);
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
      btn.addEventListener('click', () => setRegionFilter(btn.dataset.region));
    });

    document.querySelectorAll('.joint-hotspot').forEach((g) => {
      g.classList.toggle('is-selected', g.dataset.region === activeRegionFilter);
    });
    const resetBtn = document.getElementById('btn-reset-body-filter');
    if (resetBtn) resetBtn.style.display = activeRegionFilter === 'all' ? 'none' : 'inline-flex';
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
          document.getElementById('exercise-search-input').value = '';
          setRegionFilter('all');
        });
      }
      return;
    }

    grid.innerHTML = filtered
      .map((ex) => {
        const animSvg = MEDIA.getExerciseAnimationSvg(ex.id, ex.name);
        const isDoneToday = doneTodayIds.has(ex.id);
        return `
        <article class="exercise-card" id="card-${ex.id}">
          <div>
            <!-- Live Animated SVG Visual Stage + Audio Instruction Button -->
            <div class="ex-anim-stage">
              ${animSvg}
              <button type="button" class="ex-audio-chip" data-speak-id="${ex.id}" aria-label="Listen to spoken audio instructions for ${escapeHtml(ex.name)}">
                🔊 Audio Guide
              </button>
            </div>

            <div class="ex-badge-row">
              <span class="region-tag">${escapeHtml(ex.regionLabel)}</span>
              <span class="prescription-tag">${escapeHtml(ex.prescriptionText)}</span>
              ${isDoneToday ? '<span class="done-today-tag">✓ Done Today</span>' : ''}
            </div>
            <h3 class="ex-title">${escapeHtml(ex.name)}</h3>

            <p class="ex-why" style="margin-top:6px;">
              <strong>Why at 48+:</strong> ${escapeHtml(ex.why48)}
            </p>

            <button type="button" class="ex-details-toggle" data-toggle-steps="${ex.id}" aria-expanded="false">
              <span>Written steps &amp; chair/wall option</span>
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
              ▶ Hands-Free Drill
            </button>
            <button type="button" class="btn-secondary" id="btn-log-${ex.id}" data-log-id="${ex.id}">
              + Log
            </button>
          </div>
        </article>
      `;
      })
      .join('');

    grid.querySelectorAll('[data-speak-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ex = DATA.exercises.find((e) => e.id === btn.dataset.speakId);
        if (!ex) return;
        if (state.prefs.voiceProfile === 'off') {
          state.prefs.voiceProfile = 'calm';
          applyPreferences();
        }
        MEDIA.VoiceCoach.speak(
          `${ex.name}. ${ex.steps.join(' ')} Modification: ${ex.modification}. Safety tip: ${ex.safetyCue}`
        );
        showToast(`Speaking guide: ${ex.name}`);
      });
    });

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
        if (ex) {
          openHandsFreeSession(
            [{ ...ex, phase: 'main', phaseLabel: ex.regionLabel, workSec: ex.holdSeconds || 30 }],
            ex.name
          );
        }
      });
    });

    grid.querySelectorAll('[data-log-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ex = DATA.exercises.find((e) => e.id === btn.dataset.logId);
        if (ex) openQuickLogModal(ex);
      });
    });

    if (MEDIA.hydrateAnimations) {
      requestAnimationFrame(() => MEDIA.hydrateAnimations(grid));
    }
  }

  // -------------------- Quick Log Modal --------------------
  function openQuickLogModal(ex) {
    quickLogExercise = ex;
    quickLogFeel = 3;
    document.getElementById('quicklog-title').textContent = ex.name;
    document.getElementById('ql-sets').value = ex.sets || 2;
    document.getElementById('ql-reps').value = ex.reps || 10;
    document.getElementById('ql-seconds').value =
      (ex.sets || 2) * (ex.holdSeconds || 30) * (ex.unilateral ? 2 : 1);
    document.getElementById('ql-note').value = '';
    syncFeelButtons('ql-feel-selector', 3);
    document.getElementById('modal-quicklog').classList.add('is-open');
  }

  function syncFeelButtons(containerId, selectedVal) {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    wrap.querySelectorAll('.feel-btn').forEach((b) => {
      b.classList.toggle('is-selected', Number(b.dataset.feel) === Number(selectedVal));
    });
  }

  // -------------------- 3. 5-POINT VISUAL SCALE MOBILITY TEST --------------------
  function renderAssessmentsView() {
    const latestByReg = getLatestTestsByRegion();
    const firstByReg = getFirstTestsByRegion();
    const score = computeOverallMobilityScore();

    const scoreNumEl = document.getElementById('overall-score-number');
    const scoreArcEl = document.getElementById('overall-score-arc');
    const badgeEl = document.getElementById('overall-tier-badge');
    const adviceEl = document.getElementById('overall-score-advice');

    const circumference = 282.7;
    if (score === null) {
      scoreNumEl.textContent = '--';
      scoreArcEl.style.strokeDashoffset = String(circumference);
      badgeEl.textContent = '0 of 6 Regions Checked';
    } else {
      scoreNumEl.textContent = String(score);
      scoreArcEl.style.strokeDashoffset = String(circumference * (1 - score / 100));
      const count = Object.keys(latestByReg).length;
      const tierTxt =
        score >= 85
          ? 'Supple 48+ Range'
          : score >= 70
          ? 'Healthy 48+ Mobility'
          : score >= 50
          ? 'Developing Range'
          : 'Priority Stiffness Focus';
      badgeEl.textContent = `${tierTxt} (${count}/6 checked)`;

      const weakest = Object.values(latestByReg).sort(
        (a, b) => normalizeScaleValue(a) - normalizeScaleValue(b)
      )[0];
      if (weakest && normalizeScaleValue(weakest) <= 3) {
        adviceEl.textContent = `Lowest scale status: ${weakest.regionLabel} (${normalizeScaleValue(weakest)}/5 · ${weakest.levelLabel}). Tap "Prepare Session from Results" below to build a custom Warm-Up + Mobility + Tear-Down workout targeting it!`;
      } else {
        adviceEl.textContent = `Great mobility across your checked joints! Re-take the 1–5 visual scale checkup every 2–3 weeks to detect range improvements.`;
      }
    }

    const grid = document.getElementById('mobility-tests-grid');
    grid.innerHTML = DATA.tests
      .map((test) => {
        const latest = latestByReg[test.region];
        const first = firstByReg[test.region];
        const curScale = latest ? normalizeScaleValue(latest) : 0;
        const pickedOpt = test.scaleOptions.find((o) => o.scale === curScale);

        let pillHtml = '<span class="level-pill level-untested">Not Checked Yet</span>';
        let deltaHtml = '';

        if (latest && pickedOpt) {
          pillHtml = `<span class="level-pill level-${curScale}">Scale ${curScale}/5 · ${escapeHtml(pickedOpt.label)}</span>`;
          if (first && first.id !== latest.id) {
            const diff = curScale - normalizeScaleValue(first);
            if (diff !== 0) {
              deltaHtml = `<span class="done-today-tag" style="margin-left:5px;">${diff > 0 ? '↑ +' : ''}${diff} on scale</span>`;
            }
          }
        }

        const meterHtml = [1, 2, 3, 4, 5]
          .map(
            (n) =>
              `<div class="scale-5-seg ${n <= curScale ? `is-filled s-${curScale}` : ''}"></div>`
          )
          .join('');

        return `
        <article class="test-card" id="test-card-${test.id}">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
              <span class="region-tag">${escapeHtml(test.regionLabel)}</span>
              <div>${pillHtml}${deltaHtml}</div>
            </div>
            <h3 class="ex-title">${escapeHtml(test.name)}</h3>
            <p class="ex-why" style="margin-bottom:6px;">${escapeHtml(test.shortPrompt)}</p>

            <div class="scale-5-meter" aria-label="Scale ${curScale} out of 5">${meterHtml}</div>
            <div class="scale-5-labels">
              <span>1 · Very Tight</span>
              <span>3 · Functional</span>
              <span>5 · Supple</span>
            </div>

            ${
              pickedOpt
                ? `<div class="status-quote-box"><strong>Your status:</strong> "${escapeHtml(pickedOpt.looksLike)}"</div>`
                : ''
            }
          </div>

          <div style="display:flex; gap:8px;">
            <button type="button" class="btn-primary" id="btn-run-${test.id}" data-test-id="${test.id}">
              ${latest ? 'Update Scale (1–5)' : 'Pick My Status (1–5)'}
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
      btn.addEventListener('click', () => openScaleTestWizard(btn.dataset.testId));
    });

    grid.querySelectorAll('[data-jump-region]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setRegionFilter(btn.dataset.jumpRegion);
        switchTab('exercises');
      });
    });
  }

  function openScaleTestWizard(singleTestId) {
    stopWizardHelperTimer();
    const latestByReg = getLatestTestsByRegion();

    if (singleTestId) {
      const found = DATA.tests.find((t) => t.id === singleTestId);
      if (!found) return;
      wizard.mode = 'single';
      wizard.tests = [found];
    } else {
      wizard.mode = 'full';
      wizard.tests = [...DATA.tests];
    }

    wizard.stepIndex = 0;
    wizard.picks = {};
    wizard.tests.forEach((t) => {
      const prev = latestByReg[t.region];
      wizard.picks[t.id] = prev ? normalizeScaleValue(prev) : 3;
    });

    renderWizardCurrentStep();
    document.getElementById('modal-test-runner').classList.add('is-open');
  }

  function renderWizardCurrentStep() {
    stopWizardHelperTimer();
    const dotsEl = document.getElementById('test-wizard-dots');
    const box = document.getElementById('test-interactive-widget');

    // Summary report screen after completing full 6-step test
    if (wizard.stepIndex >= wizard.tests.length) {
      dotsEl.style.display = 'none';
      document.getElementById('test-modal-region').textContent = 'Checkup Complete';
      document.getElementById('test-modal-title').textContent = 'Your 48+ Mobility Scale Snapshot';

      const newScore = computeOverallMobilityScore();
      const latestByReg = getLatestTestsByRegion();

      box.innerHTML = `
        <div style="text-align:center; padding:8px 0 14px;">
          <div class="rep-big-num" style="color:var(--brand-primary); font-size:2.4rem;">${newScore ?? '--'} / 100</div>
          <span class="rep-unit-lbl">Updated Overall Mobility Index</span>
        </div>

        <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:16px;">
          ${DATA.tests
            .map((t) => {
              const entry = latestByReg[t.region];
              const sc = entry ? normalizeScaleValue(entry) : 3;
              const opt = t.scaleOptions.find((o) => o.scale === sc);
              return `
              <div class="timeline-row">
                <div>
                  <span class="timeline-ex-name">${escapeHtml(t.regionLabel)}</span>
                  <div style="font-size:0.78rem; color:var(--ink-muted);">${escapeHtml(opt ? opt.summary : '')}</div>
                </div>
                <span class="level-pill level-${sc}">Scale ${sc}/5 · ${escapeHtml(opt ? opt.label : '')}</span>
              </div>
            `;
            })
            .join('')}
        </div>

        <div style="display:flex; flex-direction:column; gap:8px;">
          <button type="button" id="btn-wizard-build-session" class="btn-primary btn-warm" style="width:100%;">
            Prepare Session for Tightest Areas →
          </button>
          <button type="button" id="btn-wizard-done" class="btn-secondary" style="width:100%;">
            Done
          </button>
        </div>
      `;

      document.getElementById('btn-wizard-build-session').addEventListener('click', () => {
        document.getElementById('modal-test-runner').classList.remove('is-open');
        focusTightestRegionsInBuilder();
        switchTab('session');
      });
      document.getElementById('btn-wizard-done').addEventListener('click', () => {
        document.getElementById('modal-test-runner').classList.remove('is-open');
      });
      return;
    }

    const test = wizard.tests[wizard.stepIndex];
    const pickedScale = wizard.picks[test.id] || 3;
    const prevEntry = getLatestTestsByRegion()[test.region];
    const prevScale = prevEntry ? normalizeScaleValue(prevEntry) : null;

    if (wizard.mode === 'full') {
      dotsEl.style.display = 'grid';
      dotsEl.innerHTML = wizard.tests
        .map(
          (_, i) =>
            `<div class="wizard-dot ${i < wizard.stepIndex ? 'is-done' : i === wizard.stepIndex ? 'is-current' : ''}"></div>`
        )
        .join('');
      document.getElementById('test-modal-region').textContent =
        `Step ${wizard.stepIndex + 1} of ${wizard.tests.length} · ${test.regionLabel}`;
    } else {
      dotsEl.style.display = 'none';
      document.getElementById('test-modal-region').textContent = `${test.regionLabel} Scale Check`;
    }

    document.getElementById('test-modal-title').textContent = test.name;

    const helperTimerHtml = test.helperTimerSec
      ? `
      <div style="display:flex; align-items:center; justify-content:space-between; padding:8px 12px; background:var(--bg-canvas); border:1px solid var(--border-hairline); border-radius:var(--radius-sm); margin-top:8px;">
        <span style="font-size:0.8rem; font-weight:600;">Optional balance timer: <strong id="wiz-timer-lbl" style="font-family:var(--font-mono);">0.0s</strong></span>
        <button type="button" id="btn-wiz-helper-timer" class="btn-secondary" style="min-height:32px; padding:0 10px; font-size:0.76rem;">⏱ Start Timer</button>
      </div>
    `
      : '';

    box.innerHTML = `
      <div style="background:var(--bg-amber-soft); padding:11px 13px; border-radius:var(--radius-md); font-size:0.85rem; margin-bottom:10px;">
        <strong>Try this now:</strong> ${escapeHtml(test.shortPrompt)}
        ${helperTimerHtml}
      </div>

      <span class="field-label" style="display:block;">Pick what your status looks like right now (1 to 5):</span>

      <div class="scale-options-stack">
        ${test.scaleOptions
          .map((opt) => {
            const isPicked = pickedScale === opt.scale;
            const wasPrev = prevScale === opt.scale;
            return `
            <button type="button" class="scale-option-card ${isPicked ? 'is-picked' : ''}" data-pick-scale="${opt.scale}">
              <div class="scale-num-badge b-${opt.scale}">${opt.scale}/5</div>
              <div style="flex:1;">
                <div class="scale-opt-head">
                  <span class="scale-opt-title">${escapeHtml(opt.label)}</span>
                  <span class="scale-opt-summary">${escapeHtml(opt.summary)}${wasPrev ? ' · Last pick' : ''}</span>
                </div>
                <p class="scale-opt-desc">${escapeHtml(opt.looksLike)}</p>
              </div>
            </button>
          `;
          })
          .join('')}
      </div>

      <div style="display:flex; gap:8px;">
        ${
          wizard.mode === 'full' && wizard.stepIndex > 0
            ? `<button type="button" id="btn-wiz-back" class="btn-secondary">← Back</button>`
            : ''
        }
        <button type="button" id="btn-wiz-next" class="btn-primary" style="flex:1;">
          ${
            wizard.mode === 'single'
              ? 'Save My Mobility Status'
              : wizard.stepIndex === wizard.tests.length - 1
              ? 'Finish & View Results'
              : 'Save & Next Body Part →'
          }
        </button>
      </div>
    `;

    box.querySelectorAll('[data-pick-scale]').forEach((card) => {
      card.addEventListener('click', () => {
        wizard.picks[test.id] = Number(card.dataset.pickScale);
        triggerHaptic(20);
        renderWizardCurrentStep();
      });
    });

    const helperBtn = document.getElementById('btn-wiz-helper-timer');
    if (helperBtn) {
      let running = false;
      let tenths = 0;
      helperBtn.addEventListener('click', () => {
        if (running) {
          stopWizardHelperTimer();
          running = false;
          helperBtn.textContent = '⏱ Restart';
          return;
        }
        tenths = 0;
        running = true;
        helperBtn.textContent = 'Stop';
        wizard.helperTimerId = setInterval(() => {
          tenths += 1;
          const lbl = document.getElementById('wiz-timer-lbl');
          if (lbl) lbl.textContent = `${(tenths / 10).toFixed(1)}s`;
        }, 100);
      });
    }

    const backBtn = document.getElementById('btn-wiz-back');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        wizard.stepIndex -= 1;
        renderWizardCurrentStep();
      });
    }

    document.getElementById('btn-wiz-next').addEventListener('click', () => {
      commitSingleTestScale(test, wizard.picks[test.id]);
      if (wizard.mode === 'single') {
        appendOverallScoreSnapshot();
        document.getElementById('modal-test-runner').classList.remove('is-open');
        renderAssessmentsView();
        showToast(`Saved ${test.regionLabel}: Scale ${wizard.picks[test.id]}/5`);
      } else {
        wizard.stepIndex += 1;
        if (wizard.stepIndex >= wizard.tests.length) {
          appendOverallScoreSnapshot();
          renderAssessmentsView();
        }
        renderWizardCurrentStep();
      }
    });
  }

  function stopWizardHelperTimer() {
    if (wizard.helperTimerId) {
      clearInterval(wizard.helperTimerId);
      wizard.helperTimerId = null;
    }
  }

  function commitSingleTestScale(test, scaleNum) {
    const opt = test.scaleOptions.find((o) => o.scale === scaleNum) || test.scaleOptions[2];
    const now = Date.now();
    state.testLogs.unshift({
      id: `tst_${now}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: now,
      dateKey: getLocalDateKey(now),
      testId: test.id,
      testName: test.name,
      region: test.region,
      regionLabel: test.regionLabel,
      scale: opt.scale,
      rawValue: opt.scale,
      unit: '/ 5',
      level: opt.scale,
      levelLabel: opt.label
    });
    saveState();
    updateHeroMetrics();
  }

  function appendOverallScoreSnapshot() {
    const sc = computeOverallMobilityScore();
    if (sc !== null) {
      const now = Date.now();
      state.scoreSnapshots.push({
        timestamp: now,
        dateKey: getLocalDateKey(now),
        score: sc
      });
      saveState();
      updateHeroMetrics();
    }
  }

  function focusTightestRegionsInBuilder() {
    const latest = Object.values(getLatestTestsByRegion());
    if (latest.length === 0) {
      showToast('Take the 1–5 Mobility Scale Test first so we know your tightest areas!');
      switchTab('assess');
      return;
    }
    latest.sort((a, b) => normalizeScaleValue(a) - normalizeScaleValue(b));
    const lowest = latest.slice(0, Math.min(3, latest.length)).map((x) => x.region);
    state.prefs.builderRegions = lowest;
    saveState();
    renderSessionBuilder();
    showToast(`Focused session on your tightest regions`);
  }

  // -------------------- 4. PROGRESS & ANALYTICS VIEW --------------------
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
      cap.textContent = 'Take the 1–5 Visual Scale Test to plot your baseline score.';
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
        ? `Latest Index: ${last}/100 (${delta >= 0 ? '+' : ''}${delta} pts vs baseline)`
        : `Baseline Index recorded: ${last}/100 — re-test in 2–3 weeks!`;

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
    const latestTests = getLatestTestsByRegion();

    wrap.innerHTML = regions
      .map((reg) => {
        const cnt = counts[reg.id];
        const pct = Math.round((cnt / maxCnt) * 100);
        const regTest = latestTests[reg.id];
        const scaleNote = regTest ? ` · Scale ${normalizeScaleValue(regTest)}/5` : '';
        return `
        <div class="region-bar-row">
          <div class="region-bar-head">
            <span>${escapeHtml(reg.shortLabel)}${escapeHtml(scaleNote)}</span>
            <span style="font-family:var(--font-mono); color:var(--ink-muted);">${cnt} ${cnt === 1 ? 'drill' : 'drills'}</span>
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
          Your completed hands-free sessions, drills, repetitions, and 1–5 scale checkups will appear here.
        </div>
      `;
      return;
    }

    const feelLabels = { 1: 'Tight', 2: 'Stiff', 3: 'Good', 4: 'Open', 5: 'Fluid' };

    list.innerHTML = combined
      .slice(0, 45)
      .map((item) => {
        if (item.kind === 'test') {
          const sc = normalizeScaleValue(item);
          return `
          <div class="history-item">
            <div>
              <div class="history-item-title">
                <span class="level-pill level-${sc}" style="margin-right:6px;">Scale ${sc}/5</span>
                ${escapeHtml(item.testName)}
              </div>
              <div class="history-item-meta">
                ${escapeHtml(formatShortDate(item.timestamp))} · Status: ${escapeHtml(item.levelLabel)}
              </div>
            </div>
            <button type="button" class="delete-log-btn" data-del-kind="test" data-del-id="${item.id}" aria-label="Delete entry">✕</button>
          </div>
        `;
        }

        const noteTxt = item.note ? ` · ${item.note}` : '';
        return `
        <div class="history-item">
          <div>
            <div class="history-item-title">${escapeHtml(item.exerciseName)}</div>
            <div class="history-item-meta">
              ${escapeHtml(formatShortDate(item.timestamp))} · ${item.sets}×${item.reps} reps · ${item.durationSec}s · ${feelLabels[item.feel] || 'Open'}${escapeHtml(noteTxt)}
            </div>
          </div>
          <button type="button" class="delete-log-btn" data-del-kind="exercise" data-del-id="${item.id}" aria-label="Delete entry">✕</button>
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
      });
    });
  }

  // -------------------- Export / Import & PWA Install --------------------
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
        renderSessionBuilder();
        renderProgressView();
        showToast('Backup restored successfully');
      } catch (_) {
        showToast('Could not read backup file');
      }
    };
    reader.readAsText(file);
  }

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

  // -------------------- Wire Events & Boot --------------------
  function init() {
    populateAudioSelectors();
    applyPreferences();
    updateHeroMetrics();
    renderSessionBuilder();
    renderFlows();
    renderCategoryPills();
    renderExerciseCards();
    setupPwaInstall();

    // Navigation Tabs
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.target));
    });

    const hashTab = window.location.hash.replace('#', '');
    if (['session', 'exercises', 'assess', 'progress', 'settings'].includes(hashTab)) {
      switchTab(hashTab);
    }

    // Theme & Preferences
    document.getElementById('btn-toggle-theme').addEventListener('click', () => {
      state.prefs.theme = state.prefs.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applyPreferences();
    });

    document.getElementById('pref-sound').addEventListener('change', (e) => {
      state.prefs.sound = e.target.checked;
      saveState();
      if (state.prefs.sound) playChime('start');
    });

    document.getElementById('pref-vibrate').addEventListener('change', (e) => {
      state.prefs.vibrate = e.target.checked;
      saveState();
      if (state.prefs.vibrate) triggerHaptic(40);
    });

    document.getElementById('pref-music-vol').addEventListener('input', (e) => {
      state.prefs.musicVol = Number(e.target.value) / 100;
      document.getElementById('pref-music-vol-lbl').textContent = `${e.target.value}%`;
      MEDIA.MusicEngine.setVolume(state.prefs.musicVol);
      saveState();
    });

    // Voice & Music Selectors (both Builder & Live Player)
    ['builder-voice-select', 'player-voice-select'].forEach((id) => {
      document.getElementById(id).addEventListener('change', (e) => {
        state.prefs.voiceProfile = e.target.value;
        saveState();
        applyPreferences();
      });
    });

    ['builder-music-select', 'player-music-select'].forEach((id) => {
      document.getElementById(id).addEventListener('change', (e) => {
        state.prefs.musicStyle = e.target.value;
        saveState();
        applyPreferences();
        if (player.isOpen && player.stage !== 'complete') {
          if (state.prefs.musicStyle === 'off') MEDIA.MusicEngine.stop();
          else if (player.isRunning) MEDIA.MusicEngine.start(state.prefs.musicStyle, state.prefs.musicVol);
        } else if (isPreviewingMusic) {
          MEDIA.MusicEngine.setStyle(state.prefs.musicStyle);
        }
      });
    });

    document.getElementById('btn-preview-voice').addEventListener('click', () => {
      if (state.prefs.voiceProfile === 'off') {
        showToast('Select a voice option above first');
        return;
      }
      MEDIA.VoiceCoach.speak(
        'Welcome to MoveWell 48 plus. Keep your breathing calm and smooth—I will guide every transition hands-free.'
      );
    });

    document.getElementById('btn-preview-music').addEventListener('click', (e) => {
      const btn = e.currentTarget;
      if (isPreviewingMusic) {
        MEDIA.MusicEngine.stop();
        isPreviewingMusic = false;
        clearTimeout(musicPreviewTimeout);
        btn.textContent = '🎵 Preview Music';
        return;
      }
      if (state.prefs.musicStyle === 'off') {
        showToast('Select a music style above first');
        return;
      }
      isPreviewingMusic = true;
      MEDIA.MusicEngine.start(state.prefs.musicStyle, state.prefs.musicVol);
      btn.textContent = '⏹ Stop Preview';
      musicPreviewTimeout = setTimeout(() => {
        if (isPreviewingMusic && !player.isOpen) {
          MEDIA.MusicEngine.stop();
          isPreviewingMusic = false;
          btn.textContent = '🎵 Preview Music';
        }
      }, 9000);
    });

    // Session Builder Controls
    document.querySelectorAll('#builder-duration-chips .dur-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.prefs.builderMins = Number(btn.dataset.mins);
        saveState();
        renderSessionBuilder();
      });
    });

    document.getElementById('chk-include-warmup').addEventListener('change', (e) => {
      state.prefs.includeWarmup = e.target.checked;
      saveState();
      buildAndRenderPlanPreview();
    });

    document.getElementById('chk-include-teardown').addEventListener('change', (e) => {
      state.prefs.includeTeardown = e.target.checked;
      saveState();
      buildAndRenderPlanPreview();
    });

    document.getElementById('sel-rest-seconds').addEventListener('change', (e) => {
      state.prefs.restSeconds = Number(e.target.value) || 12;
      saveState();
      buildAndRenderPlanPreview();
    });

    document.getElementById('btn-shuffle-plan').addEventListener('click', () => {
      planShuffleSeed += 1;
      buildAndRenderPlanPreview();
      showToast('Shuffled exercises for your selected body parts');
    });

    document.getElementById('btn-pick-tightest').addEventListener('click', focusTightestRegionsInBuilder);

    document.getElementById('btn-launch-custom-session').addEventListener('click', () => {
      const title = document.getElementById('generated-plan-title').textContent;
      openHandsFreeSession(currentGeneratedPlan, title);
    });

    // Hands-Free Studio Player Controls
    document.getElementById('btn-close-player').addEventListener('click', closeHandsFreePlayer);

    document.getElementById('btn-toggle-cue-drawer').addEventListener('click', (e) => {
      const drawer = document.getElementById('player-cue-drawer');
      const other = document.getElementById('player-audio-drawer');
      const open = drawer.style.display === 'none';
      other.style.display = 'none';
      document.getElementById('btn-toggle-audio-drawer').classList.remove('is-active');
      drawer.style.display = open ? 'block' : 'none';
      e.currentTarget.classList.toggle('is-active', open);
    });

    document.getElementById('btn-toggle-audio-drawer').addEventListener('click', (e) => {
      const drawer = document.getElementById('player-audio-drawer');
      const other = document.getElementById('player-cue-drawer');
      const open = drawer.style.display === 'none';
      other.style.display = 'none';
      document.getElementById('btn-toggle-cue-drawer').classList.remove('is-active');
      drawer.style.display = open ? 'block' : 'none';
      e.currentTarget.classList.toggle('is-active', open);
    });

    document.getElementById('btn-player-toggle').addEventListener('click', () => {
      player.isRunning = !player.isRunning;
      if (!player.isRunning) {
        MEDIA.VoiceCoach.stop();
        MEDIA.MusicEngine.stop();
      } else {
        MEDIA.MusicEngine.start(state.prefs.musicStyle, state.prefs.musicVol);
      }
      renderPlayerStageUI();
    });

    document.getElementById('btn-player-prev').addEventListener('click', () => {
      if (player.queueIndex > 0) {
        startExercisePrepStage(player.queueIndex - 1, false);
      } else {
        startExercisePrepStage(0, true);
      }
    });

    document.getElementById('btn-player-skip').addEventListener('click', () => {
      // Advance immediately to next logical stage
      player.remainingSec = 0;
      const wasRunning = player.isRunning;
      player.isRunning = true;
      tickHandsFreeEngine();
      if (!wasRunning && player.stage !== 'complete') player.isRunning = false;
    });

    document.querySelectorAll('#player-feel-selector .feel-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chosenFeel = Number(btn.dataset.feel);
        syncFeelButtons('player-feel-selector', chosenFeel);
        state.exerciseLogs.forEach((entry) => {
          if (player.loggedIdsThisSession.includes(entry.id)) {
            entry.feel = chosenFeel;
          }
        });
        saveState();
        showToast('Updated joint feel for completed session');
      });
    });

    document.getElementById('btn-finish-session-close').addEventListener('click', () => {
      closeHandsFreePlayer();
      switchTab('progress');
    });

    // Body Region Map & Search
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

    document.getElementById('exercise-search-input').addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderExerciseCards();
    });

    // Quick Log Form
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
      const now = Date.now();
      const sets = Number(document.getElementById('ql-sets').value) || 1;
      const reps = Number(document.getElementById('ql-reps').value) || 0;
      state.exerciseLogs.unshift({
        id: `ex_${now}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: now,
        dateKey: getLocalDateKey(now),
        exerciseId: quickLogExercise.id,
        exerciseName: quickLogExercise.name,
        region: quickLogExercise.region,
        regionLabel: quickLogExercise.regionLabel,
        sets,
        reps,
        totalReps: sets * reps,
        durationSec: Number(document.getElementById('ql-seconds').value) || 30,
        feel: quickLogFeel,
        note: (document.getElementById('ql-note').value || '').trim()
      });
      saveState();
      updateHeroMetrics();
      renderExerciseCards();
      document.getElementById('modal-quicklog').classList.remove('is-open');
      showToast(`Logged ${quickLogExercise.name}`);
    });

    // Scale Mobility Checkup Modal Controls
    document.getElementById('btn-start-full-checkup').addEventListener('click', () => {
      openScaleTestWizard(null);
    });
    document.getElementById('btn-build-from-test').addEventListener('click', () => {
      focusTightestRegionsInBuilder();
      switchTab('session');
    });
    document.getElementById('btn-close-test-modal').addEventListener('click', () => {
      stopWizardHelperTimer();
      document.getElementById('modal-test-runner').classList.remove('is-open');
    });

    // Backdrop dismiss
    ['modal-player', 'modal-quicklog', 'modal-test-runner'].forEach((id) => {
      const backdrop = document.getElementById(id);
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          if (id === 'modal-player') closeHandsFreePlayer();
          else if (id === 'modal-test-runner') {
            stopWizardHelperTimer();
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
