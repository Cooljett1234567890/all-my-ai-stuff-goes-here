/* js/main.js — integration layer: renderer, input, HUD, game loop, modes,
   bots, shop, pause/settings, boss key, and P2P room wiring.
   Classic script, no modules, no network fetches. */
(function (BO) {
  'use strict';

  /* ------------------------------------------------------------- constants */

  var FIXED = 1 / 60;
  var GRAVITY = 30;
  var JUMP_V = 8.4;
  var WALK = 4.3;
  var SPRINT = 5.6;
  var CROUCH_SPEED = 1.6;
  var FLY_SPEED = 8.0;
  var EYE = 1.62;
  var EYE_CROUCH = 1.35;
  var SKY = 0xa8d8ff;
  var RENDER_PRESETS = [
    { label: 'Low', chunks: 3, near: 36, far: 72 },
    { label: 'Medium', chunks: 5, near: 56, far: 112 },
    { label: 'High', chunks: 8, near: 80, far: 160 }
  ];
  var TEAM_LIST = ['red', 'blue', 'green', 'yellow'];
  var BOT_NAMES = ['Alex', 'Zuri', 'Rook', 'Pip', 'Vex', 'Nova', 'Bo'];
  var BOT_COLORS = ['#c8453f', '#3d63c9', '#3f9c4f', '#d8b532', '#8a4fc9', '#e07a3f', '#3fa9a0'];
  var DIFFS = ['easy', 'medium', 'hard', 'insane'];
  var SANDBOX_BLOCKS = ['grass', 'dirt', 'stone', 'planks', 'wool_red', 'wool_blue', 'wool_green', 'wool_yellow', 'glass'];
  var KEYBINDS = [
    ['W A S D', 'Move'],
    ['Space', 'Jump / Climb ladder'],
    ['Shift', 'Sprint (fly down)'],
    ['C / Ctrl', 'Crouch (edge guard)'],
    ['Left click', 'Break / Attack'],
    ['Right click', 'Place / Use / Shop pad'],
    ['1 – 9 / Wheel', 'Select hotbar slot'],
    ['B / E', 'Open shop (Bedwars)'],
    ['Arrows', 'Look around'],
    ['F', 'Toggle fly (Sandbox)'],
    ['F3', 'Debug stats'],
    ['~ / `', 'Boss key'],
    ['ESC', 'Pause / release mouse']
  ];
  var OVERLAYS = ['boot', 'offline-setup', 'online-browser', 'room-lobby', 'round-end', 'pause', 'shop'];

  /* --------------------------------------------------------------- helpers */

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#39;';
    });
  }
  function prettyName(n) {
    return String(n).replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }
  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var v = JSON.parse(raw);
      return v && typeof v === 'object' ? v : fallback;
    } catch (e) { return fallback; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { }
  }

  /* -------------------------------------------------------------- settings */

  function loadSettings() {
    var d = { fov: 80, sens: 100, render: 1, volume: 70, name: 'Player', mode: 'bedwars', difficulty: 'medium', bots: 3, team: 'red' };
    var s = readJSON('bloxd-offline:settings', {});
    for (var k in d) if (s[k] !== undefined && s[k] !== null) d[k] = s[k];
    d.fov = clamp(+d.fov || 80, 70, 110);
    d.sens = clamp(+d.sens || 100, 20, 300);
    d.render = clamp(Math.round(+d.render || 0), 0, RENDER_PRESETS.length - 1);
    d.volume = clamp(+d.volume, 0, 100);
    if (typeof d.name !== 'string' || !d.name.trim()) d.name = 'Player';
    d.name = d.name.trim().slice(0, 16);
    if (['bedwars', 'bloxdhop', 'sandbox'].indexOf(d.mode) < 0) d.mode = 'bedwars';
    if (DIFFS.indexOf(d.difficulty) < 0) d.difficulty = 'medium';
    if (TEAM_LIST.indexOf(d.team) < 0) d.team = 'red';
    d.bots = clamp(Math.round(+d.bots), 0, 7);
    if (!isFinite(d.bots)) d.bots = 3;
    return d;
  }
  function saveSettings() { writeJSON('bloxd-offline:settings', settings); }

  function loadStats() {
    var d = { wins: 0, kills: 0, beds: 0, matches: 0 };
    var s = readJSON('bloxd-offline:stats', {});
    for (var k in d) if (typeof s[k] === 'number' && isFinite(s[k])) d[k] = s[k];
    return d;
  }
  function saveStats() { writeJSON('bloxd-offline:stats', stats); updateStatsLine(); }
  function updateStatsLine() {
    if (el.statsLine) el.statsLine.textContent = 'Wins ' + stats.wins + ' · Kills ' + stats.kills + ' · Beds ' + stats.beds;
  }

  /* ---------------------------------------------------------------- state */

  var settings = loadSettings();
  var stats = loadStats();
  var el = {};

  var renderer = null, scene = null, camera = null, canvas = null;
  var highlight = null, heldMesh = null, shopLabel = null;
  var lockHintEl = null, lastLockHint = '', lockError = false;
  var particlePool = [];
  var world = null, level = null, player = null;
  var participants = [], bots = [], brains = [];
  var worldGroup = null;
  var chunkMeshes = new Map();
  var api = null, ctx = null;
  var state = 'boot';
  var prevStateBeforeBoss = null;
  var shopOpen = false;
  var pauseSettingsOnly = false;
  var room = null, boundRoom = null, pendingGuestRoom = null;
  var online = false, isHost = false;
  var matchCfg = null;
  var syncingBots = false;

  var keys = {};
  var mouse = { left: false };
  var pointerLocked = false, intentionalUnlock = false;
  var yaw = 0, pitch = 0;
  var selectedSlot = 0;
  var hotbarSlots = [], hotbarEls = [];
  var hotbarSig = '';
  var target = null;
  var mine = { active: false, x: 0, y: 0, z: 0, progress: 0, warned: false };
  var attackCd = 0, placeCd = 0, mateToastT = 0, elimTimer = 0;
  var respawns = [], guestRespawns = [];
  var acc = 0, lastFrame = 0;
  var fps = 60, fpsFrames = 0, fpsAcc = 0;
  var winCheckT = 0, netT = 0, sbT = 0, mapT = 0, debugT = 0, stepDist = 0;
  var announceTimer = 0, hitmarkerTimer = 0;
  var roundElapsed = 0;
  var lastChunkKey = '';
  var lastHeartsSig = '', lastArmorSig = '', lastTimerStr = '', lastBedSig = '', lastSbSig = '', lastObjSig = '', lastDebugStr = '', lastHurtFlash = -1;
  var hostStateT = 0, guestStateT = 0, respawnGraceT = 0;

  /* ------------------------------------------------------------- overlays */

  function showOverlay(id) {
    for (var i = 0; i < OVERLAYS.length; i++) {
      var node = $(OVERLAYS[i]);
      if (node) node.classList.toggle('hidden', OVERLAYS[i] !== id);
    }
  }
  function hideOverlays() { showOverlay(null); }
  function setRole(host, guest) {
    document.body.classList.toggle('is-host', !!host);
    document.body.classList.toggle('is-guest', !!guest);
  }

  /* -------------------------------------------------------------- renderer */

  function initRenderer() {
    canvas = $('game');
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.setClearColor(SKY, 1);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(SKY);
    scene.fog = new THREE.Fog(SKY, 56, 112);

    camera = new THREE.PerspectiveCamera(settings.fov, window.innerWidth / window.innerHeight, 0.1, 400);
    camera.rotation.order = 'YXZ';
    scene.add(camera);

    scene.add(new THREE.HemisphereLight(0xdff0ff, 0x40505f, 0.95));
    var sun = new THREE.DirectionalLight(0xffffff, 0.65);
    sun.position.set(0.42, 0.86, 0.28);
    scene.add(sun);

    var box = new THREE.BoxGeometry(1.004, 1.004, 1.004);
    highlight = new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
    highlight.visible = false;
    scene.add(highlight);

    heldMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshLambertMaterial({ color: 0xffffff }));
    heldMesh.position.set(0.44, -0.4, -0.7);
    heldMesh.rotation.set(0.18, -0.55, 0.08);
    heldMesh.visible = false;
    camera.add(heldMesh);

    initParticles();
    window.addEventListener('resize', onResize);
    applyRenderDistance();
  }

  function onResize() {
    if (!renderer || !camera) return;
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }

  function applyRenderDistance() {
    var p = RENDER_PRESETS[settings.render] || RENDER_PRESETS[1];
    if (scene && scene.fog) { scene.fog.near = p.near; scene.fog.far = p.far; }
    if (BO.WorldMesher && BO.WorldMesher.setFog) BO.WorldMesher.setFog(SKY, p.near, p.far);
    if (camera) { camera.far = Math.max(260, p.far + 120); camera.updateProjectionMatrix(); }
    updateChunkVisibility();
  }

  function updateChunkVisibility() {
    if (!world || !player) return;
    var p = RENDER_PRESETS[settings.render] || RENDER_PRESETS[1];
    var pcx = Math.floor(player.pos.x / 16), pcz = Math.floor(player.pos.z / 16);
    chunkMeshes.forEach(function (mesh, key) {
      var parts = key.split(',');
      var d = Math.max(Math.abs(parseInt(parts[0], 10) - pcx), Math.abs(parseInt(parts[1], 10) - pcz));
      mesh.visible = d <= p.chunks;
    });
  }

  /* ------------------------------------------------------------- particles */

  function initParticles() {
    var geo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
    for (var i = 0; i < 48; i++) {
      var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      m.visible = false;
      scene.add(m);
      particlePool.push({ mesh: m, vel: new THREE.Vector3(), life: 0, max: 1 });
    }
  }
  function spawnParticles(x, y, z, color, count, spread) {
    var c = new THREE.Color(color);
    for (var i = 0; i < particlePool.length && count > 0; i++) {
      var p = particlePool[i];
      if (p.life > 0) continue;
      p.mesh.position.set(x + (Math.random() - 0.5) * 0.5, y + (Math.random() - 0.5) * 0.5, z + (Math.random() - 0.5) * 0.5);
      p.mesh.material.color.copy(c);
      p.mesh.visible = true;
      p.mesh.scale.setScalar(0.7 + Math.random() * 0.6);
      p.vel.set((Math.random() - 0.5) * spread, Math.random() * spread * 0.8 + 1.2, (Math.random() - 0.5) * spread);
      p.life = 0.45 + Math.random() * 0.25;
      p.max = p.life;
      count--;
    }
  }
  function updateParticles(dt) {
    if (dt <= 0) return;
    for (var i = 0; i < particlePool.length; i++) {
      var p = particlePool[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.mesh.visible = false; continue; }
      p.vel.y -= 22 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 6;
      p.mesh.rotation.y += dt * 5;
      p.mesh.scale.setScalar(Math.max(0.05, p.life / p.max));
    }
  }

  /* ---------------------------------------------------------- chunk meshes */

  function clearWorldMeshes() {
    chunkMeshes.forEach(function (m) {
      if (m.parent) m.parent.remove(m);
      BO.WorldMesher.disposeMesh(m);
    });
    chunkMeshes.clear();
    if (world) {
      world.chunks.forEach(function (c) { c.mesh = null; });
    }
    if (worldGroup) { scene.remove(worldGroup); worldGroup = null; }
  }

  function rebuildChunk(cx, cz) {
    if (!world || !worldGroup) return;
    var key = cx + ',' + cz;
    var old = chunkMeshes.get(key);
    if (old) {
      if (old.parent) old.parent.remove(old);
      BO.WorldMesher.disposeMesh(old);
      chunkMeshes.delete(key);
    }
    var chunk = world.chunks.get(key);
    if (!chunk) return;
    var mesh = BO.WorldMesher.build(world, cx, cz);
    chunk.mesh = mesh;
    if (mesh) {
      worldGroup.add(mesh);
      chunkMeshes.set(key, mesh);
      if (player) {
        var p = RENDER_PRESETS[settings.render] || RENDER_PRESETS[1];
        var pcx = Math.floor(player.pos.x / 16), pcz = Math.floor(player.pos.z / 16);
        mesh.visible = Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) <= p.chunks;
      }
    }
  }

  function processDirty(budget) {
    if (!world) return;
    var keys = world.consumeDirty(budget);
    for (var i = 0; i < keys.length; i++) {
      var parts = keys[i].split(',');
      rebuildChunk(parseInt(parts[0], 10), parseInt(parts[1], 10));
    }
  }

  function buildAllChunks() {
    if (!world) return;
    world.consumeDirty(99999);
    world.chunks.forEach(function (c) { rebuildChunk(c.cx, c.cz); });
  }

  /* ------------------------------------------------------------ inventory */

  function resetInventory(p, mode) {
    p.inv = { wool: 0, blocks: {}, iron: 0, gold: 0, emerald: 0, diamond: 0, items: {}, tool: null, pickaxe: false, shears: false };
    if (mode === 'bedwars') p.inv.wool = 64;
  }

  function findParticipant(id) {
    for (var i = 0; i < participants.length; i++) if (participants[i].id === id) return participants[i];
    return null;
  }
  function brainFor(bot) {
    for (var i = 0; i < brains.length; i++) if (brains[i].bot === bot) return brains[i];
    return null;
  }

  /* ------------------------------------------------------------- match life */

  function cleanupMatch() {
    if (level && level.cleanup) { try { level.cleanup(); } catch (e) { } }
    for (var i = 0; i < brains.length; i++) { try { brains[i].dispose(); } catch (e) { } }
    brains = [];
    for (var j = 0; j < participants.length; j++) {
      var p = participants[j];
      if (p.mesh && p.mesh.parent) p.mesh.parent.remove(p.mesh);
      try { p.dispose(); } catch (e) { }
    }
    participants = [];
    bots = [];
    clearWorldMeshes();
    if (world) { try { world.dispose(); } catch (e) { } }
    world = null;
    level = null;
    player = null;
    respawns = [];
    guestRespawns = [];
    target = null;
    mine.active = false;
    mouse.left = false;
    if (highlight) highlight.visible = false;
    if (heldMesh) heldMesh.visible = false;
    if (shopLabel) {
      if (shopLabel.parent) shopLabel.parent.remove(shopLabel);
      if (shopLabel.material.map) shopLabel.material.map.dispose();
      shopLabel.material.dispose();
      shopLabel = null;
    }
    elimTimer = 0;
    mateToastT = 0;
    for (var k = 0; k < particlePool.length; k++) { particlePool[k].life = 0; particlePool[k].mesh.visible = false; }
    online = false;
    isHost = false;
    hostStateT = 0;
    guestStateT = 0;
    BO.game.world = null;
    BO.game.level = null;
    BO.game.player = null;
    BO.game.bots = [];
  }

  function startMatch(cfg) {
    cfg = cfg || {};
    cleanupMatch();
    matchCfg = {
      mode: cfg.mode || settings.mode || 'bedwars',
      difficulty: cfg.difficulty || settings.difficulty || 'medium',
      bots: cfg.bots != null ? cfg.bots : (settings.bots != null ? settings.bots : 3),
      team: cfg.team || settings.team || 'red',
      seed: cfg.seed != null ? cfg.seed : ((Math.random() * 1e9) | 0),
      online: !!cfg.online,
      isHost: !!cfg.isHost,
      players: cfg.players || null,
      room: cfg.room || null
    };
    var mode = matchCfg.mode;
    var modeInfo = BO.modes.get(mode);
    var height = BO.modes.requiredHeight(mode);

    world = new BO.World({ seed: matchCfg.seed, height: height });
    level = BO.modes.build(mode, world, {
      seed: matchCfg.seed, difficulty: matchCfg.difficulty,
      botCount: matchCfg.bots, playerTeam: matchCfg.team
    });
    worldGroup = new THREE.Group();
    scene.add(worldGroup);
    chunkMeshes = new Map();

    online = matchCfg.online;
    isHost = online ? !!matchCfg.isHost : true;
    room = matchCfg.room || null;

    participants = [];
    bots = [];
    brains = [];
    var localId = room ? room.localId : 'me';
    var localName = settings.name || 'Player';
    var localTeam = matchCfg.team;
    var entries = [];
    var playerEntry = null;
    if (online && matchCfg.players && matchCfg.players.length) {
      entries = matchCfg.players.slice();
      for (var i = 0; i < entries.length; i++) if (entries[i].id === localId) playerEntry = entries[i];
      if (playerEntry) {
        localTeam = playerEntry.team || localTeam;
        if (playerEntry.name) localName = playerEntry.name;
      }
    }

    player = new BO.Participant({ id: localId, name: localName, team: localTeam, isBot: false });
    player.isLocal = true;
    if (player.mesh) player.mesh.visible = false;
    participants.push(player);

    function addBot(id, name, team, color) {
      var b = new BO.Participant({ id: id, name: name, team: team, isBot: true, color: color });
      participants.push(b);
      bots.push(b);
      return b;
    }
    function addRemote(entry) {
      var p = new BO.Participant({ id: entry.id, name: entry.name || 'Player', team: entry.team || 'white', isBot: !!entry.bot });
      p.isRemote = true;
      participants.push(p);
      return p;
    }

    if (online) {
      for (var e = 0; e < entries.length; e++) {
        var en = entries[e];
        if (en.id === localId) continue;
        if (en.bot) {
          if (isHost) addBot(en.id, en.name || 'Bot', en.team || 'white');
          else addRemote(en);
        } else {
          addRemote(en);
        }
      }
    } else {
      var count = clamp(Math.round(matchCfg.bots) || 0, 0, 7);
      if (mode === 'sandbox') count = 0;
      var teamOrder = TEAM_LIST.filter(function (t) { return t !== localTeam; }).concat([localTeam]);
      for (var bi = 0; bi < count; bi++) {
        var bteam = mode === 'bedwars' ? teamOrder[bi % teamOrder.length] : 'white';
        var bcolor = mode === 'bedwars' ? undefined : BOT_COLORS[bi % BOT_COLORS.length];
        addBot('bot-' + bi, BOT_NAMES[bi % BOT_NAMES.length], bteam, bcolor);
      }
    }

    for (var pi = 0; pi < participants.length; pi++) {
      var p = participants[pi];
      var sp = level.spawn(p);
      var ox = 0, oz = 0;
      if (p !== player) {
        var idx = pi - 1;
        ox = ((idx % 3) - 1) * 0.55;
        oz = (Math.floor(idx / 3) % 2) * 0.55 - 0.2;
      }
      p.pos.set(sp.x + ox, sp.y, sp.z + oz);
      p.vel.set(0, 0, 0);
      p.yaw = sp.yaw || 0;
      p.pitch = 0;
      p.health = p.maxHealth;
      p.alive = true;
      p.checkpoint = 0;
      p.kills = 0;
      p.deaths = 0;
      p._deadHandled = false;
      p.netTarget = null;
      resetInventory(p, mode);
      if (p.isBot && p.setHeldItem) {
        p.setHeldItem(mode === 'bedwars' ? ('wool_' + p.team) : 'planks');
      }
      if (p.mesh) {
        p.mesh.position.copy(p.pos);
        p.mesh.rotation.y = p.yaw;
        p.mesh.visible = p !== player;
        scene.add(p.mesh);
      }
    }

    if (!online || isHost) {
      for (var bj = 0; bj < bots.length; bj++) {
        var bot = bots[bj];
        var brain = new BO.BotBrain({ world: world, bot: bot, difficulty: matchCfg.difficulty, level: level });
        brains.push(brain);
      }
    }

    yaw = player.yaw;
    pitch = 0;
    selectedSlot = 0;
    hotbarSig = '';
    lastHeartsSig = ''; lastArmorSig = ''; lastTimerStr = ''; lastBedSig = ''; lastSbSig = ''; lastObjSig = ''; lastDebugStr = ''; lastHurtFlash = -1;
    roundElapsed = 0;
    acc = 0; winCheckT = 0; netT = 0; sbT = 0; mapT = 0; debugT = 0; stepDist = 0;
    hostStateT = 0; guestStateT = 0; respawnGraceT = 0;
    lastChunkKey = '';
    attackCd = 0; placeCd = 0; mateToastT = 0; elimTimer = 0;

    buildHotbarModel();
    buildHotbarDom();
    buildApiAndCtx();
    buildAllChunks();
    buildShopLabel();
    applyRenderDistance();
    updateCamera(0);

    hideOverlays();
    el.hud.classList.remove('hidden');
    el.minimap.classList.remove('hidden');
    el.modeName.textContent = modeInfo.name;
    el.shopHint.classList.toggle('hidden', mode !== 'bedwars');
    el.bedStatus.style.display = mode === 'bedwars' ? '' : 'none';
    el.objective.innerHTML = objectiveHtml();
    lastObjSig = el.objective.innerHTML;
    setRole(isHost, online && !isHost);

    state = 'playing';
    BO.game.world = world;
    BO.game.level = level;
    BO.game.player = player;
    BO.game.bots = bots;
    BO.game.state = state;

    BO.Sfx.init();
    requestLock();
    toast(mode === 'bedwars' ? 'WASD move · Mouse look · Left click attack · B shop'
      : mode === 'bloxdhop' ? 'WASD move · Mouse look · Space jump · Shift sprint'
      : 'WASD move · Mouse look · Left click mine · F fly', 'good');
    showAnnounce(modeInfo.name, mode === 'bedwars' ? 'BREAK THEIR BEDS · B = SHOP' : mode === 'bloxdhop' ? 'RACE TO STAGE 50' : 'PEACEFUL MODE');
  }

  function buildShopLabel() {
    if (shopLabel) {
      if (shopLabel.parent) shopLabel.parent.remove(shopLabel);
      if (shopLabel.material.map) shopLabel.material.map.dispose();
      shopLabel.material.dispose();
      shopLabel = null;
    }
    if (!level || level.id !== 'bedwars' || !player) return;
    var pads = (level.metadata && level.metadata.shopPads) || [];
    var pad = null;
    for (var i = 0; i < pads.length; i++) if (pads[i].team === player.team) pad = pads[i];
    if (!pad) return;
    var c = document.createElement('canvas');
    c.width = 256; c.height = 96;
    var g = c.getContext('2d');
    g.fillStyle = 'rgba(10,16,24,0.78)';
    if (g.roundRect) { g.beginPath(); g.roundRect(6, 12, 244, 72, 16); g.fill(); }
    else g.fillRect(6, 12, 244, 72);
    g.strokeStyle = '#ffd24a'; g.lineWidth = 5;
    if (g.roundRect) g.stroke(); else g.strokeRect(6, 12, 244, 72);
    g.fillStyle = '#ffd24a';
    g.font = '900 46px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('SHOP', 128, 50);
    var tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    var mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
    shopLabel = new THREE.Sprite(mat);
    shopLabel.scale.set(1.05, 0.394, 1);
    shopLabel.position.set(pad.x, pad.y + 2.6, pad.z);
    shopLabel.renderOrder = 998;
    scene.add(shopLabel);
  }

  /* ---------------------------------------------------------- api and ctx */

  function buildApiAndCtx() {
    api = {
      world: world, participants: participants, bots: bots, now: 0, dt: FIXED,
      rng: Math.random, events: [],
      send: function (ev) { handleLevelEvent(ev); },
      notify: function (text, kind) { if (state === 'playing' && player && player.alive) toast(text, kind); },
      onVoid: function () { },
      onCheckpoint: function (p, stage) {
        if (p === player) {
          BO.Sfx.play('ding', { volume: 0.8 });
          toast('Checkpoint ' + stage + ' / ' + level.metadata.stageCount, 'good');
          showAnnounce('CHECKPOINT ' + stage, 'STAGE ' + stage + ' OF ' + level.metadata.stageCount);
          lastObjSig = '';
        }
      }
    };
    ctx = {
      world: world, participants: participants, bots: bots, mode: level.id, level: level,
      now: 0, dt: FIXED, self: null,
      shop: {
        buy: function (name, who) { return buyById(who, name); },
        canAfford: function (name, who) { return canAffordById(who, name); }
      },
      onPlace: function (x, y, z, id, who) { return botPlace(x, y, z, id, who); },
      onBreak: function (x, y, z, who) { return botBreak(x, y, z, who); },
      onAttack: function (targetId, who) { return botAttack(targetId, who); },
      onBreakBed: function (team, who) { return breakBed(team, who); },
      onBuy: function (itemId, who) { return buyById(who, itemId); },
      onSound: function (name, pos) { playAt(name, pos); }
    };
  }

  function handleLevelEvent(ev) {
    if (!ev) return;
    if (api.events.length > 60) api.events.shift();
    api.events.push(ev);
  }

  function playAt(name, pos) {
    if (!player || !pos) { BO.Sfx.play(name, { volume: 0.4 }); return; }
    var dx = pos.x - player.pos.x, dy = pos.y - player.pos.y, dz = pos.z - player.pos.z;
    var dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist > 30) return;
    var vol = clamp(1 - dist / 30, 0.05, 1) * 0.7;
    var rx = -Math.cos(yaw), rz = Math.sin(yaw);
    var pan = dist > 0.5 ? clamp((dx * rx + dz * rz) / dist, -0.8, 0.8) : 0;
    BO.Sfx.play(name, { volume: vol, pan: pan });
  }

  /* ----------------------------------------------------------- bot bridges */

  function botPlace(x, y, z, id, who) {
    if (!world || world.getBlock(x, y, z) !== 0) return false;
    if (world.setBlock(x, y, z, id, { record: true })) {
      playAt('place', { x: x + 0.5, y: y + 0.5, z: z + 0.5 });
      if (online && isHost) broadcastNet({ t: 'BLOCK_SET', x: x, y: y, z: z, id: id, from: who.id });
      return true;
    }
    return false;
  }
  function botBreak(x, y, z, who) {
    if (!world) return false;
    var id = world.getBlock(x, y, z);
    if (!id) return false;
    if (world.setBlock(x, y, z, 0, { record: true })) {
      if (online && isHost) broadcastNet({ t: 'BLOCK_SET', x: x, y: y, z: z, id: 0, from: who.id });
      return true;
    }
    return false;
  }
  function botAttack(targetId, who) {
    var t = findParticipant(targetId);
    if (!t || !t.alive || t === who) return false;
    if (level.rules && level.rules.friendlyFire === false && t.team === who.team) return false;
    var dmg = botDamage(who);
    applyDamage(t, dmg, who, 'combat');
    return true;
  }
  function botDamage(who) {
    var tool = who && who.inv ? who.inv.tool : null;
    if (tool === 'diamond_sword') return 16;
    if (tool === 'iron_sword') return 13;
    if (tool === 'stone_sword') return 10;
    return 6;
  }
  function playerDamage() {
    var tool = player && player.inv ? player.inv.tool : null;
    if (tool === 'diamond_sword') return 40;
    if (tool === 'iron_sword') return 32;
    if (tool === 'stone_sword') return 25;
    return 12;
  }

  /* ------------------------------------------------------- damage and death */

  function applyDamage(targetP, amount, attacker, cause) {
    if (!targetP || !targetP.alive) return;
    if (online && !isHost) return;
    targetP.hurt(amount, { sourceId: attacker ? attacker.id : null });
    targetP.hurtT = 0.28;
    if (attacker && targetP.vel) {
      var kx = targetP.pos.x - attacker.pos.x, kz = targetP.pos.z - attacker.pos.z;
      var kl = Math.hypot(kx, kz) || 1;
      targetP.vel.x += (kx / kl) * 4.2;
      targetP.vel.z += (kz / kl) * 4.2;
      if (targetP.onGround) targetP.vel.y = Math.max(targetP.vel.y, 3.2);
    }
    if (targetP === player) {
      player.hurtT = 0.28;
      BO.Sfx.play('hurt', { volume: 0.8 });
    } else if (attacker === player) {
      flashHitmarker();
      BO.Sfx.play('hit', { volume: 0.7 });
    }
    if (online && isHost) {
      broadcastNet({ t: 'DAMAGE', targetId: targetP.id, amount: amount, from: attacker ? attacker.id : null, health: targetP.health, alive: targetP.alive });
    }
    if (targetP.health <= 0) handleDeath(targetP, attacker, cause);
  }

  function handleDeath(victim, killer, cause) {
    if (!victim || victim._deadHandled) return;
    victim._deadHandled = true;
    victim.alive = false;
    victim.health = 0;
    victim.deaths = (victim.deaths || 0) + 1;
    if (killer && killer !== victim) killer.kills = (killer.kills || 0) + 1;

    if (killer === player && victim !== player) {
      stats.kills++;
      saveStats();
      toast('Killed ' + victim.name, 'good');
    }
    if (victim === player) {
      player.hurtT = 0.28;
      BO.Sfx.play('hurt', { volume: 0.9 });
      var canRe = level.canRespawn && level.canRespawn(player);
      var deathSub = cause === 'void' ? 'FELL INTO THE VOID' : 'KILLED BY ' + String(killer ? killer.name : 'THE VOID').toUpperCase();
      toast((cause === 'void' ? 'You fell into the void!' : 'You were killed by ' + (killer ? killer.name : 'the void')) + (canRe ? ' Respawning…' : ''), 'bad');
      mine.active = false;
      mouse.left = false;
      if (canRe) {
        showAnnounce('YOU DIED', deathSub + ' · RESPAWNING');
      } else {
        showAnnounce('ELIMINATED', 'YOUR BED IS GONE');
        yaw = 0; pitch = -0.55;
        if (!online) elimTimer = 1.2;
      }
    }
    if (online && isHost) {
      broadcastNet({ t: 'KILL', victimId: victim.id, killerId: killer ? killer.id : null, cause: cause || 'combat' });
    }

    var localSim = (victim === player) || !online || (isHost && victim.isBot);
    if (localSim) {
      if (level.canRespawn && level.canRespawn(victim)) {
        respawns.push({ p: victim, t: 2.0 });
      } else if (victim === player) {
        toast('Eliminated — your bed is gone!', 'bad');
      }
    } else if (online && isHost && victim.isRemote) {
      if (level.canRespawn && level.canRespawn(victim)) guestRespawns.push({ p: victim, t: 2.2 });
    }
    lastSbSig = '';
    lastObjSig = '';
  }

  function breakBed(team, by) {
    if (!world || !world.beds[team] || !world.beds[team].alive) return false;
    if (!world.breakBed(team)) return false;
    BO.Sfx.play('bedbreak', { volume: 1.0 });
    var bed = world.beds[team];
    if (bed && bed.center) spawnParticles(bed.center.x + 0.5, bed.center.y + 0.5, bed.center.z + 0.5, '#ff6b6b', 14, 5);
    showAnnounce(team.toUpperCase() + ' BED DESTROYED', by ? 'BY ' + String(by.name).toUpperCase() : '');
    toast(team.toUpperCase() + ' bed destroyed' + (by ? ' by ' + by.name : ''), 'gold');
    if (by === player) { stats.beds++; saveStats(); }
    if (team === player.team) toast('Your bed is gone — no more respawns!', 'bad');
    for (var i = respawns.length - 1; i >= 0; i--) {
      if (respawns[i].p.team === team) {
        var p = respawns[i].p;
        respawns.splice(i, 1);
        if (p === player) toast('Eliminated — your bed is gone!', 'bad');
      }
    }
    for (var j = guestRespawns.length - 1; j >= 0; j--) {
      if (guestRespawns[j].p.team === team) guestRespawns.splice(j, 1);
    }
    if (online && isHost) broadcastNet({ t: 'BED_BREAK', team: team, by: by ? by.id : null });
    lastBedSig = '';
    lastSbSig = '';
    return true;
  }

  /* --------------------------------------------------------------- shop */

  function canAfford(who, item) {
    if (!who || !who.inv || !item || !item.cost) return false;
    for (var k in item.cost) if ((who.inv[k] || 0) < item.cost[k]) return false;
    return true;
  }
  function findShopItem(id) {
    if (!level || !level.shopItems) return null;
    for (var i = 0; i < level.shopItems.length; i++) if (level.shopItems[i].id === id) return level.shopItems[i];
    return null;
  }
  function canAffordById(who, id) {
    var item = findShopItem(id);
    return item ? canAfford(who, item) : false;
  }
  function buyById(who, id) {
    var item = findShopItem(id);
    if (!item || !who || !who.inv) return false;
    if (!canAfford(who, item)) return false;
    for (var k in item.cost) who.inv[k] = (who.inv[k] || 0) - item.cost[k];
    if (id === 'wool') {
      who.inv.wool = (who.inv.wool || 0) + item.amount;
    } else if (item.kind === 'block') {
      who.inv.blocks[item.block] = (who.inv.blocks[item.block] || 0) + item.amount;
    } else if (item.kind === 'tool') {
      if (item.tool === 'stone_sword' || item.tool === 'iron_sword' || item.tool === 'diamond_sword') {
        var rank = { stone_sword: 1, iron_sword: 2, diamond_sword: 3 };
        if (!who.inv.tool || (rank[item.tool] || 0) > (rank[who.inv.tool] || 0)) who.inv.tool = item.tool;
      } else if (item.tool === 'iron_pickaxe') {
        who.inv.pickaxe = true;
      } else if (item.tool === 'shears') {
        who.inv.shears = true;
      }
    } else if (item.kind === 'consumable') {
      who.inv.items[item.id] = (who.inv.items[item.id] || 0) + item.amount;
    }
    if (who.isBot && who.setHeldItem) {
      if (who.inv.tool === 'diamond_sword') who.setHeldItem('diamond');
      else if (who.inv.tool === 'iron_sword') who.setHeldItem('iron_ore');
      else if (who.inv.tool === 'stone_sword') who.setHeldItem('stone');
    }
    if (who === player) {
      BO.Sfx.play('coin', { volume: 0.7 });
      toast('Bought ' + item.name, 'gold');
      hotbarSig = '';
      if (shopOpen) renderShop();
    }
    return true;
  }

  function openShop() {
    if (!level || level.id !== 'bedwars' || state !== 'playing' || !player || !player.alive) return;
    shopOpen = true;
    mine.active = false;
    mouse.left = false;
    if (document.pointerLockElement === canvas) { intentionalUnlock = true; document.exitPointerLock(); }
    renderShop();
    showOverlay('shop');
    BO.Sfx.play('click', { volume: 0.5 });
  }
  function closeShop() {
    if (!shopOpen) return;
    shopOpen = false;
    showOverlay(null);
    requestLock();
    BO.Sfx.play('click', { volume: 0.5 });
  }
  function renderShop() {
    if (!level || !level.shopItems || !player) return;
    var inv = player.inv;
    el.shopWallet.textContent = 'Iron ' + (inv.iron || 0) + ' · Gold ' + (inv.gold || 0) + ' · Emerald ' + (inv.emerald || 0) + ' · Diamond ' + (inv.diamond || 0);
    var html = '';
    for (var i = 0; i < level.shopItems.length; i++) {
      var it = level.shopItems[i];
      var can = canAfford(player, it);
      var price = [];
      for (var k in it.cost) price.push(it.cost[k] + ' ' + k);
      html += '<div class="shop-item' + (can ? '' : ' cant') + '" data-id="' + escapeHtml(it.id) + '">' +
        '<img src="' + BO.textures.icon3d(it.tex) + '" alt="">' +
        '<div class="si-name">' + escapeHtml(it.name) + '</div>' +
        '<div class="si-sub">' + escapeHtml(it.desc || '') + '</div>' +
        '<div class="si-price">' + escapeHtml(price.join(' + ')) + '</div></div>';
    }
    el.shopGrid.innerHTML = html;
  }

  /* ------------------------------------------------------------- hotbar */

  function buildHotbarModel() {
    hotbarSlots = [];
    if (!level) return;
    if (level.id === 'sandbox') {
      for (var i = 0; i < SANDBOX_BLOCKS.length; i++) {
        var name = SANDBOX_BLOCKS[i];
        hotbarSlots.push({ id: name, name: prettyName(name), tex: name, block: name, kind: 'block', count: Infinity });
      }
      return;
    }
    if (level.id === 'bloxdhop') {
      for (var j = 0; j < 9; j++) hotbarSlots.push({ id: 'empty' + j, name: '', tex: null, block: null, kind: 'empty', count: 0 });
      return;
    }
    var team = player ? player.team : 'red';
    hotbarSlots = [
      { id: 'wool', name: 'Team Wool', tex: 'wool_' + team, block: 'wool_' + team, kind: 'block', count: 0 },
      { id: 'planks', name: 'Planks', tex: 'planks', block: 'planks', kind: 'block', count: 0 },
      { id: 'stone', name: 'Stone', tex: 'stone', block: 'stone', kind: 'block', count: 0 },
      { id: 'sword', name: 'Sword', tex: 'stone', block: null, kind: 'tool', count: 0 },
      { id: 'pickaxe', name: 'Iron Pickaxe', tex: 'iron_ore', block: null, kind: 'tool', count: 0 },
      { id: 'shears', name: 'Shears', tex: 'glass', block: null, kind: 'tool', count: 0 },
      { id: 'golden_apple', name: 'Golden Apple', tex: 'gold_ore', block: null, kind: 'consumable', count: 0 },
      { id: 'fireball', name: 'Fireball', tex: 'tnt', block: null, kind: 'consumable', count: 0 },
      { id: 'obsidian', name: 'Obsidian', tex: 'obsidian', block: 'obsidian', kind: 'block', count: 0 }
    ];
  }

  function refreshHotbarCounts() {
    if (!player || !level) return;
    if (level.id !== 'bedwars') return;
    var inv = player.inv;
    var team = player.team;
    hotbarSlots[0].count = inv.wool || 0;
    hotbarSlots[0].tex = 'wool_' + team;
    hotbarSlots[0].block = 'wool_' + team;
    hotbarSlots[1].count = (inv.blocks && inv.blocks.planks) || 0;
    hotbarSlots[2].count = (inv.blocks && inv.blocks.stone) || 0;
    var tool = inv.tool;
    hotbarSlots[3].count = tool ? 1 : 0;
    hotbarSlots[3].tex = tool === 'diamond_sword' ? 'diamond' : tool === 'iron_sword' ? 'iron_ore' : 'stone';
    hotbarSlots[3].name = tool === 'diamond_sword' ? 'Diamond Sword' : tool === 'iron_sword' ? 'Iron Sword' : tool === 'stone_sword' ? 'Stone Sword' : 'Sword';
    hotbarSlots[4].count = inv.pickaxe ? 1 : 0;
    hotbarSlots[5].count = inv.shears ? 1 : 0;
    hotbarSlots[6].count = (inv.items && inv.items.golden_apple) || 0;
    hotbarSlots[7].count = (inv.items && inv.items.fireball) || 0;
    hotbarSlots[8].count = (inv.blocks && inv.blocks.obsidian) || 0;
  }

  function buildHotbarDom() {
    el.hotbar.innerHTML = '';
    hotbarEls = [];
    for (var i = 0; i < 9; i++) {
      var root = document.createElement('div');
      root.className = 'hotbar-slot';
      var num = document.createElement('span');
      num.className = 'num';
      num.textContent = String(i + 1);
      var img = document.createElement('img');
      img.alt = '';
      var count = document.createElement('span');
      count.className = 'count';
      root.appendChild(num);
      root.appendChild(img);
      root.appendChild(count);
      el.hotbar.appendChild(root);
      hotbarEls.push({ root: root, img: img, count: count });
    }
    hotbarSig = '';
  }

  function updateHotbar() {
    if (!player || !level) return;
    refreshHotbarCounts();
    var sig = selectedSlot + '|';
    for (var i = 0; i < hotbarSlots.length; i++) {
      var s = hotbarSlots[i];
      sig += (s.tex || '') + ':' + (s.count === Infinity ? 'inf' : s.count) + ':' + (s.name || '') + ';';
    }
    if (sig === hotbarSig) return;
    hotbarSig = sig;
    for (var j = 0; j < hotbarEls.length; j++) {
      var slotEl = hotbarEls[j], slot = hotbarSlots[j];
      if (!slot) continue;
      slotEl.root.classList.toggle('active', j === selectedSlot);
      var has = !!slot.tex && (slot.count === Infinity || slot.count > 0);
      slotEl.root.classList.toggle('empty', !has);
      if (slot.tex) {
        var src = BO.textures.icon3d(slot.tex);
        if (slotEl.img.getAttribute('src') !== src) slotEl.img.src = src;
        slotEl.img.style.display = '';
      } else {
        slotEl.img.style.display = 'none';
      }
      var ct = slot.count === Infinity ? '∞' : (slot.count > 0 ? String(slot.count) : '');
      if (slotEl.count.textContent !== ct) slotEl.count.textContent = ct;
    }
    var sel = hotbarSlots[selectedSlot];
    var label = sel && sel.name ? sel.name : (level.id === 'bloxdhop' ? 'Parkour — no blocks' : '');
    if (el.hotbarLabel.textContent !== label) el.hotbarLabel.textContent = label;
    updateHeldMesh();
  }

  function updateHeldMesh() {
    if (!heldMesh) return;
    var sel = hotbarSlots[selectedSlot];
    var has = sel && sel.tex && (sel.count === Infinity || sel.count > 0);
    if (!has) { heldMesh.visible = false; return; }
    heldMesh.visible = true;
    var tex = BO.textures.get(sel.tex, 'top');
    if (heldMesh.material.map !== tex) {
      heldMesh.material.map = tex;
      heldMesh.material.needsUpdate = true;
    }
  }

  /* ------------------------------------------------------- player controls */

  function lookDir() {
    var cp = Math.cos(pitch);
    return { x: Math.sin(yaw) * cp, y: Math.sin(pitch), z: Math.cos(yaw) * cp };
  }

  function hasSupport(x, z, y) {
    var by = Math.floor(y - 0.1);
    var offs = [-0.28, 0.28];
    for (var i = 0; i < 2; i++) {
      for (var j = 0; j < 2; j++) {
        var id = world.getBlock(Math.floor(x + offs[i]), by, Math.floor(z + offs[j]));
        if (id && BO.blocks.solid[id]) return true;
      }
    }
    var cid = world.getBlock(Math.floor(x), by, Math.floor(z));
    return !!(cid && BO.blocks.solid[cid]);
  }

  function updateTarget() {
    if (!player || !world) { target = null; if (highlight) highlight.visible = false; return; }
    var eye = { x: player.pos.x, y: player.pos.y + (player.crouch ? EYE_CROUCH : EYE), z: player.pos.z };
    var dir = lookDir();
    var reach = (level.rules && level.rules.blockReach) || 5.5;
    var hit = BO.Physics.raycast(world, eye, dir, reach);
    target = hit;
    if (highlight) {
      if (hit) {
        highlight.visible = true;
        highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
      } else {
        highlight.visible = false;
      }
    }
  }

  function isGeneratorBlock(x, y, z) {
    var gens = level && level.metadata && level.metadata.generators;
    if (!gens) return false;
    for (var i = 0; i < gens.length; i++) {
      if (gens[i].x === x && gens[i].y === y && gens[i].z === z) return true;
    }
    return false;
  }

  function isShopPad(x, y, z) {
    var pads = level && level.metadata && level.metadata.shopPads;
    if (!pads) return false;
    for (var i = 0; i < pads.length; i++) {
      var p = pads[i];
      if (y !== p.y - 1) continue;
      if ((x === p.x - 1 || x === p.x) && (z === p.z - 1 || z === p.z)) return true;
    }
    return false;
  }

  function intersectsParticipant(bx, by, bz) {
    for (var i = 0; i < participants.length; i++) {
      var p = participants[i];
      if (!p.alive) continue;
      if (p.pos.x + 0.3 > bx && p.pos.x - 0.3 < bx + 1 &&
        p.pos.y + 1.8 > by && p.pos.y < by + 1 &&
        p.pos.z + 0.3 > bz && p.pos.z - 0.3 < bz + 1) return true;
    }
    return false;
  }

  function mineBlock(dt) {
    if (!target || !level.rules.canBuild) { mine.active = false; return; }
    var id = world.getBlock(target.x, target.y, target.z);
    if (!id) { mine.active = false; return; }
    if (isGeneratorBlock(target.x, target.y, target.z)) {
      if (!mine.warned) { toast('Generators cannot be broken', 'bad'); mine.warned = true; }
      mine.active = false;
      return;
    }
    if (BO.blocks.bed[id]) {
      var team = BO.blocks.bed[id];
      if (team === player.team) {
        if (!mine.warned) { toast("You can't break your own bed", 'bad'); mine.warned = true; }
        mine.active = false;
        return;
      }
    }
    if (!mine.active || mine.x !== target.x || mine.y !== target.y || mine.z !== target.z) {
      mine.active = true;
      mine.x = target.x; mine.y = target.y; mine.z = target.z;
      mine.progress = 0;
      mine.warned = false;
      player.swingT = 0.28;
      BO.Sfx.play('swing', { volume: 0.4 });
    }
    var hardness = BO.blocks.hardness[id] || 1;
    var mult = 1;
    if (BO.blocks.bed[id]) {
      hardness = 1.6;
    } else if (player.inv.pickaxe && (id === BO.blocks.ids.stone || id === BO.blocks.ids.obsidian || id === BO.blocks.ids.iron_ore || id === BO.blocks.ids.gold_ore || id === BO.blocks.ids.endstone || id === BO.blocks.ids.bricks)) {
      mult = 2.4;
    } else if (player.inv.shears && (id === BO.blocks.ids.wool_red || id === BO.blocks.ids.wool_blue || id === BO.blocks.ids.wool_green || id === BO.blocks.ids.wool_yellow || id === BO.blocks.ids.wool_white)) {
      mult = 3.0;
    }
    var dur = Math.max(0.12, hardness * 0.5 / mult);
    mine.progress += dt / dur;
    if (Math.random() < dt * 8) {
      var texName = BO.blocks.tex[id] || 'stone';
      spawnParticles(target.x + 0.5, target.y + 0.5, target.z + 0.5, BO.textures.colorOf(texName), 1, 1.5);
    }
    if (mine.progress >= 1) {
      mine.progress = 0;
      mine.active = false;
      breakBlockAt(target.x, target.y, target.z);
    }
  }

  function breakBlockAt(x, y, z) {
    var id = world.getBlock(x, y, z);
    if (!id) return false;
    if (BO.blocks.bed[id]) {
      var team = BO.blocks.bed[id];
      if (team === player.team) { toast("You can't break your own bed", 'bad'); return false; }
      if (online && !isHost) {
        if (world.breakBed(team)) {
          BO.Sfx.play('bedbreak', { volume: 1 });
          showAnnounce(team.toUpperCase() + ' BED DESTROYED', 'BY ' + String(player.name).toUpperCase());
          toast(team.toUpperCase() + ' bed destroyed', 'gold');
          stats.beds++;
          saveStats();
          for (var i = respawns.length - 1; i >= 0; i--) if (respawns[i].p.team === team) respawns.splice(i, 1);
          sendNet({ t: 'BED_BREAK', team: team, by: player.id });
          lastBedSig = ''; lastSbSig = '';
        }
        return true;
      }
      return breakBed(team, player);
    }
    var changed = world.setBlock(x, y, z, 0, { record: true });
    if (!changed) return false;
    var texName = BO.blocks.tex[id] || 'stone';
    spawnParticles(x + 0.5, y + 0.5, z + 0.5, BO.textures.colorOf(texName), 6, 2.6);
    BO.Sfx.play('break', { volume: 0.65 });
    player.swingT = 0.28;
    if (online) {
      if (isHost) broadcastNet({ t: 'BLOCK_SET', x: x, y: y, z: z, id: 0, from: player.id });
      else sendNet({ t: 'BLOCK_SET', x: x, y: y, z: z, id: 0, from: player.id });
    }
    return true;
  }

  function rayAABB(ox, oy, oz, dx, dy, dz, minx, miny, minz, maxx, maxy, maxz) {
    var tmin = 0, tmax = 1e9;
    var axes = [[ox, dx, minx, maxx], [oy, dy, miny, maxy], [oz, dz, minz, maxz]];
    for (var i = 0; i < 3; i++) {
      var o = axes[i][0], d = axes[i][1], lo = axes[i][2], hi = axes[i][3];
      if (Math.abs(d) < 1e-8) {
        if (o < lo || o > hi) return -1;
      } else {
        var t1 = (lo - o) / d, t2 = (hi - o) / d;
        if (t1 > t2) { var tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return -1;
      }
    }
    return tmin;
  }

  function findAttackTarget() {
    if (!player || level.id !== 'bedwars') return null;
    var eye = { x: player.pos.x, y: player.pos.y + (player.crouch ? EYE_CROUCH : EYE), z: player.pos.z };
    var dir = lookDir();
    var best = null, bestT = 3.8;
    for (var i = 0; i < participants.length; i++) {
      var p = participants[i];
      if (p === player || !p.alive || p.team === player.team) continue;
      var t = rayAABB(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z,
        p.pos.x - 0.38, p.pos.y, p.pos.z - 0.38,
        p.pos.x + 0.38, p.pos.y + 1.85, p.pos.z + 0.38);
      if (t >= 0 && t < bestT) { bestT = t; best = p; }
    }
    return best;
  }

  function findTeammateTarget() {
    if (!player || level.id !== 'bedwars') return null;
    var eye = { x: player.pos.x, y: player.pos.y + (player.crouch ? EYE_CROUCH : EYE), z: player.pos.z };
    var dir = lookDir();
    var best = null, bestT = 3.8;
    for (var i = 0; i < participants.length; i++) {
      var p = participants[i];
      if (p === player || !p.alive || p.team !== player.team) continue;
      var t = rayAABB(eye.x, eye.y, eye.z, dir.x, dir.y, dir.z,
        p.pos.x - 0.38, p.pos.y, p.pos.z - 0.38,
        p.pos.x + 0.38, p.pos.y + 1.85, p.pos.z + 0.38);
      if (t >= 0 && t < bestT) { bestT = t; best = p; }
    }
    return best;
  }

  function playerAttack(atk) {
    if (attackCd > 0) return;
    attackCd = 0.32;
    player.swingT = 0.28;
    BO.Sfx.play('swing', { volume: 0.45 });
    var dmg = playerDamage();
    if (online && !isHost) {
      sendNet({ t: 'DAMAGE', targetId: atk.id, amount: dmg, from: player.id });
      flashHitmarker();
      BO.Sfx.play('hit', { volume: 0.6 });
      return;
    }
    applyDamage(atk, dmg, player, 'combat');
  }

  function useAction() {
    if (!player || !player.alive || state !== 'playing' || shopOpen) return;
    if (level.id === 'bedwars' && target && isShopPad(target.x, target.y, target.z)) { openShop(); return; }
    var slot = hotbarSlots[selectedSlot];
    if (!slot) return;
    if (slot.kind === 'consumable') { useConsumable(slot); return; }
    if (!level.rules.canBuild) return;
    if (!slot.block || slot.count <= 0) return;
    if (!target) return;
    var bx = target.x + target.nx, by = target.y + target.ny, bz = target.z + target.nz;
    if (by < 0 || by >= world.height) return;
    if (world.getBlock(bx, by, bz) !== 0) return;
    if (intersectsParticipant(bx, by, bz)) return;
    var id = BO.blocks.byName[slot.block];
    if (!id) return;
    if (world.setBlock(bx, by, bz, id, { record: true })) {
      if (level.id !== 'sandbox') {
        if (slot.block === 'wool_' + player.team) player.inv.wool = Math.max(0, (player.inv.wool || 0) - 1);
        else if (player.inv.blocks[slot.block]) player.inv.blocks[slot.block]--;
      }
      player.swingT = 0.28;
      BO.Sfx.play('place', { volume: 0.6 });
      spawnParticles(bx + 0.5, by + 0.5, bz + 0.5, BO.textures.colorOf(BO.blocks.tex[id] || 'stone'), 3, 1.6);
      if (online) {
        if (isHost) broadcastNet({ t: 'BLOCK_SET', x: bx, y: by, z: bz, id: id, from: player.id, item: slot.block });
        else sendNet({ t: 'BLOCK_SET', x: bx, y: by, z: bz, id: id, from: player.id, item: slot.block });
      }
      hotbarSig = '';
    }
  }

  function useConsumable(slot) {
    var items = player.inv.items || {};
    var have = items[slot.id] || 0;
    if (have <= 0) return;
    if (slot.id === 'golden_apple') {
      if (player.health >= player.maxHealth) { toast('Already at full health', 'bad'); return; }
      player.heal(45);
      items[slot.id] = have - 1;
      BO.Sfx.play('coin', { volume: 0.7 });
      toast('+45 HP', 'good');
      hotbarSig = '';
      return;
    }
    if (slot.id === 'fireball') {
      items[slot.id] = have - 1;
      hotbarSig = '';
      var eye = { x: player.pos.x, y: player.pos.y + EYE, z: player.pos.z };
      var dir = lookDir();
      var hit = BO.Physics.raycast(world, eye, dir, 26);
      var px, py, pz;
      if (hit) { px = hit.x + 0.5 + hit.nx * 0.6; py = hit.y + 0.5 + hit.ny * 0.6; pz = hit.z + 0.5 + hit.nz * 0.6; }
      else { px = eye.x + dir.x * 26; py = eye.y + dir.y * 26; pz = eye.z + dir.z * 26; }
      explodeFireball(px, py, pz);
    }
  }

  function explodeFireball(px, py, pz) {
    BO.Sfx.play('bedbreak', { volume: 0.8 });
    spawnParticles(px, py, pz, '#ff9a3c', 18, 6);
    var r = 2.3;
    var edits = [];
    for (var dx = -2; dx <= 2; dx++) {
      for (var dy = -2; dy <= 2; dy++) {
        for (var dz = -2; dz <= 2; dz++) {
          if (dx * dx + dy * dy + dz * dz > r * r) continue;
          var x = Math.floor(px) + dx, y = Math.floor(py) + dy, z = Math.floor(pz) + dz;
          var id = world.getBlock(x, y, z);
          if (!id || BO.blocks.bed[id] || isGeneratorBlock(x, y, z)) continue;
          if (id === BO.blocks.ids.obsidian) continue;
          if (world.setBlock(x, y, z, 0, { record: true })) edits.push([x, y, z]);
        }
      }
    }
    if (online) {
      for (var i = 0; i < edits.length; i++) {
        var e = edits[i];
        if (isHost) broadcastNet({ t: 'BLOCK_SET', x: e[0], y: e[1], z: e[2], id: 0, from: player.id });
        else sendNet({ t: 'BLOCK_SET', x: e[0], y: e[1], z: e[2], id: 0, from: player.id });
      }
    }
    for (var j = 0; j < participants.length; j++) {
      var p = participants[j];
      if (p === player || !p.alive) continue;
      if (level.id === 'bedwars' && p.team === player.team) continue;
      var d = Math.hypot(p.pos.x - px, p.pos.y + 0.9 - py, p.pos.z - pz);
      if (d < 4.2) {
        var dmg = Math.round(34 * (1 - d / 5.2));
        if (online && !isHost) sendNet({ t: 'DAMAGE', targetId: p.id, amount: dmg, from: player.id });
        else applyDamage(p, dmg, player, 'fireball');
      }
    }
  }

  function simulatePlayer(dt) {
    if (!player) return;
    var p = player;
    if (!p.alive) {
      p.vel.set(0, 0, 0);
      p.crouch = false;
      p.sprint = false;
      if (p.hurtT > 0) p.hurtT = Math.max(0, p.hurtT - dt);
      if (p.swingT > 0) p.swingT = Math.max(0, p.swingT - dt);
      if (attackCd > 0) attackCd -= dt;
      mine.active = false;
      mine.progress = 0;
      if (highlight) highlight.visible = false;
      return;
    }
    var canControl = state === 'playing' && !shopOpen;
    if (canControl) {
      var lookSpd = 2.6;
      if (keys.ArrowLeft) yaw += lookSpd * dt;
      if (keys.ArrowRight) yaw -= lookSpd * dt;
      if (keys.ArrowUp) pitch += lookSpd * 0.75 * dt;
      if (keys.ArrowDown) pitch -= lookSpd * 0.75 * dt;
      if (keys.ArrowLeft || keys.ArrowRight || keys.ArrowUp || keys.ArrowDown) {
        pitch = clamp(pitch, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
      }
    }
    var crouching = canControl && !p.flying && !!(keys.KeyC || keys.ControlLeft || keys.ControlRight);
    p.crouch = crouching;
    var sprinting = false;
    var wishX = 0, wishZ = 0;
    var fwd = 0;
    if (canControl && p.alive) {
      fwd = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
      var strafe = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
      if (fwd || strafe) {
        var fx = Math.sin(yaw), fz = Math.cos(yaw);
        var rx = -Math.cos(yaw), rz = Math.sin(yaw);
        wishX = fx * fwd + rx * strafe;
        wishZ = fz * fwd + rz * strafe;
        var wl = Math.hypot(wishX, wishZ) || 1;
        wishX /= wl;
        wishZ /= wl;
      }
    }

    if (p.flying) {
      p.vel.x = wishX * FLY_SPEED;
      p.vel.z = wishZ * FLY_SPEED;
      var up = canControl ? ((keys.Space ? 1 : 0) - ((keys.ShiftLeft || keys.ShiftRight) ? 1 : 0)) : 0;
      p.vel.y = up * FLY_SPEED;
      p.onGround = false;
      p.sprint = false;
    } else {
      var speed = WALK;
      if (crouching) speed = CROUCH_SPEED;
      else if (canControl && (keys.ShiftLeft || keys.ShiftRight) && fwd > 0) { speed = SPRINT; sprinting = true; }
      p.sprint = sprinting;
      p.vel.x = wishX * speed;
      p.vel.z = wishZ * speed;

      var feetBlock = world.getBlock(Math.floor(p.pos.x), Math.floor(p.pos.y + 0.3), Math.floor(p.pos.z));
      var chestBlock = world.getBlock(Math.floor(p.pos.x), Math.floor(p.pos.y + 1.1), Math.floor(p.pos.z));
      var onLadder = feetBlock === BO.blocks.ids.ladder || chestBlock === BO.blocks.ids.ladder;
      if (onLadder) {
        if (crouching) {
          p.vel.y = 0;
        } else if (canControl && (keys.KeyW || keys.Space || keys.KeyS)) {
          p.vel.y = (keys.KeyS && !keys.KeyW && !keys.Space) ? -3.4 : 3.6;
          p.onGround = false;
        } else if (p.vel.y < -2.2) {
          p.vel.y = -2.2;
        }
      } else {
        p.vel.y -= GRAVITY * dt;
        if (p.vel.y < -55) p.vel.y = -55;
      }
      if (canControl && keys.Space && p.onGround && !onLadder) {
        p.vel.y = JUMP_V;
        p.onGround = false;
        BO.Sfx.play('jump', { volume: 0.45 });
      }
      if (crouching && p.onGround) {
        if (p.vel.x !== 0 && !hasSupport(p.pos.x + p.vel.x * dt, p.pos.z, p.pos.y)) p.vel.x = 0;
        if (p.vel.z !== 0 && !hasSupport(p.pos.x, p.pos.z + p.vel.z * dt, p.pos.y)) p.vel.z = 0;
      }
    }

    var res = BO.Physics.move(world, p.pos, p.vel, dt, { width: 0.6, height: 1.8, crouch: crouching, stepHeight: 0.55 });
    p.onGround = res.onGround;
    if (res.onGround && !p.flying) {
      var under = world.getBlock(Math.floor(p.pos.x), Math.floor(p.pos.y - 0.2), Math.floor(p.pos.z));
      if (BO.blocks.bounce[under]) {
        p.vel.y = JUMP_V * 1.55;
        p.onGround = false;
        BO.Sfx.play('jump', { volume: 0.55, pitch: 1.3 });
      }
    }

    var moved = Math.hypot(p.vel.x, p.vel.z) * dt;
    if (p.onGround && moved > 0.001) {
      stepDist += moved;
      if (stepDist > 2.1) {
        stepDist = 0;
        var below = world.getBlock(Math.floor(p.pos.x), Math.floor(p.pos.y - 0.2), Math.floor(p.pos.z));
        var texName = BO.blocks.tex[below] || 'stone';
        var pitchV = (texName === 'grass' || texName === 'dirt' || texName === 'sand') ? 1.15 : (texName === 'planks' || texName === 'log') ? 0.95 : 0.8;
        BO.Sfx.play('step', { volume: 0.3, pitch: pitchV });
      }
    }

    if (p.alive && level.rules && p.pos.y < level.rules.voidY) {
      if (level.id === 'bedwars') handleDeath(p, null, 'void');
    }

    if (p.hurtT > 0) p.hurtT = Math.max(0, p.hurtT - dt);
    if (p.swingT > 0) p.swingT = Math.max(0, p.swingT - dt);
    if (attackCd > 0) attackCd -= dt;
    if (placeCd > 0) placeCd -= dt;

    if (canControl && p.alive) {
      updateTarget();
      if (mouse.left) {
        var atk = findAttackTarget();
        if (atk) {
          mine.active = false;
          mine.progress = 0;
          if (attackCd <= 0) playerAttack(atk);
        } else if (findTeammateTarget()) {
          mine.active = false;
          mine.progress = 0;
          if (mateToastT <= 0) { toast("That's your teammate — friendly fire is off", 'bad'); mateToastT = 2.5; }
        } else if (target) {
          mineBlock(dt);
        }
      } else {
        mine.active = false;
        mine.progress = 0;
      }
    } else {
      mine.active = false;
      mine.progress = 0;
    }
  }

  /* -------------------------------------------------------------- camera */

  function updateCamera(dt) {
    if (!camera || !player) return;
    var eyeH = player.crouch ? EYE_CROUCH : EYE;
    var eliminated = !player.alive && level && level.canRespawn && !level.canRespawn(player);
    if (eliminated && state === 'playing') camera.position.set(0, 56, 0);
    else camera.position.set(player.pos.x, player.pos.y + eyeH, player.pos.z);
    camera.rotation.y = yaw + Math.PI;
    camera.rotation.x = pitch;
    player.yaw = yaw;
    player.pitch = pitch;
    var wantFov = settings.fov + (player.sprint ? 4 : 0);
    if (Math.abs(camera.fov - wantFov) > 0.05) {
      camera.fov += (wantFov - camera.fov) * (dt > 0 ? Math.min(1, dt * 10) : 1);
      camera.updateProjectionMatrix();
    }
    if (heldMesh && heldMesh.visible) {
      var sw = player.swingT > 0 ? Math.sin((1 - player.swingT / 0.28) * Math.PI) : 0;
      heldMesh.position.set(0.44 - sw * 0.12, -0.4 - sw * 0.1, -0.7 - sw * 0.12);
      heldMesh.rotation.set(0.18 - sw * 0.9, -0.55 + sw * 0.3, 0.08);
    }
  }

  /* ------------------------------------------------------------ HUD / DOM */

  function showAnnounce(text, sub) {
    el.announce.innerHTML = escapeHtml(text) + (sub ? '<small>' + escapeHtml(sub) + '</small>' : '');
    el.announce.classList.add('on');
    announceTimer = 1.8;
  }
  function toast(text, kind) {
    if (!el.toastStack) return;
    var node = document.createElement('div');
    node.className = 'toast' + (kind ? ' ' + kind : '');
    node.textContent = text;
    el.toastStack.appendChild(node);
    while (el.toastStack.children.length > 4) el.toastStack.removeChild(el.toastStack.firstChild);
    setTimeout(function () {
      node.classList.add('out');
      setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 240);
    }, 2400);
  }
  function flashHitmarker() {
    el.hitmarker.classList.add('on');
    hitmarkerTimer = 0.14;
  }

  function objectiveHtml() {
    if (!level || !player) return '';
    if (level.id === 'bedwars') {
      var own = world.beds[player.team];
      return '<b>Bedwars</b> — Collect iron at the generator, press <b>B</b> (or <b>E</b>) for the shop, break enemy beds and defend ' + String(player.team).toUpperCase() + ' bed' + (own && own.alive ? '' : ' (destroyed!)') + '.';
    }
    if (level.id === 'bloxdhop') {
      return '<b>BloxdHop</b> — Checkpoint <b>' + (player.checkpoint || 0) + ' / ' + level.metadata.stageCount + '</b>. Sprint-jump gaps, climb ladders, bounce on slime.';
    }
    return '<b>Sandbox</b> — Unlimited blocks. Press <b>F</b> to fly, <b>1-9</b> to pick a block.';
  }

  function updateScoreboard() {
    if (!level || !player) return;
    var rows = level.scoreboard(api) || [];
    var title = level.id === 'bedwars' ? 'Teams' : level.id === 'bloxdhop' ? 'Stages' : 'Players';
    var html = '<div class="sb-title">' + title + '</div>';
    var sig = level.id + '|';
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var color = level.id === 'bedwars' ? BO.teamColor(r.team) : (r.id === player.id ? '#3ee0e0' : '#9fb0c3');
      var name = level.id === 'bedwars' ? r.name : (r.name || 'Player');
      var score = level.id === 'bedwars' ? (r.points + ' pts' + (r.bed ? '' : ' ☠')) : level.id === 'bloxdhop' ? ('CP ' + (r.stage || 0)) : ((r.kills || 0) + ' kills');
      sig += r.id + ':' + name + ':' + score + ':' + color + ';';
      html += '<div class="sb-row"><span class="dot" style="background:' + color + '"></span><span class="nm">' + escapeHtml(name) + '</span><span class="sc">' + escapeHtml(score) + '</span></div>';
    }
    if (sig === lastSbSig) return;
    lastSbSig = sig;
    el.scoreboard.innerHTML = html;
  }

  function updateObjective() {
    if (!level || !player) return;
    var html = objectiveHtml();
    if (html === lastObjSig) return;
    lastObjSig = html;
    el.objective.innerHTML = html;
  }

  function updateMinimap() {
    var cv = el.minimap;
    if (!cv || cv.classList.contains('hidden')) return;
    var g = cv.getContext('2d');
    var W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(10,16,24,0.55)';
    g.fillRect(0, 0, W, H);
    if (!level || !player) return;
    if (level.id === 'bedwars') {
      var scale = 1.45;
      var cx = W / 2, cy = H / 2;
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(cx - 4 * scale, cy - 4 * scale, 8 * scale, 8 * scale);
      g.fillStyle = 'rgba(255,255,255,0.22)';
      g.fillRect(cx + 5 * scale, cy - 1 * scale, 28 * scale, 2 * scale);
      g.fillRect(cx - 33 * scale, cy - 1 * scale, 28 * scale, 2 * scale);
      g.fillRect(cx - 1 * scale, cy + 5 * scale, 2 * scale, 28 * scale);
      g.fillRect(cx - 1 * scale, cy - 33 * scale, 2 * scale, 28 * scale);
      var teams = level.metadata.teams || [];
      var islands = level.metadata.islands || [];
      for (var i = 0; i < teams.length; i++) {
        var tm = teams[i];
        var isl = islands[i];
        if (!isl) continue;
        var px = cx + isl.x * scale, py = cy + isl.z * scale;
        g.fillStyle = BO.teamColor(tm.id);
        g.globalAlpha = 0.85;
        g.fillRect(px - 6 * scale, py - 6 * scale, 12 * scale, 12 * scale);
        g.globalAlpha = 1;
        var bed = world.beds[tm.id];
        if (bed && bed.center) {
          g.fillStyle = bed.alive ? '#ffffff' : 'rgba(255,255,255,0.25)';
          g.fillRect(cx + bed.center.x * scale - 2, cy + bed.center.z * scale - 2, 4, 4);
        }
      }
      var pads = level.metadata.shopPads || [];
      for (var si = 0; si < pads.length; si++) {
        var pad = pads[si];
        g.fillStyle = pad.team === player.team ? '#ffb347' : 'rgba(255,179,71,0.5)';
        g.fillRect(cx + pad.x * scale - 2, cy + pad.z * scale - 2, 4, 4);
      }
      var gens = level.metadata.generators || [];
      for (var gi = 0; gi < gens.length; gi++) {
        var gen = gens[gi];
        if (gen.team && gen.team !== player.team) continue;
        g.fillStyle = gen.type === 'gold' ? '#ffd24a' : gen.type === 'iron' ? '#d8dde6' : gen.type === 'diamond' ? '#5fe6e6' : '#5fe06a';
        g.beginPath();
        g.arc(cx + gen.x * scale, cy + gen.z * scale, 1.8, 0, Math.PI * 2);
        g.fill();
      }
      for (var j = 0; j < participants.length; j++) {
        var p = participants[j];
        if (!p.alive) continue;
        g.fillStyle = p === player ? '#ffffff' : BO.teamColor(p.team);
        g.beginPath();
        g.arc(cx + p.pos.x * scale, cy + p.pos.z * scale, p === player ? 3.5 : 2.5, 0, Math.PI * 2);
        g.fill();
      }
      g.strokeStyle = '#3ee0e0';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx + player.pos.x * scale, cy + player.pos.z * scale);
      g.lineTo(cx + (player.pos.x + Math.sin(yaw) * 5) * scale, cy + (player.pos.z + Math.cos(yaw) * 5) * scale);
      g.stroke();
    } else if (level.id === 'bloxdhop') {
      var cps = level.metadata.checkpoints || [];
      var sc = 3.0;
      var ox = W / 2 - 2 * sc, oy = H / 2;
      for (var k = 0; k < cps.length; k++) {
        var c = cps[k];
        var done = (player.checkpoint || 0) >= c.stage;
        var next = c.stage === (player.checkpoint || 0) + 1;
        g.fillStyle = done ? '#4ee06a' : next ? '#3ee0e0' : 'rgba(255,255,255,0.28)';
        g.fillRect(ox + c.x * sc - 2, oy + c.z * sc - 2, 4, 4);
      }
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(ox + player.pos.x * sc, oy + player.pos.z * sc, 3, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(W / 2, H / 2, 3.5, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#3ee0e0';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(W / 2, H / 2);
      g.lineTo(W / 2 + Math.sin(yaw) * 14, H / 2 + Math.cos(yaw) * 14);
      g.stroke();
    }
  }

  function updateDebug() {
    var lines = [];
    lines.push('FPS ' + Math.round(fps) + '  draw ' + renderer.info.render.calls + '  tris ' + renderer.info.render.triangles);
    lines.push('state ' + state + (online ? (isHost ? ' (host)' : ' (guest)') : ' (offline)'));
    if (player) lines.push('pos ' + player.pos.x.toFixed(2) + ' ' + player.pos.y.toFixed(2) + ' ' + player.pos.z.toFixed(2) + '  yaw ' + yaw.toFixed(2) + '  pitch ' + pitch.toFixed(2));
    if (world) lines.push('chunks ' + world.chunks.size + '  meshes ' + chunkMeshes.size + '  dirty ' + world.dirtySet.size);
    if (level) lines.push('mode ' + level.id + '  bots ' + bots.length + '  parts ' + participants.length);
    if (player) lines.push('hp ' + Math.round(player.health) + '  iron ' + (player.inv.iron || 0) + '  gold ' + (player.inv.gold || 0) + '  em ' + (player.inv.emerald || 0) + '  dia ' + (player.inv.diamond || 0));
    var s = lines.join('\n');
    if (s !== lastDebugStr) { lastDebugStr = s; el.debug.textContent = s; }
  }

  function updateHud(dt) {
    if (!player || !level) return;
    var hp = Math.max(0, Math.ceil(player.health));
    var hs = '';
    for (var i = 0; i < 10; i++) {
      var full = hp >= (i + 1) * 10;
      var half = !full && hp >= i * 10 + 5;
      hs += full ? 'f' : half ? 'h' : 'e';
    }
    if (hs !== lastHeartsSig) {
      lastHeartsSig = hs;
      for (var h = 0; h < el.hearts.length; h++) {
        el.hearts[h].className = 'pip' + (hs[h] === 'f' ? ' full' : hs[h] === 'h' ? ' half' : '');
      }
    }
    var ar = Math.max(0, Math.ceil(player.armor || 0));
    var as = '';
    for (var a = 0; a < 10; a++) {
      var af = ar >= (a + 1) * 10;
      var ah = !af && ar >= a * 10 + 5;
      as += af ? 'f' : ah ? 'h' : 'e';
    }
    if (as !== lastArmorSig) {
      lastArmorSig = as;
      for (var a2 = 0; a2 < el.armor.length; a2++) {
        el.armor[a2].className = 'pip armor' + (as[a2] === 'f' ? ' full' : as[a2] === 'h' ? ' half' : '');
      }
    }
    var secs = Math.floor(roundElapsed);
    var mm = Math.floor(secs / 60), ss = secs % 60;
    var tstr = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
    if (tstr !== lastTimerStr) { lastTimerStr = tstr; el.timer.textContent = tstr; }

    if (level.id === 'bedwars') {
      var bs = '';
      for (var t = 0; t < TEAM_LIST.length; t++) {
        var tm = TEAM_LIST[t];
        var bed = world.beds[tm];
        bs += tm + ':' + (bed && bed.alive ? '1' : '0') + ';';
      }
      if (bs !== lastBedSig) {
        lastBedSig = bs;
        var html = '';
        for (var t2 = 0; t2 < TEAM_LIST.length; t2++) {
          var tm2 = TEAM_LIST[t2];
          var bed2 = world.beds[tm2];
          html += '<span class="bed' + (bed2 && bed2.alive ? '' : ' dead') + '" style="background:' + BO.teamColor(tm2) + '" title="' + tm2 + ' bed"></span>';
        }
        el.bedStatus.innerHTML = html;
      }
    }

    var hf = player.hurtT > 0 ? Math.min(1, player.hurtT * 3.2) : 0;
    if (hf !== lastHurtFlash) { lastHurtFlash = hf; el.hurtflash.style.opacity = String(hf); }

    if (hitmarkerTimer > 0) {
      hitmarkerTimer -= dt;
      if (hitmarkerTimer <= 0) el.hitmarker.classList.remove('on');
    }
    if (announceTimer > 0) {
      announceTimer -= dt;
      if (announceTimer <= 0) el.announce.classList.remove('on');
    }

    sbT -= dt;
    if (sbT <= 0) {
      sbT = 0.25;
      updateScoreboard();
      updateObjective();
      updateMinimap();
    }
    updateHotbar();
    if (!el.debug.classList.contains('hidden')) {
      debugT -= dt;
      if (debugT <= 0) { debugT = 0.25; updateDebug(); }
    }
  }

  /* ------------------------------------------------------------ simulation */

  function simulate(dt) {
    if (!world || !level || !player) return;
    api.now = performance.now();
    api.dt = dt;
    ctx.now = performance.now();
    ctx.dt = dt;

    if (respawnGraceT > 0) respawnGraceT = Math.max(0, respawnGraceT - dt);
    if (mateToastT > 0) mateToastT = Math.max(0, mateToastT - dt);
    if (elimTimer > 0) {
      elimTimer -= dt;
      if (elimTimer <= 0 && state === 'playing' && player && !player.alive && !online) {
        endRound({ reason: 'Eliminated — your bed is gone' }, false);
        return;
      }
    }
    simulatePlayer(dt);

    if (!online || isHost) {
      for (var i = 0; i < brains.length; i++) {
        var br = brains[i];
        if (!br.bot) continue;
        ctx.self = br.bot;
        br.update(dt, ctx);
      }
    }

    level.update(dt, api);

    if (level.id === 'bedwars') {
      for (var j = 0; j < participants.length; j++) {
        var p = participants[j];
        if (!p.alive || p.pos.y >= level.rules.voidY) continue;
        if (p.isRemote && !isHost) continue;
        handleDeath(p, null, 'void');
      }
    }

    for (var ri = respawns.length - 1; ri >= 0; ri--) {
      var r = respawns[ri];
      r.t -= dt;
      if (r.t > 0) continue;
      respawns.splice(ri, 1);
      var rp = r.p;
      if (level.canRespawn && !level.canRespawn(rp)) {
        if (rp === player) toast('Eliminated — your bed is gone!', 'bad');
        continue;
      }
      if (level.respawn) level.respawn(rp);
      else {
        var sp = level.spawn(rp);
        rp.pos.set(sp.x, sp.y, sp.z);
        rp.vel.set(0, 0, 0);
        rp.health = rp.maxHealth;
        rp.alive = true;
      }
      rp._deadHandled = false;
      resetInventory(rp, level.id);
      if (rp === player) { yaw = rp.yaw; pitch = 0; mine.active = false; respawnGraceT = 0.5; }
      if (rp.isBot) {
        var b2 = brainFor(rp);
        if (b2) { b2.navPath = null; b2.navIdx = 0; b2.target = null; b2.mineT = 0; }
      }
    }
    for (var gi = guestRespawns.length - 1; gi >= 0; gi--) {
      var gr = guestRespawns[gi];
      gr.t -= dt;
      if (gr.t <= 0 || gr.p.alive) guestRespawns.splice(gi, 1);
    }

    winCheckT -= dt;
    if (winCheckT <= 0) {
      winCheckT = 0.2;
      if (!online || isHost) {
        if (respawns.length === 0 && guestRespawns.length === 0) {
          var res = level.checkWin(api);
          if (res) { endRound(res, false); return; }
        }
      }
    }

    var ck = Math.floor(player.pos.x / 16) + ',' + Math.floor(player.pos.z / 16);
    if (ck !== lastChunkKey) { lastChunkKey = ck; updateChunkVisibility(); }
  }

  function updateRemoteParticipants(dt) {
    if (!online) return;
    for (var i = 0; i < participants.length; i++) {
      var p = participants[i];
      if (p === player) continue;
      if (!p.isRemote) continue;
      if (p.netTarget) {
        var t = p.netTarget;
        var k = Math.min(1, dt * 14);
        p.pos.x += (t.x - p.pos.x) * k;
        p.pos.y += (t.y - p.pos.y) * k;
        p.pos.z += (t.z - p.pos.z) * k;
        var dyaw = t.yaw - p.yaw;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;
        p.yaw += dyaw * k;
        p.pitch += (t.pitch - p.pitch) * k;
      }
      var dx = p.pos.x - (p._lastX == null ? p.pos.x : p._lastX);
      var dz = p.pos.z - (p._lastZ == null ? p.pos.z : p._lastZ);
      var spd = dt > 0 ? Math.hypot(dx, dz) / dt : 0;
      p._lastX = p.pos.x;
      p._lastZ = p.pos.z;
      if (p.mesh) {
        p.mesh.visible = true;
        p.animate(dt, { moving: spd > 0.5, sprinting: !!p.sprint, speed: spd, crouching: !!p.crouch, airborne: false });
      }
    }
  }

  /* --------------------------------------------------------------- net */

  function sendNet(msg) {
    if (!room) return;
    if (!msg.from && player) msg.from = player.id;
    try { room.send(msg); } catch (e) { }
  }
  function broadcastNet(msg) {
    if (!room) return;
    if (!msg.from && player) msg.from = player.id;
    try { room.broadcast(msg); } catch (e) { }
  }

  function serializeParticipant(p, withInv) {
    var o = {
      id: p.id,
      x: Math.round(p.pos.x * 100) / 100, y: Math.round(p.pos.y * 100) / 100, z: Math.round(p.pos.z * 100) / 100,
      yaw: Math.round(p.yaw * 1000) / 1000, pitch: Math.round(p.pitch * 1000) / 1000,
      health: Math.round(p.health), alive: !!p.alive, team: p.team,
      checkpoint: p.checkpoint || 0, crouch: !!p.crouch, sprint: !!p.sprint,
      kills: p.kills || 0, deaths: p.deaths || 0
    };
    if (withInv) {
      o.inv = {
        iron: p.inv.iron || 0, gold: p.inv.gold || 0, emerald: p.inv.emerald || 0, diamond: p.inv.diamond || 0,
        wool: p.inv.wool || 0, blocks: p.inv.blocks || {}, items: p.inv.items || {},
        tool: p.inv.tool || null, pickaxe: !!p.inv.pickaxe, shears: !!p.inv.shears
      };
    }
    return o;
  }

  function applyInv(p, inv) {
    if (!inv) return;
    p.inv.iron = inv.iron || 0;
    p.inv.gold = inv.gold || 0;
    p.inv.emerald = inv.emerald || 0;
    p.inv.diamond = inv.diamond || 0;
    p.inv.wool = inv.wool || 0;
    p.inv.blocks = inv.blocks || {};
    p.inv.items = inv.items || {};
    p.inv.tool = inv.tool || null;
    p.inv.pickaxe = !!inv.pickaxe;
    p.inv.shears = !!inv.shears;
  }

  function netTick(dt) {
    if (!online || !room || !player) return;
    if (isHost) {
      hostStateT -= dt;
      if (hostStateT <= 0) {
        hostStateT = 0.05;
        var arr = [];
        for (var i = 0; i < participants.length; i++) {
          var p = participants[i];
          arr.push(serializeParticipant(p, p !== player));
        }
        broadcastNet({ t: 'STATE', players: arr });
      }
    } else {
      guestStateT -= dt;
      if (guestStateT <= 0) {
        guestStateT = 0.05;
        sendNet({ t: 'STATE', players: [serializeParticipant(player, false)] });
      }
    }
  }

  function handleNetMessage(from, msg) {
    if (!msg || !msg.t) return;
    switch (msg.t) {
      case 'STATE': {
        if (!online || !player) break;
        var list = msg.players || [];
        if (!isHost) {
          for (var i = 0; i < list.length; i++) {
            var s = list[i];
            if (s.id === player.id) {
              if (respawnGraceT <= 0) {
                if (s.health != null && s.health !== player.health) {
                  if (s.health < player.health) { player.hurtT = 0.28; BO.Sfx.play('hurt', { volume: 0.6 }); }
                  player.health = s.health;
                }
                if (s.alive != null) player.alive = !!s.alive;
              }
              if (s.inv) applyInv(player, s.inv);
              if (s.checkpoint != null) player.checkpoint = s.checkpoint;
              if (s.kills != null) player.kills = s.kills;
              if (s.deaths != null) player.deaths = s.deaths;
            } else {
              var rp = findParticipant(s.id);
              if (!rp) continue;
              rp.netTarget = { x: s.x, y: s.y, z: s.z, yaw: s.yaw, pitch: s.pitch };
              if (s.health != null) rp.health = s.health;
              if (s.alive != null) rp.alive = !!s.alive;
              if (s.team) rp.team = s.team;
              if (s.checkpoint != null) rp.checkpoint = s.checkpoint;
              if (s.kills != null) rp.kills = s.kills;
              if (s.deaths != null) rp.deaths = s.deaths;
              rp.crouch = !!s.crouch;
              rp.sprint = !!s.sprint;
            }
          }
        } else {
          var gs = list[0];
          if (gs) {
            var gp = findParticipant(gs.id) || findParticipant(from);
            if (gp && gp !== player && !gp.isBot) {
              if (gs.alive && !gp.alive) gp._deadHandled = false;
              gp.pos.set(gs.x, gs.y, gs.z);
              gp.yaw = gs.yaw;
              gp.pitch = gs.pitch;
              gp.health = gs.health;
              gp.alive = !!gs.alive;
              gp.checkpoint = gs.checkpoint || 0;
              gp.crouch = !!gs.crouch;
              gp.sprint = !!gs.sprint;
              if (gs.kills != null) gp.kills = gs.kills;
              if (gs.deaths != null) gp.deaths = gs.deaths;
              gp.netTarget = null;
            }
          }
        }
        break;
      }
      case 'BLOCK_SET': {
        if (!world) break;
        if (player && msg.from === player.id) break;
        var id = msg.id | 0;
        if (world.getBlock(msg.x, msg.y, msg.z) !== id) {
          world.setBlock(msg.x, msg.y, msg.z, id, { silent: true, record: true });
        }
        if (isHost && from !== 'host' && msg.from !== room.localId) {
          broadcastNet({ t: 'BLOCK_SET', x: msg.x, y: msg.y, z: msg.z, id: id, from: msg.from, item: msg.item });
          if (msg.item) {
            var gp2 = findParticipant(msg.from);
            if (gp2 && gp2.inv) {
              if (msg.item === 'wool_' + gp2.team) gp2.inv.wool = Math.max(0, (gp2.inv.wool || 0) - 1);
              else if (gp2.inv.blocks && gp2.inv.blocks[msg.item]) gp2.inv.blocks[msg.item]--;
            }
          }
        }
        break;
      }
      case 'BED_BREAK': {
        if (!world) break;
        if (player && msg.by === player.id) break;
        if (isHost && from !== 'host' && msg.by !== room.localId) {
          var byP = findParticipant(msg.by);
          breakBed(msg.team, byP || null);
        } else if (!isHost) {
          if (world.beds[msg.team] && world.beds[msg.team].alive) {
            world.breakBed(msg.team);
            BO.Sfx.play('bedbreak', { volume: 1 });
            showAnnounce(String(msg.team).toUpperCase() + ' BED DESTROYED', '');
            toast(String(msg.team).toUpperCase() + ' bed destroyed', 'gold');
            if (msg.team === player.team) toast('Your bed is gone — no more respawns!', 'bad');
            for (var ri = respawns.length - 1; ri >= 0; ri--) if (respawns[ri].p.team === msg.team) respawns.splice(ri, 1);
            lastBedSig = '';
            lastSbSig = '';
          }
        }
        break;
      }
      case 'DAMAGE': {
        if (!player) break;
        if (!isHost) {
          if (msg.targetId === player.id) {
            var prev = player.health;
            player.health = msg.health != null ? msg.health : Math.max(0, player.health - (msg.amount || 0));
            player.hurtT = 0.28;
            if (player.health < prev) { BO.Sfx.play('hurt', { volume: 0.8 }); }
            if (player.health <= 0) {
              var killer = msg.from ? findParticipant(msg.from) : null;
              handleDeath(player, killer, 'combat');
            }
          } else {
            var tp = findParticipant(msg.targetId);
            if (tp) {
              tp.health = msg.health != null ? msg.health : Math.max(0, tp.health - (msg.amount || 0));
              tp.hurtT = 0.28;
              if (tp.health <= 0) tp.alive = false;
            }
          }
        } else {
          var tgt = findParticipant(msg.targetId);
          var atk = findParticipant(msg.from) || findParticipant(from);
          if (tgt && atk && tgt.alive && tgt.team !== atk.team) {
            applyDamage(tgt, msg.amount || 10, atk, 'combat');
          }
        }
        break;
      }
      case 'KILL': {
        if (!player || isHost) break;
        var victim = findParticipant(msg.victimId);
        var killer2 = msg.killerId ? findParticipant(msg.killerId) : null;
        if (victim) {
          if (victim === player) {
            handleDeath(player, killer2, msg.cause || 'combat');
          } else {
            victim.alive = false;
            victim.health = 0;
            victim.deaths = (victim.deaths || 0) + 1;
            if (killer2) killer2.kills = (killer2.kills || 0) + 1;
            if (killer2 === player) {
              stats.kills++;
              saveStats();
              toast('Killed ' + victim.name, 'good');
            }
          }
        }
        lastSbSig = '';
        break;
      }
      case 'ROUND_END':
        if (!isHost) endRound(msg.result || { reason: 'Round over' }, true);
        break;
      case 'TOAST':
        toast(msg.text || '', msg.kind || '');
        break;
      default:
        break;
    }
  }

  /* ------------------------------------------------------------- round end */

  function buildStandings() {
    var rows = [];
    if (level && level.id === 'bloxdhop') {
      var sb = level.scoreboard(api) || [];
      for (var i = 0; i < sb.length; i++) {
        rows.push({
          id: sb[i].id, name: sb[i].name, team: sb[i].team,
          points: sb[i].stage || 0,
          scoreText: 'Stage ' + (sb[i].stage || 0) + ' · ' + (sb[i].kills || 0) + ' K'
        });
      }
      rows.sort(function (a, b) { return b.points - a.points; });
    } else {
      for (var j = 0; j < participants.length; j++) {
        var p = participants[j];
        var pts = (p.kills || 0) * 10 + (level && level.id === 'bedwars' && world.beds[p.team] && world.beds[p.team].alive ? 25 : 0);
        rows.push({
          id: p.id, name: p.name, team: p.team, points: pts,
          scoreText: (p.kills || 0) + ' K · ' + (p.deaths || 0) + ' D'
        });
      }
      rows.sort(function (a, b) { return b.points - a.points; });
    }
    return rows;
  }

  function endRound(result, remote) {
    if (state === 'ended') return;
    if (typeof result === 'string') result = { reason: result };
    result = result || {};
    state = 'ended';
    BO.game.state = state;
    mine.active = false;
    mouse.left = false;
    if (document.pointerLockElement === canvas) { intentionalUnlock = true; document.exitPointerLock(); }
    if (online && isHost && !remote) broadcastNet({ t: 'ROUND_END', result: result });

    var won = false;
    if (result.winnerId && player && result.winnerId === player.id) won = true;
    else if (result.winnerTeam && player && result.winnerTeam === player.team) won = true;
    var hasWinner = !!(result.winnerId || result.winnerTeam);
    if (hasWinner) {
      if (won) { stats.wins++; BO.Sfx.play('win', { volume: 0.9 }); }
      else BO.Sfx.play('lose', { volume: 0.8 });
      stats.matches++;
      saveStats();
    }
    el.roundTitle.textContent = hasWinner ? (won ? 'Victory!' : 'Defeat') : (result.reason || 'Round Over');

    var rows = buildStandings();
    var ph = '';
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var isWin = (result.winnerId && r.id === result.winnerId) || (result.winnerTeam && r.team === result.winnerTeam);
      ph += '<div class="podium-row' + (isWin ? ' win' : '') + '">' +
        '<span class="place">' + (i + 1) + '</span>' +
        '<span class="who">' + escapeHtml(r.name || r.id) +
        (r.team && level && level.id === 'bedwars' ? ' <span class="dim small">' + escapeHtml(String(r.team).toUpperCase()) + '</span>' : '') +
        '</span><span class="score">' + escapeHtml(r.scoreText || '') + '</span></div>';
    }
    el.podium.innerHTML = ph;

    var kh = '';
    for (var j = 0; j < participants.length; j++) {
      var p = participants[j];
      kh += '<div class="kb"><span>' + escapeHtml(p.name) + '</span><span>' + (p.kills || 0) + ' K / ' + (p.deaths || 0) + ' D</span></div>';
    }
    el.roundKills.innerHTML = kh;

    el.hud.classList.add('hidden');
    showOverlay('round-end');
    setRole(isHost, online && !isHost);
  }

  /* ------------------------------------------------------------- pause UI */

  function syncSettingsUi() {
    if (!el.fov) return;
    el.fov.value = settings.fov;
    el.fovOut.textContent = String(settings.fov);
    el.sens.value = settings.sens;
    el.sensOut.textContent = (settings.sens / 100).toFixed(1);
    el.vol.value = settings.volume;
    el.volOut.textContent = String(settings.volume);
    for (var i = 0; i < el.renderBtns.length; i++) el.renderBtns[i].classList.toggle('active', i === settings.render);
    if (camera) { camera.fov = settings.fov; camera.updateProjectionMatrix(); }
  }

  function openPause(settingsOnly, title) {
    if (state === 'boss') return;
    if (!settingsOnly && state !== 'playing') return;
    if (!settingsOnly) {
      state = 'paused';
      BO.game.state = state;
      mine.active = false;
      mouse.left = false;
      if (document.pointerLockElement === canvas) { intentionalUnlock = true; document.exitPointerLock(); }
      if (player) { player.vel.x = 0; player.vel.z = 0; }
    }
    pauseSettingsOnly = !!settingsOnly;
    el.pauseTitle.textContent = title || (settingsOnly ? 'Settings' : 'Paused');
    syncSettingsUi();
    showOverlay('pause');
    BO.Sfx.play('click', { volume: 0.5 });
  }

  function closePause() {
    if (pauseSettingsOnly) {
      pauseSettingsOnly = false;
      showOverlay(state === 'boot' || state === 'menu' ? 'boot' : null);
      return;
    }
    if (state !== 'paused') return;
    state = 'playing';
    BO.game.state = state;
    showOverlay(null);
    requestLock();
    BO.Sfx.play('click', { volume: 0.5 });
  }

  function quitToMenu() {
    if (room) {
      var r = room;
      var wasHost = r.isHost;
      boundRoom = null;
      room = null;
      pendingGuestRoom = null;
      try { BO.rooms.leave(r); } catch (e) { }
      cleanupMatch();
      showBoot();
      if (!wasHost) toast('Left the room', '');
      return;
    }
    cleanupMatch();
    showBoot();
  }

  /* ------------------------------------------------------------- boss key */

  function toggleBoss() {
    if (state === 'boss') {
      state = prevStateBeforeBoss || 'boot';
      BO.game.state = state;
      el.boss.classList.add('hidden');
      BO.Sfx.duck(1);
      if (state === 'playing') requestLock();
      return;
    }
    prevStateBeforeBoss = state;
    state = 'boss';
    BO.game.state = state;
    mine.active = false;
    mouse.left = false;
    if (document.pointerLockElement === canvas) { intentionalUnlock = true; document.exitPointerLock(); }
    BO.Sfx.duck(0);
    el.boss.classList.remove('hidden');
  }

  /* --------------------------------------------------------- pointer lock */

  function requestLock() {
    if (!canvas || state !== 'playing' || shopOpen) return;
    if (document.pointerLockElement === canvas) return;
    try {
      var p = canvas.requestPointerLock();
      if (p && p.catch) p.catch(function () { });
    } catch (e) { }
  }

  function updateLockHint() {
    if (!lockHintEl) return;
    var text = '';
    if (state === 'playing' && !shopOpen) {
      if (player && !player.alive) {
        if (level && level.canRespawn && !level.canRespawn(player)) {
          text = online ? 'ELIMINATED — spectating · Esc to leave' : '';
        } else {
          var wait = 0;
          for (var i = 0; i < respawns.length; i++) if (respawns[i].p === player) wait = Math.max(wait, respawns[i].t);
          text = 'Respawning in ' + Math.max(0, wait).toFixed(1) + 's…';
        }
      } else if (!pointerLocked) {
        text = lockError ? 'Mouse capture unavailable — move mouse to look · click to attack' : 'Click to capture mouse';
      }
    }
    if (text === lastLockHint) return;
    lastLockHint = text;
    if (text) {
      lockHintEl.textContent = text;
      lockHintEl.classList.remove('hidden');
    } else {
      lockHintEl.classList.add('hidden');
    }
  }

  /* ------------------------------------------------------------ boot flow */

  function showBoot() {
    state = 'boot';
    BO.game.state = state;
    setRole(false, false);
    showOverlay('boot');
    el.hud.classList.add('hidden');
    el.minimap.classList.add('hidden');
    el.boss.classList.add('hidden');
    updateStatsLine();
    if (document.pointerLockElement === canvas) {
      intentionalUnlock = true;
      document.exitPointerLock();
    }
  }

  function showOfflineSetup() {
    state = 'menu';
    BO.game.state = state;
    setRole(false, false);
    showOverlay('offline-setup');
    renderOfflineSetup();
  }

  function showOnlineBrowser() {
    state = 'menu';
    BO.game.state = state;
    setRole(false, false);
    showOverlay('online-browser');
    el.playerName.value = settings.name;
    el.netNote.textContent = BO.rooms.localAvailable ? 'Same-browser rooms appear automatically.' : 'BroadcastChannel unavailable — use invite codes.';
    refreshRoomList();
    try { BO.rooms.discover(); } catch (e) { }
  }

  /* ------------------------------------------------------------- pickers */

  function makeSegmented(container, items, onPick) {
    container.innerHTML = '';
    var btns = [];
    for (var i = 0; i < items.length; i++) {
      (function (it) {
        var b = document.createElement('button');
        b.type = 'button';
        b.dataset.value = it.value;
        b.innerHTML = (it.swatch ? '<span class="swatch" style="background:' + it.swatch + '"></span>' : '') + escapeHtml(it.label);
        b.addEventListener('click', function () {
          BO.Sfx.init();
          BO.Sfx.play('click', { volume: 0.35 });
          onPick(it.value);
        });
        container.appendChild(b);
        btns.push(b);
      })(items[i]);
    }
    return btns;
  }
  function setActive(container, value) {
    if (!container) return;
    var kids = container.children;
    for (var i = 0; i < kids.length; i++) kids[i].classList.toggle('active', kids[i].dataset.value === String(value));
  }
  function toggleDisabled(container, dis) {
    if (!container) return;
    var kids = container.children;
    for (var i = 0; i < kids.length; i++) kids[i].disabled = !!dis;
  }

  function renderOfflineSetup() {
    var mode = settings.mode;
    var info = BO.modes.get(mode);
    setActive(el.modePicker, mode);
    setActive(el.difficultyPicker, settings.difficulty);
    setActive(el.teamPicker, settings.team);
    el.modeBlurb.textContent = info.blurb || '';
    el.teamField.classList.toggle('hidden', !info.teamBased);
    el.botcountOut.textContent = String(settings.bots);
    el.botcount.value = String(settings.bots);
    var noBots = !info.supportsBots;
    el.botcount.disabled = noBots;
    if (noBots) el.botcountOut.textContent = '0';
  }

  /* --------------------------------------------------------------- lobby */

  function refreshInviteCode() {
    if (!room || !room.isHost || !room.inviteCode) return;
    var r = room;
    try {
      r.inviteCode().then(function (code) {
        if (room === r && code) el.hostInvite.value = code;
      }).catch(function () { });
    } catch (e) { }
  }

  function syncLobbyBots(r) {
    if (!r || !r.isHost || syncingBots) return;
    syncingBots = true;
    r.players = r.players.filter(function (p) { return !p.bot; });
    if (r.fillBots) {
      var want = Math.max(0, r.capacity - r.players.length);
      r.fillBotSlots(want);
    }
    r.emit('players', r.players);
    r.broadcast({ t: 'LOBBY_STATE', state: r.snapshot() });
    syncingBots = false;
  }

  function renderLobby() {
    if (!room) return;
    el.roomCodeLabel.textContent = room.id;
    el.playerCount.textContent = room.players.length + '/' + room.capacity;
    var html = '';
    for (var i = 0; i < room.players.length; i++) {
      var p = room.players[i];
      var color = p.team ? BO.teamColor(p.team) : '#8b8b93';
      var initial = String(p.name || '?').slice(0, 1).toUpperCase();
      html += '<div class="player-row">' +
        '<span class="p-avatar" style="background:' + color + '">' + escapeHtml(initial) + '</span>' +
        '<span class="p-name">' + escapeHtml(p.name || 'Player') + (p.id === room.hostId ? ' <span class="crown">♛</span>' : '') + '</span>' +
        (p.team ? '<span class="p-tag" style="color:' + color + '">' + escapeHtml(String(p.team).toUpperCase()) + '</span>' : '') +
        (p.bot ? '<span class="p-tag bot">BOT</span>' : (p.id === room.hostId ? '<span class="p-tag host">HOST</span>' : '')) +
        '</div>';
    }
    el.playerList.innerHTML = html;
    setActive(el.lobbyModePicker, room.mode);
    setActive(el.lobbyDifficultyPicker, room.difficulty);
    setActive(el.lobbyFillPicker, room.fillBots ? 'yes' : 'no');
    var dis = !room.isHost;
    toggleDisabled(el.lobbyModePicker, dis);
    toggleDisabled(el.lobbyDifficultyPicker, dis);
    toggleDisabled(el.lobbyFillPicker, dis);
    if (!room.isHost) el.hostInvite.value = '';
  }

  function bindRoom(r) {
    if (!r || boundRoom === r) return;
    boundRoom = r;
    r.on('players', function () {
      if (room !== r) return;
      renderLobby();
      if (r.isHost && r.fillBots && r.state === 'lobby' && !syncingBots) syncLobbyBots(r);
    });
    r.on('settings', function () { if (room === r) renderLobby(); });
    r.on('start', function (payload) { if (room === r) startOnlineRound(payload); });
    r.on('continue', function (payload) { if (room === r) startOnlineRound(payload); });
    r.on('pause', function () {
      if (room !== r) return;
      cleanupMatch();
      enterRoomLobby(r);
    });
    r.on('closed', function () {
      if (room !== r) return;
      var wasHost = r.isHost;
      boundRoom = null;
      room = null;
      pendingGuestRoom = null;
      cleanupMatch();
      showBoot();
      toast(wasHost ? 'Room closed' : 'Host closed the room', 'bad');
    });
    r.on('message', function (evt) {
      if (room === r && evt && evt.msg) handleNetMessage(evt.from, evt.msg);
    });
  }

  function enterRoomLobby(r) {
    room = r;
    bindRoom(r);
    state = 'lobby';
    BO.game.state = state;
    setRole(r.isHost, !r.isHost);
    showOverlay('room-lobby');
    renderLobby();
    if (r.isHost) {
      refreshInviteCode();
      if (r.fillBots) syncLobbyBots(r);
    }
  }

  function startOnlineRound(payload) {
    if (!room) return;
    payload = payload || {};
    var players = (payload.state && payload.state.players) || room.players;
    startMatch({
      mode: payload.mode || room.mode,
      difficulty: payload.difficulty || room.difficulty,
      seed: payload.seed != null ? payload.seed : ((Math.random() * 1e9) | 0),
      online: true,
      isHost: room.isHost,
      players: players,
      room: room,
      team: 'red'
    });
  }

  function refreshRoomList() {
    if (!el.roomList) return;
    var list = BO.rooms.list();
    el.roomCount.textContent = list.length ? '(' + list.length + ')' : '';
    if (!list.length) {
      if (el.roomList.dataset.sig !== 'empty') {
        el.roomList.dataset.sig = 'empty';
        el.roomList.innerHTML = '<div class="empty">No rooms yet — create one, or open a second tab.</div>';
      }
      return;
    }
    var sig = JSON.stringify(list.map(function (r) { return [r.id, r.name, r.host, r.mode, r.players, r.capacity]; }));
    if (sig === el.roomList.dataset.sig) return;
    el.roomList.dataset.sig = sig;
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      var mode = BO.modes.get(r.mode);
      html += '<div class="room-row" data-id="' + escapeHtml(r.id) + '"><span class="rm-dot"></span>' +
        '<span class="rm-name">' + escapeHtml(r.name || 'Room') + '</span>' +
        '<span class="rm-meta">' + escapeHtml(mode.name) + ' · ' + (r.players || 1) + '/' + (r.capacity || 8) + '</span></div>';
    }
    el.roomList.innerHTML = html;
  }

  function joinLocalRoom(id) {
    var name = (el.playerName.value || settings.name || 'Player').trim().slice(0, 16) || 'Player';
    settings.name = name;
    saveSettings();
    try {
      var r = BO.rooms.join(id, name);
      enterRoomLobby(r);
    } catch (e) {
      toast('Could not join that room', 'bad');
    }
  }

  function joinByCode() {
    var code = el.joinInvite.value.trim();
    if (!code) { toast('Paste an invite code first', 'bad'); return; }
    var name = (el.playerName.value || settings.name || 'Player').trim().slice(0, 16) || 'Player';
    settings.name = name;
    saveSettings();
    var local = BO.rooms.list().filter(function (r) { return r.id === code; })[0];
    if (local) { joinLocalRoom(code); return; }
    try {
      var r = BO.rooms.joinWithCode(code, name);
      pendingGuestRoom = r;
      bindRoom(r);
      r.answerTicket().then(function (ticket) {
        el.joinTicket.value = ticket;
        el.joinTicketWrap.classList.remove('hidden');
        el.netNote.textContent = 'Send this ticket to the host, then wait to be added.';
      }).catch(function (err) {
        toast((err && err.message) || 'Invalid invite code', 'bad');
      });
      r.on('players', function () {
        if (r === pendingGuestRoom && r.players.length > 1) {
          pendingGuestRoom = null;
          enterRoomLobby(r);
        }
      });
    } catch (err) {
      toast((err && err.message) || 'Invalid invite code', 'bad');
    }
  }

  function copyText(text) {
    if (!text) { toast('Nothing to copy', 'bad'); return; }
    var done = function () { toast('Copied to clipboard', 'good'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, done) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      done();
    } catch (e) { toast('Copy failed — select and copy manually', 'bad'); }
  }

  function leaveRoom() {
    if (!room) { showBoot(); return; }
    var r = room;
    boundRoom = null;
    room = null;
    pendingGuestRoom = null;
    try { BO.rooms.leave(r); } catch (e) { }
    cleanupMatch();
    showOnlineBrowser();
  }

  /* --------------------------------------------------------------- frame */

  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    fpsFrames++;
    fpsAcc += dt;
    if (fpsAcc >= 0.5) {
      fps = fpsFrames / fpsAcc;
      fpsFrames = 0;
      fpsAcc = 0;
    }
    updateLockHint();
    if (state === 'boss') return;

    if (state === 'playing') {
      if (online) netTick(dt);
      acc += dt;
      var steps = 0;
      while (acc >= FIXED && steps < 5) {
        simulate(FIXED);
        acc -= FIXED;
        steps++;
        if (state !== 'playing') break;
      }
      if (steps >= 5) acc = 0;
      if (state === 'playing') {
        roundElapsed += dt;
        updateRemoteParticipants(dt);
        updateCamera(dt);
        updateHud(dt);
        processDirty(3);
        updateParticles(dt);
      }
    } else if (state === 'paused' || state === 'ended') {
      updateCamera(0);
    }

    if (world && state !== 'boot' && state !== 'menu' && state !== 'lobby') {
      renderer.render(scene, camera);
    }
  }

  /* ---------------------------------------------------------------- init */

  function cacheEls() {
    var ids = ['game', 'hud', 'vignette', 'hurtflash', 'crosshair', 'vitals', 'hearts', 'armor', 'topbar',
      'mode-name', 'timer', 'bed-status', 'shop-hint', 'scoreboard', 'objective', 'hotbar-wrap', 'hotbar',
      'hotbar-label', 'toast-stack', 'hitmarker', 'minimap', 'debug', 'announce', 'boot', 'btn-offline',
      'btn-online', 'btn-settings', 'stats-line', 'btn-help', 'offline-setup', 'mode-picker', 'mode-blurb',
      'team-field', 'team-picker', 'difficulty-picker', 'botcount-out', 'botcount', 'btn-back-boot',
      'btn-start-offline', 'online-browser', 'room-count', 'room-list', 'player-name', 'btn-create-room',
      'join-invite', 'btn-join-code', 'join-ticket-wrap', 'join-ticket', 'btn-copy-ticket', 'net-note',
      'btn-back-boot2', 'room-lobby', 'room-code-label', 'player-count', 'player-list', 'lobby-mode-picker',
      'lobby-fill-picker', 'lobby-difficulty-picker', 'host-code-box', 'host-invite', 'btn-copy-invite',
      'paste-ticket', 'btn-apply-ticket', 'guest-wait-note', 'btn-start-round', 'btn-leave-room', 'round-end',
      'round-title', 'podium', 'round-kills', 'btn-continue', 'btn-pause-room', 'btn-stop-room',
      'btn-back-lobby', 'pause', 'fov-out', 'fov', 'sens-out', 'sens', 'render-picker', 'vol-out', 'vol',
      'keybinds', 'btn-quit', 'btn-resume', 'shop', 'shop-wallet', 'shop-grid', 'btn-close-shop', 'boss', 'rotate-hint'];
    for (var i = 0; i < ids.length; i++) {
      var key = ids[i].replace(/-([a-z])/g, function (m, c) { return c.toUpperCase(); });
      el[key] = $(ids[i]);
    }
    el.pauseTitle = el.pause ? el.pause.querySelector('h2') : null;
    if (el.guestWaitNote) el.guestWaitNote.classList.remove('hidden');
  }

  function buildStaticUi() {
    el.hearts.innerHTML = '';
    el.armor.innerHTML = '';
    el.hearts = [];
    el.armor = [];
    for (var i = 0; i < 10; i++) {
      var h = document.createElement('div');
      h.className = 'pip';
      el.heartsContainer.appendChild(h);
      el.hearts.push(h);
      var a = document.createElement('div');
      a.className = 'pip armor';
      el.armorContainer.appendChild(a);
      el.armor.push(a);
    }
    el.keybinds.innerHTML = '';
    for (var k = 0; k < KEYBINDS.length; k++) {
      var sp = document.createElement('span');
      sp.innerHTML = '<b>' + escapeHtml(KEYBINDS[k][0]) + '</b><span>' + escapeHtml(KEYBINDS[k][1]) + '</span>';
      el.keybinds.appendChild(sp);
    }
  }

  function wireUi() {
    el.btnOffline.addEventListener('click', function () { BO.Sfx.init(); BO.Sfx.play('click', { volume: 0.5 }); showOfflineSetup(); });
    el.btnOnline.addEventListener('click', function () { BO.Sfx.init(); BO.Sfx.play('click', { volume: 0.5 }); showOnlineBrowser(); });
    el.btnSettings.addEventListener('click', function () { BO.Sfx.init(); openPause(true, 'Settings'); });
    el.btnHelp.addEventListener('click', function () { BO.Sfx.init(); openPause(true, 'Controls'); });
    el.btnBackBoot.addEventListener('click', function () { BO.Sfx.play('click', { volume: 0.4 }); showBoot(); });
    el.btnBackBoot2.addEventListener('click', function () { BO.Sfx.play('click', { volume: 0.4 }); showBoot(); });

    makeSegmented(el.modePicker, BO.modes.list.map(function (m) { return { value: m.id, label: m.name }; }), function (v) {
      settings.mode = v;
      saveSettings();
      renderOfflineSetup();
    });
    makeSegmented(el.teamPicker, TEAM_LIST.map(function (t) { return { value: t, label: t.charAt(0).toUpperCase() + t.slice(1), swatch: BO.teamColor(t) }; }), function (v) {
      settings.team = v;
      saveSettings();
      renderOfflineSetup();
    });
    makeSegmented(el.difficultyPicker, DIFFS.map(function (d) { return { value: d, label: d.charAt(0).toUpperCase() + d.slice(1) }; }), function (v) {
      settings.difficulty = v;
      saveSettings();
      renderOfflineSetup();
    });
    el.botcount.addEventListener('input', function () {
      settings.bots = clamp(Math.round(+el.botcount.value) || 0, 0, 7);
      el.botcountOut.textContent = String(settings.bots);
      saveSettings();
    });
    el.btnStartOffline.addEventListener('click', function () {
      BO.Sfx.init();
      BO.Sfx.play('click', { volume: 0.5 });
      var info = BO.modes.get(settings.mode);
      startMatch({
        mode: settings.mode,
        difficulty: settings.difficulty,
        bots: info.supportsBots ? settings.bots : 0,
        team: settings.team,
        seed: (Math.random() * 1e9) | 0
      });
    });

    el.playerName.addEventListener('input', function () {
      settings.name = (el.playerName.value || 'Player').trim().slice(0, 16) || 'Player';
      saveSettings();
    });
    el.btnCreateRoom.addEventListener('click', function () {
      BO.Sfx.init();
      BO.Sfx.play('click', { volume: 0.5 });
      var name = (el.playerName.value || settings.name || 'Player').trim().slice(0, 16) || 'Player';
      settings.name = name;
      saveSettings();
      try {
        var r = BO.rooms.create({ name: name + "'s room", playerName: name, mode: settings.mode || 'bedwars', capacity: 8 });
        r.fillBots = false;
        enterRoomLobby(r);
      } catch (e) {
        toast('Could not create room', 'bad');
      }
    });
    el.btnJoinCode.addEventListener('click', function () { BO.Sfx.play('click', { volume: 0.4 }); joinByCode(); });
    el.btnCopyTicket.addEventListener('click', function () { copyText(el.joinTicket.value); });
    el.roomList.addEventListener('click', function (ev) {
      var row = ev.target && ev.target.closest ? ev.target.closest('.room-row') : null;
      if (!row) return;
      BO.Sfx.init();
      BO.Sfx.play('click', { volume: 0.4 });
      joinLocalRoom(row.dataset.id);
    });

    makeSegmented(el.lobbyModePicker, BO.modes.list.map(function (m) { return { value: m.id, label: m.name }; }), function (v) {
      if (!room || !room.isHost) return;
      room.setMode(v);
      renderLobby();
    });
    makeSegmented(el.lobbyFillPicker, [{ value: 'no', label: 'No' }, { value: 'yes', label: 'Yes' }], function (v) {
      if (!room || !room.isHost) return;
      room.setFillBots(v === 'yes');
      syncLobbyBots(room);
      renderLobby();
    });
    makeSegmented(el.lobbyDifficultyPicker, DIFFS.map(function (d) { return { value: d, label: d.charAt(0).toUpperCase() + d.slice(1) }; }), function (v) {
      if (!room || !room.isHost) return;
      room.setDifficulty(v);
      renderLobby();
    });
    el.btnCopyInvite.addEventListener('click', function () { copyText(el.hostInvite.value); });
    el.btnApplyTicket.addEventListener('click', function () {
      if (!room || !room.isHost) return;
      var code = el.pasteTicket.value.trim();
      if (!code) { toast('Paste a ticket first', 'bad'); return; }
      room.acceptTicket(code).then(function () {
        el.pasteTicket.value = '';
        toast('Player added', 'good');
        refreshInviteCode();
      }).catch(function (err) {
        toast((err && err.message) || 'Invalid ticket', 'bad');
      });
    });
    el.btnStartRound.addEventListener('click', function () {
      if (!room || !room.isHost) return;
      BO.Sfx.init();
      BO.Sfx.play('click', { volume: 0.5 });
      syncLobbyBots(room);
      room.start({ seed: (Math.random() * 1e9) | 0 });
    });
    el.btnLeaveRoom.addEventListener('click', function () { BO.Sfx.play('click', { volume: 0.4 }); leaveRoom(); });

    el.btnContinue.addEventListener('click', function () {
      if (online && !isHost) return;
      BO.Sfx.play('click', { volume: 0.5 });
      if (online && room && isHost) {
        room.continueRound({ seed: (Math.random() * 1e9) | 0 });
      } else if (matchCfg) {
        startMatch({
          mode: matchCfg.mode, difficulty: matchCfg.difficulty,
          bots: matchCfg.bots, team: matchCfg.team,
          seed: (Math.random() * 1e9) | 0
        });
      }
    });
    el.btnPauseRoom.addEventListener('click', function () {
      if (online && !isHost) return;
      BO.Sfx.play('click', { volume: 0.5 });
      if (online && room && isHost) {
        room.pauseToLobby();
      } else {
        cleanupMatch();
        showOfflineSetup();
      }
    });
    el.btnStopRoom.addEventListener('click', function () {
      if (online && !isHost) return;
      BO.Sfx.play('click', { volume: 0.5 });
      if (online && room && isHost) {
        var r = room;
        boundRoom = null;
        room = null;
        try { r.stop(); } catch (e) { }
        cleanupMatch();
        showBoot();
      } else {
        cleanupMatch();
        showBoot();
      }
    });
    el.btnBackLobby.addEventListener('click', function () {
      BO.Sfx.play('click', { volume: 0.4 });
      if (room) {
        cleanupMatch();
        enterRoomLobby(room);
      } else {
        cleanupMatch();
        showBoot();
      }
    });

    el.fov.addEventListener('input', function () {
      settings.fov = clamp(Math.round(+el.fov.value) || 80, 70, 110);
      el.fovOut.textContent = String(settings.fov);
      if (camera) { camera.fov = settings.fov; camera.updateProjectionMatrix(); }
      saveSettings();
    });
    el.sens.addEventListener('input', function () {
      settings.sens = clamp(Math.round(+el.sens.value) || 100, 20, 300);
      el.sensOut.textContent = (settings.sens / 100).toFixed(1);
      saveSettings();
    });
    el.vol.addEventListener('input', function () {
      settings.volume = clamp(Math.round(+el.vol.value) || 0, 0, 100);
      el.volOut.textContent = String(settings.volume);
      BO.Sfx.setVolume(settings.volume / 100);
      saveSettings();
    });
    el.renderBtns = makeSegmented(el.renderPicker, RENDER_PRESETS.map(function (p, i) { return { value: String(i), label: p.label }; }), function (v) {
      settings.render = clamp(parseInt(v, 10) || 0, 0, RENDER_PRESETS.length - 1);
      saveSettings();
      applyRenderDistance();
      syncSettingsUi();
    });
    el.btnResume.addEventListener('click', function () { closePause(); });
    el.btnQuit.addEventListener('click', function () {
      BO.Sfx.play('click', { volume: 0.4 });
      if (pauseSettingsOnly) { closePause(); return; }
      quitToMenu();
    });
    el.btnCloseShop.addEventListener('click', function () { closeShop(); });
    el.shopGrid.addEventListener('click', function (ev) {
      var item = ev.target && ev.target.closest ? ev.target.closest('.shop-item') : null;
      if (!item || !player) return;
      var id = item.dataset.id;
      if (buyById(player, id)) {
        renderShop();
      } else {
        BO.Sfx.play('error', { volume: 0.5 });
        toast('Not enough resources', 'bad');
      }
    });
    el.shopHint.addEventListener('click', function () {
      if (state === 'playing' && level && level.id === 'bedwars') {
        if (shopOpen) closeShop(); else openShop();
      }
    });

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', function (ev) { keys[ev.code] = false; });
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', function (ev) { if (ev.button === 0) mouse.left = false; });
    window.addEventListener('contextmenu', function (ev) {
      if (state === 'playing' || state === 'paused' || state === 'ended') ev.preventDefault();
    });
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('pointerlockerror', onPointerLockError);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('blur', function () { keys = {}; mouse.left = false; });

    if (BO.rooms && BO.rooms.on) {
      BO.rooms.on('rooms-changed', function () {
        if (el.onlineBrowser && !el.onlineBrowser.classList.contains('hidden')) refreshRoomList();
      });
    }
    setInterval(function () {
      if (el.onlineBrowser && !el.onlineBrowser.classList.contains('hidden')) refreshRoomList();
    }, 900);
  }

  function onKeyDown(ev) {
    var tag = ev.target && ev.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (ev.code === 'Backquote') {
      ev.preventDefault();
      toggleBoss();
      return;
    }
    if (state === 'boss') return;
    keys[ev.code] = true;
    if (ev.code === 'Escape') {
      if (shopOpen) { closeShop(); return; }
      if (state === 'paused') { closePause(); return; }
      if (state === 'playing') { openPause(); return; }
      return;
    }
    if (state === 'playing' && (ev.code === 'KeyB' || ev.code === 'KeyE') && level && level.id === 'bedwars') {
      if (shopOpen) closeShop(); else openShop();
      return;
    }
    if (state !== 'playing' || shopOpen) return;
    if (!pointerLocked && (ev.code === 'KeyW' || ev.code === 'KeyA' || ev.code === 'KeyS' || ev.code === 'KeyD' || ev.code === 'Space' || ev.code === 'ShiftLeft' || ev.code === 'ShiftRight')) requestLock();
    if (ev.code === 'KeyF') {
      if (level && level.id === 'sandbox' && player && player.alive) {
        player.flying = !player.flying;
        player.vel.y = 0;
        toast(player.flying ? 'Fly mode ON' : 'Fly mode OFF', 'good');
      }
      return;
    }
    if (ev.code === 'F3') {
      ev.preventDefault();
      el.debug.classList.toggle('hidden');
      debugT = 0;
      return;
    }
    if (ev.code.indexOf('Digit') === 0) {
      var n = parseInt(ev.code.slice(5), 10);
      if (n >= 1 && n <= 9) {
        selectedSlot = n - 1;
        hotbarSig = '';
        BO.Sfx.play('click', { volume: 0.25 });
      }
    }
    if ((ev.code === 'Space' || ev.code.indexOf('Arrow') === 0) && ev.target === document.body) ev.preventDefault();
  }

  function onMouseDown(ev) {
    if (state !== 'playing' || shopOpen) return;
    if (!pointerLocked) requestLock();
    if (ev.button === 0) {
      mouse.left = true;
    } else if (ev.button === 2) {
      useAction();
    }
  }

  function onMouseMove(ev) {
    if (state !== 'playing' || shopOpen) return;
    if (!pointerLocked && ev.target !== canvas) return;
    var s = (settings.sens / 100) * 0.0030;
    yaw -= ev.movementX * s;
    pitch -= ev.movementY * s;
    pitch = clamp(pitch, -Math.PI / 2 + 0.01, Math.PI / 2 - 0.01);
  }

  function onPointerLockChange() {
    pointerLocked = (document.pointerLockElement === canvas);
    if (pointerLocked) { lockError = false; updateLockHint(); return; }
    updateLockHint();
    if (intentionalUnlock) { intentionalUnlock = false; return; }
    if (state === 'playing' && !shopOpen) openPause();
  }

  function onPointerLockError() {
    lockError = true;
    toast('Mouse capture unavailable — move mouse to look, click to attack', 'bad');
    updateLockHint();
  }

  function onWheel(ev) {
    if (state !== 'playing' || shopOpen) return;
    var dir = ev.deltaY > 0 ? 1 : -1;
    selectedSlot = (selectedSlot + dir + 9) % 9;
    hotbarSig = '';
  }

  function init() {
    cacheEls();
    el.heartsContainer = el.hearts;
    el.armorContainer = el.armor;
    lockHintEl = document.createElement('div');
    lockHintEl.id = 'lock-hint';
    lockHintEl.className = 'hidden';
    el.hud.appendChild(lockHintEl);
    buildStaticUi();
    BO.textures.init();
    BO.WorldMesher.init();
    initRenderer();
    BO.Sfx.setVolume(settings.volume / 100);
    wireUi();
    syncSettingsUi();
    updateStatsLine();
    BO.game = {
      world: null, level: null, player: null, bots: [], settings: settings, state: 'boot',
      startMatch: function (cfg) { startMatch(cfg); },
      applyBlockEdit: function (x, y, z, id) {
        if (!world) return false;
        var changed = world.setBlock(x, y, z, id, { record: true });
        if (changed && online) {
          if (isHost) broadcastNet({ t: 'BLOCK_SET', x: x, y: y, z: z, id: id, from: player ? player.id : 'host' });
          else sendNet({ t: 'BLOCK_SET', x: x, y: y, z: z, id: id, from: player ? player.id : 'guest' });
        }
        return changed;
      },
      endRound: function (reason) { endRound(reason || 'Round ended', false); },
      enterLobby: function () {
        if (room) { cleanupMatch(); enterRoomLobby(room); }
        else { cleanupMatch(); showOfflineSetup(); }
      }
    };
    BO.debug = {
      ready: true,
      fps: function () { return Math.round(fps); },
      meshes: function () { return chunkMeshes ? chunkMeshes.size : 0; },
      stats: function () {
        return {
          fps: Math.round(fps),
          meshes: chunkMeshes ? chunkMeshes.size : 0,
          chunks: world ? world.chunks.size : 0,
          participants: participants.length,
          bots: bots.length,
          state: state,
          drawCalls: renderer ? renderer.info.render.calls : 0,
          triangles: renderer ? renderer.info.render.triangles : 0,
          pos: player ? [player.pos.x, player.pos.y, player.pos.z] : null
        };
      }
    };
    showBoot();
    lastFrame = performance.now();
    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window.BloxdOffline = window.BloxdOffline || {});
