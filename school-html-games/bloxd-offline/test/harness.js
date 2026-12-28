/* test/harness.js — generic headless smoke test for the whole stack.
   Owned by the integrator: do not edit from module branches; add your own
   test/check_<module>.js instead.
   Produces window.HARNESS_RESULT = { ok, steps: {...}, fps, meshes, faces }. */
(function () {
  'use strict';
  var B = window.BloxdOffline;
  var errors = [];
  window.HARNESS_ERRORS = errors;
  function fail(where, e) { errors.push(where + ': ' + (e && e.message ? e.message : String(e))); }
  function step(name, fn) {
    try { var v = fn(); return v === undefined ? true : v; }
    catch (e) { fail(name, e); return 'ERR: ' + e.message; }
  }

  var out = { ok: true, steps: {}, three: !!window.THREE };
  window.HARNESS_RESULT = out;

  out.steps.textures = step('textures', function () {
    B.textures.init();
    var n = Object.keys(B.textures.tiles).length;
    if (n < 10) throw new Error('only ' + n + ' tiles');
    return n + ' tiles, atlas ' + B.textures.atlasCanvas.width + 'x' + B.textures.atlasCanvas.height;
  });
  out.steps.blocks = step('blocks', function () {
    return Object.keys(B.blocks.defs).length + ' defs';
  });

  /* ---------------------------------------------------------------- renderer */
  var canvas = document.getElementById('c');
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x8ec9f0, 1);
  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xa8d8ff, 60, 150);
  var camera = new THREE.PerspectiveCamera(80, window.innerWidth / window.innerHeight, 0.1, 400);
  scene.add(new THREE.HemisphereLight(0xdff0ff, 0x40505f, 0.85));
  var sun = new THREE.DirectionalLight(0xffffff, 0.55);
  sun.position.set(0.4, 1, 0.3);
  scene.add(sun);

  B.WorldMesher.init();

  /* ------------------------------------------------------------------- worlds */
  var worlds = {};
  var modeIds = (B.modes && B.modes.list) ? B.modes.list.map(function (m) { return m.id; }) : [];

  function buildAndRender(modeId) {
    var world = new B.World({ height: 48, seed: 1234 });
    var level = null;
    if (B.modes && B.modes.build && modeIds.length) {
      level = B.modes.build(modeId, world, { seed: 1234, difficulty: 'medium', botCount: 3 });
    } else {
      /* fallback: a small island so voxel rendering can be checked standalone */
      for (var x = -24; x < 24; x++) for (var z = -24; z < 24; z++) {
        world.setBlock(x, 8, z, B.blocks.ids.grass, { silent: true });
        for (var y = 0; y < 8; y++) world.setBlock(x, y, z, y < 6 ? B.blocks.ids.stone : B.blocks.ids.dirt, { silent: true });
      }
    }
    world.markAllDirty();
    var group = new THREE.Group();
    scene.add(group);
    var built = 0, faces = 0, ms = 0;
    world.chunks.forEach(function (c) {
      var t0 = performance.now();
      var m = B.WorldMesher.build(world, c.cx, c.cz);
      ms += performance.now() - t0;
      if (m) { group.add(m); built++; faces += m.userData.faces || 0; }
    });
    var spawn = level && level.spawn ? level.spawn({ id: 'me' }) : { x: 0.5, y: 12, z: 0.5, yaw: 0 };
    camera.position.set(spawn.x, spawn.y + 1.6, spawn.z);
    camera.lookAt(spawn.x + Math.sin(spawn.yaw) * 8, spawn.y + 0.4, spawn.z + Math.cos(spawn.yaw) * 8);
    return { world: world, level: level, group: group, built: built, faces: faces, ms: ms, spawn: spawn };
  }

  out.modes = modeIds;
  var last = null;
  modeIds.forEach(function (id) {
    out.steps['mode:' + id] = step('mode:' + id, function () {
      last = buildAndRender(id);
      return last.built + ' chunks, ' + last.faces + ' faces, ' + last.ms.toFixed(1) + 'ms';
    });
  });
  if (!modeIds.length) {
    out.steps['mode:fallback'] = step('mode:fallback', function () {
      last = buildAndRender('fallback');
      return last.built + ' chunks, ' + last.faces + ' faces';
    });
  }

  /* --------------------------------------------------------------- participant */
  out.steps.participant = step('participant', function () {
    var p = new B.Participant({ id: 'test', name: 'Steve_Pixel', team: 'red', x: 0.5, y: 20, z: 3.5 });
    scene.add(p.mesh);
    p.setHeldItem('wool_red');
    p.animate(1 / 60, { moving: true, speed: 4, sprinting: true });
    return 'mesh ok, tag=' + !!p.nameTag;
  });

  /* -------------------------------------------------------------------- audio */
  out.steps.audio = step('audio', function () {
    if (!B.Sfx) return 'skipped (no Sfx)';
    return Object.keys(B.Sfx.names || {}).length + ' sounds';
  });

  /* ----------------------------------------------------------------- bots/nav */
  out.steps.bots = step('bots', function () {
    if (!B.BotBrain) return 'skipped (no BotBrain)';
    var fake = new B.Participant({ id: 'bot', name: 'Bot', isBot: true, headless: true, x: 0.5, y: 12, z: 0.5 });
    var brain = new B.BotBrain({ world: last.world, bot: fake, difficulty: 'medium', level: last.level });
    for (var i = 0; i < 60; i++) brain.update(1 / 60, { world: last.world, self: fake, participants: [fake], dt: 1 / 60 });
    return 'ran 60 ticks';
  });

  /* --------------------------------------------------------------------- net */
  out.steps.net = step('net', function () {
    if (!B.NET) return 'skipped (no NET)';
    var code = B.NET.encode({ t: 'hello', n: 42 });
    var back = B.NET.decode(code);
    if (back.n !== 42) throw new Error('roundtrip failed');
    if (!B.rooms) return 'encode ok, no rooms';
    return 'encode ' + code.length + 'B ok';
  });

  /* ------------------------------------------------------------------- render */
  window.HARNESS_FRAME = function () { renderer.render(scene, camera); };
  window.HARNESS_FRAME();
  var glErr = renderer.getContext().getError();
  if (glErr) errors.push('gl error ' + glErr);

  /* FPS probe over 40 frames */
  var frames = 0, tStart = performance.now(), raf = true;
  function tick() {
    renderer.render(scene, camera);
    frames++;
    if (frames < 40) requestAnimationFrame(tick);
    else {
      var dt = performance.now() - tStart;
      out.fps = Math.round(frames / (dt / 1000));
      out.drawCalls = renderer.info.render.calls;
      out.triangles = renderer.info.render.triangles;
      out.ok = errors.length === 0;
      window.HARNESS_RESULT = out;
    }
  }
  requestAnimationFrame(tick);

  setTimeout(function () {
    if (out.ok === undefined || out.fps === undefined) {
      out.fps = -1; out.note = 'raf throttled (headless)';
      out.ok = errors.length === 0;
      window.HARNESS_RESULT = out;
    }
  }, 1500);
})();
