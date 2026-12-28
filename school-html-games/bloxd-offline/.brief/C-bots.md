# TASK C — js/bots.js (BO.BotBrain) + avatar AI behaviour

Own exactly one file: js/bots.js. Read .brief/COMMON.md first.

BO.BotBrain({ world, bot, difficulty, level, cfg }) with:
  brain.update(dt, ctx)      // ctx = { world, self, participants, bots, now, mode, level, dt, api, ... }
  brain.difficulty           // 'easy'|'medium'|'hard'|'insane'
  brain.state                // debug string: 'gather'|'bridge'|'attack'|'defend'|'parkour'|'idle'
  brain.target               // current target participant id or null
  brain.dispose()

You own the bot's movement/physics/actions, driven ONLY through ctx + the
BO.Participant API (bot.vel, bot.pos, bot.yaw, bot.pitch, BO.Physics.move,
world.setBlock records via ctx.api.onPlace / onBreak if provided, else direct
world.setBlock + ctx.onPlace). Never touch the DOM, never write outside js/bots.js.

Difficulty table (all values interpolated, easy→insane):
  reaction (s):      0.85, 0.5, 0.28, 0.12
  aimError (deg):    18,   10,   4.5,  1.2
  cps (clicks/s):    2.0,  3.2,  4.5,  7.0
  bpv (bridge rate): 0.9,  1.6,  2.4,  3.6  (blocks per second when bridging)
  jumpSkill 0..1:    0.35, 0.6,  0.85, 0.98 (parkour landing reliability)

Behaviour — bedwars:
  gather  : walk to own island's iron generator, wait for drops, collect
            (ctx.round.iron accumulates on the bot), auto-buy wool at >= 48 iron.
  bridge  : choose the nearest enemy island, path to the bridge stub, then place
            wool beneath itself while stepping forward toward the target island
            (classic Ninja-bridging): at most one placement per 1/bpv seconds,
            placed at floor(bot.pos.y - 1.05). Never place inside the bot's AABB.
  attack  : find nearest visible enemy within 12 blocks (line of sight via
            BO.Physics.raycast), approach to 2.2 blocks, swing on cooldown with
            aim + aimError jitter; prefer hitting beds when the enemy bed block is
            within reach (break bed over ~2.5 s of "mining").
  defend  : if an enemy is within 6 blocks of the bot's own bed, return to it.
  Movement: AABB ground bot. Bots must not walk off edges unless bridging or
  jumping a known gap; use a simple "probe ahead 0.7 blocks at foot level" check
  plus target steering. They may use BO.Physics.move with the same tunings as the
  player (gravity 30, jump 8.4, speed 4.3) so they feel identical.

Behaviour — bloxdhop:
  Path through Level.metadata.checkpoints in order. For each jump, aim yaw at the
  next platform centre, sprint if the gap is > 2.5 blocks, jump when within
  1.2-1.9 blocks of the edge, air-steer toward the target. jumpSkill scales the
  chance of a mistimed jump (mistime => falls into void, respawns at checkpoint,
  which is fine and looks human). Ladder climbing: hold jump while inside a ladder
  column. Slime blocks: bounce automatically via world block check.
Behaviour — sandbox: wander gently, place decorative blocks occasionally, wave.

Also implement BO.BotBrain.preview(difficulty) returning the tuning table (used
by the offline setup screen tooltip).

Quality bar: bots must be visibly alive — they look around (slow yaw sway),
swing arms when placing, jump when they hit a ledge, and they should not jitter
against walls. Keep update() under 0.15 ms per bot.

Harness check: test/harness.js constructs a BotBrain on the last built level and
runs 60 ticks. It must not throw, and bot.pos must remain finite. Add your own
test/check_bots.js that (a) builds bedwars, spawns 3 bots of each difficulty,
runs 600 ticks of 1/60 and asserts every bot is on solid ground or above void,
(b) builds bloxdhop and asserts at least one medium bot advances a checkpoint
within 1200 ticks. Report the observed numbers.
