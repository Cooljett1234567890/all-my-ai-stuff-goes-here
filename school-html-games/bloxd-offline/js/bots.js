/* js/bots.js — voxel AI opponents.
   Bots drive a BO.Participant through BO.Physics exactly like the player does,
   and they only change the world through the same callbacks the player uses, so
   in a networked match the host stays authoritative. */
(function (BO) {
  'use strict';

  var GRAVITY = 30;
  var JUMP_VELOCITY = 8.4;
  var WALK_SPEED = 4.3;
  var SPRINT_SPEED = 5.6;

  /* tuning per difficulty — everything the bots do scales from this table */
  var TUNING = {
    easy: {
      reaction: 0.85, aimError: 18, cps: 2.0, bpv: 0.9, jumpSkill: 0.35,
      reach: 2.6, sightRange: 11, aggression: 0.45, bridgeCare: 0.5
    },
    medium: {
      reaction: 0.5, aimError: 10, cps: 3.2, bpv: 1.6, jumpSkill: 0.6,
      reach: 3.0, sightRange: 14, aggression: 0.65, bridgeCare: 0.72
    },
    hard: {
      reaction: 0.28, aimError: 4.5, cps: 4.5, bpv: 2.4, jumpSkill: 0.85,
      reach: 3.2, sightRange: 18, aggression: 0.82, bridgeCare: 0.88
    },
    insane: {
      reaction: 0.12, aimError: 1.2, cps: 7.0, bpv: 3.6, jumpSkill: 0.98,
      reach: 3.4, sightRange: 24, aggression: 0.95, bridgeCare: 0.96
    }
  };

  var SCRATCH = new THREE.Vector3();

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function angleDiff(a, b) {
    var d = (a - b + Math.PI) % (Math.PI * 2);
    if (d < 0) d += Math.PI * 2;
    return d - Math.PI;
  }

  function BotBrain(opts) {
    opts = opts || {};
    this.world = opts.world || null;
    this.bot = opts.bot || null;
    this.difficulty = TUNING[opts.difficulty] ? opts.difficulty : 'medium';
    this.tune = TUNING[this.difficulty];
    this.level = opts.level || null;
    this.mode = (this.level && this.level.id) || opts.mode || 'bedwars';

    this.state = 'idle';
    this.target = null;
    this.targetPos = new THREE.Vector3();
    this.thinkT = Math.random() * 0.4;
    this.attackT = 0;
    this.bridgeT = 0;
    this.mineT = 0;
    this.swingT = 0;
    this.swayT = Math.random() * 10;
    this.aimYaw = this.bot ? this.bot.yaw : 0;
    this.aimPitch = 0;
    this.stuckT = 0;
    this.lastX = 0;
    this.lastZ = 0;
    this.bridgePlan = null;
    this.checkpointIdx = 0;
    this.wander = new THREE.Vector3();
    this.wanderT = 0;
    this.teleportT = 0;
    this.raidTargetTeam = null;
    this.botSide = Math.random() < 0.5 ? 1 : -1;
  }

  BotBrain.preview = function (difficulty) {
    return TUNING[difficulty] || TUNING.medium;
  };

  BotBrain.TUNING = TUNING;

  /* ------------------------------------------------------------ path basics */

  /* can the bot stand where it is pointing? probes the block under the feet */
  BotBrain.prototype._solidAt = function (x, y, z) {
    var id = this.world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z));
    return id !== 0 && BO.blocks.solid[id] === 1;
  };

  BotBrain.prototype._hasFloorAhead = function (yaw, dist) {
    var b = this.bot;
    var ax = b.pos.x + Math.sin(yaw) * dist;
    var az = b.pos.z + Math.cos(yaw) * dist;
    /* check the column below the feet one and two blocks down */
    for (var d = 0.1; d <= 2.2; d += 0.55) {
      if (this._solidAt(ax, b.pos.y - d, az)) return true;
    }
    return false;
  };

  BotBrain.prototype._blockedAhead = function (yaw, dist) {
    var b = this.bot;
    var ax = b.pos.x + Math.sin(yaw) * dist;
    var az = b.pos.z + Math.cos(yaw) * dist;
    return this._solidAt(ax, b.pos.y + 0.4, az) || this._solidAt(ax, b.pos.y + 1.3, az);
  };

  /* steering: turn toward a world point, avoid edges unless bridging */
  BotBrain.prototype._steer = function (tx, tz, dt, opts) {
    opts = opts || {};
    var b = this.bot;
    var prevYaw = b.yaw;
    var desired = Math.atan2(tx - b.pos.x, tz - b.pos.z);
    var diff = angleDiff(desired, b.yaw);
    var turnRate = 6.5 * dt;
    b.yaw += clamp(diff, -turnRate, turnRate);

    /* slow, human-ish head sway */
    this.swayT += dt;
    this.aimYaw = b.yaw + Math.sin(this.swayT * 0.9) * 0.05;

    /* edge avoidance: if there is no floor ahead and we are not bridging, stop */
    var floorAhead = this._hasFloorAhead(b.yaw, 0.75);
    if (!floorAhead && !opts.allowEdge) {
      /* look for a jumpable gap; if it is small, jump it */
      var far = this._hasFloorAhead(b.yaw, 2.1);
      if (far && b.onGround) {
        b.vel.y = JUMP_VELOCITY;
        b.vel.x = Math.sin(b.yaw) * WALK_SPEED;
        b.vel.z = Math.cos(b.yaw) * WALK_SPEED;
        if (b.isLocal === undefined && this.api && this.api.sfx) this.api.sfx('jump');
      } else {
        b.vel.x = 0;
        b.vel.z = 0;
      }
      return { blocked: true, moved: false };
    }

    var speed = opts.sprint ? SPRINT_SPEED : WALK_SPEED;
    var strafe = 0;
    /* wall slide: nudge sideways rather than grinding into a wall */
    if (this._blockedAhead(b.yaw, 0.65)) {
      strafe = (this._blockedAhead(b.yaw + 0.9, 0.65) ? -1 : 1) * 0.7;
    }
    b.vel.x = Math.sin(b.yaw) * speed + Math.cos(b.yaw) * strafe * speed;
    b.vel.z = Math.cos(b.yaw) * speed - Math.sin(b.yaw) * strafe * speed;
    b.sprint = !!opts.sprint;
    return { blocked: false, moved: Math.abs(angleDiff(b.yaw, prevYaw)) < 0.02 };
  };

  BotBrain.prototype._applyPhysics = function (dt) {
    var b = this.bot;
    if (b.flying) {
      b.pos.x += b.vel.x * dt;
      b.pos.y += b.vel.y * dt;
      b.pos.z += b.vel.z * dt;
      return;
    }
    b.vel.y -= GRAVITY * dt;
    if (b.vel.y < -55) b.vel.y = -55;
    var res = BO.Physics.move(this.world, b.pos, b.vel, dt, { width: 0.6, height: 1.8, stepHeight: 0.55 });
    b.onGround = res.onGround;
    if (res.hitX) b.vel.x = 0;
    if (res.hitZ) b.vel.z = 0;
    if (res.onGround) {
      var under = this.world.getBlock(Math.floor(b.pos.x), Math.floor(b.pos.y - 0.2), Math.floor(b.pos.z));
      if (BO.blocks.bounce[under]) {
        b.vel.y = JUMP_VELOCITY * 1.55;
        b.onGround = false;
      }
    }
    /* friction when we are not commanding movement */
    if (!b.sprint && Math.abs(b.vel.x) < 0.01 && Math.abs(b.vel.z) < 0.01) { /* idle */ }
  };

  /* ------------------------------------------------------------------ combat */

  BotBrain.prototype._canSee = function (other) {
    var b = this.bot;
    var eye = { x: b.pos.x, y: b.pos.y + 1.55, z: b.pos.z };
    var tgt = { x: other.pos.x, y: other.pos.y + 1.2, z: other.pos.z };
    var dx = tgt.x - eye.x, dy = tgt.y - eye.y, dz = tgt.z - eye.z;
    var len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len > this.tune.sightRange) return false;
    var hit = BO.Physics.raycast(this.world, eye, { x: dx, y: dy, z: dz }, len + 0.4);
    return !hit || hit.dist >= len - 0.6;
  };

  BotBrain.prototype._pickTarget = function (ctx) {
    var b = this.bot;
    var best = null, bestD = 1e9;
    var list = ctx.participants || [];
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (!p || p === b || !p.alive) continue;
      if (p.team === b.team) continue;
      var d = p.pos.distanceToSquared(b.pos);
      if (d > this.tune.sightRange * this.tune.sightRange) continue;
      if (d < bestD && this._canSee(p)) { bestD = d; best = p; }
    }
    return best;
  };

  BotBrain.prototype._aimAt = function (target, dt) {
    var b = this.bot;
    var dx = target.pos.x - b.pos.x;
    var dy = (target.pos.y + 1.2) - (b.pos.y + 1.55);
    var dz = target.pos.z - b.pos.z;
    var wantYaw = Math.atan2(dx, dz);
    var wantPitch = Math.atan2(dy, Math.sqrt(dx * dx + dz * dz));
    /* aim error shrinks with reaction time so harder bots lock on fast */
    var err = this.tune.aimError * Math.PI / 180;
    this.aimYaw = wantYaw + (Math.random() * 2 - 1) * err * 0.4;
    this.aimPitch = wantPitch + (Math.random() * 2 - 1) * err * 0.25;
    b.yaw += clamp(angleDiff(this.aimYaw, b.yaw), -9 * dt, 9 * dt);
    b.pitch = this.aimPitch;
  };

  BotBrain.prototype._swing = function (ctx) {
    var b = this.bot;
    b.swingT = 0.28;
    if (ctx.onSound) ctx.onSound('swing', b.pos);
    var target = this.target;
    if (!target) return;
    var reach = this.tune.reach;
    if (target.pos.distanceTo(b.pos) > reach + 0.8) return;
    /* damage scales with the weapon the bot bought */
    var dmg = 8;
    if (b.inv && b.inv.tool === 'iron_sword') dmg = 12;
    else if (b.inv && b.inv.tool === 'stone_sword') dmg = 9;
    else if (b.inv && b.inv.tool === 'diamond_sword') dmg = 15;
    if (ctx.onAttack) ctx.onAttack(target.id, b);
    else if (target.hurt) target.hurt(dmg, { sourceId: b.id });
  };

  /* --------------------------------------------------------------- bridging */

  /* Ninja bridge: place a block underneath while walking across a gap. */
  BotBrain.prototype._tryBridge = function (dt, ctx) {
    var b = this.bot;
    this.bridgeT -= dt;
    if (this.bridgeT > 0) return false;

    var floorAhead = this._hasFloorAhead(b.yaw, 0.85);
    if (floorAhead) return false;

    var woolName = 'wool_' + (b.team === 'bot' ? 'white' : b.team);
    var woolId = BO.blocks.byName[woolName] || BO.blocks.ids.wool_white;
    var have = b.inv && b.inv.blocks ? (b.inv.blocks[woolName] || 0) : 0;
    if (b.inv && b.inv.wool > 0 && have === 0) { woolId = BO.blocks.byName['wool_' + b.team] || BO.blocks.ids.wool_white; have = b.inv.wool; }
    if (have <= 0) {
      /* no wool: buy if we can, otherwise turn back */
      if (ctx.onBuy && b.inv.iron >= 4) {
        ctx.onBuy('wool', b);
      } else {
        this.state = 'regroup';
        return false;
      }
    }

    var px = Math.floor(b.pos.x + Math.sin(b.yaw) * 0.95);
    var pz = Math.floor(b.pos.z + Math.cos(b.yaw) * 0.95);
    /* the deck block under our feet: feet at y=25.0001 -> place at y=24 */
    var py = Math.floor(b.pos.y - 0.5);
    if (py < 1) return false;
    var here = this.world.getBlock(px, py, pz);
    if (here !== 0) return false;
    /* never block ourselves in */
    var ox = Math.floor(b.pos.x), oy = Math.floor(b.pos.y), oz = Math.floor(b.pos.z);
    if (px === ox && pz === oz && py === oy) return false;

    if (ctx.onPlace) ctx.onPlace(px, py, pz, woolId, b);
    else this.world.setBlock(px, py, pz, woolId, { record: true });
    if (b.inv.blocks && b.inv.blocks[woolName]) b.inv.blocks[woolName]--;
    else if (b.inv.wool > 0) b.inv.wool--;
    this.bridgeT = 1 / Math.max(0.4, this.tune.bpv);
    b.swingT = 0.28;
    if (ctx.onSound) ctx.onSound('place', b.pos);
    return true;
  };

  /* ------------------------------------------------------- bedwars behaviour */

  function teamDir(meta, teamId) {
    var teams = (meta && meta.teams) || [];
    for (var i = 0; i < teams.length; i++) if (teams[i].id === teamId) return teams[i].dir;
    return 0;
  }

  /* lane-centre point at distance s from the centre along a team's bridge */
  function axisPoint(dir, s) {
    if (dir === 0) return { x: s + 0.5, z: 0.5 };
    if (dir === 1) return { x: -s + 0.5, z: 0.5 };
    if (dir === 2) return { x: 0.5, z: s + 0.5 };
    return { x: 0.5, z: -s + 0.5 };
  }

  BotBrain.prototype._buildRaidPath = function (ownTeam, enemyTeam) {
    var meta = this.level && this.level.metadata;
    if (!meta) return null;
    var od = teamDir(meta, ownTeam), ed = teamDir(meta, enemyTeam);
    var path = [];
    path.push(axisPoint(od, 33));      /* own bridge stub */
    path.push(axisPoint(od, 20));      /* near edge of the gap */
    path.push(axisPoint(od, 16));      /* far edge of the gap */
    var ownMid = axisPoint(od, 4);
    var enemyMid = axisPoint(ed, 4);
    path.push(ownMid);
    var oh = od === 0 || od === 1, eh = ed === 0 || ed === 1;
    if (oh && eh) {
      path.push({ x: ownMid.x, z: 2.5 });
      path.push({ x: enemyMid.x, z: 2.5 });
    } else if (!oh && !eh) {
      path.push({ x: 2.5, z: ownMid.z });
      path.push({ x: 2.5, z: enemyMid.z });
    } else if (oh && !eh) {
      path.push({ x: ownMid.x, z: enemyMid.z });
    } else {
      path.push({ x: enemyMid.x, z: ownMid.z });
    }
    path.push(enemyMid);
    path.push(axisPoint(ed, 16));
    path.push(axisPoint(ed, 20));
    path.push(axisPoint(ed, 34));
    var bed = this.world.beds && this.world.beds[enemyTeam];
    if (bed && bed.center) path.push({ x: bed.center.x + 0.5, z: bed.center.z + 0.5 });
    return path;
  };

  BotBrain.prototype._raidWaypoint = function (targetTeam, b) {
    if (!this.level || !this.level.metadata) return null;
    if (!this.navPath || this.navTeam !== targetTeam || this.navOwner !== b.team || b.pos.y < 20) {
      this.navPath = this._buildRaidPath(b.team, targetTeam);
      this.navTeam = targetTeam;
      this.navOwner = b.team;
      this.navIdx = 0;
    }
    var path = this.navPath;
    if (!path || !path.length) return null;
    var idx = Math.min(this.navIdx || 0, path.length - 1);
    var wp = path[idx];
    var dx = wp.x - b.pos.x, dz = wp.z - b.pos.z;
    if (dx * dx + dz * dz < 0.81 && idx < path.length - 1) {
      this.navIdx = idx + 1;
      wp = path[this.navIdx];
    }
    return wp;
  };

  BotBrain.prototype._bedwars = function (dt, ctx) {
    var b = this.bot;
    var world = this.world;
    var beds = world.beds || {};
    var ownBed = beds[b.team];

    /* 1. gather iron: first for a sword, later for wool if we run dry */
    var woolName = 'wool_' + b.team;
    var woolCount = (b.inv.wool || 0) + ((b.inv.blocks && b.inv.blocks[woolName]) || 0);
    var needSword = !b.inv.tool && b.inv.iron < 4;
    var needWool = woolCount <= 0 && b.inv.iron < 4;
    if (needSword || needWool) {
      this.state = 'gather';
      var gen = this._teamGenerator('iron');
      if (gen) {
        var gx = gen.x + 0.5, gz = gen.z + 0.5;
        var d = Math.hypot(gx - b.pos.x, gz - b.pos.z);
        if (d > 1.6) {
          this._steer(gx, gz, dt, { sprint: d > 6 });
        } else {
          b.vel.x *= 0.2; b.vel.z *= 0.2;
          /* stand still and soak up drops */
        }
        return;
      }
    }
    if (!b.inv.tool && b.inv.iron >= 10 && ctx.onBuy) ctx.onBuy('stone_sword', b);

    /* 2. defend the bed if an enemy is near it */
    if (ownBed && ownBed.alive) {
      var intruder = this._nearestEnemyNear(ownBed.center, 7, ctx);
      if (intruder) {
        this.state = 'defend';
        this.target = intruder;
        this._aimAt(intruder, dt);
        var dd = intruder.pos.distanceTo(b.pos);
        if (dd > this.tune.reach) this._steer(intruder.pos.x, intruder.pos.z, dt, { sprint: true });
        else { b.vel.x = 0; b.vel.z = 0; }
        this.attackT -= dt;
        if (this.attackT <= 0) { this.attackT = 1 / this.tune.cps; this._swing(ctx); }
        return;
      }
    }

    /* 3. fight anything close enough to reach without a long detour */
    if (!this.target || !this.target.alive) this.target = this._pickTarget(ctx);
    if (this.target && this.target.pos.distanceTo(b.pos) > 12) this.target = null;
    if (this.target) {
      this.state = 'attack';
      var t = this.target;
      this._aimAt(t, dt);
      var dist = t.pos.distanceTo(b.pos);
      if (dist > this.tune.reach) {
        /* walk toward the target, bridging when the floor runs out */
        var steeredAtk = this._steer(t.pos.x, t.pos.z, dt, { sprint: dist > 6 });
        if (steeredAtk.blocked) this._tryBridge(dt, ctx);
        else if (this._blockedAhead(b.yaw, 0.7) && b.onGround) b.vel.y = JUMP_VELOCITY;
      } else {
        b.vel.x = 0; b.vel.z = 0;
      }
      this.attackT -= dt;
      if (this.attackT <= 0) { this.attackT = 1 / this.tune.cps; this._swing(ctx); }
      return;
    }

    /* 4. raid the nearest enemy bed along the bridge lanes */
    var targetTeam = this._chooseRaidTeam(beds);
    var targetBed = targetTeam ? beds[targetTeam] : null;
    if (targetBed && targetBed.alive) {
      var tx = targetBed.center.x + 0.5, tz = targetBed.center.z + 0.5;
      var bd = Math.hypot(tx - b.pos.x, tz - b.pos.z);
      if (bd < 3.4) {
        this.state = 'breakbed';
        b.vel.x = 0; b.vel.z = 0;
        this.mineT += dt;
        /* bed breaks after ~2.5 s of mining, scaled by difficulty */
        var need = 2.6 / (0.6 + this.tune.bpv * 0.35);
        b.swingT = 0.28;
        if (this.mineT > need) {
          this.mineT = 0;
          if (ctx.onBreakBed) ctx.onBreakBed(targetTeam, b);
          else world.breakBed(targetTeam);
          if (ctx.onSound) ctx.onSound('bedbreak', b.pos);
        }
        return;
      }
      this.state = 'bridge';
      var wp = this._raidWaypoint(targetTeam, b);
      var gx2 = wp ? wp.x : tx, gz2 = wp ? wp.z : tz;
      var steered = this._steer(gx2, gz2, dt, { sprint: false, allowEdge: false });
      if (steered.blocked) this._tryBridge(dt, ctx);
      return;
    }

    /* 5. nothing left to do: guard the own bed / wander mid */
    this.state = 'hold';
    if (ownBed && ownBed.alive) {
      var hx = ownBed.center.x + 0.5, hz = ownBed.center.z + 0.5;
      var hd = Math.hypot(hx - b.pos.x, hz - b.pos.z);
      if (hd > 4) this._steer(hx, hz, dt, {});
      else this._wander(dt);
    } else {
      this._wander(dt);
    }
  };

  function isOnMid(pos, level) {
    var m = level && level.metadata && level.metadata.midPoint;
    if (!m) return false;
    return Math.hypot(pos.x - m.x, pos.z - m.z) < 8;
  }

  BotBrain.prototype._teamGenerator = function (kind) {
    var gens = (this.level && this.level.metadata && this.level.metadata.generators) || [];
    for (var i = 0; i < gens.length; i++) {
      if (gens[i].type === kind && gens[i].team === this.bot.team) return gens[i];
    }
    return null;
  };

  BotBrain.prototype._nearestEnemyNear = function (pos, radius, ctx) {
    var best = null, bestD = radius * radius;
    var list = ctx.participants || [];
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (!p || p === this.bot || !p.alive || p.team === this.bot.team) continue;
      var d = (p.pos.x - pos.x) * (p.pos.x - pos.x) + (p.pos.z - pos.z) * (p.pos.z - pos.z);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  };

  BotBrain.prototype._chooseRaidTeam = function (beds) {
    var b = this.bot;
    var order = this.level && this.level.metadata && this.level.metadata.teams
      ? this.level.metadata.teams.map(function (t) { return t; }) : [];
    var best = null, bestD = 1e9;
    for (var key in beds) {
      if (!beds[key] || !beds[key].alive) continue;
      if (key === b.team) continue;
      var c = beds[key].center;
      var d = Math.hypot(c.x - b.pos.x, c.z - b.pos.z);
      if (d < bestD) { bestD = d; best = key; }
    }
    return best;
  };

  BotBrain.prototype._wander = function (dt) {
    var b = this.bot;
    this.wanderT -= dt;
    if (this.wanderT <= 0) {
      this.wanderT = 1.6 + Math.random() * 2.4;
      this.wander.set(b.pos.x + (Math.random() * 2 - 1) * 6, 0, b.pos.z + (Math.random() * 2 - 1) * 6);
    }
    this._steer(this.wander.x, this.wander.z, dt, {});
  };

  /* ---------------------------------------------------- parkour behaviour */

  BotBrain.prototype._hop = function (dt, ctx) {
    var b = this.bot;
    var meta = this.level && this.level.metadata;
    if (!meta || !meta.checkpoints) { this._wander(dt); return; }
    var pts = meta.checkpoints;
    var cp = b.checkpoint || 0;
    var idx = Math.max(0, Math.min(pts.length - 1, cp));
    var next = pts[idx];
    var nextStage = cp + 1;
    this.state = 'parkour';

    var tx = next.x + 0.5, tz = next.z + 0.5, ty = next.y;
    var dx = tx - b.pos.x, dz = tz - b.pos.z;
    var horiz = Math.hypot(dx, dz);

    /* waiting on the pad we already stand on for level.update to capture it */
    if (cp === 0 && horiz < 0.35) {
      b.vel.x = 0; b.vel.z = 0;
      return;
    }

    /* ladder stages: walk into the ladder column, climb, step off at the top */
    var ladder = null;
    if (meta.ladders) {
      for (var li = 0; li < meta.ladders.length; li++) {
        if (meta.ladders[li].to === nextStage) { ladder = meta.ladders[li]; break; }
      }
    }
    if (ladder && b.pos.y < ty + 0.85) {
      var lx = ladder.x + 0.5, lz = ladder.z + 0.5;
      var ldx = lx - b.pos.x, ldz = lz - b.pos.z;
      var ldist = Math.hypot(ldx, ldz);
      if (ldist > 0.14) {
        var desiredL = Math.atan2(ldx, ldz);
        b.yaw += clamp(angleDiff(desiredL, b.yaw), -8 * dt, 8 * dt);
        var lspd = ldist > 1.5 ? WALK_SPEED : WALK_SPEED * 0.85;
        b.vel.x = Math.sin(b.yaw) * lspd;
        b.vel.z = Math.cos(b.yaw) * lspd;
        b.sprint = false;
      } else {
        b.vel.x = 0; b.vel.z = 0;
        var inLadder = this.world.getBlock(Math.floor(b.pos.x), Math.floor(b.pos.y + 0.6), Math.floor(b.pos.z)) === BO.blocks.ids.ladder
          || this.world.getBlock(Math.floor(b.pos.x), Math.floor(b.pos.y + 1.2), Math.floor(b.pos.z)) === BO.blocks.ids.ladder;
        if (inLadder) { b.vel.y = 3.6; b.onGround = false; }
      }
      return;
    }

    /* aim and run toward the next pad */
    var desired = Math.atan2(dx, dz);
    b.yaw += clamp(angleDiff(desired, b.yaw), -8 * dt, 8 * dt);
    var speed = horiz > 2.5 ? SPRINT_SPEED : WALK_SPEED;
    b.vel.x = Math.sin(b.yaw) * speed;
    b.vel.z = Math.cos(b.yaw) * speed;
    b.sprint = horiz > 2.5;

    /* edge of our current platform → jump if the next pad is reachable */
    var floorAhead = this._hasFloorAhead(b.yaw, 0.6);
    if (!floorAhead && b.onGround) {
      var gap = 4.2;
      var reachable = horiz < gap + 1.6 && Math.abs(ty - b.pos.y) < 4.5;
      /* jumpSkill is the probability of a well-timed jump */
      if (reachable && Math.random() < this.tune.jumpSkill) {
        b.vel.y = JUMP_VELOCITY;
        b.onGround = false;
        if (ctx.onSound) ctx.onSound('jump', b.pos);
      } else if (reachable) {
        /* mistimed: a weaker hop that usually falls short — looks human */
        b.vel.y = JUMP_VELOCITY * 0.72;
        b.onGround = false;
      } else {
        b.vel.x *= -0.3; b.vel.z *= -0.3;
      }
    }

    /* ladders: climb while inside one */
    var idHere = this.world.getBlock(Math.floor(b.pos.x), Math.floor(b.pos.y + 0.6), Math.floor(b.pos.z));
    if (BO.blocks.ids.ladder === idHere) {
      b.vel.y = 3.6;
      b.onGround = false;
    }
    /* while airborne, steer toward the target centre */
    if (!b.onGround && b.vel.y > -1.2) {
      b.vel.x = Math.sin(b.yaw) * speed * 0.95;
      b.vel.z = Math.cos(b.yaw) * speed * 0.95;
    }
  };

  /* -------------------------------------------------------- sandbox / idle */

  BotBrain.prototype._relax = function (dt, ctx) {
    var b = this.bot;
    this.state = 'idle';
    this._wander(dt);
    /* occasionally place a block for flavour — sandbox only */
    if (this.level && this.level.rules && this.level.rules.creative && Math.random() < dt * 0.25) {
      var px = Math.floor(b.pos.x + Math.sin(b.yaw) * 2);
      var pz = Math.floor(b.pos.z + Math.cos(b.yaw) * 2);
      var py = Math.floor(b.pos.y - 1);
      if (this.world.getBlock(px, py, pz) === 0) {
        var ids = [BO.blocks.ids.wool_red, BO.blocks.ids.wool_blue, BO.blocks.ids.planks, BO.blocks.ids.bricks];
        var id = ids[Math.floor(Math.random() * ids.length)];
        if (ctx.onPlace) ctx.onPlace(px, py, pz, id, b);
        else this.world.setBlock(px, py, pz, id, { record: true });
        b.swingT = 0.28;
      }
    }
  };

  /* ------------------------------------------------------------------ update */

  BotBrain.prototype.update = function (dt, ctx) {
    if (!this.bot || !this.world) return;
    if (!this.bot.alive) {
      /* dead bots just fall/rest; the round code respawns them */
      this.bot.vel.set(0, this.bot.vel.y, 0);
      this._applyPhysics(dt);
      return;
    }
    ctx = ctx || {};
    if (ctx.participants) this.api = ctx;

    /* stuck detection: if we have not moved for 1.2 s, sidestep */
    this.stuckT += dt;
    if (this.stuckT > 1.2) {
      var moved = Math.hypot(this.bot.pos.x - this.lastX, this.bot.pos.z - this.lastZ);
      if (moved < 0.25 && this.state !== 'gather' && this.state !== 'breakbed') {
        this.bot.yaw += (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random());
        this.bot.vel.y = JUMP_VELOCITY * 0.9;
        this.bridgeT = 0;
      }
      this.lastX = this.bot.pos.x;
      this.lastZ = this.bot.pos.z;
      this.stuckT = 0;
    }

    var mode = ctx.mode || (this.level && this.level.id) || this.mode;
    if (mode === 'bedwars') this._bedwars(dt, ctx);
    else if (mode === 'bloxdhop') this._hop(dt, ctx);
    else this._relax(dt, ctx);

    /* keep the bot inside the world floor */
    if (this.bot.pos.y < -12) {
      var sp = this.level && this.level.spawn ? this.level.spawn(this.bot) : { x: 0.5, y: 20, z: 0.5 };
      this.bot.pos.set(sp.x, sp.y + 1, sp.z);
      this.bot.vel.set(0, 0, 0);
    }

    this._applyPhysics(dt);
    this.bot.animate(dt, {
      moving: Math.abs(this.bot.vel.x) + Math.abs(this.bot.vel.z) > 0.6,
      sprinting: this.bot.sprint,
      speed: Math.hypot(this.bot.vel.x, this.bot.vel.z),
      crouching: false,
      airborne: !this.bot.onGround
    });
  };

  BotBrain.prototype.dispose = function () {
    this.bot = null;
    this.world = null;
    this.level = null;
    this.target = null;
  };

  /* helper used by main.js when a bot is killed by the player or vice versa */
  BotBrain.prototype.setTarget = function (participant) { this.target = participant; };

  BO.BotBrain = BotBrain;
})(window.BloxdOffline = window.BloxdOffline || {});
