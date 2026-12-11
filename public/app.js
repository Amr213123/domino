/* ============================================================
   Domino online — client
   auth (localStorage session) · i18n (ar/en) · theme · lobby · room · chat
   ============================================================ */
(function () {
  'use strict';

  var E = window.DominoEngine;
  var TW = window.TawlaEngine || { MODES: {}, modeName: function (i) { return i; }, modeDesc: function () { return ''; } };
  var SK = window.SkruEngine || { MODES: {}, modeName: function (i) { return i; }, modeDesc: function () { return ''; } };
  var KON = window.KonkanEngine || { MODES: {}, modeName: function (i) { return i; }, modeDesc: function () { return ''; } };

  /* one mode table for the four games: the id alone says who owns it */
  function MODE(id) { return E.MODES[id] || TW.MODES[id] || SK.MODES[id] || KON.MODES[id] || null; }
  function modeNameOf(id, lang) {
    if (E.MODES[id]) return E.modeName(id, lang);
    if (TW.MODES[id]) return TW.modeName(id, lang);
    if (SK.MODES[id]) return SK.modeName(id, lang);
    if (KON.MODES[id]) return KON.modeName(id, lang);
    return id;
  }
  function modeDescOf(id, lang) {
    if (E.MODES[id]) return E.modeDesc(id, lang);
    if (TW.MODES[id]) return TW.modeDesc(id, lang);
    if (SK.MODES[id]) return SK.modeDesc(id, lang);
    if (KON.MODES[id]) return KON.modeDesc(id, lang);
    return '';
  }
  var $ = function (id) { return document.getElementById(id); };

  /* ---------------- i18n ---------------- */

  var T = {
    appName:      ['دومينو وطاولة', 'Domino & Tawla'],
    logout:       ['خروج', 'Log out'],
    login:        ['دخول', 'Log in'],
    signup:       ['حساب جديد', 'Sign up'],
    authTitle:    ['أهلا بيك في الدومينو', 'Welcome to Domino'],
    authSub:      ['دومينو وطاولة ٣١ وسكرو وكونكان — العب حالا مع صحابك أو ضد البوت', 'Domino, backgammon, skru and konkan - play now with friends or against the bot'],
    username:     ['اسم المستخدم', 'Username'],
    usernamePh:   ['مثال: ahmed_99', 'e.g. ahmed_99'],
    password:     ['كلمة السر (حروف وأرقام)', 'Password (letters and numbers)'],
    passwordPh:   ['٦ حروف وأرقام على الأقل', 'At least 6 letters and numbers'],
    chooseMode:   ['اختار طريقة اللعب', 'Choose a game mode'],
    chooseModeSub:['العب دومينو أو طاولة ٣١ أو سكرو أونلاين مع صحابك أو ضد البوت', 'Play Domino, Tawla 31, or Skru online with friends or vs Bot'],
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
    seatEmpty:    ['مقعد فاضي', 'Empty seat'],
    seatBotHint:  ['دوس تحط بوت', 'Tap to add a bot'],
    seatWaitHint: ['مستنيين حد يدخل', 'Waiting for someone'],
    waitHostStart:['مستنيين صاحب الغرفة يبدأ', 'Waiting for the host to start'],
    roomReady:    ['الغرفة جاهزة', 'Room is ready'],
    waitShare:    ['ابعت الكود لصاحبك', 'Send the code to your friend'],
    yourTurn:     ['دورك، نزّل طوبة', 'Your turn, play a tile'],
    draw:         ['اسحب', 'Draw'],
    pass:         ['باص', 'Pass'],
    turnOf:       ['الدور على', 'Turn:'],
    noPlayable:   ['معندكش طوبة تنزل', 'You have no playable tile'],
    waitTurn:     ['استنى دورك', "It's not your turn yet"],
    tapOffline:   ['بحاول أرجع الاتصال… جرّب تاني بعد لحظة', 'Trying to reconnect... try again in a moment'],
    deadTile:     ['الورقة دي مش بتنفع دلوقتي', 'That tile does not fit right now'],
    vsPlayers:    ['ضد لاعبين', 'vs players'],
    errSlow:      ['استنى شوية وجرّب تاني', 'Too many tries - wait a moment'],
    adminPassTitle:['كلمة سر الإدارة الجديدة', 'New admin password'],
    adminPassSub: ['الكلمة اللي في الكود بتشتغل مرة واحدة بس. اختار واحدة جديدة، وهتتحفظ على السيرفر', 'The password in the code works once. Pick a new one and it lives on the server'],
    adminPassOk:  ['كلمة السر اتغيرت', 'Password changed'],
    save:         ['احفظ', 'Save'],
    block:        ['بلّك', 'Block'],
    report:       ['إبلاغ', 'Report'],
    reportSent:   ['وصلنا الإبلاغ، شكرا', 'Report sent, thanks'],
    privacy:      ['الخصوصية', 'Privacy'],
    privacyNote:  ['حسابك وإحصائياتك وماتشاتك محفوظة على السيرفر عشان ترجع تلعب من أي جهاز. مش بنبيعها ولا بنشاركها مع حد. تقدر تمسح الحساب في أي وقت.', 'Your account, stats and matches are stored on the server so you can play from any device. We do not sell or share them. You can delete the account at any time.'],
    deleteAcc:    ['امسح حسابي', 'Delete my account'],
    deleteSub:    ['الحساب والماتشات والأصحاب هيتشالوا خلاص. الخطوة دي مش بترجع.', 'The account, matches and friends go for good. This cannot be undone.'],
    deleteOk:     ['حسابك اتشال', 'Account deleted'],
    adminLogs:    ['آخر الأخطاء', 'Recent errors'],
    noLogs:       ['مفيش أخطاء مسجلة', 'No errors logged'],
    stuckTag:     ['واقفة', 'stuck'],
    forgot:       ['نسيت كلمة السر؟', 'Forgot your password?'],
    forgotTitle:  ['استرجاع كلمة السر', 'Reset your password'],
    recTitle:     ['استرجاع الحساب', 'Recover your account'],
    recSub:       ['اكتب اسم المستخدم وكود الاسترجاع، واختار كلمة سر جديدة', 'Type your username and recovery code, then pick a new password'],
    recUser:      ['اسم المستخدم', 'Username'],
    recCode:      ['كود الاسترجاع', 'Recovery code'],
    recPass:      ['كلمة السر الجديدة', 'New password'],
    recDo:        ['غيّر كلمة السر', 'Change the password'],
    recBad:       ['الاسم أو الكود مش مظبوط', 'That username or code is not right'],
    recDone:      ['كلمة السر اتغيرت. سجّل دخول بكلمة السر الجديدة', 'Password changed. Sign in with the new one'],
    codeTitle:    ['كود الاسترجاع بتاعك', 'Your recovery code'],
    codeOnce:     ['ده كودك الوحيد للرجوع لحسابك لو نسيت كلمة السر. احفظه في مكان آمن — مش هيتعرض تاني.', 'This is the only way back into your account if you forget the password. Keep it somewhere safe - it will not be shown again.'],
    codeNewOne:   ['الكود القديم بطّل يشتغل. ده كودك الجديد:', 'The old code no longer works. Here is your new one:'],
    codeSaved:    ['حفظت الكود', 'I saved it'],
    signOutAll:   ['خروج من كل الأجهزة', 'Sign out everywhere'],
    signOutAllOk: ['خرجت من كل الأجهزة التانية', 'Signed out on every other device'],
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
    presenceOn:   ['متصل', 'online'],
    presenceOff:  ['مش متصل', 'offline'],
    rounds:       ['جولات', 'rounds'],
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
    rules:        ['القوانين', 'Rules'],
    meSub:        ['حسابك على الجهاز ده', 'Your account on this device'],
    appearance:   ['الوضع', 'Appearance'],
    darkLbl:      ['غامق', 'Dark'],
    lightLbl:     ['فاتح', 'Light'],
    soundLbl:     ['الصوت', 'Sound'],
    langLbl:      ['اللغة', 'Language'],
    loadingRooms: ['بندور على غرف…', 'Looking for rooms…'],
    loading:      ['لحظة…', 'One moment…'],
    konkanRulesT: ['قوانين كونكان', 'Konkan rules'],
    waitHost:     ['مستنيين صاحب الغرفة', 'Waiting for the host'],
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
    sysAway:      ['ساب الماتش — الدور بيتلعب لوحده', 'left the match - turns play on their own'],
    sysRename:    ['دخل بحسابه', 'signed in'],
    tourTitle:    ['البطولة', 'Tournament'],
    tourSub:      ['كأس دومينو كل نص ساعة — ٨ مقاعد، خروج المغلوب', 'A domino cup every half hour - 8 seats, knockout'],
    tourEnter:    ['ادخل البطولة', 'Enter the cup'],
    tourIn:       ['انت مسجّل في البطولة', 'You are in the cup'],
    tourLeave:    ['انسحب', 'Withdraw'],
    tourStarts:   ['بيبدأ', 'Starts'],
    tourFull:     ['المقاعد كملت', 'The cup is full'],
    tourPrizes:   ['الجوايز', 'Prizes'],
    tourBracket:  ['الجدول', 'Bracket'],
    tourEmpty:    ['مفيش بطولة مفتوحة دلوقتي — اللي جاية قريب', 'No open cup right now'],
    tourChampion: ['الكأس عند', 'Cup holder'],
    tourSeats:    ['المقاعد', 'Seats'],
    tourOf:       ['من', 'of'],
    tourJoin:     ['ادخل الماتش', 'Enter your match'],
    tourRound:    ['دور', 'Round'],
    tourWonToast: ['كسبت', 'You won'],
    sysHost:      ['بقى صاحب الغرفة', 'is now the host'],
    kickTitle:    ['أشيل اللاعب؟', 'Remove the player?'],
    kickSub:      ['هيخرج من الغرفة، وتقدر تدخل مكانه', 'They leave the room and the seat frees up'],
    kickYes:      ['شيله', 'Remove'],
    kickAway:     ['غايب', 'away'],
    onlyLobby:    ['مش قبل ما الماتش يبدأ', 'Only before the match starts'],
    cupLbl:       ['الكؤوس', 'Cups'],
    sysLeave:     ['خرج من الغرفة', 'left the room'],
    sysKick:      ['اتطرد من الغرفة', 'was removed from the room'],
    sysJoinYou:   ['انت انضميت للغرفة', 'You joined the room'],
    sysLeaveYou:  ['انت خرجت من الغرفة', 'You left the room'],
    sysKickYou:   ['انت اتطردت من الغرفة', 'You were removed from the room'],
    online:       ['متصل', 'online'],
    typingOne:    ['بيكتب…', 'is typing…'],
    typingMany:   ['بيكتبوا…', 'are typing…'],
    chAll:        ['الكل', 'All'],
    chTeam:       ['الفريق', 'Team'],
    chTeamOff:    ['شات الفريق في وضع الفرق بس', 'Team chat only works in teams mode'],
    chatMin:      ['صغّر الشات', 'Collapse chat'],
    chatHide:     ['إخفاء الشات وقت اللعب', 'Hide chat while playing'],
    chatShow:     ['إظهار الشات', 'Show chat'],
    members:      ['الأعضاء', 'Members'],
    muteOn:       ['صامت', 'Muted'],
    muteOff:      ['شغّال', 'Sound on'],
    mutedFrom:    ['رسايل مخفية من', 'Hidden messages from'],
    showThem:     ['إظهار', 'Show'],
    sysTitle:     ['أحداث الغرفة', 'Room events'],
    quickTitle:   ['رسايل سريعة', 'Quick chat'],
    recHold:      ['سجّل… ارفع إيدك تبعتها', 'Recording… release to send'],
    recSwipe:     ['اسحب برة تلغي', 'Swipe away to cancel'],
    recCancelNow: ['سيب عشان تلغي', 'Release to cancel'],
    lastMsg:      ['آخر رسالة', 'Last message'],
    q_attack:     ['هجوم', 'Attack'],
    q_retreat:    ['انسحاب', 'Fall back'],
    q_group:      ['تجمّع عليّ', 'Group on me'],
    q_wait:       ['استنى', 'Wait'],
    q_nice:       ['أحسن لعب', 'Nice play'],
    q_safe:       ['غرفة الأمان', 'Safe zone'],
    q_bravo:      ['برافو', 'Bravo'],
    q_start:      ['يلا نبدأ', 'Let us start'],
    q_sorry:      ['معلش', 'Sorry'],
    q_thanks:     ['شكراً', 'Thanks'],
    voiceStart:   ['تشغيل الصوت', 'Turn voice on'],
    voiceOn:      ['الصوت شغال', 'Voice on'],
    voiceOff:     ['الصوت مقفول', 'Voice off'],
    voiceMuted:   ['المايك مقفول', 'Mic muted'],
    voicePttHint: ['اضغط واتكلم', 'Hold to talk'],
    voiceTalking: ['بتتكلم…', 'Talking…'],
    voiceOpen:    ['المايك مفتوح', 'Open mic'],
    modePtt:      ['بالضغط', 'Push to talk'],
    modeOpen:     ['مفتوح', 'Open mic'],
    voiceNoSupport: ['المتصفح ده مش بيدعم الصوت المباشر', 'This browser does not support live voice'],
    voiceDenied:  ['المتصفح رافض المايك — دوس على القفل جنب العنوان واسمح بالمايك', 'Microphone blocked - allow it from the site settings'],
    voiceRelay:   ['الشبكة مش سامحة بالاتصال المباشر، الصوت اتحول على السيرفر وشغال', 'Direct link blocked, voice switched to the server relay and is working'],
    voiceViaRelay: ['عن طريق السيرفر', 'via server'],
    voiceDirect:  ['اتصال مباشر', 'direct'],
    voiceDeniedHint: ['اضغط تشغيل الصوت تاني ووافق على المايك', 'Tap turn voice on again and allow the mic'],
    rejoinWait:   ['الاتصال اتقطع — بحاول أرجعك لنفس مكانك…', 'Connection lost - getting you back to your seat…'],
    rejoinOk:     ['رجعت لنفس مكانك وورقك زي ما هو', 'Back in your seat, hand intact'],
    rejoinFail:   ['مقدرتش أرجع الغرفة، ادخل بالكود تاني', 'Could not rejoin, enter the code again'],
    pointsTitle:  ['نقاطي', 'My points'],
    pointsWeek:   ['نقاط الأسبوع', 'points this week'],
    pointsRoom:   ['نقاط الغرفة', 'Room points'],
    pointsNone:   ['لسه مفيش نقاط الأسبوع ده — العب أول جولة', 'No points yet this week - play a round'],
    pointsNote:   ['نقاطك محفوظة على الجهاز ده، وترتيب الغرفة للجلسة الحالية بس', 'Points stay on this device; the room table is for this session'],
    shareTitle:   ['مشاركة الغرفة', 'Share the room'],
    shareWa:      ['ابعت على واتساب', 'Send on WhatsApp'],
    shareLink:    ['نسخ اللينك', 'Copy link'],
    shareCode:    ['نسخ الكود', 'Copy code'],
    shareInvite:  ['تعالى نلعب دومينو', 'Come play domino with me'],
    botLevelLbl:  ['مستوى البوت', 'Bot level'],
    botEasy:      ['سهل', 'Easy'],
    botNormal:    ['متوسط', 'Normal'],
    botHard:      ['صعب', 'Hard'],
    solo:         ['العب مع الكمبيوتر', 'Play against the computer'],
    soloBot:      ['العب مع بوت', 'Play vs bot'],
    copiedOk:     ['اتنسخ', 'Copied'],
    winToast:     ['كسبت الجولة!', 'You won the round!'],
    offline:      ['العب من غير نت', 'Play offline'],
    offlineOn:    ['وضع من غير نت — بتلعب مع الكمبيوتر', 'Offline mode - playing against the computer'],
    offlineNote:  ['من غير نت؟ العب مع الكمبيوتر على طول', 'No connection? Play against the computer'],
    offlineNow:   ['مفيش نت — تقدر تلعب مع الكمبيوتر', 'No connection - you can play against the computer'],
    needNet:      ['الحاجة دي محتاجة نت', 'That needs a connection'],
    offlineWhy:   ['مفيش نت، فالغرف محتاجة اتصال — فتحنالك لعب مع الكمبيوتر', 'No connection, so rooms need the network - opened a game against the computer instead'],
    offlineCta:   ['العب مع الكمبيوتر', 'Play against the computer'],
    offlinePrivateOff: ['الغرف الخاصة محتاجة نت', 'Private rooms need a connection'],
    solo2:        ['٢ لاعبين', '2 players'],
    solo3:        ['٣ لاعبين', '3 players'],
    solo4:        ['٤ لاعبين', '4 players'],
    rtcFail:      ['الصوت المباشر مش شغال مع', 'Live voice failed with'],
    rtcHint:      ['استخدم الرسايل الصوتية لحد ما نضيف سيرفر تحويل', 'Use voice notes until a relay server is added'],
    vol:          ['الصوت', 'Volume']
  };

  function t(k) {
    var row = T[k];
    if (!row) return k;
    return state.lang === 'en' ? row[1] : row[0];
  }

  /* the social layer's words, kept in one block so the Arabic on screen is
     exactly what the spec quotes */
  Object.assign(T, {
    profileTitle: ['بروفايلي', 'My profile'],
    profileSub:   ['حسابك وإحصائياتك', 'Your account and your numbers'],
    friendsTitle: ['أصحابي', 'Friends'],
    friendsSub:   ['ضيف أصحابك وادعوهم لغرفة', 'Add friends and pull them into a room'],
    boardTitle:   ['المتصدرين', 'Leaderboard'],
    boardSub:     ['أكتر اللاعبين كسبوا ماتشات', 'Most matches won'],
    editProfile:  ['تعديل البروفايل', 'Edit profile'],
    avatarLbl:    ['الصورة', 'Avatar'],
    displayName:  ['الاسم اللي يظهر', 'Display name'],
    saveLbl:      ['حفظ', 'Save'],
    savedOk:      ['اتحفظ', 'Saved'],
    memberSince:  ['معانا من', 'Member since'],
    stGames:      ['ماتشات', 'Matches'],
    stMatches:    ['ماتشات مكسوبة', 'Matches won'],
    stRounds:     ['جولات مكسوبة', 'Rounds won'],
    stBest:       ['أطول سلسلة', 'Best streak'],
    lastMatches:  ['آخر الماتشات', 'Recent matches'],
    noMatches:    ['لسه ملعبتش ماتش كامل', 'No finished match yet'],
    wonLbl:       ['كسبت', 'Won'],
    lostLbl:      ['خسرت', 'Lost'],
    vsLbl:        ['ضد', 'vs'],
    botWord:      ['بوت', 'bot'],
    friendPh:     ['اسم المستخدم بتاع صاحبك', 'Your friend’s username'],
    addLbl:       ['أضف', 'Add'],
    reqIn:        ['طلبات صداقة', 'Friend requests'],
    acceptLbl:    ['قبول', 'Accept'],
    declineLbl:   ['رفض', 'Decline'],
    myFriends:    ['أصحابك', 'Your friends'],
    noFriends:    ['لسه معندكش أصحاب — اكتب اسم حد فوق وأضفه', 'No friends yet. Add someone by username above.'],
    pendingOut:   ['طلبات مبعوتة', 'Sent requests'],
    onLbl:        ['متصل', 'Online'],
    offLbl:       ['مش متصل', 'Offline'],
    inviteLbl:    ['دعوة', 'Invite'],
    inviteRoom:   ['دعوة للغرفة', 'Invite to my room'],
    inviteNeedRoom: ['انت مش في غرفة دلوقتي', 'You are not in a room'],
    invitedYou:   ['بيدعوك لغرفة', 'invites you to room'],
    joinNow:      ['دخول', 'Join'],
    laterLbl:     ['بعدين', 'Later'],
    inviteSent:   ['الدعوة اتبعتت', 'Invite sent'],
    inviteOffline:['الدعوة اتبعتت، بس هو مش متصل دلوقتي', 'Invite sent, but they are offline right now'],
    quickPlay:    ['لعب سريع', 'Quick play'],
    quickSub:     ['أول غرفة فاضية — أو نعمل واحدة', 'First open room, or a fresh one'],
    quickFinding: ['بندور على غرفة...', 'Finding a room...'],
    boardNone:    ['لسه محدش خلص ماتش — العب ماتش كامل وانت تبقى الأول', 'Nobody has finished a match yet. Finish one and you are first.'],
    yourRank:     ['ترتيبك', 'Your rank'],
    notRanked:    ['لسه مش على اللوحة', 'Not on the board yet'],
    winsShort:    ['كسب', 'won'],
    ofWord:       ['من', 'of'],
    removeLbl:    ['شيل', 'Remove'],
    friendReqSent:['الطلب اتبعت', 'Request sent'],
    errNoUser:    ['مفيش حد بالاسم ده', 'No player with that username'],
    errSelf:      ['ده اسمك انت', 'That is your own username'],
    errAlready:   ['انتم أصحاب خلاص', 'You are already friends'],
    errFriendBad: ['الاسم مش مظبوط', 'That name is not valid'],
    needNetSoc:   ['الحاجة دي محتاجة نت', 'That needs a connection'],
    todayLbl:     ['النهاردة', 'Today'],
    yestLbl:      ['امبارح', 'Yesterday'],
    agoDays:      ['من {} يوم', '{} days ago'],
    pointsWeek2:  ['نقاط الأسبوع على الجهاز', 'This week on this device'],
    guestHi:      ['دخلت كضيف — العب على طول', 'You are in as a guest - play right away'],
    guestFail:    ['مش عارفين نفتحلك حساب ضيف دلوقتي، جرّب تاني', 'Could not open a guest account, try again'],
    guestTag:     ['ضيف', 'Guest'],
    guestNote:    ['انت بتلعب كضيف. سجّل حسابك عشان إحصائياتك تتحفظ', 'You are playing as a guest. Save your account to keep your stats'],
    playNow:      ['العب على طول', 'Play right away'],
    playNowSub:   ['من غير حساب. العب حالا وسجّل بعدين عشان إحصائياتك تتحفظ', 'No account needed. Play now, sign up later to keep your stats'],
    orSign:       ['أو بحسابك', 'Or with your account'],
    guestSaveChip:['ضيف · احفظ حسابك', 'Guest · Save account'],
    close:        ['تمام', 'Close'],
    needAcctReport:['البلاغ محتاج حساب. احفظ حسابك الأول عشان البلاغ يوصل للإدارة', 'Reporting needs an account. Save yours so the report reaches the admin'],
    errMuted:     ['انت مكتوم مؤقتًا. الإدارة كتمتك، جرّب بعدين', 'You are muted for now. An admin muted you'],
    errBanned:    ['الحساب ده محظور', 'This account is banned'],
    errCupSeat:   ['الغرفة دي لماتش كأس بين لاعبين معروفين', 'That room belongs to a cup match between two named players'],
    report:       ['بلّغ', 'Report'],
    reportSub:    ['الرسالة دي هتوصل للإدارة مع اسم صاحبها', 'This line goes to the admin with its sender'],
    reportWhy:    ['السبب', 'Reason'],
    reportAbuse:  ['إساءة', 'Abuse'],
    reportSpam:   ['سبام', 'Spam'],
    reportCheat:  ['غش', 'Cheating'],
    reportOk:     ['وصلت للإدارة', 'Sent to the admin'],
    adminReports: ['البلاغات', 'Reports'],
    adminDone:    ['تم', 'Done'],
    adminNoReports:['مفيش بلاغات', 'No reports'],
    adminMute:    ['كتم ٢٤ س', 'Mute 24h'],
    adminBan:     ['حظر', 'Ban'],
    adminDismiss: ['تجاهل', 'Dismiss'],
    adminChat:    ['الشات', 'Chat'],
    adminChatEmpty:['مفيش شات محفوظ للغرفة دي', 'No chat kept for this room'],
    suspBadge:    ['مشتبه', 'Flagged'],
    leagueTitle:  ['ليلة الدوري', 'League night'],
    leagueBoard:  ['الترتيب', 'Standings'],
    leagueLive:   ['شغالة دلوقتي', 'Live now'],
    leagueFriday: ['كل جمعة ٨ م بتوقيت القاهرة', 'Every Friday, 8pm Cairo time'],
    leagueIn:     ['باقي', 'in'],
    leagueH:      ['س', 'h'],
    leagueM:      ['د', 'm'],
    leaguePts:    ['نقطتك الليلة', 'Your points tonight'],
    leagueRank:   ['ترتيبك', 'Your rank'],
    leagueEmpty:  ['لسه محدش لعب الليلة', 'Nobody has played tonight yet'],
    leagueHow:    ['ماتشات لاعبين حقيقيين بس: ٣ نقط كسب، ١ نقطة لعب', 'All-human matches only: 3 points for a win, 1 for playing'],
    leagueLast:   ['آخر ليلة', 'Last night'],
    leagueGuest:  ['احفظ حسابك عشان تدخل ترتيب الليلة', 'Save your account to enter the standings'],
    leaguePt:     ['نقطة', 'pts'],
    needAcctFriend:['الصحاب محتاجين حساب. احفظ حسابك الأول والإحصائيات هتفضل معاك', 'Friends need an account. Save yours first and the stats come with you'],
    needAcctClan: ['الكلاينز محتاجة حساب. احفظ حسابك الأول والإحصائيات هتفضل معاك', 'Clans need an account. Save yours first and the stats come with you'],
    needAcctRating:['تقييمك بيتحفظ على حساب. احفظ حسابك عشان يدخل التقييم', 'Your rating lives on an account. Save yours to get ranked'],
    saveAccount:  ['احفظ حسابك', 'Save your account'],
    claimTitle:   ['احفظ حسابك', 'Save your account'],
    claimSub:     ['اسم المستخدم وكلمة سر — والإحصائيات اللي عملتها بتفضل معاك', 'A username and a password - the stats you already earned come with you'],
    claimUser:    ['اسم المستخدم', 'Username'],
    claimPass:    ['كلمة السر', 'Password'],
    claimDone:    ['حسابك اتحفظ', 'Account saved'],
    claimTaken:   ['الاسم ده محجوز، جرّب غيره', 'That name is taken, pick another'],
    claimPh:      ['مثال: ahmed_99', 'e.g. ahmed_99'],
    openedRoom:   ['فتح غرفة', 'opened a room'],
    streakLbl:    ['أيام ورا بعض', 'Day streak'],
    streakOn:     ['لعبت النهاردة — كمّل بكرة', 'Played today - keep it going tomorrow'],
    streakNone:   ['العب النهاردة وابدأ السلسلة', 'Play today to start a streak'],
    scopeAll:     ['عالمي', 'Global'],
    scopeFriends: ['أصحابي', 'Friends'],
    boardFriendsNone: ['لسه مفيش ماتشات بينك وبين أصحابك', 'No finished matches between you and your friends yet']
  });

  var AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  function n(v) {
    var s = String(v);
    if (state.lang !== 'ar') return s;
    return s.replace(/[0-9]/g, function (d) { return AR_DIGITS[+d]; });
  }

  /* Arabic counts carry their noun with them: one takes the singular form, two
     the dual, three to ten the plural, eleven and up the singular again. The
     digit is dropped for one and two because the word already says it. */
  var COUNT_NOUNS = {
    match:    { one: 'ماتش واحد', two: 'ماتشتين', few: 'ماتشات', many: 'ماتش', en1: 'match', enN: 'matches' },
    wonMatch: { one: 'ماتش مكسوب واحد', two: 'ماتشتين مكسوبين', few: 'ماتشات مكسوبة', many: 'ماتش مكسوب', en1: 'match won', enN: 'matches won' },
    round:    { one: 'جولة واحدة', two: 'جولتين', few: 'جولات', many: 'جولة', en1: 'round', enN: 'rounds' },
    wonRound: { one: 'جولة مكسوبة واحدة', two: 'جولتين مكسوبتين', few: 'جولات مكسوبة', many: 'جولة مكسوبة', en1: 'round won', enN: 'rounds won' },
    player:   { one: 'لاعب واحد', two: 'لاعبين', few: 'لاعبين', many: 'لاعب', en1: 'player', enN: 'players' },
    member:   { one: 'عضو واحد', two: 'عضوين', few: 'أعضاء', many: 'عضو', en1: 'member', enN: 'members' },
    day:      { one: 'يوم واحد', two: 'يومين', few: 'أيام', many: 'يوم', en1: 'day', enN: 'days' },
    tile:     { one: 'قطعة واحدة', two: 'قطعتين', few: 'قطع', many: 'قطعة', en1: 'tile', enN: 'tiles' },
    point:    { one: 'نقطة واحدة', two: 'نقطتين', few: 'نقاط', many: 'نقطة', en1: 'point', enN: 'points' },
    seat:     { one: 'كرسي واحد', two: 'كرسيين', few: 'كراسي', many: 'كرسي', en1: 'seat', enN: 'seats' }
  };

  /* the whole phrase: "3 ماتشات" / "ماتشتين" / "11 ماتش" */
  function arCount(v, k) {
    var f = COUNT_NOUNS[k] || COUNT_NOUNS.match;
    var num = Math.abs(Math.round(Number(v) || 0));
    if (state.lang === 'en') return num + ' ' + (num === 1 ? f.en1 : f.enN);
    if (num === 1) return f.one;
    if (num === 2) return f.two;
    var w = num % 100;
    return n(num) + ' ' + ((w >= 3 && w <= 10) ? f.few : f.many);
  }

  /* just the noun, for a label that already shows the digit above it */
  function arNoun(v, k) {
    var f = COUNT_NOUNS[k] || COUNT_NOUNS.match;
    var num = Math.abs(Math.round(Number(v) || 0));
    if (state.lang === 'en') return num === 1 ? f.en1 : f.enN;
    if (num === 1) return f.one;
    if (num === 2) return f.two;
    var w = num % 100;
    return (w >= 3 && w <= 10) ? f.few : f.many;
  }

  /* true when the count reads better without the digit next to it */
  function arWordOnly(v) {
    var num = Math.abs(Math.round(Number(v) || 0));
    return state.lang === 'ar' && num > 0 && num <= 2;
  }

  /* ---------------- state ---------------- */

  var state = {
    lang: 'ar',
    theme: 'dark',
    token: '',
    user: '',
    screen: 'login',
    mode: '2p',
    gameId: 'domino',
    ws: null,
    wsKind: '',          /* 'lobby' | 'room' */
    rooms: [],
    roomsLoaded: false,
    room: null,
    you: -1,
    game: null,
    chat: [],
    typing: { all: [], team: [] },
    unread: 0,
    unreadCh: { all: 0, team: 0 },
    chCount: { all: 0, team: 0 },
    chatSeq: 0,         /* newest chat line already accounted for */
    chatBase: true,     /* true until the room's history has been taken as read */
    channel: 'all',
    chatMode: 'open',
    muted: {},
    vol: {},
    quickOpen: false,
    membersOpen: false,
    sysOpen: false,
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
    lastScores: null,
    lastPhase: '',
    rejoinTimer: 0,
    rejoinTries: 0,
    pendingSolo: '',
    pendingAutoSolo: false,
    pendingRoom: '',
    local: null,
    offline: false,
    lastRx: 0,
    beatTimer: 0,
    botLevel: 'normal',
    roomsTimer: 0
  };

  var MODE_ORDER = ['2p', '3p', '4s', '4t'];

  /* ---------------- games hub ---------------- */
  /* three games, one shell. The mode id says which engine owns the table:
     2p/3p/4s/4t = دومينو, tawla2 = طاولة ٣١, skru2..skru6 = سكرو */
  var ICON_TAWLA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="2.6" y="4" width="18.8" height="16" rx="3"/><path d="M12 4v16"/><circle cx="7" cy="9.4" r="1.2" fill="currentColor" stroke="none"/><circle cx="7" cy="14.6" r="1.2" fill="currentColor" stroke="none"/><circle cx="17" cy="9.4" r="1.2" fill="currentColor" stroke="none"/><circle cx="17" cy="14.6" r="1.2" fill="currentColor" stroke="none"/></svg>';
  var ICON_SKRU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="5.6" width="10.4" height="14" rx="2.2"/><path d="M16.4 8.2h2.2a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6"/><path d="M6.4 10.2h4M6.4 14.2h4"/></svg>';
  var ICON_KONKAN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.6" y="6" width="10" height="13.4" rx="2"/><path d="M15.4 8.6h2.4a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6.6"/><path d="M7.6 12.4 5.6 10.6 7.6 8.8"/><path d="M5.6 10.6h3.4a1.6 1.6 0 0 1 1.6 1.6v2.6"/></svg>';

  var GAMES = [
    { id: 'domino', ar: 'دومينو', en: 'Domino', tagAr: 'أونلاين + بوت', tagEn: 'Online + bot', icon: '#i-domino', modes: MODE_ORDER },
    { id: 'tawla', ar: 'طاولة ٣١', en: 'Tawla 31', tagAr: 'أونلاين + بوت', tagEn: 'Online + bot', icon: '#i-tawla', modes: ['tawla2'] },
    { id: 'skru', ar: 'سكرو', en: 'Skru', tagAr: 'أونلاين + بوت', tagEn: 'Online + bot', icon: '#i-skru', modes: ['skru2', 'skru3', 'skru4', 'skru5', 'skru6'] },
    { id: 'konkan', ar: 'كونكان', en: 'Konkan', tagAr: 'جديد • أونلاين + بوت', tagEn: 'New • Online + bot', icon: '#i-konkan', modes: ['konkan2', 'konkan3', 'konkan4'] }
  ];
  var gameSel = 'domino';

  /* how many seats this mode really has */
  function capOf(mode) {
    var m = E.MODES[mode] || TW.MODES[mode] || SK.MODES[mode] || KON.MODES[mode];
    return (m && m.players) || 2;
  }

  /* a real table to look at while the room is still filling up: the same
     board the game uses, with the pieces in their starting places */
  function previewView(gid, mode, room) {
    var cap = (room && room.capacity) || capOf(mode);
    var names = ((room && room.players) || []).map(function (p) { return p.name; });
    while (names.length < cap) names.push('—');
    try {
      var m = null;
      if (gid === 'tawla' && TW.createMatch) m = TW.createMatch(mode, names);
      else if (gid === 'skru' && SK.createMatch) m = SK.createMatch(mode, names);
      else if (gid === 'konkan' && KON.createMatch) m = KON.createMatch(mode, names);
      else if (gid === 'domino' && E.createMatch) m = E.createMatch(mode, names);
      if (!m) return null;
      var v = (gid === 'tawla') ? TW.viewFor(m, 0) : (gid === 'skru' ? SK.viewFor(m, 0) : (gid === 'konkan' ? KON.viewFor(m, 0) : E.viewFor(m, 0)));
      if (v) v.phase = 'lobby';
      return v;
    } catch (e) { return null; }
  }

  /* which engine owns a mode id - never trust a remembered id over the room */
  function gameOfMode(mode) {
    if (mode && TW.MODES && TW.MODES[mode]) return 'tawla';
    if (mode && SK.MODES && SK.MODES[mode]) return 'skru';
    if (mode && KON.MODES && KON.MODES[mode]) return 'konkan';
    return 'domino';
  }

  function gameDef(id) {
    for (var i = 0; i < GAMES.length; i++) { if (GAMES[i].id === id) return GAMES[i]; }
    return GAMES[0];
  }

  function modeMeta(id) {
    if (E.MODES[id]) return { name: E.modeName(id, state.lang), desc: E.modeDesc(id, state.lang), badge: arCount(E.MODES[id].target, 'point'), icon: ICONS[id] || '' };
    if (TW.MODES[id]) return { name: TW.modeName(id, state.lang), desc: TW.modeDesc(id, state.lang), badge: arCount(TW.MODES[id].target, 'point'), icon: '<svg class="i"><use href="#i-tawla"/></svg>' };
    if (SK.MODES[id]) return { name: SK.modeName(id, state.lang), desc: SK.modeDesc(id, state.lang), badge: n(SK.MODES[id].rounds) + ' ' + t('rounds'), icon: '<svg class="i"><use href="#i-skru"/></svg>' };
    if (KON.MODES[id]) return { name: KON.modeName(id, state.lang), desc: KON.modeDesc(id, state.lang), badge: arCount(KON.MODES[id].target, 'point'), icon: '<svg class="i"><use href="#i-konkan"/></svg>' };
    return null;
  }

  function renderGameTabs() {
    var box = $('game-tabs');
    if (!box) return;
    clear(box);
    GAMES.forEach(function (g) {
      var b = el('button', 'gtab' + (gameSel === g.id ? ' on' : ''));
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', gameSel === g.id ? 'true' : 'false');
      b.innerHTML = '<svg class="i"><use href="' + g.icon + '"/></svg><span>' + (state.lang === 'en' ? g.en : g.ar) + '</span>';
      b.addEventListener('click', function () {
        if (gameSel === g.id) return;
        gameSel = g.id;
        renderGameTabs();
        renderModes();
      });
      box.appendChild(b);
    });
  }

  var ICONS = {
    '2p': '<svg class="i"><use href="#i-users2"/></svg>',
    '3p': '<svg class="i"><use href="#i-users3"/></svg>',
    '4s': '<svg class="i"><use href="#i-users4"/></svg>',
    '4t': '<svg class="i"><use href="#i-team"/></svg>'
  };

  /* ---------------- icons ---------------- */

  var SVG = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
  var ICON_MOON = '<svg ' + SVG + '><path d="M20.5 14.6A8.6 8.6 0 1 1 9.4 3.5a7 7 0 0 0 11.1 11.1z"/></svg>';
  var ICON_SUN = '<svg ' + SVG + '><circle cx="12" cy="12" r="4.2"/><path d="M12 2.4v2.3M12 19.3v2.3M2.4 12h2.3M19.3 12h2.3M5.1 5.1l1.7 1.7M17.2 17.2l1.7 1.7M18.9 5.1l-1.7 1.7M6.8 17.2l-1.7 1.7"/></svg>';
  var ICON_SOUND_ON = '<svg ' + SVG + '><path d="M3.6 9.4h3.3L12 5.3v13.4L6.9 14.6H3.6z" fill="currentColor" stroke="none"/><path d="M15.5 8.7a4.7 4.7 0 0 1 0 6.6"/><path d="M18.2 6a8.4 8.4 0 0 1 0 12"/></svg>';
  var ICON_SOUND_OFF = '<svg ' + SVG + '><path d="M3.6 9.4h3.3L12 5.3v13.4L6.9 14.6H3.6z" fill="currentColor" stroke="none"/><path d="M16 9.6l5 4.8M21 9.6l-5 4.8"/></svg>';
  var ICON_MIC = '<svg ' + SVG + '><rect x="9" y="2.6" width="6" height="10.6" rx="3"/><path d="M5.4 11.2a6.6 6.6 0 0 0 13.2 0"/><path d="M12 17.8v3.4"/><path d="M8.8 21.2h6.4"/></svg>';
  var ICON_MIC_OFF = '<svg ' + SVG + '><rect x="9" y="2.6" width="6" height="10.6" rx="3"/><path d="M5.4 11.2a6.6 6.6 0 0 0 13.2 0"/><path d="M12 17.8v3.4"/><path d="M8.8 21.2h6.4"/><path d="M3.4 3.4l17.2 17.2"/></svg>';
  var ICON_STOP = '<svg ' + SVG + '><rect x="6.6" y="6.6" width="10.8" height="10.8" rx="2.2" fill="currentColor" stroke="none"/></svg>';
  var ICON_PLAY = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M8 4.6v14.8L20 12z"/></svg>';
  var ICON_CHAT = '<svg ' + SVG + '><path d="M20.5 12.2c0 3.9-3.8 7-8.5 7-1 0-2-.1-2.9-.4L4 20.5l1.4-3.6A6.6 6.6 0 0 1 3.5 12.2c0-3.9 3.8-7 8.5-7s8.5 3.1 8.5 7z"/></svg>';
  var ICON_BOLT = '<svg ' + SVG + '><path d="M13.4 2.6 5.6 13.2h5.1L9.8 21.4l8-11.1h-5.2z"/></svg>';
  var ICON_PAUSE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><rect x="6.2" y="4.8" width="4.4" height="14.4" rx="1.2"/><rect x="13.4" y="4.8" width="4.4" height="14.4" rx="1.2"/></svg>';
  var ICON_SPIN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 3.4a8.6 8.6 0 1 0 8.6 8.6"/></svg>';
  var ICON_TICK1 = '<svg ' + SVG + '><path d="M4.5 12.6l4.8 4.8L20 6.6"/></svg>';
  var ICON_TICK2 = '<svg ' + SVG + '><path d="M2.4 12.7l4.5 4.5L15 8.2"/><path d="M9.2 15.6l1.7 1.6L19.6 8.2"/></svg>';

  /* ---------------- sound (WebAudio, no files) ----------------

     one gate decides whether anything is allowed out of the speaker:
     the room's mute switch (state.sound), the tab actually being on screen,
     and a short cooldown per voice so a run of socket updates can never
     machine-gun the ear. A player sitting at a table on a phone wants a cue,
     not a rattle. */

  var Sound = (function () {
    var ctx = null, noiseBuf = null, lastAt = {};

    /* the shortest gap, in ms, between two of the same cue */
    var GAP = { place: 110, draw: 160, pass: 160, turn: 350, round: 700, chat: 1200, quick: 400, rec: 0, win: 1200 };

    function ac() {
      if (ctx) return ctx;
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { ctx = new C(); } catch (e) { ctx = null; }
      return ctx;
    }

    /* called from a real tap: this is the gesture iOS needs before it will
       let a context make any sound at all */
    function resume() {
      var c = ac();
      if (c && c.state === 'suspended') { try { c.resume(); } catch (e) {} }
    }

    /* the phone in a pocket is not a player: nothing plays while the app is
       off screen, and the audio session is dropped so the OS stops holding it.
       Neither of these may create a context just because the tab blinked. */
    function hush() {
      if (ctx && ctx.state === 'running') { try { ctx.suspend(); } catch (e) {} }
    }

    function wake() {
      if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    }

    function audible() {
      if (!state.sound) return false;
      if (typeof document !== 'undefined' && document.hidden) return false;
      return true;
    }

    function noise(c) {
      if (noiseBuf) return noiseBuf;
      var len = Math.floor(c.sampleRate * 0.25);
      noiseBuf = c.createBuffer(1, len, c.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      return noiseBuf;
    }

    /* a soft lid on the top end: a phone speaker turns a 2 kHz click into a
       hiss, which is the part that actually hurts */
    function lid(c, at) {
      var f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = at || 3200;
      f.Q.value = 0.4;
      return f;
    }

    function tone(freq, at, dur, peak, type) {
      var c = ac(); if (!c) return;
      var t0 = c.currentTime + at;
      var o = c.createOscillator(), g = c.createGain(), f = lid(c);
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(f); f.connect(c.destination);
      o.start(t0); o.stop(t0 + dur + 0.03);
    }

    /* a noise tick used to start at full peak on sample zero, which is a
       step in the waveform: that step is the click you hear */
    function tick(at, dur, peak, freq, q) {
      var c = ac(); if (!c) return;
      var t0 = c.currentTime + at;
      var s = c.createBufferSource();
      s.buffer = noise(c);
      var f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = freq || 1600;
      f.Q.value = q || 1.2;
      var g = c.createGain(), l = lid(c, 2600);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      s.connect(f); f.connect(g); g.connect(l); l.connect(c.destination);
      s.start(t0); s.stop(t0 + dur + 0.02);
    }

    var lib = {
      place: function () { tick(0, 0.05, 0.10, 1500, 0.9); tone(210, 0.004, 0.075, 0.05, 'sine'); },
      draw: function () { tick(0, 0.11, 0.055, 820, 0.7); tone(330, 0.02, 0.09, 0.032, 'sine'); },
      pass: function () { tone(240, 0, 0.09, 0.045, 'sine'); tone(185, 0.08, 0.11, 0.04, 'sine'); },
      turn: function () { tone(659, 0, 0.09, 0.055, 'sine'); tone(880, 0.09, 0.12, 0.045, 'sine'); },
      round: function () { tone(523.25, 0, 0.12, 0.05); tone(659.25, 0.11, 0.12, 0.05); tone(783.99, 0.22, 0.24, 0.055); },
      chat: function () { tone(587, 0, 0.075, 0.032, 'sine'); tone(784, 0.065, 0.085, 0.026, 'sine'); },
      quick: function () { tick(0, 0.045, 0.07, 2000, 1.6); tone(880, 0.02, 0.09, 0.045, 'sine'); },
      rec: function () { tone(520, 0, 0.06, 0.035, 'sine'); },
      win: function () {
        tone(523.25, 0, 0.13, 0.055); tone(659.25, 0.12, 0.13, 0.055);
        tone(783.99, 0.24, 0.15, 0.055); tone(1046.5, 0.4, 0.34, 0.06);
      }
    };

    return {
      resume: resume,
      hush: hush,
      wake: wake,
      play: function (kind) {
        if (!audible()) return;
        var fn = lib[kind];
        if (!fn) return;
        var now = Date.now();
        var gap = GAP[kind] || 90;
        if (gap && lastAt[kind] && now - lastAt[kind] < gap) return;
        lastAt[kind] = now;
        var c = ac();
        if (!c) return;
        if (c.state === 'suspended') { try { c.resume(); } catch (e) {} }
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
    /* in the room on a phone the toast rides above the hand, never over it */
    if (state.screen === 'room' && window.innerWidth <= 760) {
      var hp = document.querySelector('.hand-panel');
      var top = hp ? hp.getBoundingClientRect().top : 0;
      if (top > 60) box.style.bottom = Math.round(window.innerHeight - top + 8) + 'px';
      else box.style.removeProperty('bottom');
    } else {
      box.style.removeProperty('bottom');
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { box.className = 'toast hidden'; }, 2600);
  }

  function errText(code, fallback) {
    var map = {
      badname: 'errBadName', shortpass: 'errShortPass', taken: 'errTaken',
      badlogin: 'errBadLogin', offline: 'errOffline', 'no-room': 'errNoRoom',
      'room-started': 'errStarted', 'room-full': 'errFull', auth: 'errAuth',
      'not-host': 'errNotHost', 'not-enough': 'errNotEnough', 'only-lobby': 'onlyLobby',
      slowdown: 'errSlow', muted: 'errMuted', banned: 'errBanned', 'cup-seat': 'errCupSeat',
      forbidden: 'adminOnly', kicked: 'errKicked'
    };
    if (map[code]) return t(map[code]);
    if (fallback && /[\u0600-\u06FF]/.test(fallback)) return fallback;
    return t('errGeneric');
  }

  /* ---------------- theme + lang ---------------- */

  /* a label row in the account sheet: icon, name, current value */
  function rowFill(id, icon, label, value, cls) {
    var b = $(id);
    if (!b) return;
    b.innerHTML = '<svg class="i"><use href="' + icon + '"/></svg>' +
      '<span class="sc-lbl">' + label + '</span>' +
      '<b class="sc-val' + (cls ? ' ' + cls : '') + '">' + value + '</b>';
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    var dark = state.theme === 'dark';
    rowFill('btn-theme', dark ? '#i-sun' : '#i-moon', t('appearance'), dark ? t('lightLbl') : t('darkLbl'));
    var b = $('btn-theme');
    if (b) b.title = dark ? t('themeLight') : t('themeDark');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0b2219' : '#eff6f0');
    try { localStorage.setItem('domino.theme.v2', state.theme); } catch (e) {}
  }

  /* the account sheet row and the switch on the table are the same setting:
     one function paints both so they can never disagree */
  function paintSound() {
    rowFill('btn-sound', state.sound ? '#i-vol' : '#i-vol-off', t('soundLbl'),
      state.sound ? t('soundOn') : t('soundOff'), state.sound ? '' : 'off');
    var b = $('btn-sound');
    if (b) {
      b.title = state.sound ? t('soundOn') : t('soundOff');
      b.setAttribute('aria-label', state.sound ? t('soundOn') : t('soundOff'));
    }
    var r = $('room-mute');
    if (!r) return;
    r.innerHTML = '<svg class="i"><use href="' + (state.sound ? '#i-vol' : '#i-vol-off') + '"/></svg>' +
      '<span>' + t('soundLbl') + '</span>';
    r.classList.toggle('off', !state.sound);
    r.setAttribute('aria-pressed', state.sound ? 'false' : 'true');
    r.setAttribute('aria-label', state.sound ? t('soundOn') : t('soundOff'));
    r.title = state.sound ? t('soundOn') : t('soundOff');
  }

  /* one way in and out of the setting, from either switch, remembered on the phone */
  function setSound(on, quiet) {
    state.sound = !!on;
    try { localStorage.setItem('domino.sound', state.sound ? '1' : '0'); } catch (e) {}
    paintSound();
    if (state.sound) {
      Sound.resume();
      if (!quiet) Sound.play('turn');
    } else {
      Sound.hush();
    }
    return state.sound;
  }

  function paintMe() {
    var nm = state.user || '';
    var initial = (nm || '?').slice(0, 1).toUpperCase();
    var av = Social.profile && Social.profile.avatar ? avatarEmoji(Social.profile.avatar) : '';
    if ($('me-av')) $('me-av').textContent = av || initial;
    if ($('me-av-2')) $('me-av-2').textContent = av || initial;
    if ($('me-av')) $('me-av').classList.toggle('av-emoji', !!av);
    if ($('me-av-2')) $('me-av-2').classList.toggle('av-emoji', !!av);
    if ($('user-name')) $('user-name').textContent = nm;
    var chip = $('btn-me');
    if (chip) chip.classList.toggle('hidden', !nm || state.screen === 'login');
  }

  function openMe(on) {
    var s = $('me-sheet');
    if (!s) return;
    s.classList.toggle('hidden', !on);
    var chip = $('btn-me');
    if (chip) chip.setAttribute('aria-expanded', on ? 'true' : 'false');
  }

  function applyLang() {
    var ar = state.lang === 'ar';
    document.documentElement.setAttribute('lang', ar ? 'ar' : 'en');
    document.documentElement.setAttribute('dir', ar ? 'rtl' : 'ltr');
    rowFill('btn-lang', '#i-chat', t('langLbl'), ar ? 'English' : 'عربي');
    var lb = $('btn-lang');
    if (lb) lb.title = ar ? 'English' : 'عربي';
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
    var tts = document.querySelectorAll('[data-ttl]');
    for (var k = 0; k < tts.length; k++) tts[k].setAttribute('title', t(tts[k].getAttribute('data-ttl')));
    renderQuick();
    renderTabs();
    renderSys();
    renderMembers();
    renderVoice();
    renderBubble();
    if (state.screen === 'room') renderChat();
    if (state.screen === 'admin') loadAdmin();
    renderProfile();
    renderFriends();
    renderBoard();
    paintSocialBadges();
  }

  /* ---------------- screens ---------------- */

  function show(name) {
    /* a build landed while this player was mid-match: pick it up once they are
       back on the hub, not in the middle of a hand */
    if (window.__swReloadPending && name === 'modes') {
      window.__swReloadPending = false;
      location.reload();
      return;
    }
    var was = state.screen;
    state.screen = name;
    /* on a phone the room opens with the table bare: the chat is a sheet the
       player pulls up, not a column that eats the board */
    if (name === 'room' && was !== 'room' && window.innerWidth <= 760 && state.chatMode === 'open') {
      state.chatMode = 'hidden';
      applyChatMode();
    }
    var map = {
      login: 'screen-login', modes: 'screen-modes', lobby: 'screen-lobby',
      room: 'screen-room', admin: 'screen-admin',
      profile: 'screen-profile', friends: 'screen-friends', board: 'screen-board',
      clan: 'screen-clan', rating: 'screen-rating', tour: 'screen-tour'
    };
    Object.keys(map).forEach(function (k) {
      var node = $(map[k]);
      if (node) node.classList.toggle('hidden', k !== name);
    });
    $('btn-logout').classList.toggle('hidden', name === 'login');
    $('user-chip').classList.toggle('hidden', name === 'login');
    paintGuest();
    if ($('btn-admin')) $('btn-admin').classList.toggle('hidden', !state.admin || name === 'login');
    paintMe();
    if (name === 'login') openMe(false);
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

  /* events only the client can see: an invite link was opened, a match really
     started on a table. Best effort, never in the way of play. */
  function track(ev, extra) {
    var body = { ev: ev };
    if (extra) Object.keys(extra).forEach(function (k) { body[k] = extra[k]; });
    try {
      fetch('/api/track', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(function () {});
    } catch (e) {}
  }

  function setAuthMsg(msg, ok) {
    var box = $('auth-msg');
    box.textContent = msg || '';
    box.className = 'auth-msg' + (ok ? ' ok' : (msg ? ' bad' : ''));
  }

  function authBusy(on) {
    ['btn-login', 'btn-signup'].forEach(function (id) {
      var b = $(id);
      if (!b) return;
      b.disabled = !!on;
      b.classList.toggle('busy', !!on);
    });
  }

  function signedIn(token, user, admin, mustChange, newCode, guest) {
    state.token = token;
    state.user = user;
    state.admin = !!admin;
    state.guest = !!guest;
    if ($('user-badge')) $('user-badge').classList.toggle('hidden', !state.admin);
    try {
      localStorage.setItem('domino.token', token);
      localStorage.setItem('domino.user', user);
    } catch (e) {}
    $('user-name').textContent = user;
    paintId();
    paintPoints();
    paintMe();
    setAuthMsg('');
    connectLobby();
    socialStart();
    var deep = new URLSearchParams(location.search).get('room');
    if (deep) state.pendingRoom = deep.trim().toUpperCase();
    show('modes');
    paintOfflineNote();
    paintGuest();
    loadLeague(true);
    /* the password that ships in the repo is good for one sign-in only */
    if (mustChange) setTimeout(openAdminPass, 700);
    else if (newCode) setTimeout(function () { showCode(newCode); }, 900);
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
    authBusy(true);
    api('/login', { username: user, password: pass }).then(function (r) {
      authBusy(false);
      if (r.ok) signedIn(r.token, r.username, r.admin, r.mustChange, r.newCode);
      else setAuthMsg(errText(r.error));
    });
  }

  function doSignup() {
    var user = $('login-user').value.trim();
    var pass = $('login-pass').value;
    if (user.length < 3) { setAuthMsg(t('errBadName')); return; }
    if (!passOk(pass)) { setAuthMsg(t('errShortPass')); return; }
    setAuthMsg('');
    authBusy(true);
    api('/signup', { username: user, password: pass }).then(function (r) {
      authBusy(false);
      if (r.ok) signedIn(r.token, r.username, r.admin, r.mustChange, r.newCode);
      else setAuthMsg(errText(r.error));
    });
  }

  function doLogout() {
    var token = state.token;
    openMe(false);
    socialStop();
    closeSocket();
    state.token = ''; state.user = ''; state.room = null; state.game = null; state.chat = [];
    try { localStorage.removeItem('domino.token'); localStorage.removeItem('domino.user'); } catch (e) {}
    show('login');
    $('login-pass').value = '';
    setAuthMsg('');
    if (token) api('/logout', { token: token });
  }

  /* no account, no form: one tap puts a player at the table. Everything they
     earn is kept and moves onto the real account when they save it later. */
  function guestStart(roomCode, autoSolo) {
    var b = $('btn-playnow');
    if (b) { b.disabled = true; b.classList.add('busy'); }
    api('/guest', { guest: true }).then(function (r) {
      if (b) { b.disabled = false; b.classList.remove('busy'); }
      if (!r || !r.ok || !r.token) { show('login'); if (r && r.error) toast(t('guestFail'), true); return; }
      state.guest = true;
      if (roomCode) state.pendingRoom = roomCode;
      /* cold traffic lands at a table, not on a menu: the first tap opens the
         room and the computer sits down opposite */
      if (autoSolo) { state.pendingAutoSolo = true; state.mode = 'domino'; }
      signedIn(r.token, r.username, false, false, null, true);
      toast(t('guestHi'));
    });
  }

  /* the guest reminder rides on every screen until they save the account */
  function paintGuest() {
    var on = !!state.guest;
    var bar = $('guest-bar'), chip = $('guest-chip');
    if (bar) bar.classList.add('hidden');
    if (chip) {
      chip.classList.toggle('hidden', !on);
      /* a 360px topbar has no room for the full nudge: keep the word, drop the tail */
      var full = t('guestSaveChip');
      chip.textContent = (window.innerWidth <= 380 && full.indexOf(' \u00b7 ') > 0) ? full.split(' \u00b7 ')[0] : full;
    }
  }

  /* ---------------- recovery code ---------------- */

  /* shown once, right after sign-up or a reset: there is no second chance to
     read it, and the screen says so plainly */
  function showCode(code, note) {
    if (!code) return;
    openInfo(t('codeTitle'), function (body) {
      if (note) body.appendChild(el('div', 'fld-sub', note));
      var box = el('div', 'code-box');
      box.textContent = code;
      body.appendChild(box);
      body.appendChild(el('div', 'fld-sub', t('codeOnce')));
      body.appendChild(btn(t('codeSaved'), 'btn gold block', function () { closeInfo(); }));
    });
  }

  function openRecover() {
    openInfo(t('recTitle'), function (body) {
      body.appendChild(el('div', 'fld-sub', t('recSub')));
      var usr = el('input', 'inp');
      usr.type = 'text';
      usr.autocomplete = 'username';
      usr.placeholder = t('recUser');
      body.appendChild(usr);
      var cd = el('input', 'inp');
      cd.type = 'text';
      cd.autocomplete = 'off';
      cd.spellcheck = false;
      cd.placeholder = t('recCode');
      body.appendChild(cd);
      var pw = el('input', 'inp');
      pw.type = 'password';
      pw.autocomplete = 'new-password';
      pw.placeholder = t('recPass');
      body.appendChild(pw);
      body.appendChild(btn(t('recDo'), 'btn gold block', function () {
        var name = String(usr.value || '').trim();
        var code = String(cd.value || '').trim();
        var pass = String(pw.value || '');
        if (!name || !code) { toast(t('recBad'), true); return; }
        if (!passOk(pass)) { toast(t('errShortPass'), true); return; }
        api('/recover', { username: name, code: code, password: pass }).then(function (r) {
          if (r && r.ok) {
            closeInfo();
            showCode(r.newCode, t('codeNewOne'));
            return;
          }
          if (r && r.error === 'shortpass') { toast(t('errShortPass'), true); return; }
          if (r && r.error === 'slowdown') { toast(t('errSlow'), true); return; }
          toast(t('recBad'), true);
        });
      }));
    });
  }


  function openClaim(why) {
    openInfo(t('claimTitle'), function (body) {
      body.appendChild(el('div', 'fld-sub', why ? String(why) : t('claimSub')));
      body.appendChild(el('div', 'fld-label', t('claimUser')));
      var u = el('input', 'inp');
      u.id = 'claim-user';
      u.type = 'text';
      u.autocomplete = 'username';
      u.value = '';
      u.placeholder = t('claimPh');
      body.appendChild(u);
      body.appendChild(el('div', 'fld-label', t('claimPass')));
      var pw = el('input', 'inp');
      pw.id = 'claim-pass';
      pw.type = 'password';
      pw.autocomplete = 'new-password';
      body.appendChild(pw);
      var go = btn(t('saveAccount'), 'btn gold block', function () {
        go.disabled = true;
        api('/claim', {
          token: state.token,
          username: String(u.value || '').trim(),
          password: String(pw.value || '')
        }).then(function (r) {
          go.disabled = false;
          if (r && r.ok) {
            state.guest = false;
            try {
              localStorage.setItem('domino.token', r.token);
              localStorage.setItem('domino.user', r.username);
            } catch (e) {}
            state.token = r.token;
            state.user = r.username;
            if ($('user-name')) $('user-name').textContent = r.username;
            paintGuest();
            closeInfo();
            toast(t('claimDone'));
            /* the seat in an open room and the social socket both follow the
               new account, so nothing keeps the old guest name */
            if (state.roomCode) { try { send({ t: 'identify', token: r.token }); } catch (e) {} }
            if (Social.ws) { try { Social.ws.close(); } catch (e) {} Social.ws = null; }
            socialLoad();
            socialOpen();
            return;
          }
          toast(r && r.error === 'taken' ? t('claimTaken') : t('errAuth'), true);
        });
      });
      body.appendChild(go);
    });
  }

  function restoreSession() {
    var token = '', user = '';
    try {
      token = localStorage.getItem('domino.token') || '';
      user = localStorage.getItem('domino.user') || '';
    } catch (e) {}
    if (!navigator.onLine) { goOffline(); return; }
    /* a room link opened from WhatsApp on a phone: no session, no signup, just
       a throwaway guest so the friend lands in the room */
    var deepRoom = '';
    try { deepRoom = (new URLSearchParams(location.search).get('room') || '').trim().toUpperCase(); } catch (e) {}
    if (deepRoom) track('invite');
    if (!token && deepRoom) { guestStart(deepRoom); return; }
    if (!token) { show('login'); return; }
    api('/verify?token=' + encodeURIComponent(token)).then(function (r) {
      if (r && r.ok) signedIn(token, r.username, r.admin, r.mustChange, null, r.guest);
      else {
        try { localStorage.removeItem('domino.token'); localStorage.removeItem('domino.user'); } catch (e) {}
        show('login');
      }
    });
  }

  /* ---------------- offline: play against the computer with no server ---------------- */

  function localStart(modeId, level) {
    var mode = (E.MODES[modeId] ? modeId : '2p');
    var me = state.user || 'لاعب';
    var cap = (E.MODES[mode] && E.MODES[mode].players) || 2;
    var names = [me];
    for (var i = 1; i < cap; i++) names.push('بوت ' + i);
    var match = E.createMatch(mode, names);
    if (state.local && state.local.timer) clearTimeout(state.local.timer);
    state.local = { match: match, seat: 0, level: level || state.botLevel || 'normal', timer: 0 };
    state.offline = !navigator.onLine;
    state.you = 0;
    state.roomCode = '';
    state.chat = []; state.prevGame = null; state.lastScores = null; state.lastPhase = '';
    state.sheetKey = '';
    state.mode = mode;
    state.room = {
      code: 'بدون نت', mode: mode, capacity: cap, phase: 'playing', host: me, isPrivate: true,
      botLevel: state.local.level,
      players: names.map(function (nm, idx) { return { name: nm, seat: idx, isBot: idx > 0, connected: true, isAdmin: false }; })
    };
    state.game = E.viewFor(match, 0);
    show('room');
    paintLocal(true);
    renderRoom();
    localBotStep();
  }

  function paintLocal(on) {
    var cp = $('chat-col');
    if (cp) cp.classList.toggle('hidden', !!on);
    if ($('btn-copy')) $('btn-copy').classList.toggle('hidden', !!on);
    if ($('btn-share')) $('btn-share').classList.toggle('hidden', !!on);
    if ($('chat-bubble')) $('chat-bubble').classList.toggle('hidden', !!on);
    if ($('chat-chip')) $('chat-chip').classList.toggle('hidden', !!on);
    var rg = document.querySelector('.room-grid');
    if (rg) rg.classList.toggle('solo', !!on);
  }

  function localRefresh() {
    if (!state.local || state.screen !== 'room') return;
    var m = state.local.match;
    state.game = E.viewFor(m, 0);
    state.room.phase = m.phase === 'playing' ? 'playing' : (m.phase === 'matchEnd' ? 'matchEnd' : 'roundEnd');
    handleSounds(state.game);
    notePoints(state.game);
    renderRoom();
  }

  function localBotStep() {
    var L = state.local;
    if (!L) return;
    if (L.timer) clearTimeout(L.timer);
    var m = L.match;
    if (!m || m.phase !== 'playing') return;
    if (m.turn === L.seat) return;
    L.timer = setTimeout(function () {
      if (!state.local) return;
      localBotMove(m.turn);
      localRefresh();
      localBotStep();
    }, 750);
  }

  function localBotMove(seat) {
    var L = state.local;
    var m = L.match;
    var level = L.level;
    try {
      var hand = m.seats[seat].hand;
      var opts = [];
      hand.forEach(function (t) {
        E.endsFor(m, t).forEach(function (end) { opts.push({ tile: t, end: end }); });
      });
      if (opts.length) {
        var pick = opts[0];
        if (level === 'easy') {
          pick = opts[Math.floor(Math.random() * opts.length)];
        } else {
          var best = -1e9;
          opts.forEach(function (o) {
            var after = hand.filter(function (x) { return x.id !== o.tile.id; });
            var sc = o.tile.a + o.tile.b;
            if (!after.length) sc += 1000;
            var ends = E.endsFor(m, o.tile);
            var nl = m.leftEnd, nr = m.rightEnd;
            if (ends.indexOf('start') >= 0) { nl = o.tile.a; nr = o.tile.b; }
            else if (o.end === 'left') nl = (o.tile.a === m.leftEnd ? o.tile.b : o.tile.a);
            else if (o.end === 'right') nr = (o.tile.b === m.rightEnd ? o.tile.a : o.tile.b);
            var follows = after.filter(function (x) { return x.a === nl || x.b === nl || x.a === nr || x.b === nr; }).length;
            sc += follows * (level === 'hard' ? 4 : 2);
            if (level === 'hard' && o.tile.a === o.tile.b) sc -= 6;
            if (sc > best) { best = sc; pick = o; }
          });
        }
        E.playTile(m, seat, pick.tile.id, pick.end);
      } else if (m.boneyard.length) {
        E.drawTile(m, seat);
      } else {
        E.passTurn(m, seat);
      }
    } catch (err) {
      try { E.passTurn(m, seat); } catch (err2) {}
    }
  }

  function localAct(kind, p) {
    var L = state.local;
    if (!L) return;
    try {
      if (kind === 'play') E.playTile(L.match, L.seat, p.tile, p.end);
      else if (kind === 'draw') E.drawTile(L.match, L.seat);
      else if (kind === 'pass') E.passTurn(L.match, L.seat);
      else if (kind === 'next') E.nextRound(L.match);
      else if (kind === 'restart') { localStart(L.match.mode, L.level); return; }
    } catch (err) {
      toast(errText(err && err.code ? err.code : ''), true);
    }
    localRefresh();
    localBotStep();
  }

  function localLeave() {
    if (state.local && state.local.timer) clearTimeout(state.local.timer);
    state.local = null;
    state.room = null; state.game = null; state.chat = [];
    state.sheetKey = '';
    closeSheet();
    paintLocal(false);
    show('modes');
    renderModes();
  }

  function goOffline() {
    state.offline = !navigator.onLine;
    var typed = ($('login-user') && $('login-user').value.trim()) || '';
    var saved = '';
    try { saved = localStorage.getItem('domino.user') || ''; } catch (e) {}
    state.user = state.user || typed || saved || 'لاعب';
    if ($('user-name')) $('user-name').textContent = state.user;
    paintMe();
    paintId();
    paintPoints();
    show('modes');
    renderModes();
    paintOfflineNote();
    toast(t('offlineOn'), false);
  }

  /* a room and a bot both live on the server, so with no network the honest
     answer is the offline game, not a connection error */
  function offlineGuard() {
    if (navigator.onLine) return false;
    goOffline();
    var id = (state.mode && E.MODES[state.mode]) ? state.mode : '2p';
    localStart(id, 'medium');
    toast(t('offlineWhy'), false);
    return true;
  }

  function paintOfflineNote() {
    var note = $('offline-note');
    if (!note) return;
    var txt = $('offline-note-txt');
    if (txt) txt.textContent = navigator.onLine ? t('offlineNote') : t('offlineNow');
    note.classList.toggle('off', !navigator.onLine);
    note.classList.toggle('hidden', !!navigator.onLine);

    var off = !navigator.onLine;
    var pub = $('btn-create-public');
    if (pub) pub.textContent = off ? t('offlineCta') : t('publicRoom');
    var priv = $('btn-create-private');
    if (priv) {
      priv.classList.toggle('hidden', off);
      priv.textContent = t('privateRoom');
    }
    var join = $('btn-join');
    if (join) {
      join.disabled = off;
      join.textContent = off ? t('offlinePrivateOff') : t('enter');
    }
  }

  /* ---------------- reconnect ---------------- */

  function paintRejoin() {
    var bar = $('reconnect-bar');
    if (!bar) return;
    bar.classList.toggle('hidden', !state.rejoinTimer);
    var s2 = $('reconnect-txt');
    if (s2) s2.textContent = t('rejoinWait') + (state.rejoinTries ? ' · ' + n(state.rejoinTries) : '');
  }

  function stopRejoin() {
    if (state.rejoinTimer) { clearInterval(state.rejoinTimer); state.rejoinTimer = 0; }
    state.rejoinTries = 0;
    paintRejoin();
  }

  function startRejoin() {
    /* only ever rejoin a room that is actually on screen: a socket that dies
       after you have moved on must not drag you back into the old game */
    if (state.rejoinTimer || !state.roomCode || state.screen !== 'room') return;
    state.rejoinTries = 0;
    state.rejoinTimer = setInterval(function () {
      if (!state.token || !state.roomCode) { stopRejoin(); return; }
      state.rejoinTries++;
      if (state.rejoinTries > 45) {
        stopRejoin();
        toast(t('rejoinFail'), true);
        state.room = null; state.game = null; state.chat = []; state.roomCode = '';
        connectLobby(); show('lobby');
        return;
      }
      paintRejoin();
      if (!state.ws || state.ws.readyState === 3) joinRoom(state.roomCode, null);
    }, 1600);
    /* show the bar straight away, not one tick later */
    paintRejoin();
  }

  /* ---------------- identity, points, share ---------------- */

  function idStore() {
    var cur = null;
    try { cur = JSON.parse(localStorage.getItem('domino.id') || 'null'); } catch (e) {}
    if (cur && cur.name === state.user && cur.code) return cur;
    var alpha = 'ACDEFGHJKLMNPQRSTUVWXYZ23456789';
    var code = '';
    for (var i = 0; i < 6; i++) code += alpha.charAt(Math.floor(Math.random() * alpha.length));
    cur = { name: state.user, code: code, since: Date.now() };
    try { localStorage.setItem('domino.id', JSON.stringify(cur)); } catch (e) {}
    return cur;
  }

  function paintId() {
    var id = idStore();
    var c = $('user-code');
    if (c) c.textContent = '#' + id.code;
  }

  function weekKey(d) {
    var t2 = new Date(d.getTime());
    t2.setHours(0, 0, 0, 0);
    t2.setDate(t2.getDate() + 3 - ((t2.getDay() + 6) % 7));
    var w1 = new Date(t2.getFullYear(), 0, 4);
    return t2.getFullYear() + '-W' + (1 + Math.round(((t2 - w1) / 86400000 - 3 + ((w1.getDay() + 6) % 7)) / 7));
  }

  function pointsStore() {
    var st = null;
    try { st = JSON.parse(localStorage.getItem('domino.points') || 'null'); } catch (e) {}
    var wk = weekKey(new Date());
    if (!st || st.week !== wk) st = { week: wk, total: 0, modes: {}, last: [] };
    if (!st.last) st.last = [];
    if (!st.modes) st.modes = {};
    return st;
  }

  function addPoints(delta, mode) {
    if (!delta) return;
    var st = pointsStore();
    st.total += delta;
    st.modes[mode] = (st.modes[mode] || 0) + delta;
    st.last.unshift({ at: Date.now(), d: delta, m: mode });
    st.last = st.last.slice(0, 8);
    try { localStorage.setItem('domino.points', JSON.stringify(st)); } catch (e) {}
    paintPoints();
  }

  function paintPoints() {
    var b = $('points-badge');
    if (!b) return;
    var st = pointsStore();
    b.textContent = n(st.total);
    b.classList.toggle('zero', !st.total);
  }

  function notePoints(g) {
    if (!g || !g.scores) { state.lastScores = null; return; }
    var prev = state.lastScores;
    var mine = g.scores[state.you] || 0;
    var was = prev ? (prev[state.you] || 0) : 0;
    if (prev) {
      if (mine > was) {
        addPoints((mine - was) * 10, g.mode);
        if (g.phase === 'playing') toast(t('winToast'), false);
      } else if (g.phase === 'roundEnd' && state.lastPhase === 'playing') {
        addPoints(2, g.mode);
      }
    }
    state.lastScores = g.scores.slice();
    state.lastPhase = g.phase;
  }

  function copyText(txt) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt); return true; }
    } catch (e) {}
    try {
      var a = document.createElement('textarea');
      a.value = txt;
      a.style.position = 'fixed';
      a.style.opacity = '0';
      document.body.appendChild(a);
      a.select();
      document.execCommand('copy');
      document.body.removeChild(a);
      return true;
    } catch (e2) { return false; }
  }

  /* ---------------- league night ----------------
     one night a week, a plain points board. The server decides when the night
     is on (Cairo time), so a phone with a wrong clock cannot open it early. */

  var leagueData = null, leagueAt = 0, leagueTimer = null;

  function lgTime(ms) {
    var m = Math.max(0, Math.round(ms / 60000));
    var h = Math.floor(m / 60);
    m = m % 60;
    if (h > 0) return n(h) + ' ' + t('leagueH') + ' ' + n(m) + ' ' + t('leagueM');
    return n(m) + ' ' + t('leagueM');
  }

  function paintLeague() {
    var card = $('league-card');
    if (!card) return;
    var d = leagueData;
    if (!d) { card.classList.add('hidden'); return; }
    card.classList.remove('hidden');
    var st = $('lg-state'), sub = $('lg-sub'), me = $('lg-me');
    var now = Date.now();
    if (st) {
      st.textContent = d.on ? t('leagueLive') : '';
      st.className = 'lg-state' + (d.on ? ' on' : '');
      st.style.display = d.on ? '' : 'none';
    }
    if (sub) {
      sub.textContent = d.on
        ? t('leagueIn') + ' ' + lgTime(d.endsAt - now)
        : t('leagueFriday') + ' · ' + t('leagueIn') + ' ' + lgTime(d.nextAt - now);
    }
    if (me) {
      var line = '';
      if (state.guest) line = t('leagueGuest');
      else if (d.me && d.me.pts) line = t('leaguePts') + ': ' + n(d.me.pts) + ' · ' + t('leagueRank') + ' #' + n(d.me.rank);
      else if (d.on) line = t('leagueEmpty');
      else if (d.top && d.top.length) line = t('leagueLast') + ': ' + d.top[0].name + ' · ' + n(d.top[0].pts) + ' ' + t('leaguePt');
      me.textContent = line;
      me.classList.toggle('hidden', !line);
    }
  }

  function loadLeague(force) {
    if (state.offline || !state.token) return;
    var now = Date.now();
    if (!force && leagueAt && now - leagueAt < 45000) { paintLeague(); return; }
    leagueAt = now;
    api('/league?token=' + encodeURIComponent(state.token)).then(function (r) {
      if (r && r.ok) { leagueData = r; paintLeague(); }
    });
    if (!leagueTimer) leagueTimer = setInterval(paintLeague, 20000);
  }

  function openLeagueBoard() {
    openInfo(t('leagueTitle'), function (body) {
      body.appendChild(el('div', 'fld-sub', t('leagueHow')));
      var d = leagueData || {};
      var top = d.top || [];
      if (!top.length) {
        body.appendChild(el('div', 'admin-empty', t('leagueEmpty')));
      } else {
        var list = el('div', 'lg-list');
        top.forEach(function (r, i) {
          var row = el('div', 'lg-item' + (r.name === state.user ? ' me' : ''));
          row.appendChild(el('span', 'lg-rk', '#' + n(i + 1)));
          row.appendChild(el('span', 'lg-nm', r.name));
          row.appendChild(el('span', 'lg-pt', n(r.pts) + ' ' + t('leaguePt')));
          list.appendChild(row);
        });
        body.appendChild(list);
      }
      if (d.me && d.me.rank && d.me.pts && top.every(function (r) { return r.name !== state.user; })) {
        var mine = el('div', 'lg-item me');
        mine.appendChild(el('span', 'lg-rk', '#' + n(d.me.rank)));
        mine.appendChild(el('span', 'lg-nm', state.user));
        mine.appendChild(el('span', 'lg-pt', n(d.me.pts) + ' ' + t('leaguePt')));
        body.appendChild(mine);
      }
      body.appendChild(btn(t('close'), 'btn gold block', closeInfo));
    });
  }

  function openInfo(title, build) {
    var m = $('info-modal');
    var body = $('info-body');
    if (!m || !body) return;
    clear(body);
    body.appendChild(el('h2', 'info-title', title));
    build(body);
    m.classList.remove('hidden');
  }

  function closeInfo() {
    var m = $('info-modal');
    if (m) m.classList.add('hidden');
  }

  /* كونكان's own rules, in the game's words: the same twelve lines the
     standalone build plays by */
  function openKonkanRules() {
    var ar = state.lang !== 'en';
    var rows = [
      ['٥٤ ورقة', '52 cards + 2 jokers, 2 to 4 players, 7 cards each.'],
      ['الدور', 'Draw from the stock or take the open card, then you must discard one.'],
      ['المجموعة', '3 or 4 cards of the same rank in different suits. No suit twice.'],
      ['السلسلة', '3+ cards of one suit in order. An ace goes before 2 or after K, no wrap.'],
      ['الجوكر', 'Stands for any card. One joker per meld, never an all-joker meld.'],
      ['الإضافة', 'You only lay your own melds; you cannot add to another player\u2019s.'],
      ['القفل', 'After drawing, lay everything but one card and discard it. The closer scores 0.'],
      ['الحساب', 'Closer scores 0. Everyone else counts their hand: A=11 · K/Q/J=10 · 2-10 face value · joker=20.'],
      ['نهاية الماتش', 'Match runs to 101. Whoever passes it ends the match, and the lowest total wins.'],
      ['الكوم خلص', 'If the stock empties the round ends and everyone counts their hand.'],
      ['حماية', 'The round also ends after 80 turns without a close.'],
      ['اللي مكشوف', 'Your laid melds are face up for everyone. Your hand stays hidden.']
    ];
    var arRows = [
      ['٥٤ ورقة', '٥٢ ورقة + ٢ جوكر، من ٢ لـ ٤ لاعبين، و٧ ورقات لكل واحد.'],
      ['الدور', 'تسحب ورقة من الكوم أو تاخد اللي في النص، وبعدها لازم ترمي ورقة. مفيش دور من غير سحب.'],
      ['المجموعة', '٣ أو ٤ ورقات بنفس الرقم وبأشكال مختلفة. مش ينفع نفس الشكل مرتين.'],
      ['السلسلة', '٣ ورقات أو أكتر من نفس الشكل ومتتالية. الآس ينفع قبل ٢ أو بعد K، ومفيش لف.'],
      ['الجوكر', 'بديل لأي ورقة. جوكر واحد بس في المجموعة، ومينفعش مجموعة كلها جوكر.'],
      ['الإضافة', 'مفيش إضافة على مجموعات حد تاني. كل واحد بينزّل مجموعاته بس.'],
      ['القفل', 'بعد ما تسحب، تنزّل كل ورقك ما عدا ورقة واحدة وترميها. صاحب القفل بياخد ٠ نقطة.'],
      ['الحساب', 'اللي يقفل ٠. الباقي بياخدوا مجموع الورق اللي في إيدهم: A=11 · K/Q/J=10 · 2-10 بأرقامهم · جوكر=20.'],
      ['نهاية الماتش', 'الماتش لـ ١٠١. أول ما حد يوصلها الماتش بيخلص، واللي عنده أقل مجموع بيكسب.'],
      ['الكوم خلص', 'لو الكوم خلص، الجولة بتخلص على طول والكل بيعد ورق إيده.'],
      ['حماية', 'الجولة كمان بتخلص لو عدّت ٨٠ دور من غير قفل.'],
      ['اللي مكشوف', 'مجموعاتك اللي نزّلتها مكشوفة للكل. ورق إيدك مش مكشوف لحد.']
    ];
    var use = ar ? arRows : rows;
    openInfo(t('konkanRulesT'), function (body) {
      var box = el('div', 'rules');
      box.appendChild(el('p', 'muted small', ar ? 'دي بالظبط القوانين اللي اللعبة ماشية بيها.' : 'These are the exact rules this game plays by.'));
      use.forEach(function (r) {
        var row = el('div', 'rule-row');
        row.appendChild(el('div', 'rule-h', r[0]));
        row.appendChild(el('div', 'rule-t', r[1]));
        box.appendChild(row);
      });
      body.appendChild(box);
    });
  }

  function openPoints() {
    openInfo(t('pointsTitle'), function (body) {
      var st = pointsStore();
      var id = idStore();
      var big = el('div', 'pt-big');
      big.appendChild(el('span', 'pt-num', n(st.total)));
      big.appendChild(el('span', 'pt-lbl', t('pointsWeek')));
      body.appendChild(big);
      body.appendChild(el('div', 'pt-id', state.user + ' · #' + id.code));
      var g = state.game;
      var names = (g && g.names) || ((state.room && state.room.players) || []).map(function (x) { return x.name; });
      var scores = (g && g.scores) || [];
      if (names.length) {
        body.appendChild(el('div', 'pt-sub', t('pointsRoom')));
        var tbl = el('table', 'res-table');
        names.forEach(function (nm, i) {
          var slot = (g && g.teams) ? g.teamOf[i] : i;
          var tr = el('tr', i === state.you ? 'win' : '');
          tr.appendChild(el('td', null, nm + (i === state.you ? ' (' + t('you') + ')' : '')));
          tr.appendChild(el('td', null, n(scores[slot] || 0) + (g ? ' / ' + n(g.target) : '')));
          tbl.appendChild(tr);
        });
        body.appendChild(tbl);
      }
      if (!st.last.length) body.appendChild(el('div', 'pt-sub', t('pointsNone')));
      else {
        st.last.forEach(function (r) {
          var nm2 = (MODE(r.m) ? modeNameOf(r.m, state.lang) : '');
          body.appendChild(el('div', 'pt-row', '+' + n(r.d) + ' · ' + nm2 + ' · ' + fmtWhen(r.at)));
        });
      }
      body.appendChild(el('div', 'pt-note', t('pointsNote')));
    });
  }

  function roomLink() {
    return location.origin + '/?room=' + encodeURIComponent(state.roomCode || '');
  }

  function openShare() {
    openInfo(t('shareTitle'), function (body) {
      var code = state.roomCode || '';
      body.appendChild(el('div', 'sh-code', code));
      body.appendChild(el('div', 'sh-link', roomLink()));
      var row = el('div', 'sh-row');
      row.appendChild(btn(t('shareWa'), 'btn green block', function () {
        var txt = t('shareInvite') + '\n' + t('room') + ': ' + code + '\n' + roomLink();
        window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank');
      }));
      row.appendChild(btn(t('shareLink'), 'btn gold block', function () {
        copyText(roomLink());
        toast(t('copiedOk'), false);
      }));
      row.appendChild(btn(t('shareCode'), 'btn ghost block', function () {
        copyText(code);
        toast(t('copiedOk'), false);
      }));
      body.appendChild(row);

      /* one tap from here: a friend who is on right now gets a banner with
         this room's code, no copy and paste */
      if (!Social.friends.length) return;
      body.appendChild(el('div', 'sh-fh', t('inviteRoom')));
      var list = el('div', 'sh-flist');
      Social.friends.forEach(function (f) {
        var on = isFriendOn(f);
        var r = el('div', 'sh-frow');
        r.appendChild(avatarEl(f.avatar, f.displayName, 'sm'));
        var nm = el('div', 'sh-fname');
        nm.appendChild(el('div', null, f.displayName));
        nm.appendChild(el('div', 'sh-fstate' + (on ? ' live' : ''), on ? t('onLbl') : t('offLbl')));
        r.appendChild(nm);
        var b = el('button', 'btn gold tiny', t('inviteLbl'));
        b.type = 'button';
        b.addEventListener('click', function () { sendInvite(f.name); b.disabled = true; });
        r.appendChild(b);
        list.appendChild(r);
      });
      body.appendChild(list);
    });
  }

  function startSolo() {
    state.pendingSolo = state.botLevel || 'normal';
    if (!send({ t: 'create', mode: state.mode, private: true })) {
      state.pendingSolo = '';
      toast(t('errConn'), true);
    }
  }

  /* ---------------- sockets ---------------- */

  function wsUrl(roomCode) {
    var proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
    var u = proto + location.host + '/ws?token=' + encodeURIComponent(state.token);
    if (roomCode) u += '&room=' + encodeURIComponent(roomCode);
    return u;
  }

  function closeSocket() {
    if (state.beatTimer) { clearInterval(state.beatTimer); state.beatTimer = 0; }
    if (state.roomsTimer) { clearInterval(state.roomsTimer); state.roomsTimer = 0; }
    if (state.ws) {
      try { state.ws.onmessage = null; state.ws.onclose = null; state.ws.close(); } catch (e) {}
    }
    state.ws = null;
    state.wsKind = '';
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
        state.lastRx = Date.now();
        if (state.beatTimer) clearInterval(state.beatTimer);
        /* a dropped mobile connection does not always fire close, so keep a beat */
        state.beatTimer = setInterval(function () {
          if (!state.ws || state.ws.readyState !== 1) return;
          if (Date.now() - state.lastRx > 26000) {
            if (state.beatTimer) { clearInterval(state.beatTimer); state.beatTimer = 0; }
            var dead = state.ws;
            state.ws = null;
            try { dead.onclose = null; dead.close(); } catch (e) {}
            startRejoin();
            return;
          }
          send({ t: 'ping' });
        }, 10000);
        send({ t: 'hello', create: create || null });
      } else {
        send({ t: 'hello' });
        if (state.pendingAutoSolo) {
          state.pendingAutoSolo = false;
          startSolo();
        }
        if (state.pendingRoom) {
          var pr = state.pendingRoom;
          state.pendingRoom = '';
          send({ t: 'join', code: pr });
        }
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
        /* keep the seat: the server holds it for 20 minutes while a match is running */
        if (!quiet && state.token && state.roomCode && state.screen === 'room') { startRejoin(); return; }
        state.wsKind = '';
        state.room = null; state.game = null; state.chat = [];
        closeSheet();
        if (!quiet) toast(t('errConn'), true);
        if (state.token) { connectLobby(); show('lobby'); }
      }
    };
  }

  var lastDeadTap = 0;
  function send(msg) {
    if (state.ws && state.ws.readyState === 1) {
      state.ws.send(JSON.stringify(msg));
      return true;
    }
    /* nothing reached the server: say it instead of leaving the tap unanswered */
    var now = Date.now();
    if (now - lastDeadTap > 2500) {
      lastDeadTap = now;
      toast(t('tapOffline'), true);
    }
    return false;
  }

  function connectLobby() {
    if (Rec.isActive()) Rec.stop(false);
    stopVoices();
    stopTyping();
    closeActPop();
    state.unread = 0; state.chatAct = ''; state.replyTo = null; state.typing = { all: [], team: [] };
    state.unreadCh = { all: 0, team: 0 }; state.chCount = { all: 0, team: 0 };
    state.chatSeq = 0; state.chatBase = true; state.channel = 'all';
    Voice.leave();
    stopRejoin();
    state.room = null; state.game = null; state.chat = []; state.prevGame = null;
    state.roomCode = ''; state.you = -1; state.lastScores = null; state.lastPhase = '';
    openSocket(null);
  }

  function joinRoom(code, create) {
    state.prevGame = null;
    state.pendingCreate = create || null;
    openSocket(code);
  }

  /* ---------------- messages ---------------- */

  function onMessage(msg) {
    state.lastRx = Date.now();
    switch (msg.t) {
      case 'welcome':
        if (msg.username) { state.user = msg.username; $('user-name').textContent = msg.username; }
        return;
      case 'rooms':
        state.rooms = msg.rooms || [];
        state.roomsLoaded = true;
        renderRooms();
        return;
      case 'room':
        state.pendingCreate = null;
        joinRoom(msg.code, msg.create);
        show('room');
        return;
      case 'kicked':
        if (msg.name === state.user) {
          toast(t('errKicked'), true);
          leaveRoom();
        } else {
          toast((msg.name || '') + ' ' + t('sysKick'));
        }
        return;
      case 'renamed':
        if (state.user === msg.from) {
          state.user = msg.to;
          if ($('user-name')) $('user-name').textContent = msg.to;
        }
        return;
      case 'joined':
        state.roomCode = msg.code;
        if (state.you < 0) { state.chat = []; state.chatCount = 0; }
        stopRejoin();
        if (msg.rejoin) { toast(t('rejoinOk'), false); }
        if (state.pendingSolo) {
          var lv = state.pendingSolo;
          state.pendingSolo = '';
          send({ t: 'solo', level: lv });
        }
        return;
      case 'state':
        state.room = msg.room;
        state.you = (typeof msg.you === 'number') ? msg.you : -1;
        state.game = msg.game || null;
        /* the round's anchor tile comes from the room, so a reload lays the
           same table out again instead of guessing */
        state.seedId = msg.seedId || null;
        state.gameId = msg.gameId || state.gameId || 'domino';
        if (state.game && state.roomCode && state.anGame !== state.roomCode + '|' + state.gameId) {
          state.anGame = state.roomCode + '|' + state.gameId;
          track('match-start', { user: state.user, game: state.gameId });
        }
        state.chat = msg.chat || [];
        state.typing = normTyping(msg.typing);
        state.voiceMode = msg.voiceMode || 'p2p';
        if (!modeHasTeams() && state.channel === 'team') state.channel = 'all';
        handleSounds(state.game);
        notePoints(state.game);
        renderRoom();
        Voice.sync();
        sendAck();
        return;
      case 'typing':
        state.typing = normTyping(msg.ch);
        renderTyping();
        return;
      case 'rtc':
        Voice.signal(msg.from, msg.kind, msg.data);
        return;
      case 'vframe':
        Voice.frame(msg.from, msg.data);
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
    renderGameTabs();
    var grid = $('mode-grid');
    if (!grid) return;
    clear(grid);
    var g = gameDef(gameSel);
    if ($('mh-name')) $('mh-name').textContent = state.lang === 'en' ? g.en : g.ar;
    if ($('hq-game')) $('hq-game').textContent = state.lang === 'en' ? g.en : g.ar;
    if ($('mh-pill')) { $('mh-pill').textContent = ''; $('mh-pill').classList.add('hidden'); }
    g.modes.forEach(function (id) {
      var meta = modeMeta(id);
      if (!meta) return;
      var card = el('button', 'mode-card');
      card.type = 'button';
      var top = el('div', 'mc-top');
      var icon = el('span', 'mc-icon');
      icon.innerHTML = meta.icon || '';
      top.appendChild(icon);
      top.appendChild(el('span', 'mc-badge', meta.badge));
      card.appendChild(top);
      card.appendChild(el('div', 'mc-title', meta.name));
      card.appendChild(el('div', 'mc-desc', meta.desc));
      card.appendChild(el('div', 'mc-link', t('enterLobby')));
      card.addEventListener('click', function () {
        state.gameId = g.id;
        state.mode = id;
        show('lobby');
        renderLobby();
      });
      grid.appendChild(card);
    });
    loadLeague(false);
  }

  /* ---------------- lobby ---------------- */

  function renderLobby() {
    if (!state.room && state.screen !== 'lobby') return;
    var id = state.mode;
    var mm = modeMeta(id);
    $('lobby-mode').textContent = mm ? (mm.name + ' · ' + mm.badge) : modeNameOf(id, state.lang);
    $('lobby-mode-desc').textContent = modeDescOf(id, state.lang);
    renderRooms();
  }

  function renderRooms() {
    var list = $('rooms-list');
    if (!list) return;
    clear(list);
    var count = $('rooms-count');
    if (!state.roomsLoaded) {
      if (count) count.textContent = '—';
      var sk = el('div', 'rooms-loading');
      for (var i = 0; i < 2; i++) sk.appendChild(el('div', 'sk-row'));
      list.appendChild(sk);
      return;
    }
    var rooms = (state.rooms || []).filter(function (r) { return r.mode === state.mode; });
    if (count) count.textContent = n(rooms.length);
    if (!rooms.length) {
      var empty = el('div', 'empty-state');
      empty.innerHTML = '<svg class="i"><use href="#i-dice"/></svg>';
      empty.appendChild(el('div', 'es-title', t('noRooms')));
      var cta = el('button', 'btn ghost tiny', t('publicRoom'));
      cta.type = 'button';
      cta.addEventListener('click', function () {
        var b = $('btn-create-public');
        if (b) b.click();
      });
      empty.appendChild(cta);
      list.appendChild(empty);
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
      if (r.online && r.online.length) {
        var pr = el('div', 'rr-online');
        r.online.forEach(function (o) {
          var chip = el('span', 'rr-on' + (o.on ? ' live' : ''));
          chip.appendChild(el('i', 'podot'));
          chip.appendChild(el('span', null, o.name));
          pr.appendChild(chip);
        });
        info.appendChild(pr);
      }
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
      if (k === 'play' || k === 'meld' || k === 'discard') Sound.play('place');
      else if (k === 'draw') Sound.play('draw');
      else if (k === 'pass') Sound.play('pass');
    }
    /* a round that ends the whole match is the win fanfare's moment: playing
       the round triad there as well stacked two melodies on one beat */
    if (g.phase === 'roundEnd' && prev.phase === 'playing') {
      Sound.play('round');
    }
    if (g.phase === 'playing' && g.turn === state.you && prev.turn !== state.you) {
      Sound.play('turn');
    }
    if (g.phase === 'matchEnd' && prev.phase !== 'matchEnd') {
      var won = g.matchWinner !== null && g.matchWinner !== undefined && g.matchWinner === (g.teams ? g.teamOf[state.you] : state.you);
      Sound.play(won ? 'win' : 'round');
      /* a round against the computer never reaches the server's match route, so
         the client reports the finish itself: once per room and game */
      var anyBot = !!(state.room && state.room.players && state.room.players.some(function (p) { return p.isBot; }));
      var endTag = state.roomCode + '|' + state.gameId + '|end';
      if (anyBot && state.roomCode && !state.offline && state.anEnd !== endTag) {
        state.anEnd = endTag;
        track('match-end', { user: state.user, game: state.gameId });
      }
      /* the room writes the result to the account; read it back once it lands */
      setTimeout(function () { if (state.token) socialLoad(); }, 900);
    }
  }

  function syncBotCtl() {
    var src = $('bot-level'), ctl = $('bot-level-ctl'), lbl = $('bot-level-lbl'), menu = $('bot-level-menu');
    if (!src || !ctl) return;
    ctl.classList.toggle('hidden', src.classList.contains('hidden'));
    var opt = src.options[src.selectedIndex];
    if (lbl) lbl.textContent = opt ? opt.textContent : '';
    if (!menu) return;
    clear(menu);
    Array.prototype.forEach.call(src.options, function (o) {
      var on = o.value === src.value;
      var it = el('button', 'bot-ctl-item' + (on ? ' on' : ''), o.textContent);
      it.type = 'button';
      it.setAttribute('role', 'option');
      it.setAttribute('aria-selected', on ? 'true' : 'false');
      it.addEventListener('click', function () {
        src.value = o.value;
        src.dispatchEvent(new Event('change', { bubbles: true }));
        menu.classList.add('hidden');
        var b = $('bot-level-btn');
        if (b) b.setAttribute('aria-expanded', 'false');
        syncBotCtl();
      });
      menu.appendChild(it);
    });
  }

  function renderRoom() {
    if (state.screen !== 'room') return;
    var room = state.room;
    if (!room) return;
    $('room-code').textContent = room.code || '------';
    $('room-type').textContent = room.isPrivate ? t('privateTag') : t('publicTag');
    var host = room.host === state.user;
    $('btn-addbot').classList.toggle('hidden', !(host && room.phase === 'lobby' && room.players.length < room.capacity));
    var bl = $('bot-level');
    if (bl) {
      var hasBots = room.players.some(function (p) { return p.isBot; });
      bl.classList.toggle('hidden', !(host && (room.phase === 'lobby' || hasBots)));
      if (room.botLevel && bl.value !== room.botLevel) bl.value = room.botLevel;
    }
    syncBotCtl();
    var bsh = $('btn-share');
    if (bsh) bsh.classList.toggle('hidden', !state.roomCode);
    renderPlayers();
    renderScoreBar();
    renderReveal();
    var gid = gameOfMode((room && room.mode) || state.mode) || state.gameId || 'domino';
    state.gameId = gid;
    var scr = $('screen-room');
    if (scr) scr.setAttribute('data-game', gid);
    var rulesBtn = $('btn-rules');
    if (rulesBtn) rulesBtn.classList.toggle('hidden', gid !== 'konkan');
    var table = $('game-table');
    if (gid !== 'domino') {
      var bar = $('status-bar');
      var inLobby = room.phase === 'lobby' || !state.game;
      if (inLobby) { renderStatus(); } else if (bar) { clear(bar); bar.className = 'status-bar hidden'; }
      if (table) {
        table.classList.remove('hidden');
        var ctx = {
          view: inLobby ? (previewView(gid, room.mode, room) || state.game) : state.game,
          room: room, you: state.you, lang: state.lang,
          send: send, host: room.host === state.user, render: renderRoom, t: t
        };
        if (gid === 'tawla' && window.TawlaUI) window.TawlaUI.render(ctx);
        else if (gid === 'skru' && window.SkruUI) window.SkruUI.render(ctx);
        else if (gid === 'konkan' && window.KonkanUI) window.KonkanUI.render(ctx);
      }
    } else {
      if (table) table.classList.add('hidden');
      var bar2 = $('status-bar');
      if (bar2) bar2.classList.remove('hidden');
      renderStatus();
      renderBoard();
      renderHand();
    }
    renderWaiting();
    renderChat();
    maybeSheet();
  }

  /* the room while it fills up: the real table stays on screen, this sits over
     the top of it with the seats, the code and the start button */
  function renderWaiting() {
    var col = document.querySelector('#screen-room .play-col');
    var room = state.room;
    if (!col) return;
    var old = $('wait-panel');
    var scr = $('screen-room');
    if (!room || room.phase !== 'lobby') {
      if (old && old.parentNode) old.parentNode.removeChild(old);
      if (scr) scr.classList.remove('waiting');
      return;
    }
    if (scr) scr.classList.add('waiting');
    var host = room.host === state.user;
    var cap = room.capacity || capOf(room.mode);
    var have = room.players.length;
    var panel = el('div', 'wait-panel');
    panel.id = 'wait-panel';

    var top = el('div', 'wp-top');
    var codeBox = el('button', 'wp-code');
    codeBox.type = 'button';
    codeBox.title = t('copy');
    codeBox.appendChild(el('span', 'wp-code-lbl', t('room')));
    codeBox.appendChild(el('span', 'wp-code-val', room.code || '------'));
    codeBox.addEventListener('click', copyCode);
    top.appendChild(codeBox);
    var shareBtn = el('button', 'btn ghost tiny wp-share', t('shareTitle'));
    shareBtn.type = 'button';
    shareBtn.addEventListener('click', function () { var b = $('btn-share'); if (b) b.click(); });
    top.appendChild(shareBtn);
    panel.appendChild(top);

    var seats = el('div', 'wp-seats wp-n' + Math.min(cap, 6));
    for (var i = 0; i < cap; i++) {
      var p = room.players[i];
      var seat = el('div', 'wp-seat' + (p ? ' taken' : ' empty') + (i === state.you ? ' me' : ''));
      if (p) {
        seat.appendChild(el('span', 'wp-av', (p.name || '?').slice(0, 1).toUpperCase()));
        var info = el('span', 'wp-info');
        info.appendChild(el('span', 'wp-name', p.name + (i === state.you ? ' (' + t('you') + ')' : '')));
        info.appendChild(el('span', 'wp-tag', p.isBot ? t('bot') : (p.connected === false ? t('presenceOff') : t('presenceOn'))));
        seat.appendChild(info);
      } else {
        seat.appendChild(el('span', 'wp-av wp-av-empty', '+'));
        var ei = el('span', 'wp-info');
        ei.appendChild(el('span', 'wp-name', t('seatEmpty')));
        ei.appendChild(el('span', 'wp-tag', host ? t('seatBotHint') : t('seatWaitHint')));
        seat.appendChild(ei);
        if (host) {
          seat.classList.add('can-add');
          seat.addEventListener('click', function () { send({ t: 'addBot' }); });
        }
      }
      seats.appendChild(seat);
    }
    panel.appendChild(seats);

    var foot = el('div', 'wp-foot');
    foot.appendChild(el('span', 'wp-state', have >= cap
      ? t('roomReady') + ' · ' + n(have) + '/' + n(cap)
      : (state.lang === 'en' ? t('waiting') + ' · ' + n(have) + '/' + n(cap) : t('waiting') + ' ' + arCount(cap - have, 'player'))));
    if (have >= cap) {
      if (host) {
        var st = el('button', 'btn gold wp-start', t('start'));
        st.type = 'button';
        st.addEventListener('click', function () { send({ t: 'start' }); });
        foot.appendChild(st);
      } else {
        foot.appendChild(el('span', 'wp-note', t('waitHostStart')));
      }
    } else {
      foot.appendChild(el('span', 'wp-note', host ? t('waitShare') : t('waitHostStart')));
    }
    panel.appendChild(foot);

    if (old && old.parentNode) old.parentNode.replaceChild(panel, old);
    else {
      var bar = $('status-bar');
      if (bar && bar.parentNode === col) col.insertBefore(panel, bar.nextSibling);
      else col.insertBefore(panel, col.firstChild);
    }
    /* the strip below it would repeat the same count */
    var sb = $('status-bar');
    if (sb) { clear(sb); sb.className = 'status-bar hidden'; }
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

  function scoreOf(g, i) {
    if (!g) return 0;
    if (g.scores) { var v = g.teams ? g.scores[g.teamOf[i]] : g.scores[i]; if (v !== undefined) return v; }
    if (g.score) return g.score[i] || 0;
    if (g.totals) return g.totals[i] || 0;
    return 0;
  }

  /* the score bar: one track per player and the round pill */
  function renderScoreBar() {
    var row = $('players-row');
    var room = state.room, g = state.game;
    if (!row || !room) return;
    var bar = $('score-bar');
    if (!bar) { bar = el('div', 'score-bar'); bar.id = 'score-bar'; row.parentNode.insertBefore(bar, row.nextSibling); }
    clear(bar);
    if (!g) { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    var target = g.target || 0;
    var tracks = el('div', 'sb-tracks');
    room.players.forEach(function (p, i) {
      var sc = scoreOf(g, i);
      var pct = target ? Math.max(2, Math.min(100, Math.round(sc / target * 100))) : 0;
      var line = el('div', 'sb-track');
      line.appendChild(el('span', 'sb-name', p.name));
      var rail = el('div', 'sb-rail');
      var fill = el('i', 'sb-fill');
      fill.style.width = pct + '%';
      rail.appendChild(fill);
      line.appendChild(rail);
      var val = el('span', 'sb-val');
      var bdi = document.createElement('bdi');
      bdi.setAttribute('dir', 'ltr');
      bdi.textContent = n(sc) + (target ? '/' + n(target) : '');
      val.appendChild(bdi);
      line.appendChild(val);
      tracks.appendChild(line);
    });
    bar.appendChild(tracks);
    if (g.round) bar.appendChild(el('span', 'sb-round', (state.lang === 'en' ? 'Game ' : 'جولة ') + n(g.round)));
  }

  /* end of a round: every hand open, with the pips it still holds — the
     reckoning a table does out loud before the next round */
  function pipsOf(hand) {
    var s = 0;
    (hand || []).forEach(function (t) { s += (t.a || 0) + (t.b || 0); });
    return s;
  }

  function renderReveal() {
    var g = state.game;
    var col = document.querySelector('#screen-room .play-col');
    if (!col) return;
    var panel = $('reveal-panel');
    var show = !!(g && g.reveal && g.reveal.length && g.phase !== 'playing');
    var pc = document.querySelector('#screen-room .play-col');
    if (pc) pc.classList.toggle('revealing', show);
    if (!show) { if (panel) panel.remove(); return; }
    if (!panel) {
      panel = el('div', 'reveal-panel');
      panel.id = 'reveal-panel';
      var handPanel = document.querySelector('.hand-panel');
      col.insertBefore(panel, handPanel || null);
    }
    clear(panel);
    var en = state.lang === 'en';
    var rr = g.roundResult || null;
    panel.appendChild(el('h3', 'rv-title', en ? 'Points left on the table' : 'كشف النقاط المتبقية'));

    var winSeats = {};
    if (rr && rr.winner !== null && rr.winner !== undefined) {
      if (g.teams && g.teamOf) {
        for (var wi = 0; wi < g.reveal.length; wi++) if (g.teamOf[wi] === rr.winner) winSeats[wi] = 1;
      } else winSeats[rr.winner] = 1;
    }

    var grid = el('div', 'rv-grid');
    g.reveal.forEach(function (s, i) {
      var card = el('div', 'rv-card' + (winSeats[i] ? ' win' : ''));
      var head = el('div', 'rv-head');
      head.appendChild(el('span', 'rv-name', s.name + (i === state.you ? ' (' + t('you') + ')' : '')));
      head.appendChild(el('span', 'rv-pts', arCount(pipsOf(s.hand), 'point')));
      card.appendChild(head);
      var tiles = el('div', 'rv-tiles');
      (s.hand || []).forEach(function (tile) { tiles.appendChild(tileEl(tile, false)); });
      if (!s.hand || !s.hand.length) tiles.appendChild(el('span', 'rv-none', en ? 'no tiles left' : 'خلص ورقه'));
      card.appendChild(tiles);
      grid.appendChild(card);
    });
    panel.appendChild(grid);

    if (rr) {
      /* every number sits in its own isolated span: mixed Arabic names and
         scores in one string reorder the digits */
      var sum = el('div', 'rv-sum');
      var win = el('span', 'rv-win');
      if (rr.winner === null || rr.winner === undefined) {
        win.appendChild(document.createTextNode(en ? 'Round closed, no winner' : 'الجولة اتقفلت ومحدش كسب'));
      } else {
        win.appendChild(document.createTextNode(en ? 'Round to ' : 'الجولة لـ '));
        win.appendChild(el('b', 'rv-win-name', rr.winnerLabel));
        win.appendChild(el('b', 'rv-gain', '+' + n(rr.points || 0)));
        win.appendChild(document.createTextNode(' ' + t('points')));
      }
      sum.appendChild(win);
      var mt = el('span', 'rv-match');
      mt.appendChild(document.createTextNode(en ? 'Match' : 'الماتش'));
      var slots = g.teams ? (en ? ['Team A', 'Team B'] : ['الفريق أ', 'الفريق ب']) : (g.names || []);
      slots.forEach(function (nm, i) {
        var chip = el('span', 'rv-mchip');
        chip.appendChild(el('span', 'rv-mname', nm));
        chip.appendChild(el('b', 'rv-mscore', n((g.scores || [])[i] || 0)));
        mt.appendChild(chip);
      });
      if (g.target) mt.appendChild(el('span', 'rv-mtarget', (en ? 'to ' : 'لحد ') + n(g.target)));
      sum.appendChild(mt);
      panel.appendChild(sum);
    }
  }

  /* a round is live while the engine is taking moves: domino says "playing",
     كونكان says "draw" or "discard" */
  function gLive(g) {
    if (!g) return false;
    return g.phase === 'playing' || g.phase === 'draw' || g.phase === 'discard';
  }

  function askKick(name) {
    openInfo(t('kickTitle'), function (body) {
      body.appendChild(el('div', 'fld-sub', t('kickSub')));
      body.appendChild(btn(t('kickYes'), 'btn danger block', function () {
        send({ t: 'kick', name: name });
        closeInfo();
      }));
    });
  }

  function renderPlayers() {
    var row = $('players-row');
    clear(row);
    var room = state.room, g = state.game;
    if (!room) return;
    var leadIdx = -1, best = -1;
    room.players.forEach(function (p, i) { var sc = scoreOf(g, i); if (sc > best) { best = sc; leadIdx = i; } });
    room.players.forEach(function (p, i) {
      var item = el('div', 'player' + (gLive(g) && g.turn === i ? ' turn' : '') +
        (Voice.speaking(p.name) ? ' speaking' : ''));
      item.setAttribute('data-name', p.name);
      item.appendChild(el('span', 'av', (p.name || '?').slice(0, 1).toUpperCase()));
      var col = el('span', 'pcol');
      var nameRow = el('span', 'pname');
      if (!p.isBot) {
        var on = p.connected !== false;
        if (!on) item.classList.add('off');
        var dot = el('span', 'pdot ' + (on ? 'on' : 'off'));
        dot.title = on ? t('presenceOn') : t('presenceOff');
        nameRow.appendChild(dot);
      }
      if (i === leadIdx && best > 0) nameRow.appendChild(crownEl());
      nameRow.appendChild(el('span', 'ptxt', p.name + (i === state.you ? ' (' + t('you') + ')' : '')));
      if (p.isAdmin) nameRow.appendChild(el('span', 'abadge', t('adminBadge')));
      col.appendChild(nameRow);
      /* the clan rides on its own line: the seat strip is too narrow to hold a
         name and a tag side by side without cutting the name */
      if (p.clan) col.appendChild(el('span', 'clanline', p.clan));
      var sc = 0;
      if (g && g.score) sc = g.score[i] || 0;
      else if (g && g.totals) sc = g.totals[i] || 0;
      else if (g && g.scores) {
        var v = g.teams ? g.scores[g.teamOf[i]] : g.scores[i];
        if (v !== undefined) sc = v;
      }
      col.appendChild(el('span', 'pscore', arCount(sc, 'point')));
      if (!p.isBot && p.connected === false) nameRow.appendChild(el('span', 'away-tag', t('kickAway')));
      item.appendChild(col);
      /* the host can free a seat: anyone before the match, a dead seat any time */
      if (room.host === state.user && !p.isBot && p.name !== state.user &&
          (room.phase === 'lobby' || p.connected === false)) {
        var kx = el('button', 'kickx room-kick', '×');
        kx.type = 'button';
        kx.title = t('kickYes');
        kx.addEventListener('click', function (ev) {
          ev.stopPropagation();
          askKick(p.name);
        });
        item.appendChild(kx);
      }
      row.appendChild(item);
    });
    row.appendChild(el('span', 'mode-chip', modeNameOf(room.mode, state.lang)));
  }

  function renderStatus() {
    var bar = $('status-bar');
    clear(bar);
    bar.className = 'status-bar';
    var room = state.room, g = state.game;
    if (!room) return;

    if (room.phase === 'lobby' || !g) {
      var full = room.players.length >= room.capacity;
      bar.appendChild(el('span', null, full
        ? t('roomReady') + ' (' + n(room.players.length) + '/' + n(room.capacity) + ')'
        : (state.lang === 'en'
            ? t('waiting') + ' (' + n(room.players.length) + '/' + n(room.capacity) + ')'
            : t('waiting') + ' ' + arCount(room.capacity - room.players.length, 'player'))));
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
            bar.appendChild(btn(t('draw'), 'gold', function () { act('draw'); }));
          } else {
            bar.appendChild(btn(t('pass'), 'gold', function () { act('pass'); }));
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
        bar.appendChild(btn(t('newRoom'), 'gold', function () { act('restart'); }));
      }
      return;
    }

    bar.appendChild(el('span', null, t('roundEnd')));
    bar.appendChild(btn(t('nextRound'), 'gold', function () { act('next'); }));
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
    if (!has) {
      /* before the first tile the felt still owns the screen: without this the
         row would shrink to the height of its own placeholder line */
      var bEl = $('board');
      if (bEl) {
        /* the felt is capped, the hand gets the rest, with or without a chain */
        if (window.innerWidth <= 760) bEl.style.height = Math.round(window.innerHeight * 0.6) + 'px';
        else bEl.style.removeProperty('height');
      }
      updateBoardChrome();
      return;
    }

    var geo = layoutChain();
    if (!geo) { updateBoardChrome(); return; }

    /* the two open values sit on the chain's real ends, not in the corners */
    var place = function (node, p) {
      var boardEl = $('board');
      var bx = boardEl.getBoundingClientRect();
      var pr = geo.path.getBoundingClientRect();
      var px = pr.left - bx.left + (p.x - geo.bb.minX) * geo.k;
      var py = pr.top - bx.top + (p.y - geo.bb.minY) * geo.k;
      /* it rides the end of the chain, but it is never allowed to fall off the
         felt: a badge that is half outside the board reads as broken */
      /* a badge marks the open end: it sits on the end tile's own edge, pulled
         just inside it, so it never straddles the edge */
      if (node.classList.contains('end-badge') && p && p.tile) {
        var d = p.tile.dir;
        var u = d === 0 ? [1, 0] : d === 1 ? [0, 1] : d === 2 ? [-1, 0] : d === 3 ? [0, -1] : null;
        if (u) { px -= u[0] * 15; py -= u[1] * 15; }
      }
      var rad = node.classList.contains('endpick') ? 26 : 17;
      px = Math.min(Math.max(px, rad), boardEl.clientWidth - rad);
      py = Math.min(Math.max(py, rad), boardEl.clientHeight - rad);
      node.style.left = px.toFixed(1) + 'px';
      node.style.top = py.toFixed(1) + 'px';
      node.style.right = 'auto';
      /* the point is the badge's centre, not its corner */
      node.style.transform = 'translate(-50%, -50%)';
      ends.appendChild(node);
    };

    if (g.leftEnd !== null && g.leftEnd !== undefined) {
      place(el('span', 'end-badge l', n(g.leftEnd)), geo.ends.a);
    }
    if (g.rightEnd !== null && g.rightEnd !== undefined) {
      place(el('span', 'end-badge r', n(g.rightEnd)), geo.ends.b);
    }

    if (state.selected) {
      var info = endsOf(state.selected);
      if (info.length > 1) {
        ['left', 'right'].forEach(function (side) {
          var b = el('button', 'endpick ' + (side === 'left' ? 'l' : 'r'), side === 'left' ? '←' : '→');
          b.type = 'button';
          b.title = side;
          b.addEventListener('click', function () { playTile(state.selected, side); });
          place(b, side === 'left' ? geo.ends.a : geo.ends.b);
        });
      }
    }
    updateBoardChrome();
  }

  /* The chain is laid out as one connected path, the way a real table fills:
     a tile lies along the line of play, a double lies across it, and that is
     where the line turns. When a row runs out of table the path bends down and
     carries on the other way instead of breaking into rows. The whole path is
     then scaled to whatever room the table has, and only pans when scaling any
     further would make the pips unreadable. */
  var CH_L = 56, CH_T = 30, CH_GAP = 3, CH_MIN = 0.6, CH_MAX = 1.35;

  function chUnit(d) { return d === 0 ? [1, 0] : d === 1 ? [0, 1] : d === 2 ? [-1, 0] : [0, -1]; }

  /* one arm of the chain, walking away from the tile that started the round.
     step +1 walks to the right of the seed, -1 to its left. A tile lies along
     the line of play; a double lies across it, and that is where the line
     turns. When a row runs out of table the arm bends the same way a double
     bends it, one tile length down, so the rows never sit on top of each
     other. Every tile is placed from the centre of the one before it, which
     is what keeps the corners joined. */
  function chainArm(chain, from, step, seed, maxW, maxH, occ) {
    var base = step > 0 ? 0 : 180;
    var lim = maxW * 0.46;          /* how far out this arm may reach */
    /* the two arms take opposite sides of the seed row: the one growing to the
       right fills downward, the one growing left fills upward, so they can
       never fight for the same rows */
    var vdown = step > 0 ? 1 : 3;
    var vlim = maxH * 0.55;         /* and how far it may run that way */
    var sdbl = seed.tile.a === seed.tile.b;
    var fwd = step > 0 ? 0 : 2;
    var rev = step > 0 ? 2 : 0;
    var prev = { cx: 0, cy: 0, dir: fwd, hdir: fwd, along: sdbl ? CH_T : CH_L, cross: sdbl ? CH_L : CH_T };
    var out = [];

    function mk(p, ndir, cross) {
      var u = chUnit(ndir);
      var turned = ndir !== p.dir;
      var along = cross ? CH_T : CH_L;
      var gapTo = (turned ? p.cross / 2 : p.along / 2) + CH_GAP + along / 2;
      var cx = p.cx + u[0] * gapTo, cy = p.cy + u[1] * gapTo;
      var da = ndir === 0 ? 0 : ndir === 1 ? 90 : ndir === 2 ? 180 : 270;
      var ang = (da + base + (cross ? 90 : 0)) % 360;
      return {
        ang: ang, cx: cx, cy: cy, dir: ndir, cross: cross,
        w: (ang % 180 === 0) ? CH_L : CH_T,
        h: (ang % 180 === 0) ? CH_T : CH_L
      };
    }
    /* a tile may never be laid on top of one that is already down */
    function hits(b) {
      for (var j = 0; j < occ.length; j++) {
        var o = occ[j];
        var ox = Math.min(b.cx + b.w / 2, o.cx + o.w / 2) - Math.max(b.cx - b.w / 2, o.cx - o.w / 2);
        var oy = Math.min(b.cy + b.h / 2, o.cy + o.h / 2) - Math.max(b.cy - b.h / 2, o.cy - o.h / 2);
        if (ox > 0.5 && oy > 0.5) return true;
      }
      return false;
    }
    /* and the arm has to stay on the felt it was given, and off the tile the
       round started on */
    function roomy(p, ndir) {
      var u = chUnit(ndir);
      var reach = p.along / 2 + CH_GAP + CH_L / 2;
      if (ndir === 0 || ndir === 2) return Math.abs(p.cx + u[0] * reach) + CH_L / 2 <= lim;
      var next = p.cy + u[1] * reach;
      return ndir === vdown ? (vdown === 1 ? next <= vlim : next >= -vlim) : (vdown === 1 ? next >= -vlim : next <= vlim);
    }
    for (var i = from; step > 0 ? i < chain.length : i >= 0; i += step) {
      var t = chain[i], dbl = t.a === t.b;
      /* carry on in line first; if the table or another tile says no, bend
         down, and only then try the other way */
      /* in line first; at the edge of the table bend down, and one row lower
         carry on the other way, the way a table really fills up */
      var dirs = (prev.dir === 0 || prev.dir === 2)
        ? [prev.dir, vdown, vdown === 1 ? 3 : 1]
        : [rev, prev.dir, fwd, prev.dir === 1 ? 3 : 1];
      var pick = null, clean = null, first = null;
      for (var q = 0; q < dirs.length; q++) {
        var nd = dirs[q];
        var cross = dbl || nd !== prev.dir;
        var b = mk(prev, nd, cross);
        if (!first) first = b;
        if (hits(b)) continue;
        if (!clean) clean = b;
        if (roomy(prev, nd)) { pick = b; break; }
      }
      /* a tile is never laid on top of another: if no direction is both roomy
         and clear, take one that is at least clear */
      if (!pick) pick = clean || first;
      pick.i = i;
      pick.tile = t;
      out.push(pick);
      occ.push(pick);
      prev = {
        cx: pick.cx, cy: pick.cy, dir: pick.dir,
        hdir: (pick.dir === 0 || pick.dir === 2) ? pick.dir : prev.hdir,
        along: pick.cross ? CH_T : CH_L, cross: pick.cross ? CH_L : CH_T
      };
    }
    return out;
  }

  /* the whole chain: the tile that started the round sits in the middle and the
     two arms run out of it, left and right, the way a table fills up */
  function chainPath(chain, seedIdx, maxW, maxH) {
    if (!chain.length) return [];
    var seed = chain[seedIdx] || chain[0];
    var sdbl = seed.a === seed.b;
    var mid = {
      i: seedIdx, tile: seed, ang: sdbl ? 90 : 0, cx: 0, cy: 0,
      w: sdbl ? CH_T : CH_L, h: sdbl ? CH_L : CH_T
    };
    var occ = [mid];
    var right = chainArm(chain, seedIdx + 1, 1, mid, maxW, maxH, occ);
    var left = chainArm(chain, seedIdx - 1, -1, mid, maxW, maxH, occ);
    return { all: [mid].concat(right).concat(left), first: left.length ? left[left.length - 1] : mid, last: right.length ? right[right.length - 1] : mid };
  }

  function chainBounds(boxes) {
    var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    boxes.forEach(function (b) {
      if (b.cx - b.w / 2 < minX) minX = b.cx - b.w / 2;
      if (b.cy - b.h / 2 < minY) minY = b.cy - b.h / 2;
      if (b.cx + b.w / 2 > maxX) maxX = b.cx + b.w / 2;
      if (b.cy + b.h / 2 > maxY) maxY = b.cy + b.h / 2;
    });
    return { minX: minX, minY: minY, w: Math.max(1, maxX - minX), h: Math.max(1, maxY - minY) };
  }

  /* a point just past the tile on its own axis, so the value badge clears it */
  function chainEndPoint(b, sign) {
    /* a badge marks an open end, so it sits on that end: the middle of the end
       tile's own outer edge, straight along the line the arm was laid in. It
       never floats off the tile and never drifts sideways. */
    var d = (b.dir === undefined || b.dir === null) ? (sign > 0 ? 0 : 2) : b.dir;
    var u = chUnit(d);
    var ext = (u[0] !== 0 ? b.w : b.h) / 2;
    return { x: b.cx + u[0] * ext, y: b.cy + u[1] * ext, tile: b };
  }

  /* which tile started the round: the first state that carries a chain carries
     exactly one tile, and that tile is the seed the table grows out of */
  function noteChainSeed(g) {
    if (!g || !g.chain) { state.seedId = null; return; }
    if (state.seedId) {
      for (var k = 0; k < g.chain.length; k++) if (g.chain[k].id === state.seedId) return;
    }
    if (g.chain.length === 1) { state.seedId = g.chain[0].id; return; }
    if (state.seedId) {
      var found = false;
      for (var i = 0; i < g.chain.length; i++) if (g.chain[i].id === state.seedId) { found = true; break; }
      if (!found) state.seedId = null;
    }
  }

  function layoutChain() {
    var box = $('chain'), boardEl = $('board'), g = state.game;
    if (!box || !boardEl) return null;
    var phone0 = window.innerWidth <= 760;
    var colEl0 = document.querySelector('#screen-room .play-col');
    var colH0 = colEl0 && colEl0.clientHeight ? colEl0.clientHeight : 520;
    if (!g || !g.chain || !g.chain.length) {
      /* nothing down yet: the felt owns the screen instead of collapsing to the
         height of its own placeholder line */
      boardEl.style.removeProperty('height');
      return null;
    }
    noteChainSeed(g);
    /* the two open values ride just past the chain's ends, so the felt keeps
       room for them and the table is scaled to what is actually left */
    var phone = window.innerWidth <= 760;
    /* on a phone the felt is cut to the chain: a little air at the top, and a
       band at the bottom for the chat button so nothing ever lands on it */
    /* the badge overhangs the end tile by half its own width, so the felt
       keeps that much extra above the chain and above the chat button */
    var topPad = phone ? 26 : 0, botPad = phone ? 74 : 0;
    var availW = Math.max(90, boardEl.clientWidth - (phone ? 56 : 72));
    var availH = Math.max(70, boardEl.clientHeight - 84);
    var seedIdx = 0;
    if (state.seedId) {
      for (var si = 0; si < g.chain.length; si++) if (g.chain[si].id === state.seedId) { seedIdx = si; break; }
    } else {
      seedIdx = Math.floor(g.chain.length / 2);
    }
    var colEl = document.querySelector('#screen-room .play-col');
    var colH = colEl && colEl.clientHeight ? colEl.clientHeight : 520;
    /* the felt may grow, but never so far that the hand loses its row: the
       ceiling leaves the hand its head and one row of tiles */
    /* the hand hugs its row and the felt keeps everything else: no cap and no
       stretch on either one. The felt is measured from what is actually left
       under the hand, so a tall screen is a table with air around it. */
    var feltH = 0;
    if (phone) {
      var hp = document.querySelector('#screen-room .hand-panel');
      var top0 = boardEl.getBoundingClientRect().top;
      var handH = hp ? hp.offsetHeight : 0;
      feltH = Math.max(160, Math.round(window.innerHeight - top0 - handH - 10));
      boardEl.style.height = feltH + 'px';
    }
    var vBudget = phone ? Math.max(120, feltH - topPad - botPad) : availH;
    var path0 = chainPath(g.chain, seedIdx, availW, vBudget);
    var boxes = path0.all;
    var bb = chainBounds(boxes);
    /* the hand hugs its row and the felt keeps everything else, so the chain
       scales up into the room it has: a short chain reads as a real table, a
       long one still snakes and stays readable */
    var k = Math.min(phone ? 2 : CH_MAX, availW / bb.w, vBudget / bb.h);
    var pan = false;
    var floor = phone ? 0.52 : CH_MIN;
    if (!(k >= floor)) { k = floor; pan = true; }
    /* on a phone the felt is cut to the chain instead of the chain floating in
       a field of green: the table takes the width, and what is left over goes
       to the hand */
    if (phone) {
      box.style.paddingTop = topPad + 'px';
      box.style.paddingBottom = botPad + 'px';
      /* height was set above from what the hand leaves behind */
    } else {
      box.style.removeProperty('padding-top');
      box.style.removeProperty('padding-bottom');
      boardEl.style.removeProperty('height');
    }
    /* the chat button clears the hand: it rides the felt's bottom-right corner */
    var chip = $('chat-chip');
    if (chip) {
      if (phone) {
        var br = boardEl.getBoundingClientRect();
        chip.style.bottom = Math.max(8, window.innerHeight - br.bottom + 10) + 'px';
      } else {
        chip.style.removeProperty('bottom');
      }
    }
    box.classList.toggle('chain-pan', pan);
    var path = box.querySelector('.chain-path');
    if (!path) { path = el('div', 'chain-path'); box.appendChild(path); }
    clear(path);
    path.style.width = (bb.w * k).toFixed(1) + 'px';
    path.style.height = (bb.h * k).toFixed(1) + 'px';
    var last = boxes.indexOf(path0.last);
    boxes.forEach(function (b, i) {
      var d = tileEl(b.tile, false, '');
      d.style.setProperty('--tile-w', (CH_L * k).toFixed(1) + 'px');
      d.style.setProperty('--tile-h', (CH_T * k).toFixed(1) + 'px');
      d.style.setProperty('--dot', (4.6 * k).toFixed(2) + 'px');
      d.style.left = ((b.cx - bb.minX - CH_L / 2) * k).toFixed(1) + 'px';
      d.style.top = ((b.cy - bb.minY - CH_T / 2) * k).toFixed(1) + 'px';
      if (b.ang) d.style.transform = 'rotate(' + b.ang + 'deg)';
      path.appendChild(d);
    });
    window.__chain = boxes.map(function (b) {
      return { i: b.i, cx: b.cx, cy: b.cy, w: b.w, h: b.h, ang: b.ang, dir: b.dir };
    });
    window.__ends = {
      a: chainEndPoint(path0.first, -1),
      b: chainEndPoint(path0.last, 1),
      k: k, bb: bb
    };
    return {
      k: k, bb: bb, path: path, pan: pan,
      ends: { a: chainEndPoint(path0.first, -1), b: chainEndPoint(path0.last, 1) }
    };
  }

  /* a resize only changes how much table there is, so the path is rebuilt */
  function fitChain() {
    if (state.screen === 'room' && state.game && state.game.chain && state.game.chain.length) renderBoard();
  }

  /* the counter and the paging arrows on the frame, like a real table */
  function updateBoardChrome() {
    var boardEl = $('board');
    if (!boardEl) return;
    var meta = $('board-meta');
    if (!meta) {
      meta = el('div', 'board-meta');
      meta.id = 'board-meta';
      var nav = el('div', 'board-nav');
      nav.id = 'board-nav';
      var bl = el('button', 'bnav', '\u2190');
      bl.type = 'button';
      bl.addEventListener('click', function () { var c = $('chain'); if (c) c.scrollBy({ left: -220, behavior: 'smooth' }); });
      var br = el('button', 'bnav', '\u2192');
      br.type = 'button';
      br.addEventListener('click', function () { var c = $('chain'); if (c) c.scrollBy({ left: 220, behavior: 'smooth' }); });
      nav.appendChild(bl);
      nav.appendChild(br);
      var cnt = el('span', 'board-count', '');
      cnt.id = 'board-count';
      meta.appendChild(nav);
      meta.appendChild(cnt);
      boardEl.appendChild(meta);
    }
    var g = state.game;
    var total = g && g.chain ? g.chain.length : 0;
    var cntEl = $('board-count');
    if (cntEl) cntEl.textContent = total ? arCount(total, 'tile') : '';
    var navEl = $('board-nav');
    var chainEl = $('chain');
    if (navEl) navEl.style.display = chainEl && chainEl.classList.contains('chain-pan') ? 'inline-flex' : 'none';
  }

  /* the hand sizes its tiles from how many there are (renderHand), so there is
     nothing left to shrink here; this stays as the one place a resize hooks in */
  function fitHand() {
    if (state.screen === 'room' && state.game) renderHandSize();
  }

  function renderHandSize() {
    var hand = $('hand');
    var g = state.game;
    if (!hand || !g || !g.hand || !g.hand.length) return;
    var hn = g.hand.length;
    var avail = hand.clientWidth || 320;
    /* a phone hand wraps into two rows and sizes the tiles for that, so the
       height the table did not need is actually used by the tiles */
    var phone = window.innerWidth <= 760;
    var maxTw = phone ? 52 : 96;
    var perRow = hn;
    var tw = Math.max(phone ? 26 : 30, Math.min(maxTw, Math.floor((avail - (perRow - 1) * 5 - 2) / perRow)));
    hand.style.setProperty('--hand-tw', tw + 'px');
    /* on a phone a hand tile stands up and is at least 80px tall: it is what
       the thumb taps */
    hand.style.setProperty('--hand-th', (phone ? Math.max(80, Math.round(tw * 2)) : Math.round(tw * 0.55)) + 'px');
    hand.style.setProperty('--hand-td', (tw * 0.098).toFixed(2) + 'px');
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
    renderHandSize();
    var myTurn = g.phase === 'playing' && g.turn === state.you;
    g.hand.forEach(function (tile) {
      var ends = endsOf(tile.id);
      var playable = myTurn && ends.length > 0;
      var cls = playable ? 'playable' : (myTurn ? 'dead' : 'off');
      if (state.selected === tile.id) cls += ' sel';
      var node = tileEl(tile, false, cls);
      if (playable) {
        node.addEventListener('click', function () { onTileTap(tile.id, ends); });
      } else if (!myTurn) {
        /* an off-turn hand looked exactly like a playable one and taps did
           nothing at all, so it says whose turn it is instead of staying silent */
        node.addEventListener('click', function () { toast(t('waitTurn')); });
      } else {
        /* my turn, but the tile fits nowhere: it says so rather than nothing */
        node.addEventListener('click', function () { toast(t('deadTile'), true); });
      }
      hand.appendChild(node);
    });
    fitHand();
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
    act('play', { tile: tileId, end: end });
    renderBoard(); renderHand();
  }

  /* every match action goes through here so the offline game can run without a server */
  function act(kind, payload) {
    if (state.local) { localAct(kind, payload || {}); return true; }
    var msg = { t: kind };
    if (payload) for (var k in payload) if (Object.prototype.hasOwnProperty.call(payload, k)) msg[k] = payload[k];
    return send(msg);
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
    var pending = false, pendingSend = true;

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
        if (!send({ t: 'chatVoice', mime: type, dur: dur, data: b64, ch: state.channel })) toast(t('errConn'), true);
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
        if (!mr) { pending = false; releaseMic(); toast(t('micFail'), true); return; }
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
        if (pending) {
          var ps = pendingSend;
          pending = false;
          stop(ps);
          return;
        }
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

    function stopWhenReady(sendIt) {
      if (active) { pending = false; stop(!!sendIt); return; }
      pending = true;
      pendingSend = !!sendIt;
    }

    return {
      start: start, stop: stop, stopWhenReady: stopWhenReady,
      supported: supported, isActive: function () { return active; }
    };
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

  /* ---------------- live voice: WebRTC mesh first, server relay as the fallback ---------------- */

  var holdingVoice = false;

  var Voice = (function () {
    var ICE = {
      iceServers: [
        { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
        { urls: ['stun:global.stun.twilio.com:3478'] }
      ]
    };
    var iceLoaded = null;

    /* optional TURN: read from /ice.json, window.__ICE or localStorage('domino.ice').
       entries without username+credential are ignored, so a placeholder is harmless */
    function loadIce() {
      if (iceLoaded) return iceLoaded;
      function merge(j) {
        var srv = (j && j.iceServers) || [];
        srv.forEach(function (s) {
          if (!s) return;
          var urls = s.urls || s.url;
          if (!urls) return;
          var first = Array.isArray(urls) ? urls[0] : urls;
          if (String(first).indexOf('turn') !== 0 && String(first).indexOf('turns') !== 0) {
            ICE.iceServers.push(s);
            return;
          }
          if (s.username && s.credential) ICE.iceServers.push(s);
        });
      }
      iceLoaded = new Promise(function (resolve) {
        var local = null;
        try { local = JSON.parse(localStorage.getItem('domino.ice') || 'null'); } catch (e) {}
        if (!local && window.__ICE) local = window.__ICE;
        if (local) { merge(local); resolve(); return; }
        fetch('ice.json', { cache: 'no-store' }).then(function (r) {
          return r.ok ? r.json() : null;
        }).then(function (j) { if (j) merge(j); resolve(); }).catch(function () { resolve(); });
      });
      return iceLoaded;
    }
    var stream = null, on = false, mode = 'ptt', muted = false, unlocked = false;
    var peers = {}, speaking = {}, skip = {}, lastHeard = {}, gains = {};
    var ac = null, localAn = null, localBuf = null, selfLevel = 0, ticker = 0;
    var relayOn = false, relayProc = null, relaySrc = null, relayBuf = [], playAt = {};
    var timers = {}, gatherTimers = {};
    var txFrames = 0, rxFrames = 0, rxPeak = 0;

    function supported() {
      return !!(window.RTCPeerConnection && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    }

    function audioCtx() {
      if (ac) return ac;
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { ac = new C(); } catch (e) { ac = null; }
      return ac;
    }

    function others() {
      var ps = (state.room && state.room.players) || [];
      return ps.filter(function (p) { return p.name !== state.user && p.connected && !p.isBot; })
        .map(function (p) { return p.name; });
    }

    function isInitiator(name) { return String(state.user) < String(name); }
    function liveNow() { return on && !muted && (mode === 'open' || holdingVoice); }

    function setTrackEnabled() {
      if (stream) stream.getAudioTracks().forEach(function (tr) { tr.enabled = liveNow(); });
      renderVoice();
    }

    function rms(an, buf) {
      if (!an || !buf) return 0;
      an.getByteTimeDomainData(buf);
      var sum = 0;
      for (var i = 0; i < buf.length; i++) { var v = (buf[i] - 128) / 128; sum += v * v; }
      return Math.min(1, Math.sqrt(sum / buf.length) * 3.4);
    }

    function attachAnalyser(rec, st) {
      var c = audioCtx();
      if (!c || !st) return;
      try {
        var src = c.createMediaStreamSource(st);
        rec.an = c.createAnalyser();
        rec.an.fftSize = 512;
        rec.buf = new Uint8Array(rec.an.frequencyBinCount);
        src.connect(rec.an);
      } catch (e) { rec.an = null; }
    }

    /* remote audio goes through one shared AudioContext, so it plays on iOS once unlocked */
    function attachRemote(rec, name, st) {
      var c = audioCtx();
      if (!c || !st) return;
      try {
        var src = c.createMediaStreamSource(st);
        var g = gains[name] || (gains[name] = c.createGain());
        g.gain.value = volOf(name);
        src.connect(g);
        g.connect(c.destination);
        rec.graph = { src: src, gain: g };
      } catch (e) {
        var a = document.createElement('audio');
        a.autoplay = true;
        a.setAttribute('playsinline', '');
        a.srcObject = st;
        a.volume = volOf(name);
        a.style.display = 'none';
        document.body.appendChild(a);
        rec.audio = a;
        var p = a.play();
        if (p && p.catch) p.catch(function () {});
      }
      attachAnalyser(rec, st);
    }

    function clearTimer(name) {
      if (timers[name]) { clearTimeout(timers[name]); delete timers[name]; }
    }

    function closePeer(name) {
      clearTimer(name);
      clearTimeout(gatherTimers[name]);
      delete gatherTimers[name];
      var rec = peers[name];
      if (!rec) return;
      delete peers[name];
      try { rec.pc.close(); } catch (e) {}
      if (rec.audio && rec.audio.parentNode) {
        try { rec.audio.pause(); } catch (e) {}
        rec.audio.srcObject = null;
        rec.audio.parentNode.removeChild(rec.audio);
      }
      if (rec.graph) {
        try { rec.graph.src.disconnect(); } catch (e) {}
        try { rec.graph.gain.disconnect(); } catch (e) {}
      }
      if (speaking[name]) { delete speaking[name]; paintSpeaking(); }
    }

    function peerState(name) {
      if (relayOn) return 'relay';
      var rec = peers[name];
      if (!rec) return 'none';
      if (rec.pc.connectionState === 'connected') return 'p2p';
      if (rec.state === 'failed') return 'failed';
      return 'connecting';
    }

    function fail(name) {
      var rec = peers[name];
      if (rec && !rec.retried && rec.remoteCand) {
        rec.retried = true;
        closePeer(name);
        setTimeout(function () { if (on && !relayOn) startPeer(name); }, 800);
        return;
      }
      closePeer(name);
      switchToRelay();
    }

    function ensurePeer(name) {
      if (peers[name]) return peers[name];
      if (!supported() || relayOn) return null;
      var pc = new RTCPeerConnection(ICE);
      var rec = { pc: pc, cand: [], audio: null, an: null, buf: null, level: 0, state: 'new', retried: false, offering: false, graph: null };
      peers[name] = rec;
      if (stream) {
        stream.getTracks().forEach(function (tr) { try { pc.addTrack(tr, stream); } catch (e) {} });
      } else {
        try { pc.addTransceiver('audio', { direction: 'recvonly' }); } catch (e) {}
      }
      pc.onicecandidate = function (e) {
        if (e.candidate) { rec.gathered = (rec.gathered || 0) + 1; send({ t: 'rtc', to: name, kind: 'ice', data: e.candidate }); }
      };
      pc.ontrack = function (e) {
        var st = e.streams && e.streams[0];
        if (st) attachRemote(rec, name, st);
      };
      pc.onconnectionstatechange = function () {
        rec.state = pc.connectionState;
        if (pc.connectionState === 'connected') { clearTimer(name); renderVoice(); }
        else if (pc.connectionState === 'failed') fail(name);
        else renderVoice();
      };
      clearTimer(name);
      timers[name] = setTimeout(function () {
        if (!on || relayOn) return;
        var r = peers[name];
        if (r && r.pc.connectionState !== 'connected') fail(name);
      }, rec.retried ? 3500 : 5000);
      /* no candidates at all after 2.5s means the network will not give us a direct path */
      clearTimeout(gatherTimers[name]);
      gatherTimers[name] = setTimeout(function () {
        if (!on || relayOn) return;
        var r = peers[name];
        if (!r || r.pc.connectionState === 'connected') return;
        if (!r.gathered) fail(name);
      }, 2500);
      return rec;
    }

    function flushIce(rec) {
      (rec.cand || []).forEach(function (c) {
        try { rec.pc.addIceCandidate(new RTCIceCandidate(c)); } catch (e) {}
      });
      rec.cand = [];
    }

    function startPeer(name) {
      if (!on || relayOn || !name || name === state.user) return;
      if (skip[name] && Date.now() - skip[name] < 20000) return;
      var rec = ensurePeer(name);
      if (!rec || !isInitiator(name)) return;
      if (rec.offering || rec.pc.signalingState !== 'stable') return;
      rec.offering = true;
      rec.pc.createOffer().then(function (off) {
        return rec.pc.setLocalDescription(off).then(function () {
          rec.offering = false;
          send({ t: 'rtc', to: name, kind: 'offer', data: off });
        });
      }).catch(function () {
        rec.offering = false;
        fail(name);
      });
    }

    function onSignal(from, kind, data) {
      if (!from || from === state.user) return;
      if (kind === 'bye') { skip[from] = Date.now(); closePeer(from); return; }
      if (kind === 'hello') {
        delete skip[from];
        if (!on || relayOn) return;
        ensurePeer(from);
        if (isInitiator(from)) startPeer(from);
        return;
      }
      if (!on || relayOn) {
        if (kind === 'offer') send({ t: 'rtc', to: from, kind: 'bye', data: null });
        return;
      }
      var rec = ensurePeer(from);
      if (!rec) return;
      if (kind === 'offer') {
        rec.pc.setRemoteDescription(new RTCSessionDescription(data)).then(function () {
          flushIce(rec);
          return rec.pc.createAnswer();
        }).then(function (ans) {
          return rec.pc.setLocalDescription(ans).then(function () {
            send({ t: 'rtc', to: from, kind: 'answer', data: ans });
          });
        }).catch(function () { fail(from); });
        return;
      }
      if (kind === 'answer') {
        rec.pc.setRemoteDescription(new RTCSessionDescription(data)).then(function () { flushIce(rec); })
          .catch(function () { fail(from); });
        return;
      }
      if (kind === 'ice') {
        rec.remoteCand = (rec.remoteCand || 0) + 1;
        if (rec.pc.remoteDescription && rec.pc.remoteDescription.type) {
          try { rec.pc.addIceCandidate(new RTCIceCandidate(data)); } catch (e) {}
        } else {
          rec.cand.push(data);
        }
      }
    }

    function sync() {
      if (!on) return;
      if (state.voiceMode === 'relay' && !relayOn) { switchToRelay('quiet'); return; }
      if (relayOn) return;
      var names = others();
      names.forEach(function (nm) { startPeer(nm); });
      Object.keys(peers).forEach(function (nm) { if (names.indexOf(nm) < 0) closePeer(nm); });
    }

    /* ---- server relay: 8 kHz u-law frames over the room socket ---- */

    function linear2ulaw(sample) {
      var sign = sample < 0 ? 0x80 : 0;
      if (sample < 0) sample = -sample;
      if (sample > 32635) sample = 32635;
      sample += 0x84;
      var exp = 7;
      for (var i = 0; i < 8; i++) {
        if (sample <= ((0xFF << (i + 1)) + 0x84)) { exp = i; break; }
      }
      var mant = (sample >> (exp + 3)) & 0x0F;
      return ~(sign | (exp << 4) | mant) & 0xFF;
    }

    function ulaw2linear(u) {
      u = ~u & 0xFF;
      var sign = u & 0x80, exp = (u >> 4) & 0x07, mant = u & 0x0F;
      var s = ((mant << 3) + 0x84) << exp;
      s -= 0x84;
      return sign ? -s : s;
    }

    function sendFrame(chunk) {
      var bytes = new Uint8Array(chunk.length);
      for (var i = 0; i < chunk.length; i++) {
        var v = chunk[i];
        if (v > 1) v = 1; else if (v < -1) v = -1;
        bytes[i] = linear2ulaw(Math.round(v * 32767));
      }
      var s = '';
      for (var j = 0; j < bytes.length; j += 512) {
        s += String.fromCharCode.apply(null, bytes.subarray(j, Math.min(j + 512, bytes.length)));
      }
      if (send({ t: 'vframe', data: btoa(s) })) txFrames++;
    }

    function startCapture() {
      if (relayProc || !stream) return;
      var c = audioCtx();
      if (!c) return;
      try {
        relaySrc = c.createMediaStreamSource(stream);
        relayProc = c.createScriptProcessor(2048, 1, 1);
        relayBuf = [];
        relayProc.onaudioprocess = function (e) {
          if (!liveNow()) { relayBuf.length = 0; return; }
          var inp = e.inputBuffer.getChannelData(0);
          var k = Math.max(1, Math.round(c.sampleRate / 8000));
          for (var i = 0; i + k <= inp.length; i += k) {
            var s = 0;
            for (var j = 0; j < k; j++) s += inp[i + j];
            relayBuf.push(s / k);
          }
          while (relayBuf.length >= 1600) {
            var chunk = relayBuf.slice(0, 1600);
            relayBuf = relayBuf.slice(1600);
            sendFrame(chunk);
          }
        };
        relaySrc.connect(relayProc);
        relayProc.connect(c.destination);
      } catch (err) { relayProc = null; }
    }

    function stopCapture() {
      if (relayProc) {
        try { relayProc.disconnect(); } catch (e) {}
        try { relaySrc.disconnect(); } catch (e) {}
        relayProc.onaudioprocess = null;
      }
      relayProc = null; relaySrc = null; relayBuf = [];
    }

    function markSpeaking(name) {
      lastHeard[name] = Date.now();
      if (!speaking[name]) { speaking[name] = true; paintSpeaking(); }
    }

    function frame(from, b64) {
      if (!from || !b64 || !on) return;
      var c = audioCtx();
      if (!c) return;
      var bin;
      try { bin = atob(b64); } catch (e) { return; }
      var n = bin.length;
      if (!n) return;
      var buf = c.createBuffer(1, n, 8000);
      var d = buf.getChannelData(0);
      var peak = 0;
      for (var i = 0; i < n; i++) {
        var v = ulaw2linear(bin.charCodeAt(i) & 0xFF) / 32768;
        d[i] = v;
        if (Math.abs(v) > peak) peak = Math.abs(v);
      }
      var g = gains[from] || (gains[from] = c.createGain());
      g.gain.value = volOf(from);
      var src = c.createBufferSource();
      src.buffer = buf;
      src.connect(g);
      g.connect(c.destination);
      var now = c.currentTime;
      var t0 = playAt[from] || 0;
      if (t0 < now + 0.04 || t0 > now + 1.2) t0 = now + 0.12;
      src.start(t0);
      playAt[from] = t0 + buf.duration;
      rxFrames++;
      if (peak > rxPeak) rxPeak = peak;
      if (peak > 0.02) markSpeaking(from);
    }

    function switchToRelay(reason) {
      if (relayOn) return;
      relayOn = true;
      Object.keys(peers).forEach(closePeer);
      startCapture();
      renderVoice();
      paintSpeaking();
      if (reason !== 'quiet') {
        send({ t: 'voiceMode', mode: 'relay' });
        toast(t('voiceRelay'), false);
      }
    }

    function tick() {
      if (!on) return;
      selfLevel = liveNow() ? rms(localAn, localBuf) : 0;
      var changed = false;
      Object.keys(peers).forEach(function (k) {
        var rec = peers[k];
        rec.level = rms(rec.an, rec.buf);
        var sp = rec.level > 0.045;
        if (!!speaking[k] !== sp) { speaking[k] = sp; changed = true; }
      });
      var now = Date.now();
      Object.keys(speaking).forEach(function (k) {
        if (!speaking[k]) return;
        if (peers[k]) return;
        if (now - (lastHeard[k] || 0) > 520) { speaking[k] = false; changed = true; }
      });
      paintVu();
      if (changed) paintSpeaking();
    }

    function unlock() {
      var c = audioCtx();
      if (c && c.state === 'suspended') { try { c.resume(); } catch (e) {} }
      unlocked = true;
      Object.keys(peers).forEach(function (k) {
        var a = peers[k].audio;
        if (a) { var p = a.play(); if (p && p.catch) p.catch(function () {}); }
      });
      renderVoice();
    }

    function enable() {
      if (!supported()) { toast(t('voiceNoSupport'), true); return; }
      unlock();
      loadIce();
      navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }
      }).then(function (st) {
        stream = st;
        on = true;
        muted = false;
        try {
          var c = audioCtx();
          var src = c.createMediaStreamSource(st);
          localAn = c.createAnalyser();
          localAn.fftSize = 512;
          localBuf = new Uint8Array(localAn.frequencyBinCount);
          src.connect(localAn);
        } catch (e) { localAn = null; }
        if (!ticker) ticker = setInterval(tick, 180);
        setTrackEnabled();
        if (window.__forceRelay || /[?&]relay=1/.test(location.search)) {
          switchToRelay();
          return;
        }
        others().forEach(function (nm) {
          delete skip[nm];
          send({ t: 'rtc', to: nm, kind: 'hello', data: null });
        });
        sync();
      }, function (err) {
        var nm = (err && err.name) || '';
        on = false;
        if (nm === 'NotAllowedError' || nm === 'SecurityError' || nm === 'PermissionDeniedError') toast(t('voiceDenied'), true);
        else if (nm === 'NotFoundError' || nm === 'DevicesNotFoundError') toast(t('micNoDevice'), true);
        else toast(t('micFail'), true);
        renderVoice();
      });
    }

    function disable() {
      on = false;
      holdingVoice = false;
      relayOn = false;
      if (ticker) { clearInterval(ticker); ticker = 0; }
      Object.keys(peers).forEach(function (k) {
        send({ t: 'rtc', to: k, kind: 'bye', data: null });
        closePeer(k);
      });
      Object.keys(timers).forEach(clearTimer);
      stopCapture();
      if (stream) {
        stream.getTracks().forEach(function (tr) { try { tr.stop(); } catch (e) {} });
        stream = null;
      }
      localAn = null; localBuf = null; selfLevel = 0;
      speaking = {}; playAt = {};
      paintSpeaking();
      renderVoice();
    }

    return {
      supported: supported,
      isOn: function () { return on; },
      enable: enable,
      disable: disable,
      leave: disable,
      unlock: unlock,
      mode: function () { return mode; },
      setMode: function (m) { mode = m === 'open' ? 'open' : 'ptt'; setTrackEnabled(); },
      isMuted: function () { return muted; },
      setMuted: function (b) { muted = !!b; setTrackEnabled(); },
      hold: function (down) { holdingVoice = !!down; setTrackEnabled(); },
      signal: onSignal,
      frame: frame,
      sync: sync,
      speaking: function (name) { return !!speaking[name]; },
      level: function (name) { return peers[name] ? peers[name].level : 0; },
      selfLevel: function () { return selfLevel; },
      peerState: peerState,
      transport: function () { return relayOn ? 'relay' : 'p2p'; },
      relayStats: function () { return { tx: txFrames, rx: rxFrames, peak: rxPeak }; },
      peerCount: function () { return Object.keys(peers).length; },
      setVolume: function (name, v) {
        var rec = peers[name];
        if (rec && rec.audio) rec.audio.volume = Math.max(0, Math.min(1, v));
        var g = gains[name];
        if (g) g.gain.value = Math.max(0, Math.min(1, v));
      },
      stats: function () {
        return Object.keys(peers).map(function (k) {
          return { name: k, state: peers[k].pc.connectionState, audio: !!(peers[k].audio || peers[k].graph), level: peers[k].level };
        });
      },
      bytes: function (cb) {
        var names = Object.keys(peers);
        var res = {}, left = names.length;
        if (!left) { cb(res); return; }
        names.forEach(function (k) {
          peers[k].pc.getStats().then(function (rep) {
            rep.forEach(function (r) {
              if (r.type === 'inbound-rtp' && r.kind === 'audio') res[k] = r.bytesReceived || 0;
            });
            if (--left === 0) cb(res);
          }).catch(function () { if (--left === 0) cb(res); });
        });
      }
    };
  })();

  function volOf(name) {
    var v = state.vol && state.vol[name];
    return (typeof v === 'number') ? v : 1;
  }

  function paintVu() {
    var bar = $('voice-vu');
    if (!bar) return;
    var lv = Voice.selfLevel();
    bar.style.setProperty('--lvl', Math.round(lv * 100) + '%');
    bar.classList.toggle('hot', lv > 0.12);
  }

  function paintSpeaking() {
    var cards = document.querySelectorAll('#players-row .player');
    for (var i = 0; i < cards.length; i++) {
      cards[i].classList.toggle('speaking', Voice.speaking(cards[i].getAttribute('data-name')));
    }
    var rows = document.querySelectorAll('#chat-members-list .mem-row');
    for (var j = 0; j < rows.length; j++) {
      rows[j].classList.toggle('speaking', Voice.speaking(rows[j].getAttribute('data-name')));
    }
  }

  function voiceStateText() {
    if (!Voice.isOn()) return t('voiceOff');
    if (Voice.isMuted()) return t('voiceMuted');
    var base = Voice.mode() === 'open' ? t('voiceOpen') : (holdingVoice ? t('voiceTalking') : t('voicePttHint'));
    if (Voice.transport() === 'relay') return base + ' · ' + t('voiceViaRelay');
    return base;
  }

  function renderVoice() {
    var bar = $('voice-bar');
    if (!bar) return;
    var on = Voice.isOn();
    bar.classList.toggle('on', on);
    bar.classList.toggle('relay', Voice.transport() === 'relay');
    var pw = $('voice-power');
    if (pw) {
      pw.textContent = on ? t('voiceOn') : t('voiceStart');
      pw.classList.toggle('live', on);
    }
    var st = $('voice-state');
    if (st) st.textContent = voiceStateText();
    var ctrl = $('voice-ctrl');
    if (ctrl) ctrl.classList.toggle('hidden', !on);
    var ptt = $('voice-ptt');
    if (ptt) {
      ptt.classList.toggle('openmode', Voice.mode() === 'open');
      ptt.classList.toggle('muted', Voice.isMuted());
      ptt.classList.toggle('live', holdingVoice && !Voice.isMuted());
      ptt.innerHTML = Voice.isMuted() ? ICON_MIC_OFF : ICON_MIC;
    }
    var mb = $('voice-mode');
    if (mb) mb.textContent = Voice.mode() === 'open' ? t('modeOpen') : t('modePtt');
    var mm = $('voice-mute');
    if (mm) {
      mm.classList.toggle('on', Voice.isMuted());
      mm.textContent = Voice.isMuted() ? t('muteOn') : t('muteOff');
    }
    var rt = $('voice-route');
    if (rt) {
      rt.classList.toggle('hidden', !on);
      rt.textContent = Voice.transport() === 'relay' ? t('voiceViaRelay') : t('voiceDirect');
      rt.classList.toggle('relay', Voice.transport() === 'relay');
    }
    paintVu();
    paintSpeaking();
    renderMembers();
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

  function askDelete() {
    openInfo(t('deleteAcc'), function (body) {
      body.appendChild(el('div', 'fld-sub', t('deleteSub')));
      var pw = el('input', 'inp');
      pw.type = 'password';
      pw.autocomplete = 'current-password';
      if (!state.guest) body.appendChild(pw);
      body.appendChild(btn(t('deleteAcc'), 'btn danger block', function () {
        api('/delete', { token: state.token, password: String(pw.value || '') }).then(function (r) {
          if (r && r.ok) {
            closeInfo();
            toast(t('deleteOk'));
            try { localStorage.clear(); } catch (e) {}
            setTimeout(function () { location.reload(); }, 900);
            return;
          }
          toast(errText(r && r.error), true);
        });
      }));
    });
  }

  function openAdminPass() {
    openInfo(t('adminPassTitle'), function (body) {
      body.appendChild(el('div', 'fld-sub', t('adminPassSub')));
      var pw = el('input', 'inp');
      pw.id = 'admin-pass';
      pw.type = 'password';
      pw.autocomplete = 'new-password';
      body.appendChild(pw);
      body.appendChild(btn(t('save'), 'btn gold block', function () {
        api('/pass', { token: state.token, password: String(pw.value || '') }).then(function (r) {
          if (r && r.ok) { closeInfo(); toast(t('adminPassOk')); return; }
          toast(errText(r && r.error), true);
        });
      }));
    });
  }

  function signOutAll() {
    api('/logout-all', { token: state.token }).then(function (r) {
      if (r && r.ok) { toast(t('signOutAllOk') + (r.signedOut ? ' (' + n(r.signedOut) + ')' : '')); return; }
      toast(errText(r && r.error), true);
    });
  }

  function openAdmin() {
    if (!state.admin) { toast(t('adminOnly'), true); return; }
    if (state.screen !== 'admin') state.adminFrom = state.screen;
    show('admin');
    loadAdmin();
    var tools = $('admin-tools');
    if (tools && !tools.getAttribute('data-built')) {
      tools.setAttribute('data-built', '1');
      tools.appendChild(btn(t('adminPassTitle'), 'btn ghost small', openAdminPass));
      tools.appendChild(btn(t('signOutAll'), 'btn ghost small', signOutAll));
    }
  }

  function loadAdmin() {
    var q = '?token=' + encodeURIComponent(state.token);
    api('/admin/stats' + q).then(function (r) {
      renderAdminStats(r && r.ok ? r : null);
    });
    api('/admin/reports' + q).then(function (r) {
      renderAdminReports(r && r.ok ? (r.reports || []) : []);
    });
    api('/admin/rooms' + q).then(function (r) {
      if (!r || r.ok === false) { toast(errText(r && r.error), true); renderAdminRooms([]); return; }
      renderAdminRooms(r.rooms || []);
    });
    api('/admin/users' + q).then(function (r) {
      renderAdminUsers(r && r.users ? r.users : []);
    });
    api('/admin/logs' + q).then(function (r) {
      renderAdminLogs(r && r.logs ? r.logs : []);
    });
  }

  /* the numbers the owner asked to read himself */
  /* the report queue: a complaint a stranger filed, with the one thing the
     admin needs to judge it, the room's recent chat */
  function renderAdminReports(list) {
    var box = $('admin-reports');
    if (!box) return;
    clear(box);
    if (!list || !list.length) { box.appendChild(el('div', 'admin-empty', t('adminNoReports'))); return; }
    list.forEach(function (r) {
      var row = el('div', 'rep-row');
      var head = el('div', 'rep-head');
      head.appendChild(el('span', 'rep-who', r.from + ' → ' + r.target));
      head.appendChild(el('span', 'rep-when', new Date(r.at).toLocaleString(state.lang === 'en' ? 'en-GB' : 'ar-EG', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })));
      row.appendChild(head);
      var txt = el('div', 'rep-text');
      txt.textContent = (r.why ? '[' + r.why + '] ' : '') + (r.text || '');
      row.appendChild(txt);
      var acts = el('div', 'rep-acts');
      function act(label, cls, body) {
        acts.appendChild(btn(label, cls, function () {
          api('/admin/report-act', Object.assign({ token: state.token, id: r.id }, body)).then(function (res) {
            if (res && res.ok) { toast(t('adminDone')); loadAdmin(); }
            else toast(errText(res && res.error), true);
          });
        }));
      }
      act(t('adminMute'), 'btn ghost small', { act: 'mute', hours: 24 });
      act(t('adminBan'), 'btn ghost small danger', { act: 'ban' });
      act(t('adminDismiss'), 'btn ghost small', { act: 'dismiss' });
      if (r.room) {
        acts.appendChild(btn(t('adminChat'), 'btn ghost small', function () { openRoomLog(r.room); }));
      }
      row.appendChild(acts);
      box.appendChild(row);
    });
  }

  function openRoomLog(code) {
    api('/admin/chat?token=' + encodeURIComponent(state.token) + '&code=' + encodeURIComponent(code)).then(function (r) {
      openInfo(t('adminChat') + ' · ' + code, function (body) {
        var list = (r && r.ok && r.chat) || [];
        if (!list.length) { body.appendChild(el('div', 'admin-empty', t('adminChatEmpty'))); }
        else {
          var wrap = el('div', 'chat-log');
          list.forEach(function (m) {
            var line = el('div', 'chat-log-row' + (m.sys ? ' sys' : ''));
            line.appendChild(el('span', 'cl-who', m.name || ''));
            line.appendChild(el('span', 'cl-txt', m.deleted ? '—' : m.text));
            wrap.appendChild(line);
          });
          body.appendChild(wrap);
        }
        body.appendChild(btn(t('close'), 'btn gold block', closeInfo));
      });
    });
  }

  function renderAdminStats(d) {
    var box = $('admin-stats');
    if (!box) return;
    clear(box);
    if (!d) { box.appendChild(el('div', 'admin-empty', 'مفيش أرقام')); return; }
    var st = d.stats || {};
    var unfilled = Math.max(0, (st.roomsCreated || 0) - (st.roomsFilled || 0));
    var conv = (st.guests || 0) > 0 ? Math.round(((st.claims || 0) / st.guests) * 100) : 0;
    var cells = [
      ['الجلسات', st.sessions || 0],
      ['ضيف جديد', st.guests || 0],
      ['ضيف بقى حساب', (st.claims || 0) + ' (' + conv + '%)'],
      ['كليكات دعوة', st.inviteClicks || 0],
      ['غرف اتفتحت', st.roomsCreated || 0],
      ['غرف مليت', st.roomsFilled || 0],
      ['غرف فضلت فاضية', unfilled],
      ['أول ماتش بدأ', st.firstStarted || 0],
      ['أول ماتش خلص', st.firstFinished || 0],
      ['مشتبه فيهم', st.suspects || 0],
      ['رجوع يوم ١', (d.d1.back || 0) + ' / ' + (d.d1.eligible || 0) + ' (' + d.d1.pct + '%)'],
      ['رجوع يوم ٧', (d.d7.back || 0) + ' / ' + (d.d7.eligible || 0) + ' (' + d.d7.pct + '%)'],
      ['حسابات', (d.accounts || 0) + ' · ضيوف ' + (d.guests || 0)]
    ];
    cells.forEach(function (c) {
      var cell = el('div', 'an-cell');
      cell.appendChild(el('div', 'an-n', String(c[1])));
      cell.appendChild(el('div', 'an-l', c[0]));
      box.appendChild(cell);
    });
    /* matches finished per day, by game */
    var days = Object.keys(st.byDay || {}).sort().slice(-7).reverse();
    var table = el('div', 'an-days');
    var games = ['domino', 'tawla', 'skru', 'konkan'];
    var head = el('div', 'an-row an-head');
    head.appendChild(el('span', 'an-d', 'اليوم'));
    games.forEach(function (g) { head.appendChild(el('span', 'an-g', g)); });
    head.appendChild(el('span', 'an-g', 'بدأ'));
    table.appendChild(head);
    days.forEach(function (day) {
      var row = el('div', 'an-row');
      row.appendChild(el('span', 'an-d', day.slice(5)));
      var o = st.byDay[day] || {};
      var started = 0;
      games.forEach(function (g) {
        started += Number(o[g + ':start']) || 0;
        row.appendChild(el('span', 'an-g', String(o[g] || 0)));
      });
      row.appendChild(el('span', 'an-g', String(started)));
      table.appendChild(row);
    });
    if (!days.length) table.appendChild(el('div', 'admin-empty', 'لسه مفيش ماتشات'));
    box.appendChild(table);
  }

  function renderAdminLogs(logs) {
    var box = $('admin-logs');
    if (!box) return;
    clear(box);
    if (!logs.length) { box.appendChild(el('div', 'admin-empty', t('noLogs'))); return; }
    logs.forEach(function (g) {
      var row = el('div', 'log-row');
      var when = new Date(g.at);
      row.appendChild(el('span', 'log-time', (when.getHours() < 10 ? '0' : '') + when.getHours() + ':' +
        (when.getMinutes() < 10 ? '0' : '') + when.getMinutes()));
      row.appendChild(el('span', 'log-kind', g.kind || ''));
      if (g.n && g.n > 1) row.appendChild(el('span', 'log-n', '×' + g.n));
      row.appendChild(el('span', 'log-msg', (g.room ? g.room + ' · ' : '') + (g.msg || '')));
      box.appendChild(row);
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
      head.appendChild(el('span', 'amode', modeNameOf(r.mode, state.lang) + ' · ' + n(r.count || 0) + '/' + n(r.capacity || 0)));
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
      if (u.susp) row.appendChild(el('span', 'abadge susp', t('suspBadge')));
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
    if (m.sys === 'away') return (m.who || '') + ' ' + t('sysAway');
    if (m.sys === 'rename') return (m.who || '') + ' ' + t('sysRename');
    if (m.sys === 'host') return (m.who || '') + ' ' + t('sysHost');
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
    state.replyTo = { id: m.id, name: m.name, text: msgPreview(m), q: m.q || '' };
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

  /* ---- channels, quick chat, mute, compact mode ---- */

  var QUICK = [
    { k: 'attack', ar: 'هجوم', en: 'Attack' },
    { k: 'retreat', ar: 'انسحاب', en: 'Fall back' },
    { k: 'group', ar: 'تجمّع عليّ', en: 'Group on me' },
    { k: 'wait', ar: 'استنى', en: 'Wait' },
    { k: 'nice', ar: 'أحسن لعب', en: 'Nice play' },
    { k: 'safe', ar: 'غرفة الأمان', en: 'Safe zone' },
    { k: 'bravo', ar: 'برافو', en: 'Bravo' },
    { k: 'start', ar: 'يلا نبدأ', en: 'Let us start' },
    { k: 'sorry', ar: 'معلش', en: 'Sorry' },
    { k: 'thanks', ar: 'شكراً', en: 'Thanks' }
  ];

  function normTyping(v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) {
      var arr = Array.isArray(v) ? v : [];
      return { all: arr, team: [] };
    }
    return { all: v.all || [], team: v.team || [] };
  }

  function modeHasTeams() {
    var m = MODE(state.room && state.room.mode);
    return !!(m && m.teams);
  }

  function chanOf(m) { return m.ch === 'team' ? 'team' : 'all'; }

  function chanMsgs(ch) {
    return (state.chat || []).filter(function (m) { return !m.sys && chanOf(m) === ch; });
  }

  function isMuted(name) { return !!(name && state.muted[name]); }

  function saveMuted() {
    try { localStorage.setItem('domino.muted', JSON.stringify(Object.keys(state.muted))); } catch (e) {}
  }

  function toggleMute(name) {
    if (state.muted[name]) delete state.muted[name];
    else state.muted[name] = 1;
    saveMuted();
    renderMembers();
    renderChat();
  }

  function msgPreview(m) {
    if (!m) return t('chatEmpty');
    if (m.q) return t('q_' + m.q);
    if (m.voice) return t('voiceMsg');
    return m.text || '';
  }

  function renderPresence() {
    var box = $('chat-presence');
    if (!box) return;
    var ps = (state.room && state.room.players) || [];
    var on = ps.filter(function (p) { return p.connected; }).length;
    box.textContent = n(on) + ' ' + t('online');
  }

  function renderTyping() {
    var box = $('chat-typing');
    if (!box) return;
    var list = (state.typing && state.typing[state.channel]) || [];
    var names = list.filter(function (nm) { return nm !== state.user; });
    if (!names.length) { box.textContent = ''; return; }
    box.textContent = names.join('، ') + ' ' + (names.length > 1 ? t('typingMany') : t('typingOne'));
  }

  function setBadge(node, count) {
    if (!node) return;
    if (!count) { node.classList.add('hidden'); node.textContent = ''; return; }
    node.classList.remove('hidden');
    node.textContent = n(count > 99 ? '99+' : count);
  }

  function renderTabs() {
    var tabs = $('chat-tabs');
    if (!tabs) return;
    var teamOk = modeHasTeams();
    var btns = tabs.querySelectorAll('.ctab');
    for (var i = 0; i < btns.length; i++) {
      var ch = btns[i].getAttribute('data-ch');
      btns[i].classList.toggle('on', ch === state.channel);
      if (ch === 'team') {
        btns[i].classList.toggle('off', !teamOk);
        btns[i].setAttribute('title', teamOk ? '' : t('chTeamOff'));
      }
      var badge = btns[i].querySelector('.ctab-badge');
      setBadge(badge, ch === state.channel ? 0 : (state.unreadCh[ch] || 0));
    }
  }

  function sysMsgs() {
    return (state.chat || []).filter(function (m) { return !!m.sys; });
  }

  function renderSys() {
    var box = $('chat-sys');
    if (!box) return;
    var arr = sysMsgs();
    clear(box);
    if (!arr.length) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    box.classList.toggle('open', !!state.sysOpen);
    var last = arr[arr.length - 1];
    var head = el('button', 'sys-head');
    head.type = 'button';
    head.appendChild(el('span', 'sys-title', t('sysTitle')));
    head.appendChild(el('span', 'sys-txt', sysText(last)));
    head.appendChild(el('span', 'sys-time', fmtClock(last.ts)));
    head.appendChild(el('i', 'sys-caret', state.sysOpen ? '▴' : '▾'));
    head.addEventListener('click', function () { state.sysOpen = !state.sysOpen; renderSys(); });
    box.appendChild(head);
    if (state.sysOpen) {
      var body = el('div', 'sys-body');
      arr.slice(-8).reverse().forEach(function (m) {
        var row = el('div', 'sys-row');
        row.appendChild(el('span', 'sys-txt', sysText(m)));
        row.appendChild(el('span', 'sys-time', fmtClock(m.ts)));
        body.appendChild(row);
      });
      box.appendChild(body);
    }
  }

  function renderMembers() {
    var box = $('chat-members-list');
    if (!box) return;
    clear(box);
    box.classList.toggle('hidden', !state.membersOpen);
    $('chat-members').classList.toggle('on', !!state.membersOpen);
    if (!state.membersOpen) return;
    var ps = (state.room && state.room.players) || [];
    ps.forEach(function (p) {
      var row = el('div', 'mem-row' + (p.connected || p.isBot ? '' : ' off') + (Voice.speaking(p.name) ? ' speaking' : ''));
      row.setAttribute('data-name', p.name);
      row.appendChild(el('span', 'mav', (p.name || '?').slice(0, 1).toUpperCase()));
      row.appendChild(el('span', 'mem-name', p.name === state.user ? t('you') : p.name));
      if (p.name !== state.user) {
        var muted = isMuted(p.name);
        var b = el('button', 'mem-mute' + (muted ? ' on' : ''), muted ? t('muteOn') : t('muteOff'));
        b.type = 'button';
        b.addEventListener('click', function () { toggleMute(p.name); });
        row.appendChild(b);
        var bl = el('button', 'mem-mute' + (state.muted[p.name] ? ' on' : ''), t('block'));
        bl.type = 'button';
        bl.addEventListener('click', function () {
          api('/block', { token: state.token, name: p.name, off: !!state.muted[p.name] }).then(function () {
            toggleMute(p.name);
          });
        });
        row.appendChild(bl);
        var rp = el('button', 'mem-mute', t('report'));
        rp.type = 'button';
        rp.addEventListener('click', function () {
          api('/report', { token: state.token, name: p.name, reason: 'room' }).then(function (r2) {
            toast(r2 && r2.ok ? t('reportSent') : errText(r2 && r2.error), !(r2 && r2.ok));
          });
        });
        row.appendChild(rp);
        var vr = el('input', 'mem-vol');
        vr.type = 'range';
        vr.min = '0'; vr.max = '100'; vr.step = '5';
        vr.value = String(Math.round(volOf(p.name) * 100));
        vr.title = t('vol');
        vr.addEventListener('input', function () {
          var v = Math.max(0, Math.min(100, Number(vr.value) || 0)) / 100;
          if (!state.vol) state.vol = {};
          state.vol[p.name] = v;
          try { localStorage.setItem('domino.vol', JSON.stringify(state.vol)); } catch (e) {}
          Voice.setVolume(p.name, v);
        });
        row.appendChild(vr);
      }
      box.appendChild(row);
    });
  }

  function renderQuick() {
    var panel = $('quick-panel');
    var grid = $('qp-grid');
    if (!panel || !grid) return;
    panel.classList.toggle('hidden', !state.quickOpen);
    var cp = $('chat-panel');
    if (cp) cp.classList.toggle('quick-on', !!state.quickOpen);
    var qb = $('btn-quick');
    if (qb) qb.classList.toggle('on', !!state.quickOpen);
    if (!state.quickOpen) return;
    clear(grid);
    QUICK.forEach(function (q) {
      var b = el('button', 'qp-b');
      b.type = 'button';
      b.appendChild(el('span', 'qp-main', state.lang === 'ar' ? q.ar : q.en));
      b.appendChild(el('span', 'qp-sub', state.lang === 'ar' ? q.en : q.ar));
      b.addEventListener('click', function () { sendQuick(q.k); });
      grid.appendChild(b);
    });
  }

  function sendQuick(key) {
    if (!send({ t: 'chatQuick', key: key, ch: state.channel })) { toast(t('errConn'), true); return; }
    state.quickOpen = false;
    renderQuick();
    pulseChat();
    Sound.play('quick');
  }

  function pulseChat() {
    var node = $('chat-panel');
    if (!node) return;
    node.classList.remove('pulse');
    void node.offsetWidth;
    node.classList.add('pulse');
    setTimeout(function () { node.classList.remove('pulse'); }, 620);
  }

  function renderBubble() {
    var total = (state.unreadCh.all || 0) + (state.unreadCh.team || 0);
    var bub = $('chat-bubble');
    if (bub) {
      var m = null;
      var arr = (state.chat || []).filter(function (x) { return !x.sys && !isMuted(x.name); });
      if (arr.length) m = arr[arr.length - 1];
      var nm = bub.querySelector('.cb-name');
      var ls = bub.querySelector('.cb-last');
      if (nm) nm.textContent = m ? (m.name === state.user ? t('you') : m.name) : t('chat');
      if (ls) ls.textContent = m ? msgPreview(m) : t('chatEmpty');
      setBadge(bub.querySelector('.cb-badge'), total);
      bub.classList.toggle('hidden', state.chatMode !== 'compact');
      bub.classList.toggle('pop', total > 0);
    }
    var chip = $('chat-chip');
    if (chip) {
      setBadge(chip.querySelector('.cb-badge'), total);
      /* on a phone the chat is only ever a button or an open sheet, so the
         button shows whenever the sheet is shut */
      chip.classList.toggle('hidden', window.innerWidth <= 760
        ? state.chatMode === 'open'
        : state.chatMode !== 'hidden');
    }
  }

  function applyChatMode() {
    var panel = $('chat-panel');
    var col = $('chat-col');
    var grid = document.querySelector('.room-grid');
    if (panel) panel.classList.toggle('hidden', state.chatMode !== 'open');
    if (col) {
      col.classList.toggle('compact', state.chatMode === 'compact');
      col.classList.toggle('gone', state.chatMode === 'hidden');
    }
    if (grid) {
      grid.classList.toggle('chat-compact', state.chatMode === 'compact');
      grid.classList.toggle('chat-hidden', state.chatMode === 'hidden');
    }
    var scrim = $('chat-scrim');
    if (scrim) scrim.classList.toggle('hidden', state.chatMode !== 'open');
    if (state.chatMode !== 'open') {
      closeActPop();
      state.membersOpen = false;
      state.quickOpen = false;
      renderMembers();
      renderQuick();
      if (Rec.isActive()) Rec.stop(false);
    }
    renderBubble();
  }

  function setChatMode(mode) {
    state.chatMode = mode;
    try { localStorage.setItem('domino.chatmode', mode); } catch (e) {}
    applyChatMode();
    if (mode === 'open') {
      renderChat(true);
      markSeen();
    }
  }

  function switchChannel(ch) {
    if (ch === 'team' && !modeHasTeams()) { toast(t('chTeamOff'), true); return; }
    if (state.channel === ch) return;
    state.channel = ch;
    state.unreadCh[ch] = 0;
    state.chCount[ch] = chanMsgs(ch).length;
    state.quickOpen = false;
    renderQuick();
    if (state.chatMode !== 'open') setChatMode('open');
    renderChat(true);
    markSeen();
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
    /* anyone can report a line that is not theirs: the admin queue is the only
       way a stranger's complaint reaches a person */
    if (!m.deleted && !m.sys && m.name !== state.user) {
      row(t('report'), true, function () { reportLine(m); });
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

  function reportLine(m) {
    if (needAccount(t('needAcctReport'))) return;
    openInfo(t('report'), function (body) {
      body.appendChild(el('div', 'fld-sub', t('reportSub')));
      var box = el('div', 'code-box');
      box.textContent = m.name + ': ' + String(m.text || '').slice(0, 160);
      body.appendChild(box);
      var why = el('div', 'fld-sub', t('reportWhy'));
      body.appendChild(why);
      [['abuse', t('reportAbuse')], ['spam', t('reportSpam')], ['cheat', t('reportCheat')]].forEach(function (w) {
        body.appendChild(btn(w[1], 'btn ghost block', function () {
          api('/report', { token: state.token, room: state.roomCode, target: m.name, text: m.text, why: w[0] }).then(function (r) {
            closeInfo();
            toast(r && r.ok ? t('reportOk') : errText(r && r.error), !(r && r.ok));
          });
        }));
      });
    });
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
    var row = el('div', 'msg-row' + (mine ? ' mine' : '') + (grouped ? ' grouped' : '') +
      (freshIds[m.id] ? ' fresh' : '') + (m.q ? ' qrow' : '') + (chanOf(m) === 'team' ? ' team' : ''));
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
    var bubble = el('div', 'bubble' + (m.deleted ? ' gone' : '') + (m.voice ? ' voice' : '') + (m.q ? ' quick' : ''));
    if (m.replyTo) {
      var q = el('div', 'quote');
      q.appendChild(el('span', 'qname', m.replyTo.name === state.user ? t('you') : m.replyTo.name));
      q.appendChild(el('span', 'qtext', m.replyTo.q ? t('q_' + m.replyTo.q) : m.replyTo.text));
      q.addEventListener('click', function () { scrollToMsg(m.replyTo.id); });
      bubble.appendChild(q);
    }
    if (m.deleted) bubble.appendChild(el('span', 'gone-txt', t('deletedMsg')));
    else if (m.voice) bubble.appendChild(voiceRow(m));
    else if (m.q) {
      var qb = el('span', 'qb');
      qb.appendChild(el('span', 'qb-txt', t('q_' + m.q)));
      bubble.appendChild(qb);
    }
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

  var freshIds = {};

  /* Which lines are actually new. This used to compare list lengths, which
     drifts the moment the room trims its 80-line window: a new line that
     pushes an old one out keeps the count the same, so the cue never fires,
     and a window that slides back over a line already on screen counts it a
     second time. The room numbers every line, so follow the numbers. */
  function newestSeq() {
    var top = 0;
    (state.chat || []).forEach(function (m) {
      var q = Number(m.seq) || 0;
      if (q > top) top = q;
    });
    return top;
  }

  /* walking into a room is not a notification: take the history as already read */
  function adoptChat() {
    state.chatBase = false;
    state.chatSeq = newestSeq();
    state.chCount.all = chanMsgs('all').length;
    state.chCount.team = chanMsgs('team').length;
  }

  function countNew(atBottom) {
    if (state.chatBase) { adoptChat(); return 0; }
    var got = 0, here = 0, top = state.chatSeq || 0;
    /* the chat is only "being read" when it is open and pinned to the bottom */
    var open = state.chatMode === 'open' && !!atBottom;
    (state.chat || []).forEach(function (m) {
      var q = Number(m.seq) || 0;
      if (q <= (state.chatSeq || 0)) return;
      if (q > top) top = q;
      if (m.sys || m.name === state.user || isMuted(m.name)) return;
      freshIds[m.id] = 1;
      got++;
      var ch = chanOf(m);
      if (ch === state.channel) here++;
      if (!(open && ch === state.channel)) state.unreadCh[ch] = (state.unreadCh[ch] || 0) + 1;
    });
    state.chatSeq = top;
    state.chCount.all = chanMsgs('all').length;
    state.chCount.team = chanMsgs('team').length;
    state.unread = state.unreadCh[state.channel] || 0;
    /* the cue is for a line you are not already looking at. Silent for: your
       own message, a line landing under your eyes, and a line posted on the
       other tab (its own badge carries that, and a team line interrupting
       الكل is the exact complaint this started from). */
    if (got && here && !open) Sound.play('chat');
    return got;
  }

  function renderChat(forceBottom) {
    var list = $('chat-list');
    if (!list) return;
    renderPresence();
    renderTyping();
    renderTabs();
    renderSys();
    renderMembers();
    var msgs = chanMsgs(state.channel);
    var atBottom = true;
    if (list.scrollHeight > list.clientHeight + 4) {
      atBottom = (list.scrollHeight - list.scrollTop - list.clientHeight) < 56;
    }
    var prevTop = list.scrollTop;
    countNew(atBottom);
    clear(list);
    var hiddenBy = {};
    var hiddenCount = 0;
    if (!msgs.length) {
      list.appendChild(el('div', 'chat-empty', t('chatEmpty')));
      state.chCount[state.channel] = 0;
      updateJump(0);
      renderBubble();
      reanchorActPop();
      return;
    }
    var lastDay = '', lastName = '', lastTs = 0;
    msgs.forEach(function (m) {
      if (m.name !== state.user && isMuted(m.name)) {
        hiddenBy[m.name] = (hiddenBy[m.name] || 0) + 1;
        hiddenCount++;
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
    var mutedNames = Object.keys(hiddenBy);
    if (mutedNames.length) {
      var note = el('div', 'muted-note');
      note.appendChild(el('span', null, t('mutedFrom') + ' ' + mutedNames.join('، ') + ' (' + n(hiddenCount) + ')'));
      var show = el('button', 'muted-show', t('showThem'));
      show.type = 'button';
      show.addEventListener('click', function () {
        mutedNames.forEach(function (k) { delete state.muted[k]; });
        saveMuted();
        renderChat();
      });
      note.appendChild(show);
      list.appendChild(note);
    }
    if ((atBottom || forceBottom) && state.chatMode === 'open') {
      list.scrollTop = list.scrollHeight;
      state.unreadCh[state.channel] = 0;
      state.unread = 0;
      markSeen();
    } else if (atBottom || forceBottom) {
      list.scrollTop = list.scrollHeight;
    } else {
      list.scrollTop = prevTop;
    }
    updateJump(state.unread || 0);
    freshIds = {};
    renderBubble();
    renderTabs();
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
      send({ t: 'typing', on: true, ch: state.channel });
    }
    clearTimeout(typingTimer);
    typingTimer = setTimeout(stopTyping, 2200);
  }
  function stopTyping() {
    clearTimeout(typingTimer);
    typingTimer = 0;
    if (!typingOn) return;
    typingOn = false;
    send({ t: 'typing', on: false, ch: state.channel });
  }

  function sendChat() {
    var input = $('chat-text');
    var text = input.value.trim();
    if (!text) return;
    var payload = { t: 'chat', text: text, ch: state.channel };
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
    /* the end of a round lives in the page now, like the reference: the banner,
       the open remaining tiles, and the next-round button under them. No dialog. */
    if (state.sheetKey) { state.sheetKey = ''; closeSheet(); }
    return;
    var g = state.game;
    if (!g || (g.phase !== 'roundEnd' && g.phase !== 'matchEnd')) {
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
        sheet.appendChild(btn(t('newRoom'), 'gold block', function () { act('restart'); closeSheet(); }));
      }
      sheet.appendChild(btn(t('leave'), 'ghost block', function () { closeSheet(); leaveRoom(); }));
    } else {
      sheet.appendChild(btn(t('nextRound'), 'gold block', function () { act('next'); closeSheet(); }));
    }
    $('overlay').classList.remove('hidden');
  }

  /* ---------------- room actions ---------------- */

  function leaveRoom() {
    if (state.local) { localLeave(); return; }
    if (Rec.isActive()) Rec.stop(false);
    stopVoices();
    stopTyping();
    state.unread = 0; state.chatAct = ''; state.replyTo = null; state.typing = { all: [], team: [] };
    state.unreadCh = { all: 0, team: 0 }; state.chCount = { all: 0, team: 0 };
    state.chatSeq = 0; state.chatBase = true;
    state.channel = 'all'; state.quickOpen = false; state.membersOpen = false; state.sysOpen = false;
    closeActPop();
    Voice.leave();
    renderReplyBar();
    if (state.wsKind === 'room') send({ t: 'leave' });
    stopRejoin();
    state.room = null; state.game = null; state.chat = []; state.selected = ''; state.sheetKey = '';
    state.chatCount = 0;
    state.roomCode = ''; state.you = -1; state.prevGame = null;
    state.lastScores = null; state.lastPhase = '';
    clearRoomChrome();
    closeSheet();
    connectLobby();
    show('lobby');
    renderLobby();
  }

  /* whatever the last room put on the screen goes with it */
  function clearRoomChrome() {
    var bar = $('status-bar');
    if (bar) { clear(bar); bar.className = 'status-bar hidden'; }
    var table = $('game-table');
    if (table) { clear(table); table.classList.add('hidden'); }
    var row = $('players-row');
    if (row) clear(row);
    var sb = $('score-bar');
    if (sb) { clear(sb); sb.classList.add('hidden'); }
    var rv = $('reveal-panel');
    if (rv && rv.parentNode) rv.parentNode.removeChild(rv);
    var scr = $('screen-room');
    if (scr) scr.removeAttribute('data-game');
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

  /* ============================================================
     the social layer: profile, stats, friends, leaderboard,
     match history, room invites and quick play
     ============================================================ */

  var AVATARS = [
    { id: 'lion', e: '🦁' }, { id: 'tiger', e: '🐯' }, { id: 'eagle', e: '🦅' },
    { id: 'wolf', e: '🐺' }, { id: 'fox', e: '🦊' }, { id: 'panda', e: '🐼' },
    { id: 'koala', e: '🐨' }, { id: 'shark', e: '🦈' }, { id: 'dragon', e: '🐉' },
    { id: 'cards', e: '🃏' }, { id: 'dice', e: '🎲' }, { id: 'crown', e: '👑' }
  ];

  function avatarIndex(id) {
    for (var i = 0; i < AVATARS.length; i++) { if (AVATARS[i].id === id) return i; }
    return -1;
  }
  function avatarEmoji(id) {
    var i = avatarIndex(id);
    return i < 0 ? '' : AVATARS[i].e;
  }
  function avatarEl(id, name, cls) {
    var d = el('span', 'soc-av' + (cls ? ' ' + cls : ''));
    var i = avatarIndex(id);
    if (i >= 0) { d.classList.add('av-' + (i % 6 + 1), 'av-emoji'); d.textContent = AVATARS[i].e; }
    else { d.classList.add('av-plain'); d.textContent = (name || '?').slice(0, 1).toUpperCase(); }
    return d;
  }

  var Social = {
    ws: null, live: false, tries: 0, pingTimer: 0,
    profile: null, history: [], friends: [], inReq: [], outReq: [], online: {},
    board: null, boardMe: null, boardTotal: 0,
    clan: null, clanBoard: null, clanErr: '', clanLoading: false, clanBusy: false,
    rating: null, ratingGame: 'domino',
    invited: null, loaded: false, loading: false
  };

  function socGet(path) {
    var sep = path.indexOf('?') >= 0 ? '&' : '?';
    return api(path + sep + 'token=' + encodeURIComponent(state.token));
  }
  function socPost(path, body) {
    var b = body || {};
    b.token = state.token;
    return api(path, b);
  }
  function socErr(code) {
    var map = {
      nouser: 'errNoUser', self: 'errSelf', already: 'errAlready',
      badname: 'errFriendBad', badavatar: 'errFriendBad', auth: 'errAuth',
      offline: 'errOffline', 'too-many': 'errFriendBad'
    };
    return t(map[code] || 'errGeneric');
  }

  /* ---- the social socket: presence, requests, invites ---- */

  function socialStart() {
    if (!state.token) return;
    socialOpen();
    socialLoad();
  }

  function socialStop() {
    if (Social.pingTimer) { clearInterval(Social.pingTimer); Social.pingTimer = 0; }
    if (Social.ws) {
      try { Social.ws.onclose = null; Social.ws.onmessage = null; Social.ws.close(); } catch (e) {}
    }
    Social.ws = null;
    Social.live = false;
    Social.tries = 0;
    Social.profile = null;
    Social.history = [];
    Social.friends = [];
    Social.inReq = [];
    Social.outReq = [];
    Social.online = {};
    Social.board = null;
    Social.boardMe = null;
    Social.invited = null;
    hideInvite();
  }

  function socialOpen() {
    if (!state.token) return;
    var proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
    var ws;
    try {
      ws = new WebSocket(proto + location.host + '/ws?social=1&token=' + encodeURIComponent(state.token));
    } catch (e) { return; }
    Social.ws = ws;
    ws.onopen = function () {
      Social.live = true;
      Social.tries = 0;
      socSend({ t: 'hi' });
      if (Social.pingTimer) clearInterval(Social.pingTimer);
      Social.pingTimer = setInterval(function () {
        if (!Social.ws || Social.ws.readyState !== 1) return;
        socSend({ t: 'ping' });
      }, 20000);
    };
    ws.onmessage = function (ev) {
      var m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      onSocial(m);
    };
    ws.onclose = function () {
      if (Social.ws !== ws) return;
      Social.ws = null;
      Social.live = false;
      if (Social.pingTimer) { clearInterval(Social.pingTimer); Social.pingTimer = 0; }
      if (!state.token) return;
      Social.tries += 1;
      var wait = Math.min(30000, 1500 * Social.tries);
      setTimeout(function () { if (state.token && !Social.live) socialOpen(); }, wait);
    };
    ws.onerror = function () { /* onclose carries the retry */ };
  }

  function socSend(msg) {
    if (Social.ws && Social.ws.readyState === 1) {
      Social.ws.send(JSON.stringify(msg));
      return true;
    }
    return false;
  }

  function onSocial(m) {
    if (m.t === 'social') {
      Social.profile = m.profile || null;
      Social.friends = m.friends || [];
      Social.inReq = m.in || [];
      Social.outReq = m.out || [];
      Social.loaded = true;
      paintMe();
      paintSocialBadges();
      renderProfile();
      renderFriends();
      return;
    }
    if (m.t === 'tourMatch') {
      showInvite({ code: m.code, mode: '2p', fromName: m.opp || '', tour: true, opened: true });
      if (state.screen === 'tour') loadTour();
      return;
    }
    if (m.t === 'tourWon') {
      toast(t('tourWonToast') + ' ' + (m.name || ''));
      socialLoad();
      return;
    }
    if (m.t === 'roomOpen') {
      showInvite({
        code: m.code, mode: m.mode, from: m.from, fromName: m.name,
        avatar: m.avatar, opened: true
      });
      return;
    }
    if (m.t === 'presence') {
      Social.online = m.on || {};
      if (state.screen === 'friends') renderFriends();
      return;
    }
    if (m.t === 'friendReq') {
      toast(m.displayName + ' ' + t('reqIn'));
      socialLoad();
      return;
    }
    if (m.t === 'friendOk') {
      toast(t('friendAdded'));
      socialLoad();
      return;
    }
    if (m.t === 'friendGone') { socialLoad(); return; }
    if (m.t === 'invited') { showInvite(m); return; }
    if (m.t === 'inviteSent') {
      toast(m.online ? t('inviteSent') : t('inviteOffline'));
      return;
    }
    if (m.t === 'inviteFail') {
      toast(m.reason === 'not-friend' ? t('errFriendBad') : t('errNoUser'), true);
      return;
    }
  }

  /* ---- reading the account ---- */

  function socialLoad() {
    if (!state.token || state.offline) return;
    socGet('/me').then(function (r) {
      if (!r || !r.ok) return;
      Social.profile = r.profile || null;
      Social.history = r.history || [];
      (r.blocked || []).forEach(function (nm) { state.muted[nm] = 1; });
      Social.loaded = true;
      paintMe();
      paintSocialBadges();
      renderProfile();
      if (state.screen === 'friends') loadFriends();
    });
  }

  function loadFriends() {
    if (!state.token) return;
    socGet('/friends').then(function (r) {
      if (!r || !r.ok) return;
      Social.profile = r.profile || Social.profile;
      Social.friends = r.friends || [];
      Social.inReq = r.in || [];
      Social.outReq = r.out || [];
      paintSocialBadges();
      renderFriends();
      paintMe();
    });
  }

  function loadBoard(scope) {
    if (!state.token) return;
    if (scope) Social.boardScope = scope;
    var sc = Social.boardScope === 'friends' ? 'friends' : 'all';
    socGet('/leaderboard?limit=20&scope=' + sc).then(function (r) {
      if (!r || !r.ok) { Social.board = []; renderLb(); return; }
      Social.board = r.top || [];
      Social.boardMe = r.me || null;
      Social.boardTotal = r.total || 0;
      renderLb();
    });
  }

  /* ---- who is on right now ---- */

  function isFriendOn(f) {
    if (!f) return false;
    if (Social.online[f.name] !== undefined) return !!Social.online[f.name];
    return !!f.online;
  }

  function whenLabel(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    var now = new Date();
    var a = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var b = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var days = Math.round((b - a) / 86400000);
    if (days <= 0) return t('todayLbl');
    if (days === 1) return t('yestLbl');
    if (days < 7) return t('agoDays').replace('{}', n(days));
    var mm = d.getMonth() + 1;
    return n(d.getDate() + '/' + mm + '/' + d.getFullYear());
  }

  function monthYear(ts) {
    if (!ts) return '—';
    var d = new Date(ts);
    var months = state.lang === 'en'
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      : ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    return months[d.getMonth()] + ' ' + n(d.getFullYear());
  }

  /* ---- the three screens ---- */

  /* ---------------- the cup ---------------- */

  var Tour = { data: null, busy: false };

  function openTour() {
    /* the sheet has to close, or it sits over the cup screen it just opened */
    openMe(false);
    show('tour');
    loadTour();
  }

  function loadTour() {
    var box = $('tour-body');
    if (!box) return;
    api('/tour/state?token=' + encodeURIComponent(state.token || '')).then(function (r) {
      if (!r || !r.ok) { clear(box); box.appendChild(el('div', 'panel soc-empty', t('tourEmpty'))); return; }
      Tour.data = r;
      renderTour();
    });
  }

  function hm(ms) {
    var d = new Date(ms);
    var h = d.getHours(), m = d.getMinutes();
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  function renderTour() {
    var box = $('tour-body');
    if (!box || !Tour.data) return;
    clear(box);
    var tr = Tour.data.tour || {};

    var head = el('div', 'panel tour-head');
    head.appendChild(el('div', 'tour-name', tr.name || t('tourTitle')));
    var line = el('div', 'tour-line');
    /* "0 من 8" reads in the right order in Arabic; "0 / 8" flips under RTL */
    var seats = (tr.entries || []).length + ' ' + t('tourOf') + ' ' + (tr.size || 8);
    line.appendChild(el('span', 'tour-seats', t('tourSeats') + ' ' + seats));
    if (tr.state === 'open') line.appendChild(el('span', 'tour-when', t('tourStarts') + ' ' + hm(tr.startAt)));
    head.appendChild(line);
    box.appendChild(head);

    if (tr.champion) {
      var champ = el('div', 'panel tour-champ');
      champ.appendChild(el('div', 'tc-lbl', t('tourChampion')));
      champ.appendChild(el('div', 'tc-name', tr.champion.name || ''));
      box.appendChild(champ);
    }

    if (tr.state === 'open') {
      var go = btn(Tour.data.me ? t('tourIn') : t('tourEnter'), 'btn gold block' + (Tour.data.me ? ' on' : ''), function () {
        if (Tour.busy) return;
        Tour.busy = true;
        var path = Tour.data.me ? '/tour/leave' : '/tour/enter';
        api(path, { token: state.token }).then(function (r) {
          Tour.busy = false;
          if (r && r.ok) { Tour.data = r; renderTour(); }
          else toast(r && r.error === 'full' ? t('tourFull') : t('errAuth'), true);
        });
      });
      box.appendChild(go);
    }

    var prizes = el('div', 'panel tour-prizes');
    prizes.appendChild(el('h2', 'soc-sec', t('tourPrizes')));
    (tr.prizes || []).forEach(function (p) {
      var row = el('div', 'prize-row');
      row.appendChild(el('span', 'prize-place', '#' + p.place));
      var pb = el('div', 'prize-body');
      pb.appendChild(el('div', 'prize-lbl', p.label));
      if (p.note) pb.appendChild(el('div', 'prize-note', p.note));
      row.appendChild(pb);
      prizes.appendChild(row);
    });
    box.appendChild(prizes);

    if ((tr.rounds || []).length) {
      var br = el('div', 'panel tour-bracket');
      br.appendChild(el('h2', 'soc-sec', t('tourBracket')));
      (tr.rounds || []).forEach(function (slots, ri) {
        br.appendChild(el('div', 'br-round', t('tourRound') + ' ' + (ri + 1)));
        (slots || []).forEach(function (sl) {
          if (!sl) return;
          var row = el('div', 'br-slot');
          var a = sl.a ? sl.a.name : '—';
          var b = sl.b ? sl.b.name : '—';
          row.appendChild(el('span', 'br-a' + (sl.winner && sl.a && sl.winner === sl.a.user ? ' win' : ''), a));
          row.appendChild(el('span', 'br-v', '×'));
          row.appendChild(el('span', 'br-b' + (sl.winner && sl.b && sl.winner === sl.b.user ? ' win' : ''), b));
          if (sl.code) row.appendChild(el('span', 'br-code', sl.code));
          br.appendChild(row);
        });
      });
      box.appendChild(br);
    }
  }

  function openProfile() {
    if (!state.token) return;
    openMe(false);
    show('profile');
    renderProfile();
    socialLoad();
  }
  function openFriends() {
    if (!state.token) return;
    openMe(false);
    show('friends');
    renderFriends();
    loadFriends();
  }
  function openBoard() {
    if (!state.token) return;
    openMe(false);
    show('board');
    renderLb();
    loadBoard();
  }

  function socLoading(box) {
    var w = el('div', 'soc-loading');
    for (var i = 0; i < 3; i++) w.appendChild(el('div', 'sk-row'));
    box.appendChild(w);
  }

  function statTile(label, value, phrase) {
    var d = el('div', 'stat-tile');
    /* one and two carry their own form in Arabic, so the digit would only say
       it twice: those two show the phrase itself instead of a number */
    if (phrase && arWordOnly(value)) {
      d.appendChild(el('b', 'st-num st-word', phrase));
      return d;
    }
    /* plain digits here on purpose: the Arabic-Indic zero is a single dot, and
       a lone dot in a big tile reads as a broken card, not as "0 matches" */
    d.appendChild(el('b', 'st-num', String(value || 0)));
    d.appendChild(el('span', 'st-lbl', label));
    return d;
  }

  function renderProfile() {
    var box = $('profile-body');
    if (!box) return;
    clear(box);
    var p = Social.profile;
    if (!p) { socLoading(box); return; }

    var hero = el('div', 'soc-hero panel');
    hero.appendChild(avatarEl(p.avatar, p.displayName, 'xl'));
    var idb = el('div', 'soc-id');
    idb.appendChild(el('div', 'soc-name', p.displayName));
    idb.appendChild(el('div', 'soc-handle', '@' + p.username));
    idb.appendChild(el('div', 'soc-since', t('memberSince') + ' ' + monthYear(p.since)));
    hero.appendChild(idb);
    var ed = el('button', 'btn ghost tiny soc-edit', t('editProfile'));
    ed.type = 'button';
    ed.addEventListener('click', openProfileEdit);
    hero.appendChild(ed);
    box.appendChild(hero);

    if (p.guest) {
      var gn = el('div', 'panel soc-guest');
      gn.appendChild(el('div', 'sg-title', t('guestTag')));
      gn.appendChild(el('div', 'sg-sub', t('guestNote')));
      var sv = btn(t('saveAccount'), 'btn gold block', function () { openClaim(); });
      gn.appendChild(sv);
      box.appendChild(gn);
    }

    var stats = el('div', 'soc-stats');
    stats.appendChild(statTile(arNoun(p.stats.games, 'match'), p.stats.games, arCount(p.stats.games, 'match')));
    stats.appendChild(statTile(arNoun(p.stats.matchesWon, 'wonMatch'), p.stats.matchesWon, arCount(p.stats.matchesWon, 'wonMatch')));
    stats.appendChild(statTile(arNoun(p.stats.roundsWon, 'wonRound'), p.stats.roundsWon, arCount(p.stats.roundsWon, 'wonRound')));
    /* the best streak is a line, not a tile: "1 أطول سلسلة" reads backwards */
    var bestRow = el('div', 'stat-note stat-best');
    bestRow.textContent = t('stBest') + ': ' + String(p.stats.best || 0);
    box.appendChild(bestRow);
    /* the board only counts matches against people, so the profile says it */
    var vsLine = state.lang === 'en'
      ? t('vsPlayers') + ': ' + t('winsShort') + ' ' + n(p.stats.hWins || 0) + ' ' +
        t('ofWord') + ' ' + n(p.stats.hGames || 0) + ' ' + t('stGames')
      : t('vsPlayers') + ': ' + t('winsShort') + ' ' + arCount(p.stats.hWins || 0, 'match') +
        ' ' + t('ofWord') + ' ' + arCount(p.stats.hGames || 0, 'match');
    stats.appendChild(el('div', 'stat-note', vsLine));
    box.appendChild(stats);

    /* the rating: a number per game, and last month's badge once there is one */
    if (p.rating && p.rating.games) {
      var rp = el('div', 'panel rating-card');
      var rph = el('div', 'rating-card-h');
      rph.appendChild(el('span', null, t('ratingTitle')));
      rph.appendChild(el('span', 'rc-season', seasonLabel(p.rating.season)));
      rp.appendChild(rph);
      var chips = el('div', 'rating-chips');
      GAMES.forEach(function (g) {
        var chip = el('div', 'rating-chip');
        chip.appendChild(el('span', 'rc-game', state.lang === 'en' ? g.en : g.ar));
        chip.appendChild(el('b', 'rc-num', String(Number(p.rating.games[g.id]) || 1000)));
        chips.appendChild(chip);
      });
      rp.appendChild(chips);
      if (p.rating.last && p.rating.last.games) {
        var bestL = bestRating(p.rating.last.games);
        var badge = el('div', 'rating-last');
        badge.innerHTML = '<svg class="i"><use href="#i-crown"/></svg>';
        badge.appendChild(el('span', null, t('ratingLastLine')
          .replace('{}', seasonLabel(p.rating.last.season))
          .replace('{}', state.lang === 'en' ? bestL.g.en : bestL.g.ar)
          .replace('{}', String(bestL.v))));
        rp.appendChild(badge);
      } else {
        rp.appendChild(el('div', 'rating-last none', t('ratingFirst')));
      }
      box.appendChild(rp);
    }

    /* the daily streak, counted from days that ended with a finished match */
    var sd = p.day || { n: 0, today: false };
    var srow = el('div', 'panel soc-streak' + (sd.today ? ' on' : ''));
    srow.appendChild(el('div', 'ss-num', (state.lang === 'en' || (sd.n || 0) >= 3) ? String(sd.n || 0) : ''));
    srow.appendChild(el('div', 'ss-txt', sd.today ? t('streakOn') : t('streakNone')));
    srow.appendChild(el('div', 'ss-lbl', state.lang === 'en' ? t('streakLbl') : arCount(sd.n || 0, 'day')));
    box.appendChild(srow);

    if (Social.profile && (Social.profile.cups || []).length) {
      var cupBox = el('div', 'panel tour-champ');
      cupBox.appendChild(el('div', 'tc-lbl', t('cupLbl')));
      Social.profile.cups.forEach(function (c) {
        var row = el('div', 'cup-row');
        var ic = el('span', 'cup-ic');
        ic.innerHTML = '<svg class="i"><use href="#i-trophy"/></svg>';
        row.appendChild(ic);
        row.appendChild(el('span', 'cup-name', c.name || t('tourTitle')));
        cupBox.appendChild(row);
      });
      box.appendChild(cupBox);
    }

    var pv = el('div', 'panel soc-empty');
    pv.appendChild(el('div', 'se-title', t('privacy')));
    pv.appendChild(el('div', 'fld-sub', t('privacyNote')));
    pv.appendChild(btn(t('deleteAcc'), 'btn ghost small', function () { askDelete(); }));
    box.appendChild(pv);

    box.appendChild(el('h2', 'soc-sec', t('lastMatches')));
    if (!Social.history.length) {
      var empty = el('div', 'panel soc-empty');
      empty.appendChild(el('div', 'se-title', t('noMatches')));
      box.appendChild(empty);
      return;
    }
    var list = el('div', 'hist-list');
    Social.history.forEach(function (h) { list.appendChild(histRow(h)); });
    box.appendChild(list);
  }

  function histRow(h) {
    var g = gameDef(h.game || gameOfMode(h.mode));
    var row = el('div', 'panel hist-row' + (h.won ? ' won' : ''));
    var ic = el('span', 'hist-ic');
    ic.innerHTML = '<svg class="i"><use href="' + g.icon + '"/></svg>';
    row.appendChild(ic);
    var body = el('div', 'hist-body');
    var top = el('div', 'hist-top');
    top.appendChild(el('span', 'hist-game', (state.lang === 'en' ? g.en : g.ar) + ' · ' + modeNameOf(h.mode, state.lang)));
    body.appendChild(top);
    var opps = (h.opp || []).map(function (o) {
      return o.bot ? (t('botWord') + ' ' + o.name.replace(/^بوت\s*/, '')) : o.name;
    });
    var best = 0;
    (h.opp || []).forEach(function (o) { if ((o.score || 0) > best) best = o.score || 0; });
    var line = el('div', 'hist-sub');
    line.appendChild(el('span', null, t('vsLbl') + ' ' + (opps.length ? opps.join(' · ') : '—')));
    line.appendChild(el('span', 'hist-score', n(h.score || 0) + ' : ' + n(best)));
    body.appendChild(line);
    row.appendChild(body);
    var right = el('div', 'hist-right');
    right.appendChild(el('span', 'hist-res' + (h.won ? ' win' : ''), h.won ? t('wonLbl') : t('lostLbl')));
    right.appendChild(el('span', 'hist-when', whenLabel(h.at)));
    row.appendChild(right);
    return row;
  }

  function renderFriends() {
    var box = $('friends-body');
    if (!box) return;
    clear(box);

    var add = el('div', 'panel soc-add');
    var inp = el('input', 'inp');
    inp.id = 'friend-name';
    inp.maxLength = 18;
    inp.setAttribute('autocomplete', 'off');
    inp.setAttribute('placeholder', t('friendPh'));
    var go = el('button', 'btn gold', t('addLbl'));
    go.type = 'button';
    go.addEventListener('click', function () { addFriend(inp.value); });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') addFriend(inp.value); });
    add.appendChild(inp);
    add.appendChild(go);
    box.appendChild(add);

    if (Social.inReq.length) {
      box.appendChild(el('h2', 'soc-sec', t('reqIn')));
      var rl = el('div', 'friend-list');
      Social.inReq.forEach(function (f) {
        var r = el('div', 'panel friend-row');
        r.appendChild(avatarEl(f.avatar, f.displayName, 'md'));
        var nm = el('div', 'fr-name');
        nm.appendChild(el('div', 'fr-dn', f.displayName));
        nm.appendChild(el('div', 'fr-un', '@' + f.name));
        r.appendChild(nm);
        var ok = el('button', 'btn green tiny', t('acceptLbl'));
        ok.type = 'button';
        ok.addEventListener('click', function () { friendAct('/friend/accept', f.name); });
        var no = el('button', 'btn ghost tiny', t('declineLbl'));
        no.type = 'button';
        no.addEventListener('click', function () { friendAct('/friend/decline', f.name); });
        r.appendChild(ok);
        r.appendChild(no);
        rl.appendChild(r);
      });
      box.appendChild(rl);
    }

    box.appendChild(el('h2', 'soc-sec', t('myFriends')));
    if (!Social.friends.length) {
      var empty = el('div', 'panel soc-empty');
      empty.appendChild(el('div', 'se-title', t('noFriends')));
      box.appendChild(empty);
    } else {
      var fl = el('div', 'friend-list');
      Social.friends.forEach(function (f) {
        var on = isFriendOn(f);
        var r = el('div', 'panel friend-row' + (on ? ' live' : ''));
        r.appendChild(avatarEl(f.avatar, f.displayName, 'md'));
        var nm = el('div', 'fr-name');
        var dn = el('div', 'fr-dn');
        dn.appendChild(el('span', null, f.displayName));
        dn.appendChild(el('i', 'podot' + (on ? ' live' : '')));
        nm.appendChild(dn);
        nm.appendChild(el('div', 'fr-un', (on ? t('onLbl') : t('offLbl')) + ' · ' + n(f.matchesWon || 0) + ' ' + t('winsShort')));
        r.appendChild(nm);
        if (state.roomCode) {
          var iv = el('button', 'btn gold tiny', t('inviteLbl'));
          iv.type = 'button';
          iv.addEventListener('click', function () { sendInvite(f.name); });
          r.appendChild(iv);
        }
        var rm = el('button', 'btn ghost tiny', t('removeLbl'));
        rm.type = 'button';
        rm.addEventListener('click', function () { friendAct('/friend/remove', f.name); });
        r.appendChild(rm);
        fl.appendChild(r);
      });
      box.appendChild(fl);
    }

    if (Social.outReq.length) {
      box.appendChild(el('h2', 'soc-sec', t('pendingOut')));
      var ol = el('div', 'soc-out');
      Social.outReq.forEach(function (f) { ol.appendChild(el('span', 'out-chip', f.displayName)); });
      box.appendChild(ol);
    }
  }

  function renderLb() {
    var box = $('board-body');
    if (!box) return;
    clear(box);
    if (!Social.board) { socLoading(box); return; }

    /* two boards in one screen: everyone, or only the people you added */
    var tabs = el('div', 'lb-scope');
    [['all', t('scopeAll')], ['friends', t('scopeFriends')]].forEach(function (pair) {
      var b = el('button', 'lb-tab' + ((Social.boardScope || 'all') === pair[0] ? ' on' : ''), pair[1]);
      b.type = 'button';
      b.addEventListener('click', function () {
        if ((Social.boardScope || 'all') === pair[0]) return;
        Social.boardScope = pair[0];
        Social.board = null;
        renderLb();
        loadBoard(pair[0]);
      });
      tabs.appendChild(b);
    });
    box.appendChild(tabs);

    if (!Social.board.length) {
      var empty = el('div', 'panel soc-empty');
      empty.appendChild(el('div', 'se-title', t(Social.boardScope === 'friends' ? 'boardFriendsNone' : 'boardNone')));
      box.appendChild(empty);
      return;
    }
    var list = el('div', 'lb-list panel');
    Social.board.forEach(function (r) {
      list.appendChild(lbRow(r, state.user && r.name.toLowerCase() === state.user.toLowerCase()));
    });
    box.appendChild(list);

    var me = Social.boardMe;
    var inTop = false;
    Social.board.forEach(function (r) { if (state.user && r.name.toLowerCase() === state.user.toLowerCase()) inTop = true; });
    if (me && !inTop) {
      var mine = el('div', 'lb-mine');
      mine.appendChild(el('div', 'lb-mine-h', t('yourRank')));
      var wrap = el('div', 'lb-list panel');
      wrap.appendChild(lbRow(me, true));
      mine.appendChild(wrap);
      box.appendChild(mine);
    } else if (!me) {
      box.appendChild(el('div', 'soc-note', t('notRanked')));
    }
  }

  function lbRow(r, mine) {
    var row = el('div', 'lb-row' + (mine ? ' mine' : '') + (r.rank <= 3 ? ' top' + r.rank : ''));
    row.appendChild(el('span', 'lb-rank', r.rank <= 3 ? '' : n(r.rank)));
    if (r.rank <= 3) row.lastChild.innerHTML = '<svg class="i"><use href="#i-crown"/></svg>';
    row.appendChild(avatarEl(r.avatar, r.displayName, 'md'));
    var nm = el('div', 'lb-name');
    var dn = el('div', 'lb-dn');
    dn.appendChild(el('span', null, r.displayName));
    if (r.clan) dn.appendChild(el('span', 'clantag', r.clan));
    nm.appendChild(dn);
    nm.appendChild(el('div', 'lb-un', '@' + r.name));
    row.appendChild(nm);
    var sc = el('div', 'lb-score');
    sc.appendChild(el('b', null, n(r.matchesWon || 0)));
    sc.appendChild(el('span', null, t('winsShort')));
    row.appendChild(sc);
    return row;
  }

  /* ---------------- the rating ---------------- */

  Object.assign(T, {
    ratingTitle:    ['التقييم', 'Rating'],
    ratingSub:      ['رقم لكل لعبة، بيتصفّر أول كل شهر', 'One number per game, reset on the first of each month'],
    ratingSeason:   ['الموسم', 'Season'],
    ratingResets:   ['بيتصفّر أول الشهر الجاي', 'Resets on the 1st'],
    ratingYours:    ['تقييمك في', 'Your rating in'],
    ratingRank:     ['المركز {} من {}', 'Rank {} of {}'],
    ratingNone:     ['لسه من غير تقييم — العب ماتش كامل مع حد', 'No rating yet — finish a full match with a person'],
    ratingBoard:    ['أحسن اللاعبين', 'Top players'],
    ratingBoardNone:['لسه محدش خلّص ماتش كامل الشهر ده', 'Nobody has finished a full match this month yet'],
    ratingLastLine: ['{} — أعلى حاجة كانت {} {}', '{} — your best was {} {}'],
    ratingFirst:    ['ده أول موسم ليك', 'Your first season'],
    ratingNote:     ['الماتشات ضد البوت مش بتتحسب', 'Matches against the bot do not count']
  });

  function seasonLabel(key) {
    var months = state.lang === 'en'
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      : ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    var m = /^(\d{4})-(\d{2})$/.exec(String(key || ''));
    if (!m) return String(key || '');
    var idx = Math.max(0, Math.min(11, Number(m[2]) - 1));
    return months[idx] + ' ' + n(m[1]);
  }

  function bestRating(games) {
    var best = null;
    GAMES.forEach(function (g) {
      var v = Number(games[g.id]) || 0;
      if (!best || v > best.v) best = { g: g, v: v };
    });
    return best || { g: GAMES[0], v: 1000 };
  }

  function gameName(id) {
    var g = gameDef(id);
    return state.lang === 'en' ? g.en : g.ar;
  }

  function loadRating(game) {
    if (!state.token) return;
    if (game) Social.ratingGame = game;
    var g = Social.ratingGame || 'domino';
    socGet('/rating?game=' + encodeURIComponent(g)).then(function (r) {
      if (!r || !r.ok) { Social.rating = null; renderRating(); return; }
      Social.rating = r;
      Social.ratingGame = r.game;
      renderRating();
    });
  }

  function openRating() {
    if (!state.token) return;
    openMe(false);
    show('rating');
    renderRating();
    loadRating();
  }

  function renderRating() {
    var box = $('rating-body');
    if (!box) return;
    clear(box);
    var d = Social.rating;
    if (!d) { socLoading(box); return; }

    var head = el('div', 'panel rating-season');
    head.appendChild(el('div', 'rs-lbl', t('ratingSeason')));
    head.appendChild(el('div', 'rs-name', seasonLabel(d.season)));
    head.appendChild(el('div', 'rs-note', t('ratingResets')));
    box.appendChild(head);

    var tabs = el('div', 'lb-scope');
    GAMES.forEach(function (g) {
      var b = el('button', 'lb-tab' + (d.game === g.id ? ' on' : ''), state.lang === 'en' ? g.en : g.ar);
      b.type = 'button';
      b.addEventListener('click', function () {
        if (d.game === g.id) return;
        Social.rating = null;
        renderRating();
        loadRating(g.id);
      });
      tabs.appendChild(b);
    });
    box.appendChild(tabs);

    var mine = Number(d.mine && d.mine.games ? d.mine.games[d.game] : d.base) || d.base;
    var card = el('div', 'panel rating-mine');
    card.appendChild(el('div', 'rm-lbl', t('ratingYours') + ' ' + gameName(d.game)));
    card.appendChild(el('div', 'rm-num', String(mine)));
    if (d.me) {
      card.appendChild(el('div', 'rm-rank', t('ratingRank')
        .replace('{}', String(d.me.rank)).replace('{}', String(d.me.total))));
    } else {
      card.appendChild(el('div', 'rm-rank none', t('ratingNone')));
    }
    card.appendChild(el('div', 'rm-note', t('ratingNote')));
    if (d.mine && d.mine.last && d.mine.last.games) {
      var bestL = bestRating(d.mine.last.games);
      card.appendChild(el('div', 'rm-last', t('ratingLastLine')
        .replace('{}', seasonLabel(d.mine.last.season))
        .replace('{}', state.lang === 'en' ? bestL.g.en : bestL.g.ar)
        .replace('{}', String(bestL.v))));
    } else {
      card.appendChild(el('div', 'rm-last none', t('ratingFirst')));
    }
    box.appendChild(card);

    var bh = el('div', 'clan-sec-h');
    bh.appendChild(el('span', null, t('ratingBoard')));
    box.appendChild(bh);
    if (!d.board || !d.board.length) {
      box.appendChild(el('div', 'soc-note', t('ratingBoardNone')));
      return;
    }
    var list = el('div', 'lb-list panel');
    d.board.forEach(function (r, i) {
      var mineRow = state.user && String(r.name).toLowerCase() === String(state.user).toLowerCase();
      var row = el('div', 'lb-row' + (mineRow ? ' mine' : '') + (i < 3 ? ' top' + (i + 1) : ''));
      row.appendChild(el('span', 'lb-rank', String(r.rank)));
      row.appendChild(avatarEl(r.avatar, r.displayName, 'md'));
      var nm = el('div', 'lb-name');
      nm.appendChild(el('div', 'lb-dn', r.displayName));
      nm.appendChild(el('div', 'lb-un', '@' + r.name));
      row.appendChild(nm);
      var sc = el('div', 'lb-score');
      sc.appendChild(el('b', null, String(r.rating)));
      sc.appendChild(el('span', null, t('ratingTitle')));
      row.appendChild(sc);
      list.appendChild(row);
    });
    box.appendChild(list);

    if (d.me) {
      var inTop = d.board.some(function (r) { return String(r.name).toLowerCase() === String(state.user || '').toLowerCase(); });
      if (!inTop) {
        var pin = el('div', 'lb-mine');
        pin.appendChild(el('div', 'lb-mine-h', t('yourRank')));
        var wrap = el('div', 'lb-list panel');
        var prow = el('div', 'lb-row mine');
        prow.appendChild(el('span', 'lb-rank', String(d.me.rank)));
        prow.appendChild(el('div', 'lb-name', '@' + state.user));
        var psc = el('div', 'lb-score');
        psc.appendChild(el('b', null, String(d.me.rating)));
        psc.appendChild(el('span', null, t('ratingTitle')));
        prow.appendChild(psc);
        wrap.appendChild(prow);
        pin.appendChild(wrap);
        box.appendChild(pin);
      }
    }
  }

  /* ---------------- the clan ---------------- */

  Object.assign(T, {
    clanTitle:      ['الشلة', 'Clan'],
    clanSub:        ['شلتك: اسم واحد ومجموع نقاط واحد', 'Your clan: one name, one shared score'],
    clanNoneSub:    ['لسه ملكش شلة. اعمل واحدة أو انضم بكود من صاحبك.', 'You are not in a clan yet. Start one, or join with a friend\u2019s code.'],
    clanCreate:     ['اعمل شلة', 'Start a clan'],
    clanName:       ['اسم الشلة', 'Clan name'],
    clanCreateBtn:  ['اعملها', 'Create it'],
    clanJoin:       ['انضم بكود', 'Join with a code'],
    clanCodePh:     ['الكود (٥ حروف)', 'Code (5 letters)'],
    clanJoinBtn:    ['انضم', 'Join'],
    clanCodeLbl:    ['كود الدعوة', 'Invite code'],
    clanCopy:       ['دوس على الكود عشان تنسخه', 'Tap the code to copy it'],
    clanCopied:     ['الكود اتنسخ', 'Code copied'],
    clanPoints:     ['نقاط الشلة', 'Clan score'],
    clanMembers:    ['الأعضاء', 'Members'],
    clanCapNote:    ['الشلة بتاخد {} عضو', 'A clan holds up to {} members'],
    clanOwner:      ['الكبير', 'Owner'],
    clanMemberWord: ['عضو', 'members'],
    clanKick:       ['شيله من الشلة', 'Remove from clan'],
    clanKickAsk:    ['تشيل {} من الشلة؟', 'Remove {} from the clan?'],
    clanKickYes:    ['شيله', 'Remove'],
    clanLeave:      ['أسيب الشلة', 'Leave clan'],
    clanLeaveAsk:   ['لو سيبت الشلة، نقاطك هتخرج من مجموعها.', 'If you leave, your points come out of the clan score.'],
    clanDisband:    ['حل الشلة', 'Disband clan'],
    clanDisbandAsk: ['لو حليت الشلة، كل الأعضاء هيخرجوا والمجموع هيضيع.', 'Disbanding sends every member out and the shared score goes with it.'],
    clanBoardTitle: ['أقوى الشلل', 'Top clans'],
    clanBoardNone:  ['لسه مفيش شلل على الموقع', 'No clans yet'],
    clanBad:        ['اسم الشلة لازم من ٢ لـ ٢٠ حرف', 'A clan name needs 2 to 20 letters'],
    clanTaken:      ['الاسم ده متاخد، جرب اسم تاني', 'That name is taken, try another'],
    clanAlready:    ['انت في شلة بالفعل', 'You are already in a clan'],
    clanFull:       ['الشلة كاملة', 'That clan is full'],
    clanNoCode:     ['مفيش شلة بالكود ده', 'No clan with that code'],
    clanNotOwner:   ['الكبير بس اللي يعمل ده', 'Only the owner can do that'],
    clanNotIn:      ['اللاعب ده مش في الشلة', 'That player is not in this clan'],
    clanSlow:       ['استنى شوية وحاول تاني', 'Slow down and try again'],
    clanBusy:       ['حصلت مشكلة، جرب تاني', 'Something went wrong, try again'],
    clanFail:       ['مش قادر أجيب الشلة دلوقتي', 'Could not load the clan right now'],
    retry:          ['جرب تاني', 'Try again']
  });

  /* a lone Arabic zero reads as a dot, so the scores on this screen stay latin */
  function plainNum(v) { return String(Math.round(Number(v) || 0)); }

  function clanErr(code) {
    var map = {
      badname: 'clanBad', taken: 'clanTaken', already: 'clanAlready', busy: 'clanBusy',
      full: 'clanFull', 'no-clan': 'clanNoCode', 'not-owner': 'clanNotOwner',
      'not-in-clan': 'clanNotIn', slowdown: 'clanSlow', auth: 'errAuth', offline: 'errOffline'
    };
    return t(map[code] || 'clanBusy');
  }

  function loadClan() {
    if (!state.token) return;
    Social.clanLoading = true;
    renderClan();
    socGet('/clan').then(function (r) {
      Social.clanLoading = false;
      if (!r || !r.ok) { Social.clanErr = (r && r.error) || 'offline'; renderClan(); return; }
      Social.clanErr = '';
      Social.clan = r.clan || null;
      Social.clanBoard = r.board || [];
      renderClan();
    });
  }

  function openClan() {
    if (!state.token) return;
    openMe(false);
    show('clan');
    renderClan();
    loadClan();
  }

  function clanDo(path, body) {
    if (Social.clanBusy) return;
    Social.clanBusy = true;
    socPost(path, body).then(function (r) {
      Social.clanBusy = false;
      if (!r || !r.ok) { toast(clanErr(r && r.error), true); return; }
      if (r.clan !== undefined) Social.clan = r.clan || null;
      if (r.board) Social.clanBoard = r.board;
      Social.clanErr = '';
      renderClan();
      loadClan();
    });
  }

  function copyClanCode(code) {
    function done() { toast(t('clanCopied')); }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(done, function () { toast(code); });
        return;
      }
    } catch (e) { /* fall through to showing it */ }
    toast(code);
  }

  function askClanKick(m) {
    openInfo(t('clanKick'), function (body) {
      body.appendChild(el('div', 'fld-sub', t('clanKickAsk').replace('{}', m.displayName || m.name)));
      body.appendChild(btn(t('clanKickYes'), 'btn danger block', function () {
        closeInfo();
        clanDo('/clan/kick', { name: m.name });
      }));
    });
  }

  function askClanOut(disband) {
    openInfo(t(disband ? 'clanDisband' : 'clanLeave'), function (body) {
      body.appendChild(el('div', 'fld-sub', t(disband ? 'clanDisbandAsk' : 'clanLeaveAsk')));
      body.appendChild(btn(t(disband ? 'clanDisband' : 'clanLeave'), 'btn danger block', function () {
        closeInfo();
        clanDo(disband ? '/clan/disband' : '/clan/leave', {});
      }));
    });
  }

  function clanForms(box) {
    box.appendChild(el('div', 'soc-note', t('clanNoneSub')));

    var cr = el('div', 'panel clan-card');
    cr.appendChild(el('div', 'clan-card-h', t('clanCreate')));
    var nameIn = el('input', 'inp');
    nameIn.type = 'text';
    nameIn.maxLength = 20;
    nameIn.autocomplete = 'off';
    nameIn.placeholder = t('clanName');
    cr.appendChild(nameIn);
    cr.appendChild(btn(t('clanCreateBtn'), 'btn gold block', function () {
      var nm = String(nameIn.value || '').replace(/\s+/g, ' ').trim();
      if (nm.length < 2) { toast(t('clanBad'), true); return; }
      clanDo('/clan/create', { name: nm });
    }));
    box.appendChild(cr);

    var jn = el('div', 'panel clan-card');
    jn.appendChild(el('div', 'clan-card-h', t('clanJoin')));
    var codeIn = el('input', 'inp clan-code-in');
    codeIn.type = 'text';
    codeIn.maxLength = 5;
    codeIn.autocomplete = 'off';
    codeIn.spellcheck = false;
    codeIn.placeholder = t('clanCodePh');
    jn.appendChild(codeIn);
    jn.appendChild(btn(t('clanJoinBtn'), 'btn block', function () {
      if (needAccount(t('needAcctClan'))) return;
      var cd = String(codeIn.value || '').trim().toUpperCase();
      if (cd.length < 4) { toast(t('clanNoCode'), true); return; }
      clanDo('/clan/join', { code: cd });
    }));
    box.appendChild(jn);
  }

  function clanHead(box, c) {
    var me = String(state.user || '').toLowerCase();
    var iAmOwner = String(c.owner || '').toLowerCase() === me;
    var card = el('div', 'panel clan-card');

    var top = el('div', 'clan-top');
    top.appendChild(el('div', 'clan-mark', String(c.name || '?').slice(0, 1).toUpperCase()));
    var tw = el('div', 'clan-top-txt');
    tw.appendChild(el('div', 'clan-name', c.name));
    var sub = el('div', 'clan-sub');
    sub.appendChild(el('span', 'clan-sub-l', t('clanCodeLbl')));
    var chip = el('button', 'clan-code', c.code);
    chip.type = 'button';
    chip.title = t('clanCopy');
    chip.addEventListener('click', function () { copyClanCode(c.code); });
    sub.appendChild(chip);
    tw.appendChild(sub);
    top.appendChild(tw);
    card.appendChild(top);

    var score = el('div', 'clan-score');
    score.appendChild(el('b', null, plainNum(c.points || 0)));
    score.appendChild(el('span', null, t('clanPoints')));
    card.appendChild(score);
    card.appendChild(el('div', 'clan-cap', t('clanCapNote').replace('{}', arCount(c.cap || 20, 'member'))));

    var mh = el('div', 'clan-sec-h');
    mh.appendChild(el('span', null, t('clanMembers')));
    mh.appendChild(el('span', 'clan-count', n((c.members || []).length) + '/' + n(c.cap || 20)));
    card.appendChild(mh);

    (c.members || []).forEach(function (m) {
      var mine = String(m.name || '').toLowerCase() === me;
      var row = el('div', 'clan-mem' + (m.owner ? ' owner' : '') + (mine ? ' mine' : ''));
      row.appendChild(avatarEl(m.avatar, m.displayName, 'sm'));
      var nm = el('div', 'cm-name');
      nm.appendChild(el('div', 'cm-dn', (m.displayName || m.name) + (mine ? ' (' + t('you') + ')' : '')));
      nm.appendChild(el('div', 'cm-un', '@' + m.name));
      row.appendChild(nm);
      if (m.owner) row.appendChild(el('span', 'cm-crown', t('clanOwner')));
      var pts = el('div', 'cm-pts');
      pts.appendChild(el('b', null, plainNum(m.points || 0)));
      pts.appendChild(el('span', null, t('points')));
      row.appendChild(pts);
      if (iAmOwner && !m.owner) {
        var kx = el('button', 'kickx', '\u00d7');
        kx.type = 'button';
        kx.title = t('clanKick');
        kx.addEventListener('click', function () { askClanKick(m); });
        row.appendChild(kx);
      }
      card.appendChild(row);
    });

    var acts = el('div', 'clan-acts');
    acts.appendChild(btn(t('clanLeave'), 'btn ghost small', function () { askClanOut(false); }));
    if (iAmOwner) acts.appendChild(btn(t('clanDisband'), 'btn danger small', function () { askClanOut(true); }));
    card.appendChild(acts);
    box.appendChild(card);
  }

  function clanBoardList(box, c) {
    var head = el('div', 'clan-sec-h clan-board-h');
    head.appendChild(el('span', null, t('clanBoardTitle')));
    box.appendChild(head);
    var rows = Social.clanBoard || [];
    if (!rows.length) { box.appendChild(el('div', 'soc-note', t('clanBoardNone'))); return; }
    var list = el('div', 'lb-list panel');
    rows.forEach(function (r, i) {
      var mine = !!c && r.code === c.code;
      var row = el('div', 'lb-row' + (mine ? ' mine' : '') + (i < 3 ? ' top' + (i + 1) : ''));
      row.appendChild(el('span', 'lb-rank', i < 3 ? '' : n(i + 1)));
      if (i < 3) row.lastChild.innerHTML = '<svg class="i"><use href="#i-crown"/></svg>';
      var nm = el('div', 'lb-name');
      nm.appendChild(el('div', 'lb-dn', r.name));
      nm.appendChild(el('div', 'lb-un', n(r.members || 0) + ' ' + t('clanMemberWord')));
      row.appendChild(nm);
      var sc = el('div', 'lb-score');
      sc.appendChild(el('b', null, plainNum(r.points || 0)));
      sc.appendChild(el('span', null, t('points')));
      row.appendChild(sc);
      list.appendChild(row);
    });
    box.appendChild(list);
  }

  function renderClan() {
    var box = $('clan-body');
    if (!box) return;
    clear(box);
    if (!state.token) return;
    if (Social.clanLoading && !Social.clanBoard && !Social.clan) { socLoading(box); return; }
    if (Social.clanErr && !Social.clan) {
      var bad = el('div', 'panel soc-empty');
      bad.appendChild(el('div', 'se-title', t('clanFail')));
      bad.appendChild(btn(t('retry'), 'btn ghost small', function () { loadClan(); }));
      box.appendChild(bad);
      return;
    }
    var c = Social.clan;
    if (c) clanHead(box, c);
    else clanForms(box);
    clanBoardList(box, c);
  }

  function friendAct(path, name) {
    socPost(path, { name: name }).then(function (r) {
      if (!r || !r.ok) { toast(socErr(r && r.error), true); return; }
      if (path === '/friend/remove') { toast(t('savedOk')); }
      if (r.friends) {
        Social.profile = r.profile || Social.profile;
        Social.friends = r.friends || [];
        Social.inReq = r.in || [];
        Social.outReq = r.out || [];
        paintSocialBadges();
        renderFriends();
      } else {
        loadFriends();
      }
    });
  }

  /* a guest can play anything, but friends, clans and the rating only exist on
     a saved account, so those three ask for one at the moment it matters */
  function needAccount(why) {
    if (!state.guest) return false;
    openClaim(why);
    return true;
  }

  function addFriend(name) {
    if (needAccount(t('needAcctFriend'))) return;
    var v = String(name || '').trim().replace(/^@/, '');
    if (!v) return;
    socPost('/friend/add', { name: v }).then(function (r) {
      if (!r || !r.ok) { toast(socErr(r && r.error), true); return; }
      toast(r.friends ? t('friendAdded') : t('friendReqSent'));
      var inp = $('friend-name');
      if (inp) inp.value = '';
      loadFriends();
    });
  }

  function sendInvite(name) {
    if (!state.roomCode) { toast(t('inviteNeedRoom'), true); return; }
    var mode = (state.room && state.room.mode) || state.mode;
    if (!socSend({ t: 'invite', to: name, code: state.roomCode, mode: mode })) {
      toast(t('errConn'), true);
      return;
    }
    toast(t('inviteSent'));
  }

  function paintSocialBadges() {
    var fb = $('friends-badge');
    if (fb) {
      var nreq = Social.inReq.length;
      fb.textContent = nreq ? n(nreq) : '';
      fb.classList.toggle('hidden', !nreq);
    }
    var bd = $('board-badge');
    if (bd) {
      bd.textContent = Social.boardMe ? '#' + n(Social.boardMe.rank) : '';
      bd.classList.toggle('hidden', !Social.boardMe);
    }
    var pb = $('profile-badge');
    if (pb && Social.profile) {
      pb.textContent = n(Social.profile.stats.matchesWon || 0);
      pb.classList.toggle('zero', !Social.profile.stats.matchesWon);
    }
  }

  /* ---- editing the profile ---- */

  function openProfileEdit() {
    var p = Social.profile;
    if (!p) return;
    var picked = p.avatar || '';
    openInfo(t('editProfile'), function (body) {
      body.appendChild(el('div', 'fld-label', t('avatarLbl')));
      var grid = el('div', 'av-grid');
      var nodes = [];
      AVATARS.forEach(function (a) {
        var b = el('button', 'av-pick' + (picked === a.id ? ' on' : ''), a.e);
        b.type = 'button';
        b.addEventListener('click', function () {
          picked = (picked === a.id ? '' : a.id);
          nodes.forEach(function (x) { x.classList.toggle('on', x === b && !!picked); });
        });
        nodes.push(b);
        grid.appendChild(b);
      });
      body.appendChild(grid);
      body.appendChild(el('label', 'fld-label', t('displayName')));
      var inp = el('input', 'inp');
      inp.id = 'pf-name';
      inp.maxLength = 20;
      inp.value = p.displayName || p.username;
      body.appendChild(inp);
      var save = el('button', 'btn gold block', t('saveLbl'));
      save.type = 'button';
      save.addEventListener('click', function () {
        socPost('/profile', { displayName: String(inp.value || '').trim(), avatar: picked }).then(function (r) {
          if (!r || !r.ok) { toast(socErr(r && r.error), true); return; }
          Social.profile = r.profile || Social.profile;
          paintMe();
          paintSocialBadges();
          renderProfile();
          closeInfo();
          toast(t('savedOk'));
          loadFriends();
        });
      });
      body.appendChild(save);
    });
  }

  /* ---- an invite that arrives while you are doing something else ---- */

  function showInvite(inv) {
    Social.invited = inv;
    var b = $('invite-banner');
    if (!b) return;
    var av = $('ib-av');
    if (av) {
      var d = avatarEl(inv.avatar, inv.fromName, 'sm');
      av.className = d.className;
      av.textContent = d.textContent;
    }
    if ($('ib-name')) $('ib-name').textContent = inv.fromName || inv.from;
    var mode = inv.mode ? modeNameOf(inv.mode, state.lang) : '';
    if ($('ib-sub')) {
      $('ib-sub').textContent = inv.tour
        ? t('tourMatchSub') + ' · ' + (inv.code || '')
        : (inv.opened ? t('openedRoom') : t('invitedYou')) + ' ' +
          (inv.code || '') + (mode ? ' · ' + mode : '');
    }
    b.classList.remove('hidden');
  }

  function hideInvite() {
    Social.invited = null;
    var b = $('invite-banner');
    if (b) b.classList.add('hidden');
  }

  function acceptInvite() {
    var inv = Social.invited;
    if (!inv || !inv.code) return;
    hideInvite();
    if (state.screen === 'room') leaveRoom();
    joinRoom(String(inv.code).toUpperCase(), inv.tour ? { mode: inv.mode || '2p' } : null);
    show('room');
  }

  /* ---- quick play: one tap into the next open table ---- */

  function quickPlay() {
    var g = gameDef(gameSel);
    var mode = g.modes[0];
    if (state.wsKind !== 'lobby' || !state.ws || state.ws.readyState !== 1) {
      connectLobby();
      setTimeout(function () { send({ t: 'quick', mode: mode }); }, 700);
    } else {
      send({ t: 'quick', mode: mode });
    }
    toast(t('quickFinding'));
  }

  /* ---------------- wiring ---------------- */

  function wire() {
    if ($('btn-profile')) $('btn-profile').addEventListener('click', openProfile);
    if ($('btn-friends')) $('btn-friends').addEventListener('click', openFriends);
    if ($('btn-board')) $('btn-board').addEventListener('click', openBoard);
    if ($('btn-clan')) $('btn-clan').addEventListener('click', openClan);
    if ($('btn-rating')) $('btn-rating').addEventListener('click', openRating);
    if ($('btn-tour')) $('btn-tour').addEventListener('click', openTour);
    if ($('btn-forgot')) $('btn-forgot').addEventListener('click', openRecover);
    if ($('btn-quickplay')) $('btn-quickplay').addEventListener('click', quickPlay);
    if ($('ib-join')) $('ib-join').addEventListener('click', acceptInvite);
    if ($('ib-x')) $('ib-x').addEventListener('click', hideInvite);
    var backs = document.querySelectorAll('[data-back]');
    for (var bi = 0; bi < backs.length; bi++) {
      backs[bi].addEventListener('click', function () { show(this.getAttribute('data-back')); });
    }
    $('btn-theme').addEventListener('click', function () {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      applyTheme();
    });
    $('btn-lang').addEventListener('click', function () {
      state.lang = state.lang === 'ar' ? 'en' : 'ar';
      try { localStorage.setItem('domino.lang', state.lang); } catch (e) {}
      applyLang();
    });
    $('btn-sound').addEventListener('click', function () { setSound(!state.sound); });
    if ($('room-mute')) $('room-mute').addEventListener('click', function () {
      var on = setSound(!state.sound);
      toast(on ? t('soundOn') : t('soundOff'));
    });
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
      window.addEventListener(ev, function () { Sound.resume(); }, { once: true, passive: true });
    });
    if ($('btn-me')) $('btn-me').addEventListener('click', function () {
      openMe($('me-sheet').classList.contains('hidden'));
    });
    if ($('btn-me-close')) $('btn-me-close').addEventListener('click', function () { openMe(false); });
    if ($('me-sheet')) $('me-sheet').addEventListener('click', function (e) {
      if (e.target === $('me-sheet')) openMe(false);
    });
    if ($('btn-rules')) $('btn-rules').addEventListener('click', openKonkanRules);
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      openMe(false);
      closeInfo();
    });
    $('btn-logout').addEventListener('click', doLogout);
    $('btn-login').addEventListener('click', doLogin);
    $('btn-signup').addEventListener('click', doSignup);
    if ($('btn-playnow')) $('btn-playnow').addEventListener('click', function () { guestStart('', true); });
    if ($('guest-save')) $('guest-save').addEventListener('click', function () { openClaim(); });
    if ($('guest-chip')) $('guest-chip').addEventListener('click', function () { openClaim(); });
    $('login-pass').addEventListener('keydown', function (e) { if (e.key === 'Enter') doLogin(); });
    $('login-user').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('login-pass').focus(); });

    $('btn-back-modes').addEventListener('click', function () { show('modes'); });
    $('btn-create-public').addEventListener('click', function () {
      if (offlineGuard()) return;
      if (!send({ t: 'create', mode: state.mode, private: false })) toast(t('errConn'), true);
    });
    $('btn-create-private').addEventListener('click', function () {
      if (offlineGuard()) return;
      if (!send({ t: 'create', mode: state.mode, private: true })) toast(t('errConn'), true);
    });
    $('btn-join').addEventListener('click', function () {
      if (offlineGuard()) return;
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
    if ($('bot-level-btn')) $('bot-level-btn').addEventListener('click', function (e) {
      e.stopPropagation();
      var m = $('bot-level-menu');
      if (!m) return;
      syncBotCtl();
      var open = m.classList.toggle('hidden') === false;
      this.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('click', function () {
      var m = $('bot-level-menu');
      if (!m) return;
      m.classList.add('hidden');
      var b = $('bot-level-btn');
      if (b) b.setAttribute('aria-expanded', 'false');
    });
    if ($('bot-level')) $('bot-level').addEventListener('change', function () {
      state.botLevel = $('bot-level').value;
      if (state.local) { state.local.level = state.botLevel; return; }
      send({ t: 'botLevel', level: state.botLevel });
    });
    if ($('btn-share')) $('btn-share').addEventListener('click', openShare);
    if ($('btn-points')) $('btn-points').addEventListener('click', openPoints);
    window.addEventListener('resize', function () {
      if (state.screen !== 'room') return;
      fitChain();
      fitHand();
    });
    if ($('btn-solo')) $('btn-solo').addEventListener('click', startSolo);
    if ($('btn-offline-login')) $('btn-offline-login').addEventListener('click', goOffline);
    var offBtns = document.querySelectorAll('#offline-note [data-off]');
    for (var oi = 0; oi < offBtns.length; oi++) {
      offBtns[oi].addEventListener('click', function (e) {
        localStart(e.currentTarget.getAttribute('data-off'), state.botLevel);
      });
    }
    window.addEventListener('online', function () { paintOfflineNote(); toast(t('offlineNote'), false); });
    window.addEventListener('offline', function () { paintOfflineNote(); toast(t('offlineNow'), true); });
    if ($('info-close')) $('info-close').addEventListener('click', closeInfo);
    if ($('info-modal')) $('info-modal').addEventListener('click', function (e) {
      if (e.target === $('info-modal')) closeInfo();
    });
    $('btn-send').addEventListener('click', sendChat);
    var emos = document.querySelectorAll('#emoji-row .emo');
    for (var ei = 0; ei < emos.length; ei++) {
      emos[ei].addEventListener('click', function (e) {
        var v = e.currentTarget.getAttribute('data-emo') || '';
        var inp = $('chat-text');
        if (!v || !inp) return;
        inp.value = v;
        sendChat();
      });
    }
    $('chat-text').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); sendChat(); }
    });
    var micBtn = $('btn-mic');
    if (micBtn) {
      var micHeld = false, micCancel = false, micX = 0;
      var recHint = function (txt, cancel) {
        var h = $('rec-hint');
        if (h) h.textContent = txt || '';
        var bar = $('rec-bar');
        if (bar) bar.classList.toggle('cancel', !!cancel);
      };
      micBtn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (micHeld) return;
        micHeld = true; micCancel = false; micX = e.clientX;
        try { micBtn.setPointerCapture(e.pointerId); } catch (err) {}
        var rb = $('rec-bar');
        if (rb) rb.classList.add('holding');
        Rec.start();
        recHint(t('recHold'), false);
        Sound.play('rec');
      });
      micBtn.addEventListener('pointermove', function (e) {
        if (!micHeld) return;
        var cancel = Math.abs(e.clientX - micX) > 56;
        if (cancel !== micCancel) {
          micCancel = cancel;
          recHint(cancel ? t('recCancelNow') : t('recHold'), cancel);
        }
      });
      var micRelease = function (e) {
        if (!micHeld) return;
        micHeld = false;
        try { micBtn.releasePointerCapture(e.pointerId); } catch (err) {}
        var rb2 = $('rec-bar');
        if (rb2) rb2.classList.remove('holding');
        Rec.stopWhenReady(!micCancel);
        recHint('', false);
      };
      micBtn.addEventListener('pointerup', micRelease);
      micBtn.addEventListener('pointercancel', function (e) { micCancel = true; micRelease(e); });
      micBtn.addEventListener('keydown', function (e) {
        if (e.key !== ' ' && e.key !== 'Enter') return;
        e.preventDefault();
        if (micHeld) return;
        micHeld = true; micCancel = false;
        Rec.start();
        recHint(t('recHold'), false);
      });
      micBtn.addEventListener('keyup', function (e) {
        if (e.key !== ' ' && e.key !== 'Enter') return;
        e.preventDefault();
        if (!micHeld) return;
        micHeld = false;
        Rec.stopWhenReady(true);
        recHint('', false);
      });
    }

    /* chat tabs, quick chat, members, compact + hidden modes */
    var tabs = $('chat-tabs');
    if (tabs) tabs.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('.ctab') : null;
      if (b) switchChannel(b.getAttribute('data-ch'));
    });
    if ($('btn-quick')) $('btn-quick').addEventListener('click', function () {
      state.quickOpen = !state.quickOpen;
      renderQuick();
    });
    if ($('qp-close')) $('qp-close').addEventListener('click', function () {
      state.quickOpen = false;
      renderQuick();
    });
    if ($('chat-members')) $('chat-members').addEventListener('click', function () {
      state.membersOpen = !state.membersOpen;
      renderMembers();
    });
    if ($('chat-min')) $('chat-min').addEventListener('click', function () { setChatMode('compact'); });
    if ($('chat-hide')) $('chat-hide').addEventListener('click', function () { setChatMode('hidden'); });
    if ($('chat-bubble')) {
      $('chat-bubble').addEventListener('click', function () { setChatMode('open'); });
      $('chat-bubble').addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setChatMode('open'); }
      });
    }
    if ($('chat-chip')) $('chat-chip').addEventListener('click', function () { setChatMode('open'); });
    if ($('chat-scrim')) $('chat-scrim').addEventListener('click', function () { setChatMode('hidden'); });

    /* live voice controls */
    var vp = $('voice-power');
    if (vp) vp.addEventListener('click', function () {
      if (Voice.isOn()) Voice.disable(); else Voice.enable();
    });
    var vptt = $('voice-ptt');
    if (vptt) {
      var vHeld = false;
      vptt.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (!Voice.isOn()) { Voice.enable(); return; }
        if (Voice.mode() === 'open') { Voice.setMuted(!Voice.isMuted()); return; }
        vHeld = true;
        try { vptt.setPointerCapture(e.pointerId); } catch (err) {}
        Voice.hold(true);
      });
      var vUp = function (e) {
        if (!vHeld) return;
        vHeld = false;
        try { vptt.releasePointerCapture(e.pointerId); } catch (err) {}
        Voice.hold(false);
      };
      vptt.addEventListener('pointerup', vUp);
      vptt.addEventListener('pointercancel', vUp);
    }
    if ($('voice-mode')) $('voice-mode').addEventListener('click', function () {
      Voice.setMode(Voice.mode() === 'open' ? 'ptt' : 'open');
    });
    if ($('voice-mute')) $('voice-mute').addEventListener('click', function () {
      Voice.setMuted(!Voice.isMuted());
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
      if (document.visibilityState === 'visible') { Sound.wake(); markSeen(); }
      else Sound.hush();
    });
    if ($('btn-admin')) $('btn-admin').addEventListener('click', openAdmin);
    if ($('lg-open')) $('lg-open').addEventListener('click', openLeagueBoard);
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
    try { window.__dom = state; } catch (e) {}
    try {
      var th = localStorage.getItem('domino.theme.v2');
      if (th === 'light' || th === 'dark') state.theme = th;
      var lg = localStorage.getItem('domino.lang');
      if (lg === 'en' || lg === 'ar') state.lang = lg;
      if (localStorage.getItem('domino.sound') === '0') state.sound = false;
      var cm = localStorage.getItem('domino.chatmode');
      if (cm === 'open' || cm === 'compact' || cm === 'hidden') state.chatMode = cm;
      else if (window.matchMedia && window.matchMedia('(max-width: 760px)').matches) state.chatMode = 'compact';
      try {
        var mu = JSON.parse(localStorage.getItem('domino.muted') || '[]');
        if (mu && mu.length) mu.forEach(function (x) { if (x) state.muted[x] = 1; });
      } catch (e) {}
      try {
        var vv = JSON.parse(localStorage.getItem('domino.vol') || '{}');
        if (vv && typeof vv === 'object') state.vol = vv;
      } catch (e) {}
    } catch (e) {}
    applyTheme();
    paintSound();
    paintMic();
    wire();
    var bubIco = document.querySelector('#chat-bubble .cb-ico');
    if (bubIco) bubIco.innerHTML = '<svg class="i"><use href="#i-chat"/></svg>';
    if ($('chat-chip')) $('chat-chip').innerHTML = '<svg class="i"><use href="#i-chat"/></svg><i class="cb-badge hidden">0</i>';
    if ($('btn-quick')) $('btn-quick').innerHTML = '<svg class="i"><use href="#i-bolt"/></svg>';
    window.__voice = Voice;
    window.__state = state;
    window.__pts = { add: addPoints, store: pointsStore, open: openPoints };
    window.__local = { start: localStart, act: localAct, state: function () { return state.local; } };
    if ('serviceWorker' in navigator) {
      /* a new build takes over the moment it is deployed; the open page reloads
         itself once so it is not running last release's code. A live match is
         left alone: it reloads when the player comes back to the hub. */
      /* only a page that was already controlled is reloaded: on a first visit
         there is nothing stale to replace, and reloading would eat the login */
      var hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (!hadController) { hadController = true; return; }
        if (window.__swTookOver) return;
        window.__swTookOver = true;
        if (state.screen === 'room') { window.__swReloadPending = true; return; }
        location.reload();
      });
      /* a phone that keeps the tab open for days still picks up the new build:
         the worker is asked for an update when the page comes back, and every
         ten minutes while it stays open */
      var reg = null;
      function checkUpdate() {
        if (!reg || !navigator.onLine) return;
        try { reg.update(); } catch (e) {}
      }
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('/sw.js').then(function (r) {
          reg = r;
          setInterval(checkUpdate, 10 * 60 * 1000);
        }).catch(function () {});
      });
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) checkUpdate();
      });
    }
    applyChatMode();
    renderQuick();
    renderMembers();
    renderVoice();
    paintId();
    paintPoints();
    paintMe();
    renderModes();
    applyLang();
    show('login');
    restoreSession();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
