# Autonomous run logs — Unified Agent Workstation App

Source thread: `0631164c-65cf-42be-8410-0ca6c1576c4f`
Scratch/workdir: `/home/jett/.t3/scratch/2026-12-17-goal-build-me-my-own-c1576c4f`
Repo: `/home/jett/Projects/bot-workstation`

## Overview
- 58 T3 runs recorded (57 completed/interrupted/failed, run 58 was running at extraction).
- 90 raw Pi agent session logs (jsonl) under:
  `~/.pi/agent/sessions/--home-jett-.t3-scratch-2026-12-17-goal-build-me-my-own-c1576c4f--/`
  Total raw size: ~170 MB.
- Most of the 90 are judge/review sub-agent sessions. The actual autonomous worker logs are the 6 big sessions below.
- Additional authoritative run items live in `~/.t3/userdata/statev2.sqlite` (`orchestration_v2_projection_turn_items`, 7,887 items for this thread).

## Files here
- `runs.md` — every T3 run with status, start, duration, completion.
- `assistant-only.md` — condensed narrative of assistant messages + steers across the 6 main worker sessions (344 KB).
- `2026-12-17T06-46-38...md` — readable timeline, session 1 (Phase 1 start, 452 KB).
- `2026-12-17T18-17-40...md` — readable timeline, session 2 (435 KB).
- `2026-12-17T19-10-11...md` — readable timeline, session 3 (1.66 MB).
- `2026-12-18T03-16-25...md` — readable timeline, session 4 (542 KB).
- `2026-12-18T10-23-17...md` — readable timeline, session 5 (181 KB).
- `2026-12-18T11-15-43...md` — readable timeline, session 6 (1.61 MB, through the next feature set).

Each readable session log includes: model switches, user/steer messages, assistant text, tool call name + args, and trimmed tool results/errors.

## Raw worker session files
```
~/.pi/agent/sessions/--home-jett-.t3-scratch-2026-12-17-goal-build-me-my-own-c1576c4f--/2026-12-17T06-46-38-362Z_01a282c0-ba1a-70e5-8261-5240c0cbe45d.jsonl  (5.2 MB, 813 msgs)
~/.pi/agent/sessions/--home-jett-.t3-scratch-2026-12-17-goal-build-me-my-own-c1576c4f--/2026-12-17T18-17-40-189Z_01a28539-625c-738f-ac82-14bb7c094b70.jsonl  (13 MB, 712 msgs)
~/.pi/agent/sessions/--home-jett-.t3-scratch-2026-12-17-goal-build-me-my-own-c1576c4f--/2026-12-17T19-10-11-362Z_01a28569-77a2-7665-9433-38e0d54ec4e3.jsonl  (66 MB, 3289 msgs)
~/.pi/agent/sessions/--home-jett-.t3-scratch-2026-12-17-goal-build-me-my-own-c1576c4f--/2026-12-18T03-16-25-399Z_01a28726-a0b6-7330-84b6-36c8897785f6.jsonl  (6.6 MB, 700 msgs)
~/.pi/agent/sessions/--home-jett-.t3-scratch-2026-12-17-goal-build-me-my-own-c1576c4f--/2026-12-18T10-23-17-251Z_01a288ad-6f02-7445-901f-b74908ec9da9.jsonl  (4.0 MB, 303 msgs)
~/.pi/agent/sessions/--home-jett-.t3-scratch-2026-12-17-goal-build-me-my-own-c1576c4f--/2026-12-18T11-15-43-683Z_01a288dd-71c1-77e1-9a18-74dfa4152d87.jsonl  (30 MB, 3493 msgs)
```
