/* ==========================================================================
   TETRA.IO OFFLINE — js/audio.js
   Procedural Web Audio synthesizer. Zero audio files, zero network.
   Exposes: window.Tetra.Audio
   ========================================================================== */
(function (Tetra) {
  'use strict';

  var ctx = null;
  var master = null;
  var enabled = true;
  var volume = 0.7;
  var muted = false;
  var noiseBuffer = null;

  function ensureCtx() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { enabled = false; return null; }
    try {
      ctx = new AC();
    } catch (e) {
      enabled = false;
      return null;
    }
    master = ctx.createGain();
    master.gain.value = volume;
    // gentle limiter so stacked clears don't clip
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 22;
    comp.ratio.value = 6;
    comp.attack.value = 0.002;
    comp.release.value = 0.14;
    master.connect(comp);
    comp.connect(ctx.destination);
    return ctx;
  }

  /* Browsers start the context suspended until a user gesture. */
  function unlock() {
    var c = ensureCtx();
    if (!c) return;
    if (c.state === 'suspended') {
      c.resume().catch(function () {});
    }
  }

  function now() { return ctx ? ctx.currentTime : 0; }

  function isLive() {
    return enabled && !muted && ctx && ctx.state === 'running' && master;
  }

  function getNoiseBuffer() {
    if (noiseBuffer || !ctx) return noiseBuffer;
    var len = Math.floor(ctx.sampleRate * 0.32);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    noiseBuffer = buf;
    return buf;
  }

  /* ---------------------------------------------------------------- voices */

  function blip(opts) {
    if (!isLive()) return;
    var t0 = now() + (opts.delay || 0);
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    var filter = ctx.createBiquadFilter();

    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq, t0);
    if (opts.toFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.toFreq), t0 + opts.dur);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.cutoff || 5200, t0);
    filter.Q.value = opts.q || 0.6;

    var peak = (opts.gain == null ? 0.16 : opts.gain);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + (opts.attack || 0.004));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + opts.dur + 0.02);
    osc.onended = function () {
      try { osc.disconnect(); filter.disconnect(); gain.disconnect(); } catch (e) {}
    };
  }

  function thump(opts) {
    if (!isLive()) return;
    var t0 = now() + (opts.delay || 0);
    var src = ctx.createBufferSource();
    var buf = getNoiseBuffer();
    if (!buf) return;
    src.buffer = buf;

    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.cutoff || 900, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, (opts.cutoff || 900) * 0.35), t0 + opts.dur);

    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(opts.gain || 0.3, t0 + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
    src.stop(t0 + opts.dur + 0.02);
    src.onended = function () {
      try { src.disconnect(); filter.disconnect(); gain.disconnect(); } catch (e) {}
    };
  }

  /* ------------------------------------------------------------------- API */

  var API = {
    init: function () {
      ensureCtx();
      return API;
    },
    unlock: unlock,

    setVolume: function (v) {
      volume = Math.max(0, Math.min(1, v));
      if (master) master.gain.value = volume;
    },
    getVolume: function () { return volume; },
    mute: function (m) {
      muted = !!m;
      if (master) master.gain.value = muted ? 0 : volume;
      return muted;
    },
    isMuted: function () { return muted; },
    isAvailable: function () { return enabled; },

    /* --- movement ------------------------------------------------------- */
    move: function () {
      blip({ type: 'square', freq: 330, toFreq: 300, dur: 0.035, gain: 0.028, cutoff: 2600 });
    },
    rotate: function () {
      blip({ type: 'triangle', freq: 520, toFreq: 660, dur: 0.045, gain: 0.05, cutoff: 3600 });
    },
    rotateFail: function () {
      blip({ type: 'sine', freq: 150, toFreq: 110, dur: 0.05, gain: 0.04 });
    },
    hold: function () {
      blip({ type: 'sine', freq: 620, toFreq: 880, dur: 0.08, gain: 0.07 });
    },
    spawn: function () {
      blip({ type: 'sine', freq: 240, toFreq: 300, dur: 0.05, gain: 0.026 });
    },

    /* --- drops ---------------------------------------------------------- */
    softDrop: function () {
      blip({ type: 'square', freq: 180, toFreq: 150, dur: 0.025, gain: 0.016, cutoff: 1400 });
    },
    hardDrop: function (dist) {
      var power = Math.min(1, 0.55 + (dist || 0) / 22);
      thump({ cutoff: 1400, dur: 0.13, gain: 0.34 * power });
      blip({ type: 'sine', freq: 120, toFreq: 46, dur: 0.11, gain: 0.3 * power });
      blip({ type: 'square', freq: 900, toFreq: 300, dur: 0.03, gain: 0.05 });
    },
    lock: function () {
      thump({ cutoff: 700, dur: 0.06, gain: 0.12 });
    },

    /* --- clears --------------------------------------------------------- */
    /* lines: 1..4, combo: combo count, special: 'tspin' | 'quad' | 'b2b' | '' */
    lineClear: function (lines, combo, special) {
      var base = [392.0, 392.0, 440.0, 493.88, 523.25][Math.min(Math.max(lines, 0), 4)];
      var comboBoost = Math.min(combo || 0, 12) * 12;
      var arp = [1, 1.25, 1.5, 2];             // major arpeggio
      var steps = Math.min(3, lines);           // 1 line = 2 notes, 4 lines = 4 notes
      var i;
      for (i = 0; i <= steps; i++) {
        blip({
          type: 'triangle',
          freq: (base + comboBoost) * arp[i],
          toFreq: (base + comboBoost) * arp[i] * 1.002,
          dur: 0.16,
          delay: i * 0.045,
          gain: 0.085 - i * 0.008,
          cutoff: 6000
        });
      }
      thump({ cutoff: 2000, dur: 0.09, gain: 0.1 });
    },

    specialClear: function (kind) {
      if (kind === 'quad') {
        [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
          blip({ type: 'triangle', freq: f, dur: 0.28, delay: i * 0.035, gain: 0.075, cutoff: 7000 });
          blip({ type: 'sine', freq: f * 2, dur: 0.2, delay: i * 0.035, gain: 0.03 });
        });
        thump({ cutoff: 2600, dur: 0.16, gain: 0.16 });
      } else if (kind === 'tspin') {
        [392, 493.88, 587.33, 880].forEach(function (f, i) {
          blip({ type: 'square', freq: f, dur: 0.16, delay: i * 0.03, gain: 0.045, cutoff: 5200 });
        });
      } else if (kind === 'b2b') {
        [659.25, 987.77].forEach(function (f, i) {
          blip({ type: 'sawtooth', freq: f, dur: 0.2, delay: i * 0.05, gain: 0.035, cutoff: 4200 });
        });
      }
    },

    levelUp: function () {
      [440, 554.37, 659.25, 880].forEach(function (f, i) {
        blip({ type: 'sine', freq: f, dur: 0.18, delay: i * 0.05, gain: 0.06 });
      });
    },

    /* --- ui ------------------------------------------------------------- */
    countdown: function (final) {
      var f = final ? 880 : 520;
      blip({ type: 'sine', freq: f, toFreq: f * 1.5, dur: 0.13, gain: 0.1 });
      blip({ type: 'square', freq: f * 0.5, dur: 0.06, gain: 0.03, cutoff: 1800 });
    },
    gameOver: function () {
      [392, 349.23, 293.66, 196].forEach(function (f, i) {
        blip({ type: 'triangle', freq: f, dur: 0.34, delay: i * 0.12, gain: 0.09, cutoff: 3200 });
      });
      thump({ cutoff: 500, dur: 0.5, gain: 0.16, delay: 0.1 });
    },
    victory: function () {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) {
        blip({ type: 'triangle', freq: f, dur: 0.34, delay: i * 0.09, gain: 0.085, cutoff: 7000 });
      });
    },
    uiClick: function () {
      blip({ type: 'square', freq: 700, toFreq: 760, dur: 0.028, gain: 0.032, cutoff: 4200 });
    },
    uiBack: function () {
      blip({ type: 'square', freq: 400, toFreq: 320, dur: 0.035, gain: 0.032, cutoff: 2600 });
    },
    undo: function () {
      blip({ type: 'sine', freq: 700, toFreq: 320, dur: 0.1, gain: 0.06 });
    },
    redo: function () {
      blip({ type: 'sine', freq: 320, toFreq: 700, dur: 0.1, gain: 0.06 });
    }
  };

  Tetra.Audio = API;
})(window.Tetra = window.Tetra || {});
