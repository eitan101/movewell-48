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

  const CLIP_ALIASES = {
    'setup-nk-upper-trap-release': 'setup-seated-neck-stretch',
    'form-nk-upper-trap-release': 'form-seated-neck-stretch',
    'setup-sp-cat-cow': 'setup-cat-cow-wave',
    'form-sp-cat-cow': 'form-cat-cow-wave',
    'setup-sp-open-book': 'setup-open-book-rotation',
    'form-sp-open-book': 'form-open-book-rotation',
    'setup-hp-flexor-tilt': 'setup-hip-flexor-lunge',
    'form-hp-flexor-tilt': 'form-hip-flexor-lunge',
    'setup-hp-90-90': 'setup-hip-90-90-switches',
    'form-hp-90-90': 'form-hip-90-90-switches'
  };

  const CLIP_TRANSCRIPTS = {
    'welcome-demo':
      "Welcome to your mobility studio. Take a calm breath in, relax your shoulders, and let's get moving.",
    'countdown-321': 'Three... two... one... begin.',
    'begin-left': 'Begin on your left side. Move smoothly within a comfortable, pain-free range.',
    'begin-right': 'Begin on your right side. Keep your breathing calm and unhurried.',
    'begin-both': 'Begin. Move with smooth control and steady nasal breathing.',
    'phase-warmup':
      "Warm-up phase. Let's gently raise joint temperature and wake up synovial fluid.",
    'phase-main': 'Main mobility phase. Slow, controlled motion at your comfortable end range.',
    'phase-teardown':
      'Tear-down phase. Slow your breath and let your nervous system lock in your new range.',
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
      'Hinge smoothly from your hips and let your upper body and arms hang heavy toward the floor. Breathe into the back of your legs.',

    'setup-nk-chin-tuck':
      'Get ready for Cervical Chin Tuck and Axial Glide. Sit tall on the mat with your gaze level and shoulders relaxed down.',
    'form-nk-chin-tuck':
      'Glide your head straight back as if sliding on a horizontal rail, lengthening the base of your skull without tilting your chin up.',
    'setup-nk-diagonal-rotation':
      'Up next, Controlled Neck Rotation. Sit tall with shoulders quiet and relaxed away from your ears.',
    'form-nk-diagonal-rotation':
      'Slowly turn your chin over your shoulder to a comfortable end range, take one calm breath, and glide smoothly back through center.',

    'setup-sh-wall-slides':
      'Get ready for Scapular Wall Angels. Stand tall with knees soft and bring your elbows to ninety degrees in a goalpost position.',
    'form-sh-wall-slides':
      'Keep your lower ribs gently tucked down as you slide your arms up into a wide Y, then lower smoothly with control.',
    'setup-sh-cars':
      'Next up, Standing Shoulder Circles. Stand tall and lightly brace your core so your torso stays completely still.',
    'form-sh-cars':
      'Raise one straight arm forward and overhead, rotate your palm outward at the top, and sweep slowly behind you like moving through warm water.',
    'setup-sh-sternum-opener':
      'Prepare for Sternum Pectoral Opener. Take a comfortable split stance with forearms raised just below shoulder height.',
    'form-sh-sternum-opener':
      'Lift your breastbone gently forward and draw your shoulder blades softly down your back as you exhale.',
    'setup-sh-posterior-capsule':
      'Up next, Cross-Body Posterior Shoulder Release. Pin your working shoulder blade gently back and down.',
    'form-sh-posterior-capsule':
      'Draw your arm smoothly across your chest below chin height, keeping your shoulder relaxed away from your ear.',

    'setup-sp-seated-rotation':
      'Get ready for Seated Thoracic Rotation. Sit tall cross-legged with arms folded lightly across your chest.',
    'form-sp-seated-rotation':
      'Keep your hips anchored and rotate your ribcage smoothly to the side. Grow tall through the crown of your head as you exhale.',
    'setup-sp-lateral-arc':
      'Next move, Lateral Ribcage Side Arc. Stand hip-width apart and reach one arm straight overhead.',
    'form-sp-lateral-arc':
      'Arc up and over like bending over a tall beach ball, breathing deeply into your open side ribs.',

    'setup-hp-figure-four':
      'Prepare for Supine Figure-Four Glute Stretch. Lie back on the mat with knees bent and cross one ankle over the opposite thigh.',
    'form-hp-figure-four':
      'Keep your crossed foot lightly flexed to protect your knee, and draw your legs gently toward your chest until your outer hip opens.',
    'setup-hp-standing-cars':
      'Up next, Standing Hip Circles. Stand tall with light balance support and root through your standing foot.',
    'form-hp-standing-cars':
      'Lift your knee to hip height, open it out to the side without turning your pelvis, sweep backward cleanly, and return.',

    'setup-kn-terminal-ext':
      'Get ready for Seated Terminal Knee Extension. Sit tall on the mat with knees bent and hands supporting lightly behind you.',
    'form-kn-terminal-ext':
      'Slowly straighten one leg, pull your toes gently toward your shin, squeeze the muscle above your kneecap, and lower with control.',
    'setup-kn-hamstring-glide':
      'Next up, Active Supine Hamstring Glide. Lie on your back and hold behind one vertical thigh.',
    'form-kn-hamstring-glide':
      'Slowly extend your heel toward the ceiling until you feel a clean hamstring stretch, pause briefly, and bend smoothly back down.',
    'setup-kn-supported-squat':
      'Prepare for Supported Deep Squat Pry. Stand feet slightly wider than shoulders with heels planted flat.',
    'form-kn-supported-squat':
      'Lower your hips smoothly to a comfortable pain-free depth with heels glued down, gently sway to open your hips, and rise smoothly.',

    'setup-ak-knee-wall':
      'Up next, Knee-to-Wall Ankle Mobilization. Kneel in a half-kneeling stance facing a wall with your front heel flat.',
    'form-ak-knee-wall':
      'Keep your entire front heel glued to the mat as you glide your knee forward over your middle toes toward the wall.',
    'setup-ak-circles-toe-yoga':
      'Get ready for Ankle Circles and Calf Pumps. Sit comfortably with one leg extended slightly forward.',
    'form-ak-circles-toe-yoga':
      'Draw the largest, slowest circle possible with your big toe, moving only at the ankle joint through every sticky corner.',
    'setup-ak-clock-reach':
      'Next move, Single-Leg Clock Tap Balance. Root through your standing tripod foot with a soft knee.',
    'form-ak-clock-reach':
      'Keep your gaze steady ahead as you lightly tap your free foot to twelve, three, and six o-clock without shifting weight.',

    'setup-wu-neck-scapula':
      'Starting Warm-Up: Gentle Neck Glides and Shoulder Circles. Stand tall and let your arms hang relaxed.',
    'form-wu-neck-scapula':
      'Roll both shoulders slowly up, back, and down with your breath, alternating with gentle effortless head nods.',
    'setup-wu-thoracic-wave':
      'Warm-Up: Ribcage Breath and Gentle Torso Sway. Stand with feet wide and knees soft.',
    'form-wu-thoracic-wave':
      'Let your arms swing loosely like heavy ropes from side to side, allowing your mid-back and ribs to warm up effortlessly.',
    'setup-wu-hip-march':
      'Warm-Up: Dynamic Weight-Shift and Hip March. Stand tall with an upright spine.',
    'form-wu-hip-march':
      'March one knee smoothly toward hip height with a light opposite-arm swing to circulate fluid through your hip sockets.',
    'setup-wu-ankle-calf-pump':
      'Warm-Up: Heel-to-Toe Rockers and Calf Pump. Stand hip-width apart with balanced posture.',
    'form-wu-ankle-calf-pump':
      'Roll smoothly up onto the balls of your feet, pause briefly, then rock gently back to wake up your calves and ankles.',

    'setup-td-neck-shoulder-melt':
      'Tear-Down: Long-Exhale Shoulder Drop. Sit comfortably cross-legged with hands resting softly.',
    'form-td-neck-shoulder-melt':
      'Inhale quietly through your nose for four seconds, then exhale slowly for six seconds, letting both shoulders melt lower.',
    'setup-td-counter-decompression':
      'Tear-Down: Spinal Traction and Decompression Fold. Stand tall hip-width apart with soft knees.',
    'form-td-counter-decompression':
      'Hinge gently from your hips and let your spine and arms decompress toward the mat with slow, soothing breaths.',
    'setup-td-supine-knees-breath':
      'Tear-Down: Supine Knee-to-Chest and Lumbar Settle. Lie comfortably on your back and draw both knees lightly in.',
    'form-td-supine-knees-breath':
      'Rock softly side to side across your lower back, breathing slowly into your belly as your hips and spine release.',
    'setup-td-ankle-diaphragm-reset':
      'Final Tear-Down: Lower-Limb Shake-Out and Calm Breath. Lie flat on your back with legs extended loosely.',
    'form-td-ankle-diaphragm-reset':
      'Gently windshield-wiper your feet side to side, then rest still taking slow nasal inhales and long unhurried exhales.'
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

    resolveClipId(clipId) {
      return CLIP_ALIASES[clipId] || clipId;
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
        this.resolveClipId(`setup-${exerciseId}`),
        this.resolveClipId(`form-${exerciseId}`),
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

    async speakClip(rawClipId) {
      if (!this.enabled) return Promise.resolve(false);
      const clipId = this.resolveClipId(rawClipId);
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
