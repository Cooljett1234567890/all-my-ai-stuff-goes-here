# 100K — Anarchy Server Tycoon

You run a Minecraft-style anarchy server out of your bedroom on one janky PC.
Build a base, keep loot in barrels, and hold off the AI raiders that log in every
night. Fake players join, buy ranks, and pay for better hardware.

One self-contained HTML file: no build step, no CDN, no images — everything is
canvas shapes and emoji. Open `index.html` in any browser.

## Controls

| Input | Action |
|---|---|
| **1–6** | Pick a block: wall, barrel, trap, turret, vault, farm |
| **Left click** | Place the selected block (drag to paint) |
| **Right click / X** | Erase a block for a 50% refund |
| **Space** | Pause / resume |
| **F** | Toggle 1× / 2× speed |
| **S** | Sleep through the night (lose loot, raiders get bolder) |

## The loop

- **Build** — walls slow raiders down, barrels and vaults hold loot, farms make
  loot, traps and turrets do the killing. Every turret needs a CPU slot.
- **Defend** — raiders spawn at the map edges, A\* their way to the nearest
  barrel or vault, break walls in their way, steal, then run for the border.
  Rushers are fast, Tunnelers chew walls, Sneaks path around turret coverage and
  only show up at night.
- **Earn** — players trickle in and donate; surviving a night spikes donations.
  Money buys blocks and the four hardware lines: CPU (turret slots), RAM (block
  cap), Storage (loot capacity), Internet (player cap and donation rate).
- **Crew** — Hugo repairs walls at 8 players, Coder hacks a raider home at 16,
  Inbox-Triage slows every raider at 26.
- **Lose** — if raiders empty your last barrel, the server goes offline. Score is
  nights survived + peak players, ranked from *Bedroom Server* to *Hypixel Killer*.

Progress autosaves to `localStorage`; the 🗑 button wipes the save.
