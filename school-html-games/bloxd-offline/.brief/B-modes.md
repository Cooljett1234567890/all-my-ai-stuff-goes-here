# TASK B — js/modes.js (BO.modes) + level generators

Own exactly one file: js/modes.js. Read .brief/COMMON.md first.

BO.modes.list = [
  { id:'bedwars',  name:'Bedwars',        blurb:'4 team islands, break beds, steal wins', teamBased:true,  maxPlayers:8, supportsBots:true },
  { id:'bloxdhop', name:'BloxdHop Parkour', blurb:'50 sky checkpoints, race to the top',  teamBased:false, maxPlayers:8, supportsBots:true },
  { id:'sandbox',  name:'Peaceful Sandbox', blurb:'Infinite blocks, fly mode, no stress',  teamBased:false, maxPlayers:8, supportsBots:false }
];

BO.modes.build(id, world, cfg) -> Level
  cfg   = { seed, difficulty, botCount, playerTeam, participants }
  Level = {
    id, name, world,
    spawn(who) -> {x,y,z,yaw},          // y = feet position (on top of a block)
    rules: { respawn:bool, keepInventory:bool, friendlyFire:bool, voidY:number, voidRespawn:bool,
             winCondition:'bed'|'checkpoint'|'none', targetCheckpoint:50 },
    update(dt, api),                     // generators, void checks, checkpoint detection
    checkWin(api) -> null | { winnerId, winnerTeam, reason, scoreboard:[{id,name,team,kills,deaths,points}] },
    scoreboard(api) -> [...],
    cleanup(),
    shopItems?: [ ... ]                  // bedwars only, see below
    markers: [ {type,team,x,y,z} ],      // for main.js to draw beacons/labels
    botNav: { targets:[Vector3], lanes:[...] },  // helpful waypoints for bots.js
    metadata: { beds, generators, checkpoints, midPoint }
  }
  api = { world, participants, bots, now, dt, rng, send(event), events:[], difficulty }

MODE 1 bedwars — generator must produce a real, playable map with world.setBlock:
  - 4 team islands (red at +X, blue at -X, green at +Z, yellow at -Z), each ~13x13
    grass/stone platform at y=24, a small raised spawn terrace, a bed of the team's
    colour (2 blocks, world.setBed('red', {x,y,z,dir,tp})), an iron generator block
    and a gold generator block, a shop pad, and a bridge stub toward the centre.
  - A centre island at (0,24,0) ~9x9 with emerald + diamond generators and a raised
    diamond platform, plus 4 wide bridges (3 blocks) connecting each team island to
    mid, with a visible gap in the middle of each bridge (bridge-building space).
  - A void below y=8. Islands roughly 40 blocks apart. Keep total blocks sane
    (< 60k) so a Chromebook can mesh it in a few seconds.
  - generators: [{team, pos:{x,y,z}, type:'iron'|'gold'|'emerald'|'diamond', interval, drop:{...}, stack}]
    update() accumulates timers and calls api.send({type:'GEN_DROP', ...}).
  - shopItems (exact Bloxd/Minecraft-ish economy, iron/gold/emerald/diamond costs):
    wool_white x16 (4 iron), planks x16 (4 iron), stone x16 (8 iron),
    stone_sword (10 iron), iron_sword (7 gold), diamond_sword (3 emerald),
    iron_pickaxe (10 iron), shears (20 iron), golden_apple (3 gold),
    fireball (40 iron), obsidian x2 (4 emerald), team wool x16 (4 iron).
  - respawn(): alive if the team bed is intact, else eliminated. Bed-break handling:
    world.breakBed(team) + api.send({type:'BED_BREAK', team}).
MODE 2 bloxdhop — 50 numbered checkpoint platforms rising from y=20 to y=90 in a
  spiral/every-other-direction layout, each 3-5 blocks wide, jumping gaps of 3-4
  blocks (physically possible with a 4.3 m/s / 8.4 jump), some ladders
  (BO.blocks.ids.ladder), slime bounce pads, narrow beams, and a finish crown
  platform at stage 50. Place a checkpoint block (BO.blocks.ids.checkpoint, tinted)
  with the stage number as a floating marker in Level.markers. Void: y<2.
MODE 3 sandbox — flat plane at y=12 with gentle rolling hills (value noise, 2
  octaves), a small lake of glass? no: keep it solid; scatter a few trees (log +
  leaves), sand beaches, no void. Unlimited inventory + fly handled by main.js.

Determinism: everything from cfg.seed via a small mulberry32 rng. Never use
Math.random in generation. Keep generation under ~400 ms for bedwars.

Also expose BO.modes.buildPreview() -> a tiny 3D-able decorative island spec the
boot screen uses (just call build('sandbox') on a fresh small world; return
{ world, spawn }).

Harness check (test/harness.js builds every mode and reports chunks/faces):
  mode:bedwars must report > 8 chunks and > 500 faces, mode:bloxdhop > 8 chunks,
  mode:sandbox > 8 chunks; no page errors. Also verify spawn() for every team
  lands on solid ground: extend test/check_modes.js to assert
  BO.Physics.collides(world, {x:s.x,y:s.y-0.05,z:s.z}, .3, 1.8) is true.
