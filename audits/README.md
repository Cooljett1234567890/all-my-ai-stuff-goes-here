# Council Audits

Free-model council audit of every project in this repo plus the seven attached repos (23 projects), run 2026-12-29.

- **[ranked-list.md](ranked-list.md)** — the only file you need: ranked "what to finish first" list, dead list, lane substitutions, tokens burned.
- **[reports/](reports/)** — one audit report per project (`reports/<project-id>.md`) with score table, what works, what's broken, recommended next step, and the full text of each seat's review.

## Seats

| Seat | Model | Lane | Status |
|---|---|---|---|
| Gemini 4 Hydrogen | `gemini-4-hydrogen-high` | Antigravity (free weekly) | 23/23 projects |
| Gemini Helium | `gemini-helium-high` | Antigravity (free weekly) | 23/23 projects (substitute for DeepSeek seat) |
| GPT-6 Luna | `gpt-6-luna` | Codex (free account) | 23/23 projects |
| DeepSeek 1214 | `opencode/deepseek-v4.1-flash-free` | OpenCode free | Unavailable — provider free limit (1 probe review only) |
| Particle 1 | `particle-1` | Capy GUI bridge | Unavailable — single-run bridge held by this thread |
| Muse | `haley-jett@muse.ai` | Email | No score — timeout |
| Jester | `nvidia/z-ai/glm-5.3-flash` | Pi / NVIDIA NIM | Batch A only, non-scoring |

All free lanes, $0. No builds or tests were run locally; findings are static verification. See `ranked-list.md` for details.
