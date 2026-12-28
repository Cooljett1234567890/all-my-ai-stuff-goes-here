# TASK A — js/audio.js (BO.Sfx)

Own exactly one file: js/audio.js. Read .brief/COMMON.md first.

Implement procedural Web Audio synthesis, no sample files, browser-safe on
file:// and inside a school Chromebook's throttled audio stack:

BO.Sfx.init()                 // lazy AudioContext; call from a user gesture; idempotent
BO.Sfx.play(name, opts)       // opts: {volume, pitch, pan, delay}
BO.Sfx.setVolume(0..1) / BO.Sfx.mute(bool) / BO.Sfx.muted
BO.Sfx.startMusic() / BO.Sfx.stopMusic()
BO.Sfx.names                  // map of sound name -> short description (harness counts it)
BO.Sfx.ready                  // bool

Required sounds, each recognisably different and short (<400 ms except music):
  step      soft filtered noise tick, pit+vol vary with the `pitch` opt for grass/stone
  place     woody "pop" (short sine blip + click), pitch up slightly each place
  break     crunchy noise burst with a quick downward sweep
  swing     airy sword swoosh (bandpassed noise sweep)
  hit       meaty impact (low thud + click)
  hurt      player pain thud, slightly detuned
  bedbreak  rising alarm siren + boom, the loudest event in the game
  coin      two-note bright chime (shop purchase)
  ding      parkour checkpoint bell with a little shimmer tail
  jump      breathy up-blip
  fall      whoosh down + soft impact
  win       short 5-note major fanfare
  lose      two descending minor notes
  click     UI tick
  error     dull buzz for "can't afford"

Rules: build a small helper layer (makeGain, noise buffer created once and
reused, master gain node), dispose nodes via stop() so nothing leaks, guard
against AudioContext being suspended (`ctx.resume()`), and never throw when
audio is unavailable (headless Chromium): wrap in try/catch and set
BO.Sfx.available=false instead. Music is a tiny generated loop (pad + arpeggio,
~8 bars) that must stay under 20% CPU and be OFF by default; startMusic() is
only called from the pause menu.

Also add: BO.Sfx.duck(amount) used by the boss key so the game silences
instantly without stopping the context.

Harness check: BO.Sfx.init() must not throw in headless Chromium and
Object.keys(BO.Sfx.names).length must be >= 12.
