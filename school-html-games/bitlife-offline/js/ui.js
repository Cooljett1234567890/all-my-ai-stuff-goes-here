/* ==========================================================================
   BitLife Offline — js/ui.js
   DOM rendering, menus, modals, creator, tombstone, graveyard, toasts.
   UI never mutates game state directly: it calls engine functions and
   re-renders. All dynamic text goes through textContent or esc().
   ========================================================================== */
window.BitSim = window.BitSim || {};

(function () {
  'use strict';

  var TAB_LABELS = {
    occupation: 'OCCUPATION',
    assets: 'ASSETS',
    relationships: 'RELATIONSHIPS',
    activities: 'ACTIVITIES'
  };

  var DELTA_LABELS = {
    happiness: 'Happiness',
    health: 'Health',
    smarts: 'Smarts',
    looks: 'Looks',
    karma: 'Karma',
    money: 'Money'
  };

  var EVENT_EMOJIS = ['🎲', '🎭', '🎈', '🧩', '🍀', '🎯', '💡', '📚', '🏆', '🎨', '🎸', '🚀', '🧁', '🐾', '💌', '🌪️', '🧠', '💰'];

  var INTERVIEW_QUESTIONS = [
    {
      q: 'Why do you want to work here?',
      answers: [
        { label: 'I need money, and you have some.', roll: 0.86 },
        { label: 'I have been a fan of this company since birth.', roll: 0.56 },
        { label: 'Honestly? No idea. I clicked the wrong listing.', roll: 0.24 }
      ]
    },
    {
      q: 'What is your greatest weakness?',
      answers: [
        { label: 'I care too much about doing a good job.', roll: 0.82 },
        { label: 'I sometimes answer interview questions honestly.', roll: 0.55 },
        { label: 'I am not sure. Let me ask my mom.', roll: 0.2 }
      ]
    },
    {
      q: 'Where do you see yourself in five years?',
      answers: [
        { label: 'Doing your job, but with better chairs.', roll: 0.78 },
        { label: 'Still figuring it out, but I learn fast.', roll: 0.6 },
        { label: 'On a beach, financially independent of this job.', roll: 0.25 }
      ]
    },
    {
      q: 'Why should we hire you?',
      answers: [
        { label: 'I show up. On time. Mostly.', roll: 0.82 },
        { label: 'I am a quick learner and I make good coffee.', roll: 0.6 },
        { label: 'You seem nice and I am running out of options.', roll: 0.3 }
      ]
    }
  ];

  var els = {};
  var currentGame = null;
  var activeTab = null;
  var lastRenderedIndex = 0;
  var feedGameRef = null;
  var feedMode = 'log';

  var _externalDockLock = true;
  var _modalOpen = false;
  var _tombstoneOpen = false;
  var _graveyardOpen = false;
  var _creatorOpen = false;

  var _modalClose = null;
  var _pendingEvent = null;
  var _outcomeContinue = null;
  var _pendingInterview = null;
  var _creatorWired = false;
  var _onCreate = null;
  var _inited = false;

  var api = {
    init: init,
    renderAll: renderAll,
    renderFeed: renderFeed,
    renderHeader: renderHeader,
    renderStats: renderStats,
    renderDock: renderDock,
    renderTabStrip: renderTabStrip,
    setTab: setTab,
    getActiveTab: getActiveTab,
    showEvent: showEvent,
    showOutcome: showOutcome,
    showToast: showToast,
    showTombstone: showTombstone,
    hideTombstone: hideTombstone,
    showGraveyard: showGraveyard,
    hideGraveyard: hideGraveyard,
    showCreator: showCreator,
    hideCreator: hideCreator,
    setResumeAvailable: setResumeAvailable,
    modal: modal,
    confirm: confirm,
    numberPrompt: numberPrompt,
    toggleTheme: toggleTheme,
    isDark: isDark,
    autoScroll: autoScroll,
    setBossMode: setBossMode,
    disableDock: disableDock,
    setGame: setGame,
    refresh: refresh,
    updateThemeIcon: updateThemeIcon,
    updateMuteIcon: updateMuteIcon,
    esc: esc
  };

  /* -------------------------------------------------------------- helpers -- */

  function eng() {
    return window.BitSim && window.BitSim.engine ? window.BitSim.engine : null;
  }

  function audio(name) {
    try {
      var a = window.BitSim && window.BitSim.audio;
      if (a && typeof a[name] === 'function') a[name]();
    } catch (e) {}
  }

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clearEl(node) {
    if (!node) return;
    try { node.innerHTML = ''; } catch (e) {}
    if (Array.isArray(node.children)) node.children.length = 0;
  }

  function clampNum(v, lo, hi) {
    var n = Number(v);
    if (!isFinite(n)) n = lo;
    if (n < lo) return lo;
    if (n > hi) return hi;
    return n;
  }

  function safeFixed(v, digits) {
    var n = Number(v);
    if (!isFinite(n)) n = 0;
    return n.toFixed(digits === undefined ? 2 : digits);
  }

  function notifyChange() {
    if (typeof api.onChange === 'function') {
      try { api.onChange(); } catch (e) {}
    }
  }

  function applyDockLock() {
    var locked = _externalDockLock || _modalOpen || _tombstoneOpen || _graveyardOpen || _creatorOpen || !!(currentGame && !currentGame.alive);
    var dock = els.dock;
    if (dock) {
      if (locked) dock.classList.add('is-disabled');
      else dock.classList.remove('is-disabled');
      dock.setAttribute('aria-disabled', locked ? 'true' : 'false');
    }
    var ids = ['btn-age', 'dock-tab-occupation', 'dock-tab-assets', 'dock-tab-relationships', 'dock-tab-activities'];
    for (var i = 0; i < ids.length; i++) {
      var b = els[ids[i]];
      if (b) b.disabled = locked;
    }
  }

  function openModalLayer() {
    _modalOpen = true;
    var layer = els['modal-layer'];
    if (layer) layer.hidden = false;
    applyDockLock();
  }

  function closeModalLayer() {
    _modalOpen = false;
    var layer = els['modal-layer'];
    if (layer) {
      clearEl(layer);
      layer.hidden = true;
      layer.onclick = null;
    }
    _modalClose = null;
    applyDockLock();
  }

  function closeModal() {
    if (typeof _modalClose === 'function') {
      try { _modalClose(); } catch (e) { closeModalLayer(); }
    } else {
      closeModalLayer();
    }
  }

  function updateThemeIcon() {
    var btn = els['theme-toggle'];
    if (!btn) return;
    var dark = isDark();
    btn.textContent = dark ? '☀️' : '🌙';
    btn.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  }

  function updateMuteIcon() {
    var btn = els['mute-toggle'];
    if (!btn) return;
    var muted = !!(window.BitSim && window.BitSim.audio && window.BitSim.audio.muted);
    btn.textContent = muted ? '🔇' : '🔊';
    btn.title = muted ? 'Unmute sounds' : 'Mute sounds';
    btn.setAttribute('aria-label', muted ? 'Unmute sounds' : 'Mute sounds');
    if (muted) btn.classList.add('is-on');
    else btn.classList.remove('is-on');
  }

  /* ----------------------------------------------------------------- init -- */

  function init() {
    if (_inited) return;
    _inited = true;
    var ids = [
      'app', 'device', 'header', 'header-avatar', 'header-name', 'header-status',
      'header-money', 'header-money-label', 'header-edit', 'theme-toggle', 'mute-toggle',
      'tab-strip', 'tab-strip-label', 'tab-strip-close', 'feed', 'dock', 'btn-age',
      'dock-tab-occupation', 'dock-tab-assets', 'dock-tab-relationships', 'dock-tab-activities',
      'creator', 'creator-form', 'creator-preview', 'creator-random', 'creator-start',
      'creator-name', 'creator-gender', 'creator-country', 'creator-graveyard', 'creator-continue',
      'modal-layer', 'tombstone-layer', 'graveyard-layer', 'boss-layer', 'toast-layer'
    ];
    for (var i = 0; i < ids.length; i++) {
      els[ids[i]] = document.getElementById(ids[i]);
    }
    var statKeys = ['happiness', 'health', 'smarts', 'looks'];
    for (var s = 0; s < statKeys.length; s++) {
      var k = statKeys[s];
      els['stat-' + k] = document.getElementById('stat-' + k);
      els['stat-' + k + '-val'] = document.getElementById('stat-' + k + '-val');
      var bar = null;
      try { bar = document.querySelector ? document.querySelector('#stat-row-' + k + ' .stat-bar') : null; } catch (e) { bar = null; }
      els['stat-bar-' + k] = bar;
    }
    var prev = els['creator-preview'];
    if (prev && prev.querySelector) {
      try {
        els.previewAvatar = prev.querySelector('.preview-avatar');
        els.previewName = prev.querySelector('.preview-name');
        els.previewMeta = prev.querySelector('.preview-meta');
      } catch (e) {}
    }
    loadTheme();
    updateThemeIcon();
    updateMuteIcon();
    try {
      if (document.addEventListener) {
        document.addEventListener('click', onDocumentClick);
        document.addEventListener('keydown', onDocumentKeydown);
      }
    } catch (e) {}
    applyDockLock();
  }

  function loadTheme() {
    var saved = null;
    try {
      if (window.localStorage) saved = window.localStorage.getItem((eng() && eng().saveSlots.THEME) || 'bitlife.theme');
    } catch (e) {}
    var dark = saved === 'dark';
    if (saved !== 'dark' && saved !== 'light') {
      try { dark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); } catch (e) { dark = false; }
    }
    try { document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light'); } catch (e) {}
  }

  function isDark() {
    try { return document.documentElement.getAttribute('data-theme') === 'dark'; } catch (e) { return false; }
  }

  function toggleTheme() {
    var dark = !isDark();
    try { document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light'); } catch (e) {}
    try {
      if (window.localStorage) window.localStorage.setItem((eng() && eng().saveSlots.THEME) || 'bitlife.theme', dark ? 'dark' : 'light');
    } catch (e) {}
    updateThemeIcon();
    return dark;
  }

  /* ------------------------------------------------------- delegated input -- */

  function onDocumentClick(e) {
    var target = e && e.target;
    if (!target || !target.closest) return;
    var node = target.closest('[data-action]');
    if (!node) return;
    var action = node.getAttribute('data-action');
    if (!action) return;
    handleAction(action, node, e);
  }

  function onDocumentKeydown(e) {
    if (!e || e.key !== 'Escape') return;
    if (els['boss-layer'] && !els['boss-layer'].hidden) return;
    if (_pendingEvent || _outcomeContinue) return;
    if (els['modal-layer'] && !els['modal-layer'].hidden) { closeModal(); return; }
    if (_graveyardOpen) { hideGraveyard(); return; }
    if (activeTab) setTab(null);
  }

  function handleAction(action, node, e) {
    var E = eng();
    if (!E) return;
    if (action === 'close-tab') { setTab(null); return; }
    if (action === 'modal-close') { closeModal(); audio('tap'); return; }
    if (action === 'event-choice') {
      if (!_pendingEvent) return;
      var idx = parseInt(node.getAttribute('data-index'), 10);
      if (!isFinite(idx)) idx = 0;
      var pending = _pendingEvent;
      _pendingEvent = null;
      closeModalLayer();
      audio('tap');
      if (typeof pending.onResolve === 'function') pending.onResolve(idx);
      return;
    }
    if (action === 'outcome-continue') {
      var cb = _outcomeContinue;
      _outcomeContinue = null;
      closeModalLayer();
      audio('tap');
      if (typeof cb === 'function') cb();
      return;
    }
    if (action === 'tomb-new-life') {
      hideTombstone();
      audio('tap');
      if (typeof api.onNewLife === 'function') api.onNewLife();
      return;
    }
    if (action === 'tomb-graveyard') { showGraveyard(); audio('tap'); return; }
    if (action === 'grave-close') { hideGraveyard(); audio('tap'); return; }
    if (action === 'grave-view') {
      var gi = parseInt(node.getAttribute('data-index'), 10);
      showGraveDetail(gi);
      return;
    }
    if (!currentGame) return;
    if (action === 'apply-job') { startInterview(node.getAttribute('data-career')); return; }
    if (action === 'interview-answer') {
      var roll = parseFloat(node.getAttribute('data-roll'));
      var cid2 = node.getAttribute('data-career');
      finishInterview(cid2, isFinite(roll) ? roll : 0.5);
      return;
    }
    if (action === 'study') { doEngineAction('studyHarder'); return; }
    if (action === 'work') { doEngineAction('workHarder'); return; }
    if (action === 'raise') { doEngineAction('askRaise'); return; }
    if (action === 'slack') { doEngineAction('slackOff'); return; }
    if (action === 'retire') {
      var jt = currentGame.job && currentGame.job.employed ? currentGame.job.title : 'your job';
      confirm('Retire?', 'Retire from ' + jt + '? You will not get it back.', function () { doEngineAction('retire'); });
      return;
    }
    if (action === 'activity') { doActivity(node.getAttribute('data-activity')); return; }
    if (action === 'crime') {
      var cid = node.getAttribute('data-crime');
      var crime = null;
      var crimes = E.CRIMES || [];
      for (var i = 0; i < crimes.length; i++) if (crimes[i] && crimes[i].id === cid) { crime = crimes[i]; break; }
      if (!crime) return;
      var rew = Array.isArray(crime.rewards) ? crime.rewards : [0, 0];
      var msg = (crime.description || '') + ' Risk of getting caught: ' + Math.round((crime.risk || 0) * 100) + '%. Reward: ' + E.fmtMoney(currentGame, rew[0]) + '–' + E.fmtMoney(currentGame, rew[1]) + '.';
      confirm('Commit ' + crime.label + '?', msg, function () { doCrime(cid); });
      return;
    }
    if (action === 'rel-action') {
      doRelAction(node.getAttribute('data-rel'), node.getAttribute('data-act'));
      return;
    }
    if (action === 'propose') { doPropose(node.getAttribute('data-rel')); return; }
    if (action === 'breakup') {
      var brid = node.getAttribute('data-rel');
      var rel = findRelById(brid);
      confirm('Break up?', 'Break up with ' + (rel ? rel.name : 'your partner') + '?', function () { doBreakup(brid); });
      return;
    }
    if (action === 'adopt-pet') { doAdoptPet(node.getAttribute('data-type')); return; }
    if (action === 'buy-house') { doBuyHouse(node.getAttribute('data-id')); return; }
    if (action === 'sell-house') {
      var hi = parseInt(node.getAttribute('data-index'), 10);
      var houses = currentGame.assets && currentGame.assets.houses ? currentGame.assets.houses : [];
      var h = houses[hi];
      if (!h) return;
      confirm('Sell property?', 'Sell ' + h.label + '? You will get roughly ' + E.fmtMoney(currentGame, Math.round((h.value || h.price) * (h.resaleBase || 1) * 0.85 - (h.mortgage || 0))) + ' after fees and mortgage.', function () { doSellHouse(hi); });
      return;
    }
    if (action === 'buy-car') { doBuyCar(node.getAttribute('data-id')); return; }
    if (action === 'sell-car') {
      var ci = parseInt(node.getAttribute('data-index'), 10);
      var cars = currentGame.assets && currentGame.assets.cars ? currentGame.assets.cars : [];
      var c = cars[ci];
      if (!c) return;
      confirm('Sell vehicle?', 'Sell your ' + c.label + '?', function () { doSellCar(ci); });
      return;
    }
    if (action === 'invest') { doInvest(node.getAttribute('data-kind')); return; }
    if (action === 'withdraw') { doWithdraw(node.getAttribute('data-kind')); return; }
  }

  function findRelById(id) {
    if (!currentGame || !Array.isArray(currentGame.relationships)) return null;
    for (var i = 0; i < currentGame.relationships.length; i++) {
      if (currentGame.relationships[i] && currentGame.relationships[i].id === id) return currentGame.relationships[i];
    }
    return null;
  }

  /* ------------------------------------------------------------- rendering -- */

  function setGame(game) {
    currentGame = game || null;
    if (!currentGame) {
      lastRenderedIndex = 0;
      feedGameRef = null;
    }
  }

  function refresh() {
    if (currentGame) renderAll(currentGame);
  }

  function renderAll(game) {
    if (game) currentGame = game;
    if (!currentGame) return;
    renderHeader(currentGame);
    renderStats(currentGame);
    renderDock(currentGame);
    renderTabStrip(currentGame);
    if (activeTab) {
      renderTabContent(currentGame);
    } else {
      if (feedMode !== 'log') {
        feedMode = 'log';
        lastRenderedIndex = 0;
        feedGameRef = null;
      }
      renderFeed(currentGame);
    }
    applyDockLock();
  }

  function avatarEmoji(game) {
    var age = Number(game.age) || 0;
    if (age < 3) return '👶';
    if (age < 13) return '🧒';
    if (age < 20) return game.gender === 'male' ? '👦' : game.gender === 'female' ? '👧' : '🧑';
    if (game.gender === 'male') return '👨';
    if (game.gender === 'female') return '👩';
    return '🧑';
  }

  function statusText(game) {
    if (!game.alive) return 'Deceased at age ' + game.age;
    if (game.records && game.records.inPrison) return 'Incarcerated (' + Math.max(0, Math.round(game.records.jailYearsLeft)) + ' yr left)';
    var edu = game.education || {};
    var role = '';
    if (game.job && game.job.employed) role = game.job.title;
    else if (edu.level === 'university' && edu.yearsLeft > 0) role = 'University Student';
    else if (edu.level === 'grad' && edu.yearsLeft > 0) role = 'Grad Student';
    else if (edu.level === 'med' && edu.yearsLeft > 0) role = 'Med Student';
    else if (edu.level === 'law' && edu.yearsLeft > 0) role = 'Law Student';
    else if (game.age < 6) role = 'Toddler';
    else if (game.age < 18) role = 'Student';
    else if (game.flags && game.flags.retired) role = 'Retired';
    else role = 'Unemployed';
    return role + ' • ' + (game.city || 'Somewhere');
  }

  function renderHeader(game) {
    if (!game) return;
    var E = eng();
    if (els['header-avatar']) els['header-avatar'].textContent = avatarEmoji(game);
    if (els['header-name']) els['header-name'].textContent = game.name || 'No one yet';
    if (els['header-status']) els['header-status'].textContent = statusText(game);
    if (els['header-money']) els['header-money'].textContent = E ? E.fmtMoney(game, game.money) : String(game.money || 0);
    if (els['header-money-label']) els['header-money-label'].textContent = 'Bank Balance';
    updateThemeIcon();
    updateMuteIcon();
  }

  function renderStats(game) {
    if (!game) return;
    var stats = game.stats || {};
    var keys = ['happiness', 'health', 'smarts', 'looks'];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var pct = Math.round(clampNum(stats[k], 0, 100));
      var fill = els['stat-' + k];
      var val = els['stat-' + k + '-val'];
      var bar = els['stat-bar-' + k];
      if (fill) {
        fill.style.width = pct + '%';
        fill.classList.remove('is-mid');
        fill.classList.remove('is-low');
        if (pct < 30) fill.classList.add('is-low');
        else if (pct <= 60) fill.classList.add('is-mid');
      }
      if (val) val.textContent = pct + '%';
      if (bar) {
        bar.setAttribute('aria-valuenow', String(pct));
        if (pct < 18) bar.classList.add('is-thin');
        else bar.classList.remove('is-thin');
      }
    }
  }

  function renderDock(game) {
    var tabs = ['occupation', 'assets', 'relationships', 'activities'];
    for (var i = 0; i < tabs.length; i++) {
      var id = tabs[i];
      var btn = els['dock-tab-' + id];
      if (!btn) continue;
      if (activeTab === id) btn.classList.add('is-active');
      else btn.classList.remove('is-active');
      btn.setAttribute('aria-pressed', activeTab === id ? 'true' : 'false');
    }
    var ageBtn = els['btn-age'];
    if (ageBtn) {
      if (game && game.alive && game.age === 0) ageBtn.classList.add('is-pulsing');
      else ageBtn.classList.remove('is-pulsing');
    }
  }

  function renderTabStrip(game) {
    var strip = els['tab-strip'];
    var label = els['tab-strip-label'];
    if (!strip) return;
    if (activeTab) {
      strip.hidden = false;
      if (label) label.textContent = TAB_LABELS[activeTab] || String(activeTab).toUpperCase();
    } else {
      strip.hidden = true;
    }
  }

  function renderFeed(game) {
    if (!game || activeTab) return;
    var feed = els.feed;
    if (!feed) return;
    if (feedGameRef !== game || lastRenderedIndex > (Array.isArray(game.log) ? game.log.length : 0)) {
      clearEl(feed);
      lastRenderedIndex = 0;
      feedGameRef = game;
      feedMode = 'log';
      appendBirthBanner(feed, game);
    }
    var entries = Array.isArray(game.log) ? game.log : [];
    var appended = 0;
    for (var i = lastRenderedIndex; i < entries.length; i++) {
      appendLogEntry(feed, entries[i]);
      appended++;
    }
    lastRenderedIndex = entries.length;
    if (appended > 0) autoScroll();
  }

  function appendBirthBanner(feed, game) {
    var banner = el('div', 'birth-banner');
    var E = eng();
    var parents = [];
    var rels = Array.isArray(game.relationships) ? game.relationships : [];
    for (var i = 0; i < rels.length; i++) {
      if (rels[i] && (rels[i].rel === 'mother' || rels[i].rel === 'father')) parents.push(rels[i].name);
    }
    banner.appendChild(el('div', 'bb-title', game.name + ' • ' + (game.city || 'Somewhere') + ', ' + (game.country || '')));
    var sub = 'Born ' + (game.birthMonth || 1) + '/' + (game.birthDay || 1);
    if (parents.length) sub += ' • Parents: ' + parents.join(' & ');
    if (E && game.age > 0) sub += ' • Age ' + game.age;
    banner.appendChild(el('div', 'bb-sub', sub));
    feed.appendChild(banner);
  }

  function appendLogEntry(feed, entry) {
    if (!entry) return;
    var kind = entry.kind || 'info';
    if (kind === 'age') {
      feed.appendChild(el('div', 'entry entry-age', entry.text || ('Age: ' + entry.age + ' years')));
      return;
    }
    var wrap = el('div', 'entry entry-' + kind);
    if (kind === 'death') wrap.classList.add('entry-big');
    wrap.appendChild(el('p', 'entry-text', entry.text || ''));
    feed.appendChild(wrap);
  }

  function autoScroll() {
    var feed = els.feed;
    if (!feed) return;
    feed.scrollTop = feed.scrollHeight;
    if (window.requestAnimationFrame) {
      try {
        window.requestAnimationFrame(function () {
          if (els.feed) els.feed.scrollTop = els.feed.scrollHeight;
        });
      } catch (e) {}
    }
  }

  function setTab(tabId) {
    if (!currentGame) return;
    if (tabId !== null && tabId !== undefined && !TAB_LABELS[tabId]) tabId = null;
    activeTab = tabId || null;
    renderTabStrip(currentGame);
    renderDock(currentGame);
    var feed = els.feed;
    if (activeTab) {
      feedMode = 'tab';
      renderTabContent(currentGame);
    } else {
      feedMode = 'log';
      lastRenderedIndex = 0;
      feedGameRef = null;
      if (feed) clearEl(feed);
      renderFeed(currentGame);
      autoScroll();
    }
    applyDockLock();
    audio('tap');
  }

  function getActiveTab() {
    return activeTab;
  }

  function renderTabContent(game) {
    var feed = els.feed;
    if (!feed) return;
    clearEl(feed);
    feedMode = 'tab';
    if (!game) return;
    if (activeTab === 'occupation') renderOccupationTab(game);
    else if (activeTab === 'assets') renderAssetsTab(game);
    else if (activeTab === 'relationships') renderRelationshipsTab(game);
    else if (activeTab === 'activities') renderActivitiesTab(game);
    feed.scrollTop = 0;
  }

  /* ----------------------------------------------------------- tab pieces -- */

  function addPills(pairs) {
    var feed = els.feed;
    if (!feed) return;
    var row = el('div', 'pill-row');
    for (var i = 0; i < pairs.length; i++) {
      var p = el('span', 'pill');
      p.appendChild(document.createTextNode(pairs[i][0] + ': '));
      p.appendChild(el('b', '', String(pairs[i][1])));
      row.appendChild(p);
    }
    feed.appendChild(row);
  }

  function addGroup(title) {
    var feed = els.feed;
    var group = el('div', 'menu-group');
    if (title) group.appendChild(el('div', 'menu-group-title', title));
    var list = el('div', 'menu-list');
    group.appendChild(list);
    feed.appendChild(group);
    return list;
  }

  function addInfoCard(text) {
    var feed = els.feed;
    if (!feed) return;
    var card = el('div', 'card');
    card.appendChild(el('p', 'entry-text', text));
    feed.appendChild(card);
  }

  function smallBtn(label, action, attrs, cls) {
    var b = el('button', 'btn ' + (cls || 'btn-ghost'), label);
    b.type = 'button';
    b.setAttribute('data-action', action);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) b.setAttribute(k, String(attrs[k]));
      }
    }
    b.style.minHeight = '40px';
    b.style.padding = '6px 11px';
    b.style.fontSize = '12px';
    return b;
  }

  function menuItem(opts) {
    opts = opts || {};
    var tag = opts.tag || 'button';
    var cls = 'menu-item';
    if (opts.locked) cls += ' is-locked';
    if (opts.danger) cls += ' is-danger';
    var node = el(tag, cls);
    if (tag === 'button') node.type = 'button';
    if (opts.action) node.setAttribute('data-action', opts.action);
    if (opts.attrs) {
      for (var k in opts.attrs) {
        if (Object.prototype.hasOwnProperty.call(opts.attrs, k)) node.setAttribute(k, String(opts.attrs[k]));
      }
    }
    node.appendChild(el('span', 'mi-emoji', opts.emoji || '•'));
    var main = el('div', 'mi-main');
    main.appendChild(el('div', 'mi-title', opts.title || ''));
    if (opts.sub) main.appendChild(el('div', 'mi-sub', opts.sub));
    node.appendChild(main);
    if (opts.badge || opts.price || opts.chev !== false) {
      var right = el('div', 'mi-right');
      if (opts.badge) right.appendChild(el('span', 'badge ' + (opts.badgeCls || ''), opts.badge));
      if (opts.price) right.appendChild(el('span', 'mi-price', opts.price));
      if (opts.chev !== false && tag === 'button') right.appendChild(el('span', 'mi-chev', '›'));
      node.appendChild(right);
    }
    return node;
  }

  function bondBar(value, label) {
    var v = clampNum(value, 0, 100);
    var wrap = el('div', 'bond');
    wrap.appendChild(el('span', 'bond-label', label || 'bond'));
    var bar = el('div', 'bond-bar');
    var fill = el('div', 'bond-fill');
    fill.style.width = Math.round(v) + '%';
    if (v < 30) fill.classList.add('is-low');
    else if (v <= 60) fill.classList.add('is-mid');
    bar.appendChild(fill);
    wrap.appendChild(bar);
    wrap.appendChild(el('span', 'bond-num', String(Math.round(v))));
    return wrap;
  }

  function eduLabel(edu) {
    var lvl = edu && edu.level ? edu.level : 'none';
    if (lvl === 'none') return 'None';
    if (lvl === 'elementary') return 'Elementary';
    if (lvl === 'middle') return 'Middle School';
    if (lvl === 'highschool') return 'High School';
    if (lvl === 'university') return 'University';
    if (lvl === 'grad') return 'Graduate School';
    if (lvl === 'med') return 'Medical School';
    if (lvl === 'law') return 'Law School';
    return lvl;
  }

  function trackLabel(track) {
    if (track === 'entry') return 'Entry Level';
    if (track === 'corporate') return 'Corporate';
    if (track === 'tech') return 'Tech';
    if (track === 'medical') return 'Medical';
    if (track === 'legal') return 'Legal';
    if (track === 'entertainment') return 'Entertainment';
    if (track === 'criminal') return 'Criminal';
    return track || 'Career';
  }

  function jobEmoji(job) {
    var E = eng();
    var careers = (E && E.CAREERS) || [];
    for (var i = 0; i < careers.length; i++) {
      if (careers[i] && job && careers[i].id === job.careerId) return careers[i].emoji || '💼';
    }
    return '💼';
  }

  function relEmoji(r) {
    if (!r) return '👤';
    if (r.rel === 'pet') return r.emoji || '🐾';
    if (r.rel === 'mother') return '👩';
    if (r.rel === 'father') return '👨';
    if (r.rel === 'brother') return '👦';
    if (r.rel === 'sister') return '👧';
    if (r.rel === 'child') {
      if (r.age < 3) return '👶';
      if (r.age < 13) return '🧒';
      return r.gender === 'male' ? '👦' : r.gender === 'female' ? '👧' : '🧑';
    }
    if (r.rel === 'partner' || r.rel === 'spouse') {
      if (r.gender === 'male') return '👨';
      if (r.gender === 'female') return '👩';
      return '🧑';
    }
    return '👤';
  }

  function relLabel(r) {
    if (!r) return 'Relative';
    if (r.rel === 'pet') return r.petType || 'Pet';
    if (r.rel === 'mother') return 'Mother';
    if (r.rel === 'father') return 'Father';
    if (r.rel === 'brother') return 'Brother';
    if (r.rel === 'sister') return 'Sister';
    if (r.rel === 'child') return 'Child';
    if (r.rel === 'partner') return 'Partner';
    if (r.rel === 'spouse') return 'Spouse';
    return r.rel || 'Relative';
  }

  function renderOccupationTab(game) {
    var E = eng();
    var edu = game.education || {};
    var inPrison = !!(game.records && game.records.inPrison);
    var student = (edu.level === 'university' || edu.level === 'grad' || edu.level === 'med' || edu.level === 'law') && edu.yearsLeft > 0;
    addPills([
      ['Age', game.age],
      ['Education', eduLabel(edu)],
      ['GPA', safeFixed(edu.gpa, 2)],
      ['Job', game.job && game.job.employed ? game.job.title : 'None'],
      ['Bank', E.fmtMoney(game, game.money)]
    ]);
    if (inPrison) {
      addInfoCard('You are in prison (' + Math.max(0, Math.round(game.records.jailYearsLeft)) + ' year(s) left). Keep your head down and your commissary close.');
      var pl = addGroup('Prison');
      pl.appendChild(menuItem({ emoji: '✏️', title: 'Study Harder', sub: 'The prison library has books. Mostly.', action: 'study' }));
      return;
    }
    if (game.age < 18 || student || (game.age >= 18 && edu.level === 'highschool')) {
      var sg = addGroup(game.age < 18 ? 'School' : 'Higher Education');
      var schoolSub = '';
      if (student) schoolSub = (edu.major || 'Undeclared') + ' • ' + Math.max(0, Math.round(edu.yearsLeft)) + ' yr left • GPA ' + safeFixed(edu.gpa, 2);
      else if (game.age < 18) schoolSub = eduLabel(edu) + ' • GPA ' + safeFixed(edu.gpa, 2);
      else schoolSub = 'High school graduate. Smarts ' + Math.round(game.stats.smarts) + ' — study to enroll at university.';
      sg.appendChild(menuItem({ emoji: '✏️', title: 'Study Harder', sub: schoolSub, action: 'study' }));
    }
    if (game.job && game.job.employed) {
      var jg = addGroup('Current Job');
      var jrow = menuItem({
        tag: 'div', emoji: jobEmoji(game.job), title: game.job.title,
        sub: E.fmtMoney(game, game.job.salary) + '/yr • ' + Math.round(game.job.yearsAtJob) + ' yr • Performance ' + Math.round(game.job.performance) + '%',
        chev: false
      });
      var jmain = jrow.children && jrow.children[1];
      if (jmain) jmain.appendChild(bondBar(game.job.performance, 'perf'));
      jg.appendChild(jrow);
      var ag = addGroup('Work');
      ag.appendChild(menuItem({ emoji: '💼', title: 'Work Harder', sub: 'Impress the boss (and lower your happiness)', action: 'work' }));
      ag.appendChild(menuItem({ emoji: '📈', title: 'Ask for a Raise', sub: 'Demand slightly more money', action: 'raise' }));
      ag.appendChild(menuItem({ emoji: '😴', title: 'Slack Off', sub: 'Perfect the art of looking busy', action: 'slack' }));
      ag.appendChild(menuItem({ emoji: '🪑', title: 'Retire', sub: game.age >= 55 ? 'Stop working forever' : 'Available from age 55', action: 'retire', locked: game.age < 55 }));
    } else if (!student && game.age >= 18) {
      addInfoCard('Unemployed. The listings below are hiring — or at least considering it.');
    }
    var offers = E.careerOffers(game);
    var now = [], locked = [];
    for (var i = 0; i < offers.length; i++) {
      if (offers[i].current) continue;
      if (offers[i].requirementsMet) now.push(offers[i]);
      else locked.push(offers[i]);
    }
    var hg = addGroup('Hiring Now');
    if (!now.length) {
      var empty = el('div', 'card');
      empty.appendChild(el('p', 'entry-text', 'No one is hiring you right now. Try studying harder or lowering your standards.'));
      hg.appendChild(empty);
    } else {
      for (var j = 0; j < now.length; j++) {
        var o = now[j];
        hg.appendChild(menuItem({
          emoji: o.emoji, title: o.title,
          sub: 'Starting ' + E.fmtMoney(game, o.salary) + '/yr • ' + trackLabel(o.track),
          action: 'apply-job', attrs: { 'data-career': o.careerId },
          price: E.fmtMoney(game, o.salary)
        }));
      }
    }
    if (locked.length) {
      var lg = addGroup('Not Yet Qualified');
      for (var k = 0; k < locked.length; k++) {
        var lo = locked[k];
        lg.appendChild(menuItem({
          emoji: lo.emoji, title: lo.title,
          sub: 'Needs: ' + lo.missing.join(', '),
          action: 'apply-job', attrs: { 'data-career': lo.careerId },
          locked: true, badge: 'LOCKED', chev: false
        }));
      }
    }
  }

  function renderAssetsTab(game) {
    var E = eng();
    var a = game.assets || {};
    var inv = a.investments || { stocks: 0, crypto: 0, savings: 0 };
    var invTotal = (inv.stocks || 0) + (inv.crypto || 0) + (inv.savings || 0);
    addPills([
      ['Bank', E.fmtMoney(game, game.money)],
      ['Net Worth', E.fmtMoney(game, E.netWorth(game))],
      ['Invested', E.fmtMoney(game, invTotal)]
    ]);
    var ig = addGroup('Investments');
    var kinds = [
      ['stocks', '📈', 'Stocks', 'Long-term growth, mild drama'],
      ['crypto', '🪙', 'Crypto', 'Extremely calm and stable (not financial advice)'],
      ['savings', '🏦', 'Savings', 'Boring on purpose. 2.5% a year']
    ];
    for (var i = 0; i < kinds.length; i++) {
      var k = kinds[i];
      var holding = Math.floor(Number(inv[k[0]]) || 0);
      var row = menuItem({ tag: 'div', emoji: k[1], title: k[2], sub: E.fmtMoney(game, inv[k[0]] || 0) + ' • ' + k[3], chev: false });
      var right = el('div', 'mi-right');
      var sellLabel = k[0] === 'savings' ? 'Withdraw' : 'Sell';
      var sellBtn = smallBtn(sellLabel, 'withdraw', { 'data-kind': k[0] });
      if (holding <= 0) sellBtn.disabled = true;
      right.appendChild(sellBtn);
      right.appendChild(smallBtn('Invest', 'invest', { 'data-kind': k[0] }));
      row.appendChild(right);
      ig.appendChild(row);
    }
    var houses = Array.isArray(a.houses) ? a.houses : [];
    if (houses.length) {
      var og = addGroup('Your Properties');
      for (var h = 0; h < houses.length; h++) {
        var hh = houses[h];
        var hsub = 'Value ' + E.fmtMoney(game, hh.value) + ' • Condition ' + Math.round(hh.condition) + '%' + (hh.mortgage > 0 ? ' • Mortgage ' + E.fmtMoney(game, hh.mortgage) + ' (' + hh.mortgageLeft + ' yr)' : '');
        var hrow = menuItem({ tag: 'div', emoji: hh.emoji || '🏠', title: hh.label, sub: hsub, chev: false });
        var hright = el('div', 'mi-right');
        hright.appendChild(smallBtn('Sell', 'sell-house', { 'data-index': h }, 'btn-danger'));
        hrow.appendChild(hright);
        og.appendChild(hrow);
      }
    }
    var mg = addGroup('Real Estate Market');
    var allHouses = E.HOUSES || [];
    for (var j = 0; j < allHouses.length; j++) {
      var hd = allHouses[j];
      var canDown = game.money >= Math.round(hd.price * 0.2);
      var hsub2 = hd.beds + ' bed • ' + hd.baths + ' bath • ' + hd.sqft + ' sqft • ' + E.fmtMoney(game, hd.propertyTax) + '/yr tax';
      var hrow2 = menuItem({ tag: 'div', emoji: hd.emoji || '🏠', title: hd.label, sub: hsub2, chev: false, locked: !canDown });
      var hr2 = el('div', 'mi-right');
      hr2.appendChild(el('span', 'mi-price', E.fmtMoney(game, hd.price)));
      hr2.appendChild(smallBtn('Buy', 'buy-house', { 'data-id': hd.id }));
      hrow2.appendChild(hr2);
      mg.appendChild(hrow2);
    }
    var cars = Array.isArray(a.cars) ? a.cars : [];
    if (cars.length) {
      var cg = addGroup('Your Vehicles');
      for (var c = 0; c < cars.length; c++) {
        var cc = cars[c];
        var crow = menuItem({ tag: 'div', emoji: cc.emoji || '🚗', title: cc.label, sub: 'Value ' + E.fmtMoney(game, cc.value) + ' • Condition ' + Math.round(cc.condition) + '%', chev: false });
        var cr = el('div', 'mi-right');
        cr.appendChild(smallBtn('Sell', 'sell-car', { 'data-index': c }, 'btn-danger'));
        crow.appendChild(cr);
        cg.appendChild(crow);
      }
    }
    var dg = addGroup('Car Dealership');
    var allCars = E.CARS || [];
    for (var d = 0; d < allCars.length; d++) {
      var cd = allCars[d];
      var crow2 = menuItem({ tag: 'div', emoji: cd.emoji || '🚗', title: cd.label, sub: (cd.tier || 'normal') + ' • ' + E.fmtMoney(game, cd.price), chev: false, locked: game.money < cd.price });
      var cr2 = el('div', 'mi-right');
      cr2.appendChild(el('span', 'mi-price', E.fmtMoney(game, cd.price)));
      cr2.appendChild(smallBtn('Buy', 'buy-car', { 'data-id': cd.id }));
      crow2.appendChild(cr2);
      dg.appendChild(crow2);
    }
  }

  function relRow(game, r) {
    var row = menuItem({
      tag: 'div', emoji: relEmoji(r), title: r.name,
      sub: relLabel(r) + (r.rel === 'pet' ? '' : ' • age ' + r.age),
      chev: false
    });
    var av = row.children && row.children[0];
    if (av && av.classList) av.classList.add('rel-avatar');
    var main = row.children && row.children[1];
    if (main) {
      main.appendChild(bondBar(r.bond, 'bond'));
      var actions = el('div', 'rel-actions');
      actions.style.display = 'flex';
      actions.style.flexWrap = 'wrap';
      actions.style.gap = '6px';
      actions.style.marginTop = '8px';
      actions.appendChild(smallBtn(r.rel === 'pet' ? 'Play' : 'Spend Time', 'rel-action', { 'data-rel': r.id, 'data-act': 'spend' }));
      actions.appendChild(smallBtn(r.rel === 'pet' ? 'Praise' : 'Compliment', 'rel-action', { 'data-rel': r.id, 'data-act': 'compliment' }));
      actions.appendChild(smallBtn(r.rel === 'pet' ? 'Treat' : 'Gift', 'rel-action', { 'data-rel': r.id, 'data-act': 'gift' }));
      actions.appendChild(smallBtn(r.rel === 'pet' ? 'Scold' : 'Argue', 'rel-action', { 'data-rel': r.id, 'data-act': 'argue' }, 'btn-danger'));
      if (r.rel === 'partner') actions.appendChild(smallBtn('Propose', 'propose', { 'data-rel': r.id }, 'btn-primary'));
      if (r.rel === 'partner' || r.rel === 'spouse') actions.appendChild(smallBtn('Break Up', 'breakup', { 'data-rel': r.id }, 'btn-danger'));
      main.appendChild(actions);
    }
    return row;
  }

  function renderRelationshipsTab(game) {
    var E = eng();
    var rels = Array.isArray(game.relationships) ? game.relationships : [];
    var aliveHumans = [], alivePets = [], dead = [];
    var partner = null;
    for (var i = 0; i < rels.length; i++) {
      var r = rels[i];
      if (!r) continue;
      if (!r.alive) { dead.push(r); continue; }
      if (r.rel === 'pet') alivePets.push(r);
      else {
        aliveHumans.push(r);
        if (r.rel === 'partner' || r.rel === 'spouse') partner = r;
      }
    }
    addPills([
      ['Partner', partner ? partner.name : 'Single'],
      ['Children', (game.children || []).length],
      ['Pets', alivePets.length],
      ['Family', aliveHumans.length]
    ]);
    var fg = addGroup('Partner & Family');
    if (!aliveHumans.length) {
      var empty = el('div', 'card');
      empty.appendChild(el('p', 'entry-text', 'No living family or partner. The group chat is quiet.'));
      fg.appendChild(empty);
    } else {
      for (var j = 0; j < aliveHumans.length; j++) fg.appendChild(relRow(game, aliveHumans[j]));
    }
    if (alivePets.length) {
      var pg = addGroup('Pets');
      for (var k = 0; k < alivePets.length; k++) pg.appendChild(relRow(game, alivePets[k]));
    }
    var ag = addGroup('Adopt a Pet');
    var pets = E.PETS || [];
    for (var p = 0; p < pets.length; p++) {
      var pet = pets[p];
      var prow = menuItem({ tag: 'div', emoji: pet.emoji || '🐾', title: pet.type, sub: 'Lifespan ~' + pet.lifespan + ' yrs', chev: false, locked: game.money < pet.cost });
      var pr = el('div', 'mi-right');
      pr.appendChild(el('span', 'mi-price', E.fmtMoney(game, pet.cost)));
      pr.appendChild(smallBtn('Adopt', 'adopt-pet', { 'data-type': pet.type }));
      prow.appendChild(pr);
      ag.appendChild(prow);
    }
    if (dead.length) {
      var dg = addGroup('In Memory');
      for (var d = 0; d < dead.length; d++) {
        var dr = dead[d];
        var drow = menuItem({ tag: 'div', emoji: relEmoji(dr), title: dr.name, sub: relLabel(dr) + ' • passed away at age ' + dr.age, chev: false });
        var dav = drow.children && drow.children[0];
        if (dav && dav.classList) dav.classList.add('rel-dead');
        dg.appendChild(drow);
      }
    }
  }

  function renderActivitiesTab(game) {
    var E = eng();
    var inPrison = !!(game.records && game.records.inPrison);
    addPills([
      ['Age', game.age],
      ['Health', Math.round(game.stats.health) + '%'],
      ['Happiness', Math.round(game.stats.happiness) + '%'],
      ['Bank', E.fmtMoney(game, game.money)]
    ]);
    var acts = E.ACTIVITIES || {};
    var order = ['gym', 'library', 'meditate', 'doctor', 'surgery', 'salon', 'lottery', 'casino', 'walk', 'vacation', 'charity'];
    var ag = addGroup('Self-Care & Fun');
    for (var i = 0; i < order.length; i++) {
      var id = order[i];
      var meta = acts[id] || { emoji: '✨', label: id, sub: '', cost: 0 };
      var price = meta.cost > 0 ? E.fmtMoney(game, meta.cost) : 'Free';
      ag.appendChild(menuItem({
        emoji: meta.emoji || '✨',
        title: meta.label || id,
        sub: meta.sub || '',
        action: 'activity',
        attrs: { 'data-activity': id },
        price: price
      }));
    }
    var cg = addGroup('Crime');
    if (inPrison) {
      var card = el('div', 'card');
      card.appendChild(el('p', 'entry-text', 'You are in prison. Crime can wait until you are released — or at least until visiting hours.'));
      cg.appendChild(card);
    } else {
      var crimes = E.CRIMES || [];
      for (var j = 0; j < crimes.length; j++) {
        var c = crimes[j];
        var age = game.age;
        var locked = age < (c.minAge || 0) || age > (c.maxAge || 200);
        var jail = Array.isArray(c.jailYears) ? c.jailYears : [0, 0];
        var riskPct = Math.round((c.risk || 0) * 100);
        cg.appendChild(menuItem({
          emoji: c.emoji || '🚨',
          title: c.label,
          sub: (c.description || '') + ' • Risk ' + riskPct + '% • Jail ' + jail[0] + '–' + jail[1] + ' yr',
          action: 'crime',
          attrs: { 'data-crime': c.id },
          danger: true,
          locked: locked,
          badge: locked ? 'TOO ' + (age < (c.minAge || 0) ? 'YOUNG' : 'OLD') : 'RISK ' + riskPct + '%',
          badgeCls: 'red',
          chev: false
        }));
      }
    }
  }

  /* --------------------------------------------------------------- modals -- */

  function modal(title, bodyHTML, buttons, opts) {
    opts = opts || {};
    closeModalLayer();
    var layer = els['modal-layer'];
    if (!layer) return function () {};
    var modalEl = el('div', 'modal');
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    var head = el('div', 'modal-head');
    head.appendChild(el('div', 'modal-title', title || ''));
    var xBtn = el('button', 'modal-x', '✕');
    xBtn.type = 'button';
    xBtn.setAttribute('data-action', 'modal-close');
    xBtn.setAttribute('aria-label', 'Close');
    head.appendChild(xBtn);
    var body = el('div', 'modal-body');
    body.innerHTML = bodyHTML || '';
    modalEl.appendChild(head);
    modalEl.appendChild(body);
    var closed = false;
    function close() {
      if (closed) return;
      closed = true;
      closeModalLayer();
      if (typeof opts.onClose === 'function') {
        try { opts.onClose(); } catch (e) {}
      }
    }
    var btns = Array.isArray(buttons) ? buttons : [];
    if (btns.length) {
      var foot = el('div', 'modal-foot');
      for (var i = 0; i < btns.length; i++) {
        (function (b) {
          if (!b) return;
          var btn = el('button', 'btn ' + (b.cls || 'btn-ghost'), b.label || 'OK');
          btn.type = 'button';
          if (b.action) btn.setAttribute('data-action', b.action);
          if (b.attrs) {
            for (var k in b.attrs) {
              if (Object.prototype.hasOwnProperty.call(b.attrs, k)) btn.setAttribute(k, String(b.attrs[k]));
            }
          }
          btn.addEventListener('click', function (ev) {
            if (ev && ev.stopPropagation) ev.stopPropagation();
            if (b.close === false) {
              var keep = false;
              if (typeof b.onClick === 'function') {
                try { keep = b.onClick(ev) === false; } catch (err) { keep = false; }
              }
              if (!keep) close();
            } else {
              close();
              if (typeof b.onClick === 'function') {
                try { b.onClick(ev); } catch (err) {}
              }
            }
          });
          foot.appendChild(btn);
        })(btns[i]);
      }
      modalEl.appendChild(foot);
    }
    layer.appendChild(modalEl);
    layer.onclick = function (ev) {
      if (ev && ev.target === layer) close();
    };
    _modalClose = close;
    openModalLayer();
    audio('pop');
    return close;
  }

  function confirm(title, bodyText, onYes) {
    modal(title, '<p>' + esc(bodyText) + '</p>', [
      { label: 'Cancel', cls: 'btn-ghost' },
      { label: 'Confirm', cls: 'btn-primary', onClick: function () { if (typeof onYes === 'function') onYes(); } }
    ]);
  }

  function numberPrompt(title, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var settled = false;
      function done(val) {
        if (settled) return;
        settled = true;
        resolve(val);
      }
      var min = opts.min !== undefined ? Number(opts.min) : 0;
      var max = opts.max !== undefined ? Number(opts.max) : Infinity;
      if (!isFinite(min)) min = 0;
      var initial = opts.initial !== undefined ? Number(opts.initial) : Math.min(100, isFinite(max) ? max : 100);
      if (!isFinite(initial)) initial = min;
      var body = '<div class="field"><span class="field-label">' + esc(opts.label || 'Amount') + '</span>' +
        '<input id="number-prompt-input" type="number" inputmode="numeric" min="' + esc(String(min)) + '"' +
        (isFinite(max) ? ' max="' + esc(String(max)) + '"' : '') +
        ' step="' + esc(String(opts.step || 1)) + '" value="' + esc(String(initial)) + '"></div>' +
        '<p class="mi-sub" id="number-prompt-hint">' + esc(opts.hint || '') + '</p>';
      modal(title, body, [
        { label: 'Cancel', cls: 'btn-ghost', onClick: function () { done(null); } },
        {
          label: opts.confirmLabel || 'Confirm', cls: 'btn-primary', close: false,
          onClick: function () {
            var input = document.getElementById('number-prompt-input');
            var hint = document.getElementById('number-prompt-hint');
            var raw = input ? String(input.value) : '';
            var val = Number(raw);
            if (raw === '' || !isFinite(val) || val < min || val > max) {
              if (hint) hint.textContent = 'Enter a number between ' + min + ' and ' + (isFinite(max) ? max : '∞') + '.';
              return false;
            }
            done(val);
            return true;
          }
        }
      ], { onClose: function () { done(null); } });
      if (window.setTimeout) {
        window.setTimeout(function () {
          try {
            var input = document.getElementById('number-prompt-input');
            if (input && input.focus) input.focus();
          } catch (e) {}
        }, 30);
      }
    });
  }

  function bracketLabel(bracket) {
    if (bracket === 'child') return 'Childhood';
    if (bracket === 'teen') return 'Teen';
    if (bracket === 'young') return 'Young Adult';
    if (bracket === 'adult') return 'Adult';
    if (bracket === 'senior') return 'Senior';
    return 'Life';
  }

  function eventEmoji(def) {
    var s = String((def && def.id) || (def && def.title) || 'event');
    var h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return EVENT_EMOJIS[h % EVENT_EMOJIS.length];
  }

  function showEvent(game, evt, onResolve) {
    if (game) currentGame = game;
    if (!evt || !evt.def) {
      if (typeof onResolve === 'function') onResolve(0);
      return;
    }
    closeModalLayer();
    var layer = els['modal-layer'];
    if (!layer) {
      if (typeof onResolve === 'function') onResolve(0);
      return;
    }
    var def = evt.def;
    var modalEl = el('div', 'modal');
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    var body = el('div', 'modal-body');
    body.appendChild(el('span', 'event-kicker', bracketLabel(def.bracket) + ' Event'));
    body.appendChild(el('div', 'event-art', eventEmoji(def)));
    body.appendChild(el('h2', 'event-title', def.title || 'Something Happened'));
    body.appendChild(el('p', 'event-prompt', def.prompt || ''));
    modalEl.appendChild(body);
    var choices = el('div', 'choices');
    var list = Array.isArray(def.choices) ? def.choices : [];
    for (var i = 0; i < list.length; i++) {
      var b = el('button', 'choice-btn', list[i] && list[i].label ? list[i].label : ('Option ' + (i + 1)));
      b.type = 'button';
      b.setAttribute('data-action', 'event-choice');
      b.setAttribute('data-index', String(i));
      choices.appendChild(b);
    }
    modalEl.appendChild(choices);
    layer.appendChild(modalEl);
    _pendingEvent = { evt: evt, onResolve: onResolve };
    _modalClose = null;
    openModalLayer();
    audio('pop');
  }

  function showOutcome(game, result, onContinue) {
    if (game) currentGame = game;
    closeModalLayer();
    var layer = els['modal-layer'];
    if (!layer) {
      if (typeof onContinue === 'function') onContinue();
      return;
    }
    var E = eng();
    var modalEl = el('div', 'modal');
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    var body = el('div', 'modal-body');
    body.appendChild(el('p', 'outcome-text', (result && result.text) || ''));
    var deltas = (result && result.deltas) || {};
    var keys = ['happiness', 'health', 'smarts', 'looks', 'karma', 'money'];
    var row = el('div', 'delta-row');
    var any = false;
    var good = false, bad = false;
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var v = Number(deltas[k]);
      if (!isFinite(v) || Math.round(v) === 0) continue;
      any = true;
      if (v > 0) good = true; else bad = true;
      var text;
      if (k === 'money') text = (v > 0 ? '+' : '') + (E ? E.fmtMoney(currentGame, v) : String(Math.round(v)));
      else text = (v > 0 ? '+' : '') + Math.round(v) + ' ' + (DELTA_LABELS[k] || k);
      row.appendChild(el('span', 'delta ' + (v > 0 ? 'up' : 'down'), text));
    }
    if (any) body.appendChild(row);
    modalEl.appendChild(body);
    var foot = el('div', 'modal-foot');
    var btn = el('button', 'btn btn-primary', 'Continue');
    btn.type = 'button';
    btn.setAttribute('data-action', 'outcome-continue');
    foot.appendChild(btn);
    modalEl.appendChild(foot);
    layer.appendChild(modalEl);
    _outcomeContinue = onContinue;
    _modalClose = null;
    openModalLayer();
    if (deltas.money > 0) audio('coin');
    else if (bad && !good) audio('buzz');
    else if (good) audio('chime');
    else audio('pop');
  }

  function showToast(text, kind) {
    var layer = els['toast-layer'];
    if (!layer) return;
    var msg = String(text === undefined || text === null ? '' : text);
    if (msg.length > 190) msg = msg.slice(0, 187) + '…';
    var t = el('div', 'toast ' + (kind || 'info'), msg);
    layer.appendChild(t);
    try {
      while (layer.children && layer.children.length > 3) {
        var first = layer.children[0];
        if (first && layer.removeChild) layer.removeChild(first);
        else break;
      }
    } catch (e) {}
    if (window.setTimeout) {
      window.setTimeout(function () {
        try { t.classList.add('out'); } catch (e) {}
        window.setTimeout(function () {
          try { if (t.remove) t.remove(); else if (layer.removeChild) layer.removeChild(t); } catch (e) {}
        }, 260);
      }, 2400);
    }
  }

  /* ------------------------------------------------------------ tombstone -- */

  function hideTombstone() {
    _tombstoneOpen = false;
    if (els['tombstone-layer']) {
      clearEl(els['tombstone-layer']);
      els['tombstone-layer'].hidden = true;
    }
    applyDockLock();
  }

  function showTombstone(game) {
    if (game) currentGame = game;
    if (!currentGame) return;
    var E = eng();
    closeModalLayer();
    hideGraveyard();
    activeTab = null;
    renderTabStrip(currentGame);
    renderDock(currentGame);
    var layer = els['tombstone-layer'];
    if (!layer) return;
    clearEl(layer);
    var g = currentGame;
    var ribbons = (Array.isArray(g.ribbons) && g.ribbons.length) ? g.ribbons : (E ? E.earnRibbons(g) : []);
    var wrap = el('div', 'tomb-wrap');
    var tomb = el('div', 'tomb');
    tomb.appendChild(el('div', 'tomb-cross', '🪦'));
    tomb.appendChild(el('div', 'tomb-name', g.name || 'Unnamed'));
    tomb.appendChild(el('div', 'tomb-years', 'Born ' + (g.birthMonth || 1) + '/' + (g.birthDay || 1) + ' • Died at age ' + g.age));
    tomb.appendChild(el('div', 'tomb-rip', 'REST IN PEACE'));
    tomb.appendChild(el('div', 'tomb-cause', 'Cause of death: ' + (g.causeOfDeath || 'Unknown')));
    var stats = el('div', 'tomb-stats');
    var career = 'Unemployed';
    if (g.job && g.job.employed) career = g.job.title;
    else if (g.history && g.history.bestJob && g.history.bestJob.title) career = g.history.bestJob.title;
    var edu = g.education || {};
    var eduText = edu.degreeName || eduLabel(edu);
    var cells = [
      ['Age', String(g.age)],
      ['Net Worth', E ? E.fmtMoney(g, E.netWorth(g)) : String(g.money || 0)],
      ['Children', String((g.children || []).length)],
      ['Career', career],
      ['Education', eduText],
      ['Ribbons', String(ribbons.length)]
    ];
    for (var i = 0; i < cells.length; i++) {
      var cell = el('div', 'tomb-stat');
      cell.appendChild(el('div', 'ts-val', cells[i][1]));
      cell.appendChild(el('div', 'ts-key', cells[i][0]));
      stats.appendChild(cell);
    }
    tomb.appendChild(stats);
    tomb.appendChild(el('div', 'tomb-epitaph', E ? E.epitaph(g) : 'Gone, but the group chat will keep the receipts.'));
    wrap.appendChild(tomb);
    for (var r = 0; r < ribbons.length; r++) {
      var rb = ribbons[r];
      if (!rb) continue;
      var card = el('div', 'ribbon-card');
      card.appendChild(el('div', 'ribbon-emoji', rb.emoji || '🎀'));
      var rmain = el('div', '');
      rmain.appendChild(el('div', 'ribbon-name', rb.name || rb.id || 'Ribbon'));
      rmain.appendChild(el('div', 'ribbon-desc', rb.desc || ''));
      card.appendChild(rmain);
      wrap.appendChild(card);
    }
    var actions = el('div', 'tomb-actions');
    var newBtn = el('button', 'btn btn-primary', 'Start New Life');
    newBtn.type = 'button';
    newBtn.setAttribute('data-action', 'tomb-new-life');
    var graveBtn = el('button', 'btn btn-ghost', 'View Graveyard');
    graveBtn.type = 'button';
    graveBtn.setAttribute('data-action', 'tomb-graveyard');
    actions.appendChild(newBtn);
    actions.appendChild(graveBtn);
    wrap.appendChild(actions);
    layer.appendChild(wrap);
    layer.hidden = false;
    _tombstoneOpen = true;
    applyDockLock();
    audio('grave');
  }

  /* ------------------------------------------------------------- graveyard -- */

  function readGraveyard() {
    var E = eng();
    var key = (E && E.saveSlots && E.saveSlots.GRAVE) || 'bitlife.graveyard';
    try {
      if (!window.localStorage) return [];
      var raw = window.localStorage.getItem(key);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function hideGraveyard() {
    _graveyardOpen = false;
    if (els['graveyard-layer']) {
      clearEl(els['graveyard-layer']);
      els['graveyard-layer'].hidden = true;
      els['graveyard-layer'].onclick = null;
    }
    applyDockLock();
  }

  function showGraveyard() {
    var layer = els['graveyard-layer'];
    if (!layer) return;
    clearEl(layer);
    var list = readGraveyard();
    var card = el('div', 'graveyard-card');
    var head = el('div', 'modal-head');
    head.appendChild(el('div', 'modal-title', 'Graveyard'));
    var xBtn = el('button', 'modal-x', '✕');
    xBtn.type = 'button';
    xBtn.setAttribute('data-action', 'grave-close');
    xBtn.setAttribute('aria-label', 'Close graveyard');
    head.appendChild(xBtn);
    card.appendChild(head);
    var listEl = el('div', 'grave-list');
    if (!list.length) {
      listEl.appendChild(el('div', 'grave-empty', 'The graveyard is empty. Live a little. Then die a little.'));
    } else {
      for (var i = list.length - 1; i >= 0; i--) {
        var entry = list[i] || {};
        var row = el('button', 'grave-row');
        row.type = 'button';
        row.setAttribute('data-action', 'grave-view');
        row.setAttribute('data-index', String(i));
        var ribbons = Array.isArray(entry.ribbons) ? entry.ribbons : [];
        var emoji = '🪦';
        if (ribbons.length && ribbons[0] && ribbons[0].emoji) emoji = ribbons[0].emoji;
        row.appendChild(el('span', 'grave-emoji', emoji));
        var main = el('div', 'grave-main');
        main.appendChild(el('div', 'grave-name', entry.name || 'Unnamed'));
        var ribbonNames = [];
        for (var r = 0; r < ribbons.length; r++) if (ribbons[r] && ribbons[r].name) ribbonNames.push(ribbons[r].name);
        var meta = 'Age ' + (entry.age !== undefined ? entry.age : '?') + ' • ' + (entry.cause || 'Unknown cause');
        if (entry.netWorth !== undefined) meta += ' • ' + entry.netWorth;
        if (ribbonNames.length) meta += ' • ' + ribbonNames.slice(0, 2).join(', ');
        main.appendChild(el('div', 'grave-meta', meta));
        row.appendChild(main);
        listEl.appendChild(row);
      }
    }
    card.appendChild(listEl);
    layer.appendChild(card);
    layer.hidden = false;
    layer.onclick = function (ev) {
      if (ev && ev.target === layer) hideGraveyard();
    };
    _graveyardOpen = true;
    applyDockLock();
    audio('pop');
  }

  function showGraveDetail(index) {
    var list = readGraveyard();
    var entry = list[index];
    if (!entry) return;
    var E = eng();
    var ribbons = Array.isArray(entry.ribbons) ? entry.ribbons : [];
    var html = '<p><b>' + esc(entry.name || 'Unnamed') + '</b> lived to age ' + esc(String(entry.age !== undefined ? entry.age : '?')) + '.</p>' +
      '<p>Cause of death: ' + esc(entry.cause || 'Unknown') + '</p>' +
      '<p>Net worth: ' + esc(String(entry.netWorth !== undefined ? entry.netWorth : '—')) + ' • Children: ' + esc(String(entry.children !== undefined ? entry.children : '—')) + '</p>' +
      '<p>Career: ' + esc(entry.career || 'Unemployed') + '</p>';
    if (ribbons.length) {
      html += '<div class="delta-row">';
      for (var i = 0; i < ribbons.length; i++) {
        if (!ribbons[i]) continue;
        html += '<span class="delta up">' + esc((ribbons[i].emoji || '🎀') + ' ' + (ribbons[i].name || '')) + '</span>';
      }
      html += '</div>';
    }
    if (entry.epitaph) html += '<p style="margin-top:10px;font-style:italic">“' + esc(entry.epitaph) + '”</p>';
    modal(entry.name || 'Grave', html, [{ label: 'Close', cls: 'btn-ghost' }]);
  }

  /* --------------------------------------------------------------- creator -- */

  function populateCountries() {
    var sel = els['creator-country'];
    if (!sel) return;
    var E = eng();
    var places = (E && E.PLACES) || [];
    clearEl(sel);
    var any = el('option', '', 'Anywhere');
    any.value = 'random';
    sel.appendChild(any);
    for (var i = 0; i < places.length; i++) {
      var p = places[i];
      if (!p) continue;
      var opt = el('option', '', (p.emoji ? p.emoji + ' ' : '') + p.country + ' — ' + p.city);
      opt.value = p.country;
      sel.appendChild(opt);
    }
  }

  function updateCreatorPreview() {
    var E = eng();
    var nameInput = els['creator-name'];
    var genderSel = els['creator-gender'];
    var countrySel = els['creator-country'];
    var name = nameInput && nameInput.value ? String(nameInput.value).trim() : '';
    var gender = genderSel && genderSel.value ? genderSel.value : 'random';
    var country = countrySel && countrySel.value ? countrySel.value : 'random';
    var places = (E && E.PLACES) || [];
    var place = null;
    if (country !== 'random') {
      for (var i = 0; i < places.length; i++) if (places[i] && places[i].country === country) { place = places[i]; break; }
    }
    if (!place) place = places.length ? places[Math.floor(Math.random() * places.length)] : { country: 'Somewhere', city: 'Nowhere', emoji: '🌍' };
    if (!name) {
      var g = gender === 'random' ? (Math.random() < 0.5 ? 'male' : 'female') : gender;
      var names = (E && E.NAMES) || {};
      var pool = names[g] || names.all || ['Alex'];
      var first = pool[Math.floor(Math.random() * pool.length)] || 'Alex';
      var by = (names.last && names.last.byCountry) || {};
      var lastPool = by[place.country] || by.USA || ['Smith'];
      var last = lastPool[Math.floor(Math.random() * lastPool.length)] || 'Smith';
      name = first + ' ' + last;
    }
    var genderLabel = gender === 'male' ? 'Male' : gender === 'female' ? 'Female' : gender === 'nonbinary' ? 'Non-binary' : 'Surprise';
    if (els.previewAvatar) els.previewAvatar.textContent = '👶';
    if (els.previewName) els.previewName.textContent = name;
    if (els.previewMeta) els.previewMeta.textContent = (place.emoji ? place.emoji + ' ' : '') + place.city + ', ' + place.country + ' • ' + genderLabel;
  }

  function randomizeCreator() {
    var E = eng();
    var places = (E && E.PLACES) || [];
    var place = places.length ? places[Math.floor(Math.random() * places.length)] : { country: 'USA', city: 'New York', emoji: '🗽' };
    var genders = ['male', 'female', 'nonbinary'];
    var gender = genders[Math.floor(Math.random() * genders.length)];
    var names = (E && E.NAMES) || {};
    var pool = names[gender] || names.all || ['Alex'];
    var first = pool[Math.floor(Math.random() * pool.length)] || 'Alex';
    var by = (names.last && names.last.byCountry) || {};
    var lastPool = by[place.country] || by.USA || ['Smith'];
    var last = lastPool[Math.floor(Math.random() * lastPool.length)] || 'Smith';
    if (els['creator-name']) els['creator-name'].value = first + ' ' + last;
    if (els['creator-gender']) els['creator-gender'].value = gender;
    if (els['creator-country']) els['creator-country'].value = place.country;
    updateCreatorPreview();
  }

  function submitCreator() {
    var name = els['creator-name'] ? String(els['creator-name'].value || '').trim() : '';
    var gender = els['creator-gender'] ? els['creator-gender'].value : 'random';
    var country = els['creator-country'] ? els['creator-country'].value : 'random';
    hideCreator();
    audio('chime');
    if (typeof _onCreate === 'function') _onCreate({ name: name, gender: gender, country: country });
  }

  function wireCreator() {
    if (_creatorWired) return;
    _creatorWired = true;
    if (els['creator-form'] && els['creator-form'].addEventListener) {
      els['creator-form'].addEventListener('submit', function (e) {
        if (e && e.preventDefault) e.preventDefault();
        submitCreator();
      });
    }
    if (els['creator-random'] && els['creator-random'].addEventListener) {
      els['creator-random'].addEventListener('click', function () {
        randomizeCreator();
        audio('tap');
      });
    }
    if (els['creator-name'] && els['creator-name'].addEventListener) {
      els['creator-name'].addEventListener('input', updateCreatorPreview);
    }
    if (els['creator-gender'] && els['creator-gender'].addEventListener) {
      els['creator-gender'].addEventListener('change', updateCreatorPreview);
    }
    if (els['creator-country'] && els['creator-country'].addEventListener) {
      els['creator-country'].addEventListener('change', updateCreatorPreview);
    }
    if (els['creator-graveyard'] && els['creator-graveyard'].addEventListener) {
      els['creator-graveyard'].addEventListener('click', function () {
        showGraveyard();
        audio('tap');
      });
    }
    if (els['creator-continue'] && els['creator-continue'].addEventListener) {
      els['creator-continue'].addEventListener('click', function () {
        audio('tap');
        if (typeof api.onResume === 'function') api.onResume();
        else hideCreator();
      });
    }
  }

  function setResumeAvailable(available) {
    if (els['creator-continue']) els['creator-continue'].hidden = !available;
  }

  function showCreator(onCreate) {
    _onCreate = typeof onCreate === 'function' ? onCreate : null;
    populateCountries();
    wireCreator();
    var hasSave = false;
    try {
      var E = eng();
      var key = (E && E.saveSlots && E.saveSlots.ACTIVE) || 'bitlife.active';
      if (window.localStorage) hasSave = !!window.localStorage.getItem(key);
    } catch (e) { hasSave = false; }
    setResumeAvailable(hasSave);
    updateCreatorPreview();
    if (els.creator) els.creator.hidden = false;
    _creatorOpen = true;
    applyDockLock();
    audio('pop');
    if (window.setTimeout) {
      window.setTimeout(function () {
        try { if (els['creator-name'] && els['creator-name'].focus) els['creator-name'].focus(); } catch (e) {}
      }, 60);
    }
  }

  function hideCreator() {
    if (els.creator) els.creator.hidden = true;
    _creatorOpen = false;
    applyDockLock();
  }

  /* ------------------------------------------------------------- boss mode -- */

  function setBossMode(on) {
    var layer = els['boss-layer'];
    if (!layer) return !!on;
    layer.hidden = !on;
    if (on) {
      try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}
    }
    return !!on;
  }

  function disableDock(bool) {
    _externalDockLock = !!bool;
    applyDockLock();
  }

  /* ------------------------------------------------------ engine actions -- */

  function toastKind(res) {
    if (!res) return 'info';
    if (res.logKind === 'good') return 'good';
    if (res.logKind === 'bad') return 'bad';
    if (res.logKind === 'money') return 'money';
    return res.ok ? 'info' : 'bad';
  }

  function playResultSound(res) {
    if (!res) return;
    if (res.sound) {
      audio(res.sound);
      return;
    }
    audio(res.ok ? 'pop' : 'error');
  }

  function handleResult(res, opts) {
    opts = opts || {};
    if (!res) return;
    playResultSound(res);
    if (!opts.silentToast && res.text) showToast(res.text, toastKind(res));
    if (currentGame) renderAll(currentGame);
    notifyChange();
  }

  function doEngineAction(method) {
    var E = eng();
    if (!E || !currentGame || typeof E[method] !== 'function') return;
    var res = E[method](currentGame);
    handleResult(res);
  }

  function doActivity(act) {
    var E = eng();
    if (!E || !currentGame) return;
    if (act === 'casino') {
      handleResult(E.casinoHand(currentGame));
      return;
    }
    if (typeof E[act] === 'function') {
      handleResult(E[act](currentGame));
      return;
    }
    showToast('Unknown activity.', 'bad');
  }

  function showResultModal(title, text, res) {
    var E = eng();
    var html = '<p class="outcome-text">' + esc(text || '') + '</p>';
    var deltas = [];
    if (res) {
      if (res.arrested && res.fine) deltas.push('<span class="delta down">Fine ' + esc(E ? E.fmtMoney(currentGame, res.fine) : String(res.fine)) + '</span>');
      if (res.sentence) deltas.push('<span class="delta down">' + esc(String(res.sentence)) + ' yr prison</span>');
      if (res.reward) deltas.push('<span class="delta up">+' + esc(E ? E.fmtMoney(currentGame, res.reward) : String(res.reward)) + '</span>');
      if (res.hired) deltas.push('<span class="delta up">Hired</span>');
    }
    if (deltas.length) html += '<div class="delta-row">' + deltas.join('') + '</div>';
    modal(title, html, [{ label: 'Continue', cls: 'btn-primary' }]);
  }

  function doCrime(crimeId) {
    var E = eng();
    if (!E || !currentGame) return;
    var res = E.crime(currentGame, crimeId);
    if (!res.ok) {
      handleResult(res);
      return;
    }
    playResultSound(res);
    showResultModal(res.arrested ? 'Busted' : 'Clean Getaway', res.text, res);
    renderAll(currentGame);
    notifyChange();
  }

  function startInterview(careerId) {
    var E = eng();
    if (!E || !currentGame) return;
    var offers = E.careerOffers(currentGame);
    var offer = null;
    for (var i = 0; i < offers.length; i++) if (offers[i].careerId === careerId) { offer = offers[i]; break; }
    if (!offer) return;
    if (!offer.requirementsMet) {
      audio('buzz');
      showToast('You do not meet the requirements: ' + offer.missing.join(', ') + '.', 'bad');
      return;
    }
    if (currentGame.job && currentGame.job.employed && currentGame.job.careerId === careerId) {
      handleResult(E.applyForJob(currentGame, careerId, 1));
      return;
    }
    var qIdx = Math.floor(E.rng() * INTERVIEW_QUESTIONS.length) % INTERVIEW_QUESTIONS.length;
    var q = INTERVIEW_QUESTIONS[qIdx];
    _pendingInterview = { careerId: careerId, offer: offer };
    var buttons = [];
    for (var a = 0; a < q.answers.length; a++) {
      (function (answer) {
        buttons.push({
          label: answer.label,
          cls: 'btn-ghost',
          onClick: function () { finishInterview(careerId, answer.roll); }
        });
      })(q.answers[a]);
    }
    modal('Interview: ' + offer.title, '<p class="event-prompt">' + esc(q.q) + '</p>', buttons, {
      onClose: function () { _pendingInterview = null; }
    });
  }

  function finishInterview(careerId, roll) {
    var E = eng();
    _pendingInterview = null;
    if (!E || !currentGame || !careerId) return;
    var res = E.applyForJob(currentGame, careerId, roll);
    playResultSound(res);
    showResultModal(res.hired ? 'Hired!' : 'Not This Time', res.text || res.message, res);
    renderAll(currentGame);
    notifyChange();
  }

  function doRelAction(relId, act) {
    var E = eng();
    if (!E || !currentGame) return;
    handleResult(E.relationshipActions(currentGame, relId, act));
  }

  function doPropose(relId) {
    var E = eng();
    if (!E || !currentGame) return;
    var res = E.propose(currentGame, relId);
    if (!res.ok) {
      handleResult(res);
      return;
    }
    playResultSound(res);
    showResultModal(res.accepted ? 'They Said Yes!' : 'The Proposal', res.text, res);
    renderAll(currentGame);
    notifyChange();
  }

  function doBreakup(relId) {
    var E = eng();
    if (!E || !currentGame) return;
    handleResult(E.breakup(currentGame, relId));
  }

  function doAdoptPet(type) {
    var E = eng();
    if (!E || !currentGame) return;
    handleResult(E.adoptPet(currentGame, type));
  }

  function doBuyHouse(id) {
    var E = eng();
    if (!E || !currentGame) return;
    handleResult(E.buyHouse(currentGame, id));
  }

  function doSellHouse(index) {
    var E = eng();
    if (!E || !currentGame) return;
    handleResult(E.sellHouse(currentGame, index));
  }

  function doBuyCar(id) {
    var E = eng();
    if (!E || !currentGame) return;
    handleResult(E.buyCar(currentGame, id));
  }

  function doSellCar(index) {
    var E = eng();
    if (!E || !currentGame) return;
    handleResult(E.sellCar(currentGame, index));
  }

  function doInvest(kind) {
    var E = eng();
    if (!E || !currentGame) return;
    if (Number(currentGame.money) <= 0) {
      audio('buzz');
      showToast('You have no money to invest.', 'bad');
      return;
    }
    var label = kind === 'stocks' ? 'Stocks' : kind === 'crypto' ? 'Crypto' : 'Savings';
    var max = Math.floor(Number(currentGame.money));
    var initial = Math.min(max, Math.max(1, Math.floor(max * 0.25)));
    numberPrompt('Invest in ' + label, {
      min: 1,
      max: max,
      initial: initial,
      label: 'Amount',
      hint: 'Available: ' + E.fmtMoney(currentGame, currentGame.money),
      confirmLabel: 'Invest'
    }).then(function (amount) {
      if (amount === null || amount === undefined) return;
      handleResult(E.invest(currentGame, kind, amount));
    });
  }

  function doWithdraw(kind) {
    var E = eng();
    if (!E || !currentGame) return;
    var inv = (currentGame.assets && currentGame.assets.investments) || {};
    var holding = Math.floor(Number(inv[kind]) || 0);
    var label = kind === 'stocks' ? 'Stocks' : kind === 'crypto' ? 'Crypto' : 'Savings';
    var verb = kind === 'savings' ? 'Withdraw' : 'Sell';
    if (holding <= 0) {
      audio('buzz');
      showToast('You have nothing in ' + label.toLowerCase() + ' to ' + verb.toLowerCase() + '.', 'bad');
      return;
    }
    numberPrompt(verb + ' ' + label, {
      min: 1,
      max: holding,
      initial: holding,
      label: 'Amount',
      hint: 'Available: ' + E.fmtMoney(currentGame, inv[kind] || 0),
      confirmLabel: verb
    }).then(function (amount) {
      if (amount === null || amount === undefined) return;
      handleResult(E.withdraw(currentGame, kind, amount));
    });
  }

  window.BitSim.ui = api;
})();
