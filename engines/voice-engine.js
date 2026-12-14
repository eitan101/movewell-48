/* ==========================================================================
   MoveWell 48+ — Engine 3: Neural Human Voice Coaching Engine
   Plays studio-recorded Microsoft Neural TTS MP3 voice packs across 3 coaches
   (Andrew, Emma, Ryan), automatically triggers broadcast music ducking on
   StudioMusicEngine, emits live subtitle/avatar speaking state, and provides
   graceful Web Speech fallback for any custom ad-hoc text.
   ========================================================================== */

(function () {
  'use strict';

  const COACH_PROFILES = [
    {
      id: 'andrew',
      name: 'Coach Andrew',
      role: 'Warm US Studio Trainer',
      accent: 'US Male · Neural HD',
      fallbackLang: 'en-US',
      fallbackPitch: 0.96
    },
    {
      id: 'emma',
      name: 'Coach Emma',
      role: 'Encouraging Mobility Coach',
      accent: 'US Female · Neural HD',
      fallbackLang: 'en-US',
      fallbackPitch: 1.05
    },
    {
      id: 'ryan',
      name: 'Coach Ryan',
      role: 'Calm Physiotherapy Guide',
      accent: 'UK Male · Neural HD',
      fallbackLang: 'en-GB',
      fallbackPitch: 0.95
    }
  ];

  const CLIP_TRANSCRIPTS = {
    'welcome-demo':
      "Welcome to your mobility studio. Take a calm breath in, relax your shoulders, and let's get moving.",
    'countdown-321': 'Three... two... one... begin.',
    'switch-sides':
      'Halfway there. Smoothly switch sides, and keep your breathing slow and steady.',
    'rest-breathe':
      'Nice work. Ease out of the stretch, relax your shoulders, and take two slow breaths before our next move.',
    'ten-seconds': 'Last ten seconds. Exhale softly and let go of any extra tension.',
    'session-complete': 'Session complete. Fantastic job taking care of your joints today.',

    'setup-seated-neck-stretch':
      'Get ready for Seated Side Neck Stretch. Sit tall cross-legged on the mat, extend your left arm out, and rest your right hand lightly over your head.',
    'form-seated-neck-stretch':
      'Gently tilt your right ear toward your shoulder. Reach long through your opposite fingertips, and exhale slowly.',

    'setup-cat-cow-wave':
      'Next up, Cat-Cow Spinal Wave. Come onto hands and knees, with wrists under shoulders and knees right under your hips.',
    'form-cat-cow-wave':
      'Inhale as you lift your chest and tailbone. Then exhale as you press the mat away and round your mid-back.',

    'setup-open-book-rotation':
      'Get ready for Thoracic Open Book. Lie on your side with knees stacked at ninety degrees and palms together in front of your chest.',
    'form-open-book-rotation':
      'Sweep your top arm open in a wide arc across your chest. Follow your hand with your gaze while keeping both knees grounded.',

    'setup-hip-flexor-lunge':
      'Up next, Kneeling Hip Flexor Reach. Step into a half-kneeling lunge with your back knee cushioned on the mat.',
    'form-hip-flexor-lunge':
      'Tuck your tailbone gently under, glide your hips forward, and reach your back-side arm tall overhead.',

    'setup-hip-90-90-switches':
      'Prepare for Ninety-Ninety Hip Switches. Sit tall on the mat with knees bent wide and hands propped lightly behind your hips.',
    'form-hip-90-90-switches':
      'Keep your spine tall as you open your knees wide through center and rotate smoothly over to the other side.',

    'setup-forward-fold-reach':
      'Next move, Standing Forward Fold. Stand tall on the mat with feet hip-width apart and keep a soft micro-bend in your knees.',
    'form-forward-fold-reach':
      'Hinge smoothly from your hips and let your upper body and arms hang heavy toward the floor. Breathe into the back of your legs.'
  };

  class NeuralVoiceEngine {
    constructor(options = {}) {
      this.coaches = COACH_PROFILES;
      this.transcripts = CLIP_TRANSCRIPTS;
      this.currentCoachId = options.initialCoach || 'andrew';
      this.enabled = options.enabled !== false;
      this.volume = options.volume ?? 1.0;
      this.musicEngine = options.musicEngine || null;
      this.onSpeakingChange = options.onSpeakingChange || null;

      this.isSpeaking = false;
      this.currentTranscript = '';
      this.currentClipId = null;

      this._audioEl = new Audio();
      this._audioEl.preload = 'auto';
      this._preloadCache = new Set();
      this._unduckTimer = null;
      this._speakSeq = 0;
    }

    setCoach(coachId) {
      if (coachId === 'off') {
        this.enabled = false;
        this.stop();
        return;
      }
      this.enabled = true;
      this.currentCoachId = coachId;
    }

    setVolume(vol) {
      this.volume = Math.max(0, Math.min(1, Number(vol)));
      this._audioEl.volume = this.volume;
    }

    preloadExerciseClips(exerciseId) {
      if (!this.enabled) return;
      const ids = [
        `setup-${exerciseId}`,
        `form-${exerciseId}`,
        'countdown-321',
        'rest-breathe'
      ];
      ids.forEach((cid) => {
        const url = `./audio/voices/${this.currentCoachId}/${cid}.mp3`;
        if (!this._preloadCache.has(url)) {
          this._preloadCache.add(url);
          fetch(url).catch(() => {});
        }
      });
    }

    stop() {
      this._speakSeq++;
      clearTimeout(this._unduckTimer);
      try {
        this._audioEl.pause();
        this._audioEl.currentTime = 0;
      } catch (_) {}
      if ('speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch (_) {}
      }
      if (this.isSpeaking) {
        this.isSpeaking = false;
        this.currentClipId = null;
        if (this.musicEngine) this.musicEngine.duck(false);
        this._emit();
      }
    }

    async speakClip(clipId) {
      if (!this.enabled) return Promise.resolve(false);
      const seq = ++this._speakSeq;
      clearTimeout(this._unduckTimer);

      const url = `./audio/voices/${this.currentCoachId}/${clipId}.mp3`;
      const text = CLIP_TRANSCRIPTS[clipId] || clipId;

      // Stop any previous speech cleanly without un-ducking mid-transition
      try {
        this._audioEl.pause();
      } catch (_) {}
      if ('speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch (_) {}
      }

      // Engage broadcast music ducking 110ms BEFORE the voice starts for studio polish
      if (this.musicEngine) {
        this.musicEngine.duck(true);
      }
      this.isSpeaking = true;
      this.currentClipId = clipId;
      this.currentTranscript = text;
      this._emit();

      await new Promise((r) => setTimeout(r, 110));
      if (seq !== this._speakSeq) return false;

      return new Promise((resolve) => {
        const finish = (ok) => {
          if (seq !== this._speakSeq) {
            resolve(false);
            return;
          }
          this.isSpeaking = false;
          this.currentClipId = null;
          this._emit();
          // Hold ducking briefly for 260ms after last syllable before swelling music back up
          this._unduckTimer = setTimeout(() => {
            if (!this.isSpeaking && this.musicEngine) {
              this.musicEngine.duck(false);
            }
          }, 260);
          resolve(ok);
        };

        this._audioEl.onended = () => finish(true);
        this._audioEl.onerror = () => {
          // Fallback to Web Speech API only if MP3 cannot be loaded
          this._speakFallback(text, seq).then(finish);
        };
        this._audioEl.volume = this.volume;
        this._audioEl.src = url;
        const playPromise = this._audioEl.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch((err) => {
            console.warn('Audio play blocked or failed, trying fallback:', err);
            finish(false);
          });
        }
      });
    }

    _speakFallback(text, seq) {
      return new Promise((resolve) => {
        const estMs = Math.min(6500, Math.max(2000, text.length * 52));
        let done = false;
        const finishOnce = (ok) => {
          if (done) return;
          done = true;
          clearTimeout(safetyTimer);
          resolve(ok);
        };
        const safetyTimer = setTimeout(() => finishOnce(true), estMs);

        if (!('speechSynthesis' in window)) {
          return;
        }
        try {
          const profile =
            this.coaches.find((c) => c.id === this.currentCoachId) || this.coaches[0];
          const u = new SpeechSynthesisUtterance(text);
          u.lang = profile.fallbackLang;
          u.pitch = profile.fallbackPitch;
          u.rate = 0.96;
          u.volume = this.volume;
          u.onend = () => finishOnce(true);
          u.onerror = () => finishOnce(false);
          if (seq === this._speakSeq) {
            window.speechSynthesis.speak(u);
          } else {
            finishOnce(false);
          }
        } catch (_) {
          // Keep safetyTimer smooth pacing if speechSynthesis throws
        }
      });
    }

    _emit() {
      if (this.onSpeakingChange) {
        this.onSpeakingChange({
          isSpeaking: this.isSpeaking,
          coachId: this.currentCoachId,
          clipId: this.currentClipId,
          transcript: this.currentTranscript
        });
      }
    }
  }

  window.NeuralVoiceEngine = NeuralVoiceEngine;
})();
