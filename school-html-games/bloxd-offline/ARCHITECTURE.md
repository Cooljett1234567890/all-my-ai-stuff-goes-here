# Bloxd.io Offline — Module Contract (frozen API)

Single global namespace: `window.BloxdOffline` (alias `BO`). No ES modules, no
`fetch`, no XHR. Every file is a classic `<script>` that attaches to `BO`.
`libs/three.min.js` exposes `window.THREE` (r180, minified, offline).

Script order (must be preserved in index.html):

```
libs/three.min.js
js/textures.js      -> BO.textures   (procedural 16x16 block textures)
js/voxel.js         -> BO.blocks, BO.World, BO.Physics, BO.WorldMesher, BO.Participant
js/audio.js         -> BO.Sfx
js/bots.js          -> BO.BotBrain
js/modes.js         -> BO.modes
js/lobby.js         -> BO.NET, BO.rooms
js/main.js          -> boots everything
```

Every module file is wrapped as:

```js
(function (BO) {
  'use strict';
  // ... module body ...
})(window.BloxdOffline = window.BloxdOffline || {});
```

## 1. js/textures.js — `BO.textures`

```js
BO.textures.get(name)   // name: 'grass','dirt','stone','planks','wool','obsidian',
                        // 'endstone','bricks','glass','bed','emerald','diamond',
                        // 'iron','gold','leaves','log','sand','slime','ladder','tnt'
BO.textures.all()       // { name: THREE.CanvasTexture } resolved lazily
BO.textures.colorOf(name) // css hex string, average colour (UI fallback)
BO.textures.atlas   // 16-tile-wide CanvasTexture atlas; tile index by TEX_INDEX
BO.textures.uvFor(name, faceIndex) // [u0,v0,u1,v1] used by mesher
BO.textures.tile(name)  // atlas tile index (number)
```

Rules: draw with `imageSmoothingEnabled = false`, 16x16 tiles, `NearestFilter`,
no mip-maps on the atlas (`generateMipmaps=false`, `minFilter = NearestFilter`)
so blocks stay crisp at distance. All textures are generated at load time
(~30 tiles) and are safe to call after `BO.textures.init()`.

`BO.TILE = 16`, `BO.ATLAS_COLS = 16`.

## 2. js/voxel.js — `BO.blocks`, `BO.World`, `BO.Physics`, `BO.WorldMesher`

### BO.blocks
```js
BO.blocks.defs  // { name: { id, tex:{top,side,bottom}, solid, opaque, hardness, placeable, model:'block'|'cross'|'bed' } }
BO.blocks.byId(id), BO.blocks.byName(name), BO.blocks.nameOf(id)
BO.blocks.AIR === 0
```
Named ids are stable: AIR 0, GRASS 1, DIRT 2, STONE 3, PLANKS 4, WOOL_RED 5,
... see `defs` at runtime. Wool variants for 4 teams:
`wool_red`, `wool_blue`, `wool_green`, `wool_yellow`, `wool_white`.
Special: `bed_red|blue|green|yellow`, `emerald`, `diamond`, `iron_ore`,
`gold_ore`, `glass`, `obsidian`, `endstone`, `bricks`, `leaves`, `log`,
`sand`, `slime`, `ladder`, `tnt`.

### BO.World
```js
new BO.World({ seed, chunkSize = 16, height = 64, store: BO.store })
world.setBlock(x,y,z,id, { silent })        // marks chunk dirty, returns bool changed
world.getBlock(x,y,z) -> id                 // 0 outside height bounds / unloaded chunks
world.fill(x1,y1,z1,x2,y2,z2,id)
world.setBed(team, {x,y,z,dir})             // records bed blocks {BR,BL} bed meta
world.breakBed(team)
world.beds -> { red:{blocks:[],alive:true,tp:{x,y,z}}, ... }
world.chunks -> Map<"cx,cz", Chunk>
world.chunkDirty(cx,cz) / world.consumeDirty() -> [[cx,cz],...]
world.serialize() -> {seed, height, edits:[[x,y,z,id],...]}
world.applyEdits([[x,y,z,id],...])
world.forEachBlock(x,y,z)  // optional helper
world.markAllDirty()
world.dispose()
```
Storage: `BO.store.MemoryWorldStore` (default). `world.store` may be a
`BO.NET.WorldStore` later — but voxel.js must not reference lobby.js. Pass
`world.onLocalEdit(x,y,z,id)` callback; main.js routes that to the net layer.

### BO.Physics
```js
// Pure AABB sweep; query = world.getBlock
BO.Physics.move(world, pos /*THREE.Vector3 (feet centre)*/, vel /*THREE.Vector3*/,
                dt, opts) -> { onGround, hitX, hitZ, hitY, pos:THREE.Vector3 }
// opts: { width:0.6, height:1.8, crouch:false -> height 1.5, stepHeight:0 }
BO.Physics.raycast(world, origin, dir, maxDist, opts) -> { x,y,z, nx,ny,nz, block, dist } | null
BO.Physics.eyeHeight(crouch) -> 1.62 | 1.32
```
Deterministic, allocation-free in the hot path (uses module scratch objects).

### BO.WorldMesher
```js
BO.WorldMesher.build(world, cx, cz) -> THREE.Mesh | null   // face-culled, chunk-local
BO.WorldMesher.material              // shared THREE.MeshLambertMaterial({map: atlas, vertexColors:true})
BO.WorldMesher.disposeMesh(mesh)
```
Face-culled: only emit a face when the neighbour block is air/non-opaque.
Cross-shaped models (`ladder`) use two quads. Meshes use
`BufferGeometry` with `position, normal, uv, color` attributes (AO-ish shading
baked into vertex colours). Target: 16x16x64 chunk under ~2 ms.

### BO.Participant  (human or bot; shared behaviour + avatar)
```js
new BO.Participant({ id, name, team, isBot, color })
p.mesh // THREE.Group with head/torso/arms/legs, held item, name/health sprite
p.pos            // THREE.Vector3 (feet)
p.vel            // THREE.Vector3
p.yaw, p.pitch
p.health, p.armor, p.team, p.alive
p.crouch, p.flying, p.sprint
p.inv            // { wool:64, blocks:{...} }
p.setHealth(n), p.hurt(amount, {ignoreArmor, sourceId})
p.animate(dt, state)  // limb swinging + walk cycle; state {moving, sprinting, swinging, crouching, airborne}
p.setHeldItem(name|null)
p.setTag(html)   // name / health tag text
p.dispose()
```
Name tags use a canvas-drawn `THREE.Sprite` with `sizeAttenuation` and are
always crisp (`NearestFilter`).

## 3. js/audio.js — `BO.Sfx`
```js
BO.Sfx.init()          // must be called from a user gesture
BO.Sfx.play(name, opts) // 'step','place','break','swing','hit','hurt','bedbreak',
                        // 'coin','ding','jump','win','lose','click','fall'
BO.Sfx.setVolume(v), BO.Sfx.mute(bool), BO.Sfx.muted
BO.Sfx.startMusic() / BO.Sfx.stopMusic()   // tiny procedural loop, optional
```
100% synthesized with `OscillatorNode`/`AudioBuffer` noise. No files.

## 4. js/bots.js — `BO.BotBrain`
```js
new BO.BotBrain({ world, bot, difficulty: 'easy'|'medium'|'hard'|'insane', ctx })
brain.update(dt, ctx)
```
`ctx` (owned by main.js / modes.js):
```js
{
  world, participants: [..], self: bot, now, mode: 'bedwars'|'bloxdhop'|'sandbox',
  beds, generators, checkpoints, shop: { buy(name, who), canAfford },
  onPlace(x,y,z,id,who), onBreak(x,y,z,who), onAttack(targetId, who), onBuy(...),
  navTargets: [Vector3] // useful waypoints supplied by the mode
}
```
Bots only act through `ctx` callbacks (host authority for networked play), and
must never touch the DOM.

## 5. js/modes.js — `BO.modes`
```js
BO.modes.list -> [{ id:'bedwars', name, blurb, icon, teamBased, maxPlayers }, ...]
BO.modes.build(id, world, { seed, bots, difficulty, participants })
   -> Level { id, spawn(who)->{x,y,z,yaw}, rules, update(dt, api), checkWin(api),
             scoreboard(api), cleanup(), objectives, shopItems? }
```
`api` given to `update`/`checkWin`:
```js
{ world, participants, bots, now, dt, rng, send(event), events: [] }
```
Bedwars: 4 team islands + mid island, beds, iron/gold generators, shop items:
`{ id, name, price:{iron,gold,emerald,diamond}, cost, gives }`.
BloxdHop: 50 numbered checkpoints, ladders, slime bounce pads, void respawn.
Sandbox: flat/hilly biome, unlimited blocks, fly toggle, no win condition.

## 6. js/lobby.js — `BO.NET`, `BO.rooms`
```js
BO.NET.id()                       // short random id
BO.NET.PROTOCOL === 1
BO.NET.host({ onPeer, onClose })  -> Host  { offerCode(), acceptTicket(code), send(peerId,msg), broadcast(msg), peers:Map, close() }
BO.NET.join({ inviteCode, onMessage, onClose }) -> Guest { answerTicket(), send(msg), close() }
BO.NET.encode(obj) / BO.NET.decode(str)   // base64url JSON, chunked SDP compression
```
Transport: `RTCPeerConnection` (no STUN/TURN — host candidates only, so the game
never touches the internet) + `RTCDataChannel` (reliable, ordered, 20 Hz position
packets, `maxRetransmits` off for reliable gameplay events). Same-device tabs are
discovered with `BroadcastChannel('bloxd-offline-lan')` so rooms appear in the
browser instantly with no code copy-paste.

Room manager:
```js
BO.rooms.create({ name, playerName, mode, capacity }) -> Room
BO.rooms.list()                    // local rooms from BroadcastChannel + manual
BO.rooms.join(roomIdOrCode, playerName) -> Room (guest)
Room: { id, isHost, state:'lobby'|'playing'|'paused'|'ended', players, mode,
        difficulty, fillBots, start(), continueRound(), pauseToLobby(), stop(),
        on(event, cb), update(dt), localPlayerId }
```
Packet types: `HELLO, WELCOME, PLAYER_JOIN, PLAYER_LEAVE, LOBBY_STATE,
SET_MODE, START_ROUND, STATE (20Hz), BLOCK_SET, BLOCK_BREAK, BED_BREAK,
DAMAGE, KILL, SCORE, ROUND_END, CONTINUE, PAUSE, ROOM_CLOSED, CHAT`.

## 7. js/main.js — integration
Owns: renderer, camera, input (pointer lock, keys, mouse), HUD refresh,
`requestAnimationFrame` delta loop, settings + localStorage, boss key, and
wiring: `new BO.World(...)` -> `new BO.WorldMesher` chunk updates ->
`BO.Participant` for player + bots -> `BO.modes.build` -> `BO.BotBrain` for each
bot -> `BO.NET` for online rooms.

Exposed for tests / debugging:
```js
BO.game = { world, level, player, bots, settings, state, startMatch(cfg),
            applyBlockEdit(x,y,z,id), endRound(reason), enterLobby() }
BO.debug = { ready:true, fps(), meshes(), stats() }
```
