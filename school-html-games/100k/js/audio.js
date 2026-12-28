/* 100K — Ambient Synthesized Background Music (Web Audio API, no assets)
 * Inspired by office-sim's warm lowpass-filtered ambient chord pad (Am -> F -> G -> Em).
 */
(function () {
  var G = (window.G = window.G || {});

  var PREF_KEY = "game100k_music_muted";
  var ctx = null;
  var master = null;
  var musicGain = null;
  var musicTimer = null;
  var musicStep = 0;
  var started = false;
  var muted = false;

  // Load mute preference safely
  try {
    muted = localStorage.getItem(PREF_KEY) === "1";
  } catch (e) {
    muted = false;
  }

  // Exact warm Am -> F -> G -> Em chord pad progression from office-sim
  var CHORDS = [
    [220.0, 261.63, 329.63],  // Am (A3, C4, E4)
    [174.61, 220.0, 261.63],  // F  (F3, A3, C4)
    [196.0, 246.94, 293.66],  // G  (G3, B3, D4)
    [164.81, 196.0, 246.94]   // Em (E3, G3, B3)
  ];

  // Soft occasional upper-register shimmer notes matching each chord
  var SHIMMER = [
    [523.25, 659.25], // C5, E5
    [440.0, 523.25],  // A4, C5
    [493.88, 587.33], // B4, D5
    [392.0, 493.88]   // G4, B4
  ];

  function init() {
    if (ctx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(ctx.destination);

      musicGain = ctx.createGain();
      musicGain.gain.value = 0.22;
      musicGain.connect(master);
    } catch (e) {
      ctx = null;
    }
  }

  function playChord() {
    if (!ctx || !musicGain || muted) return;
    if (ctx.state === "suspended") return;

    var idx = musicStep % CHORDS.length;
    var chord = CHORDS[idx];
    var shimmerNotes = SHIMMER[idx];
    musicStep++;

    var now = ctx.currentTime;
    var isNight = !!(G.state && G.state.isNight);
    var isRoom = !!(G.state && G.state.mode === "room");
    // Slightly softer/warmer filter at night or in bedroom mode
    var cutoff = isNight ? 740 : (isRoom ? 840 : 920);

    for (var i = 0; i < chord.length; i++) {
      var o = ctx.createOscillator();
      o.type = i === 0 ? "triangle" : "sine";
      o.frequency.value = chord[i];

      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.06 / (i + 1), now + 1.4);
      g.gain.linearRampToValueAtTime(0.0001, now + 7.4);

      var fl = ctx.createBiquadFilter();
      fl.type = "lowpass";
      fl.frequency.value = cutoff;

      o.connect(fl);
      fl.connect(g);
      g.connect(musicGain);

      o.start(now);
      o.stop(now + 7.6);
    }

    // Gentle delayed top note for cozy bedroom/Minecraft ambient vibe
    var pick = shimmerNotes[musicStep % shimmerNotes.length];
    var so = ctx.createOscillator();
    so.type = "sine";
    so.frequency.value = pick;

    var sg = ctx.createGain();
    var tStart = now + 2.2;
    sg.gain.setValueAtTime(0.0001, tStart);
    sg.gain.linearRampToValueAtTime(0.014, tStart + 0.6);
    sg.gain.exponentialRampToValueAtTime(0.0001, tStart + 3.8);

    var sfl = ctx.createBiquadFilter();
    sfl.type = "lowpass";
    sfl.frequency.value = cutoff + 250;

    so.connect(sfl);
    sfl.connect(sg);
    sg.connect(musicGain);

    so.start(tStart);
    so.stop(tStart + 4.0);
  }

  function startMusic() {
    if (!ctx || musicTimer) return;
    playChord();
    musicTimer = setInterval(playChord, 6400);
  }

  function resume() {
    init();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      try {
        var p = ctx.resume();
        if (p && typeof p.then === "function") {
          p.then(function () {
            if (!started) {
              started = true;
              startMusic();
            }
          }).catch(function () {});
          return;
        }
      } catch (e) {}
    }
    if (!started) {
      started = true;
      startMusic();
    }
  }

  function setMuted(m) {
    muted = !!m;
    try {
      localStorage.setItem(PREF_KEY, muted ? "1" : "0");
    } catch (e) {}
    if (!muted) {
      resume();
    }
    if (master && ctx) {
      var now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(muted ? 0 : 0.9, now, 0.08);
    }
    return muted;
  }

  function toggleMuted() {
    return setMuted(!muted);
  }

  function isMuted() {
    return muted;
  }

  G.audio = {
    resume: resume,
    setMuted: setMuted,
    toggleMuted: toggleMuted,
    isMuted: isMuted
  };
})();
