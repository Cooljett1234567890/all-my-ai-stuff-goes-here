/* js/lobby.js — serverless multiplayer.
   Two transports, one API:
     * BroadcastChannel  — same browser, any tab. Instant, zero setup.
     * WebRTC data channel — different machines, via a copied invite code.
   Host is the hub for both: guests only ever talk to the host, the host relays.
   No server, no signalling, no fetch. */
(function (BO) {
  'use strict';

  var CHANNEL = 'bloxd-offline-lan';
  var PROTOCOL = 1;

  /* ------------------------------------------------------------- encoding */

  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

  function toBase64Url(str) {
    /* utf-8 safe, url-safe alphabet so it survives chat apps and textareas */
    var bytes;
    try {
      bytes = new TextEncoder().encode(str);
    } catch (e) {
      bytes = [];
      for (var i = 0; i < str.length; i++) bytes.push(str.charCodeAt(i) & 255);
    }
    var out = '';
    for (var j = 0; j < bytes.length; j += 3) {
      var a = bytes[j], b = j + 1 < bytes.length ? bytes[j + 1] : 0, c = j + 2 < bytes.length ? bytes[j + 2] : 0;
      out += B64[a >> 2];
      out += B64[((a & 3) << 4) | (b >> 4)];
      out += j + 1 < bytes.length ? B64[((b & 15) << 2) | (c >> 6)] : '';
      out += j + 2 < bytes.length ? B64[c & 63] : '';
    }
    return out;
  }

  function fromBase64Url(str) {
    str = String(str).replace(/[^A-Za-z0-9\-_]/g, '');
    var bytes = [];
    for (var i = 0; i < str.length; i += 4) {
      var c0 = B64.indexOf(str[i]), c1 = B64.indexOf(str[i + 1] || 'A');
      var c2 = B64.indexOf(str[i + 2] || 'A'), c3 = B64.indexOf(str[i + 3] || 'A');
      bytes.push((c0 << 2) | (c1 >> 4));
      if (str[i + 2] !== undefined) bytes.push(((c1 & 15) << 4) | (c2 >> 2));
      if (str[i + 3] !== undefined) bytes.push(((c2 & 3) << 6) | c3);
    }
    try {
      return new TextDecoder().decode(new Uint8Array(bytes));
    } catch (e) {
      var s = '';
      for (var k = 0; k < bytes.length; k++) s += String.fromCharCode(bytes[k]);
      return s;
    }
  }

  /* SDP is verbose; drop the lines that only matter to the local stack */
  function squeezeSdp(sdp) {
    return sdp.split('\r\n').filter(function (line) {
      return !(/^a=(extmap-allow-mixed|ice-options|msid|rtcp-mux|ssrc|fingerprint:sha-256 .*USE)/.test(line));
    }).join('\r\n');
  }

  var NET = {
    PROTOCOL: PROTOCOL,
    available: typeof RTCPeerConnection === 'function',
    /* No STUN/TURN: host candidates only, so the game never touches the internet. */
    iceServers: [],
    encode: function (obj) { return toBase64Url(JSON.stringify(obj)); },
    decode: function (str) {
      try { return JSON.parse(fromBase64Url(str)); } catch (e) { return null; }
    },
    id: function () {
      var s = '';
      for (var i = 0; i < 6; i++) s += 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)];
      return s;
    }
  };

  /* --------------------------------------------------- WebRTC host / guest */

  function makePeer(conn, channel) {
    var peer = { id: null, channel: channel, rtt: 0, lastSeen: performance.now(), pingSent: 0 };
    return peer;
  }

  function waitIce(pc, timeout) {
    return new Promise(function (resolve) {
      if (pc.iceGatheringState === 'complete') return resolve();
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; resolve(); } }, timeout || 4000);
      pc.onicegatheringstatechange = function () {
        if (pc.iceGatheringState === 'complete' && !done) {
          done = true;
          clearTimeout(timer);
          /* let the last candidates land in localDescription */
          setTimeout(resolve, 60);
        }
      };
    });
  }

  NET.host = function (opts) {
    opts = opts || {};
    var host = {
      id: NET.id(),
      peers: new Map(),
      pending: null,
      closed: false,
      onPeer: opts.onPeer || function () { },
      onMessage: opts.onMessage || function () { },
      onClose: opts.onClose || function () { },
      _pc: null
    };

    /* Prepare the next offer. The offer is only valid for one guest, so the
       host re-arms a fresh peer connection after each acceptTicket(). */
    host.offerCode = function () { return host._offerPromise; };

    function arm() {
      var pc = new RTCPeerConnection({ iceServers: NET.iceServers });
      host._pc = pc;
      var dc = pc.createDataChannel('bloxd', { ordered: true });
      host.pending = { pc: pc, dc: dc, id: NET.id() };
      wireChannel(host.pending.id, dc);
      pc.onconnectionstatechange = function () {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
          if (host.pending && host.pending.pc === pc) host.pending = null;
        }
      };
      host._offerPromise = pc.createOffer()
        .then(function (offer) { return pc.setLocalDescription(offer); })
        .then(function () { return waitIce(pc); })
        .then(function () {
          return NET.encode({
            v: PROTOCOL,
            k: 'offer',
            room: host.roomId || '',
            name: host.name || '',
            id: host.pending ? host.pending.id : '',
            sdp: squeezeSdp(pc.localDescription.sdp)
          });
        });
      return host._offerPromise;
    }

    function wireChannel(peerId, dc) {
      dc.onopen = function () {
        var peer = host.peers.get(peerId) || { id: peerId, channel: dc, rtt: 0, lastSeen: performance.now() };
        peer.channel = dc;
        peer.open = true;
        host.peers.set(peerId, peer);
        host.onPeer(peer);
      };
      dc.onmessage = function (ev) {
        var msg = null;
        try { msg = JSON.parse(ev.data); } catch (e) { return; }
        if (!msg) return;
        if (msg.t === 'PING') { host.send(peerId, { t: 'PONG', n: msg.n }); return; }
        if (msg.t === 'PONG') {
          var peer = host.peers.get(peerId);
          if (peer && msg.n) { peer.rtt = Math.round(performance.now() - msg.n); peer.lastSeen = performance.now(); }
          return;
        }
        host.onMessage(peerId, msg);
      };
      dc.onclose = function () {
        if (host.peers.has(peerId)) {
          host.peers.delete(peerId);
          host.onClose(peerId);
        }
      };
    }

    host.acceptTicket = function (code) {
      var ticket = NET.decode(code);
      if (!ticket || ticket.k !== 'answer') throw new Error('That does not look like a join ticket.');
      if (!host.pending) throw new Error('This invite code was already used. Copy a fresh one.');
      var pending = host.pending;
      var peerId = ticket.id || pending.id || NET.id();
      var pc = pending.pc;
      wireChannel(peerId, pending.dc);
      return pc.setRemoteDescription({ type: 'answer', sdp: ticket.sdp })
        .then(function () {
          host.pending = null;
          arm();                     /* ready for the next guest */
          return peerId;
        });
    };

    host.broadcast = function (msg) {
      var data = JSON.stringify(msg);
      host.peers.forEach(function (p) {
        if (p.channel && p.channel.readyState === 'open') {
          try { p.channel.send(data); } catch (e) { }
        }
      });
    };
    host.send = function (peerId, msg) {
      var p = host.peers.get(peerId);
      if (p && p.channel && p.channel.readyState === 'open') {
        try { p.channel.send(JSON.stringify(msg)); return true; } catch (e) { }
      }
      return false;
    };
    host.ready = function () {
      if (host.pending) return Promise.resolve();
      return arm().then(function () { });
    };
    host.close = function () {
      host.closed = true;
      if (host.pending && host.pending.pc) { try { host.pending.pc.close(); } catch (e) { } }
      host.peers.forEach(function (p) { try { p.channel.close(); } catch (e) { } });
      host.peers.clear();
    };

    arm();
    return host;
  };

  NET.join = function (opts) {
    opts = opts || {};
    var invite = NET.decode(opts.inviteCode);
    if (!invite || invite.k !== 'offer') throw new Error('Invite code is invalid or incomplete.');

    var guest = {
      id: NET.id(),
      room: invite.room,
      open: false,
      closed: false,
      channel: null
    };
    var pc = new RTCPeerConnection({ iceServers: NET.iceServers });
    guest._pc = pc;

    pc.ondatachannel = function (ev) {
      guest.channel = ev.channel;
      guest.channel.onopen = function () {
        guest.open = true;
        if (opts.onOpen) opts.onOpen(guest);
      };
      guest.channel.onmessage = function (e) {
        var msg = null;
        try { msg = JSON.parse(e.data); } catch (err) { return; }
        if (!msg) return;
        if (msg.t === 'PING') { guest.send({ t: 'PONG', n: msg.n }); return; }
        if (opts.onMessage) opts.onMessage(msg);
      };
      guest.channel.onclose = function () {
        guest.closed = true;
        if (opts.onClose) opts.onClose();
      };
    };

    guest._answer = pc.setRemoteDescription({ type: 'offer', sdp: invite.sdp })
      .then(function () { return pc.createAnswer(); })
      .then(function (answer) { return pc.setLocalDescription(answer); })
      .then(function () { return waitIce(pc); })
      .then(function () {
        return NET.encode({
          v: PROTOCOL,
          k: 'answer',
          id: guest.id,
          room: invite.room,
          name: opts.name || '',
          sdp: squeezeSdp(pc.localDescription.sdp)
        });
      });

    guest.answerTicket = function () { return guest._answer; };
    guest.send = function (msg) {
      if (guest.channel && guest.channel.readyState === 'open') {
        try { guest.channel.send(JSON.stringify(msg)); return true; } catch (e) { }
      }
      return false;
    };
    guest.close = function () {
      guest.closed = true;
      try { pc.close(); } catch (e) { }
    };
    return guest;
  };

  BO.NET = NET;

  /* ============================================================ room layer */

  var rooms = {
    _rooms: new Map(),        /* rooms I host */
    _joined: new Map(),       /* rooms I joined */
    _seen: new Map(),         /* rooms announced by other tabs */
    _listeners: {},
    localName: 'Player',
    _bc: null
  };

  function emit(evt, data) {
    var ls = rooms._listeners[evt] || [];
    for (var i = 0; i < ls.length; i++) {
      try { ls[i](data); } catch (e) { }
    }
  }

  function bc() {
    if (rooms._bc || typeof BroadcastChannel !== 'function') return rooms._bc;
    rooms._bc = new BroadcastChannel(CHANNEL);
    rooms._bc.onmessage = function (ev) {
      var m = ev.data;
      if (!m || m.v !== PROTOCOL) return;
      if (m.t === 'announce') {
        if (m.room && m.room.hostId !== myId()) {
          rooms._seen.set(m.room.id, m.room);
          rooms._seen.get(m.room.id).seen = performance.now();
          emit('rooms-changed');
        }
        return;
      }
      if (m.t === 'discover') {
        rooms._rooms.forEach(function (r) { if (r.state === 'lobby') announce(r); });
        return;
      }
      if (m.t === 'relay') {
        var target = m.to;
        if (target === myId()) deliverRelay(m);
        return;
      }
    };
    return rooms._bc;
  }

  function myId() {
    if (!rooms._myId) rooms._myId = NET.id() + NET.id().slice(0, 2);
    return rooms._myId;
  }

  function announce(room) {
    var b = bc();
    if (!b) return;
    b.postMessage({
      v: PROTOCOL, t: 'announce',
      room: {
        id: room.id, name: room.name, host: room.hostName, hostId: myId(),
        mode: room.mode, players: room.players.length, capacity: room.capacity,
        state: room.state
      }
    });
  }

  function deliverRelay(m) {
    /* a relay addressed to me: either as the host of a room or as a guest in one */
    var hosted = rooms._rooms.get(m.roomId);
    if (hosted) { hosted._receiveLocal(m.from, m.payload); return; }
    var joined = rooms._joined.get(m.roomId);
    if (joined && !joined.isHost) joined._receive(m.payload);
  }

  function relay(fromId, roomId, toId, payload) {
    var b = bc();
    if (!b) return;
    b.postMessage({ v: PROTOCOL, t: 'relay', from: fromId, to: toId, roomId: roomId, payload: payload });
  }

  /* ------------------------------------------------------------- Room model */

  function makeRoom(cfg) {
    var room = {
      id: cfg.id || (NET.id() + NET.id().slice(0, 2)),
      name: cfg.name || 'Room',
      isHost: !!cfg.isHost,
      hostName: cfg.hostName || cfg.playerName || 'Host',
      hostId: cfg.isHost ? myId() : cfg.hostId,
      localId: cfg.isHost ? myId() : myId(),
      players: [],
      state: 'lobby',
      mode: cfg.mode || 'bedwars',
      difficulty: cfg.difficulty || 'medium',
      fillBots: false,
      maxBots: 3,
      capacity: cfg.capacity || 8,
      transport: cfg.transport || 'bc',
      _listeners: {},
      _botCounter: 0,
      netHost: null,
      netGuest: null,
      _lastState: 0,
      _relayQueue: []
    };

    room.on = function (evt, cb) {
      (room._listeners[evt] = room._listeners[evt] || []).push(cb);
      return room;
    };
    room.emit = function (evt, data) {
      var ls = room._listeners[evt] || [];
      for (var i = 0; i < ls.length; i++) {
        try { ls[i](data, room); } catch (e) { }
      }
      emit('room:' + evt, { room: room, data: data });
    };

    /* ------- players ------- */

    function addPlayer(p) {
      if (room.players.length >= room.capacity) return false;
      for (var i = 0; i < room.players.length; i++) {
        if (room.players[i].id === p.id) { return false; }
      }
      room.players.push(p);
      room.emit('players', room.players);
      return true;
    }

    function removePlayer(id) {
      var before = room.players.length;
      room.players = room.players.filter(function (p) { return p.id !== id; });
      if (room.players.length !== before) room.emit('players', room.players);
      return room.players.length !== before;
    }

    room.addPlayer = addPlayer;
    room.removePlayer = removePlayer;

    /* ------- local transport (BroadcastChannel) ------- */

    room._sendLocal = function (payload) {
      if (room.isHost) {
        /* host fan-out to guests */
        var targets = room.players.filter(function (p) { return !p.bot && p.id !== room.localId; });
        targets.forEach(function (p) {
          if (p.link) return;                  /* WebRTC peers use the data channel */
          relay(room.localId, room.id, p.id, payload);
        });
      } else {
        relay(room.localId, room.id, room.hostId, payload);
      }
    };

    room.send = function (msg) {
      if (room.isHost) {
        room.broadcast(msg);
      } else {
        if (room.netGuest) room.netGuest.send(msg);
        else room._sendLocal(msg);
      }
    };

    room.broadcast = function (msg) {
      if (room.netHost) room.netHost.broadcast(msg);
      for (var i = 0; i < room.players.length; i++) {
        var p = room.players[i];
        if (p.bot || p.id === room.localId || p.link) continue;
        relay(room.localId, room.id, p.id, msg);
      }
    };

    /* ------- host packet handling ------- */

    room._receiveLocal = function (fromId, msg) {
      if (!room.isHost) {
        /* guest receiving from host */
        room._receive(msg);
        return;
      }
      room._handle(fromId, msg);
    };

    room._handle = function (fromId, msg) {
      if (!msg || !msg.t) return;
      var guest = null;
      for (var i = 0; i < room.players.length; i++) if (room.players[i].id === fromId) guest = room.players[i];

      switch (msg.t) {
        case 'HELLO':
          if (!guest) {
            guest = { id: fromId, name: (msg.name || 'Player').slice(0, 16), team: '', kills: 0, deaths: 0, bot: false };
            if (!addPlayer(guest)) {
              room.sendTo && room.sendTo(fromId, { t: 'ROOM_FULL' });
              return;
            }
            assignTeams();
            /* answer this guest directly and refresh everyone else */
            relay(room.localId, room.id, fromId, { t: 'LOBBY_STATE', state: room.snapshot() });
            room.broadcast({ t: 'LOBBY_STATE', state: room.snapshot() });
            room.emit('players', room.players);
          }
          break;
        case 'PLAYER_JOIN':
          break;
        case 'PLAYER_LEAVE':
          removePlayer(fromId);
          room.broadcast({ t: 'LOBBY_STATE', state: room.snapshot() });
          break;
        case 'SET_MODE':
          /* only the host may change settings; guests are ignored */
          break;
        default:
          room.emit('message', { from: fromId, msg: msg });
          break;
      }
    };

    room._receive = function (msg) {
      if (!msg || !msg.t) return;
      switch (msg.t) {
        case 'LOBBY_STATE':
          room.players = (msg.state.players || []).slice();
          room.mode = msg.state.mode || room.mode;
          room.difficulty = msg.state.difficulty || room.difficulty;
          room.fillBots = !!msg.state.fillBots;
          room.hostName = msg.state.hostName || room.hostName;
          room.emit('players', room.players);
          room.emit('settings', room.snapshot());
          break;
        case 'START_ROUND':
          room.state = 'playing';
          room.emit('start', msg.payload || {});
          break;
        case 'CONTINUE':
          room.state = 'playing';
          room.emit('continue', msg.payload || {});
          break;
        case 'PAUSE':
          room.state = 'paused';
          room.emit('pause', msg.payload || {});
          break;
        case 'ROOM_CLOSED':
          room.state = 'closed';
          room.emit('closed', msg);
          break;
        default:
          room.emit('message', { from: msg.from || 'host', msg: msg });
          break;
      }
    };

    /* ------- settings (host only) ------- */

    room.setMode = function (id) {
      if (!room.isHost) return false;
      room.mode = id;
      room.emit('settings', room.snapshot());
      room.broadcast({ t: 'LOBBY_STATE', state: room.snapshot() });
      announce(room);
      return true;
    };
    room.setDifficulty = function (d) {
      if (!room.isHost) return false;
      room.difficulty = d;
      room.emit('settings', room.snapshot());
      room.broadcast({ t: 'LOBBY_STATE', state: room.snapshot() });
      return true;
    };
    room.setFillBots = function (on) {
      if (!room.isHost) return false;
      room.fillBots = !!on;
      room.emit('settings', room.snapshot());
      room.broadcast({ t: 'LOBBY_STATE', state: room.snapshot() });
      return true;
    };

    function assignTeams() {
      var names = ['red', 'blue', 'green', 'yellow'];
      var humans = room.players.filter(function (p) { return !p.bot; });
      humans.forEach(function (p, i) {
        if (!p.team) p.team = names[i % names.length];
      });
    }
    room.assignTeams = assignTeams;

    room.snapshot = function () {
      return {
        id: room.id, name: room.name, hostName: room.hostName, hostId: room.hostId,
        mode: room.mode, difficulty: room.difficulty, fillBots: room.fillBots,
        capacity: room.capacity, state: room.state,
        players: room.players.map(function (p) {
          return { id: p.id, name: p.name, team: p.team, kills: p.kills || 0, deaths: p.deaths || 0, bot: !!p.bot, host: p.id === room.hostId };
        })
      };
    };

    /* ------- bots filling the lobby ------- */

    room.fillBotSlots = function (count) {
      var target = Math.max(0, Math.min(count == null ? (room.capacity - room.players.length) : count, room.capacity - room.players.length));
      var names = ['Alex', 'Zuri', 'Rook', 'Pip', 'Vex', 'Nova', 'Bo'];
      var teams = ['red', 'blue', 'green', 'yellow'];
      for (var i = 0; i < target; i++) {
        var used = room.players.map(function (p) { return p.team; });
        var team = teams.find(function (t) { return used.indexOf(t) < 0; }) || teams[i % 4];
        room.players.push({
          id: 'bot-' + (++room._botCounter),
          name: names[i % names.length],
          team: team,
          kills: 0, deaths: 0, bot: true
        });
      }
      room.emit('players', room.players);
    };

    room.humanCount = function () {
      return room.players.filter(function (p) { return !p.bot; }).length;
    };
    room.botCount = function () {
      return room.players.filter(function (p) { return p.bot; }).length;
    };
    room.isFull = function () { return room.players.length >= room.capacity; };

    /* ------- round lifecycle ------- */

    room.start = function (payload) {
      if (!room.isHost) return false;
      room.state = 'playing';
      var snap = room.snapshot();
      room.broadcast({ t: 'START_ROUND', payload: { state: snap, seed: payload && payload.seed, mode: room.mode, difficulty: room.difficulty } });
      room.emit('start', { state: snap, seed: payload && payload.seed, mode: room.mode, difficulty: room.difficulty });
      return true;
    };

    room.continueRound = function (payload) {
      if (!room.isHost) return false;
      room.state = 'playing';
      var snap = room.snapshot();
      room.broadcast({ t: 'CONTINUE', payload: { state: snap, seed: payload && payload.seed } });
      room.emit('continue', { state: snap, seed: payload && payload.seed });
      return true;
    };

    room.pauseToLobby = function () {
      if (!room.isHost) return false;
      room.state = 'paused';
      room.broadcast({ t: 'PAUSE', payload: { state: room.snapshot() } });
      room.emit('pause', { state: room.snapshot() });
      return true;
    };

    room.stop = function () {
      if (!room.isHost) {
        room.close();
        return true;
      }
      room.state = 'closed';
      room.broadcast({ t: 'ROOM_CLOSED' });
      room.emit('closed', { reason: 'host-stopped' });
      rooms._rooms.delete(room.id);
      try { if (room.netHost) room.netHost.close(); } catch (e) { }
      var b = bc();
      if (b) b.postMessage({ v: PROTOCOL, t: 'announce', room: { id: room.id, closed: true, hostId: myId() } });
      return true;
    };

    room.close = function () {
      if (room.netHost) { try { room.netHost.close(); } catch (e) { } }
      if (room.netGuest) { try { room.netGuest.close(); } catch (e) { } }
      rooms._joined.delete(room.id);
      rooms._rooms.delete(room.id);
      if (room.isHost) {
        var b = bc();
        if (b) b.postMessage({ v: PROTOCOL, t: 'announce', room: { id: room.id, closed: true, hostId: myId() } });
      }
      room.state = 'closed';
    };

    room.leave = function () {
      if (room.isHost) return room.stop();
      room.send({ t: 'PLAYER_LEAVE' });
      room.close();
      return true;
    };

    /* ------- invite codes (WebRTC path) ------- */

    room.inviteCode = function () {
      if (!room.netHost) return Promise.resolve('');
      return room.netHost.offerCode();
    };

    room.acceptTicket = function (code) {
      if (!room.netHost) return Promise.reject(new Error('Not hosting a WebRTC room.'));
      return room.netHost.acceptTicket(code).then(function (peerId) {
        return peerId;
      });
    };

    /* Fired by the WebRTC layer whenever a peer finishes connecting. */
    room._onPeer = function (peer) {
      room.players.push({
        id: peer.id, name: (peer.name || 'Player').slice(0, 16), team: '',
        kills: 0, deaths: 0, bot: false, link: peer.id
      });
      assignTeams();
      room.emit('players', room.players);
      room.netHost.send(peer.id, { t: 'LOBBY_STATE', state: room.snapshot() });
    };

    room._receiveRemote = function (peerId, msg) {
      room._handle(peerId, msg);
    };

    room._receive = room._receive;

    return room;
  }

  /* ------------------------------------------------------------------- API */

  rooms.on = function (evt, cb) {
    (rooms._listeners[evt] = rooms._listeners[evt] || []).push(cb);
  };

  rooms.list = function () {
    var now = performance.now();
    var out = [];
    rooms._seen.forEach(function (r, id) {
      if (r.closed) { rooms._seen.delete(id); return; }
      if (now - (r.seen || 0) > 6000) { rooms._seen.delete(id); return; }
      if (rooms._rooms.has(id)) return;         /* my own room is not in the browser */
      out.push(r);
    });
    return out;
  };

  rooms.discover = function () {
    var b = bc();
    if (b) b.postMessage({ v: PROTOCOL, t: 'discover' });
  };

  rooms.create = function (cfg) {
    cfg = cfg || {};
    var room = makeRoom({
      isHost: true,
      name: cfg.name || ((cfg.playerName || 'Player') + "'s room"),
      playerName: cfg.playerName || 'Player',
      hostName: cfg.playerName || 'Player',
      mode: cfg.mode || 'bedwars',
      capacity: cfg.capacity || 8,
      transport: 'bc'
    });
    room.players.push({
      id: room.localId, name: cfg.playerName || 'Player', team: 'red',
      kills: 0, deaths: 0, bot: false, host: true
    });
    rooms._rooms.set(room.id, room);
    bc();
    announce(room);

    /* WebRTC hub is armed lazily so the invite code is ready when asked for */
    if (NET.available) {
      room.netHost = NET.host({
        onPeer: function (peer) { room._onPeer(peer); },
        onMessage: function (peerId, msg) { room._receiveRemote(peerId, msg); },
        onClose: function (peerId) {
          room.removePlayer(peerId);
          room.broadcast({ t: 'LOBBY_STATE', state: room.snapshot() });
        }
      });
    }

    /* keep announcing so late-opening tabs see the room */
    room._heartbeat = setInterval(function () {
      if (room.state === 'closed') { clearInterval(room._heartbeat); return; }
      announce(room);
    }, 2000);

    emit('rooms-changed');
    return room;
  };

  /* Join a room advertised on BroadcastChannel (same browser / same machine). */
  rooms.join = function (roomId, playerName, opts) {
    var info = rooms._seen.get(roomId);
    var hostId = info ? info.hostId : (opts && opts.hostId);
    var room = makeRoom({
      isHost: false,
      id: roomId,
      name: info ? info.name : (opts && opts.name) || 'Room',
      hostName: info ? info.host : (opts && opts.hostName) || 'Host',
      hostId: hostId,
      mode: info ? info.mode : 'bedwars',
      capacity: info ? info.capacity : 8,
      transport: 'bc'
    });
    rooms._joined.set(roomId, room);
    room.players.push({
      id: room.localId, name: playerName || 'Player', team: '',
      kills: 0, deaths: 0, bot: false
    });
    room._sendLocal({ t: 'HELLO', name: playerName || 'Player' });

    room._poller = setInterval(function () {
      if (room.state === 'closed') { clearInterval(room._poller); return; }
      /* re-request the lobby state until the host answers */
      if (room.players.length <= 1) room._sendLocal({ t: 'HELLO', name: playerName || 'Player' });
    }, 1500);

    return room;
  };

  /* Join across machines. Two-step: the guest creates an answer ticket, the
     caller shows it to the user, and the host pastes it in. */
  rooms.joinWithCode = function (inviteCode, playerName) {
    var guest = NET.join({
      inviteCode: inviteCode,
      name: playerName,
      onMessage: function (msg) { room._receive(msg); },
      onClose: function () { room.state = 'closed'; room.emit('closed', { reason: 'host-closed' }); }
    });
    var room = makeRoom({
      isHost: false,
      id: guest.room || NET.id(),
      name: 'Room',
      hostName: 'Host',
      mode: 'bedwars',
      transport: 'rtc'
    });
    room.netGuest = guest;
    room.localId = guest.id;
    room.players.push({ id: guest.id, name: playerName || 'Player', team: '', kills: 0, deaths: 0, bot: false });
    room.answerTicket = function () { return guest.answerTicket(); };
    rooms._joined.set(room.id, room);
    return room;
  };

  rooms.leave = function (room) {
    if (!room) return;
    if (room._heartbeat) clearInterval(room._heartbeat);
    if (room._poller) clearInterval(room._poller);
    room.leave();
    emit('rooms-changed');
  };

  rooms.all = function () {
    var out = [];
    rooms._rooms.forEach(function (r) { out.push(r); });
    rooms._joined.forEach(function (r) { out.push(r); });
    return out;
  };

  /* Local transport is always available; WebRTC needs a real browser stack. */
  rooms.localAvailable = typeof BroadcastChannel === 'function';

  BO.rooms = rooms;

  /* prune stale room advertisements */
  setInterval(function () {
    var changed = false;
    var now = performance.now();
    rooms._seen.forEach(function (r, id) {
      if (now - (r.seen || 0) > 6000) { rooms._seen.delete(id); changed = true; }
    });
    if (changed) emit('rooms-changed');
  }, 2500);
})(window.BloxdOffline = window.BloxdOffline || {});
