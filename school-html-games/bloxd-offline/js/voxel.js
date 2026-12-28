/* js/voxel.js — chunked voxel world, greedy face-culled mesher with baked AO,
   swept AABB physics, DDA raycast, and blocky animated participants.
   All of it is tuned for a school Chromebook: no per-frame allocations in the
   hot paths, two draw calls per chunk, one shared atlas. */
(function (BO) {
  'use strict';

  /* ============================================================== block defs */

  var AIR = 0;

  /* id, name, texture(name in BO.textures), flags */
  var DEF_LIST = [
    ['air', null, { solid: false, opaque: false, placeable: false }],
    ['grass', 'grass', { hardness: 0.6, placeable: true }],
    ['dirt', 'dirt', { hardness: 0.5, placeable: true }],
    ['stone', 'stone', { hardness: 1.5, placeable: true }],
    ['planks', 'planks', { hardness: 1.0, placeable: true }],
    ['wool_red', 'wool_red', { hardness: 0.4, placeable: true }],
    ['wool_blue', 'wool_blue', { hardness: 0.4, placeable: true }],
    ['wool_green', 'wool_green', { hardness: 0.4, placeable: true }],
    ['wool_yellow', 'wool_yellow', { hardness: 0.4, placeable: true }],
    ['wool_white', 'wool_white', { hardness: 0.4, placeable: true }],
    ['obsidian', 'obsidian', { hardness: 6.0, placeable: true }],
    ['endstone', 'endstone', { hardness: 1.4, placeable: true }],
    ['bricks', 'bricks', { hardness: 1.4, placeable: true }],
    ['glass', 'glass', { hardness: 0.3, placeable: true, transparent: true, opaque: false }],
    ['emerald', 'emerald', { hardness: 2.0, placeable: true }],
    ['diamond', 'diamond', { hardness: 2.0, placeable: true }],
    ['iron_ore', 'iron_ore', { hardness: 1.8, placeable: true }],
    ['gold_ore', 'gold_ore', { hardness: 1.8, placeable: true }],
    ['bed_red', 'bed_red', { hardness: 0.5, placeable: false, bed: 'red' }],
    ['bed_blue', 'bed_blue', { hardness: 0.5, placeable: false, bed: 'blue' }],
    ['bed_green', 'bed_green', { hardness: 0.5, placeable: false, bed: 'green' }],
    ['bed_yellow', 'bed_yellow', { hardness: 0.5, placeable: false, bed: 'yellow' }],
    ['leaves', 'leaves', { hardness: 0.2, placeable: true }],
    ['log', 'log', { hardness: 1.0, placeable: true }],
    ['sand', 'sand', { hardness: 0.5, placeable: true }],
    ['slime', 'slime', { hardness: 0.4, placeable: true, bounce: true }],
    ['ladder', 'ladder', { hardness: 0.3, placeable: true, model: 'cross', solid: false, opaque: false }],
    ['tnt', 'tnt', { hardness: 0.3, placeable: true }],
    ['checkpoint', 'planks', { hardness: 99, placeable: false, tint: '#28c6c0' }]
  ];

  var blocks = {
    AIR: AIR,
    defs: {},
    byName: {},
    nameOf: {},
    solid: new Uint8Array(256),
    opaque: new Uint8Array(256),
    bounce: new Uint8Array(256),
    transparent: new Uint8Array(256),
    hardness: new Float32Array(256),
    tex: {},       // id -> texture name
    bed: {},       // id -> team
    model: {},     // id -> 'block' | 'cross'
    ids: {}
  };

  DEF_LIST.forEach(function (row, id) {
    var name = row[0];
    var tex = row[1] || name;
    var flags = row[2] || {};
    var def = {
      id: id, name: name, tex: tex,
      solid: flags.solid !== false,
      opaque: flags.opaque !== false && !flags.transparent,
      transparent: !!flags.transparent,
      hardness: flags.hardness != null ? flags.hardness : 1,
      placeable: flags.placeable !== false,
      bounce: !!flags.bounce,
      model: flags.model || 'block',
      bed: flags.bed || null
    };
    blocks.defs[id] = def;
    blocks.byName[name] = id;
    blocks.ids[name] = id;
    blocks.nameOf[id] = name;
    blocks.solid[id] = def.solid ? 1 : 0;
    blocks.opaque[id] = def.opaque ? 1 : 0;
    blocks.transparent[id] = def.transparent ? 1 : 0;
    blocks.bounce[id] = def.bounce ? 1 : 0;
    blocks.hardness[id] = def.hardness;
    blocks.tex[id] = tex;
    blocks.model[id] = def.model;
    if (def.bed) blocks.bed[id] = def.bed;
  });

  blocks.byId = function (id) { return blocks.defs[id] || blocks.defs[0]; };
  blocks.byNameId = function (n) { return blocks.byName[n] || 0; };
  blocks.isOpaque = function (id) { return blocks.opaque[id] === 1; };

  BO.blocks = blocks;

  /* ================================================================== store */

  BO.store = {
    MemoryWorldStore: function () {
      this.edits = new Map();
    }
  };
  BO.store.MemoryWorldStore.prototype.key = function (x, y, z) { return x + ',' + y + ',' + z; };
  BO.store.MemoryWorldStore.prototype.set = function (x, y, z, id) {
    this.edits.set(this.key(x, y, z), id);
  };
  BO.store.MemoryWorldStore.prototype.remove = function (x, y, z) {
    this.edits.delete(this.key(x, y, z));
  };
  BO.store.MemoryWorldStore.prototype.list = function () {
    return Array.from(this.edits.entries());
  };

  /* ================================================================== world */

  var CS = 16;

  function Chunk(cx, cz, size, height) {
    this.cx = cx; this.cz = cz;
    this.size = size;
    this.height = height;
    this.data = new Uint8Array(size * size * height);
    this.hy = new Uint8Array(size * size);     // highest non-air y per column (absolute)
    this.topY = 0;                             // highest non-air y in the chunk (absolute)
    this.mesh = null;
    this.dirty = true;
    this.empty = true;
  }
  Chunk.prototype.idx = function (x, y, z) { return x + CS * (z + CS * y); };
  Chunk.prototype.get = function (x, y, z) { return this.data[x + CS * (z + CS * y)]; };
  Chunk.prototype.set = function (x, y, z, id) {
    this.data[x + CS * (z + CS * y)] = id;
    if (id) {
      this.empty = false;
      if (y + 1 > this.hy[x + CS * z]) this.hy[x + CS * z] = y + 1;
      if (y + 1 > this.topY) this.topY = y + 1;
    }
  };

  function World(opts) {
    opts = opts || {};
    this.size = opts.chunkSize || CS;
    this.height = opts.height || 64;
    this.chunks = new Map();
    this.seed = opts.seed == null ? (Math.random() * 1e9) | 0 : opts.seed;
    this.beds = { red: null, blue: null, green: null, yellow: null };
    this.dirtySet = new Set();
    this.onLocalEdit = null;
    this.store = opts.store || new BO.store.MemoryWorldStore();
    this.editCount = 0;
    this._gen = null;                // optional generator (modes.js) for lazily built chunks
    this.chunkCount = 0;
  }

  World.prototype._key = function (cx, cz) { return cx + ',' + cz; };

  World.prototype.chunkAt = function (cx, cz, create) {
    var k = this._key(cx, cz);
    var c = this.chunks.get(k);
    if (!c && create) {
      c = new Chunk(cx, cz, CS, this.height);
      this.chunks.set(k, c);
      this.chunkCount++;
      if (this._gen) this._gen(c);   // procedural fill for this chunk
    }
    return c;
  };

  World.prototype.inBounds = function (x, y, z) {
    return y >= 0 && y < this.height && x >= -1024 && x < 1024 && z >= -1024 && z < 1024;
  };

  World.prototype.getBlock = function (x, y, z) {
    if (y < 0 || y >= this.height) return AIR;
    var cx = x >> 4, cz = z >> 4;
    var c = this.chunks.get(cx + ',' + cz);
    if (!c) return AIR;
    return c.data[(x & 15) + CS * ((z & 15) + CS * y)];
  };

  World.prototype.setBlock = function (x, y, z, id, opts) {
    if (!this.inBounds(x, y, z)) return false;
    var cx = x >> 4, cz = z >> 4;
    var c = this.chunkAt(cx, cz, true);
    var idx = (x & 15) + CS * ((z & 15) + CS * y);
    if (c.data[idx] === id) return false;
    var prev = c.data[idx];
    c.data[idx] = id;
    c.empty = false;
    /* maintain column height */
    var hb = (x & 15) + CS * (z & 15);
    if (id) {
      if (y + 1 > c.hy[hb]) c.hy[hb] = y + 1;
      if (y + 1 > c.topY) c.topY = y + 1;
    } else if (y + 1 === c.hy[hb]) {
      var h = 0;
      for (var yy = y; yy >= 0; yy--) if (c.data[hb + CS * CS * yy]) { h = yy + 1; break; }
      c.hy[hb] = h;
      /* lower the chunk top only when the topmost block was the one removed */
      if (y + 1 >= c.topY) {
        var top = 0;
        for (var k = 0; k < c.hy.length; k++) if (c.hy[k] > top) top = c.hy[k];
        c.topY = top;
      }
    }
    this._markDirty(cx, cz);
    /* neighbours need remeshing at borders */
    var lx = x & 15, lz = z & 15;
    if (lx === 0) this._markDirty(cx - 1, cz);
    if (lx === 15) this._markDirty(cx + 1, cz);
    if (lz === 0) this._markDirty(cx, cz - 1);
    if (lz === 15) this._markDirty(cx, cz + 1);
    if (prev && blocks.bed[prev]) this._syncBed(blocks.bed[prev], x, y, z, false);
    if (id && blocks.bed[id]) this._syncBed(blocks.bed[id], x, y, z, true);
    if (!opts || !opts.silent) {
      if (opts && opts.record) this.store.set(x, y, z, id);
      this.editCount++;
      if (this.onLocalEdit) this.onLocalEdit(x, y, z, id);
    }
    return true;
  };

  World.prototype._syncBed = function (team, x, y, z, added) {
    var b = this.beds[team];
    if (!b) return;
    if (added) {
      if (!b.blocks.some(function (p) { return p[0] === x && p[1] === y && p[2] === z; })) b.blocks.push([x, y, z]);
      b.alive = true;
    } else {
      var i = -1;
      for (var k = 0; k < b.blocks.length; k++) {
        var p = b.blocks[k];
        if (p[0] === x && p[1] === y && p[2] === z) { i = k; break; }
      }
      if (i >= 0) b.blocks.splice(i, 1);
      if (b.blocks.length === 0) { b.alive = false; b.brokenAt = performance.now(); }
    }
  };

  World.prototype.setBed = function (team, info) {
    this.beds[team] = {
      team: team, blocks: [], alive: true, brokenAt: 0,
      tp: { x: info.tp ? info.tp.x : info.x, y: info.tp ? info.tp.y : info.y + 1, z: info.tp ? info.tp.z : info.z },
      center: { x: info.x, y: info.y, z: info.z }
    };
    var id = blocks.byName['bed_' + team];
    var dx = info.dir === 'x' ? 1 : 0, dz = info.dir === 'x' ? 0 : 1;
    this.beds[team].blocks = [[info.x, info.y, info.z], [info.x + dx, info.y, info.z + dz]];
    this.beds[team].dir = info.dir || 'z';
  };

  World.prototype.breakBed = function (team) {
    var b = this.beds[team];
    if (!b || !b.alive) return false;
    var self = this;
    b.blocks.slice().forEach(function (p) {
      self.setBlock(p[0], p[1], p[2], AIR, { record: true });
    });
    b.blocks = [];
    b.alive = false;
    b.brokenAt = performance.now();
    return true;
  };

  World.prototype.fill = function (x1, y1, z1, x2, y2, z2, id) {
    if (x1 > x2) { var t = x1; x1 = x2; x2 = t; }
    if (y1 > y2) { t = y1; y1 = y2; y2 = t; }
    if (z1 > z2) { t = z1; z1 = z2; z2 = t; }
    for (var y = y1; y <= y2; y++)
      for (var z = z1; z <= z2; z++)
        for (var x = x1; x <= x2; x++) this.setBlock(x, y, z, id, { silent: true });
  };

  World.prototype.fillSilentRow = function () { };

  World.prototype._markDirty = function (cx, cz) {
    var c = this.chunks.get(this._key(cx, cz));
    if (!c) return;
    if (!c.dirty) { c.dirty = true; this.dirtySet.add(this._key(cx, cz)); }
    else this.dirtySet.add(this._key(cx, cz));
  };

  World.prototype.markAllDirty = function () {
    var self = this;
    this.chunks.forEach(function (c) { c.dirty = true; self.dirtySet.add(self._key(c.cx, c.cz)); });
  };

  World.prototype.consumeDirty = function (limit) {
    var out = [];
    var it = this.dirtySet.values();
    var n = limit || 4;
    for (var i = 0; i < n; i++) {
      var v = it.next();
      if (v.done) break;
      out.push(v.value);
      this.dirtySet.delete(v.value);
    }
    return out;
  };

  World.prototype.serialize = function () {
    var edits = this.store.list().map(function (e) {
      var p = e[0].split(',');
      return [parseInt(p[0], 10), parseInt(p[1], 10), parseInt(p[2], 10), e[1]];
    });
    return { seed: this.seed, height: this.height, edits: edits };
  };

  World.prototype.applyEdits = function (edits) {
    for (var i = 0; i < edits.length; i++) {
      var e = edits[i];
      this.setBlock(e[0], e[1], e[2], e[3], { silent: true });
    }
    this.markAllDirty();
  };

  World.prototype.dispose = function () {
    this.chunks.forEach(function (c) {
      if (c.mesh) BO.WorldMesher.disposeMesh(c.mesh);
    });
    this.chunks.clear();
    this.dirtySet.clear();
  };

  /* highest solid block in a column (for spawning) */
  World.prototype.groundY = function (x, z, from) {
    for (var y = Math.min(this.height - 1, from == null ? this.height - 1 : from); y >= 0; y--) {
      var b = this.getBlock(x, y, z);
      if (b && blocks.solid[b]) return y;
    }
    return -1;
  };

  BO.World = World;

  /* ================================================================ physics */

  var physics = {};
  var scratchBox = new Float64Array(6);

  function solidAt(world, x, y, z) {
    var id = world.getBlock(x, y, z);
    return id !== AIR && blocks.solid[id] === 1;
  }
  physics.solidAt = solidAt;

  /* Swept, axis-separated AABB resolve. pos = feet centre. */
  physics.move = function (world, pos, vel, dt, opts) {
    opts = opts || {};
    var w = (opts.width || 0.6) * 0.5;
    var h = opts.crouch ? 1.5 : (opts.height || 1.8);
    var step = opts.stepHeight || 0;
    var out = { onGround: false, hitX: false, hitZ: false, hitY: false, landedOn: null };

    var maxMove = Math.max(Math.abs(vel.x), Math.abs(vel.y), Math.abs(vel.z)) * dt;
    var substeps = Math.max(1, Math.ceil(maxMove / 0.35));
    var sdt = dt / substeps;

    for (var s = 0; s < substeps; s++) {
      /* ---- Y ---- */
      var dy = vel.y * sdt;
      if (dy !== 0) {
        pos.y += dy;
        if (collides(world, pos, w, h)) {
          if (dy < 0) {
            pos.y = Math.floor(pos.y + 0.000001) + 1 ;
            /* resolve precisely: push up to top of the block we entered */
            pos.y = Math.ceil(pos.y - 1) + 1;
            pos.y = snapUp(world, pos, w, h);
            out.onGround = true;
            out.hitY = true;
            out.landedOn = blockUnder(world, pos, w);
            vel.y = 0;
          } else {
            pos.y = snapDown(world, pos, w, h);
            out.hitY = true;
            vel.y = 0;
          }
        }
      }

      /* ---- X ---- */
      var dx = vel.x * sdt;
      if (dx !== 0) {
        pos.x += dx;
        if (collides(world, pos, w, h)) {
          if (step > 0 && out.onGround && tryStep(world, pos, w, h, step, 'x', dx)) {
            /* stepped up */
          } else {
            pos.x = dx > 0 ? Math.floor(pos.x + w) - w - 0.0001 : Math.floor(pos.x - w) + 1 + w + 0.0001;
            out.hitX = true;
            vel.x = 0;
          }
        }
      }

      /* ---- Z ---- */
      var dz = vel.z * sdt;
      if (dz !== 0) {
        pos.z += dz;
        if (collides(world, pos, w, h)) {
          if (step > 0 && out.onGround && tryStep(world, pos, w, h, step, 'z', dz)) {
            /* stepped up */
          } else {
            pos.z = dz > 0 ? Math.floor(pos.z + w) - w - 0.0001 : Math.floor(pos.z - w) + 1 + w + 0.0001;
            out.hitZ = true;
            vel.z = 0;
          }
        }
      }
    }

    /* ground check (even when not moving) */
    if (!out.onGround) {
      var probe = { x: pos.x, y: pos.y - 0.02, z: pos.z };
      if (collides(world, probe, w, h)) out.onGround = true;
    }
    return out;
  };

  function collides(world, pos, w, h) {
    var x0 = Math.floor(pos.x - w), x1 = Math.floor(pos.x + w);
    var y0 = Math.floor(pos.y), y1 = Math.floor(pos.y + h);
    var z0 = Math.floor(pos.z - w), z1 = Math.floor(pos.z + w);
    for (var y = y0; y <= y1; y++) {
      var by = world.getBlock(0, y, 0);
      for (var z = z0; z <= z1; z++)
        for (var x = x0; x <= x1; x++) {
          var id = world.getBlock(x, y, z);
          if (id !== AIR && blocks.solid[id]) return true;
        }
    }
    return false;
  }
  physics.collides = collides;

  function snapUp(world, pos, w, h) {
    for (var i = 0; i < 6; i++) {
      if (!collides(world, pos, w, h)) break;
      pos.y = Math.floor(pos.y) + 1 + 0.0001;
    }
    return pos.y;
  }

  function snapDown(world, pos, w, h) {
    for (var i = 0; i < 6; i++) {
      if (!collides(world, pos, w, h)) break;
      pos.y = Math.floor(pos.y + h) - h - 0.0001;
    }
    return pos.y;
  }

  function tryStep(world, pos, w, h, height, axis, delta) {
    var saved = pos[axis];
    for (var up = 0.5; up <= height + 0.001; up += 0.5) {
      pos.y += up;
      if (!collides(world, pos, w, h)) {
        /* settle back down onto the step */
        return true;
      }
      pos[axis] = saved;
    }
    return false;
  }

  function blockUnder(world, pos, w) {
    var x = Math.floor(pos.x), z = Math.floor(pos.z);
    var y = Math.floor(pos.y - 0.05);
    return { x: x, y: y, z: z, id: world.getBlock(x, y, z) };
  }

  physics.eyeHeight = function (crouch) { return crouch ? 1.35 : 1.62; };

  /* ---------------- DDA raycast ---------------- */
  physics.raycast = function (world, origin, dir, maxDist, opts) {
    var len = Math.hypot(dir.x, dir.y, dir.z) || 1;
    var dx = dir.x / len, dy = dir.y / len, dz = dir.z / len;
    var x = Math.floor(origin.x), y = Math.floor(origin.y), z = Math.floor(origin.z);
    var stepX = dx > 0 ? 1 : -1, stepY = dy > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
    var tDeltaX = Math.abs(1 / (dx || 1e-9)), tDeltaY = Math.abs(1 / (dy || 1e-9)), tDeltaZ = Math.abs(1 / (dz || 1e-9));
    var tMaxX = dx === 0 ? Infinity : ((dx > 0 ? x + 1 - origin.x : origin.x - x) / Math.abs(dx));
    var tMaxY = dy === 0 ? Infinity : ((dy > 0 ? y + 1 - origin.y : origin.y - y) / Math.abs(dy));
    var tMaxZ = dz === 0 ? Infinity : ((dz > 0 ? z + 1 - origin.z : origin.z - z) / Math.abs(dz));
    var px = x, py = y, pz = z;
    var nx = 0, ny = 0, nz = 0;
    var dist = 0;
    var guard = 0;
    while (dist <= maxDist && guard++ < 512) {
      var id = world.getBlock(x, y, z);
      if (id !== AIR && (opts && opts.ignoreLiquid ? true : true)) {
        return { x: x, y: y, z: z, nx: nx, ny: ny, nz: nz, block: id, dist: dist, px: px, py: py, pz: pz };
      }
      px = x; py = y; pz = z;
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX; dist = tMaxX; tMaxX += tDeltaX; nx = -stepX; ny = 0; nz = 0;
      } else if (tMaxY < tMaxZ) {
        y += stepY; dist = tMaxY; tMaxY += tDeltaY; nx = 0; ny = -stepY; nz = 0;
      } else {
        z += stepZ; dist = tMaxZ; tMaxZ += tDeltaZ; nx = 0; ny = 0; nz = -stepZ;
      }
    }
    return null;
  };

  BO.Physics = physics;

  /* ================================================================ mesher */

  var mesher = {};

  var VERT = [
    'attribute vec3 aColor;',
    'attribute vec2 aTile;',
    'uniform vec2 uTileSize;',
    'varying vec2 vTile;',
    'varying vec2 vLocal;',
    'varying vec3 vColor;',
    'varying float vFog;',
    'varying vec3 vNormal;',
    'void main() {',
    '  vTile = aTile;',
    '  vLocal = uv;',
    '  vNormal = normalize(normal);',
    '  vColor = aColor;',
    '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
    '  vFog = -mv.z;',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var FRAG = [
    'uniform sampler2D map;',
    'uniform vec2 uTileSize;',
    'uniform vec3 uFogColor;',
    'uniform vec2 uFog;',
    'uniform vec3 uSun;',
    'uniform float uAmbient;',
    'varying vec2 vTile;',
    'varying vec2 vLocal;',
    'varying vec3 vColor;',
    'varying float vFog;',
    'varying vec3 vNormal;',
    'void main() {',
    '  vec2 f = fract(vLocal) * 0.9375 + 0.03125;',
    '  vec4 tex = texture2D(map, vTile + f * uTileSize);',
    '  if (tex.a < 0.05) discard;',
    '  float ndl = max(dot(normalize(vNormal), uSun), 0.0);',
    '  vec3 light = vec3(uAmbient + ndl * 0.45);',
    '  vec3 col = tex.rgb * vColor * light;',
    '  float fogF = smoothstep(uFog.x, uFog.y, vFog);',
    '  col = mix(col, uFogColor, fogF);',
    '  gl_FragColor = vec4(col, tex.a);',
    '}'
  ].join('\n');

  function makeMaterial(transparent) {
    var tex = BO.textures.atlas;
    var mat = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: tex },
        uTileSize: { value: new THREE.Vector2(1 / BO.ATLAS_COLS, 1 / BO.textures.rows) },
        uFogColor: { value: new THREE.Color(0xa8d8ff) },
        uFog: { value: new THREE.Vector2(60, 140) },
        uSun: { value: new THREE.Vector3(0.42, 0.86, 0.28).normalize() },
        uAmbient: { value: 0.62 }
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: !!transparent,
      depthWrite: !transparent,
      side: THREE.FrontSide
    });
    return mat;
  }

  mesher.material = null;
  mesher.glassMaterial = null;
  mesher.init = function () {
    if (!BO.textures.ready) BO.textures.init();
    mesher.material = makeMaterial(false);
    mesher.glassMaterial = makeMaterial(true);
    return mesher;
  };

  mesher.setFog = function (color, near, far) {
    [mesher.material, mesher.glassMaterial].forEach(function (m) {
      if (!m) return;
      m.uniforms.uFogColor.value.set(color);
      m.uniforms.uFog.value.set(near, far);
    });
  };

  /* AO for one face corner, probe-only against the padded volume */
  function aoAt(px, py, pz, axis, sign, uOff, vOff) {
    var ua = (axis + 1) % 3, va = (axis + 2) % 3;
    var nx = 0, ny = 0, nz = 0;
    if (axis === 0) nx = sign; else if (axis === 1) ny = sign; else nz = sign;
    var s1x = 0, s1y = 0, s1z = 0, s2x = 0, s2y = 0, s2z = 0;
    if (ua === 0) s1x = uOff ? 1 : -1; else if (ua === 1) s1y = uOff ? 1 : -1; else s1z = uOff ? 1 : -1;
    if (va === 0) s2x = vOff ? 1 : -1; else if (va === 1) s2y = vOff ? 1 : -1; else s2z = vOff ? 1 : -1;
    var bx = px + nx, by = py + ny, bz = pz + nz;
    function occ(dx, dy, dz) {
      var y = by + dy;
      if (y < 0 || y >= PAD_MAX) return 0;
      var id = padBuf[(bx + dx + 1) + PS * ((bz + dz + 1) + PS * (y + 1))];
      return (id !== 0 && blocks.opaque[id]) ? 1 : 0;
    }
    var a = occ(s1x, s1y, s1z), b = occ(s2x, s2y, s2z);
    var c = occ(s1x + s2x, s1y + s2y, s1z + s2z);
    if (a && b) return AO[0];
    return AO[3 - (a + b + c)];
  }

  /* Padded neighbour volume: the 16^3 chunk interior plus a one-block apron so
     the mask pass never calls into the world map. Pad index for local (x,y,z)
     is (x+1) + PS*((z+1) + PS*(y+1)); y is the slowest axis. */
  var PAD = 16, PS = 18, PAD_MAX = 120;
  var padBuf = new Uint8Array(PS * PS * PAD_MAX);
  var STR = [1, PS * PS, PS];          /* pad strides for x, y, z */
  var AO = [0.56, 0.74, 0.88, 1.0];

  function padIdx(x, y, z) { return (x + 1) + PS * ((z + 1) + PS * (y + 1)); }

  /* Fill padBuf with chunk interior + apron. y is capped at 64 (world height). */
  function buildPad(world, chunk, ox, oz, H) {
    padBuf.fill(0, 0, PS * PS * (H + 2));
    for (var y = 0; y < H; y++) {
      for (var z = 0; z < PAD; z++) {
        var src = 16 * (z + 16 * y);
        var dst = padIdx(0, y, z);
        padBuf[dst] = chunk.data[src];
        padBuf[dst + 1] = chunk.data[src + 1];
        padBuf[dst + 2] = chunk.data[src + 2];
        padBuf[dst + 3] = chunk.data[src + 3];
        padBuf[dst + 4] = chunk.data[src + 4];
        padBuf[dst + 5] = chunk.data[src + 5];
        padBuf[dst + 6] = chunk.data[src + 6];
        padBuf[dst + 7] = chunk.data[src + 7];
        padBuf[dst + 8] = chunk.data[src + 8];
        padBuf[dst + 9] = chunk.data[src + 9];
        padBuf[dst + 10] = chunk.data[src + 10];
        padBuf[dst + 11] = chunk.data[src + 11];
        padBuf[dst + 12] = chunk.data[src + 12];
        padBuf[dst + 13] = chunk.data[src + 13];
        padBuf[dst + 14] = chunk.data[src + 14];
        padBuf[dst + 15] = chunk.data[src + 15];
      }
      for (var zz = 0; zz < PAD; zz++) {
        padBuf[padIdx(-1, y, zz)] = world.getBlock(ox - 1, y, oz + zz);
        padBuf[padIdx(PAD, y, zz)] = world.getBlock(ox + PAD, y, oz + zz);
      }
      for (var xx = 0; xx < PAD; xx++) {
        padBuf[padIdx(xx, y, -1)] = world.getBlock(ox + xx, y, oz - 1);
        padBuf[padIdx(xx, y, PAD)] = world.getBlock(ox + xx, y, oz + PAD);
      }
    }
  }

  /* AO from the four corner probes, using pad-space cell coordinates. */
  var s1v = [0, 0, 0], s2v = [0, 0, 0];
  function aoAt(cx, cy, cz, axis, sign, uOff, vOff) {
    var ua = (axis + 1) % 3, va = (axis + 2) % 3;
    var nx = 0, ny = 0, nz = 0;
    if (axis === 0) nx = sign; else if (axis === 1) ny = sign; else nz = sign;
    s1v[0] = s1v[1] = s1v[2] = 0;
    s2v[0] = s2v[1] = s2v[2] = 0;
    s1v[ua] = uOff ? 1 : -1;
    s2v[va] = vOff ? 1 : -1;
    var bx = cx + nx, by = cy + ny, bz = cz + nz;
    function occ(dx, dy, dz) {
      var y = by + dy;
      if (y < 0 || y >= PAD_MAX) return 0;
      var id = padBuf[padIdx(bx + dx, y, bz + dz)];
      return (id !== 0 && blocks.opaque[id]) ? 1 : 0;
    }
    var a = occ(s1v[0], s1v[1], s1v[2]);
    if (a) return AO[0];                      /* cheap early out for hidden corners */
    var b = occ(s2v[0], s2v[1], s2v[2]);
    if (b) return AO[0];
    var c = occ(s1v[0] + s2v[0], s1v[1] + s2v[1], s1v[2] + s2v[2]);
    return AO[3 - (a + b + c)];
  }

  /* Greedy face-culled meshing. For each of the three axes and both directions we
     sweep every slice, build an id mask, then merge coplanar runs into quads. */
  mesher.build = function (world, cx, cz) {
    if (!mesher.material) mesher.init();
    var chunk = world.chunks.get(cx + ',' + cz);
    if (!chunk) return null;

    var ox = cx * PAD, oz = cz * PAD;
    /* only sweep up to the tallest block in this chunk or its neighbours —
       parkour towers are tall but thin, and an empty sky must stay cheap */
    var top = chunk.topY;
    for (var dz = -1; dz <= 1; dz++) {
      for (var dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        var nb = world.chunks.get((cx + dx) + ',' + (cz + dz));
        if (nb && nb.topY > top) top = nb.topY;
      }
    }
    var H = Math.min(world.height, Math.min(PAD_MAX - 2, Math.max(2, top + 2)));
    buildPad(world, chunk, ox, oz, H);

    var P = [], N = [], U = [], C = [], TI = [], IX = [];
    var gP = [], gN = [], gU = [], gC = [], gTI = [], gIX = [];
    var vcount = 0, gvcount = 0;

    /* axis cfg: which world axis is u, which is v, sizes, and pad start offsets */
    var CFG = [
      /* x */ { sa: STR[0], su: STR[2], sv: STR[1], nA: PAD, nU: PAD, nV: H, ua: 2, va: 1 },
      /* y */ { sa: STR[1], su: STR[0], sv: STR[2], nA: H, nU: PAD, nV: PAD, ua: 0, va: 2 },
      /* z */ { sa: STR[2], su: STR[0], sv: STR[1], nA: PAD, nU: PAD, nV: H, ua: 0, va: 1 }
    ];

    var mask = new Int32Array(64 * 64);
    var maskFace = new Uint8Array(64 * 64);

    for (var axis = 0; axis < 3; axis++) {
      var cfg = CFG[axis];
      var du = cfg.nU, dv = cfg.nV;
      var oA = padIdx(0, 0, 0);   /* local origin in pad space */

      for (var sign = 1; sign >= -1; sign -= 2) {
        for (var w = 0; w < cfg.nA; w++) {
          var base = oA + w * cfg.sa;
          var any = false, n = 0;
          for (var vv = 0; vv < dv; vv++) {
            var row = base + vv * cfg.sv;
            for (var uu = 0; uu < du; uu++) {
              var id = padBuf[row + uu * cfg.su];
              var m = 0, mt = 0;
              if (id !== 0) {
                var nid = padBuf[row + uu * cfg.su + sign * cfg.sa];
                if (nid === 0 || (blocks.opaque[nid] === 0 && nid !== id)) {
                  m = id;
                  mt = axis === 1 ? (sign > 0 ? 0 : 2) : 1;
                  any = true;
                }
              }
              mask[n] = m; maskFace[n] = mt;
              n++;
            }
          }
          if (!any) continue;

          for (var v2 = 0; v2 < dv; v2++) {
            for (var u2 = 0; u2 < du;) {
              var mi = u2 + v2 * du;
              var c0 = mask[mi];
              if (!c0) { u2++; continue; }
              var f0 = maskFace[mi];
              var width = 1;
              while (u2 + width < du && mask[mi + width] === c0 && maskFace[mi + width] === f0) width++;
              var height = 1, grow = true;
              while (v2 + height < dv && grow) {
                var mb = mi + height * du;
                for (var k = 0; k < width; k++) {
                  if (mask[mb + k] !== c0) { grow = false; break; }
                }
                if (grow) height++;
              }
              emitQuad(cfg, axis, sign, w, u2, v2, width, height, c0, f0);
              for (var yy = 0; yy < height; yy++) {
                var mb2 = mi + yy * du;
                for (var xx = 0; xx < width; xx++) mask[mb2 + xx] = 0;
              }
              u2 += width;
            }
          }
        }
      }
    }

    function emitQuad(cfg, axis, sign, w, u0, v0, width, height, id, faceCode) {
      var isGlass = blocks.transparent[id] === 1;
      var Ps = isGlass ? gP : P, Ns = isGlass ? gN : N, Us = isGlass ? gU : U,
        Cs = isGlass ? gC : C, TIs = isGlass ? gTI : TI, IXs = isGlass ? gIX : IX;
      var vbase = isGlass ? gvcount : vcount;

      var ax = [0, 0, 0], ux = [0, 0, 0], vx = [0, 0, 0];
      ax[axis] = 1; ux[cfg.ua] = 1; vx[cfg.va] = 1;

      /* face plane in local block coordinates */
      var plane = sign > 0 ? w + 1 : w;
      var cu = [u0, u0 + width, u0 + width, u0];
      var cv = [v0, v0, v0 + height, v0 + height];
      var fuv = [[0, 0], [width, 0], [width, height], [0, height]];
      if (sign > 0) {
        cu = [cu[0], cu[3], cu[2], cu[1]];
        cv = [cv[0], cv[3], cv[2], cv[1]];
        fuv = [fuv[0], fuv[3], fuv[2], fuv[1]];
      }

      var faceName = faceCode === 0 ? 'top' : faceCode === 2 ? 'bottom' : 'side';
      var rect = BO.textures.uv(blocks.tex[id] || 'stone', faceName);
      var nx = ax[0] * sign, ny = ax[1] * sign, nz = ax[2] * sign;

      /* pad-space cell of the outward neighbour, used for AO probes */
      var cell = [0, 0, 0];
      cell[axis] = w + sign;

      for (var i = 0; i < 4; i++) {
        var px = plane * ax[0] + cu[i] * ux[0] + cv[i] * vx[0];
        var py = plane * ax[1] + cu[i] * ux[1] + cv[i] * vx[1];
        var pz = plane * ax[2] + cu[i] * ux[2] + cv[i] * vx[2];
        var ao = 1;
        if (!isGlass) {
          var uOff = (i === 0 || i === 3) ? 0 : 1;
          var vOff = (i < 2) ? 0 : 1;
          ao = aoAt(cell[0], cell[1], cell[2], axis, sign, uOff, vOff);
        }
        Ps.push(px, py, pz);
        Ns.push(nx, ny, nz);
        Us.push(fuv[i][0], fuv[i][1]);
        TIs.push(rect[0], rect[1]);
        Cs.push(ao, ao, ao);
      }
      IXs.push(vbase, vbase + 1, vbase + 2, vbase, vbase + 2, vbase + 3);
      if (isGlass) gvcount += 4; else vcount += 4;
    }

    function finish(Ps, Ns, Us, Cs, TIs, IXs, transparent, group) {
      if (!Ps.length) return null;
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(Ps, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(Ns, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(Us, 2));
      g.setAttribute('aColor', new THREE.Float32BufferAttribute(Cs, 3));
      g.setAttribute('aTile', new THREE.Float32BufferAttribute(TIs, 2));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(IXs), 1));
      g.computeBoundingSphere();
      var mesh = new THREE.Mesh(g, transparent ? mesher.glassMaterial : mesher.material);
      mesh.frustumCulled = true;
      mesh.matrixAutoUpdate = false;
      mesh.name = transparent ? 'glass' : 'solid';
      group.add(mesh);
      return mesh;
    }

    var group = new THREE.Group();
    group.position.set(ox, 0, oz);
    finish(P, N, U, C, TI, IX, false, group);
    finish(gP, gN, gU, gC, gTI, gIX, true, group);
    if (!group.children.length) return null;
    group.userData.faces = (vcount + gvcount) / 4;
    return group;
  };

  mesher.disposeMesh = function (group) {
    if (!group) return;
    if (group.traverse) {
      group.traverse(function (o) {
        if (o.geometry) o.geometry.dispose();
      });
    } else if (group.geometry) {
      group.geometry.dispose();
    }
  };

  BO.WorldMesher = mesher;

  /* ============================================================ participant */

  var SKINS = ['#e8b48c', '#d79a6c', '#b87850', '#8a5a3b', '#f0c8a0'];
  var TEAM_COLORS = {
    red: '#c8453f', blue: '#3d63c9', green: '#3f9c4f', yellow: '#d8b532',
    white: '#e2e2e2', gray: '#8b8b93', purple: '#8a4fc9'
  };

  BO.teamColor = function (team) { return TEAM_COLORS[team] || '#8b8b93'; };

  var boxGeoCache = {};
  function boxGeo(w, h, d) {
    var k = w + 'x' + h + 'x' + d;
    if (!boxGeoCache[k]) boxGeoCache[k] = new THREE.BoxGeometry(w, h, d);
    return boxGeoCache[k];
  }

  function matFor(color) {
    return new THREE.MeshLambertMaterial({ color: new THREE.Color(color) });
  }

  function tagTexture(name, hpText, color) {
    var pad = 8;
    var c = document.createElement('canvas');
    var g = c.getContext('2d');
    g.font = '600 28px system-ui, Segoe UI, sans-serif';
    var tw = Math.ceil(g.measureText(name).width);
    g.font = '600 22px system-ui, Segoe UI, sans-serif';
    var hw = Math.ceil(g.measureText(hpText).width);
    var W = Math.max(tw, hw) + pad * 2;
    var H = hpText ? 74 : 44;
    c.width = W; c.height = H;
    g = c.getContext('2d');
    g.clearRect(0, 0, W, H);
    /* name pill */
    g.fillStyle = 'rgba(12,16,24,0.62)';
    roundRect(g, 2, 2, W - 4, 38, 9);
    g.fill();
    g.font = '600 28px system-ui, Segoe UI, sans-serif';
    g.fillStyle = color || '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(name, W / 2, 22);
    if (hpText) {
      g.font = '600 22px system-ui, Segoe UI, sans-serif';
      g.fillStyle = '#ff8f8f';
      g.fillText(hpText, W / 2, 58);
    }
    var tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return { tex: tex, aspect: W / H };
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function Participant(opts) {
    opts = opts || {};
    this.id = opts.id || ('p' + Math.floor(Math.random() * 1e6));
    this.name = opts.name || 'Player';
    this.isBot = !!opts.isBot;
    this.team = opts.team || 'white';
    this.color = opts.color || BO.teamColor(this.team);
    this.pos = new THREE.Vector3(opts.x || 0, opts.y || 0, opts.z || 0);
    this.vel = new THREE.Vector3();
    this.yaw = opts.yaw || 0;
    this.pitch = 0;
    this.health = opts.health || 100;
    this.maxHealth = 100;
    this.armor = 0;
    this.alive = true;
    this.crouch = false;
    this.flying = false;
    this.sprint = false;
    this.onGround = false;
    this.inv = { wool: 64, blocks: {}, iron: 0, gold: 0, emerald: 0, diamond: 0, items: [] };
    this.kills = 0;
    this.deaths = 0;
    this.checkpoint = 0;
    this.bedAlive = true;
    this.swingT = 0;
    this.hurtT = 0;
    this._walkPhase = 0;
    this.mesh = null;
    this.nameTag = null;
    if (!opts.headless) this._buildMesh();
  }

  Participant.prototype._buildMesh = function () {
    var g = new THREE.Group();
    var skin = SKINS[Math.floor(Math.random() * SKINS.length)];
    this.skin = skin;
    var shirt = this.color;
    var pants = '#2f3b52';

    var head = new THREE.Mesh(boxGeo(0.5, 0.5, 0.5), matFor(skin));
    head.position.set(0, 1.62, 0);
    head.castShadow = false;
    this.head = head;
    g.add(head);

    /* face: eyes drawn as thin boxes so they read at distance */
    var eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a1a1f });
    var eyeL = new THREE.Mesh(boxGeo(0.1, 0.08, 0.02), eyeMat);
    eyeL.position.set(-0.11, 1.68, 0.255);
    var eyeR = eyeL.clone();
    eyeR.position.x = 0.11;
    g.add(eyeL); g.add(eyeR);
    this.eyes = [eyeL, eyeR];

    var torso = new THREE.Mesh(boxGeo(0.54, 0.72, 0.3), matFor(shirt));
    torso.position.set(0, 1.02, 0);
    this.torso = torso;
    g.add(torso);

    var armGeo = boxGeo(0.16, 0.66, 0.2);
    var armL = new THREE.Mesh(armGeo, matFor(skin));
    var armR = new THREE.Mesh(armGeo, matFor(skin));
    armL.position.set(-0.35, 1.2, 0);
    armR.position.set(0.35, 1.2, 0);
    armL.geometry.translate(0, -0.22, 0);
    g.add(armL); g.add(armR);
    this.armL = armL; this.armR = armR;

    var legGeo = boxGeo(0.2, 0.62, 0.22);
    legGeo.translate(0, -0.24, 0);
    var legL = new THREE.Mesh(legGeo, matFor(pants));
    var legR = new THREE.Mesh(legGeo, matFor(pants));
    legL.position.set(-0.13, 0.66, 0);
    legR.position.set(0.13, 0.66, 0);
    g.add(legL); g.add(legR);
    this.legL = legL; this.legR = legR;

    /* held item */
    var held = new THREE.Mesh(boxGeo(0.12, 0.5, 0.12), new THREE.MeshLambertMaterial({ color: 0x9aa0aa }));
    held.position.set(0, -0.5, 0.1);
    held.rotation.x = -0.35;
    held.visible = false;
    this.held = held;
    armR.add(held);
    this.heldMat = held.material;

    this.mesh = g;
    this.setTag('');
  };

  Participant.prototype.setTag = function (hp) {
    if (!this.mesh) return;
    var label = this.name.length > 16 ? this.name.slice(0, 15) + '…' : this.name;
    var t = tagTexture(label, hp || null, this.isBot ? '#bfe8ff' : '#ffffff');
    if (this.nameTag) {
      this.mesh.remove(this.nameTag);
      if (this.nameTag.material.map) this.nameTag.material.map.dispose();
      this.nameTag.material.dispose();
    }
    var spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: t.tex, transparent: true, depthTest: false, depthWrite: false }));
    var h = 0.34;
    spr.scale.set(h * t.aspect, h, 1);
    spr.position.set(0, 2.35, 0);
    spr.renderOrder = 999;
    this.nameTag = spr;
    this.mesh.add(spr);
    this._tagHp = hp;
  };

  Participant.prototype.setHeldItem = function (texName) {
    if (!this.held) return;
    if (!texName) { this.held.visible = false; return; }
    this.held.visible = true;
    this.heldMat.map = BO.textures.get(texName, 'top');
    this.heldMat.color.set(0xffffff);
    this.heldMat.needsUpdate = true;
  };

  Participant.prototype.setHealth = function (n) {
    this.health = Math.max(0, Math.min(this.maxHealth, n));
    if (this.mesh && Math.abs((this.health | 0) - (this._tagHpValue == null ? -1 : this._tagHpValue)) >= 25) {
      this._tagHpValue = this.health | 0;
      this.setTag(this.health < 100 ? (this.health | 0) + ' HP' : '');
    }
  };

  Participant.prototype.hurt = function (amount, opts) {
    if (!this.alive) return 0;
    opts = opts || {};
    var dmg = amount;
    if (!opts.ignoreArmor && this.armor > 0) {
      var absorbed = Math.min(this.armor, dmg * 0.5);
      this.armor -= absorbed;
      dmg -= absorbed;
    }
    this.health -= dmg;
    this.hurtT = 0.28;
    if (this.health <= 0) {
      this.health = 0;
      this.alive = false;
    }
    if (this.mesh) this.setTag(this.health < 100 ? (Math.ceil(this.health) | 0) + ' HP' : '');
    return dmg;
  };

  Participant.prototype.heal = function (n) {
    this.setHealth(Math.min(this.maxHealth, this.health + n));
  };

  Participant.prototype.animate = function (dt, state) {
    if (!this.mesh) return;
    state = state || {};
    this.mesh.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.mesh.rotation.y = this.yaw;

    var moving = state.moving;
    var speed = state.speed || 0;
    if (moving) this._walkPhase += dt * (state.sprinting ? 12.5 : 7.5) * Math.min(1.6, speed / 4.3 + 0.35);
    var sw = Math.sin(this._walkPhase) * (moving ? 0.85 : 0);
    var sw2 = Math.cos(this._walkPhase) * (moving ? 0.22 : 0);

    /* legs & arms */
    if (this.legL) {
      this.legL.rotation.x = sw;
      this.legR.rotation.x = -sw;
      this.legL.rotation.z = 0;
      this.legR.rotation.z = 0;
    }
    var swing = this.swingT > 0 ? Math.sin((1 - this.swingT / 0.28) * Math.PI) * 1.9 : 0;
    if (this.armL) this.armL.rotation.x = -sw * 0.8;
    if (this.armR) this.armR.rotation.x = -swing + sw * 0.8 * 0.4;
    if (this.armR) this.armR.rotation.z = -0.08;
    if (this.swingT > 0) this.swingT = Math.max(0, this.swingT - dt);

    /* crouch squash */
    var sq = state.crouching ? 0.82 : 1;
    if (this.torso) this.torso.scale.y = sq;
    if (this.head) this.head.position.y = 1.62 * (state.crouching ? 0.82 : 1);
    if (this.eyes) {
      this.eyes[0].position.y = 1.68 * (state.crouching ? 0.82 : 1);
      this.eyes[1].position.y = 1.68 * (state.crouching ? 0.82 : 1);
    }

    /* hurt flash */
    if (this.hurtT > 0) {
      this.hurtT -= dt;
      var f = Math.max(0, this.hurtT / 0.28);
      if (this.torso) this.torso.material.emissive = new THREE.Color(0.7 * f, 0, 0);
      if (this.hurtT <= 0 && this.torso) this.torso.material.emissive = new THREE.Color(0, 0, 0);
    }

    /* death fade / lie down */
    if (!this.alive) {
      this.mesh.rotation.z = Math.min(Math.PI / 2, this.mesh.rotation.z + dt * 6);
      this.mesh.position.y = this.pos.y + 0.1;
    } else {
      this.mesh.rotation.z = 0;
    }
  };

  Participant.prototype.dispose = function () {
    if (!this.mesh) return;
    var self = this;
    this.mesh.traverse(function (o) {
      if (o.geometry && !o.geometry.__shared) { /* geometries are shared via cache */ }
      if (o.material && o.material.map && o.material.map !== undefined && o !== self.held) {
        if (o.material.isSpriteMaterial) o.material.map.dispose();
      }
    });
    if (this.mesh.parent) this.mesh.parent.remove(this.mesh);
    if (this.nameTag && this.nameTag.material.map) this.nameTag.material.map.dispose();
  };

  BO.Participant = Participant;

  /* shared geometry helper used by modes.js for markers */
  BO.boxGeo = boxGeo;
  BO.matFor = matFor;
})(window.BloxdOffline = window.BloxdOffline || {});
