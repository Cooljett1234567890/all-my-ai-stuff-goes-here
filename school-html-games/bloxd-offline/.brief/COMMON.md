Discuss nothing; build. You are one of four specialists on "Bloxd.io Offline",
a zero-dependency voxel sandbox + mini-game clone that runs by double-clicking
index.html over file:// on a low-end school Chromebook.

READ FIRST (in this order, they are short):
  /home/jett/Work/bloxd-offline/ARCHITECTURE.md
  /home/jett/Work/bloxd-offline/UI-CONTRACT.md
Then skim the two finished foundation modules so you reuse them instead of
reinventing: /home/jett/Work/bloxd-offline/js/textures.js and js/voxel.js
(BO.blocks, BO.World, BO.Physics, BO.WorldMesher, BO.Participant, BO.teamColor).

HARD RULES (a violation fails the file):
- ES5-flavoured classic scripts only: no `import`/`export`, no `type="module"`,
  no fetch/XHR, no CDN, no external assets, no build step. `window.BloxdOffline`
  namespace (`window.BO` alias exists). Wrap every file:
  `(function (BO) { 'use strict'; ... })(window.BloxdOffline = window.BloxdOffline || {});`
- 60 FPS on integrated Chromebook graphics: no per-frame allocation in loops
  that run each frame, no per-frame DOM writes, reuse THREE objects/geometries.
- Never edit files outside your assigned list. Never edit ARCHITECTURE.md,
  UI-CONTRACT.md, test/harness.js, js/textures.js, js/voxel.js, index.html.
- Sound, colours and copy: keep the Bloxd.io flat-vector look (crisp white/cyan
  buttons, semi-transparent dark panels).

VERIFY BEFORE YOU REPORT, with the shared headless harness:
  cd /home/jett/Work/bloxd-offline
  NODE_PATH=/usr/lib/node_modules/@playwright/cli/node_modules node test/run.js shot.png
It loads test/harness.html over file://, runs your module, prints
HARNESS_RESULT + page errors, and exits non-zero on any page error. A blank or
erroring result = not done. If you need a module-specific probe, write
test/check_<yourmodule>.js and run it with the same NODE_PATH; do not modify
test/harness.js.

REPORT BACK (short): files written, what the harness showed (copy the
HARNESS_RESULT steps relevant to you), known gaps. No essays.
