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
    password:     ['كلمة السر (حروف وأرقام)', 'Password (letters and numbers)'],
    passwordPh:   ['٦ حروف وأرقام على الأقل', 'At least 6 letters and numbers'],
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
    errShortPass: ['كلمة السر لازم ٦ حروف على الأقل، وفيهم حرف ورقم', 'Password needs at least 6 characters, with a letter and a number'],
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
    themeLight:   ['وضع فاتح', 'Light mode'],
    micStart:     ['سجّل رسالة صوتية', 'Record a voice message'],
    micStop:      ['وقّف التسجيل', 'Stop recording'],
    micDenied:    ['محتاج إذن المايك. افتح إعدادات المتصفح واسمح للموقع بالمايك وجرّب تاني.', 'Microphone permission is needed. Allow the mic for this site in your browser and try again.'],
    micNoDevice:  ['مفيش مايك متاح على الجهاز ده', 'No microphone found on this device'],
    micFail:      ['التسجيل فشل، جرّب تاني', 'Recording failed, try again'],
    micShort:     ['المقطع قصير أوي', 'That clip is too short'],
    voiceTooBig:  ['المقطع كبير، جرّب مقطع أقصر', 'That clip is too big, try a shorter one'],
    voiceMsg:     ['رسالة صوتية', 'Voice message'],
    voiceUnavailable: ['الرسالة الصوتية دي مش متاحة دلوقتي', 'This voice message is no longer available'],
    cancel:       ['إلغاء', 'Cancel'],
    admin:        ['الإدارة', 'Admin'],
    adminTitle:   ['لوحة الإدارة', 'Admin panel'],
    adminBadge:   ['مشرف', 'Admin'],
    adminRooms:   ['كل الغرف', 'All rooms'],
    adminUsers:   ['المستخدمين', 'Users'],
    adminOnly:    ['الصفحة دي للمشرف بس', 'Admins only'],
    refresh:      ['تحديث', 'Refresh'],
    closeRoom:    ['اقفل', 'Close'],
    kick:         ['اطرد', 'Kick'],
    host:         ['المضيف', 'Host'],
    registered:   ['اتسجل', 'Registered'],
    lastSeen:     ['آخر ظهور', 'Last seen'],
    never:        ['لسه ما دخلش', 'Never'],
    phaseLobby:   ['لوبي', 'Lobby'],
    phasePlaying: ['جاري اللعب', 'Playing'],
    noRoomsAdmin: ['مفيش غرف دلوقتي', 'No rooms right now'],
    noUsers:      ['مفيش مستخدمين', 'No users'],
    closedOk:     ['الغرفة اتقفلت', 'Room closed'],
    kickedOk:     ['اللاعب اتطرد', 'Player removed'],
    errKicked:    ['المشرف طردك من الغرفة', 'An admin removed you from the room'],
    today:        ['اليوم', 'Today'],
    yesterday:    ['أمس', 'Yesterday'],
    newMsgs:      ['رسالة جديدة', 'new'],
    reply:        ['رد', 'Reply'],
    delete:       ['حذف', 'Delete'],
    react:        ['تفاعل', 'React'],
    cancelReply:  ['إلغاء الرد', 'Cancel reply'],
    deletedMsg:   ['الرسالة اتشالت', 'This message was deleted'],
    stSent:       ['اتبعتت', 'Sent'],
    stDelivered:  ['اتوصلت', 'Delivered'],
    stRead:       ['اتقرأت', 'Read'],
    sysJoin:      ['انضم للغرفة', 'joined the room'],
    sysLeave:     ['خرج من الغرفة', 'left the room'],
    sysKick:      ['اتطرد من الغرفة', 'was removed from the room'],
    sysJoinYou:   ['انت انضميت للغرفة', 'You joined the room'],
    sysLeaveYou:  ['انت خرجت من الغرفة', 'You left the room'],
    sysKickYou:   ['انت اتطردت من الغرفة', 'You were removed from the room'],
    online:       ['متصل', 'online'],
    typingOne:    ['بيكتب…', 'is typing…'],
    typingMany:   ['بيكتبوا…', 'are typing…']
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
    typing: [],
    unread: 0,
    chatAct: '',
    replyTo: null,
    selected: '',
    sound: true,
    admin: false,
    adminFrom: 'modes',
    quietClose: false,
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
  var ICON_MIC = '<svg ' + SVG + '><rect x="9" y="2.6" width="6" height="10.6" rx="3"/><path d="M5.4 11.2a6.6 6.6 0 0 0 13.2 0"/><path d="M12 17.8v3.4"/><path d="M8.8 21.2h6.4"/></svg>';
  var ICON_STOP = '<svg ' + SVG + '><rect x="6.6" y="6.6" width="10.8" height="10.8" rx="2.2" fill="currentColor" stroke="none"/></svg>';
  var ICON_PLAY = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M8 4.6v14.8L20 12z"/></svg>';
  var ICON_PAUSE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><rect x="6.2" y="4.8" width="4.4" height="14.4" rx="1.2"/><rect x="13.4" y="4.8" width="4.4" height="14.4" rx="1.2"/></svg>';
  var ICON_SPIN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 3.4a8.6 8.6 0 1 0 8.6 8.6"/></svg>';
  var ICON_TICK1 = '<svg ' + SVG + '><path d="M4.5 12.6l4.8 4.8L20 6.6"/></svg>';
  var ICON_TICK2 = '<svg ' + SVG + '><path d="M2.4 12.7l4.5 4.5L15 8.2"/><path d="M9.2 15.6l1.7 1.6L19.6 8.2"/></svg>';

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
      'not-host': 'errNotHost', 'not-enough': 'errNotEnough',
      forbidden: 'adminOnly', kicked: 'errKicked'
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
    paintMic();
    applyTheme();
    renderReplyBar();
    if (state.screen === 'admin') loadAdmin();
  }

  /* ---------------- screens ---------------- */

  function show(name) {
    state.screen = name;
    var map = { login: 'screen-login', modes: 'screen-modes', lobby: 'screen-lobby', room: 'screen-room', admin: 'screen-admin' };
    Object.keys(map).forEach(function (k) {
      var node = $(map[k]);
      if (node) node.classList.toggle('hidden', k !== name);
    });
    $('btn-logout').classList.toggle('hidden', name === 'login');
    $('user-chip').classList.toggle('hidden', name === 'login');
    if ($('btn-admin')) $('btn-admin').classList.toggle('hidden', !state.admin || name === 'login');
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

  function signedIn(token, user, admin) {
    state.token = token;
    state.user = user;
    state.admin = !!admin;
    if ($('user-badge')) $('user-badge').classList.toggle('hidden', !state.admin);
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

  function passOk(p) {
    if (!p || p.length < 6 || p.length > 200) return false;
    var hasL = false, hasN = false;
    try { hasL = /\p{L}/u.test(p); hasN = /\p{N}/u.test(p); }
    catch (e) { hasL = /[A-Za-z\u0600-\u06FF]/.test(p); hasN = /[0-9\u0660-\u0669]/.test(p); }
    return hasL && hasN;
  }

  function doLogin() {
    var user = $('login-user').value.trim();
    var pass = $('login-pass').value;
    if (user.length < 3) { setAuthMsg(t('errBadName')); return; }
    if (pass.length < 6) { setAuthMsg(t('errShortPass')); return; }
    setAuthMsg('');
    api('/login', { username: user, password: pass }).then(function (r) {
      if (r.ok) signedIn(r.token, r.username, r.admin);
      else setAuthMsg(errText(r.error));
    });
  }

  function doSignup() {
    var user = $('login-user').value.trim();
    var pass = $('login-pass').value;
    if (user.length < 3) { setAuthMsg(t('errBadName')); return; }
    if (!passOk(pass)) { setAuthMsg(t('errShortPass')); return; }
    setAuthMsg('');
    api('/signup', { username: user, password: pass }).then(function (r) {
      if (r.ok) signedIn(r.token, r.username, r.admin);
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
      if (r && r.ok) signedIn(token, r.username, r.admin);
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
        var quiet = state.quietClose;
        state.quietClose = false;
        state.wsKind = '';
        state.room = null; state.game = null; state.chat = [];
        closeSheet();
        if (!quiet) toast(t('errConn'), true);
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
    if (Rec.isActive()) Rec.stop(false);
    stopVoices();
    stopTyping();
    closeActPop();
    state.unread = 0; state.chatAct = ''; state.replyTo = null; state.typing = [];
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
        state.typing = msg.typing || [];
        handleSounds(state.game);
        renderRoom();
        sendAck();
        return;
      case 'typing':
        state.typing = msg.names || [];
        renderTyping();
        return;
      case 'voiceData':
        loadVoiceData(msg.id, msg.mime, msg.dur, msg.data);
        return;
      case 'voiceFail':
        var vf = voiceEntry(msg.id);
        vf.loading = false;
        vf.missing = true;
        paintVoice(msg.id);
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
    if (msg.code === 'room-closed') {
      state.quietClose = true;
      toast(t('closedOk'));
      return;
    }
    if (msg.code === 'kicked') {
      toast(t('errKicked'), true);
      state.room = null; state.game = null; state.chat = []; state.sheetKey = '';
      stopVoices();
      connectLobby();
      show('lobby');
      return;
    }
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
      if (p.isAdmin) nameRow.appendChild(el('span', 'abadge', t('adminBadge')));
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

  /* ---------------- voice messages ---------------- */

  var VOICE_MAX_MS = 30000;        /* hard cap on a clip */
  var VOICE_MAX_BYTES = 96000;     /* raw audio, well under the socket + storage limits */

  var VOICE = {};                  /* clip id -> {dur, mime, audio, url, requested, loading, missing, pending, els} */

  function fmtDur(sec) {
    var s = Math.max(0, Math.round(Number(sec) || 0));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return n(m) + ':' + n(r < 10 ? '0' + r : r);
  }

  function voiceEntry(id) {
    if (!VOICE[id]) VOICE[id] = { id: id, dur: 0, mime: '', audio: null, url: '', requested: false, loading: false, missing: false, pending: false, els: null };
    return VOICE[id];
  }

  function b64ToBlob(b64, mime) {
    var bin = atob(b64);
    var len = bin.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime || 'audio/webm' });
  }

  function paintVoice(id) {
    var v = VOICE[id];
    if (!v || !v.els) return;
    var playing = !!(v.audio && !v.audio.paused && !v.audio.ended);
    v.els.play.innerHTML = v.loading ? ICON_SPIN : (playing ? ICON_PAUSE : ICON_PLAY);
    v.els.play.classList.toggle('loading', !!v.loading);
    v.els.play.classList.toggle('playing', playing);
    var pct = 0;
    if (v.audio && v.dur) pct = Math.min(100, Math.max(0, (v.audio.currentTime / v.dur) * 100));
    if (v.els.fill) {
      var rtl = document.documentElement.getAttribute('dir') === 'rtl';
      v.els.fill.style.clipPath = rtl
        ? 'inset(0 0 0 ' + (100 - pct).toFixed(1) + '%)'
        : 'inset(0 ' + (100 - pct).toFixed(1) + '% 0 0)';
    }
    v.els.dur.textContent = fmtDur(v.dur);
    v.els.node.classList.toggle('missing', !!v.missing);
  }

  function ensureVoice(id) {
    var v = voiceEntry(id);
    if (v.audio || v.requested || v.missing) return;
    v.requested = true;
    v.loading = true;
    paintVoice(id);
    if (!send({ t: 'voiceGet', id: id })) { v.requested = false; v.loading = false; paintVoice(id); }
  }

  function loadVoiceData(id, mime, dur, b64) {
    var v = voiceEntry(id);
    v.loading = false;
    if (dur) v.dur = Number(dur) || v.dur;
    try {
      var url = URL.createObjectURL(b64ToBlob(b64, mime));
      var a = new Audio();
      a.preload = 'auto';
      a.src = url;
      v.url = url;
      v.audio = a;
      a.addEventListener('timeupdate', function () { paintVoice(id); });
      a.addEventListener('ended', function () { paintVoice(id); });
      a.addEventListener('pause', function () { paintVoice(id); });
      a.addEventListener('play', function () { paintVoice(id); });
      if (v.pending) { v.pending = false; toggleVoice(id); }
    } catch (e) {
      v.missing = true;
    }
    paintVoice(id);
  }

  function toggleVoice(id) {
    var v = voiceEntry(id);
    if (v.missing) { toast(t('voiceUnavailable'), true); return; }
    if (!v.audio) { v.pending = true; ensureVoice(id); return; }
    if (!v.audio.paused) { try { v.audio.pause(); } catch (e) {} }
    else {
      Object.keys(VOICE).forEach(function (k) {
        if (k !== id && VOICE[k].audio && !VOICE[k].audio.paused) { try { VOICE[k].audio.pause(); } catch (e) {} }
      });
      try {
        var p = v.audio.play();
        if (p && p.catch) p.catch(function () {});
      } catch (e) {}
    }
    paintVoice(id);
  }

  function stopVoices() {
    Object.keys(VOICE).forEach(function (k) {
      if (VOICE[k].audio) { try { VOICE[k].audio.pause(); } catch (e) {} }
    });
  }

  /* recorder: MediaRecorder -> base64 -> room socket */
  var Rec = (function () {
    var media = null, mr = null, chunks = [], t0 = 0, timer = 0, want = false, active = false;

    function supported() {
      return !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    }

    function pickMime() {
      var list = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4'];
      for (var i = 0; i < list.length; i++) {
        try { if (window.MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) {}
      }
      return '';
    }

    function elapsed() { return active ? Math.min(VOICE_MAX_MS, Date.now() - t0) : 0; }

    function releaseMic() {
      if (media) {
        media.getTracks().forEach(function (tr) { try { tr.stop(); } catch (e) {} });
      }
      media = null;
    }

    function paintClock() {
      var chip = $('rec-time');
      if (chip) chip.textContent = fmtDur(elapsed() / 1000);
    }

    function showBar(on) {
      var row = $('chat-input'), bar = $('rec-bar');
      if (row) row.classList.toggle('recording', !!on);
      if (bar) bar.classList.toggle('hidden', !on);
      paintClock();
      paintMic();
    }

    function onStopped() {
      var sendIt = want;
      var type = (mr && mr.mimeType) || 'audio/webm';
      var blob = new Blob(chunks, { type: type });
      var dur = Math.round(elapsed() / 100) / 10;
      mr = null;
      chunks = [];
      active = false;
      releaseMic();
      showBar(false);
      if (!sendIt) return;
      if (dur < 0.5) { toast(t('micShort'), true); return; }
      if (!blob.size) { toast(t('micFail'), true); return; }
      if (blob.size > VOICE_MAX_BYTES) { toast(t('voiceTooBig'), true); return; }
      var fr = new FileReader();
      fr.onload = function () {
        var s = String(fr.result || '');
        var i = s.indexOf(',');
        var b64 = i >= 0 ? s.slice(i + 1) : '';
        if (!b64) { toast(t('micFail'), true); return; }
        if (b64.length > 160000) { toast(t('voiceTooBig'), true); return; }
        if (!send({ t: 'chatVoice', mime: type, dur: dur, data: b64 })) toast(t('errConn'), true);
      };
      fr.onerror = function () { toast(t('micFail'), true); };
      fr.readAsDataURL(blob);
    }

    function stop(sendIt) {
      if (!mr) return;
      want = !!sendIt;
      clearInterval(timer);
      timer = 0;
      try {
        if (mr.state !== 'inactive') mr.stop(); else onStopped();
      } catch (e) { onStopped(); }
    }

    function start() {
      if (active) return;
      if (!supported()) { toast(t('micFail'), true); return; }
      navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      }).then(function (stream) {
        media = stream;
        var mime = pickMime();
        try {
          mr = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 16000 }) : new MediaRecorder(stream);
        } catch (e) {
          try { mr = new MediaRecorder(stream); } catch (e2) { mr = null; }
        }
        if (!mr) { releaseMic(); toast(t('micFail'), true); return; }
        chunks = [];
        mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
        mr.onstop = onStopped;
        try { mr.start(250); } catch (e) {
          try { mr.start(); } catch (e2) { releaseMic(); mr = null; toast(t('micFail'), true); return; }
        }
        active = true;
        t0 = Date.now();
        want = true;
        showBar(true);
        timer = setInterval(function () {
          paintClock();
          if (elapsed() >= VOICE_MAX_MS) stop(true);
        }, 200);
      }, function (err) {
        var name = (err && err.name) || '';
        if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') toast(t('micDenied'), true);
        else if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') toast(t('micNoDevice'), true);
        else toast(t('micFail'), true);
      });
    }

    return { start: start, stop: stop, supported: supported, isActive: function () { return active; } };
  })();

  function paintMic() {
    var b = $('btn-mic');
    if (!b) return;
    if (!Rec.supported()) { b.classList.add('hidden'); return; }
    b.classList.remove('hidden');
    var on = Rec.isActive();
    b.innerHTML = on ? ICON_STOP : ICON_MIC;
    var label = on ? t('micStop') : t('micStart');
    b.title = label;
    b.setAttribute('aria-label', label);
    b.classList.toggle('rec', on);
  }

  /* ---------------- admin ---------------- */

  function isAdminName(name) {
    var ps = (state.room && state.room.players) || [];
    for (var i = 0; i < ps.length; i++) if (ps[i].name === name) return !!ps[i].isAdmin;
    return false;
  }

  function whoNode(m) {
    var who = el('span', 'who');
    who.appendChild(document.createTextNode(m.name === state.user ? t('you') : m.name));
    if (isAdminName(m.name)) who.appendChild(el('span', 'abadge', t('adminBadge')));
    return who;
  }

  function fmtWhen(ts) {
    if (!ts) return t('never');
    var d = new Date(ts);
    var p2 = function (x) { return (x < 10 ? '0' : '') + x; };
    return n(d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()));
  }

  function openAdmin() {
    if (!state.admin) { toast(t('adminOnly'), true); return; }
    if (state.screen !== 'admin') state.adminFrom = state.screen;
    show('admin');
    loadAdmin();
  }

  function loadAdmin() {
    var q = '?token=' + encodeURIComponent(state.token);
    api('/admin/rooms' + q).then(function (r) {
      if (!r || r.ok === false) { toast(errText(r && r.error), true); renderAdminRooms([]); return; }
      renderAdminRooms(r.rooms || []);
    });
    api('/admin/users' + q).then(function (r) {
      renderAdminUsers(r && r.users ? r.users : []);
    });
  }

  function renderAdminRooms(rooms) {
    var box = $('admin-rooms');
    if (!box) return;
    clear(box);
    if (!rooms.length) { box.appendChild(el('div', 'admin-empty', t('noRoomsAdmin'))); return; }
    rooms.sort(function (a, b) { return (b.count || 0) - (a.count || 0); });
    rooms.forEach(function (r) {
      var card = el('div', 'acard');
      var head = el('div', 'acard-head');
      head.appendChild(el('span', 'acode', r.code || '—'));
      head.appendChild(el('span', 'amode', E.modeName(r.mode, state.lang) + ' · ' + n(r.count || 0) + '/' + n(r.capacity || 0)));
      head.appendChild(el('span', 'aphase', r.phase === 'playing' ? t('phasePlaying') : t('phaseLobby')));
      head.appendChild(el('span', 'aphase', r.isPrivate ? t('privateTag') : t('publicTag')));
      var closeBtn = el('button', 'btn danger tiny', t('closeRoom'));
      closeBtn.type = 'button';
      closeBtn.addEventListener('click', function () { adminClose(r.code); });
      head.appendChild(closeBtn);
      card.appendChild(head);
      card.appendChild(el('div', 'ahost', t('host') + ': ' + (r.host || '—')));
      var names = r.names || [];
      if (names.length) {
        var pl = el('div', 'aplayers');
        names.forEach(function (nm) {
          var chip = el('span', 'apl');
          chip.appendChild(document.createTextNode(nm));
          var x = el('button', 'kickx', '×');
          x.type = 'button';
          x.title = t('kick');
          x.addEventListener('click', function () { adminKick(r.code, nm); });
          chip.appendChild(x);
          pl.appendChild(chip);
        });
        card.appendChild(pl);
      }
      box.appendChild(card);
    });
  }

  function renderAdminUsers(users) {
    var box = $('admin-users');
    if (!box) return;
    clear(box);
    if (!users.length) { box.appendChild(el('div', 'admin-empty', t('noUsers'))); return; }
    users.forEach(function (u) {
      var row = el('div', 'urow');
      row.appendChild(el('span', 'uname', u.username));
      if (u.isAdmin) row.appendChild(el('span', 'abadge', t('adminBadge')));
      row.appendChild(el('span', 'umeta', t('registered') + ': ' + fmtWhen(u.createdAt)));
      row.appendChild(el('span', 'umeta', t('lastSeen') + ': ' + fmtWhen(u.lastSeenAt)));
      box.appendChild(row);
    });
  }

  function adminClose(code) {
    api('/admin/close?token=' + encodeURIComponent(state.token), { code: code }).then(function (r) {
      if (r && r.ok) { toast(t('closedOk')); loadAdmin(); } else toast(errText(r && r.error), true);
    });
  }

  function adminKick(code, name) {
    api('/admin/kick?token=' + encodeURIComponent(state.token), { code: code, name: name }).then(function (r) {
      if (r && r.ok) { toast(t('kickedOk')); loadAdmin(); } else toast(errText(r && r.error), true);
    });
  }

  /* ---------------- live chat ---------------- */

  var REACTIONS = ['👍', '❤️', '😂', '😮', '😢'];

  function two(x) { return (x < 10 ? '0' : '') + x; }
  function dayKey(ts) { var d = new Date(ts); return d.getFullYear() + '/' + d.getMonth() + '/' + d.getDate(); }
  function fmtClock(ts) { var d = new Date(ts); return n(two(d.getHours()) + ':' + two(d.getMinutes())); }
  function dayLabel(ts) {
    var d = new Date(ts);
    var k = dayKey(ts);
    if (k === dayKey(Date.now())) return t('today');
    if (k === dayKey(Date.now() - 86400000)) return t('yesterday');
    return n(d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate());
  }

  function sysText(m) {
    var self = m.who === state.user;
    if (m.sys === 'join') return self ? t('sysJoinYou') : (m.who || '') + ' ' + t('sysJoin');
    if (m.sys === 'leave') return self ? t('sysLeaveYou') : (m.who || '') + ' ' + t('sysLeave');
    if (m.sys === 'kick') return self ? t('sysKickYou') : (m.who || '') + ' ' + t('sysKick');
    return m.who || '';
  }

  function ticks(m) {
    var s = el('span', 'ticks' + (m.read ? ' read' : ''));
    s.innerHTML = (m.delivered || m.read) ? ICON_TICK2 : ICON_TICK1;
    s.title = m.read ? t('stRead') : (m.delivered ? t('stDelivered') : t('stSent'));
    return s;
  }

  function reactionsRow(m) {
    if (!m.reactions) return null;
    var keys = Object.keys(m.reactions).filter(function (k) { return m.reactions[k] && m.reactions[k].length; });
    if (!keys.length) return null;
    var row = el('div', 'reacts');
    keys.forEach(function (k) {
      var mine = m.reactions[k].indexOf(state.user) >= 0;
      var chip = el('button', 'react' + (mine ? ' mine' : ''), k + ' ' + n(m.reactions[k].length));
      chip.type = 'button';
      chip.title = m.reactions[k].join(', ');
      chip.addEventListener('click', function () { send({ t: 'chatReact', id: m.id, emoji: k }); });
      row.appendChild(chip);
    });
    return row;
  }

  function startReply(m) {
    state.replyTo = { id: m.id, name: m.name, text: m.text || (m.voice ? '🎤' : '') };
    renderReplyBar();
    var inp = $('chat-text');
    if (inp) inp.focus();
  }

  function renderReplyBar() {
    var bar = $('reply-bar');
    if (!bar) return;
    clear(bar);
    if (!state.replyTo) { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    var nm = el('span', 'rb-name', state.replyTo.name === state.user ? t('you') : state.replyTo.name);
    var tx = el('span', 'rb-text', state.replyTo.text);
    var x = el('button', 'rb-x', '✕');
    x.type = 'button';
    x.title = t('cancelReply');
    x.addEventListener('click', function () { state.replyTo = null; renderReplyBar(); });
    bar.appendChild(nm);
    bar.appendChild(tx);
    bar.appendChild(x);
  }

  function scrollToMsg(id) {
    var list = $('chat-list');
    if (!list) return;
    var node = list.querySelector('[data-mid="' + id + '"]');
    if (!node) return;
    node.scrollIntoView({ block: 'center' });
    node.classList.add('flash');
    setTimeout(function () { node.classList.remove('flash'); }, 900);
  }

  function updateJump(count) {
    var b = $('chat-jump');
    if (!b) return;
    if (!count) { b.classList.add('hidden'); return; }
    b.classList.remove('hidden');
    b.textContent = '↓ ' + n(count) + ' ' + t('newMsgs');
  }

  function renderPresence() {
    var box = $('chat-presence');
    if (!box) return;
    clear(box);
    var ps = (state.room && state.room.players) || [];
    var on = ps.filter(function (p) { return p.connected; }).length;
    box.appendChild(el('i', 'cdot'));
    box.appendChild(document.createTextNode(n(on) + ' ' + t('online')));
  }

  function renderTyping() {
    var box = $('chat-typing');
    if (!box) return;
    var names = (state.typing || []).filter(function (nm) { return nm !== state.user; });
    if (!names.length) { box.textContent = ''; return; }
    var label = names.join('، ');
    box.textContent = label + ' ' + (names.length > 1 ? t('typingMany') : t('typingOne'));
  }

  /* ---- floating message menu: one node, fixed position, never in the list ---- */
  var actPop = null;

  function actBtnState() {
    var btns = document.querySelectorAll('#chat-list .act-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('on', btns[i].getAttribute('data-mid') === state.chatAct);
    }
  }

  function closeActPop() {
    if (actPop && actPop.parentNode) actPop.parentNode.removeChild(actPop);
    actPop = null;
    document.removeEventListener('pointerdown', onActDocDown, true);
    document.removeEventListener('keydown', onActKey, true);
    window.removeEventListener('resize', closeActPop, true);
    var list = $('chat-list');
    if (list) list.removeEventListener('scroll', closeActPop, true);
    if (state.chatAct) { state.chatAct = ''; actBtnState(); }
  }

  function onActDocDown(e) {
    if (!actPop) return;
    if (actPop.contains(e.target)) return;
    if (e.target && e.target.closest && e.target.closest('.act-btn')) return;
    closeActPop();
  }

  function onActKey(e) {
    if (e.key === 'Escape' || e.key === 'Esc') closeActPop();
  }

  function placeActPop(pop, anchor) {
    var r = anchor.getBoundingClientRect();
    var pr = pop.getBoundingClientRect();
    var panel = document.querySelector('.chat-panel');
    var box = panel ? panel.getBoundingClientRect()
      : { left: 8, top: 8, right: window.innerWidth - 8, bottom: window.innerHeight - 8 };
    var pad = 8;
    var left = r.right - pr.width;
    if (left < box.left + pad) left = box.left + pad;
    if (left + pr.width > box.right - pad) left = box.right - pad - pr.width;
    var top = r.bottom + 6;
    if (top + pr.height > box.bottom - pad) top = r.top - 6 - pr.height;
    if (top < box.top + pad) top = box.top + pad;
    if (top + pr.height > window.innerHeight - pad) top = Math.max(pad, window.innerHeight - pad - pr.height);
    if (left + pr.width > window.innerWidth - pad) left = Math.max(pad, window.innerWidth - pad - pr.width);
    if (left < pad) left = pad;
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  function reanchorActPop() {
    if (!actPop) return;
    var btn = document.querySelector('#chat-list .act-btn[data-mid="' + state.chatAct + '"]');
    if (!btn) { closeActPop(); return; }
    placeActPop(actPop, btn);
  }

  function openActPop(m, anchor) {
    var wasOpen = !!actPop && state.chatAct === m.id;
    closeActPop();
    if (wasOpen) return;
    state.chatAct = m.id;
    actBtnState();
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    var pop = el('div', 'act-pop');
    pop.setAttribute('role', 'menu');
    pop.style.cssText = 'position:fixed;z-index:90;width:186px;padding:7px;border-radius:12px;left:0;top:0;' +
      'background:' + (dark ? '#12291e' : '#ffffff') + ';' +
      'border:1px solid ' + (dark ? 'rgba(255,255,255,.18)' : 'rgba(20,50,35,.16)') + ';' +
      'box-shadow:0 16px 36px rgba(0,0,0,' + (dark ? '.55' : '.18') + ');' +
      'color:' + (dark ? '#eaf1ec' : '#16241c') + ';';
    var emo = el('div', 'act-emo');
    emo.style.cssText = 'display:flex;justify-content:space-between;gap:2px;margin-bottom:5px;';
    REACTIONS.forEach(function (k) {
      var b = el('button', 'act-emo-b', k);
      b.type = 'button';
      b.style.cssText = 'border:0;background:transparent;font-size:17px;line-height:1;padding:3px 2px;border-radius:8px;cursor:pointer;color:inherit;';
      b.addEventListener('click', function () {
        closeActPop();
        send({ t: 'chatReact', id: m.id, emoji: k });
      });
      emo.appendChild(b);
    });
    pop.appendChild(emo);
    var rows = el('div', 'act-rows');
    rows.style.cssText = 'display:flex;flex-direction:column;';
    function row(label, danger, fn) {
      var b = el('button', 'act-row' + (danger ? ' danger' : ''), label);
      b.type = 'button';
      b.style.cssText = 'display:block;width:100%;text-align:start;font:inherit;font-size:13px;padding:7px 9px;border:0;border-radius:8px;background:transparent;cursor:pointer;color:' +
        (danger ? (dark ? '#ff9d9d' : '#b03030') : 'inherit') + ';';
      b.addEventListener('click', function () { closeActPop(); fn(); });
      rows.appendChild(b);
    }
    row(t('reply'), false, function () { startReply(m); });
    if (!m.deleted && (m.name === state.user || state.admin)) {
      row(t('delete'), true, function () { send({ t: 'chatDelete', id: m.id }); });
    }
    pop.appendChild(rows);
    document.body.appendChild(pop);
    actPop = pop;
    placeActPop(pop, anchor);
    setTimeout(function () {
      document.addEventListener('pointerdown', onActDocDown, true);
      document.addEventListener('keydown', onActKey, true);
      window.addEventListener('resize', closeActPop, true);
      var list = $('chat-list');
      if (list) list.addEventListener('scroll', closeActPop, true);
    }, 0);
  }

  function actionBar(m) {
    var wrap = el('div', 'msg-act');
    var btn = el('button', 'act-btn' + (state.chatAct === m.id ? ' on' : ''), '⋯');
    btn.type = 'button';
    btn.title = t('react');
    btn.setAttribute('data-mid', m.id);
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      openActPop(m, btn);
    });
    wrap.appendChild(btn);
    return wrap;
  }

  function voiceRow(m) {
    var v = voiceEntry(m.voice.id);
    if (m.voice.dur) v.dur = Number(m.voice.dur) || v.dur;
    if (m.voice.mime && !v.mime) v.mime = m.voice.mime;
    var row = el('div', 'voice-row');
    var play = el('button', 'vplay');
    play.type = 'button';
    play.title = t('voiceMsg');
    play.setAttribute('aria-label', t('voiceMsg'));
    play.addEventListener('click', function () { toggleVoice(m.voice.id); });
    var wave = el('div', 'vwave');
    var seed = 7;
    for (var i = 0; i < m.voice.id.length; i++) seed = (seed * 31 + m.voice.id.charCodeAt(i)) % 9973;
    var base = el('div', 'vbars');
    var on = el('div', 'vbars on');
    for (var j = 0; j < 18; j++) {
      seed = (seed * 61 + 17) % 9973;
      var h = 24 + (seed % 70);
      var b1 = el('i'); b1.style.height = h + '%';
      var b2 = el('i'); b2.style.height = h + '%';
      base.appendChild(b1); on.appendChild(b2);
    }
    wave.appendChild(base);
    wave.appendChild(on);
    wave.addEventListener('click', function () { toggleVoice(m.voice.id); });
    var dur = el('span', 'vdur', '');
    row.appendChild(play);
    row.appendChild(wave);
    row.appendChild(dur);
    v.els = { node: row, play: play, fill: on, dur: dur };
    ensureVoice(m.voice.id);
    paintVoice(m.voice.id);
    return row;
  }

  function msgNode(m, grouped) {
    var mine = m.name === state.user;
    var row = el('div', 'msg-row' + (mine ? ' mine' : '') + (grouped ? ' grouped' : ''));
    row.setAttribute('data-mid', m.id);
    var av = el('div', 'mav' + (grouped ? ' ghost' : ''), (m.name || '?').slice(0, 1).toUpperCase());
    row.appendChild(av);
    var body = el('div', 'mbody' + (m.voice && !m.deleted ? ' vb' : ''));
    if (!grouped) {
      var head = el('div', 'mhead');
      head.appendChild(el('span', 'mname', mine ? t('you') : m.name));
      if (isAdminName(m.name)) head.appendChild(el('span', 'abadge', t('adminBadge')));
      body.appendChild(head);
    }
    var bubble = el('div', 'bubble' + (m.deleted ? ' gone' : '') + (m.voice ? ' voice' : ''));
    if (m.replyTo) {
      var q = el('div', 'quote');
      q.appendChild(el('span', 'qname', m.replyTo.name === state.user ? t('you') : m.replyTo.name));
      q.appendChild(el('span', 'qtext', m.replyTo.text));
      q.addEventListener('click', function () { scrollToMsg(m.replyTo.id); });
      bubble.appendChild(q);
    }
    if (m.deleted) bubble.appendChild(el('span', 'gone-txt', t('deletedMsg')));
    else if (m.voice) bubble.appendChild(voiceRow(m));
    else bubble.appendChild(document.createTextNode(m.text || ''));
    body.appendChild(bubble);
    var r = reactionsRow(m);
    if (r) body.appendChild(r);
    var foot = el('div', 'mfoot');
    foot.appendChild(el('span', 'mclock', fmtClock(m.ts)));
    if (mine) foot.appendChild(ticks(m));
    body.appendChild(foot);
    row.appendChild(body);
    row.appendChild(actionBar(m));
    return row;
  }

  function renderChat() {
    var list = $('chat-list');
    if (!list) return;
    renderPresence();
    renderTyping();
    var msgs = state.chat || [];
    var atBottom = true;
    if (list.scrollHeight > list.clientHeight + 4) {
      atBottom = (list.scrollHeight - list.scrollTop - list.clientHeight) < 56;
    }
    var prevTop = list.scrollTop;
    var prevCount = state.chatCount || 0;
    if (msgs.length > prevCount && !atBottom) {
      var added = msgs.slice(prevCount);
      var nNew = added.filter(function (m) { return !m.sys && m.name !== state.user; }).length;
      if (nNew) state.unread = (state.unread || 0) + nNew;
    }
    clear(list);
    if (!msgs.length) {
      list.appendChild(el('div', 'chat-empty', t('chatEmpty')));
      state.chatCount = 0;
      updateJump(0);
      return;
    }
    var lastDay = '', lastName = '', lastTs = 0;
    msgs.forEach(function (m) {
      if (m.sys) {
        var line = el('div', 'sys-line');
        line.appendChild(el('span', 'sys-txt', sysText(m)));
        line.appendChild(el('span', 'sys-time', fmtClock(m.ts)));
        list.appendChild(line);
        lastName = '';
        return;
      }
      var dk = dayKey(m.ts);
      if (dk !== lastDay) {
        var sep = el('div', 'day-sep');
        sep.appendChild(el('span', null, dayLabel(m.ts)));
        list.appendChild(sep);
        lastDay = dk;
        lastName = '';
      }
      var grouped = m.name === lastName && (m.ts - lastTs) < 180000;
      list.appendChild(msgNode(m, grouped));
      lastName = m.name;
      lastTs = m.ts;
    });
    if (atBottom || !prevCount) {
      list.scrollTop = list.scrollHeight;
      state.unread = 0;
      markSeen();
    } else {
      list.scrollTop = prevTop;
    }
    state.chatCount = msgs.length;
    updateJump(state.unread || 0);
      reanchorActPop();
  }

  var ackTimer = 0, seenTimer = 0;
  function sendAck() {
    if (!state.chat.length || ackTimer) return;
    ackTimer = setTimeout(function () {
      ackTimer = 0;
      var last = state.chat[state.chat.length - 1];
      if (last && last.seq) send({ t: 'chatAck', seq: last.seq });
    }, 350);
  }
  function markSeen() {
    if (seenTimer || !state.chat.length) return;
    if (document.visibilityState !== 'visible') return;
    seenTimer = setTimeout(function () {
      seenTimer = 0;
      var last = state.chat[state.chat.length - 1];
      if (last && last.seq) send({ t: 'chatSeen', seq: last.seq });
    }, 600);
  }

  var typingOn = false, typingTimer = 0, typingSent = 0;
  function noteTyping() {
    var now = Date.now();
    if (!typingOn || now - typingSent > 1500) {
      typingOn = true;
      typingSent = now;
      send({ t: 'typing', on: true });
    }
    clearTimeout(typingTimer);
    typingTimer = setTimeout(stopTyping, 2200);
  }
  function stopTyping() {
    clearTimeout(typingTimer);
    typingTimer = 0;
    if (!typingOn) return;
    typingOn = false;
    send({ t: 'typing', on: false });
  }

  function sendChat() {
    var input = $('chat-text');
    var text = input.value.trim();
    if (!text) return;
    var payload = { t: 'chat', text: text };
    if (state.replyTo) payload.replyTo = state.replyTo.id;
    if (!send(payload)) { toast(t('errConn'), true); return; }
    input.value = '';
    state.replyTo = null;
    renderReplyBar();
    stopTyping();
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
    if (Rec.isActive()) Rec.stop(false);
    stopVoices();
    stopTyping();
    state.unread = 0; state.chatAct = ''; state.replyTo = null; state.typing = [];
    renderReplyBar();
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
    if ($('btn-mic')) $('btn-mic').addEventListener('click', function () {
      if (Rec.isActive()) Rec.stop(true); else Rec.start();
    });
    if ($('rec-send')) $('rec-send').addEventListener('click', function () { Rec.stop(true); });
    if ($('rec-cancel')) $('rec-cancel').addEventListener('click', function () { Rec.stop(false); });
    if ($('chat-text')) $('chat-text').addEventListener('input', noteTyping);
    if ($('chat-jump')) $('chat-jump').addEventListener('click', function () {
      var list = $('chat-list');
      if (list) list.scrollTop = list.scrollHeight;
      state.unread = 0;
      updateJump(0);
      markSeen();
    });
    var chatList = $('chat-list');
    if (chatList) {
      chatList.addEventListener('scroll', function () {
        var near = (chatList.scrollHeight - chatList.scrollTop - chatList.clientHeight) < 56;
        if (near) {
          if (state.unread) { state.unread = 0; updateJump(0); }
          markSeen();
        }
      });
    }
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') markSeen();
    });
    if ($('btn-admin')) $('btn-admin').addEventListener('click', openAdmin);
    if ($('btn-admin-refresh')) $('btn-admin-refresh').addEventListener('click', loadAdmin);
    if ($('btn-admin-back')) $('btn-admin-back').addEventListener('click', function () {
      show(state.room ? 'room' : 'modes');
    });
    $('overlay').addEventListener('click', function (e) {
      if (e.target === $('overlay') && state.game && state.game.phase === 'playing') closeSheet();
    });
    window.addEventListener('beforeunload', function () {
      if (Rec.isActive()) Rec.stop(false);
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
    paintMic();
    wire();
    renderModes();
    applyLang();
    show('login');
    restoreSession();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
