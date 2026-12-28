/* =========================================================================
   Roy's Pizzeria Offline  —  js/audio.js
   100% procedural Web Audio API SFX. No samples, no files, no network.
   ========================================================================= */
(function () {
  'use strict';
  var P = (window.Pizzeria = window.Pizzeria || {});
  var A = (P.audio = {});

  var ctx = null, master = null, muted = false, unlocked = false;
  var hum = null;

  function make() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (e) { return (ctx = null); }
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    return ctx;
  }

  A.unlock = function () {
    make();
    if (!ctx) return false;
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    unlocked = true;
    return true;
  };

  A.setMuted = function (m) {
    muted = !!m;
    if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.02);
    if (muted) A.humStop();
  };
  A.isMuted = function () { return muted; };
  A.ready = function () { return !!ctx && unlocked; };

  function now() { return ctx ? ctx.currentTime : 0; }

  /* ---- tiny synth helpers ------------------------------------------- */
  function tone(o) {
    if (!ctx || muted) return;
    var t0 = now() + (o.delay || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.freq, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + (o.dur || 0.2));
    var peak = o.gain == null ? 0.3 : o.gain;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.02, (o.dur || 0.2) * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.dur || 0.2));
    if (o.filter) {
      var f = ctx.createBiquadFilter();
      f.type = o.filter;
      f.frequency.setValueAtTime(o.ffreq || 900, t0);
      if (o.fto) f.frequency.exponentialRampToValueAtTime(o.fto, t0 + (o.dur || 0.2));
      osc.connect(f); f.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + (o.dur || 0.2) + 0.02);
  }

  function noise(o) {
    if (!ctx || muted) return;
    var dur = o.dur || 0.15;
    var t0 = now() + (o.delay || 0);
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var f = ctx.createBiquadFilter();
    f.type = o.filter || 'bandpass';
    f.frequency.setValueAtTime(o.freq || 1200, t0);
    if (o.fto) f.frequency.exponentialRampToValueAtTime(Math.max(60, o.fto), t0 + dur);
    f.Q.value = o.q == null ? 1.2 : o.q;
    var g = ctx.createGain();
    g.gain.setValueAtTime(o.gain == null ? 0.25 : o.gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  }

  /* ============================== SFX ================================ */

  /* door chime: two bright bell partials + a little shimmer */
  A.doorChime = function () {
    tone({ type: 'sine', freq: 987.77, dur: 0.5, gain: 0.22 });
    tone({ type: 'sine', freq: 1318.51, dur: 0.6, gain: 0.16, delay: 0.11 });
    tone({ type: 'triangle', freq: 2637.0, dur: 0.35, gain: 0.05, delay: 0.11 });
  };

  /* pencil scribble: rapid band-passed noise ticks */
  A.scribble = function () {
    for (var i = 0; i < 9; i++) {
      noise({ freq: 2200 + Math.random() * 1600, q: 2.2, dur: 0.055, gain: 0.11, delay: i * 0.052 });
    }
  };

  /* paper pin: soft card tap */
  A.pin = function () {
    noise({ freq: 1800, q: 1.0, dur: 0.06, gain: 0.16, filter: 'bandpass' });
    tone({ type: 'triangle', freq: 620, to: 420, dur: 0.07, gain: 0.1 });
  };

  /* wet plop for a topping landing */
  A.plop = function (pitch) {
    var f = 210 * (pitch || 1);
    tone({ type: 'sine', freq: f, to: f * 0.42, dur: 0.12, gain: 0.26 });
    noise({ freq: 900, fto: 260, q: 1.4, dur: 0.07, gain: 0.09 });
  };

  /* dough/sauce start */
  A.squish = function () {
    noise({ freq: 420, fto: 160, q: 0.9, dur: 0.2, gain: 0.16, filter: 'lowpass' });
  };

  /* oven door clunk */
  A.clunk = function () {
    tone({ type: 'square', freq: 150, to: 70, dur: 0.16, gain: 0.16, filter: 'lowpass', ffreq: 600 });
    noise({ freq: 380, q: 0.8, dur: 0.12, gain: 0.12, filter: 'lowpass' });
  };

  /* sizzling oven hum (loop) */
  A.humStart = function () {
    if (!ctx || muted || hum) return;
    var len = Math.floor(ctx.sampleRate * 1.0);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.35;
    var src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    var f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.6;
    var g = ctx.createGain();
    g.gain.value = 0.0;
    g.gain.setTargetAtTime(0.035, ctx.currentTime, 0.4);
    src.connect(f); f.connect(g); g.connect(master);
    src.start();
    hum = { src: src, gain: g };
  };
  A.humStop = function () {
    if (!hum || !ctx) return;
    try {
      hum.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.15);
      hum.src.stop(ctx.currentTime + 0.5);
    } catch (e) {}
    hum = null;
  };

  /* metallic timer ding */
  A.ding = function () {
    [1568, 2093, 3136].forEach(function (f, i) {
      tone({ type: 'triangle', freq: f, dur: 0.55 - i * 0.1, gain: 0.16 - i * 0.04, delay: i * 0.006 });
    });
    tone({ type: 'sine', freq: 784, dur: 0.4, gain: 0.1 });
  };

  /* rotary cutter zip */
  A.slice = function () {
    noise({ freq: 4200, fto: 900, q: 3.0, dur: 0.22, gain: 0.16, filter: 'bandpass' });
    tone({ type: 'sawtooth', freq: 780, to: 300, dur: 0.18, gain: 0.06, filter: 'bandpass', ffreq: 2000 });
  };

  /* knife on the stone */
  A.tap = function () {
    noise({ freq: 2600, q: 4.0, dur: 0.045, gain: 0.1 });
  };

  /* cash register */
  A.coins = function (n) {
    n = n || 4;
    var base = [1568, 1760, 2093, 2349, 2637, 3136];
    for (var i = 0; i < n; i++) {
      tone({ type: 'triangle', freq: base[i % base.length], dur: 0.14, gain: 0.12, delay: i * 0.055 });
      tone({ type: 'sine', freq: base[i % base.length] * 2, dur: 0.09, gain: 0.05, delay: i * 0.055 });
    }
    tone({ type: 'square', freq: 220, dur: 0.1, gain: 0.06, filter: 'lowpass', ffreq: 900 });
  };

  /* UI snap */
  A.click = function () {
    tone({ type: 'triangle', freq: 880, to: 660, dur: 0.07, gain: 0.1 });
  };

  /* purchase fanfare */
  A.buy = function () {
    [523, 659, 784, 1046].forEach(function (f, i) {
      tone({ type: 'triangle', freq: f, dur: 0.2, gain: 0.13, delay: i * 0.07 });
    });
  };

  /* wrong / denied */
  A.nope = function () {
    tone({ type: 'square', freq: 220, to: 140, dur: 0.16, gain: 0.1, filter: 'lowpass', ffreq: 800 });
  };

  /* customer leaving angry */
  A.angry = function () {
    tone({ type: 'sawtooth', freq: 320, to: 120, dur: 0.34, gain: 0.09, filter: 'lowpass', ffreq: 1200 });
  };

  /* star reward */
  A.star = function () {
    [1046, 1318, 1568].forEach(function (f, i) {
      tone({ type: 'sine', freq: f, dur: 0.3, gain: 0.1, delay: i * 0.09 });
    });
  };

  /* day end jingle */
  A.dayEnd = function () {
    [392, 523, 659, 784, 1046].forEach(function (f, i) {
      tone({ type: 'triangle', freq: f, dur: 0.3, gain: 0.12, delay: i * 0.13 });
    });
  };
})();
