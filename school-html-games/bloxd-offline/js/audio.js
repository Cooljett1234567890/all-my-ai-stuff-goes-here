/* js/audio.js — BO.Sfx: 100% procedural sound effects and a tiny music loop.
   No sample files. One shared noise buffer, one master gain, one duck gain.
   Every voice stops on its own schedule so nodes are collected; every entry
   point is wrapped so a missing/throttled AudioContext can never throw into
   the game. */
(function (BO) {
  'use strict';

  /* ------------------------------------------------------------- constants */

  var NOISE_SECONDS = 1;          /* single reusable noise buffer, ~1 s */
  var MASTER_LEVEL = 0.7;         /* headroom so stacked events do not clip */
  var DUCK_TAU = 0.015;           /* boss key: silence in ~30 ms */

  /* names -> one-line description (harness counts these) */
  var NAMES = {
    step: 'soft filtered noise tick, pitch tracks the ground block',
    place: 'woody pop: sine blip plus click, rises per consecutive place',
    break: 'crunchy noise burst with a fast downward sweep',
    swing: 'airy sword swoosh, bandpassed noise sweep',
    hit: 'meaty impact: low thud plus click',
    hurt: 'slightly detuned player pain thud',
    bedbreak: 'rising alarm siren plus boom, loudest event in the game',
    coin: 'two-note bright chime for purchases',
    ding: 'parkour checkpoint bell with a shimmering tail',
    jump: 'breathy rising blip',
    fall: 'falling whoosh into a soft impact',
    win: 'five-note major fanfare',
    lose: 'two descending minor notes',
    click: 'crisp UI tick',
    error: 'dull buzz for "cannot afford"'
  };

  /* ------------------------------------------------------------ module state */

  var ctx = null;
  var master = null;              /* volume * mute * duck */
  var duckGain = null;            /* boss-key output gate, 0..1 */
  var noiseBuf = null;

  var volume = MASTER_LEVEL;      /* 0..MASTER_LEVEL */
  var muted = false;
  var ducked = 1;                 /* 0 = silenced by the boss key */
  var initFailed = false;         /* do not retry a broken audio stack every call */

  var music = null;               /* { timer, padGain, arpGain, filter, bar, nextBarAt, stopped } */
  var placeStreak = 0;            /* place() climbs in pitch per quick placement */
  var lastPlaceAt = 0;

  var Sfx = {};

  /* --------------------------------------------------------------- helpers */

  function now() {
    return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  }

  function clamp01(v) {
    v = +v;
    if (!isFinite(v)) return 1;
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }

  /* voice gain feeding the ducked master, optionally through a stereo panner */
  function makeGain(pan) {
    var g = ctx.createGain();
    if (pan) { g.connect(pan); pan.connect(duckGain); }
    else g.connect(duckGain);
    return g;
  }

  /* percussive envelope: near-silent -> peak -> silence at t1 */
  function env(g, t0, peak, t1, attack) {
    var a = attack === undefined ? 0.004 : attack;
    var p = peak > 0.0001 ? peak : 0.0001;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(p, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t1);
  }

  /* one shared noise buffer, built on first use */
  function ensureNoise() {
    if (noiseBuf || !ctx) return noiseBuf;
    var len = Math.floor(ctx.sampleRate * NOISE_SECONDS);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    var v = 0x1a2b3c4d;
    for (var i = 0; i < len; i++) {
      v ^= v << 13; v >>>= 0;
      v ^= v >> 17;
      v ^= v << 5; v >>>= 0;
      d[i] = (v / 4294967296) * 2 - 1;
    }
    return noiseBuf;
  }

  /* starts a slice of the shared noise buffer; the caller wires it onward */
  function noise(t0, dur) {
    var src = ctx.createBufferSource();
    src.buffer = ensureNoise();
    src.start(t0, Math.random() * 0.9);
    src.stop(t0 + dur + 0.02);
    return src;
  }

  /* oscillator with optional pitch sweep; canned percussive envelope */
  function tone(type, f0, f1, t0, dur, peak, pan) {
    var o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1 > 1 ? f1 : 1, t0 + dur);
    var g = makeGain(pan);
    env(g, t0, peak, t0 + dur);
    o.connect(g);
    o.start(t0);
    o.stop(t0 + dur + 0.01);
    return o;
  }

  function biquad(type, freq, q, t0) {
    var b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.setValueAtTime(freq, t0);
    if (q) b.Q.setValueAtTime(q, t0);
    return b;
  }

  function panner(pan) {
    if (!pan || !ctx.createStereoPanner) return null;
    var p = ctx.createStereoPanner();
    p.pan.value = pan < -1 ? -1 : pan > 1 ? 1 : pan;
    return p;
  }

  /* ---------------------------------------------------------------- context */

  function applyLevel() {
    if (!master || !ctx) return;
    var target = muted ? 0 : volume * ducked;
    try {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(target, ctx.currentTime, DUCK_TAU);
    } catch (e) {
      master.gain.value = target;
    }
  }

  /* lazy and idempotent; a real gesture is still needed for playback */
  Sfx.init = function () {
    if (ctx) {
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      return true;
    }
    if (initFailed) return false;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { initFailed = true; Sfx.available = false; return false; }
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : volume * ducked;
      duckGain = ctx.createGain();
      duckGain.gain.value = 1;
      duckGain.connect(master);
      master.connect(ctx.destination);
      Sfx.available = true;
      Sfx.ready = true;
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      return true;
    } catch (e) {
      ctx = null; master = null; duckGain = null;
      initFailed = true;
      Sfx.available = false;
      Sfx.ready = false;
      return false;
    }
  };

  Sfx.available = true;           /* optimistic until init() proves otherwise */
  Sfx.ready = false;
  Sfx.muted = false;
  Sfx.names = NAMES;

  /* ------------------------------------------------------------- controls */

  Sfx.setVolume = function (v) {
    volume = clamp01(v === undefined ? 1 : v) * MASTER_LEVEL;
    applyLevel();
    return volume / MASTER_LEVEL;
  };

  Sfx.mute = function (on) {
    muted = on === undefined ? !muted : !!on;
    Sfx.muted = muted;
    applyLevel();
    return muted;
  };

  /* boss key: amount 0 silences, 1 restores; the context keeps running */
  Sfx.duck = function (amount) {
    ducked = clamp01(amount === undefined ? 0 : amount);
    applyLevel();
    return ducked;
  };

  /* ------------------------------------------------------------ dispatcher */

  /* opts: { volume, pitch, pan, delay } */
  Sfx.play = function (name, opts) {
    try {
      if (!Sfx.available || initFailed) return false;
      if (!ctx && !Sfx.init()) return false;
      if (!ctx || !duckGain) return false;
      var voice = VOICES[name];
      if (!voice) return false;
      if (muted || ducked < 0.001) return true;   /* swallowed whole, no work */
      opts = opts || {};
      var delay = +opts.delay;
      var t = ctx.currentTime + (delay > 0 ? delay : 0) + 0.002;
      var v = clamp01(opts.volume === undefined ? 1 : opts.volume);
      var p = +opts.pitch;
      if (!isFinite(p) || p <= 0) p = 1;
      if (p < 0.25) p = 0.25;
      if (p > 4) p = 4;
      var pan = +opts.pan;
      voice(t, v, p, isFinite(pan) && pan !== 0 ? panner(pan) : null);
      return true;
    } catch (e) {
      return false;
    }
  };

  /* ------------------------------------------------------------- voices */

  var VOICES = {};

  /* soft filtered noise tick; pitch tracks the block underfoot */
  VOICES.step = function (t, v, p, pan) {
    var dur = 0.07;
    var bp = biquad('bandpass', 900 * p, 1.1, t);
    bp.frequency.exponentialRampToValueAtTime(500 * p, t + dur);
    var g = makeGain(pan);
    env(g, t, 0.14 * v, t + dur, 0.002);
    var n = noise(t, dur);
    n.connect(bp); bp.connect(g);
  };

  /* woody pop: sine blip plus click, pitch climbs with consecutive places */
  VOICES.place = function (t, v, p, pan) {
    var streak = (now() - lastPlaceAt < 900) ? Math.min(placeStreak, 7) : 0;
    placeStreak = streak + 1;
    lastPlaceAt = now();
    var f = 300 * p * Math.pow(1.06, streak);
    tone('sine', f, f * 1.7, t, 0.11, 0.2 * v, pan);
    var hp = biquad('highpass', 2600, 0.7, t);
    var g = makeGain(pan);
    env(g, t, 0.09 * v, t + 0.03, 0.001);
    var n = noise(t, 0.03);
    n.connect(hp); hp.connect(g);
  };

  /* crunchy burst with a quick downward sweep */
  VOICES['break'] = function (t, v, p, pan) {
    var dur = 0.19;
    var lp = biquad('lowpass', 2400 * p, 0.9, t);
    lp.frequency.exponentialRampToValueAtTime(320, t + dur);
    var g = makeGain(pan);
    env(g, t, 0.2 * v, t + dur, 0.002);
    var n = noise(t, dur);
    n.connect(lp); lp.connect(g);
    tone('triangle', 160 * p, 70, t, 0.09, 0.09 * v, pan);
  };

  /* airy sword swoosh: bandpassed noise sweeping up then down */
  VOICES.swing = function (t, v, p, pan) {
    var dur = 0.22;
    var bp = biquad('bandpass', 700 * p, 1.6, t);
    bp.frequency.exponentialRampToValueAtTime(2600 * p, t + dur * 0.45);
    bp.frequency.exponentialRampToValueAtTime(900 * p, t + dur);
    var g = makeGain(pan);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.13 * v, t + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    var n = noise(t, dur);
    n.connect(bp); bp.connect(g);
  };

  /* meaty impact: low thud plus click */
  VOICES.hit = function (t, v, p, pan) {
    tone('sine', 150 * p, 52, t, 0.16, 0.3 * v, pan);
    var lp = biquad('lowpass', 1400, 0.8, t);
    var g = makeGain(pan);
    env(g, t, 0.14 * v, t + 0.05, 0.001);
    var n = noise(t, 0.05);
    n.connect(lp); lp.connect(g);
  };

  /* player pain thud, slightly detuned */
  VOICES.hurt = function (t, v, p, pan) {
    tone('sawtooth', 190 * p, 90 * p, t, 0.24, 0.13 * v, pan);
    tone('sine', 189 * p, 86 * p, t + 0.006, 0.24, 0.16 * v, pan);
    var lp = biquad('lowpass', 900, 1.2, t);
    var g = makeGain(pan);
    env(g, t, 0.1 * v, t + 0.08, 0.003);
    var n = noise(t, 0.08);
    n.connect(lp); lp.connect(g);
  };

  /* rising alarm siren plus boom — loudest thing in the game */
  VOICES.bedbreak = function (t, v, p, pan) {
    for (var i = 0; i < 3; i++) {
      var t0 = t + i * 0.09;
      var dur = 0.12;
      var o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(520 * p, t0);
      o.frequency.exponentialRampToValueAtTime(1100 * p, t0 + dur);
      var g = makeGain(pan);
      env(g, t0, 0.1 * v, t0 + dur, 0.008);
      o.connect(g);
      o.start(t0);
      o.stop(t0 + dur + 0.01);
    }
    tone('sine', 90, 34, t + 0.04, 0.26, 0.42 * v, null);
    var lp = biquad('lowpass', 700, 0.8, t + 0.04);
    lp.frequency.exponentialRampToValueAtTime(180, t + 0.28);
    var ng = makeGain(null);
    env(ng, t + 0.04, 0.22 * v, t + 0.28, 0.004);
    var n = noise(t + 0.04, 0.26);
    n.connect(lp); lp.connect(ng);
  };

  /* two-note bright chime */
  VOICES.coin = function (t, v, p, pan) {
    tone('triangle', midi(88) * p, midi(88) * p, t, 0.09, 0.16 * v, pan);
    tone('triangle', midi(95) * p, midi(95) * p, t + 0.075, 0.15, 0.14 * v, pan);
    tone('sine', midi(100) * p, midi(100) * p, t + 0.075, 0.12, 0.05 * v, pan);
  };

  /* checkpoint bell with a shimmer tail */
  VOICES.ding = function (t, v, p, pan) {
    tone('sine', midi(84) * p, midi(84) * p, t, 0.32, 0.2 * v, pan);
    tone('sine', midi(91) * p, midi(91) * p, t + 0.01, 0.24, 0.09 * v, pan);
    tone('sine', midi(96) * p, midi(96) * p, t + 0.06, 0.2, 0.05 * v, pan);
    tone('sine', midi(103) * p, midi(103) * p, t + 0.1, 0.16, 0.03 * v, pan);
  };

  /* breathy rising blip */
  VOICES.jump = function (t, v, p, pan) {
    var dur = 0.13;
    var bp = biquad('bandpass', 600 * p, 1.4, t);
    bp.frequency.exponentialRampToValueAtTime(1800 * p, t + dur);
    var g = makeGain(pan);
    env(g, t, 0.11 * v, t + dur, 0.01);
    var n = noise(t, dur);
    n.connect(bp); bp.connect(g);
    tone('sine', 260 * p, 520 * p, t, 0.09, 0.07 * v, pan);
  };

  /* falling whoosh into a soft impact */
  VOICES['fall'] = function (t, v, p, pan) {
    var dur = 0.26;
    var lp = biquad('lowpass', 2200, 0.8, t);
    lp.frequency.exponentialRampToValueAtTime(380, t + dur);
    var g = makeGain(pan);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.13 * v, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    var n = noise(t, dur);
    n.connect(lp); lp.connect(g);
    tone('sine', 110, 48, t + dur * 0.8, 0.1, 0.22 * v, pan);
  };

  /* five-note major fanfare */
  VOICES.win = function (t, v, p, pan) {
    var notes = [72, 76, 79, 84, 88];
    for (var i = 0; i < notes.length; i++) {
      var t0 = t + i * 0.06;
      var dur = i === notes.length - 1 ? 0.08 : 0.07;
      tone('triangle', midi(notes[i]) * p, midi(notes[i]) * p, t0, dur, 0.16 * v, pan);
      tone('sine', midi(notes[i] + 12) * p, midi(notes[i] + 12) * p, t0, dur * 0.6, 0.04 * v, pan);
    }
  };

  /* two descending minor notes */
  VOICES.lose = function (t, v, p, pan) {
    tone('triangle', midi(67) * p, midi(67) * p, t, 0.12, 0.17 * v, pan);
    tone('triangle', midi(60) * p, midi(60) * p, t + 0.12, 0.16, 0.15 * v, pan);
    tone('sine', midi(55) * p, midi(55) * p, t + 0.12, 0.16, 0.06 * v, pan);
  };

  /* crisp UI tick */
  VOICES.click = function (t, v, p, pan) {
    tone('square', 1200 * p, 900 * p, t, 0.028, 0.06 * v, pan);
    var hp = biquad('highpass', 3000, 0.7, t);
    var g = makeGain(pan);
    env(g, t, 0.05 * v, t + 0.015, 0.001);
    var n = noise(t, 0.015);
    n.connect(hp); hp.connect(g);
  };

  /* dull buzz for "cannot afford" */
  VOICES.error = function (t, v, p, pan) {
    var o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(150 * p, t);
    o.frequency.setValueAtTime(120 * p, t + 0.06);
    var lp = biquad('lowpass', 900, 1.1, t);
    var g = makeGain(pan);
    env(g, t, 0.09 * v, t + 0.16, 0.006);
    o.connect(lp); lp.connect(g);
    o.start(t);
    o.stop(t + 0.18);
  };

  /* ---------------------------------------------------------------- music */

  /* ~8 bars: detuned pad plus arpeggio, scheduled bar-by-bar off a timer so
     no per-frame work happens and the loop stays well under 20% CPU. */
  var MUSIC_BPM = 96;
  var MUSIC_BARS = 8;
  var MUSIC_ROOT = 48;           /* C3 */
  var MUSIC_CHORDS = [           /* semitone offsets from C3 */
    [0, 4, 7, 11], [5, 9, 12, 16], [9, 12, 16, 19], [7, 11, 14, 17],
    [0, 4, 7, 11], [5, 9, 12, 16], [7, 11, 14, 18], [7, 11, 14, 17]
  ];

  function scheduleBar(bar, t0, beat) {
    var chord = MUSIC_CHORDS[bar % MUSIC_CHORDS.length];
    var i, k, s, o, g;
    var barEnd = t0 + beat * 4;
    for (i = 0; i < chord.length; i++) {
      var f = midi(MUSIC_ROOT + chord[i]);
      for (k = 0; k < 2; k++) {
        o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = f * (k ? 1.003 : 0.997);
        g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.018, t0 + beat * 1.2);
        g.gain.linearRampToValueAtTime(0.014, t0 + beat * 3);
        g.gain.linearRampToValueAtTime(0.0001, barEnd);
        o.connect(g); g.connect(music.padGain);
        o.start(t0); o.stop(barEnd + 0.02);
      }
    }
    var step = beat * 0.5;
    for (s = 0; s < 8; s++) {
      var note = MUSIC_ROOT + 12 + chord[s % chord.length] + (s >= 4 ? 12 : 0);
      var at = t0 + s * step;
      o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = midi(note);
      g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.026, at + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, at + step * 0.9);
      o.connect(g); g.connect(music.arpGain);
      o.start(at); o.stop(at + step + 0.01);
    }
  }

  function musicTick() {
    if (!music || music.stopped || !ctx) return;
    var beat = 60 / MUSIC_BPM;
    var barLen = beat * 4;
    var guard = 0;
    while (music.nextBarAt < ctx.currentTime + barLen * 1.5 && guard++ < 4) {
      var t0 = music.nextBarAt > ctx.currentTime + 0.05 ? music.nextBarAt : ctx.currentTime + 0.05;
      scheduleBar(music.bar, t0, beat);
      music.bar = (music.bar + 1) % MUSIC_BARS;
      music.nextBarAt = t0 + barLen;
    }
  }

  Sfx.startMusic = function () {
    try {
      if (music) return true;
      if (!Sfx.available || initFailed) return false;
      if (!ctx && !Sfx.init()) return false;
      if (!ctx) return false;
      var pad = ctx.createGain();
      var arp = ctx.createGain();
      pad.gain.value = 0.9;
      arp.gain.value = 0.8;
      var lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1800;
      lp.Q.value = 0.4;
      pad.connect(lp);
      arp.connect(lp);
      lp.connect(duckGain);
      music = {
        padGain: pad, arpGain: arp, filter: lp, timer: 0,
        bar: 0, nextBarAt: ctx.currentTime + 0.1, stopped: false
      };
      musicTick();
      music.timer = setInterval(musicTick, 250);
      return true;
    } catch (e) {
      music = null;
      return false;
    }
  };

  Sfx.stopMusic = function () {
    if (!music) return false;
    try {
      clearInterval(music.timer);
      music.stopped = true;
      music.padGain.disconnect();
      music.arpGain.disconnect();
      music.filter.disconnect();
    } catch (e) {}
    music = null;
    return true;
  };

  Sfx.musicPlaying = function () { return !!music; };

  /* ---------------------------------------------------------------- export */

  Sfx.dispose = function () {
    Sfx.stopMusic();
    try {
      if (ctx && ctx.state !== 'closed') ctx.close();
    } catch (e) {}
    ctx = null; master = null; duckGain = null;
    noiseBuf = null;              /* AudioBuffers die with their context */
    ducked = 1;
    Sfx.ready = false;
  };

  BO.Sfx = Sfx;
})(window.BloxdOffline = window.BloxdOffline || {});
