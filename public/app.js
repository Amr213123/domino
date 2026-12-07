/* ============================================================
   Domino online — client
   auth (localStorage session) · i18n (ar/en) · theme · lobby · room · chat
   ============================================================ */
(function () {
  'use strict';

  var E = window.DominoEngine;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------------- i18n ---------------- */

  var T = {
    appName:      ['دومينو أونلاين', 'Domino Online'],
    logout:       ['خروج', 'Log out'],
    login:        ['دخول', 'Log in'],
    signup:       ['حساب جديد', 'Sign up'],
    authTitle:    ['أهلا بيك في الدومينو', 'Welcome to Domino'],
    authSub:      ['سجل حساب والعب أونلاين مع صحابك', 'Create an account and play online with friends'],
    username:     ['اسم المستخدم', 'Username'],
    usernamePh:   ['مثال: ahmed_99', 'e.g. ahmed_99'],
    password:     ['كلمة السر', 'Password'],
    passwordPh:   ['٨ حروف على الأقل', 'At least 8 characters'],
    chooseMode:   ['اختار طريقة اللعب', 'Choose a game mode'],
    chooseModeSub:['قوانين ثابتة وواحدة لكل وضع — اختار واحدًا للعب فورًا', 'One fixed rule set per mode. Pick one and play.'],
    back:         ['رجوع', 'Back'],
    createRoom:   ['اعمل غرفة', 'Create a room'],
    createRoomSub:['اعمل غرفة جديدة، وابعت الكود لأصحابك أو خليها عامة للكل', 'Open a room, share the code, or leave it public for everyone'],
    publicRoom:   ['غرفة عامة', 'Public room'],
    privateRoom:  ['غرفة خاصة (بدعو)', 'Private room (invite)'],
    joinByCode:   ['ادخل بكود', 'Join by code'],
    roomCodePh:   ['كود الغرفة', 'Room code'],
    enter:        ['ادخل', 'Join'],
    publicRooms:  ['غرف عامة', 'Public rooms'],
    room:         ['غرفة', 'Room'],
    copy:         ['نسخ', 'Copy'],
    bot:          ['بوت', 'Bot'],
    leave:        ['خارج', 'Leave'],
    chat:         ['الشات', 'Chat'],
    typeMsg:      ['اكتب رسالتك', 'Message'],
    send:         ['ارسال', 'Send'],
    boardEmpty:   ['الدعوة فاضية — مستنيين أول ورقة', 'The board is empty, waiting for the first tile'],
    yourHand:     ['اللي في إيدك', 'Your hand'],
    enterLobby:   ['ادخل القائمة ←', 'Enter lobby →'],
    start:        ['ابدأ اللعب', 'Start game'],
    waiting:      ['مستنيين اللاعبين', 'Waiting for players'],
    yourTurn:     ['دورك، نزّل طوبة', 'Your turn, play a tile'],
    draw:         ['اسحب', 'Draw'],
    pass:         ['باص', 'Pass'],
    turnOf:       ['الدور على', 'Turn:'],
    noPlayable:   ['معندكش طوبة تنزل', 'You have no playable tile'],
    roundEnd:     ['الجولة خلصت', 'Round over'],
    matchEnd:     ['الماتش خلص', 'Match over'],
    nextRound:    ['الجولة اللي بعدها', 'Next round'],
    newRoom:      ['غرفة جديدة', 'New room'],
    winner:       ['الكسبان', 'Winner'],
    nobodyWon:    ['محدش كسب الجولة', 'Nobody won the round'],
    score:        ['النقط', 'Score'],
    you:          ['انت', 'you'],
    copied:       ['الكود اتنسخ', 'Code copied'],
    chatEmpty:    ['مفيش رسايل لسه — ابدأ الكلام', 'No messages yet, say hello'],
    tilesLeft:    ['طوبة', 'tiles'],
    boneyard:     ['البركة', 'Boneyard'],
    players:      ['لاعبين', 'players'],
    points:       ['نقطة', 'pts'],
    publicTag:    ['عامة', 'Public'],
    privateTag:   ['خاصة (بدعو)', 'Private (invite)'],
    noRooms:      ['مفيش غرف عامة دلوقتي — اعمل واحدة', 'No public rooms right now, create one'],
    errBadName:   ['الاسم ٣–١٨ حرف أو رقم، من غير مسافات', 'Name must be 3-18 letters, digits or _'],
    errShortPass: ['كلمة السر ٨ حروف على الأقل', 'Password needs at least 8 characters'],
    errTaken:     ['الاسم ده محجوز، جرّب غيره', 'That name is taken, try another'],
    errBadLogin:  ['الاسم أو كلمة السر غلط', 'Wrong username or password'],
    errOffline:   ['مفيش اتصال بالسيرفر، جرّب تاني', 'Cannot reach the server, try again'],
    errNoRoom:    ['مفيش غرفة بالكود ده', 'No room with that code'],
    errStarted:   ['الغرفة دي بدأت خلاص', 'That room already started'],
    errFull:      ['الغرفة مليانة', 'That room is full'],
    errAuth:      ['الجلسة خلصت، سجل دخول تاني', 'Session expired, log in again'],
    errGeneric:   ['حصلت مشكلة، جرّب تاني', 'Something went wrong, try again'],
    errConn:      ['الاتصال اتقطع', 'Connection lost'],
    errNotHost:   ['ده للأستاذ بس (صاحب الغرفة)', 'Only the room host can do that'],
    errNotEnough: ['لسه اللاعبين مش كاملين', 'Not enough players yet'],
    errTile:      ['الطوبة دي مش بتنفع', 'That tile does not fit'],
    youWonRound:  ['انت كسبت الجولة!', 'You won the round!'],
    roundWon:     ['كسب الجولة', 'Won the round'],
    soundOn:      ['الصوت شغال', 'Sound on'],
    soundOff:     ['الصوت مقفول', 'Sound off'],
    themeDark:    ['وضع غامق', 'Dark mode'],
    themeLight:   ['وضع فاتح', 'Light mode']
  };

  function t(k) {
    var row = T[k];
    if (!row) return k;
    return state.lang === 'en' ? row[1] : row[0];
  }

  var AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  function n(v) {
    var s = String(v);
    if (state.lang !== 'ar') return s;
    return s.replace(/[0-9]/g, function (d) { return AR_DIGITS[+d]; });
  }

  /* ---------------- state ---------------- */

  var state = {
    lang: 'ar',
    theme: 'light',
    token: '',
    user: '',
    screen: 'login',
    mode: '2p',
    ws: null,
    wsKind: '',          /* 'lobby' | 'room' */
    rooms: [],
    room: null,
    you: -1,
    game: null,
    chat: [],
    selected: '',
    sound: true,
    prevGame: null,
    chatCount: 0,
    sheetKey: '',
    roomsTimer: 0
  };

  var MODE_ORDER = ['2p', '3p', '4s', '4t'];

  var ICONS = {
    '2p': '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="8" cy="8" r="3"/><path d="M2.5 20c0-3 2.5-5 5.5-5s5.5 2 5.5 5"/><circle cx="17" cy="9.5" r="2.4"/><path d="M14 20c0-2.4 1.6-4 3.2-4S21 17.6 21 20"/></svg>',
    '3p': '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="6" r="2.6"/><circle cx="5" cy="15" r="2.6"/><circle cx="19" cy="15" r="2.6"/><path d="M7 21c0-2.6 2.2-4.4 5-4.4s5 1.8 5 4.4"/></svg>',
    '4s': '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="7" cy="7" r="2.4"/><circle cx="17" cy="7" r="2.4"/><circle cx="7" cy="17" r="2.4"/><circle cx="17" cy="17" r="2.4"/></svg>',
    '4t': '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="8" cy="8" r="2.6"/><circle cx="16" cy="8" r="2.6"/><path d="M3 19c0-2.6 2.2-4.4 5-4.4"/><path d="M21 19c0-2.6-2.2-4.4-5-4.4"/><path d="M8 19h8"/></svg>'
  };

  /* ---------------- icons ---------------- */

  var SVG = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
  var ICON_MOON = '<svg ' + SVG + '><path d="M20.5 14.6A8.6 8.6 0 1 1 9.4 3.5a7 7 0 0 0 11.1 11.1z"/></svg>';
  var ICON_SUN = '<svg ' + SVG + '><circle cx="12" cy="12" r="4.2"/><path d="M12 2.4v2.3M12 19.3v2.3M2.4 12h2.3M19.3 12h2.3M5.1 5.1l1.7 1.7M17.2 17.2l1.7 1.7M18.9 5.1l-1.7 1.7M6.8 17.2l-1.7 1.7"/></svg>';
  var ICON_SOUND_ON = '<svg ' + SVG + '><path d="M3.6 9.4h3.3L12 5.3v13.4L6.9 14.6H3.6z" fill="currentColor" stroke="none"/><path d="M15.5 8.7a4.7 4.7 0 0 1 0 6.6"/><path d="M18.2 6a8.4 8.4 0 0 1 0 12"/></svg>';
  var ICON_SOUND_OFF = '<svg ' + SVG + '><path d="M3.6 9.4h3.3L12 5.3v13.4L6.9 14.6H3.6z" fill="currentColor" stroke="none"/><path d="M16 9.6l5 4.8M21 9.6l-5 4.8"/></svg>';

  /* ---------------- sound (WebAudio, no files) ---------------- */

  var Sound = (function () {
    var ctx = null, noiseBuf = null;

    function ac() {
      if (ctx) return ctx;
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { ctx = new C(); } catch (e) { ctx = null; }
      return ctx;
    }

    function resume() {
      var c = ac();
      if (c && c.state === 'suspended') { try { c.resume(); } catch (e) {} }
    }

    function noise(c) {
      if (noiseBuf) return noiseBuf;
      var len = Math.floor(c.sampleRate * 0.25);
      noiseBuf = c.createBuffer(1, len, c.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      return noiseBuf;
    }

    function tone(freq, at, dur, peak, type) {
      var c = ac(); if (!c) return;
      var t0 = c.currentTime + at;
      var o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t0); o.stop(t0 + dur + 0.03);
    }

    function tick(at, dur, peak, freq, q) {
      var c = ac(); if (!c) return;
      var t0 = c.currentTime + at;
      var s = c.createBufferSource();
      s.buffer = noise(c);
      var f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq || 1600;
      f.Q.value = q || 1.2;
      var g = c.createGain();
      g.gain.setValueAtTime(peak, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(f); f.connect(g); g.connect(c.destination);
      s.start(t0); s.stop(t0 + dur + 0.02);
    }

    var lib = {
      place: function () { tick(0, 0.055, 0.24, 1900, 1.5); tone(300, 0.004, 0.07, 0.09, 'triangle'); },
      draw: function () { tick(0, 0.13, 0.11, 850, 0.8); tone(430, 0.02, 0.1, 0.05, 'sine'); },
      pass: function () { tone(240, 0, 0.1, 0.07, 'triangle'); tone(185, 0.09, 0.13, 0.06, 'triangle'); },
      turn: function () { tone(659, 0, 0.1, 0.07, 'sine'); tone(880, 0.1, 0.14, 0.06, 'sine'); },
      round: function () { tone(523.25, 0, 0.14, 0.08); tone(659.25, 0.12, 0.14, 0.08); tone(783.99, 0.24, 0.3, 0.09); }
    };

    return {
      resume: resume,
      play: function (kind) {
        if (!state.sound) return;
        var c = ac();
        if (!c) return;
        if (c.state === 'suspended') { try { c.resume(); } catch (e) {} }
        var fn = lib[kind];
        if (!fn) return;
        try { fn(); } catch (e) {}
      }
    };
  })();

  /* ---------------- tiny dom helpers ---------------- */

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function btn(label, cls, onClick) {
    var b = el('button', 'btn ' + (cls || ''), label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  var toastTimer = 0;
  function toast(msg, isErr) {
    var box = $('toast');
    box.textContent = msg;
    box.className = 'toast' + (isErr ? ' err' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { box.className = 'toast hidden'; }, 2600);
  }

  function errText(code, fallback) {
    var map = {
      badname: 'errBadName', shortpass: 'errShortPass', taken: 'errTaken',
      badlogin: 'errBadLogin', offline: 'errOffline', 'no-room': 'errNoRoom',
      'room-started': 'errStarted', 'room-full': 'errFull', auth: 'errAuth',
      'not-host': 'errNotHost', 'not-enough': 'errNotEnough'
    };
    if (map[code]) return t(map[code]);
    if (fallback && /[\u0600-\u06FF]/.test(fallback)) return fallback;
    return t('errGeneric');
  }

  /* ---------------- theme + lang ---------------- */

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    var b = $('btn-theme');
    b.innerHTML = state.theme === 'dark' ? ICON_SUN : ICON_MOON;
    b.title = state.theme === 'dark' ? t('themeLight') : t('themeDark');
    try { localStorage.setItem('domino.theme.v2', state.theme); } catch (e) {}
  }

  function paintSound() {
    var b = $('btn-sound');
    if (!b) return;
    b.innerHTML = state.sound ? ICON_SOUND_ON : ICON_SOUND_OFF;
    b.title = state.sound ? t('soundOn') : t('soundOff');
    b.setAttribute('aria-label', state.sound ? t('soundOn') : t('soundOff'));
    b.classList.toggle('off', !state.sound);
  }

  function applyLang() {
    var ar = state.lang === 'ar';
    document.documentElement.setAttribute('lang', ar ? 'ar' : 'en');
    document.documentElement.setAttribute('dir', ar ? 'rtl' : 'ltr');
    $('btn-lang').textContent = ar ? 'English' : 'عربي';
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = t(nodes[i].getAttribute('data-i18n'));
    var phs = document.querySelectorAll('[data-ph]');
    for (var j = 0; j < phs.length; j++) phs[j].setAttribute('placeholder', t(phs[j].getAttribute('data-ph')));
    renderModes();
    renderLobby();
    renderRoom();
    paintSound();
    applyTheme();
  }

  /* ---------------- screens ---------------- */

  function show(name) {
    state.screen = name;
    var map = { login: 'screen-login', modes: 'screen-modes', lobby: 'screen-lobby', room: 'screen-room' };
    Object.keys(map).forEach(function (k) {
      var node = $(map[k]);
      if (node) node.classList.toggle('hidden', k !== name);
    });
    $('btn-logout').classList.toggle('hidden', name === 'login');
    $('user-chip').classList.toggle('hidden', name === 'login');
  }

  /* ---------------- auth ---------------- */

  function api(path, body) {
    var opts = { method: body ? 'POST' : 'GET', headers: {} };
    if (body) {
      opts.headers['content-type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    return fetch('/api' + path, opts)
      .then(function (r) { return r.json().then(function (j) { j = j || {}; j.httpStatus = r.status; return j; }); })
      .catch(function () { return { ok: false, error: 'offline' }; });
  }

  function setAuthMsg(msg, ok) {
    var box = $('auth-msg');
    box.textContent = msg || '';
    box.className = 'auth-msg' + (ok ? ' ok' : '');
  }

  function signedIn(token, user) {
    state.token = token;
    state.user = user;
    try {
      localStorage.setItem('domino.token', token);
      localStorage.setItem('domino.user', user);
    } catch (e) {}
    $('user-name').textContent = user;
    setAuthMsg('');
    connectLobby();
    var deep = new URLSearchParams(location.search).get('room');
    if (deep) {
      show('modes');
      sendLobby({ t: 'join', code: deep.trim().toUpperCase() });
    } else {
      show('modes');
    }
  }

  function doLogin() {
    var user = $('login-user').value.trim();
    var pass = $('login-pass').value;
    if (user.length < 3 || pass.length < 8) { setAuthMsg(t('errShortPass')); return; }
    setAuthMsg('');
    api('/login', { username: user, password: pass }).then(function (r) {
      if (r.ok) signedIn(r.token, r.username);
      else setAuthMsg(errText(r.error));
    });
  }

  function doSignup() {
    var user = $('login-user').value.trim();
    var pass = $('login-pass').value;
    if (user.length < 3) { setAuthMsg(t('errBadName')); return; }
    if (pass.length < 8) { setAuthMsg(t('errShortPass')); return; }
    setAuthMsg('');
    api('/signup', { username: user, password: pass }).then(function (r) {
      if (r.ok) signedIn(r.token, r.username);
      else setAuthMsg(errText(r.error));
    });
  }

  function doLogout() {
    var token = state.token;
    closeSocket();
    state.token = ''; state.user = ''; state.room = null; state.game = null; state.chat = [];
    try { localStorage.removeItem('domino.token'); localStorage.removeItem('domino.user'); } catch (e) {}
    show('login');
    $('login-pass').value = '';
    setAuthMsg('');
    if (token) api('/logout', { token: token });
  }

  function restoreSession() {
    var token = '', user = '';
    try {
      token = localStorage.getItem('domino.token') || '';
      user = localStorage.getItem('domino.user') || '';
    } catch (e) {}
    if (!token) { show('login'); return; }
    api('/verify?token=' + encodeURIComponent(token)).then(function (r) {
      if (r && r.ok) signedIn(token, r.username);
      else {
        try { localStorage.removeItem('domino.token'); localStorage.removeItem('domino.user'); } catch (e) {}
        show('login');
      }
    });
  }

  /* ---------------- sockets ---------------- */

  function wsUrl(roomCode) {
    var proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
    var u = proto + location.host + '/ws?token=' + encodeURIComponent(state.token);
    if (roomCode) u += '&room=' + encodeURIComponent(roomCode);
    return u;
  }

  function closeSocket() {
    if (state.ws) {
      try { state.ws.onclose = null; state.ws.close(); } catch (e) {}
    }
    state.ws = null;
    state.wsKind = '';
    if (state.roomsTimer) { clearInterval(state.roomsTimer); state.roomsTimer = 0; }
  }

  function openSocket(roomCode) {
    closeSocket();
    var ws = new WebSocket(wsUrl(roomCode));
    state.ws = ws;
    state.wsKind = roomCode ? 'room' : 'lobby';
    ws.onopen = function () {
      if (roomCode) {
        var create = state.pendingCreate;
        state.pendingCreate = null;
        send({ t: 'hello', create: create || null });
      } else {
        send({ t: 'hello' });
        if (state.roomsTimer) clearInterval(state.roomsTimer);
        state.roomsTimer = setInterval(function () {
          if (state.wsKind === 'lobby' && state.ws && state.ws.readyState === 1) send({ t: 'rooms' });
        }, 12000);
      }
    };
    ws.onmessage = function (ev) {
      var msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      onMessage(msg);
    };
    ws.onclose = function () {
      if (state.ws !== ws) return;
      state.ws = null;
      if (state.wsKind === 'room') {
        state.wsKind = '';
        state.room = null; state.game = null; state.chat = [];
        closeSheet();
        toast(t('errConn'), true);
        if (state.token) { connectLobby(); show('lobby'); }
      }
    };
  }

  function send(msg) {
    if (state.ws && state.ws.readyState === 1) {
      state.ws.send(JSON.stringify(msg));
      return true;
    }
    return false;
  }

  function connectLobby() {
    state.room = null; state.game = null; state.chat = []; state.prevGame = null;
    openSocket(null);
  }

  function joinRoom(code, create) {
    state.prevGame = null;
    state.pendingCreate = create || null;
    openSocket(code);
  }

  /* ---------------- messages ---------------- */

  function onMessage(msg) {
    switch (msg.t) {
      case 'welcome':
        if (msg.username) { state.user = msg.username; $('user-name').textContent = msg.username; }
        return;
      case 'rooms':
        state.rooms = msg.rooms || [];
        renderRooms();
        return;
      case 'room':
        state.pendingCreate = null;
        joinRoom(msg.code, msg.create);
        show('room');
        return;
      case 'joined':
        state.roomCode = msg.code;
        if (state.you < 0) { state.chat = []; state.chatCount = 0; }
        return;
      case 'state':
        state.room = msg.room;
        state.you = (typeof msg.you === 'number') ? msg.you : -1;
        state.game = msg.game || null;
        state.chat = msg.chat || [];
        handleSounds(state.game);
        renderRoom();
        return;
      case 'error':
        onServerError(msg);
        return;
      default:
        return;
    }
  }

  function onServerError(msg) {
    if (msg.code === 'no-round' || msg.code === 'unknown') return;
    if (msg.code === 'auth') { toast(t('errAuth'), true); doLogout(); return; }
    if (msg.code === 'no-room' && state.wsKind === 'room') {
      toast(t('errNoRoom'), true);
      connectLobby(); show('lobby');
      return;
    }
    toast(errText(msg.code, msg.message), true);
  }

  /* ---------------- modes ---------------- */

  function renderModes() {
    var grid = $('mode-grid');
    if (!grid) return;
    clear(grid);
    MODE_ORDER.forEach(function (id) {
      var m = E.MODES[id];
      if (!m) return;
      var card = el('button', 'mode-card');
      card.type = 'button';
      var top = el('div', 'mc-top');
      var icon = el('span', 'mc-icon');
      icon.innerHTML = ICONS[id] || '';
      var badge = el('span', 'mc-badge', n(m.target) + ' ' + t('points'));
      top.appendChild(icon);
      top.appendChild(badge);
      card.appendChild(top);
      card.appendChild(el('div', 'mc-title', E.modeName(id, state.lang)));
      card.appendChild(el('div', 'mc-desc', E.modeDesc(id, state.lang)));
      card.appendChild(el('div', 'mc-link', t('enterLobby')));
      card.addEventListener('click', function () {
        state.mode = id;
        show('lobby');
        renderLobby();
      });
      grid.appendChild(card);
    });
  }

  /* ---------------- lobby ---------------- */

  function renderLobby() {
    if (!state.room && state.screen !== 'lobby') return;
    var id = state.mode;
    $('lobby-mode').textContent = E.modeName(id, state.lang) + ' · ' + n(E.MODES[id].target) + ' ' + t('points');
    $('lobby-mode-desc').textContent = E.modeDesc(id, state.lang);
    renderRooms();
  }

  function renderRooms() {
    var list = $('rooms-list');
    if (!list) return;
    clear(list);
    var rooms = (state.rooms || []).filter(function (r) { return r.mode === state.mode; });
    var count = $('rooms-count');
    count.textContent = n(rooms.length);
    if (!rooms.length) {
      list.appendChild(el('div', 'empty', t('noRooms')));
      return;
    }
    rooms.forEach(function (r) {
      var row = el('div', 'room-row');
      var info = el('div', 'rr-info');
      info.appendChild(el('div', 'rr-name', r.host || (r.names && r.names[0]) || '—'));
      var meta = el('div', 'rr-meta');
      meta.appendChild(el('span', null, n(r.count) + '/' + n(r.capacity)));
      var dots = el('span', 'rr-dots');
      for (var i = 0; i < r.capacity; i++) dots.appendChild(el('i', i < r.count ? '' : 'free'));
      meta.appendChild(dots);
      meta.appendChild(el('span', 'rr-code', r.code));
      info.appendChild(meta);
      row.appendChild(info);
      var b = el('button', 'btn gold tiny', t('enter'));
      b.type = 'button';
      b.addEventListener('click', function () { send({ t: 'join', code: r.code }); });
      row.appendChild(b);
      list.appendChild(row);
    });
  }

  /* ---------------- room render ---------------- */

  function handleSounds(g) {
    var prev = state.prevGame;
    state.prevGame = g
      ? { turn: g.turn, phase: g.phase, round: g.round, act: (g.lastAction && g.lastAction.n) || 0 }
      : null;
    if (!g || !prev) return;
    var act = (g.lastAction && g.lastAction.n) || 0;
    if (g.lastAction && act > prev.act) {
      var k = g.lastAction.kind;
      if (k === 'play') Sound.play('place');
      else if (k === 'draw') Sound.play('draw');
      else if (k === 'pass') Sound.play('pass');
    }
    if ((g.phase === 'roundEnd' || g.phase === 'matchEnd') && prev.phase === 'playing') {
      Sound.play('round');
    }
    if (g.phase === 'playing' && g.turn === state.you && prev.turn !== state.you) {
      Sound.play('turn');
    }
  }

  function renderRoom() {
    if (state.screen !== 'room') return;
    var room = state.room;
    if (!room) return;
    $('room-code').textContent = room.code || '------';
    $('room-type').textContent = room.isPrivate ? t('privateTag') : t('publicTag');
    var host = room.host === state.user;
    $('btn-addbot').classList.toggle('hidden', !(host && room.phase === 'lobby' && room.players.length < room.capacity));
    renderPlayers();
    renderStatus();
    renderBoard();
    renderHand();
    renderChat();
    maybeSheet();
  }

  function crownEl() {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'crown');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '11');
    svg.setAttribute('height', '11');
    var path = document.createElementNS(NS, 'path');
    path.setAttribute('d', 'M2.5 18.5h19L19.6 7.6l-5 4.2L12 4.2 9.4 11.8l-5-4.2z');
    path.setAttribute('fill', 'currentColor');
    svg.appendChild(path);
    return svg;
  }

  function renderPlayers() {
    var row = $('players-row');
    clear(row);
    var room = state.room, g = state.game;
    if (!room) return;
    room.players.forEach(function (p, i) {
      var item = el('div', 'player' + (g && g.phase === 'playing' && g.turn === i ? ' turn' : ''));
      item.appendChild(el('span', 'av', (p.name || '?').slice(0, 1).toUpperCase()));
      var col = el('span', 'pcol');
      var nameRow = el('span', 'pname');
      if (p.name === room.host) nameRow.appendChild(crownEl());
      nameRow.appendChild(el('span', 'ptxt', p.name + (i === state.you ? ' (' + t('you') + ')' : '')));
      col.appendChild(nameRow);
      var sc = 0;
      if (g && g.scores) {
        var v = g.teams ? g.scores[g.teamOf[i]] : g.scores[i];
        if (v !== undefined) sc = v;
      }
      col.appendChild(el('span', 'pscore', n(sc) + ' ' + t('points')));
      item.appendChild(col);
      row.appendChild(item);
    });
    row.appendChild(el('span', 'mode-chip', E.modeName(room.mode, state.lang)));
  }

  function renderStatus() {
    var bar = $('status-bar');
    clear(bar);
    bar.className = 'status-bar';
    var room = state.room, g = state.game;
    if (!room) return;

    if (room.phase === 'lobby' || !g) {
      bar.appendChild(el('span', null, t('waiting') + ' (' + n(room.players.length) + '/' + n(room.capacity) + ')'));
      if (room.host === state.user && room.players.length === room.capacity) {
        bar.appendChild(btn(t('start'), 'gold', function () { send({ t: 'start' }); }));
      }
      return;
    }

    if (g.phase === 'playing') {
      if (g.turn === state.you) {
        bar.className = 'status-bar mine';
        if (g.canPlay) {
          bar.appendChild(el('span', null, t('yourTurn')));
        } else {
          bar.appendChild(el('span', null, t('noPlayable')));
          if (g.boneyardCount > 0) {
            bar.appendChild(btn(t('draw'), 'gold', function () { send({ t: 'draw' }); }));
          } else {
            bar.appendChild(btn(t('pass'), 'gold', function () { send({ t: 'pass' }); }));
          }
        }
      } else {
        bar.appendChild(el('span', null, t('turnOf') + ' ' + (g.names[g.turn] || '')));
      }
      return;
    }

    if (g.phase === 'matchEnd') {
      bar.appendChild(el('span', null, t('matchEnd') + ': ' + (g.matchWinnerLabel || '')));
      if (state.room.host === state.user) {
        bar.appendChild(btn(t('newRoom'), 'gold', function () { send({ t: 'restart' }); }));
      }
      return;
    }

    bar.appendChild(el('span', null, t('roundEnd')));
    bar.appendChild(btn(t('nextRound'), 'gold', function () { send({ t: 'next' }); }));
  }

  /* ---------------- tiles ---------------- */

  var PIPS = {
    0: [], 1: [5], 2: [3, 7], 3: [3, 5, 7],
    4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9]
  };

  function halfEl(v) {
    var h = el('div', 'half');
    var on = PIPS[v] || [];
    for (var i = 1; i <= 9; i++) {
      h.appendChild(el('div', 'c' + (on.indexOf(i) >= 0 ? ' on' : '')));
    }
    return h;
  }

  function tileEl(tile, vertical, cls) {
    var d = el('div', 'tile ' + (vertical ? 'v' : 'h') + (cls ? ' ' + cls : ''));
    d.appendChild(halfEl(tile.a));
    d.appendChild(halfEl(tile.b));
    return d;
  }

  /* ---------------- board ---------------- */

  function renderBoard() {
    var chain = $('chain');
    var ends = $('ends');
    var empty = $('board-empty');
    var g = state.game;
    clear(chain);
    clear(ends);

    var has = !!(g && g.chain && g.chain.length);
    empty.classList.toggle('hidden', has);
    if (!has) return;

    g.chain.forEach(function (tile, i) {
      chain.appendChild(tileEl(tile, tile.a === tile.b, i === g.chain.length - 1 && g.lastMove ? 'new' : ''));
    });

    if (g.leftEnd !== null && g.leftEnd !== undefined) {
      ends.appendChild(el('span', 'end-badge l', n(g.leftEnd)));
    }
    if (g.rightEnd !== null && g.rightEnd !== undefined) {
      ends.appendChild(el('span', 'end-badge r', n(g.rightEnd)));
    }

    if (state.selected) {
      var info = endsOf(state.selected);
      if (info.length > 1) {
        ['left', 'right'].forEach(function (side) {
          var b = el('button', 'endpick ' + (side === 'left' ? 'l' : 'r'), side === 'left' ? '←' : '→');
          b.type = 'button';
          b.title = side;
          b.addEventListener('click', function () { playTile(state.selected, side); });
          ends.appendChild(b);
        });
      }
    }
    chain.scrollLeft = chain.scrollWidth;
  }

  function endsOf(tileId) {
    var g = state.game;
    if (!g || !g.handEnds) return [];
    for (var i = 0; i < g.handEnds.length; i++) {
      if (g.handEnds[i].id === tileId) return g.handEnds[i].ends || [];
    }
    return [];
  }

  /* ---------------- hand ---------------- */

  function renderHand() {
    var hand = $('hand');
    clear(hand);
    var g = state.game;
    var count = $('hand-count');
    if (!g || !g.hand || !g.hand.length) {
      count.textContent = n(0);
      hand.appendChild(el('div', 'empty', g ? t('waiting') : '—'));
      return;
    }
    count.textContent = n(g.hand.length);
    var myTurn = g.phase === 'playing' && g.turn === state.you;
    g.hand.forEach(function (tile) {
      var ends = endsOf(tile.id);
      var playable = myTurn && ends.length > 0;
      var cls = playable ? 'playable' : (myTurn ? 'dead' : '');
      if (state.selected === tile.id) cls += ' sel';
      var node = tileEl(tile, false, cls);
      if (playable) {
        node.addEventListener('click', function () { onTileTap(tile.id, ends); });
      }
      hand.appendChild(node);
    });
  }

  function onTileTap(tileId, ends) {
    if (state.selected === tileId) {
      state.selected = '';
      renderBoard(); renderHand();
      return;
    }
    if (ends.length > 1) {
      state.selected = tileId;
      renderBoard(); renderHand();
      return;
    }
    playTile(tileId, ends[0] === 'start' ? 'start' : ends[0]);
  }

  function playTile(tileId, end) {
    state.selected = '';
    send({ t: 'play', tile: tileId, end: end });
    renderBoard(); renderHand();
  }

  /* ---------------- chat ---------------- */

  function renderChat() {
    var list = $('chat-list');
    if (!list) return;
    var msgs = state.chat || [];
    clear(list);
    if (!msgs.length) {
      list.appendChild(el('div', 'chat-empty', t('chatEmpty')));
      state.chatCount = 0;
      return;
    }
    msgs.forEach(function (m) {
      var node = el('div', 'msg' + (m.name === state.user ? ' mine' : ''));
      node.appendChild(el('span', 'who', m.name === state.user ? t('you') : m.name));
      node.appendChild(document.createTextNode(m.text));
      list.appendChild(node);
    });
    if (msgs.length !== state.chatCount) {
      state.chatCount = msgs.length;
      list.scrollTop = list.scrollHeight;
    }
  }

  function sendChat() {
    var input = $('chat-text');
    var text = input.value.trim();
    if (!text) return;
    if (!send({ t: 'chat', text: text })) { toast(t('errConn'), true); return; }
    input.value = '';
  }

  /* ---------------- result sheet ---------------- */

  function closeSheet() {
    $('overlay').classList.add('hidden');
    clear($('sheet'));
  }

  function maybeSheet() {
    var g = state.game;
    if (!g || (g.phase !== 'roundEnd' && g.phase !== 'matchEnd')) {
      if (state.sheetKey) { state.sheetKey = ''; closeSheet(); }
      return;
    }
    var key = g.phase + ':' + g.round + ':' + (g.matchWinner === null || g.matchWinner === undefined ? '' : g.matchWinner);
    if (key === state.sheetKey) return;
    state.sheetKey = key;
    openResultSheet(g);
  }

  function openResultSheet(g) {
    var sheet = $('sheet');
    clear(sheet);
    var res = g.roundResult || {};
    var over = g.phase === 'matchEnd';

    sheet.appendChild(el('h2', null, over ? t('matchEnd') : t('roundEnd')));
    var who = (res.winner === null || res.winner === undefined)
      ? t('nobodyWon')
      : (res.winnerLabel || '') + ' ' + t('roundWon');
    sheet.appendChild(el('div', 'sub', who + ' · +' + n(res.points || 0) + ' ' + t('points')));

    var table = el('table', 'res-table');
    var names = res.names || g.names || [];
    var scores = res.scores || g.scores || [];
    names.forEach(function (nm, i) {
      var tr = el('tr', (g.teams ? g.teamOf[i] === res.winner : i === res.winner) ? 'win' : '');
      tr.appendChild(el('td', null, nm + (i === state.you ? ' (' + t('you') + ')' : '')));
      var slot = g.teams ? g.teamOf[i] : i;
      tr.appendChild(el('td', null, n(scores[slot] !== undefined ? scores[slot] : 0) + ' / ' + n(g.target)));
      table.appendChild(tr);
    });
    sheet.appendChild(table);

    if (over) {
      sheet.appendChild(el('div', 'sub', t('winner') + ': ' + (g.matchWinnerLabel || '')));
      if (state.room && state.room.host === state.user) {
        sheet.appendChild(btn(t('newRoom'), 'gold block', function () { send({ t: 'restart' }); closeSheet(); }));
      }
      sheet.appendChild(btn(t('leave'), 'ghost block', function () { closeSheet(); leaveRoom(); }));
    } else {
      sheet.appendChild(btn(t('nextRound'), 'gold block', function () { send({ t: 'next' }); closeSheet(); }));
    }
    $('overlay').classList.remove('hidden');
  }

  /* ---------------- room actions ---------------- */

  function leaveRoom() {
    if (state.wsKind === 'room') send({ t: 'leave' });
    state.room = null; state.game = null; state.chat = []; state.selected = ''; state.sheetKey = '';
    state.chatCount = 0;
    closeSheet();
    connectLobby();
    show('lobby');
    renderLobby();
  }

  function copyCode() {
    var code = (state.room && state.room.code) || '';
    if (!code) return;
    var done = function () { toast(t('copied')); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(done, function () { toast(code); });
    } else {
      toast(code);
    }
  }

  /* ---------------- wiring ---------------- */

  function wire() {
    $('btn-theme').addEventListener('click', function () {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      applyTheme();
    });
    $('btn-lang').addEventListener('click', function () {
      state.lang = state.lang === 'ar' ? 'en' : 'ar';
      try { localStorage.setItem('domino.lang', state.lang); } catch (e) {}
      applyLang();
    });
    $('btn-sound').addEventListener('click', function () {
      state.sound = !state.sound;
      try { localStorage.setItem('domino.sound', state.sound ? '1' : '0'); } catch (e) {}
      paintSound();
      if (state.sound) { Sound.resume(); Sound.play('turn'); }
    });
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, function () { Sound.resume(); }, { once: true, passive: true });
    });
    $('btn-logout').addEventListener('click', doLogout);
    $('btn-login').addEventListener('click', doLogin);
    $('btn-signup').addEventListener('click', doSignup);
    $('login-pass').addEventListener('keydown', function (e) { if (e.key === 'Enter') doLogin(); });
    $('login-user').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('login-pass').focus(); });

    $('btn-back-modes').addEventListener('click', function () { show('modes'); });
    $('btn-create-public').addEventListener('click', function () {
      if (!send({ t: 'create', mode: state.mode, private: false })) toast(t('errConn'), true);
    });
    $('btn-create-private').addEventListener('click', function () {
      if (!send({ t: 'create', mode: state.mode, private: true })) toast(t('errConn'), true);
    });
    $('btn-join').addEventListener('click', function () {
      var code = $('join-code').value.trim().toUpperCase();
      if (!code) return;
      if (!send({ t: 'join', code: code })) toast(t('errConn'), true);
    });
    $('join-code').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') $('btn-join').click();
    });
    $('join-code').addEventListener('input', function (e) {
      e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    });

    $('btn-copy').addEventListener('click', copyCode);
    $('btn-leave').addEventListener('click', leaveRoom);
    $('btn-addbot').addEventListener('click', function () { send({ t: 'addBot' }); });
    $('btn-send').addEventListener('click', sendChat);
    $('chat-text').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); sendChat(); }
    });
    $('overlay').addEventListener('click', function (e) {
      if (e.target === $('overlay') && state.game && state.game.phase === 'playing') closeSheet();
    });
    window.addEventListener('beforeunload', function () {
      if (state.wsKind === 'room') { try { send({ t: 'leave' }); } catch (e) {} }
    });
  }

  /* ---------------- boot ---------------- */

  function boot() {
    try {
      var th = localStorage.getItem('domino.theme.v2');
      if (th === 'light' || th === 'dark') state.theme = th;
      var lg = localStorage.getItem('domino.lang');
      if (lg === 'en' || lg === 'ar') state.lang = lg;
      if (localStorage.getItem('domino.sound') === '0') state.sound = false;
    } catch (e) {}
    applyTheme();
    paintSound();
    wire();
    renderModes();
    applyLang();
    show('login');
    restoreSession();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
