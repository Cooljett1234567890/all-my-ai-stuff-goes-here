/* js/modes.js — level generators and rulesets for the three game modes.
   Everything is deterministic from cfg.seed so a networked round rebuilt on the
   host and the guests is identical. No DOM, no network: the level only edits
   the world and reports events through the api object. */
(function (BO) {
  'use strict';

  var AIR = 0;
  var IDS = null;
  function ids() { return IDS || (IDS = BO.blocks.ids); }

  /* ------------------------------------------------------------- utilities */

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function hash2(x, z, seed) {
    var h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 2147483647);
    h = Math.imul(h ^ h >>> 13, 1274126177);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
  }

  function smooth(t) { return t * t * (3 - 2 * t); }

  /* 2 octaves of value noise in [0,1] */
  function valNoise(x, z, seed, scale) {
    var fx = x / scale, fz = z / scale;
    var x0 = Math.floor(fx), z0 = Math.floor(fz);
    var tx = smooth(fx - x0), tz = smooth(fz - z0);
    var a = hash2(x0, z0, seed), b = hash2(x0 + 1, z0, seed);
    var c = hash2(x0, z0 + 1, seed), d = hash2(x0 + 1, z0 + 1, seed);
    var top = a + (b - a) * tx;
    var bot = c + (d - c) * tx;
    return top + (bot - top) * tz;
  }

  function disc(world, cx, y, cz, r, topId, fillId, depth) {
    for (var dx = -r; dx <= r; dx++) {
      for (var dz = -r; dz <= r; dz++) {
        if (dx * dx + dz * dz > r * r + r * 0.6) continue;
        world.setBlock(cx + dx, y, cz + dz, topId, { silent: true });
        for (var d = 1; d <= (depth || 3); d++) {
          world.setBlock(cx + dx, y - d, cz + dz, fillId, { silent: true });
        }
      }
    }
  }

  function square(world, cx, y, cz, r, topId, fillId, depth) {
    for (var dx = -r; dx <= r; dx++) {
      for (var dz = -r; dz <= r; dz++) {
        world.setBlock(cx + dx, y, cz + dz, topId, { silent: true });
        for (var d = 1; d <= (depth || 3); d++) {
          world.setBlock(cx + dx, y - d, cz + dz, fillId, { silent: true });
        }
      }
    }
  }

  /* =========================================================== MODE: BEDWARS */

  var TEAMS = [
    { id: 'red', dir: 0, wool: 'wool_red', color: '#c8453f' },
    { id: 'blue', dir: 1, wool: 'wool_blue', color: '#3d63c9' },
    { id: 'green', dir: 2, wool: 'wool_green', color: '#3f9c4f' },
    { id: 'yellow', dir: 3, wool: 'wool_yellow', color: '#d8b532' }
  ];

  var GROUND = 24;                /* top block y of every bedwars platform */
  var ISLAND = 40;                /* distance from centre to island centre */
  var SPAWN_Y = GROUND + 1;

  var SHOP_ITEMS = [
    { id: 'wool', name: 'Wool ×16', tex: 'wool_white', kind: 'block', block: 'wool_white', amount: 16, cost: { iron: 4 }, desc: 'Bridge and build' },
    { id: 'planks', name: 'Planks ×16', tex: 'planks', kind: 'block', block: 'planks', amount: 16, cost: { iron: 4 }, desc: 'Sturdy bridges' },
    { id: 'stone', name: 'Stone ×16', tex: 'stone', kind: 'block', block: 'stone', amount: 16, cost: { iron: 8 }, desc: 'Blast resistant' },
    { id: 'stone_sword', name: 'Stone Sword', tex: 'stone', kind: 'tool', tool: 'stone_sword', amount: 1, cost: { iron: 10 }, desc: '25 damage' },
    { id: 'iron_sword', name: 'Iron Sword', tex: 'iron_ore', kind: 'tool', tool: 'iron_sword', amount: 1, cost: { gold: 7 }, desc: '32 damage' },
    { id: 'diamond_sword', name: 'Diamond Sword', tex: 'diamond', kind: 'tool', tool: 'diamond_sword', amount: 1, cost: { emerald: 3 }, desc: '40 damage' },
    { id: 'iron_pickaxe', name: 'Iron Pickaxe', tex: 'iron_ore', kind: 'tool', tool: 'iron_pickaxe', amount: 1, cost: { iron: 10 }, desc: 'Mine faster' },
    { id: 'shears', name: 'Shears', tex: 'glass', kind: 'tool', tool: 'shears', amount: 1, cost: { iron: 20 }, desc: 'Cut wool fast' },
    { id: 'golden_apple', name: 'Golden Apple', tex: 'gold_ore', kind: 'consumable', heal: 45, amount: 1, cost: { gold: 3 }, desc: 'Restore 45 HP' },
    { id: 'fireball', name: 'Fireball', tex: 'tnt', kind: 'consumable', fireball: true, amount: 1, cost: { iron: 40 }, desc: 'Blast blocks' },
    { id: 'obsidian', name: 'Obsidian ×2', tex: 'obsidian', kind: 'block', block: 'obsidian', amount: 2, cost: { emerald: 4 }, desc: 'Bed protection' }
  ];

  function teamIslandPos(team) {
    var d = team.dir;
    var dx = d === 0 ? ISLAND : d === 1 ? -ISLAND : 0;
    var dz = d === 2 ? ISLAND : d === 3 ? -ISLAND : 0;
    return { x: dx, z: dz };
  }

  function buildBedwars(world, cfg) {
    var rng = mulberry32(cfg.seed || 1);
    var B = ids();
    var beds = {};
    var generators = [];
    var markers = [];
    var shopPads = [];

    /* --- four team islands --- */
    TEAMS.forEach(function (team) {
      var p = teamIslandPos(team);
      var cx = p.x, cz = p.z;

      /* platform: grass on top, dirt/stone below, rounded corners */
      for (var dx = -6; dx <= 6; dx++) {
        for (var dz = -6; dz <= 6; dz++) {
          var corner = Math.abs(dx) === 6 && Math.abs(dz) === 6;
          if (corner) continue;
          world.setBlock(cx + dx, GROUND, cz + dz, B.grass, { silent: true });
          if (Math.abs(dx) === 6 || Math.abs(dz) === 6) {
            /* keep the rim filled so the island reads as a slab from the side */
            world.setBlock(cx + dx, GROUND, cz + dz, B.grass, { silent: true });
          }
          world.setBlock(cx + dx, GROUND - 1, cz + dz, B.dirt, { silent: true });
          world.setBlock(cx + dx, GROUND - 2, cz + dz, B.dirt, { silent: true });
          world.setBlock(cx + dx, GROUND - 3, cz + dz, B.stone, { silent: true });
          world.setBlock(cx + dx, GROUND - 4, cz + dz, B.stone, { silent: true });
        }
      }

      /* spawn terrace: a 3x3 raised pad behind the bed */
      var back = 5;
      var bx = cx - (team.dir === 0 ? back : team.dir === 1 ? -back : 0);
      var bz = cz - (team.dir === 2 ? back : team.dir === 3 ? -back : 0);
      for (var tx = -1; tx <= 1; tx++) {
        for (var tz = -1; tz <= 1; tz++) {
          world.setBlock(bx + tx, GROUND + 1, bz + tz, B.planks, { silent: true });
        }
      }

      /* bed sits in the middle of the island, perpendicular to the centre */
      var bedDir = team.dir === 0 || team.dir === 1 ? 'z' : 'x';
      var bedX = cx - (team.dir === 0 ? 2 : team.dir === 1 ? -2 : 0);
      var bedZ = cz - (team.dir === 2 ? 2 : team.dir === 3 ? -2 : 0);
      var bedId = B['bed_' + team.id];
      world.setBlock(bedX, GROUND + 1, bedZ, bedId, { silent: true });
      if (bedDir === 'x') world.setBlock(bedX + 1, GROUND + 1, bedZ, bedId, { silent: true });
      else world.setBlock(bedX, GROUND + 1, bedZ + 1, bedId, { silent: true });
      world.setBed(team.id, {
        x: bedX, y: GROUND + 1, z: bedZ, dir: bedDir,
        tp: { x: bx, y: GROUND + 2, z: bz }
      });
      beds[team.id] = world.beds[team.id];
      markers.push({ type: 'bed', team: team.id, x: bedX, y: GROUND + 2, z: bedZ });

      /* resource generators: iron close, gold opposite */
      var iPos = team.dir === 0 ? { x: cx + 3, z: cz + 3 }
        : team.dir === 1 ? { x: cx - 3, z: cz - 3 }
          : team.dir === 2 ? { x: cx - 3, z: cz + 3 }
            : { x: cx + 3, z: cz - 3 };
      var gPos = team.dir === 0 ? { x: cx + 3, z: cz - 3 }
        : team.dir === 1 ? { x: cx - 3, z: cz + 3 }
          : team.dir === 2 ? { x: cx + 3, z: cz + 3 }
            : { x: cx - 3, z: cz - 3 };

      world.setBlock(iPos.x, GROUND + 1, iPos.z, B.iron_ore, { silent: true });
      world.setBlock(gPos.x, GROUND + 1, gPos.z, B.gold_ore, { silent: true });

      generators.push({
        team: team.id, type: 'iron', x: iPos.x, y: GROUND + 1, z: iPos.z,
        interval: 1600, timer: 0, stack: 0, max: 12
      });
      generators.push({
        team: team.id, type: 'gold', x: gPos.x, y: GROUND + 1, z: gPos.z,
        interval: 5200, timer: 0, stack: 0, max: 6
      });
      markers.push({ type: 'generator', team: team.id, kind: 'iron', x: iPos.x, y: GROUND + 1.4, z: iPos.z });
      markers.push({ type: 'generator', team: team.id, kind: 'gold', x: gPos.x, y: GROUND + 1.4, z: gPos.z });

      /* shop pad: a distinct checker pad beside the spawn terrace, clear of the bed */
      var sp = team.dir === 0 ? { x: cx - 4, z: cz + 3 }
        : team.dir === 1 ? { x: cx + 3, z: cz + 3 }
          : team.dir === 2 ? { x: cx + 3, z: cz - 5 }
            : { x: cx - 4, z: cz + 4 };
      for (var sxp = 0; sxp < 2; sxp++) {
        for (var szp = 0; szp < 2; szp++) {
          if (world.getBlock(sp.x + sxp, GROUND + 1, sp.z + szp) === 0) {
            world.setBlock(sp.x + sxp, GROUND + 1, sp.z + szp,
              (sxp + szp) % 2 ? B.planks : B.endstone, { silent: true });
          }
        }
      }
      shopPads.push({ team: team.id, x: sp.x + 1, y: GROUND + 2, z: sp.z + 1 });
      markers.push({ type: 'shop', team: team.id, x: sp.x + 1, y: GROUND + 2, z: sp.z + 1 });
    });

    /* --- centre island with diamond + emerald --- */
    square(world, 0, GROUND, 0, 4, B.endstone, B.stone, 3);
    /* raised diamond dais */
    for (var ddx = -1; ddx <= 1; ddx++) {
      for (var ddz = -1; ddz <= 1; ddz++) {
        world.setBlock(ddx, GROUND + 1, ddz, B.endstone, { silent: true });
      }
    }
    world.setBlock(0, GROUND + 2, 0, B.diamond, { silent: true });
    world.setBlock(2, GROUND + 1, 2, B.emerald, { silent: true });
    world.setBlock(-2, GROUND + 1, -2, B.emerald, { silent: true });
    generators.push({ team: null, type: 'diamond', x: 0, y: GROUND + 2, z: 0, interval: 9000, timer: 3000, stack: 0, max: 4 });
    generators.push({ team: null, type: 'emerald', x: 2, y: GROUND + 1, z: 2, interval: 11000, timer: 5000, stack: 0, max: 4 });
    markers.push({ type: 'generator', team: null, kind: 'diamond', x: 0, y: GROUND + 2.6, z: 0 });
    markers.push({ type: 'generator', team: null, kind: 'emerald', x: 2, y: GROUND + 1.6, z: 2 });

    /* --- four bridges with a deliberate gap to build across --- */
    for (var d = 0; d < 4; d++) {
      var horizontal = d === 0 || d === 1;
      var sign = d === 0 || d === 2 ? 1 : -1;
      var start = 5, end = ISLAND - 7;
      for (var s = start; s <= end; s++) {
        /* weaponised gap near the middle of the span */
        if (s >= 17 && s <= 19) continue;
        for (var w = -2; w <= 2; w++) {
          var wx = horizontal ? sign * s : w;
          var wz = horizontal ? w : sign * s;
          world.setBlock(wx, GROUND, wz, w === 0 ? B.planks : B.stone, { silent: true });
          if (w === 0) world.setBlock(wx, GROUND - 1, wz, B.stone, { silent: true });
        }
      }
    }

    /* --- rules + level object --- */
    var start = BO.time ? BO.time() : performance.now();

    var level = {
      id: 'bedwars',
      name: 'Bedwars',
      world: world,
      worldHeight: 48,
      shopItems: SHOP_ITEMS,
      markers: markers,
      metadata: {
        mode: 'bedwars', teams: TEAMS, beds: beds, generators: generators,
        shopPads: shopPads, groundY: GROUND, midPoint: { x: 0, y: GROUND + 1, z: 0 },
        islands: TEAMS.map(function (t) { return teamIslandPos(t); })
      },
      rules: {
        respawn: true, keepInventory: false, friendlyFire: false,
        voidY: 8, voidRespawn: true, winCondition: 'bed', targetCheckpoint: 0,
        canBuild: true, blockReach: 5.5
      },
      botNav: {
        targets: TEAMS.map(function (t) {
          var p = teamIslandPos(t);
          return new THREE.Vector3(p.x, GROUND + 1, p.z);
        }),
        mid: new THREE.Vector3(0, GROUND + 1, 0)
      }
    };

    level.spawn = function (who) {
      var teamId = (who && who.team) || 'red';
      var team = null;
      for (var i = 0; i < TEAMS.length; i++) if (TEAMS[i].id === teamId) team = TEAMS[i];
      if (!team) team = TEAMS[0];
      var p = teamIslandPos(team);
      var bed = beds[team.id];
      /* stand on the terrace behind the bed, looking at the centre */
      var back = 4;
      var x = p.x - (team.dir === 0 ? back : team.dir === 1 ? -back : 0);
      var z = p.z - (team.dir === 2 ? back : team.dir === 3 ? -back : 0);
      if (bed && bed.tp) { x = bed.tp.x; z = bed.tp.z; }
      var yaw = Math.atan2(-x, -z);
      var g = world.groundY(x, z, GROUND + 3);
      return { x: x + 0.5, y: (g >= 0 ? g + 1 : GROUND + 1) + 0.02, z: z + 0.5, yaw: yaw };
    };

    /* generators tick and hand resources to nearby team members */
    var genTimer = 0;
    level.update = function (dt, api) {
      genTimer += dt;
      for (var i = 0; i < generators.length; i++) {
        var g = generators[i];
        g.timer += dt * 1000;
        if (g.timer < g.interval) continue;
        g.timer -= g.interval;
        if (g.stack >= g.max) continue;
        g.stack++;
        if (api && api.send) {
          api.send({ type: 'GEN_DROP', kind: g.type, x: g.x, y: g.y, z: g.z, team: g.team });
        }
      }

      /* collection: anyone standing on the generator soaks up the stack */
      var list = (api && api.participants) || [];
      for (var k = 0; k < list.length; k++) {
        var p = list[k];
        if (!p || !p.alive) continue;
        for (var j = 0; j < generators.length; j++) {
          var gg = generators[j];
          if (gg.stack <= 0) continue;
          if (gg.team && gg.team !== p.team) continue;
          if (!gg.team && p.team === 'bot') { /* mid is free for all */ }
          var dx = p.pos.x - (gg.x + 0.5), dz = p.pos.z - (gg.z + 0.5);
          if (dx * dx + dz * dz > 6.25) continue;
          if (Math.abs(p.pos.y - (gg.y + 1)) > 2.6) continue;
          var take = Math.min(gg.stack, gg.type === 'gold' ? 1 : 2);
          gg.stack -= take;
          p.inv[gg.type] = (p.inv[gg.type] || 0) + take;
          if (p.isLocal && api.notify) api.notify('+' + take + ' ' + gg.type, 'gold');
        }
      }
    };

    /* A team can respawn only while its bed is intact. Breaking the bed stops
       every future respawn for that team; living members keep playing. */
    level.canRespawn = function (p) {
      var bed = world.beds[p.team];
      return !!(bed && bed.alive);
    };

    level.respawn = function (p) {
      if (!level.canRespawn(p)) return false;
      var sp = level.spawn(p);
      p.pos.set(sp.x, sp.y, sp.z);
      p.vel.set(0, 0, 0);
      p.yaw = sp.yaw;
      p.pitch = 0;
      p.health = p.maxHealth;
      p.alive = true;
      return true;
    };

    /* Last team with a living player wins. A match with fewer than two
       participating teams has no winner. */
    level.checkWin = function (api) {
      var list = (api && api.participants) || [];
      var teams = {}, living = {};
      var teamCount = 0, livingCount = 0;
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        if (!p) continue;
        if (!teams[p.team]) { teams[p.team] = true; teamCount++; }
        if (p.alive && !living[p.team]) { living[p.team] = true; livingCount++; }
      }
      if (teamCount < 2 || livingCount !== 1) return null;
      var winTeam = null;
      for (var k in living) { if (living[k]) { winTeam = k; break; } }
      var winners = [];
      for (var j = 0; j < list.length; j++) {
        if (list[j] && list[j].team === winTeam) winners.push(list[j]);
      }
      return {
        winnerId: winners.length === 1 ? winners[0].id : null,
        winnerTeam: winTeam,
        reason: 'Last team standing',
        scoreboard: level.scoreboard(api)
      };
    };

    level.scoreboard = function (api) {
      return TEAMS.map(function (t) {
        var kills = 0, living = 0, members = 0;
        for (var i = 0; i < api.participants.length; i++) {
          var p = api.participants[i];
          if (p.team !== t.id) continue;
          members++;
          kills += p.kills || 0;
          if (p.alive) living++;
        }
        var bed = world.beds[t.id];
        return {
          id: t.id, name: t.id.toUpperCase(), team: t.id,
          kills: kills, deaths: 0, points: kills * 10 + (bed && bed.alive ? 25 : 0),
          bed: bed && bed.alive, players: members, alive: living
        };
      }).filter(function (row) { return row.players > 0; });
    };

    level.cleanup = function () { };

    return level;
  }

  /* ========================================================== MODE: BLOXDHOP */

  var HOP_START_Y = 22;
  var HOP_STAGES = 50;
  var HOP_STEP = 4;

  function buildHop(world, cfg) {
    var B = ids();
    var checkpoints = [];
    var markers = [];
    var ladders = [];

    /* Orthogonal square spiral: every hop is a 1-block gap with a 1-block rise,
       which sits comfortably inside the 8.4 jump / 5.6 sprint envelope. */
    var dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    var x = 0, z = 0, y = HOP_START_Y;
    var dirIdx = 0, run = 1, runCount = 0, legs = 0;
    var stages = [];

    function platform(cx, cy, cz, r, topId, edgeId) {
      for (var dx = -r; dx <= r; dx++) {
        for (var dz = -r; dz <= r; dz++) {
          if (Math.abs(dx) === r && Math.abs(dz) === r) continue;
          var rim = Math.abs(dx) === r || Math.abs(dz) === r;
          world.setBlock(cx + dx, cy, cz + dz, rim && edgeId ? edgeId : topId, { silent: true });
        }
      }
    }

    for (var i = 0; i < HOP_STAGES; i++) {
      var stage = i + 1;
      if (i > 0) {
        var d = dirs[dirIdx];
        x += d[0] * HOP_STEP;
        z += d[1] * HOP_STEP;
        y += 1;
        runCount++;
        if (runCount === run) {
          runCount = 0;
          dirIdx = (dirIdx + 1) % dirs.length;
          legs++;
          if (legs % 2 === 0) run++;
        }
      }
      stages.push({ stage: stage, x: x, z: z, y: y });
      /* ladder stages lift the next landing four extra blocks */
      if (stage % 10 === 5 && stage < HOP_STAGES - 2) y += 4;
    }

    for (var s = 0; s < stages.length; s++) {
      var st = stages[s];
      var isSlime = st.stage % 11 === 6 && st.stage !== HOP_STAGES;
      var isLadder = st.stage % 10 === 5 && st.stage < HOP_STAGES - 2;

      var topId = isSlime ? B.slime : (st.stage === HOP_STAGES ? B.gold_ore : B.planks);
      var edgeId = isSlime ? B.slime : B.log;
      platform(st.x, st.y, st.z, 1, topId, edgeId);

      /* the numbered checkpoint tile sits in the middle of every platform */
      world.setBlock(st.x, st.y, st.z, B.checkpoint, { silent: true });
      checkpoints.push({ stage: st.stage, x: st.x, y: st.y + 1, z: st.z });
      markers.push({ type: 'checkpoint', stage: st.stage, x: st.x, y: st.y + 1.2, z: st.z });

      /* a little pillar under the stage-1 platform for visual anchoring */
      if (st.stage === 1) {
        for (var py = 1; py < 6; py++) {
          world.setBlock(st.x, st.y - py, st.z, B.stone, { silent: true });
        }
      }

      /* ladder column between this pad and the next, rising one block above
         the next pad so the climb ends with a clean step-off */
      if (isLadder && stages[s + 1]) {
        var nxt = stages[s + 1];
        var lx = st.x + Math.sign(nxt.x - st.x) * 2;
        var lz = st.z + Math.sign(nxt.z - st.z) * 2;
        for (var h = 1; h <= 6; h++) {
          world.setBlock(lx, st.y + h, lz, B.ladder, { silent: true });
        }
        ladders.push({ x: lx, z: lz, y0: st.y + 1, y1: st.y + 6, from: st.stage, to: st.stage + 1 });
      }
    }

    var finish = checkpoints[checkpoints.length - 1];

    var level = {
      id: 'bloxdhop',
      name: 'BloxdHop Parkour',
      world: world,
      worldHeight: 120,
      markers: markers,
      metadata: {
        mode: 'bloxdhop',
        checkpoints: checkpoints,
        ladders: ladders,
        stageCount: HOP_STAGES,
        startY: HOP_START_Y,
        finish: finish,
        midPoint: { x: 0, y: HOP_START_Y + 1, z: 0 }
      },
      rules: {
        respawn: true, keepInventory: true, friendlyFire: false,
        voidY: 4, voidRespawn: true, winCondition: 'checkpoint',
        targetCheckpoint: HOP_STAGES, canBuild: false, blockReach: 4
      },
      botNav: {
        targets: checkpoints.map(function (c) { return new THREE.Vector3(c.x + 0.5, c.y, c.z + 0.5); })
      }
    };

    level.spawn = function (who) {
      return { x: 0.5, y: HOP_START_Y + 1.02, z: 0.5, yaw: Math.PI / 4 };
    };

    /* respawn at last checkpoint; checkpoint capture is proximity based */
    level.update = function (dt, api) {
      var list = (api && api.participants) || [];
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        if (!p || !p.alive) continue;
        /* void */
        if (p.pos.y < level.rules.voidY) {
          var cp = checkpoints[Math.max(0, Math.min(checkpoints.length - 1, (p.checkpoint || 1) - 1))];
          p.pos.set(cp.x + 0.5, cp.y + 0.02, cp.z + 0.5);
          p.vel.set(0, 0, 0);
          if (api && api.send) api.send({ type: 'VOID', id: p.id, stage: p.checkpoint || 1 });
          if (p.isLocal && api.notify) api.notify('Back to checkpoint ' + (p.checkpoint || 1), 'bad');
          if (api && api.onVoid) api.onVoid(p);
          continue;
        }
        /* checkpoint capture: within a 2.2 block radius of the pad centre */
        var nextStage = (p.checkpoint || 0) + 1;
        if (nextStage > checkpoints.length) continue;
        var cp2 = checkpoints[nextStage - 1];
        var dx = p.pos.x - (cp2.x + 0.5);
        var dz = p.pos.z - (cp2.z + 0.5);
        var dy = p.pos.y - cp2.y;
        if (dx * dx + dz * dz < 4.8 && dy > -1.5 && dy < 2.6) {
          p.checkpoint = nextStage;
          if (api && api.send) api.send({ type: 'CHECKPOINT', id: p.id, stage: nextStage });
          if (p.isLocal && api.notify) api.notify('Checkpoint ' + nextStage, 'good');
          if (api && api.onCheckpoint) api.onCheckpoint(p, nextStage);
        }
      }
    };

    level.checkWin = function (api) {
      var list = (api && api.participants) || [];
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        if (p && p.alive && (p.checkpoint || 0) >= HOP_STAGES) {
          return {
            winnerId: p.id, winnerTeam: p.team,
            reason: 'Reached stage ' + HOP_STAGES,
            scoreboard: level.scoreboard(api)
          };
        }
      }
      return null;
    };

    level.scoreboard = function (api) {
      var list = (api && api.participants) || [];
      var rows = list.map(function (p) {
        return {
          id: p.id, name: p.name, team: p.team,
          kills: p.kills || 0, deaths: p.deaths || 0,
          points: p.checkpoint || 0, stage: p.checkpoint || 0, alive: p.alive
        };
      });
      rows.sort(function (a, b) { return b.stage - a.stage; });
      return rows;
    };

    level.canRespawn = function () { return true; };
    level.respawn = function (p) {
      var cp = checkpoints[Math.max(0, Math.min(checkpoints.length - 1, (p.checkpoint || 1) - 1))];
      p.pos.set(cp.x + 0.5, cp.y + 0.02, cp.z + 0.5);
      p.vel.set(0, 0, 0);
      p.health = p.maxHealth;
      p.alive = true;
      return true;
    };

    level.cleanup = function () { };
    return level;
  }

  /* ========================================================== MODE: SANDBOX */

  function buildSandbox(world, cfg) {
    var B = ids();
    var seed = (cfg.seed || 3) >>> 0;
    var rng = mulberry32(seed);
    var BASE_Y = 12;
    var HALF = 48;

    for (var x = -HALF; x <= HALF; x++) {
      for (var z = -HALF; z <= HALF; z++) {
        var n = valNoise(x, z, seed, 26) * 0.7 + valNoise(x, z, seed + 91, 9) * 0.3;
        var h = Math.round(n * 6);
        var top = BASE_Y + h;
        var r = Math.sqrt(x * x + z * z) / HALF;
        if (r > 1) continue;
        if (h <= 0) {
          world.setBlock(x, top, z, B.sand, { silent: true });
          world.setBlock(x, top - 1, z, B.sand, { silent: true });
        } else {
          world.setBlock(x, top, z, B.grass, { silent: true });
          world.setBlock(x, top - 1, z, B.dirt, { silent: true });
        }
        for (var d = 2; d <= 3; d++) {
          world.setBlock(x, top - d, z, B.stone, { silent: true });
        }
        /* a flat spawn pad in the middle */
        if (Math.abs(x) <= 3 && Math.abs(z) <= 3) {
          world.setBlock(x, BASE_Y, z, B.planks, { silent: true });
        }
      }
    }

    /* scatter trees on grass */
    for (var t = 0; t < 26; t++) {
      var tx = Math.round((rng() * 2 - 1) * 38);
      var tz = Math.round((rng() * 2 - 1) * 38);
      if (Math.abs(tx) < 6 && Math.abs(tz) < 6) continue;
      var gy = world.groundY(tx, tz, BASE_Y + 10);
      if (gy < 0) continue;
      world.setBlock(tx, gy, tz, B.dirt, { silent: true });
      var trunk = 3 + Math.floor(rng() * 2);
      for (var th = 1; th <= trunk; th++) {
        world.setBlock(tx, gy + th, tz, B.log, { silent: true });
      }
      var leafY = gy + trunk;
      for (var lx = -2; lx <= 2; lx++) {
        for (var lz = -2; lz <= 2; lz++) {
          for (var ly = -1; ly <= 1; ly++) {
            if (Math.abs(lx) === 2 && Math.abs(lz) === 2 && ly === 1) continue;
            if (lx === 0 && lz === 0 && ly < 1) continue;
            if (Math.abs(lx) + Math.abs(lz) + Math.abs(ly) > 3) continue;
            if (world.getBlock(tx + lx, leafY + ly, tz + lz) === AIR) {
              world.setBlock(tx + lx, leafY + ly, tz + lz, B.leaves, { silent: true });
            }
          }
        }
      }
    }

    var level = {
      id: 'sandbox',
      name: 'Peaceful Sandbox',
      world: world,
      worldHeight: 48,
      markers: [],
      metadata: {
        mode: 'sandbox', baseY: BASE_Y, radius: HALF,
        midPoint: { x: 0, y: BASE_Y + 1, z: 0 }
      },
      rules: {
        respawn: true, keepInventory: true, friendlyFire: false,
        voidY: -4, voidRespawn: true, winCondition: 'none',
        targetCheckpoint: 0, canBuild: true, blockReach: 7, creative: true
      },
      botNav: { targets: [new THREE.Vector3(0, BASE_Y + 1, 0)] }
    };

    level.spawn = function () {
      return { x: 0.5, y: BASE_Y + 1.02, z: 0.5, yaw: 0 };
    };

    level.update = function (dt, api) {
      var list = (api && api.participants) || [];
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        if (!p) continue;
        if (p.pos.y < -4) {
          p.pos.set(0.5, BASE_Y + 2, 0.5);
          p.vel.set(0, 0, 0);
        }
      }
    };

    level.checkWin = function () { return null; };
    level.scoreboard = function (api) {
      return (api && api.participants || []).map(function (p) {
        return { id: p.id, name: p.name, team: p.team, kills: p.kills || 0, deaths: 0, points: 0 };
      });
    };
    level.canRespawn = function () { return true; };
    level.respawn = function (p) {
      var sp = level.spawn(p);
      p.pos.set(sp.x, sp.y, sp.z);
      p.vel.set(0, 0, 0);
      p.health = p.maxHealth;
      p.alive = true;
      return true;
    };
    level.cleanup = function () { };
    return level;
  }

  /* ============================================================== registry */

  var LIST = [
    { id: 'bedwars', name: 'Bedwars', blurb: 'Four islands, one bed each. Break theirs, defend yours.', teamBased: true, maxPlayers: 8, supportsBots: true, worldHeight: 48, icon: 'bed_red' },
    { id: 'bloxdhop', name: 'BloxdHop Parkour', blurb: '50 sky checkpoints. Jump, climb, race to the top.', teamBased: false, maxPlayers: 8, supportsBots: true, worldHeight: 120, icon: 'planks' },
    { id: 'sandbox', name: 'Peaceful Sandbox', blurb: 'Unlimited blocks, fly mode, no pressure.', teamBased: false, maxPlayers: 8, supportsBots: false, worldHeight: 48, icon: 'grass' }
  ];

  function build(id, world, cfg) {
    cfg = cfg || {};
    if (id === 'bedwars') return buildBedwars(world, cfg);
    if (id === 'bloxdhop') return buildHop(world, cfg);
    return buildSandbox(world, cfg);
  }

  /* tiny decorative island for the boot screen, generated on demand */
  function buildPreview() {
    var w = new BO.World({ height: 32, seed: 99 });
    var B = ids();
    disc(w, 0, 10, 0, 9, B.grass, B.dirt, 3);
    disc(w, 0, 7, 0, 9, B.stone, B.stone, 2);
    for (var i = 0; i < 3; i++) {
      var ax = -4 + i * 4, az = 2 - i * 2;
      w.setBlock(ax, 11, az, B.log, { silent: true });
      w.setBlock(ax, 12, az, B.log, { silent: true });
      w.setBlock(ax, 13, az, B.leaves, { silent: true });
    }
    w.setBlock(2, 11, 3, B.wool_red, { silent: true });
    w.setBlock(3, 11, 3, B.wool_blue, { silent: true });
    return { world: w, spawn: { x: 0.5, y: 11, z: 0.5, yaw: 0 } };
  }

  BO.modes = {
    list: LIST,
    build: build,
    buildPreview: buildPreview,
    TEAMS: TEAMS,
    SHOP_ITEMS: SHOP_ITEMS,
    get: function (id) {
      for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i];
      return LIST[0];
    },
    requiredHeight: function (id) { return BO.modes.get(id).worldHeight || 48; }
  };
})(window.BloxdOffline = window.BloxdOffline || {});
