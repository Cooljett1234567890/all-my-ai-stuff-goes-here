# AI Token Center

An enterprise-grade, dark-obsidian local telemetry & FinOps command center for multi-provider AI coding agents — featuring an interactive **3D WebGL Token Constellation** (Three.js), real-time SSE streaming, prompt-cache arbitrage analytics, and live fleet inspection across **Antigravity**, **Capy**, **Codex**, **Pi**, and **OpenCode**.

**[Live Interactive Demo (GitHub Pages)](https://cooljett1234567890.github.io/all-my-ai-stuff-goes-here/ai-token-center/)** *(runs on synthetic example telemetry with live simulated token surges)*

---

## Features
- **Interactive 3D WebGL Token Constellation:** Custom GLSL Fresnel neural core reactor, 5 orbital platform planets with SVG brand logos, 880 animated Bezier plasma token streams, orbiting model satellites, and 4 smooth camera presets (`Orbital`, `Core`, `Top`, `Cinematic`).
- **4 Full Views + `⌘K` Command Palette:**
  1. **Command Deck:** 3D constellation hero, executive KPI cards with sparklines, platform cards, stacked 14-day multi-platform burn chart, interactive segmented donut, 270° prompt cache efficiency gauge, and top models leaderboard.
  2. **Live Fleet:** Searchable, filterable grid/table of all local agent sessions, subagents, and cloud threads with a slide-over **Telemetry Inspector Drawer**.
  3. **FinOps & ROI:** Out-of-pocket spend vs. commercial API value, prompt-cache savings, projected annual savings, and live rate card.
  4. **Model Matrix:** Sortable comparison of every `Model (Provider)` lane with input/cache/output splits and effective `$/1M`.
- **100% Private Localhost Architecture:** Strictly binds to `127.0.0.1` with zero external telemetry and zero credentials stored in the repo.

---

## Run Locally on Your Own Machine

```bash
python3 server.py --port 4747
```

Then open `http://127.0.0.1:4747` in your browser.

### Optional: Live Capy Cloud Sync
To sync your Capy cloud token usage automatically, copy `.env.example` to `~/.config/agy-monitor/capy_auth.env` (`chmod 600`), add your Capy API key (`Settings → API` in Capy), and run:

```bash
python3 capy-sync.py --debug
```
