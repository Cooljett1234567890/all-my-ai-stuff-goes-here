# 100K — Bedroom Anarchy Server Tycoon

Run a Minecraft-style anarchy server out of your Southern California bedroom on one janky PC.
Build a base, fend off AI raiders, grow your fake playerbase, order real PC hardware & room gear on `amazon.local`, and install upgrades by hand in your walkable bedroom.

Zero build step, zero external libraries, zero CDN, zero images — pure Canvas 2D shapes, emoji, and classic `<script>` tags. Double-click `index.html` to play directly from `file://`.

**[Play live on GitHub Pages](https://cooljett1234567890.github.io/all-my-ai-stuff-goes-here/100k/)**

## How to Play
- **Build (`1`–`6`, Left-click / Right-click or `X`):** Place Walls, Barrels, Traps, Turrets (CPU-capped), Bedrock Vaults, and Loot Farms within your RAM block cap.
- **Defend:** Rushers, Tunnelers (ignore traps), and night-only Sneaks (avoid turret range) A* pathfind to your barrels, steal loot, and try to escape. Killing a raider returns its carried loot.
- **Upgrade via Amazon + Room (`Tab`):** Order CPU, RAM, Storage, Internet, and room decorations on `amazon.local` (5-day Standard, 2-day Prime, or Same-Day).
- **Install by Hand (`WASD` + `E`):** Switch to Room mode, pick up delivered boxes at your bedroom door, carry them to your desk, shut down the server (raiders keep coming!), seat the part without bending pins, and boot back up.
- **Controls:** `1`–`6` blocks · `X`/Right-click erase · `Tab` Base/Room · `WASD`/Arrows + `E` in Room · `Space` pause · `F` 1x/2x speed · **Sleep** skips to morning (raiders get bold!).

## Project Structure
```
100k/
├── index.html          # Launchable directly via file://
├── css/style.css       # Retro dark pixel theme & responsive HUD/modals
└── js/
    ├── constants.js    # Blocks, hardware tiers, decorations, raiders, crew, ranks
    ├── state.js        # Shared window.G state, caps, localStorage save/load/reset
    ├── pathfinding.js  # Zero-alloc typed-array A* + Sneak turret danger map
    ├── base.js         # Grid placement, turrets, traps, farms, raider AI & renderer
    ├── economy.js      # 5-min day/night clock, Sleep boldness, donations, Amazon & Prime
    ├── room.js         # Walkable SoCal bedroom, window lighting, kittens, door boxes, decor
    ├── install.js      # 6-step hands-on PC install minigame (shutdown, slots, alignment, boot)
    ├── crew.js         # Hugo, Coder & Inbox-Triage bot crew abilities & speech bubbles
    ├── ui.js           # Diff-cached HUD, hotbar, sidebar, Amazon & Game Over modals
    └── main.js         # Fixed-timestep 60Hz loop, input routing, autosave
```
