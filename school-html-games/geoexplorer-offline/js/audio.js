/* ============================================================================
   GeoExplorer Offline — js/audio.js
   Procedural Web Audio SFX. No audio files, no libraries.
   The AudioContext is created lazily on the first user gesture (unlock()).
   ========================================================================== */
window.GeoOffline = window.GeoOffline || {};

(function (G) {
  'use strict';

  var ctx = null;
  var master = null;
  var unlocked = false;
  var muted = false;
  var lastTickAt = 0;
  var noiseBuf = null;

  function AC() {
    return window.AudioContext || window.webkitAudioContext || null;
  }

  function ensure() {
    if (ctx) return ctx;
    var Ctor = AC();
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.55;
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 22;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.18;
      master.connect(comp);
      comp.connect(ctx.destination);
    } catch (e) {
      ctx = null;
      master = null;
    }
    return ctx;
  }

  function ready() {
    return !!(unlocked && ctx && master && !muted && ctx.state === 'running');
  }

  function makeNoise() {
    if (noiseBuf || !ctx) return noiseBuf;
    var len = Math.floor(ctx.sampleRate * 0.6);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  /* A single enveloped oscillator voice. */
  function tone(o) {
    if (!ready()) return;
    var t0 = ctx.currentTime + (o.delay || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.freq, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + o.dur);
    var peak = o.gain == null ? 0.2 : o.gain;
    var atk = o.attack == null ? 0.004 : o.attack;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    var node = osc;
    if (o.lowpass) {
      var lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = o.lowpass;
      node.connect(lp);
      node = lp;
    }
    node.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + o.dur + 0.03);
  }

  /* A filtered noise burst. */
  function noise(o) {
    if (!ready()) return;
    var buf = makeNoise();
    if (!buf) return;
    var t0 = ctx.currentTime + (o.delay || 0);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var f = ctx.createBiquadFilter();
    f.type = o.filter || 'bandpass';
    f.frequency.setValueAtTime(o.freq || 1200, t0);
    if (o.to) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.to), t0 + o.dur);
    f.Q.value = o.q == null ? 0.9 : o.q;
    var g = ctx.createGain();
    var peak = o.gain == null ? 0.15 : o.gain;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + (o.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + o.dur + 0.03);
  }

  var Audio = {
    /** Call from a real user gesture (pointerdown / keydown). */
    unlock: function () {
      var c = ensure();
      if (!c) return false;
      if (c.state === 'suspended') {
        try { c.resume(); } catch (e) {}
      }
      unlocked = true;
      return true;
    },

    isUnlocked: function () { return unlocked; },
    isMuted: function () { return muted; },

    setMuted: function (m) {
      muted = !!m;
      if (master && ctx) {
        try {
          master.gain.cancelScheduledValues(ctx.currentTime);
          master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.02);
        } catch (e) {
          master.gain.value = muted ? 0 : 0.55;
        }
      }
    },

    toggleMuted: function () {
      Audio.setMuted(!muted);
      return muted;
    },

    /* ---- individual sounds ------------------------------------------------ */

    /** Soft UI click. */
    click: function () {
      tone({ freq: 1500, to: 900, dur: 0.045, type: 'triangle', gain: 0.12 });
      noise({ freq: 3200, dur: 0.025, gain: 0.05, q: 1.4 });
    },

    /** Tiny hover tick (throttled). */
    tick: function () {
      var t = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      if (t - lastTickAt < 45) return;
      lastTickAt = t;
      tone({ freq: 2300, to: 1900, dur: 0.022, type: 'sine', gain: 0.05 });
    },

    /** Compass detent click as the heading crosses a cardinal tick. */
    compass: function () {
      tone({ freq: 980, to: 760, dur: 0.035, type: 'square', gain: 0.035, lowpass: 2400 });
      noise({ freq: 2600, dur: 0.03, gain: 0.06, q: 2 });
    },

    /** Pin drop thud. */
    thud: function () {
      tone({ freq: 150, to: 48, dur: 0.22, type: 'sine', gain: 0.55, attack: 0.006 });
      tone({ freq: 92, to: 40, dur: 0.16, type: 'triangle', gain: 0.22 });
      noise({ freq: 420, to: 120, dur: 0.09, gain: 0.22, filter: 'lowpass', q: 0.7 });
    },

    /** Guess locked in. */
    lock: function () {
      tone({ freq: 520, to: 660, dur: 0.09, type: 'triangle', gain: 0.16 });
      tone({ freq: 780, to: 1040, dur: 0.14, type: 'sine', gain: 0.14, delay: 0.07 });
    },

    /** Score count-up tick; pass a 0..1 progress for rising pitch. */
    count: function (p) {
      var k = typeof p === 'number' ? Math.max(0, Math.min(1, p)) : 0;
      tone({ freq: 620 + k * 620, dur: 0.035, type: 'sine', gain: 0.07 });
    },

    /** 5000-point chime: bright bell arpeggio. */
    chime: function () {
      var notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      for (var i = 0; i < notes.length; i++) {
        var d = i * 0.085;
        tone({ freq: notes[i], dur: 1.15, type: 'sine', gain: 0.2, delay: d, attack: 0.008 });
        tone({ freq: notes[i] * 2, dur: 0.7, type: 'sine', gain: 0.07, delay: d });
        tone({ freq: notes[i] * 3.01, dur: 0.35, type: 'sine', gain: 0.03, delay: d });
      }
      noise({ freq: 5200, dur: 0.5, gain: 0.035, q: 0.8, delay: 0.02 });
    },

    /** Game start motif. */
    start: function () {
      var notes = [392, 523.25, 659.25, 783.99];
      for (var i = 0; i < notes.length; i++) {
        tone({ freq: notes[i], dur: 0.24, type: 'triangle', gain: 0.15, delay: i * 0.075 });
        tone({ freq: notes[i] * 2, dur: 0.16, type: 'sine', gain: 0.05, delay: i * 0.075 });
      }
    },

    /** Reveal whoosh. */
    reveal: function () {
      noise({ freq: 320, to: 2600, dur: 0.42, gain: 0.1, q: 0.7, attack: 0.08 });
      tone({ freq: 220, to: 440, dur: 0.35, type: 'sine', gain: 0.08, attack: 0.08 });
    },

    /** Streak broken / time up. */
    fail: function () {
      tone({ freq: 392, to: 330, dur: 0.22, type: 'triangle', gain: 0.16 });
      tone({ freq: 294, to: 196, dur: 0.42, type: 'triangle', gain: 0.16, delay: 0.16 });
    },

    /** New personal best fanfare. */
    win: function () {
      var notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
      var times = [0, 0.1, 0.2, 0.3, 0.44, 0.54, 0.66];
      for (var i = 0; i < notes.length; i++) {
        tone({ freq: notes[i], dur: i === notes.length - 1 ? 0.9 : 0.26, type: 'triangle', gain: 0.16, delay: times[i] });
        tone({ freq: notes[i] * 2, dur: 0.2, type: 'sine', gain: 0.05, delay: times[i] });
      }
    },

    /** Blitz countdown warning tick. */
    warn: function () {
      tone({ freq: 880, dur: 0.07, type: 'square', gain: 0.07, lowpass: 1800 });
    }
  };

  G.Audio = Audio;
})(window.GeoOffline);
