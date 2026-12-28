/* ==========================================================================
   BitLife Offline — js/audio.js
   Procedural Web Audio synth. Safe before a user gesture: sounds queue until
   unlock() runs on the first pointerdown/keydown. Never throws.
   ========================================================================== */
window.BitSim = window.BitSim || {};

(function () {
  'use strict';

  var MUTE_KEY = 'bitlife.mute';
  var ctx = null;
  var unlocked = false;
  var queue = [];
  var initDone = false;
  var master = null;

  function storageGet(key) {
    try {
      if (window.localStorage) return window.localStorage.getItem(key);
    } catch (e) {}
    return null;
  }

  function storageSet(key, val) {
    try {
      if (window.localStorage) window.localStorage.setItem(key, val);
    } catch (e) {}
  }

  var api = {
    muted: storageGet(MUTE_KEY) === '1',
    init: init,
    unlock: unlock,
    toggleMute: toggleMute,
    tap: function () { play('tap'); },
    pop: function () { play('pop'); },
    chime: function () { play('chime'); },
    fanfare: function () { play('fanfare'); },
    coin: function () { play('coin'); },
    buzz: function () { play('buzz'); },
    flatline: function () { play('flatline'); },
    grave: function () { play('grave'); },
    cash: function () { play('cash'); },
    error: function () { play('error'); }
  };

  function init() {
    if (initDone) return;
    initDone = true;
    api.muted = storageGet(MUTE_KEY) === '1';
    try {
      if (window.addEventListener) {
        window.addEventListener('pointerdown', unlock, { once: true, passive: true });
        window.addEventListener('keydown', unlock, { once: true });
        window.addEventListener('touchstart', unlock, { once: true, passive: true });
      }
    } catch (e) {}
  }

  function getCtor() {
    return window.AudioContext || window.webkitAudioContext || null;
  }

  function ensureContext() {
    if (ctx) return ctx;
    var Ctor = getCtor();
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch (e) {
      ctx = null;
      master = null;
    }
    return ctx;
  }

  function unlock() {
    if (unlocked) {
      if (ctx && ctx.state === 'suspended' && ctx.resume) {
        try { ctx.resume(); } catch (e) {}
      }
      return;
    }
    var c = ensureContext();
    if (!c) {
      unlocked = true;
      queue = [];
      return;
    }
    try {
      if (c.state === 'suspended' && c.resume) {
        var p = c.resume();
        if (p && p.catch) p.catch(function () {});
      }
    } catch (e) {}
    unlocked = true;
    var pending = queue.slice();
    queue = [];
    if (!api.muted) {
      for (var i = 0; i < pending.length; i++) synth(pending[i]);
    }
  }

  function toggleMute() {
    api.muted = !api.muted;
    storageSet(MUTE_KEY, api.muted ? '1' : '0');
    if (api.muted) {
      queue = [];
    } else {
      unlock();
    }
    return api.muted;
  }

  function play(name) {
    if (api.muted) return;
    if (!unlocked || !ctx) {
      if (queue.length < 24) queue.push(name);
      return;
    }
    synth(name);
  }

  function tone(freq, dur, type, gainVal, delay, slideTo) {
    if (!ctx || !master) return;
    try {
      var t0 = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (slideTo) {
        try { osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur); } catch (e) {}
      }
      var peak = Math.max(0.0001, gainVal === undefined ? 0.18 : gainVal);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.02, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    } catch (e) {}
  }

  function noise(dur, gainVal, delay) {
    if (!ctx || !master) return;
    try {
      var t0 = ctx.currentTime + (delay || 0);
      var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = ctx.createBufferSource();
      src.buffer = buf;
      var g = ctx.createGain();
      g.gain.value = gainVal === undefined ? 0.08 : gainVal;
      src.connect(g);
      g.connect(master);
      src.start(t0);
    } catch (e) {}
  }

  function synth(name) {
    if (!ctx || api.muted) return;
    try {
      if (ctx.state === 'suspended' && ctx.resume) {
        var p = ctx.resume();
        if (p && p.catch) p.catch(function () {});
      }
    } catch (e) {}
    switch (name) {
      case 'tap':
        tone(620, 0.045, 'sine', 0.12, 0, 520);
        break;
      case 'pop':
        tone(420, 0.07, 'triangle', 0.16, 0, 760);
        break;
      case 'chime':
        tone(523.25, 0.12, 'sine', 0.14, 0);
        tone(659.25, 0.12, 'sine', 0.14, 0.09);
        tone(783.99, 0.2, 'sine', 0.15, 0.18);
        break;
      case 'fanfare':
        tone(523.25, 0.11, 'triangle', 0.15, 0);
        tone(659.25, 0.11, 'triangle', 0.15, 0.1);
        tone(783.99, 0.11, 'triangle', 0.15, 0.2);
        tone(1046.5, 0.28, 'triangle', 0.17, 0.3);
        tone(523.25, 0.3, 'sine', 0.08, 0.3);
        tone(659.25, 0.3, 'sine', 0.08, 0.3);
        break;
      case 'coin':
        tone(987.77, 0.07, 'square', 0.07, 0);
        tone(1318.51, 0.16, 'square', 0.07, 0.06);
        break;
      case 'cash':
        tone(987.77, 0.06, 'square', 0.06, 0);
        tone(1318.51, 0.08, 'square', 0.06, 0.05);
        tone(1567.98, 0.16, 'triangle', 0.09, 0.11);
        noise(0.12, 0.04, 0.02);
        break;
      case 'buzz':
        tone(150, 0.18, 'sawtooth', 0.12, 0, 110);
        tone(110, 0.2, 'square', 0.07, 0.02);
        break;
      case 'error':
        tone(190, 0.09, 'square', 0.1, 0);
        tone(150, 0.12, 'square', 0.1, 0.1);
        break;
      case 'flatline':
        tone(880, 1.3, 'sine', 0.1, 0, 870);
        tone(440, 1.3, 'sine', 0.04, 0);
        break;
      case 'grave':
        tone(196, 0.5, 'triangle', 0.14, 0);
        tone(233.08, 0.5, 'triangle', 0.11, 0.06);
        tone(293.66, 0.7, 'triangle', 0.1, 0.12);
        tone(98, 0.8, 'sine', 0.12, 0.2);
        break;
      default:
        tone(600, 0.05, 'sine', 0.1, 0);
    }
  }

  window.BitSim.audio = api;
})();
