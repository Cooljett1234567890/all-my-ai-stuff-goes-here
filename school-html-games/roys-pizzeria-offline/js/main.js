/* =========================================================================
   Roy's Pizzeria Offline  —  js/main.js
   Bootstrap, game loop, HUD, toasts, modals (serve / report / shop / pause),
   autosave, boss key and every remaining button in index.html.
   ========================================================================= */
(function () {
  'use strict';
  var P = (window.Pizzeria = window.Pizzeria || {});
  var D = P.data, E = P.engine, A = P.audio, ST = P.stations;
  var S = E.S;

  function $(id) { return document.getElementById(id); }

  var el = {};
  var modals = { serve: false, report: false, shop: false, pause: false };
  var shopFromReport = false;
  var shiftStartRank = null;
  var bossState = null;
  var humOn = false;
  var lastTime = 0;
  var hudCache = {};
  var clockCache = '';
  var badgeCache = {};

  /* ======================================================================
     BOOT
     ====================================================================== */
  function boot() {
    el.bossScreen = $('bossScreen');
    el.titleScreen = $('titleScreen');
    el.btnStart = $('btnStart');
    el.btnNew = $('btnNew');
    el.game = $('game');
    el.hudDay = $('hudDay');
    el.hudRank = $('hudRank');
    el.hudXp = $('hudXp');
    el.hudTips = $('hudTips');
    el.hudStars = $('hudStars');
    el.hudClock = $('hudClock');
    el.btnShop = $('btnShop');
    el.btnMute = $('btnMute');
    el.btnPause = $('btnPause');
    el.badgeOrder = $('badgeOrder');
    el.badgeTopping = $('badgeTopping');
    el.badgeBaking = $('badgeBaking');
    el.badgeCutting = $('badgeCutting');
    el.toastLayer = $('toastLayer');
    el.reactionLayer = $('reactionLayer');
    el.modalReport = $('modalReport');
    el.reportTitle = $('reportTitle');
    el.reportBody = $('reportBody');
    el.btnReportNext = $('btnReportNext');
    el.modalShop = $('modalShop');
    el.shopGrid = $('shopGrid');
    el.shopCash = $('shopCash');
    el.btnShopClose = $('btnShopClose');
    el.modalServe = $('modalServe');
    el.serveName = $('serveName');
    el.serveAvatar = $('serveAvatar');
    el.serveSpeech = $('serveSpeech');
    el.serveScores = $('serveScores');
    el.servePayout = $('servePayout');
    el.btnServeClose = $('btnServeClose');
    el.modalPause = $('modalPause');
    el.btnResume = $('btnResume');
    el.btnQuitToTitle = $('btnQuitToTitle');

    P.ui = { toast: toast, reaction: reaction };

    S.save = D.load();
    A.setMuted(!!S.save.muted);
    updateMuteBtn();

    ST.init();
    wire();
    showTitle();

    requestAnimationFrame(frame);
  }

  /* ======================================================================
     WIRING
     ====================================================================== */
  function wire() {
    el.btnStart.addEventListener('click', onStartClick);
    el.btnNew.addEventListener('click', onNewClick);
    el.btnShop.addEventListener('click', onShopClick);
    el.btnMute.addEventListener('click', toggleMute);
    el.btnPause.addEventListener('click', onPauseClick);
    el.btnReportNext.addEventListener('click', onReportNext);
    el.btnShopClose.addEventListener('click', onShopClose);
    el.btnServeClose.addEventListener('click', onServeClose);
    el.btnResume.addEventListener('click', onResume);
    el.btnQuitToTitle.addEventListener('click', onQuitToTitle);

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', unlockAudio, true);
    window.addEventListener('beforeunload', function () { if (S.save) D.save(S.save); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && S.save) D.save(S.save);
    });

    E.on('arrive', function () {
      if (E.ulen('doorbell') > 0) A.doorChime();
    });
    E.on('ticket', function () {
      A.scribble();
      setTimeout(function () { A.pin(); }, 200);
    });
    E.on('walkout', function (customer) {
      A.angry();
      toast(customer.name + ' got tired of waiting and left!', 'bad');
      reaction('😠', window.innerWidth * (0.25 + Math.random() * 0.3), window.innerHeight * 0.42);
    });
    E.on('ovenReady', function (e) {
      var lvl = E.ulen('alarm');
      if (lvl > 0) {
        A.ding();
        if (lvl > 1) toast('Oven ' + (e.slot + 1) + ': ' + e.oven.ticket.id + ' is ready!', 'good');
      }
    });
    E.on('ovenBurnt', function (e) {
      if (e.oven._burntNotified) return;
      e.oven._burntNotified = true;
      A.nope();
      toast('Oven ' + (e.slot + 1) + ': ' + e.oven.ticket.id + ' is burning!', 'bad');
    });
    E.on('ovenPut', function () { A.clunk(); });
    E.on('ovenTake', function () { A.clunk(); });
    E.on('served', function (res) { showServe(res); });
    E.on('dayEnd', function (stats) { showReport(stats); });
  }

  function unlockAudio() {
    if (A.ready()) return;
    A.unlock();
    if (S.save && S.save.muted) A.setMuted(true);
  }

  /* ======================================================================
     MAIN LOOP
     ====================================================================== */
  function frame(ts) {
    requestAnimationFrame(frame);
    var dt = lastTime ? Math.min(0.05, (ts - lastTime) / 1000) : 0;
    lastTime = ts;
    if (S.boss) return;
    E.tick(dt);
    if (S.phase !== 'title') ST.tick(dt);
    syncHud();
    syncBadges();
    syncHum();
  }

  function syncHum() {
    var any = false;
    for (var i = 0; i < 4; i++) { if (S.oven[i]) { any = true; break; } }
    var want = any && S.phase === 'shift' && !S.paused && !S.boss && !A.isMuted();
    if (want && !humOn && A.ready()) {
      humOn = true;
      A.humStart();
    } else if (!want && humOn) {
      humOn = false;
      A.humStop();
    }
  }

  /* ======================================================================
     HUD + BADGES
     ====================================================================== */
  function syncHud() {
    if (!S.save) return;
    var day = String(S.day);
    if (hudCache.day !== day) { hudCache.day = day; el.hudDay.textContent = day; }

    var rank = D.rankFor(S.save.xp), next = D.nextRank(S.save.xp);
    if (hudCache.rank !== rank.name) { hudCache.rank = rank.name; el.hudRank.textContent = rank.name; }
    var xpPct = next ? ((S.save.xp - rank.xp) / (next.xp - rank.xp)) * 100 : 100;
    xpPct = Math.round(Math.max(0, Math.min(100, xpPct)));
    if (hudCache.xp !== xpPct) { hudCache.xp = xpPct; el.hudXp.style.width = xpPct + '%'; }

    var tips = D.money(S.save.tips);
    if (hudCache.tips !== tips) { hudCache.tips = tips; el.hudTips.textContent = tips; }
    var stars = String(S.save.stars);
    if (hudCache.stars !== stars) { hudCache.stars = stars; el.hudStars.textContent = stars; }

    var mins = Math.floor(11 * 60 + S.elapsed * 2);
    if (mins > 23 * 60 + 59) mins = 23 * 60 + 59;
    var hh = Math.floor(mins / 60), mm = mins % 60;
    var ampm = hh >= 12 ? 'PM' : 'AM';
    var h12 = hh % 12; if (h12 === 0) h12 = 12;
    var ck = h12 + ':' + (mm < 10 ? '0' : '') + mm + ' ' + ampm;
    if (clockCache !== ck) { clockCache = ck; el.hudClock.textContent = ck; }
  }

  function setBadge(node, n, gold) {
    if (!node) return;
    var key = node.id;
    var c = badgeCache[key] || (badgeCache[key] = { txt: null, show: null, gold: null });
    var txt = n > 0 ? String(n) : '';
    if (c.txt !== txt) { c.txt = txt; node.textContent = txt; }
    var show = n > 0;
    if (c.show !== show) { c.show = show; node.classList.toggle('show', show); }
    if (c.gold !== gold) { c.gold = gold; node.classList.toggle('gold', gold); }
  }

  function syncBadges() {
    var lobbyN = S.lobby.length;
    var buildN = 0, cutN = 0, ovenN = 0, readyN = 0;
    for (var i = 0; i < S.tickets.length; i++) {
      var t = S.tickets[i];
      if (!t.pinned) continue;
      if (t.state === 'ordered' || t.state === 'building') buildN++;
      else if (t.state === 'cutting') cutN++;
    }
    for (var s = 0; s < 4; s++) {
      var o = S.oven[s];
      if (!o) continue;
      ovenN++;
      if (o.cook / o.max >= o.ticket.bakeAngle - 0.045) readyN++;
    }
    setBadge(el.badgeOrder, lobbyN, false);
    setBadge(el.badgeTopping, buildN, false);
    setBadge(el.badgeBaking, readyN > 0 ? readyN : ovenN, readyN > 0);
    setBadge(el.badgeCutting, cutN, false);
  }

  /* ======================================================================
     TOASTS + REACTIONS
     ====================================================================== */
  function toast(text, kind) {
    if (!el.toastLayer) return;
    while (el.toastLayer.children.length >= 4) el.toastLayer.removeChild(el.toastLayer.firstChild);
    var t = document.createElement('div');
    t.className = 'toast' + (kind ? ' ' + kind : '');
    t.textContent = text;
    el.toastLayer.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 2400);
  }

  function reaction(emoji, x, y) {
    if (!el.reactionLayer) return;
    var s = document.createElement('span');
    s.className = 'reactionItem';
    s.textContent = emoji;
    s.style.left = Math.round(x) + 'px';
    s.style.top = Math.round(y) + 'px';
    el.reactionLayer.appendChild(s);
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 1100);
  }

  /* ======================================================================
     MODALS
     ====================================================================== */
  function modalNode(name) {
    return name === 'serve' ? el.modalServe
      : name === 'report' ? el.modalReport
      : name === 'shop' ? el.modalShop
      : name === 'pause' ? el.modalPause : null;
  }

  function openModal(name) {
    modals[name] = true;
    var node = modalNode(name);
    if (node) node.classList.remove('hidden');
    syncPaused();
  }

  function closeModal(name) {
    modals[name] = false;
    var node = modalNode(name);
    if (node) node.classList.add('hidden');
    syncPaused();
  }

  function closeAllModals() {
    modals.serve = modals.report = modals.shop = modals.pause = false;
    el.modalServe.classList.add('hidden');
    el.modalReport.classList.add('hidden');
    el.modalShop.classList.add('hidden');
    el.modalPause.classList.add('hidden');
    S.paused = false;
  }

  function syncPaused() {
    S.paused = !!(modals.serve || modals.report || modals.shop || modals.pause);
  }

  /* ======================================================================
     TITLE / SHIFT START
     ====================================================================== */
  function showTitle() {
    el.titleScreen.classList.remove('hidden');
    el.game.classList.add('hidden');
    S.phase = 'title';
    var fresh = S.save.day === 1 && S.save.xp === 0 && S.save.tips === 0 && S.save.stars === 0;
    el.btnStart.textContent = fresh ? 'Start Shift · Day 1' : ('Continue Shift · Day ' + S.save.day);
    if (humOn) { humOn = false; A.humStop(); }
  }

  function startShift(day) {
    closeAllModals();
    el.titleScreen.classList.add('hidden');
    el.game.classList.remove('hidden');
    shiftStartRank = D.rankFor(S.save.xp);
    E.startShift(day);
    ST.reset();
    ST.show('order');
    S.paused = false;
    syncHud();
    syncBadges();
    D.save(S.save);
  }

  function onStartClick() {
    unlockAudio();
    A.click();
    startShift(S.save.day);
  }

  function onNewClick() {
    unlockAudio();
    A.click();
    var hasProgress = S.save.day > 1 || S.save.xp > 0 || S.save.tips > 0 || S.save.stars > 0;
    if (hasProgress && !window.confirm('Start a new game? This erases your current save.')) return;
    E.hardReset();
    A.setMuted(!!S.save.muted);
    updateMuteBtn();
    startShift(1);
  }

  /* ======================================================================
     SERVE MODAL
     ====================================================================== */
  function speechFor(t, total) {
    var critic = t.critic;
    if (total >= 92) return critic ? 'Flawless. I may have to revise my rankings.' : 'Perfection! Best pizza in the neighborhood!';
    if (total >= 80) return critic ? 'Impressive. Almost worth the trip.' : 'Mmm! That is a seriously good pizza.';
    if (total >= 65) return critic ? 'Acceptable. The crust needs work.' : 'Not bad — I would order this again.';
    if (total >= 45) return critic ? 'Disappointing. I expected much more.' : 'Hmm… it is okay, I guess.';
    return critic ? 'This is an insult to pizza. Zero stars.' : 'This is not what I ordered at all…';
  }

  function animateNumber(node, target, dur) {
    var start = 0;
    function step(ts) {
      if (!start) start = ts;
      var p = Math.min(1, (ts - start) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      node.textContent = Math.round(target * e) + '%';
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function showServe(result) {
    var t = result.ticket, g = result.grade;
    el.serveName.textContent = t.customer.name + (t.critic ? '  ★ Critic' : '');
    var mood = g.total >= 85 ? 'happy' : g.total >= 65 ? 'meh' : 'angry';
    el.serveAvatar.innerHTML = ST.avatarSVG(t.customer, mood);
    el.serveSpeech.textContent = speechFor(t, g.total);

    var rows = [
      { label: 'TOPPINGS', val: g.topping },
      { label: 'BAKE', val: g.bake },
      { label: 'CUT', val: g.cut },
      { label: 'ORDER', val: g.order }
    ];
    el.serveScores.innerHTML = '';
    var cells = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var cell = document.createElement('div');
      cell.className = 'scoreCell ' + (r.val >= 85 ? 'good' : r.val >= 65 ? 'ok' : 'bad');
      cell.innerHTML = '<div class="scLbl">' + r.label + '</div><div class="scVal">0%</div><div class="scBar"></div>';
      el.serveScores.appendChild(cell);
      cells.push({ val: r.val, valEl: cell.querySelector('.scVal'), bar: cell.querySelector('.scBar') });
    }

    var starStr = '';
    for (var s = 0; s < 3; s++) starStr += s < result.stars ? '★' : '☆';
    el.servePayout.innerHTML = '<span class="starsRow">' + starStr + '</span>Total ' + Math.round(g.total) + '% &nbsp;·&nbsp; +' + D.money(result.payout) + ' &nbsp;·&nbsp; +' + result.xp + ' XP';

    openModal('serve');
    void el.serveScores.offsetWidth;
    for (var c = 0; c < cells.length; c++) {
      (function (cell) {
        cell.bar.style.width = Math.max(0, Math.min(100, cell.val)) + '%';
        animateNumber(cell.valEl, cell.val, 700);
      })(cells[c]);
    }

    A.coins(result.stars + 2);
    if (result.stars > 0) A.star();
    var emoji = g.total >= 85 ? '🤩' : g.total >= 65 ? '😋' : g.total >= 45 ? '😐' : '😠';
    reaction(emoji, window.innerWidth * 0.5, window.innerHeight * 0.32);
    syncHud();
  }

  function advanceAfterServe() {
    var best = null, bestRank = 99;
    for (var i = 0; i < S.tickets.length; i++) {
      var t = S.tickets[i];
      if (!t.pinned || t.state === 'served' || t.abandoned) continue;
      var r = t.state === 'cutting' ? 0 : t.state === 'oven' ? 1 : 2;
      if (r < bestRank) { bestRank = r; best = t; }
    }
    if (best) ST.select(best);
    else if (S.lobby.length > 0) ST.show('order');
  }

  function onServeClose() {
    A.click();
    closeModal('serve');
    advanceAfterServe();
  }

  /* ======================================================================
     END-OF-DAY REPORT
     ====================================================================== */
  function statBox(val, label) {
    return '<div class="statBox"><b>' + val + '</b><span>' + label + '</span></div>';
  }

  function showReport(stats) {
    var s = stats || {};
    var avg = s.served ? Math.round(s.sumScore / s.served) : 0;
    var finale = S.day >= D.MAX_DAY;
    el.reportTitle.textContent = finale ? 'Day ' + S.day + ' Complete — Finale!' : 'Day ' + S.day + ' Complete';
    var html = '<div class="reportStats">' +
      statBox(s.served || 0, 'ORDERS SERVED') +
      statBox(D.money(s.tips || 0), 'TIPS EARNED') +
      statBox('+' + (s.xp || 0), 'XP GAINED') +
      statBox(s.stars || 0, 'STARS') +
      statBox(avg + '%', 'AVG SCORE') +
      statBox(Math.round(s.best || 0) + '%', 'BEST PIZZA') +
      statBox(s.lost || 0, 'WALKOUTS') +
      '</div>';
    var rank = D.rankFor(S.save.xp), next = D.nextRank(S.save.xp);
    var rankLine = 'Rank: <b>' + rank.name + '</b>';
    if (next) rankLine += ' — ' + (next.xp - S.save.xp) + ' XP to ' + next.name;
    else rankLine += ' — top rank reached!';
    html += '<div class="reportRank">' + rankLine + '</div>';
    var rankedUp = shiftStartRank && rank.name !== shiftStartRank.name;
    if (rankedUp) html += '<div class="rankUp">🎉 Rank Up! You are now a ' + rank.name + '!</div>';
    if (finale) html += '<div class="rankUp finale">🏆 All 12 days complete — Roy\'s Pizzeria is a neighborhood legend!</div>';
    el.reportBody.innerHTML = html;
    el.btnReportNext.textContent = 'Open Shop ▸';
    openModal('report');
    A.dayEnd();
    if (rankedUp) setTimeout(function () { A.star(); }, 500);
    D.save(S.save);
    syncHud();
  }

  function onReportNext() {
    A.click();
    closeModal('report');
    openShop(true);
  }

  /* ======================================================================
     UPGRADE SHOP
     ====================================================================== */
  function shopIcon(kind) {
    var o = '<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">';
    switch (kind) {
      case 'oven':
        o += '<rect x="5" y="9" width="30" height="25" rx="5" fill="#4d4a48" stroke="#1b1a19" stroke-width="2.5"/>' +
          '<rect x="10" y="15" width="20" height="13" rx="3" fill="#2b2927" stroke="#1b1a19" stroke-width="2"/>' +
          '<path d="M20 25 C16 22 17 18 20 16 C23 18 24 22 20 25Z" fill="#f2921d"/>' +
          '<circle cx="11" cy="12" r="1.6" fill="#e0433a"/><circle cx="16" cy="12" r="1.6" fill="#4fbf5a"/>';
        break;
      case 'bell':
        o += '<path d="M20 6 C13 6 11 12 11 18 L8 25 H32 L29 18 C29 12 27 6 20 6Z" fill="#f2c14e" stroke="#8a5510" stroke-width="2.5" stroke-linejoin="round"/>' +
          '<circle cx="20" cy="29" r="3.5" fill="#c98b1e" stroke="#8a5510" stroke-width="2"/>' +
          '<circle cx="20" cy="5" r="2.5" fill="#8a5510"/>';
        break;
      case 'door':
        o += '<rect x="10" y="5" width="20" height="30" rx="3" fill="#b8d9e8" stroke="#7d4416" stroke-width="2.5"/>' +
          '<rect x="14" y="9" width="12" height="9" rx="2" fill="#e9f7ff" stroke="#7d4416" stroke-width="1.6"/>' +
          '<circle cx="26" cy="23" r="2.2" fill="#f2c14e" stroke="#7d4416" stroke-width="1.4"/>';
        break;
      case 'poster':
        o += '<rect x="8" y="6" width="24" height="28" rx="2" fill="#fff4d6" stroke="#8a5626" stroke-width="2.5"/>' +
          '<path d="M12 26 L18 17 L23 23 L27 19 L30 26 Z" fill="#4fbf5a"/>' +
          '<circle cx="26" cy="13" r="3" fill="#f2921d"/>';
        break;
      case 'mitt':
        o += '<path d="M12 20 C10 12 14 7 19 8 C21 5 27 6 27 11 L29 18 C32 19 33 23 30 25 L29 31 C28 34 25 35 22 35 H17 C13 35 11 32 11 28 Z" fill="#e0433a" stroke="#7b1f14" stroke-width="2.5" stroke-linejoin="round"/>' +
          '<path d="M13 24 H28" stroke="#fff" stroke-width="2" opacity=".5"/>';
        break;
      case 'blade':
        o += '<circle cx="20" cy="17" r="10" fill="#d7dde2" stroke="#5b6670" stroke-width="2.5"/>' +
          '<circle cx="20" cy="17" r="3" fill="#5b6670"/>' +
          '<path d="M20 17 L31 29" stroke="#8a5626" stroke-width="5" stroke-linecap="round"/>' +
          '<path d="M13 12 A9 9 0 0 1 24 9" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/>';
        break;
      default:
        o += '<circle cx="20" cy="20" r="12" fill="#f2c14e" stroke="#8a5510" stroke-width="2.5"/>';
    }
    return o + '</svg>';
  }

  function renderShop() {
    el.shopCash.textContent = D.money(S.save.tips);
    var html = '';
    for (var i = 0; i < D.upgrades.length; i++) {
      var up = D.upgrades[i];
      var lvl = E.ulen(up.id);
      var cost = E.upgradeCost(up.id);
      var maxed = cost == null;
      var pips = '';
      for (var l = 0; l < up.levels.length; l++) pips += '<i class="' + (l < lvl ? 'on' : '') + '"></i>';
      html += '<div class="shopItem' + (maxed ? ' maxed' : '') + '" data-id="' + up.id + '">' +
        '<div class="siTop"><div class="siIco">' + shopIcon(up.icon) + '</div><div class="siName">' + up.name + '</div></div>' +
        '<div class="siDesc">' + up.desc + '</div>' +
        '<div class="siLvl">' + pips + '</div>' +
        '<div class="siBuy">' +
          '<span class="siCost' + (!maxed && S.save.tips < cost ? ' poor' : '') + '">' + (maxed ? 'MAXED' : D.money(cost)) + '</span>' +
          '<button class="big green siBuyBtn" data-id="' + up.id + '"' + (maxed ? ' disabled' : '') + '>' + (maxed ? 'MAX' : 'BUY') + '</button>' +
        '</div></div>';
    }
    el.shopGrid.innerHTML = html;
    var btns = el.shopGrid.querySelectorAll('.siBuyBtn');
    for (var b = 0; b < btns.length; b++) btns[b].addEventListener('click', onBuyClick);
  }

  function onBuyClick(e) {
    var id = e.currentTarget.getAttribute('data-id');
    var res = E.buy(id);
    if (res.ok) {
      A.buy();
      var up = D.upgradeById(id);
      toast(up.name + ' upgraded to Lv ' + res.level + '!', 'good');
      renderShop();
      syncHud();
    } else if (res.why === 'poor') {
      A.nope();
      toast('Not enough tips — need ' + D.money(res.cost - S.save.tips) + ' more.', 'bad');
    } else {
      A.nope();
    }
  }

  function openShop(fromReport) {
    shopFromReport = !!fromReport;
    renderShop();
    el.btnShopClose.textContent = fromReport ? 'Start Next Day ▸' : 'Back to Shift ▸';
    openModal('shop');
  }

  function onShopClick() {
    if (S.phase !== 'shift') return;
    A.click();
    openShop(false);
  }

  function onShopClose() {
    A.click();
    closeModal('shop');
    if (shopFromReport) {
      var day = E.nextDay();
      startShift(day);
    }
  }

  /* ======================================================================
     PAUSE / QUIT / MUTE / BOSS KEY
     ====================================================================== */
  function onPauseClick() {
    if (S.phase !== 'shift' || modals.pause) return;
    A.click();
    openModal('pause');
  }

  function onResume() {
    A.click();
    closeModal('pause');
  }

  function onQuitToTitle() {
    A.click();
    D.save(S.save);
    closeModal('pause');
    el.game.classList.add('hidden');
    showTitle();
  }

  function updateMuteBtn() {
    el.btnMute.textContent = A.isMuted() ? '🔇' : '🔊';
    el.btnMute.title = A.isMuted() ? 'Unmute' : 'Mute';
  }

  function toggleMute() {
    unlockAudio();
    var m = !A.isMuted();
    A.setMuted(m);
    S.save.muted = m;
    D.save(S.save);
    humOn = false;
    updateMuteBtn();
    A.click();
  }

  function toggleBoss() {
    if (!bossState) {
      bossState = { paused: S.paused, muted: A.isMuted() };
      S.boss = true;
      S.paused = true;
      A.setMuted(true);
      humOn = false;
      A.humStop();
      el.bossScreen.classList.remove('hidden');
    } else {
      var st = bossState;
      bossState = null;
      el.bossScreen.classList.add('hidden');
      S.boss = false;
      S.paused = st.paused;
      A.setMuted(st.muted);
      updateMuteBtn();
    }
  }

  function onKeyDown(e) {
    if (e.code === 'Backquote' || e.key === '~' || e.key === '`') {
      e.preventDefault();
      toggleBoss();
      return;
    }
    if (S.boss) return;
    if (e.key === 'Escape') {
      if (modals.pause) { closeModal('pause'); A.click(); }
      else if (S.phase === 'shift' && !modals.serve && !modals.report && !modals.shop) {
        openModal('pause');
        A.click();
      }
    }
  }

  /* ======================================================================
     GO
     ====================================================================== */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
