/* ==========================================================================
   MoveWell 48+ — Main PWA Controller (v4 Studio Integration)
   Wires all 4 approved Studio Engines into the 5-tab Android-installable PWA:
   1. TrainerAnimationEngine (60 FPS 3D WebGL male athlete + pre-baked cards)
   2. StudioMusicEngine (3 studio loops + -11.7 dB broadcast auto-ducking)
   3. NeuralVoiceEngine (Andrew, Emma, Ryan Neural HD MP3 coach packs)
   4. VisualMobilityTestsEngine (4 objective 3D posture-card visual tests)
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'movewell_48_state_v2';
  const LEGACY_KEY = 'movewell_48_state_v1';
  const DATA = window.MOVEWELL_DATA;

  const ALL_BODY_IDS = ['neck', 'shoulders', 'spine', 'hips', 'knees', 'ankles'];
  const OBJECTIVE_TEST_IDS = ['forward-fold', 'squat-depth', 'shoulder-reach', 'ankle-wall'];
  const SCALE_TO_POINTS = { 1: 25, 2: 48, 3: 68, 4: 86, 5: 100 };

  const VISUAL_TEST_META = {
    'forward-fold': {
      primaryRegion: 'knees',
      regions: ['knees', 'spine'],
      shortName: 'Forward Fold',
      regionLabel: 'Hamstrings · Lower Back'
    },
    'squat-depth': {
      primaryRegion: 'hips',
      regions: ['hips', 'knees'],
      shortName: 'Squat Depth',
      regionLabel: 'Hips · Knees · Ankles'
    },
    'shoulder-reach': {
      primaryRegion: 'shoulders',
      regions: ['shoulders', 'neck'],
      shortName: 'Shoulder Reach',
      regionLabel: 'Shoulders · Thoracic'
    },
    'ankle-wall': {
      primaryRegion: 'ankles',
      regions: ['ankles'],
      shortName: 'Ankle Wall',
      regionLabel: 'Ankles · Calves'
    }
  };

  const VOICE_MIGRATION = {
    calm: 'andrew',
    gentle: 'emma',
    energetic: 'ryan'
  };

  const MUSIC_MIGRATION = {
    motivating: 'sunrise-chillhouse',
    pulse: 'lofi-flow',
    ambient: 'ambient-recovery'
  };

  const VALID_VOICES = ['andrew', 'emma', 'ryan', 'off'];
  const VALID_MUSIC = ['sunrise-chillhouse', 'lofi-flow', 'ambient-recovery', 'off'];

  const CAMERA_CYCLE = [
    { id: 'studio', label: '3/4' },
    { id: 'side', label: 'Side' },
    { id: 'front', label: 'Front' },
    { id: 'orbit', label: '360°' }
  ];

  const SPEED_CYCLE = [
    { val: 1.0, label: '1×' },
    { val: 1.25, label: '1.25×' },
    { val: 0.75, label: '0.75×' }
  ];

  const defaultState = {
    exerciseLogs: [],
    testLogs: [],
    scoreSnapshots: [],
    prefs: {
      theme: 'light',
      sound: true,
      vibrate: true,
      voiceProfile: 'andrew',
      musicStyle: 'sunrise-chillhouse',
      musicVol: 0.55,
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
  let activeVisualTestId = 'forward-fold';
  let isPreviewingMusic = false;
  let musicPreviewTimeout = null;
  let cardGuideSeq = 0;

  // -------------------- 4 Studio Engines --------------------
  const musicEngine = new window.StudioMusicEngine({
    initialTrack:
      state.prefs.musicStyle === 'off' ? 'sunrise-chillhouse' : state.prefs.musicStyle,
    volume: state.prefs.musicVol
  });

  const voiceEngine = new window.NeuralVoiceEngine({
    initialCoach:
      state.prefs.voiceProfile === 'off' ? 'andrew' : state.prefs.voiceProfile,
    enabled: state.prefs.voiceProfile !== 'off',
    musicEngine,
    onSpeakingChange: handleVoiceSpeakingChange
  });

  const visualTestsEngine = new window.VisualMobilityTestsEngine({
    initialTest: activeVisualTestId,
    onSelectionChange: handleVisualTestSelection
  });

  // Single lazy-created WebGL TrainerAnimationEngine for #modal-player
  let studioTrainer = null;
  let cameraCycleIdx = 0;
  let speedCycleIdx = 0;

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
    tenSecSpoken: false,
    countdownSpoken: false,
    isRunning: false,
    intervalId: null,
    loggedIdsThisSession: [],
    totalCompletedMoves: 0,
    totalActiveSecLogged: 0
  };

  // Quick-log modal state
  let quickLogExercise = null;
  let quickLogFeel = 3;

  let wakeLockSentinel = null;
  let deferredInstallPrompt = null;

  // -------------------- State Persistence & Migration --------------------
  function migratePrefs(rawPrefs) {
    const merged = Object.assign({}, defaultState.prefs, rawPrefs || {});

    if (VOICE_MIGRATION[merged.voiceProfile]) {
      merged.voiceProfile = VOICE_MIGRATION[merged.voiceProfile];
    }
    if (!VALID_VOICES.includes(merged.voiceProfile)) {
      merged.voiceProfile = defaultState.prefs.voiceProfile;
    }

    if (MUSIC_MIGRATION[merged.musicStyle]) {
      merged.musicStyle = MUSIC_MIGRATION[merged.musicStyle];
    }
    if (!VALID_MUSIC.includes(merged.musicStyle)) {
      merged.musicStyle = defaultState.prefs.musicStyle;
    }

    if (typeof merged.musicVol !== 'number' || Number.isNaN(merged.musicVol)) {
      merged.musicVol = defaultState.prefs.musicVol;
    }
    merged.musicVol = Math.max(0.05, Math.min(1, merged.musicVol));

    if (!Array.isArray(merged.builderRegions) || merged.builderRegions.length === 0) {
      merged.builderRegions = [...ALL_BODY_IDS];
    }
    return merged;
  }

  function loadState() {
    try {
      let raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) raw = localStorage.getItem(LEGACY_KEY);
      if (!raw) return cloneObj(defaultState);
      const parsed = JSON.parse(raw);
      return {
        exerciseLogs: Array.isArray(parsed.exerciseLogs) ? parsed.exerciseLogs : [],
        testLogs: Array.isArray(parsed.testLogs) ? parsed.testLogs : [],
        scoreSnapshots: Array.isArray(parsed.scoreSnapshots) ? parsed.scoreSnapshots : [],
        prefs: migratePrefs(parsed.prefs)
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
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  }

  function formatShortDate(ts) {
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  // -------------------- Studio Chimes, Haptics & Wake Lock --------------------
  function playChime(kind) {
    if (!state.prefs.sound) return;
    try {
      const mapped = kind === 'countdown' ? 'tick' : kind;
      musicEngine.playCueChime(mapped);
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

  function handleVoiceSpeakingChange(evt) {
    const badge = document.getElementById('player-coach-badge');
    const sub = document.getElementById('player-voice-subtitle');
    if (badge) {
      badge.classList.toggle('is-speaking', !!evt.isSpeaking);
    }
    if (sub && evt.transcript) {
      sub.textContent = evt.isSpeaking
        ? `"${evt.transcript}"`
        : evt.transcript;
    }
  }

  // -------------------- Preferences, Voice & Music Sync --------------------
  function populateAudioSelectors() {
    const voiceOptions = [
      ...voiceEngine.coaches.map((c) => ({
        id: c.id,
        label: `${c.name} (${c.accent})`
      })),
      { id: 'off', label: 'Voice Off (Chimes Only)' }
    ];

    ['builder-voice-select', 'player-voice-select'].forEach((id) => {
      const sel = document.getElementById(id);
      if (!sel) return;
      sel.innerHTML = voiceOptions
        .map((p) => `<option value="${p.id}">${escapeHtml(p.label)}</option>`)
        .join('');
      sel.value = state.prefs.voiceProfile;
    });

    const musicOptions = [
      ...musicEngine.tracks.map((t) => ({
        id: t.id,
        label: `${t.name} (${t.bpm} BPM)`
      })),
      { id: 'off', label: 'Music Off' }
    ];

    ['builder-music-select', 'player-music-select'].forEach((id) => {
      const sel = document.getElementById(id);
      if (!sel) return;
      sel.innerHTML = musicOptions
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

    voiceEngine.setCoach(state.prefs.voiceProfile);
    musicEngine.setVolume(state.prefs.musicVol);
    if (state.prefs.musicStyle !== 'off') {
      musicEngine.currentTrackId = state.prefs.musicStyle;
    }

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

  // -------------------- Score & Objective Milestone Calculations --------------------
  function normalizeScaleValue(logEntry) {
    if (typeof logEntry.scale === 'number') return logEntry.scale;
    if (typeof logEntry.level === 'number') {
      return Math.min(5, Math.max(1, logEntry.level));
    }
    return 3;
  }

  function isObjectiveVisualTestLog(log) {
    return !!log && OBJECTIVE_TEST_IDS.includes(log.testId);
  }

  function getLatestVisualTestsByTestId() {
    const map = {};
    state.testLogs.forEach((log) => {
      if (!isObjectiveVisualTestLog(log)) return;
      if (!map[log.testId] || log.timestamp > map[log.testId].timestamp) {
        map[log.testId] = log;
      }
    });
    return map;
  }

  function getFirstVisualTestsByTestId() {
    const map = {};
    state.testLogs.forEach((log) => {
      if (!isObjectiveVisualTestLog(log)) return;
      if (!map[log.testId] || log.timestamp < map[log.testId].timestamp) {
        map[log.testId] = log;
      }
    });
    return map;
  }

  function getLatestTestsByRegion() {
    const map = {};
    // 1. Seed with any legacy region test logs
    state.testLogs.forEach((log) => {
      if (isObjectiveVisualTestLog(log)) return;
      if (!log.region) return;
      if (!map[log.region] || log.timestamp > map[log.region].timestamp) {
        map[log.region] = log;
      }
    });

    // 2. Overlay objective visual tests across all 6 body regions
    const latestObj = getLatestVisualTestsByTestId();
    Object.values(latestObj).forEach((log) => {
      const meta = VISUAL_TEST_META[log.testId];
      if (!meta) return;
      meta.regions.forEach((regId) => {
        const existing = map[regId];
        if (!existing || !isObjectiveVisualTestLog(existing)) {
          map[regId] = log;
        } else {
          // If two objective tests inform the same region (e.g. knees), highlight the tighter milestone
          if (normalizeScaleValue(log) < normalizeScaleValue(existing)) {
            map[regId] = log;
          }
        }
      });
    });

    return map;
  }

  function computeOverallMobilityScore() {
    const latestObj = Object.values(getLatestVisualTestsByTestId());
    const entries = latestObj.length > 0 ? latestObj : Object.values(getLatestTestsByRegion());
    if (entries.length === 0) return null;

    const sum = entries.reduce((acc, item) => {
      const sc = normalizeScaleValue(item);
      return acc + (SCALE_TO_POINTS[sc] || 68);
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

    const streakEl = document.getElementById('hero-metric-streak');
    const minsEl = document.getElementById('hero-metric-week-mins');
    const scoreEl = document.getElementById('hero-metric-score');
    if (streakEl) streakEl.textContent = `${streak}d`;
    if (minsEl) minsEl.textContent = `${Math.round(weekSecs / 60)}m`;
    if (scoreEl) scoreEl.textContent = score !== null ? `${score}` : '--';
  }

  // -------------------- 1. CUSTOM TRAINING SESSION BUILDER --------------------
  function renderSessionBuilder() {
    document.querySelectorAll('#builder-duration-chips .dur-chip').forEach((btn) => {
      btn.classList.toggle(
        'is-active',
        Number(btn.dataset.mins) === Number(state.prefs.builderMins)
      );
    });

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
    const regions = state.prefs.builderRegions.length
      ? state.prefs.builderRegions
      : ALL_BODY_IDS;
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
      const matchingTd = DATA.teardowns.filter((t) =>
        t.targets.some((r) => regions.includes(r))
      );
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

    // Prioritize tighter regions based on latest objective visual test milestones
    const latestTests = getLatestTestsByRegion();
    const sortedRegions = [...regions].sort((a, b) => {
      const scoreA = latestTests[a] ? normalizeScaleValue(latestTests[a]) : 3.2;
      const scoreB = latestTests[b] ? normalizeScaleValue(latestTests[b]) : 3.2;
      return scoreA - scoreB;
    });

    const buckets = sortedRegions.map((reg) => {
      const list = DATA.exercises.filter((e) => e.region === reg);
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

    const totalRestForMain = chosenMain.length * restSec;
    const totalSidesUnits = chosenMain.reduce((acc, ex) => acc + (ex.unilateral ? 2.15 : 1), 0);
    const rawUnitSec = Math.round(
      (mainBudgetSec - totalRestForMain) / Math.max(1, totalSidesUnits)
    );
    const unitSec = Math.max(22, Math.min(55, rawUnitSec));

    const mainItems = chosenMain.map((ex) => ({
      ...ex,
      workSec: ex.unilateral ? unitSec : Math.min(60, Math.round(unitSec * 1.25))
    }));

    currentGeneratedPlan = [...warmupItems, ...mainItems, ...teardownItems];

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

  // -------------------- 2. HANDS-FREE 3D STUDIO PLAYER --------------------
  function ensureStudioTrainer(initialExerciseId) {
    const stageEl = document.getElementById('player-anim-box');
    if (!stageEl) return null;

    if (!studioTrainer) {
      studioTrainer = new window.TrainerAnimationEngine(stageEl, {
        glbUrl: './models/coach-male.glb?v=2',
        initialExercise: initialExerciseId || 'seated-neck-stretch',
        onCueChange: (cue) => {
          const cueTxt = document.getElementById('player-stage-cue-txt');
          if (cueTxt && cue) cueTxt.textContent = cue;
        }
      });
      window.__movewellStudioTrainer = studioTrainer;
      studioTrainer.whenReady(() => {
        if (player.isOpen) {
          studioTrainer.resize();
          const curItem = player.queue[player.queueIndex];
          if (curItem) studioTrainer.setExercise(curItem.id);
        }
      });
    } else {
      studioTrainer.setTabActive(true);
      studioTrainer.setPaused(false);
      studioTrainer.setExercise(initialExerciseId || 'seated-neck-stretch');
      requestAnimationFrame(() => studioTrainer.resize());
    }

    syncStudioPlayerControlButtons();
    return studioTrainer;
  }

  function syncStudioPlayerControlButtons() {
    const camBtn = document.getElementById('btn-player-cam');
    const spdBtn = document.getElementById('btn-player-speed');
    const focBtn = document.getElementById('btn-player-focus');
    if (camBtn) camBtn.textContent = CAMERA_CYCLE[cameraCycleIdx].label;
    if (spdBtn) spdBtn.textContent = SPEED_CYCLE[speedCycleIdx].label;
    if (focBtn && studioTrainer) {
      focBtn.classList.toggle('is-active', !!studioTrainer.showMuscleHighlight);
    }
  }

  function stopMusicPreviewIfRunning() {
    if (isPreviewingMusic) {
      isPreviewingMusic = false;
      clearTimeout(musicPreviewTimeout);
      const previewBtn = document.getElementById('btn-preview-music');
      if (previewBtn) previewBtn.textContent = '🎵 Preview Music';
    }
  }

  function openHandsFreeSession(planQueue, title) {
    if (!Array.isArray(planQueue) || planQueue.length === 0) return;

    stopHandsFreeLoop();
    stopMusicPreviewIfRunning();
    cardGuideSeq++;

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

    // Close any open popovers
    const cueDrawer = document.getElementById('player-cue-drawer');
    const audioDrawer = document.getElementById('player-audio-drawer');
    if (cueDrawer) cueDrawer.style.display = 'none';
    if (audioDrawer) audioDrawer.style.display = 'none';
    const cueBtn = document.getElementById('btn-toggle-cue-drawer');
    const audBtn = document.getElementById('btn-toggle-audio-drawer');
    if (cueBtn) cueBtn.classList.remove('is-active');
    if (audBtn) audBtn.classList.remove('is-active');

    document.getElementById('player-active-view').style.display = 'flex';
    document.getElementById('player-complete-view').style.display = 'none';
    document.getElementById('modal-player').classList.add('is-open');

    // Mount / wake single live 3D Studio Trainer
    ensureStudioTrainer(player.queue[0].id);

    requestWakeLock();
    if (state.prefs.musicStyle !== 'off') {
      musicEngine.setVolume(state.prefs.musicVol);
      musicEngine.play(state.prefs.musicStyle);
    } else {
      musicEngine.stop();
    }

    startExercisePrepStage(0, true);
  }

  function startExercisePrepStage(idx, isFirstOfSession) {
    clearInterval(player.intervalId);
    player.queueIndex = idx;
    const item = player.queue[idx];
    if (!item) return;

    player.stage = 'prep';
    player.stageTotalSec = isFirstOfSession ? Math.max(9, player.restSec) : player.restSec;
    player.remainingSec = player.stageTotalSec;
    player.halfwaySpoken = false;
    player.tenSecSpoken = false;
    player.countdownSpoken = false;
    player.isRunning = true;

    if (studioTrainer) {
      studioTrainer.setExercise(item.id);
      studioTrainer.setPaused(false);
    }

    // Preload current + upcoming drill neural MP3 clips
    voiceEngine.preloadExerciseClips(item.id);
    if (player.queue[idx + 1]) {
      voiceEngine.preloadExerciseClips(player.queue[idx + 1].id);
    }

    renderPlayerStageUI();

    if (state.prefs.voiceProfile !== 'off') {
      voiceEngine.speakClip(`setup-${item.id}`);
    } else {
      const sub = document.getElementById('player-voice-subtitle');
      if (sub) sub.textContent = item.steps[0] || 'Get into position.';
    }

    player.intervalId = setInterval(tickHandsFreeEngine, 1000);
  }

  function enterWorkStage(sideMode) {
    const item = player.queue[player.queueIndex];
    if (!item) return;

    player.stage = sideMode; // 'work_left' | 'work_right' | 'work_both'
    player.stageTotalSec = item.workSec;
    player.remainingSec = item.workSec;
    player.halfwaySpoken = false;
    player.tenSecSpoken = false;

    playChime('start');
    triggerHaptic(45);
    renderPlayerStageUI();

    if (state.prefs.voiceProfile !== 'off') {
      const startClip =
        sideMode === 'work_left'
          ? 'begin-left'
          : sideMode === 'work_right'
          ? 'begin-right'
          : 'begin-both';
      voiceEngine.speakClip(startClip);
    }
  }

  function enterSideSwitchStage() {
    player.stage = 'switch_side';
    player.stageTotalSec = 6;
    player.remainingSec = 6;
    player.countdownSpoken = false;

    playChime('switch');
    triggerHaptic([60, 50, 60]);
    renderPlayerStageUI();

    if (state.prefs.voiceProfile !== 'off') {
      voiceEngine.speakClip('switch-sides');
    }
  }

  function tickHandsFreeEngine() {
    if (!player.isRunning) return;
    const item = player.queue[player.queueIndex];
    if (!item) return;

    if (player.remainingSec > 0) {
      player.remainingSec -= 1;

      const isWork =
        player.stage === 'work_left' ||
        player.stage === 'work_right' ||
        player.stage === 'work_both';

      // Prep 3-2-1 Neural Voice Countdown or Chime ticks
      if (player.stage === 'prep' && player.remainingSec === 3 && !player.countdownSpoken) {
        player.countdownSpoken = true;
        if (state.prefs.voiceProfile !== 'off') {
          voiceEngine.speakClip('countdown-321');
        } else {
          playChime('countdown');
        }
      } else if (player.remainingSec > 0 && player.remainingSec <= 3 && player.stage !== 'prep') {
        playChime('countdown');
      } else if (player.stage === 'prep' && player.remainingSec > 0 && player.remainingSec <= 2 && state.prefs.voiceProfile === 'off') {
        playChime('countdown');
      }

      // Mid-exercise Neural Form Cue (spoken smoothly once during active hold)
      if (
        isWork &&
        !player.halfwaySpoken &&
        player.stageTotalSec >= 18 &&
        player.remainingSec === Math.floor(player.stageTotalSec * 0.62)
      ) {
        player.halfwaySpoken = true;
        if (state.prefs.voiceProfile !== 'off') {
          voiceEngine.speakClip(`form-${item.id}`);
        }
      }

      // Final 10 seconds neural encouragement cue on longer holds
      if (
        isWork &&
        !player.tenSecSpoken &&
        player.stageTotalSec >= 26 &&
        player.remainingSec === 10
      ) {
        player.tenSecSpoken = true;
        if (state.prefs.voiceProfile !== 'off' && !voiceEngine.isSpeaking) {
          voiceEngine.speakClip('ten-seconds');
        }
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

    if (studioTrainer) {
      studioTrainer.setPaused(true);
      studioTrainer.setTabActive(false);
    }

    playChime('complete');
    triggerHaptic([90, 60, 90, 60, 140]);
    musicEngine.stop();
    releaseWakeLock();

    if (state.prefs.voiceProfile !== 'off') {
      voiceEngine.speakClip('session-complete');
    }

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
      `${item.phaseLabel.toUpperCase()} · ${player.queueIndex + 1}/${player.queue.length}`;

    const pill = document.getElementById('player-side-pill');
    const titleEl = document.getElementById('player-title');
    const cueEl = document.getElementById('player-cue-text');
    const shortCueEl = document.getElementById('player-live-short-cue');

    if (player.stage === 'prep') {
      pill.textContent = `NEXT: ${item.name}`;
      titleEl.textContent = 'GET READY!';
      shortCueEl.textContent = item.steps[0]
        ? item.steps[0].slice(0, 48) + '…'
        : 'Get in position';
      cueEl.innerHTML = `<strong>${escapeHtml(item.name)}:</strong> ${escapeHtml(
        item.steps[0] || ''
      )}<br/><span style="font-size:0.78rem; color:#5A626A;">Tip: ${escapeHtml(
        item.modification
      )}</span>`;
    } else if (player.stage === 'work_left') {
      pill.textContent = 'ACTIVE · LEFT SIDE';
      titleEl.textContent = item.name;
      shortCueEl.textContent = 'Left side · breathe steady';
      cueEl.innerHTML = `<strong>Left Side:</strong> ${escapeHtml(
        item.steps[1] || item.steps[0]
      )}`;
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
      cueEl.innerHTML = `<strong>Form Cue:</strong> ${escapeHtml(
        item.steps[1] || item.steps[0]
      )}<br/><span style="font-size:0.78rem; color:#5A626A;">Safety: ${escapeHtml(
        item.safetyCue
      )}</span>`;
    }

    // Segmented progress dashes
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

    // Highlight active anatomical body-system badge
    const reg = item.region;
    const lowerEl = document.getElementById('anat-badge-lower');
    const coreEl = document.getElementById('anat-badge-core');
    const upperEl = document.getElementById('anat-badge-upper');
    if (lowerEl)
      lowerEl.classList.toggle('is-highlighted', ['hips', 'knees', 'ankles'].includes(reg));
    if (coreEl) coreEl.classList.toggle('is-highlighted', ['spine', 'hips'].includes(reg));
    if (upperEl)
      upperEl.classList.toggle('is-highlighted', ['neck', 'shoulders'].includes(reg));

    // Big countdown clock & elapsed total
    const mins = Math.floor(player.remainingSec / 60);
    const secs = player.remainingSec % 60;
    document.getElementById('player-timer-digits').textContent = `${String(mins).padStart(
      2,
      '0'
    )}:${String(secs).padStart(2, '0')}`;

    const elapsedCurrent = Math.max(0, player.stageTotalSec - player.remainingSec);
    const totElapsed =
      player.totalActiveSecLogged + (player.stage.startsWith('work') ? elapsedCurrent : 0);
    const elMins = Math.floor(totElapsed / 60);
    const elSecs = totElapsed % 60;
    const elSpan = document.getElementById('player-elapsed-total');
    if (elSpan) {
      elSpan.textContent = `${String(elMins).padStart(2, '0')}:${String(elSecs).padStart(
        2,
        '0'
      )}`;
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
    voiceEngine.stop();
    musicEngine.stop();
    if (studioTrainer) {
      studioTrainer.setPaused(true);
    }
    releaseWakeLock();
  }

  function closeHandsFreePlayer() {
    stopHandsFreeLoop();
    player.isOpen = false;
    if (studioTrainer) {
      studioTrainer.setTabActive(false);
    }
    document.getElementById('modal-player').classList.remove('is-open');
    renderExerciseCards();
  }

  // -------------------- Preset Flows & 3D Exercise Library --------------------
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
          .map((e) => ({
            ...e,
            phase: 'main',
            phaseLabel: 'Guided Flow',
            workSec: e.holdSeconds || 30
          }));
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
    if (resetBtn)
      resetBtn.style.display = activeRegionFilter === 'all' ? 'none' : 'inline-flex';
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
        const isDoneToday = doneTodayIds.has(ex.id);
        return `
        <article class="exercise-card" id="card-${ex.id}">
          <div>
            <!-- Pre-baked 3D Studio Male Trainer Card + Neural Voice Button -->
            <div class="ex-anim-stage">
              <img class="ex-3d-thumb" src="./images/exercises/${ex.id}.jpg?v=4" alt="3D trainer demonstration of ${escapeHtml(ex.name)}" loading="lazy" width="480" height="360" />
              <span class="ex-3d-pill">3D Studio</span>
              <button type="button" class="ex-audio-chip" data-speak-id="${ex.id}" aria-label="Listen to Neural HD voice guide for ${escapeHtml(ex.name)}">
                🔊 Neural Guide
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
              ▶ 3D Hands-Free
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
      btn.addEventListener('click', async () => {
        const ex = DATA.exercises.find((e) => e.id === btn.dataset.speakId);
        if (!ex) return;
        if (state.prefs.voiceProfile === 'off') {
          state.prefs.voiceProfile = 'andrew';
          saveState();
          applyPreferences();
        }
        const mySeq = ++cardGuideSeq;
        showToast(`Neural Coach: ${ex.name}`);
        const ok = await voiceEngine.speakClip(`setup-${ex.id}`);
        if (ok && mySeq === cardGuideSeq && !player.isOpen) {
          await voiceEngine.speakClip(`form-${ex.id}`);
        }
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
            [
              {
                ...ex,
                phase: 'main',
                phaseLabel: ex.regionLabel,
                workSec: ex.holdSeconds || 30
              }
            ],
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

  // -------------------- 3. OBJECTIVE 3D VISUAL MOBILITY TESTS --------------------
  function commitVisualTestLog(test, level, milestone) {
    const meta = VISUAL_TEST_META[test.id] || {
      primaryRegion: 'hips',
      regions: ['hips'],
      regionLabel: test.region
    };
    const now = Date.now();
    const todayKey = getLocalDateKey(now);

    // Replace same-day log for the same objective test if updated within 2 minutes to avoid spam
    const recentIdx = state.testLogs.findIndex(
      (l) => l.testId === test.id && l.dateKey === todayKey && now - l.timestamp < 120000
    );

    const entry = {
      id: `vtest_${now}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: now,
      dateKey: todayKey,
      testId: test.id,
      testName: test.title,
      region: meta.primaryRegion,
      regions: meta.regions,
      regionLabel: meta.regionLabel,
      scale: level,
      rawValue: level,
      unit: '/ 5',
      level,
      levelLabel: milestone ? milestone.badge : `Milestone ${level}`,
      landmark: milestone ? milestone.landmark : ''
    };

    if (recentIdx >= 0) {
      state.testLogs[recentIdx] = entry;
    } else {
      state.testLogs.unshift(entry);
    }

    saveState();
    updateHeroMetrics();
  }

  function upsertScoreSnapshot(forceNew = false) {
    const sc = computeOverallMobilityScore();
    if (sc === null) return null;
    const now = Date.now();
    const todayKey = getLocalDateKey(now);
    const last = state.scoreSnapshots[state.scoreSnapshots.length - 1];

    if (!forceNew && last && last.dateKey === todayKey) {
      last.timestamp = now;
      last.score = sc;
    } else {
      state.scoreSnapshots.push({
        timestamp: now,
        dateKey: todayKey,
        score: sc
      });
    }
    saveState();
    updateHeroMetrics();
    return sc;
  }

  function handleVisualTestSelection({ test, level, milestone }) {
    triggerHaptic(24);
    commitVisualTestLog(test, level, milestone);
    upsertScoreSnapshot(false);
    renderAssessmentsHeaderAndSummary();
    showToast(`Saved ${test.title}: ${level}/5 · ${milestone.badge}`);
  }

  function renderAssessmentsHeaderAndSummary() {
    const latestObj = getLatestVisualTestsByTestId();
    const firstObj = getFirstVisualTestsByTestId();
    const loggedCount = Object.keys(latestObj).length;
    const score = computeOverallMobilityScore();

    const scoreNumEl = document.getElementById('overall-score-number');
    const scoreArcEl = document.getElementById('overall-score-arc');
    const badgeEl = document.getElementById('overall-tier-badge');
    const adviceEl = document.getElementById('overall-score-advice');

    const circumference = 282.7;
    if (score === null) {
      if (scoreNumEl) scoreNumEl.textContent = '--';
      if (scoreArcEl) scoreArcEl.style.strokeDashoffset = String(circumference);
      if (badgeEl) badgeEl.textContent = '0 of 4 Tests Logged';
    } else {
      if (scoreNumEl) scoreNumEl.textContent = String(score);
      if (scoreArcEl)
        scoreArcEl.style.strokeDashoffset = String(circumference * (1 - score / 100));
      const tierTxt =
        score >= 85
          ? 'Supple 48+ Range'
          : score >= 70
          ? 'Healthy 48+ Mobility'
          : score >= 50
          ? 'Developing Range'
          : 'Priority Stiffness Focus';
      if (badgeEl) badgeEl.textContent = `${tierTxt} (${loggedCount}/4 visual tests)`;

      const objEntries = Object.values(latestObj).sort(
        (a, b) => normalizeScaleValue(a) - normalizeScaleValue(b)
      );
      const weakest = objEntries[0];
      if (adviceEl) {
        if (weakest && normalizeScaleValue(weakest) <= 3) {
          adviceEl.textContent = `Tightest objective landmark: ${weakest.testName} (${normalizeScaleValue(
            weakest
          )}/5 · ${weakest.levelLabel}). Tap "Prepare Session for Tightest" to target those joints automatically.`;
        } else if (loggedCount < 4) {
          adviceEl.textContent = `Logged ${loggedCount} of 4 visual tests. Tap the remaining test tabs below to complete your full objective baseline.`;
        } else {
          adviceEl.textContent = `All 4 objective 3D posture tests logged! Re-test every 2–3 weeks to see concrete physical landmark gains.`;
        }
      }
    }

    // 4 Objective Test Category Switcher Buttons
    const catsEl = document.getElementById('app-vtest-cats');
    if (catsEl) {
      catsEl.innerHTML = visualTestsEngine.tests
        .map((t) => {
          const meta = VISUAL_TEST_META[t.id];
          const latest = latestObj[t.id];
          const first = firstObj[t.id];
          const isActive = t.id === activeVisualTestId;
          let statusTxt = 'Not logged yet';
          let deltaHtml = '';
          if (latest) {
            const lv = normalizeScaleValue(latest);
            statusTxt = `Level ${lv}/5 · ${latest.levelLabel}`;
            if (first && first.id !== latest.id) {
              const diff = lv - normalizeScaleValue(first);
              if (diff > 0) {
                deltaHtml = `<span class="done-today-tag" style="margin-left:4px;">↑ +${diff}</span>`;
              }
            }
          }
          return `
          <button type="button" role="tab" aria-selected="${isActive}"
            class="vtest-cat-btn ${isActive ? 'is-active' : ''}"
            data-vtest-tab="${t.id}">
            <span class="vtest-cat-name">${escapeHtml(meta ? meta.shortName : t.title)}</span>
            <span class="vtest-cat-meta">${escapeHtml(statusTxt)}${deltaHtml}</span>
          </button>
        `;
        })
        .join('');

      catsEl.querySelectorAll('[data-vtest-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeVisualTestId = btn.dataset.vtestTab;
          renderAssessmentsView();
        });
      });
    }

    // Objective Baseline Summary Rows
    const summaryEl = document.getElementById('app-vtest-summary-rows');
    if (summaryEl) {
      summaryEl.innerHTML = visualTestsEngine.tests
        .map((t) => {
          const meta = VISUAL_TEST_META[t.id];
          const latest = latestObj[t.id];
          const lv = latest ? normalizeScaleValue(latest) : 0;
          const badgeHtml = latest
            ? `<span class="level-pill level-${lv}">${lv}/5 · ${escapeHtml(latest.levelLabel)}</span>`
            : `<span class="level-pill level-untested">Tap to pick</span>`;
          const subTxt = latest
            ? `${latest.landmark || latest.levelLabel} · ${formatShortDate(latest.timestamp)}`
            : t.region;

          return `
          <div class="vtest-summary-row" data-jump-vtest="${t.id}" style="cursor:pointer;">
            <div>
              <div class="vtest-summary-title">${escapeHtml(t.title)}</div>
              <div class="vtest-summary-sub">${escapeHtml(subTxt)}</div>
            </div>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; justify-content:flex-end;">
              ${badgeHtml}
              <button type="button" class="btn-secondary" data-jump-region="${meta.primaryRegion}" style="min-height:32px; padding:0 10px; font-size:0.75rem;">
                Drills →
              </button>
            </div>
          </div>
        `;
        })
        .join('');

      summaryEl.querySelectorAll('[data-jump-vtest]').forEach((row) => {
        row.addEventListener('click', (e) => {
          if (e.target.closest('[data-jump-region]')) return;
          activeVisualTestId = row.dataset.jumpVtest;
          renderAssessmentsView();
          const mount = document.getElementById('app-vtest-mount');
          if (mount) mount.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });

      summaryEl.querySelectorAll('[data-jump-region]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          setRegionFilter(btn.dataset.jumpRegion);
          switchTab('exercises');
        });
      });
    }
  }

  function renderAssessmentsView() {
    const latestObj = getLatestVisualTestsByTestId();
    // Sync engine selections with user's saved milestones
    OBJECTIVE_TEST_IDS.forEach((tid) => {
      if (latestObj[tid]) {
        visualTestsEngine.selections[tid] = normalizeScaleValue(latestObj[tid]);
      }
    });

    renderAssessmentsHeaderAndSummary();

    const mountEl = document.getElementById('app-vtest-mount');
    if (mountEl) {
      visualTestsEngine.renderInto(mountEl, activeVisualTestId);
    }
  }

  function saveFullVisualCheckupSnapshot() {
    const latestObj = getLatestVisualTestsByTestId();
    // Ensure any test currently selected in the UI is logged into testLogs
    visualTestsEngine.tests.forEach((t) => {
      const lv = visualTestsEngine.selections[t.id] || 2;
      const m = t.milestones.find((x) => x.level === lv) || t.milestones[1];
      if (!latestObj[t.id] || normalizeScaleValue(latestObj[t.id]) !== lv) {
        commitVisualTestLog(t, lv, m);
      }
    });
    const sc = upsertScoreSnapshot(true);
    renderAssessmentsView();
    triggerHaptic([40, 30, 60]);
    showToast(`Checkup snapshot saved! Mobility Index: ${sc ?? '--'}/100`);
  }

  function focusTightestRegionsInBuilder() {
    const latestObj = Object.values(getLatestVisualTestsByTestId());
    if (latestObj.length > 0) {
      latestObj.sort((a, b) => normalizeScaleValue(a) - normalizeScaleValue(b));
      const targetSet = new Set();
      latestObj.forEach((log) => {
        if (targetSet.size >= 3) return;
        const meta = VISUAL_TEST_META[log.testId];
        if (meta) {
          meta.regions.forEach((r) => {
            if (targetSet.size < 3) targetSet.add(r);
          });
        }
      });
      state.prefs.builderRegions = Array.from(targetSet);
      saveState();
      renderSessionBuilder();
      showToast('Focused session on your tightest visual test areas');
      return;
    }

    const latestReg = Object.values(getLatestTestsByRegion());
    if (latestReg.length === 0) {
      showToast('Pick a 3D Visual Mobility Test milestone first so we know your tightest areas!');
      switchTab('assess');
      return;
    }
    latestReg.sort((a, b) => normalizeScaleValue(a) - normalizeScaleValue(b));
    state.prefs.builderRegions = latestReg
      .slice(0, Math.min(3, latestReg.length))
      .map((x) => x.region);
    saveState();
    renderSessionBuilder();
    showToast('Focused session on your tightest regions');
  }

  // -------------------- 4. PROGRESS & ANALYTICS VIEW --------------------
  function renderProgressView() {
    const totalSessions = state.exerciseLogs.length;
    const totalReps = state.exerciseLogs.reduce(
      (acc, l) => acc + (Number(l.totalReps) || 0),
      0
    );
    const totalSecs = state.exerciseLogs.reduce(
      (acc, l) => acc + (Number(l.durationSec) || 0),
      0
    );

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
      cap.textContent = 'Complete the 3D Visual Mobility Tests to plot your baseline score.';
      wrap.innerHTML = `
        <div style="height:100%; display:flex; align-items:center; justify-content:center; background:var(--bg-canvas); border-radius:var(--radius-md); border:1px dashed var(--border-strong); font-size:0.84rem; color:var(--ink-muted);">
          No visual mobility test snapshots yet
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
        const scaleNote = regTest
          ? ` · ${normalizeScaleValue(regTest)}/5 (${regTest.levelLabel})`
          : '';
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
          Your completed hands-free sessions, drills, repetitions, and 3D visual mobility milestones will appear here.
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
          const detailTxt = item.landmark || item.levelLabel;
          return `
          <div class="history-item">
            <div>
              <div class="history-item-title">
                <span class="level-pill level-${sc}" style="margin-right:6px;">${sc}/5 · ${escapeHtml(item.levelLabel)}</span>
                ${escapeHtml(item.testName)}
              </div>
              <div class="history-item-meta">
                ${escapeHtml(formatShortDate(item.timestamp))} · ${escapeHtml(detailTxt)}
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
          prefs: migratePrefs(parsed.prefs)
        };
        saveState();
        applyPreferences();
        updateHeroMetrics();
        renderSessionBuilder();
        renderAssessmentsView();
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
    renderAssessmentsView();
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
      musicEngine.setVolume(state.prefs.musicVol);
      saveState();
    });

    // Voice & Music Selectors (both Builder & Live Player)
    ['builder-voice-select', 'player-voice-select'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', (e) => {
        state.prefs.voiceProfile = e.target.value;
        saveState();
        applyPreferences();
      });
    });

    ['builder-music-select', 'player-music-select'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', (e) => {
        state.prefs.musicStyle = e.target.value;
        saveState();
        applyPreferences();
        if (player.isOpen && player.stage !== 'complete') {
          if (state.prefs.musicStyle === 'off') musicEngine.stop();
          else if (player.isRunning) musicEngine.play(state.prefs.musicStyle);
        } else if (isPreviewingMusic) {
          musicEngine.setTrack(state.prefs.musicStyle);
          if (state.prefs.musicStyle === 'off') stopMusicPreviewIfRunning();
        }
      });
    });

    document.getElementById('btn-preview-voice').addEventListener('click', () => {
      if (state.prefs.voiceProfile === 'off') {
        showToast('Select a Neural Coach voice above first');
        return;
      }
      voiceEngine.speakClip('welcome-demo');
    });

    document.getElementById('btn-preview-music').addEventListener('click', (e) => {
      const btn = e.currentTarget;
      if (isPreviewingMusic) {
        musicEngine.stop();
        stopMusicPreviewIfRunning();
        return;
      }
      if (state.prefs.musicStyle === 'off') {
        showToast('Select a studio music track above first');
        return;
      }
      isPreviewingMusic = true;
      musicEngine.setVolume(state.prefs.musicVol);
      musicEngine.play(state.prefs.musicStyle);
      btn.textContent = '⏹ Stop Preview';
      musicPreviewTimeout = setTimeout(() => {
        if (isPreviewingMusic && !player.isOpen) {
          musicEngine.stop();
          stopMusicPreviewIfRunning();
        }
      }, 12000);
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

    // Hands-Free 3D Studio Player Controls
    document.getElementById('btn-close-player').addEventListener('click', closeHandsFreePlayer);

    document.getElementById('btn-player-cam').addEventListener('click', () => {
      cameraCycleIdx = (cameraCycleIdx + 1) % CAMERA_CYCLE.length;
      const preset = CAMERA_CYCLE[cameraCycleIdx];
      if (studioTrainer) studioTrainer.setCameraPreset(preset.id);
      syncStudioPlayerControlButtons();
      showToast(`Camera: ${preset.label}`);
    });

    document.getElementById('btn-player-speed').addEventListener('click', () => {
      speedCycleIdx = (speedCycleIdx + 1) % SPEED_CYCLE.length;
      const spd = SPEED_CYCLE[speedCycleIdx];
      if (studioTrainer) studioTrainer.setSpeed(spd.val);
      syncStudioPlayerControlButtons();
      showToast(`3D Speed: ${spd.label}`);
    });

    document.getElementById('btn-player-focus').addEventListener('click', () => {
      if (studioTrainer) {
        studioTrainer.showMuscleHighlight = !studioTrainer.showMuscleHighlight;
      }
      syncStudioPlayerControlButtons();
    });

    document.getElementById('player-coach-badge').addEventListener('click', () => {
      const item = player.queue[player.queueIndex];
      if (!item) return;
      if (state.prefs.voiceProfile === 'off') {
        showToast('Enable a Neural Coach in the gear icon to hear cues');
        return;
      }
      voiceEngine.speakClip(`form-${item.id}`);
    });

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
        voiceEngine.stop();
        musicEngine.stop();
        if (studioTrainer) studioTrainer.setPaused(true);
      } else {
        if (studioTrainer) studioTrainer.setPaused(false);
        if (state.prefs.musicStyle !== 'off') {
          musicEngine.play(state.prefs.musicStyle);
        }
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
      player.remainingSec = 0;
      const wasRunning = player.isRunning;
      player.isRunning = true;
      tickHandsFreeEngine();
      if (!wasRunning && player.stage !== 'complete') {
        player.isRunning = false;
        if (studioTrainer) studioTrainer.setPaused(true);
      }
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

    // Objective Visual Mobility Tests View Controls
    document.getElementById('btn-save-visual-snapshot').addEventListener('click', () => {
      saveFullVisualCheckupSnapshot();
    });

    document.getElementById('btn-next-visual-test').addEventListener('click', () => {
      const idx = OBJECTIVE_TEST_IDS.indexOf(activeVisualTestId);
      activeVisualTestId = OBJECTIVE_TEST_IDS[(idx + 1) % OBJECTIVE_TEST_IDS.length];
      renderAssessmentsView();
      const mount = document.getElementById('app-vtest-mount');
      if (mount) mount.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    document.getElementById('btn-build-from-test').addEventListener('click', () => {
      focusTightestRegionsInBuilder();
      switchTab('session');
    });

    // Backdrop dismiss
    ['modal-player', 'modal-quicklog'].forEach((id) => {
      const backdrop = document.getElementById(id);
      if (!backdrop) return;
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          if (id === 'modal-player') closeHandsFreePlayer();
          else backdrop.classList.remove('is-open');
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
