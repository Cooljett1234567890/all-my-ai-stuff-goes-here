# Council audit — Bloxd.io Offline

- **Project id:** `school-bloxd-offline` · **Repo:** `all-my-ai-stuff-goes-here` · **Path:** `/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/bloxd-offline`
- **Snapshot:** Size: 1.1M; files counted: 22 · Git: branch `main`, commits: 7, last: a985d83|2026-12-27|Cooljett1234567890|Merge remote main into main · Top level: .brief/ (28K), ARCHITECTURE.md (9.0K), UI-CONTRACT.md (8.9K), art/ (0), css/ (28K), index.html (11.8K), js/ (292K), libs/ (704K), test/ (32K) · Entry/build files present: index.html · CI workflows: none found
- **Verdict:** **FINISH — high priority** — council average **7.33/10** across 3 valid scoring seats

## Score table

| Seat | Model (reported) | Score | Worth finishing | Dead | Effort |
|---|---|---|---|---|---|
| Gemini 4 Hydrogen — Antigravity | `gemini-4-hydrogen-high` | **7/10** | yes | no | M |
| Gemini Helium — Antigravity | `gemini-helium-high` | **7/10** | yes | no | S |
| GPT-6 Luna — Codex | `gpt-6-luna` | **8/10** | yes | no | L |

**Consensus:** average **7.33/10** · worth-finishing votes: **yes 3 / maybe 0 / no 0** · dead votes: **0/3**

## What works
- **Gemini 4 Hydrogen — Antigravity:** Three.js (`libs/three.min.js`) voxel engine with procedural 16x16 texture atlas, face-culled chunk mesher, AABB physics, Bedwars, BloxdHop parkour, Sandbox, bot AI (js/modes.js:76-690 (`school-html-games/bloxd-offline/js/modes.js#L76-L690`), js/bots.js:1-300 (`school-html-games/bloxd-offline/js/bots.js#L1-L300`)), and `~` boss key (index.html:248-297 (`school-html-games/bloxd-offline/index.html#L248-L297`)). Ships Playwright smoke/match runners (test/harness.js:1-156 (`school-html-games/bloxd-offline/test/harness.js#L1-L156`), test/run_real.js:1-125 (`school-html-games/bloxd-offline/test/run_real.js#L1-L125`)).
- **Gemini Helium — Antigravity:** All 8 scripts in `index.html` exist in the `ARCHITECTURE.md` order, all static DOM IDs match, zero external URLs/`fetch`/ES modules, and all core modules attach cleanly (`BO.textures`, `BO.World`, `BO.Physics`, `BO.WorldMesher`, `BO.Participant`, `BO.Sfx`, `BO.BotBrain`, `BO.modes`, `BO.NET`, `BO.rooms`, `BO.game`, `BO.debug`). Implements 3 modes in `js/modes.js:686-688` (Bedwars w/ shop & fireballs, BloxdHop w/ 50 checkpoints at `js/modes.js:385`, Sandbox), plus a real Playwright smoke test (`test/run_real.js`).
- **GPT-6 Luna — Codex:** Entry page loads the local Three.js library followed by the game modules in the documented order (index.html:311–318 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/bloxd-offline/index.html:311`)). Lobby code implements BroadcastChannel and WebRTC transports, with no STUN/TURN servers configured (lobby.js:1–6 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/bloxd-offline/js/lobby.js:1`), lobby.js:63–68 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/bloxd-offline/js/lobby.js:63`)).

## What's broken
- **Gemini 4 Hydrogen — Antigravity:** Cross-machine WebRTC uses manual SDP copy-paste with `iceServers: []` (js/lobby.js:61-65,125-177 (`school-html-games/bloxd-offline/js/lobby.js#L61-L65`)), so host-only ICE will fail across NATs/isolated school Wi-Fi; BloxdHop, Sandbox, and `BroadcastChannel` multiplayer are unverified in test/run_real.js:1-125 (`school-html-games/bloxd-offline/test/run_real.js#L1-L125`). Empty `art/` and leftover `.brief/` planning files remain in the folder.
- **Gemini Helium — Antigravity:** Misleading multiplayer copy at `index.html:124` (and `UI-CONTRACT.md`) claims `"Same Wi-Fi or the same Chromebook? Rooms appear instantly below."`, whereas automatic discovery uses `BroadcastChannel` (`js/lobby.js:3-5,305`), which only works across tabs in one browser on one device — cross-machine play requires manual copy-pasted WebRTC offer/ticket codes with `iceServers: []` (`js/lobby.js:67`), which can fail across subnets/school Wi-Fi. `art/` is empty and no CI runs `test/run_real.js`; runtime rendering/multiplayer are unverified here.
- **GPT-6 Luna — Codex:** Cross-network reachability is limited by the host-candidates-only setup; the advertised LAN-room path may not connect across restrictive routers. No CI workflow is listed, and the prior browser smoke result is unverified.

## Worth finishing / dead?
- **Gemini 4 Hydrogen — Antigravity:** Worth finishing — yes — flagship 3D game in the collection with high payoff once all three modes and local-tab LAN sync are tested and cleaned up. · Dead — no — substantial 22-file codebase with complete rendering, physics, bots, and room architecture.
- **Gemini Helium — Antigravity:** Worth finishing — yes — highest upside of the five games (3D voxel Bedwars + parkour + sandbox) with a clear, high-impact UX fix and existing test harness. · Dead — no — substantial custom 3D codebase with zero stubs/TODOs and prior Dec 27 smoke test (2 canvases, no exceptions).
- **GPT-6 Luna — Codex:** Worth finishing — yes — the voxel game, bots and several modes make this a high-payoff project; LAN transport deserves clear verification. · Dead — no — extensive original game modules and dedicated audio test code are present.

## Recommended next step

Correct the 'Same Wi-Fi' room copy (`index.html:124`, `UI-CONTRACT.md`) to say same-browser `BroadcastChannel` vs manual invite-code WebRTC, extend `test/run_real.js` to BloxdHop/Sandbox/two-tab sync, run it in GitHub Actions, and delete `.brief/` + empty `art/`. **Lane: local edit + GitHub Actions · Effort: M.**

**Seat next steps:**
- **Gemini 4 Hydrogen — Antigravity** (effort M): Extend `test/run_real.js` to cover BloxdHop, Sandbox, and two-tab `BroadcastChannel` sync in GitHub Actions, and remove `.brief/` and empty `art/` (GitHub Actions + local edit).
- **Gemini Helium — Antigravity** (effort S): Fix the misleading `"Same Wi-Fi"` room-discovery copy in `index.html:124` and `UI-CONTRACT.md` to explain same-browser vs manual invite-code WebRTC play (plus wire `test/run_real.js` into CI) — local edit (then GitHub Actions for the Playwright smoke test).
- **GPT-6 Luna — Codex** (effort L): Add a GitHub Actions smoke check for offline match startup and clearly verify/document the WebRTC LAN boundary (GitHub Actions).

## Full seat reviews

### Gemini 4 Hydrogen — Antigravity — `gemini-4-hydrogen-high` — 7/10

- Works: Three.js (`libs/three.min.js`) voxel engine with procedural 16x16 texture atlas, face-culled chunk mesher, AABB physics, Bedwars, BloxdHop parkour, Sandbox, bot AI (js/modes.js:76-690 (`school-html-games/bloxd-offline/js/modes.js#L76-L690`), js/bots.js:1-300 (`school-html-games/bloxd-offline/js/bots.js#L1-L300`)), and `~` boss key (index.html:248-297 (`school-html-games/bloxd-offline/index.html#L248-L297`)). Ships Playwright smoke/match runners (test/harness.js:1-156 (`school-html-games/bloxd-offline/test/harness.js#L1-L156`), test/run_real.js:1-125 (`school-html-games/bloxd-offline/test/run_real.js#L1-L125`)).
- Broken: Cross-machine WebRTC uses manual SDP copy-paste with `iceServers: []` (js/lobby.js:61-65,125-177 (`school-html-games/bloxd-offline/js/lobby.js#L61-L65`)), so host-only ICE will fail across NATs/isolated school Wi-Fi; BloxdHop, Sandbox, and `BroadcastChannel` multiplayer are unverified in test/run_real.js:1-125 (`school-html-games/bloxd-offline/test/run_real.js#L1-L125`). Empty `art/` and leftover `.brief/` planning files remain in the folder.
- Worth finishing: yes — flagship 3D game in the collection with high payoff once all three modes and local-tab LAN sync are tested and cleaned up.
- Dead: no — substantial 22-file codebase with complete rendering, physics, bots, and room architecture.
- Next step: Extend `test/run_real.js` to cover BloxdHop, Sandbox, and two-tab `BroadcastChannel` sync in GitHub Actions, and remove `.brief/` and empty `art/` (GitHub Actions + local edit).
- Effort: M
- Score: 7/10

### Gemini Helium — Antigravity — `gemini-helium-high` — 7/10

- Works: All 8 scripts in `index.html` exist in the `ARCHITECTURE.md` order, all static DOM IDs match, zero external URLs/`fetch`/ES modules, and all core modules attach cleanly (`BO.textures`, `BO.World`, `BO.Physics`, `BO.WorldMesher`, `BO.Participant`, `BO.Sfx`, `BO.BotBrain`, `BO.modes`, `BO.NET`, `BO.rooms`, `BO.game`, `BO.debug`). Implements 3 modes in `js/modes.js:686-688` (Bedwars w/ shop & fireballs, BloxdHop w/ 50 checkpoints at `js/modes.js:385`, Sandbox), plus a real Playwright smoke test (`test/run_real.js`).
- Broken: Misleading multiplayer copy at `index.html:124` (and `UI-CONTRACT.md`) claims `"Same Wi-Fi or the same Chromebook? Rooms appear instantly below."`, whereas automatic discovery uses `BroadcastChannel` (`js/lobby.js:3-5,305`), which only works across tabs in one browser on one device — cross-machine play requires manual copy-pasted WebRTC offer/ticket codes with `iceServers: []` (`js/lobby.js:67`), which can fail across subnets/school Wi-Fi. `art/` is empty and no CI runs `test/run_real.js`; runtime rendering/multiplayer are unverified here.
- Worth finishing: yes — highest upside of the five games (3D voxel Bedwars + parkour + sandbox) with a clear, high-impact UX fix and existing test harness.
- Dead: no — substantial custom 3D codebase with zero stubs/TODOs and prior Dec 27 smoke test (2 canvases, no exceptions).
- Next step: Fix the misleading `"Same Wi-Fi"` room-discovery copy in `index.html:124` and `UI-CONTRACT.md` to explain same-browser vs manual invite-code WebRTC play (plus wire `test/run_real.js` into CI) — local edit (then GitHub Actions for the Playwright smoke test).
- Effort: S
- Score: 7/10

### GPT-6 Luna — Codex — `gpt-6-luna` — 8/10

- Works: Entry page loads the local Three.js library followed by the game modules in the documented order (index.html:311–318 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/bloxd-offline/index.html:311`)). Lobby code implements BroadcastChannel and WebRTC transports, with no STUN/TURN servers configured (lobby.js:1–6 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/bloxd-offline/js/lobby.js:1`), lobby.js:63–68 (`/home/jett/Projects/all-my-ai-stuff-goes-here/school-html-games/bloxd-offline/js/lobby.js:63`)).
- Broken: Cross-network reachability is limited by the host-candidates-only setup; the advertised LAN-room path may not connect across restrictive routers. No CI workflow is listed, and the prior browser smoke result is unverified.
- Worth finishing: yes — the voxel game, bots and several modes make this a high-payoff project; LAN transport deserves clear verification.
- Dead: no — extensive original game modules and dedicated audio test code are present.
- Next step: Add a GitHub Actions smoke check for offline match startup and clearly verify/document the WebRTC LAN boundary (GitHub Actions).
- Effort: L
- Score: 8/10

---
*Audited by the free-model council: Gemini 4 Hydrogen (Antigravity), Gemini Helium (Antigravity), GPT-6 Luna (Codex). See `audits/ranked-list.md` for methodology, lane substitutions, and the ranked finish-first list.*
