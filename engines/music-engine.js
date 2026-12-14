/* ==========================================================================
   MoveWell 48+ — Engine 2: Studio Background Music & Broadcast Ducking Engine
   Plays mastered 44.1 kHz stereo loops via Web Audio AudioBufferSourceNode
   with zero-gap looping, smooth crossfades, real-time midrange EQ + gain
   ducking when the Neural Coach speaks, and 28-band spectrum visualization.
   ========================================================================== */

(function () {
  'use strict';

  const STUDIO_TRACKS = [
    {
      id: 'sunrise-chillhouse',
      name: 'Sunrise Chillhouse',
      bpm: 108,
      vibe: 'Motivating tropical house groove · Sidechained chords & marimba',
      url: './audio/music/sunrise-chillhouse.mp3'
    },
    {
      id: 'lofi-flow',
      name: 'Warm Lo-Fi Flow',
      bpm: 88,
      vibe: 'Soulful chillhop mobility beat · Rhodes & acoustic guitar',
      url: './audio/music/lofi-flow.mp3'
    },
    {
      id: 'ambient-recovery',
      name: 'Deep Breath Studio',
      bpm: 72,
      vibe: 'Expansive physio soundscape · Warm analog pads & bell harmonics',
      url: './audio/music/ambient-recovery.mp3'
    }
  ];

  class StudioMusicEngine {
    constructor(options = {}) {
      this.tracks = STUDIO_TRACKS;
      this.currentTrackId = options.initialTrack || 'sunrise-chillhouse';
      this.volume = options.volume ?? 0.58;
      this.isPlaying = false;
      this.isDucked = false;
      this.onStateChange = options.onStateChange || null;

      this.ctx = null;
      this.masterGain = null;
      this.duckGain = null;
      this.duckFilter = null;
      this.analyser = null;
      this.freqData = null;

      this.bufferCache = new Map();
      this.loadingPromises = new Map();
      this.activeNode = null;
      this._playToken = 0;
    }

    _ensureContext() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();

        // Broadcast vocal-clarity lowpass filter: opens full 20kHz normally,
        // softens upper-mids to 2.7kHz during voice coaching so voice cuts through effortlessly
        this.duckFilter = this.ctx.createBiquadFilter();
        this.duckFilter.type = 'lowpass';
        this.duckFilter.frequency.value = 20000;
        this.duckFilter.Q.value = 0.65;

        this.duckGain = this.ctx.createGain();
        this.duckGain.gain.value = 1.0;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;

        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 128;
        this.analyser.smoothingTimeConstant = 0.82;
        this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

        this.duckFilter.connect(this.duckGain);
        this.duckGain.connect(this.masterGain);
        this.masterGain.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return this.ctx;
    }

    async preloadTrack(trackId) {
      const meta = this.tracks.find((t) => t.id === trackId);
      if (!meta) return null;
      if (this.bufferCache.has(trackId)) {
        return this.bufferCache.get(trackId);
      }
      if (this.loadingPromises.has(trackId)) {
        return this.loadingPromises.get(trackId);
      }

      const ctx = this._ensureContext();
      const promise = fetch(meta.url)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status} loading ${meta.url}`);
          return res.arrayBuffer();
        })
        .then((arr) => ctx.decodeAudioData(arr))
        .then((audioBuf) => {
          this.bufferCache.set(trackId, audioBuf);
          this.loadingPromises.delete(trackId);
          return audioBuf;
        })
        .catch((err) => {
          this.loadingPromises.delete(trackId);
          console.warn('MP3 fetch unavailable, synthesizing stereo Web Audio buffer fallback:', err);
          const fallbackBuf = this._synthesizeFallbackStereoBuffer(ctx, meta);
          this.bufferCache.set(trackId, fallbackBuf);
          return fallbackBuf;
        });

      this.loadingPromises.set(trackId, promise);
      return promise;
    }

    _synthesizeFallbackStereoBuffer(ctx, meta) {
      const sr = ctx.sampleRate || 44100;
      const bpm = meta.bpm || 108;
      const beat = 60 / bpm;
      const bar = beat * 4;
      const bars = 4;
      const len = Math.floor(bars * bar * sr);
      const buf = ctx.createBuffer(2, len, sr);
      const L = buf.getChannelData(0);
      const R = buf.getChannelData(1);

      const chords =
        meta.id === 'ambient-recovery'
          ? [
              [293.66, 369.99, 440.0, 554.37],
              [246.94, 329.63, 369.99, 440.0],
              [196.0, 293.66, 369.99, 493.88],
              [220.0, 329.63, 440.0, 554.37]
            ]
          : [
              [174.61, 220.0, 261.63, 329.63],
              [196.0, 246.94, 293.66, 392.0],
              [164.81, 196.0, 246.94, 329.63],
              [220.0, 261.63, 329.63, 392.0]
            ];

      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const bIdx = Math.min(3, Math.floor(t / bar));
        const bt = (t % beat) / beat;
        const notes = chords[bIdx];

        // Sidechain groove + warm kick on chillhouse/lofi
        let kick = 0;
        let sc = 1.0;
        if (meta.id !== 'ambient-recovery') {
          const kt = t % beat;
          const kf = 48 + 100 * Math.exp(-kt * 34);
          kick = Math.sin(2 * Math.PI * kf * kt) * Math.exp(-kt * 11) * 0.42;
          sc = 0.35 + 0.65 * (1 - Math.exp(-bt * 5));
        }

        let padL = 0;
        let padR = 0;
        for (let n = 0; n < notes.length; n++) {
          const f = notes[n];
          padL += Math.sin(2 * Math.PI * f * 0.998 * t + n) * 0.085;
          padR += Math.sin(2 * Math.PI * f * 1.002 * t + n * 1.3) * 0.085;
        }
        const bass = Math.sin(2 * Math.PI * (notes[0] * 0.5) * t) * 0.18 * sc;

        L[i] = kick + bass + padL * sc;
        R[i] = kick + bass + padR * sc;
      }
      return buf;
    }

    async play(trackId) {
      if (trackId) {
        this.currentTrackId = trackId;
      }
      if (this.currentTrackId === 'off') {
        this.stop();
        return;
      }

      const ctx = this._ensureContext();
      const token = ++this._playToken;
      this.isPlaying = true;
      this._emitState();

      const buffer = await this.preloadTrack(this.currentTrackId);
      if (!buffer || token !== this._playToken || !this.isPlaying) return;

      const now = ctx.currentTime;

      // Crossfade out previous loop if active
      if (this.activeNode) {
        const old = this.activeNode;
        this.activeNode = null;
        try {
          old.gain.gain.cancelScheduledValues(now);
          old.gain.gain.setValueAtTime(old.gain.gain.value, now);
          old.gain.gain.linearRampToValueAtTime(0.0001, now + 0.45);
          old.src.stop(now + 0.48);
        } catch (_) {}
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const trackGain = ctx.createGain();
      trackGain.gain.setValueAtTime(0.001, now);
      trackGain.gain.linearRampToValueAtTime(1.0, now + 0.45);

      src.connect(trackGain);
      trackGain.connect(this.duckFilter);
      src.start(now);

      this.activeNode = { src, gain: trackGain, trackId: this.currentTrackId };
      this._emitState();
    }

    stop() {
      this._playToken++;
      this.isPlaying = false;
      if (this.ctx && this.activeNode) {
        const now = this.ctx.currentTime;
        const old = this.activeNode;
        this.activeNode = null;
        try {
          old.gain.gain.cancelScheduledValues(now);
          old.gain.gain.setValueAtTime(old.gain.gain.value, now);
          old.gain.gain.linearRampToValueAtTime(0.0001, now + 0.25);
          old.src.stop(now + 0.28);
        } catch (_) {}
      }
      this._emitState();
    }

    async setTrack(trackId) {
      this.currentTrackId = trackId;
      if (trackId === 'off') {
        this.stop();
        return;
      }
      if (this.isPlaying) {
        await this.play(trackId);
      } else {
        this._emitState();
      }
    }

    setVolume(vol) {
      this.volume = Math.max(0, Math.min(1, Number(vol)));
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(this.volume, now, 0.05);
      }
      this._emitState();
    }

    // Broadcast Auto-Ducking (-11.7 dB + subtle 2.7 kHz midrange carve while coach speaks)
    duck(active) {
      this.isDucked = !!active;
      if (this.ctx && this.duckGain && this.duckFilter) {
        const now = this.ctx.currentTime;
        this.duckGain.gain.cancelScheduledValues(now);
        this.duckFilter.frequency.cancelScheduledValues(now);

        if (this.isDucked) {
          this.duckGain.gain.setTargetAtTime(0.26, now, 0.06);
          this.duckFilter.frequency.setTargetAtTime(2700, now, 0.07);
        } else {
          this.duckGain.gain.setTargetAtTime(1.0, now, 0.16);
          this.duckFilter.frequency.setTargetAtTime(20000, now, 0.18);
        }
      }
      this._emitState();
    }

    // Subtle warm harmonic studio chime for countdown ticks & phase transitions
    playCueChime(kind = 'tick') {
      const ctx = this._ensureContext();
      const now = ctx.currentTime;

      const chimeNotes =
        kind === 'start'
          ? [523.25, 659.25, 783.99]
          : kind === 'complete'
          ? [523.25, 659.25, 783.99, 1046.5]
          : kind === 'switch'
          ? [587.33, 783.99]
          : [880.0];

      chimeNotes.forEach((freq, idx) => {
        const t0 = now + idx * 0.075;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);

        const peak = kind === 'tick' ? 0.08 : 0.12;
        const dur = kind === 'tick' ? 0.12 : 0.36;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(peak, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      });
    }

    getSpectrumBars(barCount = 24) {
      const out = new Float32Array(barCount);
      if (!this.analyser || !this.freqData || !this.isPlaying) {
        return out;
      }
      this.analyser.getByteFrequencyData(this.freqData);
      const maxBin = Math.min(this.freqData.length, 44);
      for (let i = 0; i < barCount; i++) {
        const bin = Math.min(maxBin - 1, Math.floor((i / barCount) * maxBin));
        out[i] = this.freqData[bin] / 255.0;
      }
      return out;
    }

    _emitState() {
      if (this.onStateChange) {
        this.onStateChange({
          isPlaying: this.isPlaying,
          trackId: this.currentTrackId,
          volume: this.volume,
          isDucked: this.isDucked
        });
      }
    }
  }

  window.StudioMusicEngine = StudioMusicEngine;
})();
