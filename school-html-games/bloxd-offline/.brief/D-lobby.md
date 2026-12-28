# TASK D — js/lobby.js (BO.NET + BO.rooms) serverless P2P rooms

Own exactly one file: js/lobby.js. Read .brief/COMMON.md first.

Two layers, both pure JS, no server:

1) BO.NET transport
   BO.NET.PROTOCOL = 1
   BO.NET.id() -> 6-char code
   BO.NET.encode(obj) / BO.NET.decode(str)   // compact JSON -> base64url; must
        survive SDP newlines; prefix with a version byte; support chunked long SDP
        (an offer is ~2-4 KB, must fit in one <textarea> comfortably — canvas-free
        compression: strip unnecessary SDP lines, keep m=/a=ice/c= lines).
   BO.NET.host({ onPeer, onClose, onMessage }) -> Host
        host.offerCode()          -> string   (single base64 bundle for the *next* guest)
        host.acceptTicket(code)   -> peerId   (completes the guest's answer)
        host.broadcast(msg) / host.send(peerId,msg)
        host.peers: Map<peerId, {id, channel, rtt, lastSeen}>
        host.close()
   BO.NET.join({ inviteCode, onMessage, onClose, onOpen }) -> Guest
        guest.answerTicket() -> string        (guest copies this back to the host)
        guest.send(msg) / guest.close()
        guest.open (bool)
   - RTCPeerConnection with iceServers STUN google + host candidates; data channel
     label 'bloxd', ordered+reliable. Host is the hub: guests only talk to the host.
   - JSON messages over the channel; add a tiny sequence number and ping/pong so
     host.peers[].rtt is real (used by the UI).
   - Connection timeout ~20 s with a clear error string on failure.
   - 20 Hz snapshot batching is the caller's job; NET just moves bytes.
   - Must not throw when RTCPeerConnection is missing: set BO.NET.available=false.

2) BO.rooms manager (uses NET + BroadcastChannel('bloxd-offline-lan'))
   BO.rooms.create({name, playerName, mode, capacity=8}) -> Room
   BO.rooms.list() -> [{id, name, host, mode, players, capacity, local:true|false}]
   BO.rooms.join(roomId, playerName) -> Room      // local BroadcastChannel join
   BO.rooms.joinWithCode(inviteCode, playerName)  // NET.join flow (returns Room with .answerTicket())
   BO.rooms.leave(room) / BO.rooms.on(event, cb)  // 'rooms-changed', 'error'

   Room = {
     id, name, isHost, state:'lobby'|'playing'|'paused'|'ended',
     players: [{id, name, team, ready, kills, bot, host}], localId,
     mode, difficulty, fillBots, maxBots, capacity, hostName,
     setMode(id), setDifficulty(d), setFillBots(bool),
     start(payload), continueRound(), pauseToLobby(), stop(), send(msg), on(evt, cb),
     inviteCode(), acceptTicket(code), broadcast(msg), close()
   }
   Events: 'players', 'state', 'start', 'continue', 'pause', 'stop', 'message',
           'closed', 'error'.

   Packet types (exact strings): HELLO, WELCOME, PLAYER_JOIN, PLAYER_LEAVE,
   LOBBY_STATE, SET_MODE, SET_DIFF, SET_FILL, START_ROUND, STATE, BLOCK_SET,
   BLOCK_BREAK, BED_BREAK, DAMAGE, KILL, SCORE, ROUND_END, CONTINUE, PAUSE,
   ROOM_CLOSED, CHAT, PING, PONG.

   BroadcastChannel is also how a room created in tab A shows up in tab B's
   browser list within ~200 ms (announce on create, on join, on state change,
   and every 2 s heartbeat; prune after 6 s silence). Room codes for same-device
   tabs are the room id itself, so "join by code" works without WebRTC on one
   machine — implement BOTH paths, prefer the local one when BroadcastChannel
   sees the room (that is what makes it feel instant on a school Chromebook).

   Host authority: only isHost may start/continue/pause/stop; guests that send
   those packets are ignored. On stop() the host broadcasts ROOM_CLOSED, closes
   every channel, deletes the room, and emits 'closed' locally; guests emit
   'closed' too and must be able to return to the boot screen.

   main.js needs these extra helpers used for hybrid bot-filling:
     Room.fillBotSlots(botNames) -> adds synthetic players with bot:true
     Room.humanCount() / Room.isFull()

Verification (do this yourself, it is the risky part):
  Write test/check_lobby.js that, via playwright (NODE_PATH as in COMMON.md),
  opens the same harness page twice, creates a room in page A, joins from page B
  over BroadcastChannel, sends a message each way, and asserts delivery both
  ways plus correct player counts. ALSO write a pure-WebRTC loopback check inside
  one page (two RTCPeerConnections, offer/answer/ticket exchange, datachannel
  message round trip) since that path cannot be tested across two pages easily;
  it must pass in headless Chromium. Print PASS/FAIL per assertion.
  Report the exact assertions and results.
