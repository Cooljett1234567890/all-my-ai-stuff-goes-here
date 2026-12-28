/* test/check_audio.js — module probe for js/audio.js (BO.Sfx).
   Injects js/audio.js into an about:blank page so the module can be exercised
   without the rest of the stack, then prints a result object. Exits non-zero on
   a page error or a failed assertion.
   usage: NODE_PATH=/usr/lib/node_modules/@playwright/cli/node_modules node test/check_audio.js */
const path = require('path');
const { chromium } = require('playwright');

const AUDIO = path.resolve(__dirname, '../js/audio.js');
const MAX_VOICE_MS = 400;      /* spec: every effect shorter than 400 ms */

(async () => {
  const launchArgs = ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'];
  let browser;
  try {
    browser = await chromium.launch({ args: launchArgs });
  } catch (e) {
    browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: launchArgs.concat(['--no-sandbox']) });
  }
  const page = await browser.newPage();
  const logs = [];
  page.on('console', m => { if (m.type() === 'error') logs.push('console: ' + m.text()); });
  page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));

  await page.goto('about:blank');
  await page.addScriptTag({ path: AUDIO });

  const result = await page.evaluate(async (maxVoiceMs) => {
    const out = { ok: true, steps: {}, failures: [] };
    const Sfx = window.BloxdOffline && window.BloxdOffline.Sfx;
    const expect = (name, cond, detail) => {
      if (cond) out.steps[name] = detail === undefined ? true : detail;
      else { out.steps[name] = 'FAIL'; out.failures.push(name); }
    };

    expect('exists', !!Sfx);
    if (!Sfx) { out.ok = false; return out; }

    const names = Object.keys(Sfx.names || {});
    expect('names>=12', names.length >= 12, names.length + ' names');

    let state;
    try { state = Sfx.init() ? 'init:true' : 'init:false'; } catch (e) { state = 'threw: ' + e.message; }
    expect('init-no-throw', state === 'init:true', state);
    expect('init-idempotent', Sfx.init() === true);
    expect('ready', Sfx.ready === true, 'available=' + Sfx.available);

    const required = ['step', 'place', 'break', 'swing', 'hit', 'hurt', 'bedbreak',
      'coin', 'ding', 'jump', 'fall', 'win', 'lose', 'click', 'error'];
    const missing = required.filter(n => names.indexOf(n) < 0);
    expect('all-required-names', missing.length === 0, missing.join(',') || 'complete');

    /* ---- measure each voice's total length on a silent AudioContext that
       records scheduled start/stop times (no real audio graph needed). */
    function probeCtx() {
      const probe = { start: null, longest: 0, open: 0 };
      const g = () => ({
        gain: { value: 1, setValueAtTime(){}, linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){},
                cancelScheduledValues(){}, setTargetAtTime(){} },
        connect(){}, disconnect(){}
      });
      const source = (extra) => {
        const n = Object.assign({
          connect(){}, disconnect(){},
          start(t) {
            if (probe.start === null) probe.start = t;
            probe.open++;
          },
          stop(t) {
            probe.open--;
            probe.longest = Math.max(probe.longest, (t - probe.start) * 1000);
          }
        }, extra);
        return n;
      };
      const ctx = {
        currentTime: 1, sampleRate: 44100, state: 'running', destination: {},
        createGain: g,
        createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
        createBufferSource: () => source({ buffer: null, playbackRate: { value: 1 } }),
        createOscillator: () => source({
          type: 'sine', frequency: { value: 1, setValueAtTime(){}, exponentialRampToValueAtTime(){} }
        }),
        createBiquadFilter: () => ({
          type: 'lowpass', connect(){}, disconnect(){},
          frequency: { value: 1, setValueAtTime(){}, exponentialRampToValueAtTime(){} },
          Q: { value: 1, setValueAtTime(){} }
        }),
        createStereoPanner: () => ({ pan: { value: 0 }, connect(){}, disconnect(){} }),
        close(){}
      };
      return { ctx, probe };
    }

    const RealAC = window.AudioContext;
    const durations = {};
    required.forEach(n => {
      const { ctx, probe } = probeCtx();
      window.AudioContext = function () { return ctx; };
      Sfx.dispose();
      Sfx.init();
      Sfx.play(n, { volume: 0.5, pitch: 1.1, pan: -0.4 });
      durations[n] = probe.start === null ? 'silent' :
        (probe.open !== 0 ? 'unbalanced(' + probe.open + ')' : Math.round(probe.longest));
    });
    window.AudioContext = RealAC;
    Sfx.dispose();

    out.steps.durationsMs = durations;
    const long = required.filter(n => typeof durations[n] !== 'number' || durations[n] > maxVoiceMs);
    expect('voices<400ms', long.length === 0, long.join(',') || 'all short');
    const leaks = required.filter(n => typeof durations[n] !== 'number');
    expect('voices-stop-sources', leaks.length === 0, leaks.join(',') || 'all balanced');

    /* ---- real context behaviour */
    Sfx.init();
    let played = 0;
    required.forEach(n => { if (Sfx.play(n, { volume: 0.5, pitch: 1.1, pan: -0.4, delay: 0.01 })) played++; });
    expect('play-all', played === required.length, played + '/' + required.length);
    expect('play-coerces-opts', Sfx.play('step', { pitch: '2', volume: 2, pan: 5, delay: -1 }) === true);
    expect('play-unknown-name', Sfx.play('nope') === false);

    const vol = Sfx.setVolume(0.3);
    expect('setVolume', vol === 0.3, String(vol));
    expect('mute-on', Sfx.mute(true) === true && Sfx.muted === true);
    expect('mute-toggles', Sfx.mute() === false && Sfx.muted === false);
    expect('mute-off', Sfx.mute(false) === false && Sfx.muted === false);
    expect('duck-0', Sfx.duck(0) === 0, 'play-while-ducked=' + Sfx.play('click'));
    expect('duck-restore', Sfx.duck(1) === 1);

    expect('startMusic', Sfx.startMusic() === true);
    await new Promise(r => setTimeout(r, 400));
    expect('music-tick', Sfx.musicPlaying() === true);
    expect('startMusic-idempotent', Sfx.startMusic() === true);
    expect('stopMusic', Sfx.stopMusic() === true && Sfx.musicPlaying() === false);
    expect('stopMusic-idempotent', Sfx.stopMusic() === false);

    Sfx.dispose();
    expect('dispose', Sfx.ready === false);

    out.ok = out.failures.length === 0;
    return out;
  }, MAX_VOICE_MS);

  /* second page: no Web Audio at all must stay silent and never throw */
  const bare = await browser.newPage();
  const bareLogs = [];
  bare.on('pageerror', e => bareLogs.push('PAGEERROR: ' + e.message));
  await bare.goto('about:blank');
  await bare.evaluate(() => {
    window.AudioContext = undefined;
    window.webkitAudioContext = undefined;
  });
  await bare.addScriptTag({ path: AUDIO });
  const noAudio = await bare.evaluate(() => {
    const S = window.BloxdOffline.Sfx;
    return {
      init: S.init(), available: S.available, ready: S.ready,
      play: S.play('step'), music: S.startMusic(),
      duck: S.duck(0), setVolume: S.setVolume(0.5), mute: S.mute(true),
      names: Object.keys(S.names).length
    };
  });

  console.log(JSON.stringify({ result, noAudio, logs: logs.concat(bareLogs) }, null, 1));
  await browser.close();

  const failed = !result.ok ||
    noAudio.init !== false || noAudio.available !== false || noAudio.play !== false ||
    noAudio.music !== false || noAudio.names < 12 ||
    logs.some(l => l.startsWith('PAGEERROR')) || bareLogs.length > 0;
  process.exit(failed ? 1 : 0);
})();
