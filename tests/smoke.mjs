/* اختبار دخان سريع للموقع.
   شغّله والموقع شغال: node tests/smoke.mjs [http://127.0.0.1:8787]
   بيغطي: صحة السيرفر، الحسابات، تسجيل الدخول، استرجاع كلمة السر (شكل الرد
   نفسه سواء الإيميل موجود أو لأ)، فتح غرفة، انضمام لاعب تاني، بدء ماتش،
   لعب نقلة، وحد الشات. مش محتاج أي مكتبات خارجية. */

const BASE = (process.argv[2] || 'http://127.0.0.1:8787').replace(/\/$/, '');
const WS_BASE = BASE.replace(/^http/, 'ws');
let pass = 0, fail = 0;

function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); }
}
/* كل تشغيل بياخد IP وهمي لوحده، عشان حدود المحاولات ما توقفش الاختبار */
const IP = '10.' + Math.floor(Math.random() * 250) + '.' + Math.floor(Math.random() * 250) + '.' + Math.floor(Math.random() * 250);
async function api(path, body, method) {
  const res = await fetch(BASE + path, {
    method: method || (body ? 'POST' : 'GET'),
    headers: Object.assign({ 'cf-connecting-ip': IP }, body ? { 'content-type': 'application/json' } : {}),
    body: body ? JSON.stringify(body) : undefined
  });
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  return { status: res.status, data: data };
}
const rand = () => 'smoke' + Math.random().toString(36).slice(2, 8);

/* عميل سوكيت بسيط: بيجمع الرسايل وبيستنى نوع معيّن */
function client(token, room) {
  const ws = new WebSocket(WS_BASE + '/ws?token=' + encodeURIComponent(token) + '&room=' + room);
  const box = { msgs: [], errors: [], ws: ws };
  ws.addEventListener('message', (ev) => {
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (m.t === 'error') box.errors.push(m);
    if (m.t === 'state') box.lastState = m;
    box.msgs.push(m);
  });
  box.send = (o) => ws.send(JSON.stringify(o));
  box.until = (fn, ms) => new Promise((resolve) => {
    const end = Date.now() + (ms || 8000);
    const tick = () => {
      const hit = box.msgs.find((m) => !m.__hit && fn(m));
      if (hit) { hit.__hit = true; return resolve(hit); }
      if (Date.now() > end) return resolve(null);
      setTimeout(tick, 60);
    };
    tick();
  });
  box.wait = (t, ms) => new Promise((resolve) => {
    const end = Date.now() + (ms || 8000);
    const tick = () => {
      const hit = box.msgs.find((m) => m.t === t && !m.__seen);
      if (hit) { hit.__seen = true; return resolve(hit); }
      if (Date.now() > end) return resolve(null);
      setTimeout(tick, 60);
    };
    tick();
  });
  box.open = () => new Promise((resolve) => {
    if (ws.readyState === 1) return resolve(true);
    ws.addEventListener('open', () => resolve(true));
    ws.addEventListener('error', () => resolve(false));
    ws.addEventListener('close', () => resolve(false));
    setTimeout(() => resolve(ws.readyState === 1), 6000);
  });
  return box;
}

async function main() {
  console.log('target ' + BASE);
  const home0 = await fetch(BASE + '/');
  const html = await home0.text();
  const stamp = (html.match(/\?v=([0-9A-Za-z._-]+)/) || [])[1] || '?';
  console.log('build stamp ' + stamp);

  console.log('server');
  const health = await fetch(BASE + '/healthz');
  ok('/healthz', health.status === 200 && (await health.text()).trim() === 'ok');
  const home = await fetch(BASE + '/');
  ok('/ يفتح', home.status === 200);

  console.log('accounts');
  const name = rand(), pass1 = 'domino' + Math.floor(Math.random() * 900 + 100);
  const t0 = Date.now();
  const signup = await api('/api/signup', { username: name, password: pass1 });
  const signupMs = Date.now() - t0;
  console.log('  signup took ' + signupMs + 'ms');
  /* on the edge a signup that takes seconds is a sign the password hash is
     costing more than the plan allows; it shows up here, not in a unit test */
  ok('التسجيل بيرد بسرعة كفاية', signupMs < 2500, signupMs + 'ms');
  ok('تسجيل حساب جديد', signup.data && signup.data.ok === true, JSON.stringify(signup.data));
  const token = signup.data && signup.data.token;
  ok('التسجيل بيرجّع جلسة', !!token);

  const dup = await api('/api/signup', { username: name, password: pass1 });
  ok('نفس الاسم مرفوض', dup.data && dup.data.error === 'taken', JSON.stringify(dup.data));

  const shortPass = await api('/api/signup', { username: rand(), password: '12' });
  ok('باسورد قصير مرفوض', shortPass.data && shortPass.data.error === 'shortpass', JSON.stringify(shortPass.data));

  const bad = await api('/api/login', { username: name, password: 'wrongpass1' });
  ok('باسورد غلط مرفوض', bad.data && bad.data.error === 'badlogin', JSON.stringify(bad.data));

  const t1 = Date.now();
  const login = await api('/api/login', { username: name, password: pass1 });
  const loginMs = Date.now() - t1;
  console.log('  login took ' + loginMs + 'ms');
  ok('تسجيل الدخول', login.data && login.data.ok === true, JSON.stringify(login.data));
  ok('الدخول بيرد بسرعة كفاية', loginMs < 2500, loginMs + 'ms');
  let tok = login.data && login.data.token;
  const tokBefore = tok;

  const me = await api('/api/me?token=' + encodeURIComponent(tok));
  ok('/api/me بيرجّع نفس الاسم', !!(me.data && me.data.ok && me.data.profile && me.data.profile.username === name),
    JSON.stringify(me.data && me.data.profile && me.data.profile.username));

  const noTok = await api('/api/me?token=bogus');
  ok('توكن غلط مرفوض', noTok.data && noTok.data.ok === false);

  console.log('كود الاسترجاع');
  const rc = signup.data && signup.data.newCode;
  ok('التسجيل بيرجّع كود استرجاع', typeof rc === 'string' && /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(rc), String(rc));
  const wrong = await api('/api/recover', { username: name, code: 'ZZZZ-ZZZZ-ZZZZ', password: 'newpass' + pass1 });
  ok('كود غلط مرفوض', wrong.data && wrong.data.error === 'badcode', JSON.stringify(wrong.data));
  const shortNew = await api('/api/recover', { username: name, code: rc, password: '12' });
  ok('كلمة سر جديدة قصيرة مرفوضة', shortNew.data && shortNew.data.error === 'shortpass', JSON.stringify(shortNew.data));
  const newPass = 'domino' + Math.floor(Math.random() * 900 + 100);
  const done = await api('/api/recover', { username: name, code: rc, password: newPass });
  ok('الكود بيغيّر كلمة السر', done.data && done.data.ok === true, JSON.stringify(done.data));
  ok('بعد التغيير بيطلع كود جديد', !!(done.data && done.data.newCode) && done.data.newCode !== rc, String(done.data && done.data.newCode));
  const reuse = await api('/api/recover', { username: name, code: rc, password: 'other' + newPass });
  ok('الكود القديم بطّل يشتغل', reuse.data && reuse.data.error === 'badcode', JSON.stringify(reuse.data));
  const oldLogin = await api('/api/login', { username: name, password: pass1 });
  ok('كلمة السر القديمة مرفوضة', oldLogin.data && oldLogin.data.error === 'badlogin', JSON.stringify(oldLogin.data));
  const newLogin = await api('/api/login', { username: name, password: newPass });
  ok('كلمة السر الجديدة بتسجل دخول', newLogin.data && newLogin.data.ok === true, JSON.stringify(newLogin.data));
  const stale = await api('/api/me?token=' + encodeURIComponent(tokBefore));
  ok('الاسترجاع بيقفل الجلسات القديمة', stale.data && stale.data.ok === false, JSON.stringify(stale.data && stale.data.ok));
  tok = (newLogin.data && newLogin.data.token) || tok;

  console.log('الغرفة واللعب');
  const code = 'S' + Math.random().toString(36).slice(2, 6).toUpperCase();
  const A = client(tok, code);
  ok('سوكيت اللاعب الأول اتصل', await A.open());
  A.send({ t: 'hello', create: { mode: '2p', code: code, private: true } });
  const joinedA = await A.wait('joined', 6000);
  ok('اللاعب الأول دخل الغرفة', !!joinedA, JSON.stringify(A.errors[0] || null));

  const name2 = rand(), pass2 = 'domino' + Math.floor(Math.random() * 900 + 100);
  const s2 = await api('/api/signup', { username: name2, password: pass2 });
  const B = client(s2.data.token, code);
  ok('سوكيت اللاعب التاني اتصل', await B.open());
  B.send({ t: 'hello' });
  const joinedB = await B.wait('joined', 6000);
  ok('اللاعب التاني دخل نفس الغرفة', !!joinedB, JSON.stringify(B.errors[0] || null));

  A.send({ t: 'start' });
  const stA = await A.until((m) => m.t === 'state' && m.game && m.game.phase, 8000);
  ok('الماتش بدأ', !!(stA && stA.game && stA.game.phase), stA && stA.game ? stA.game.phase : 'no state');

  if (stA && stA.game && stA.game.phase === 'playing') {
    /* النقلة لازم تتبعت من صاحب الدور، وبطوب إيده هو */
    const turn = stA.game.turn;
    const view = (A.lastState && A.lastState.game && A.lastState.game.turn === A.lastState.you) ? A : B;
    const hand = (view.lastState && view.lastState.game && view.lastState.game.handEnds) || [];
    let moved = false, tried = 0;
    for (const tile of hand) {
      if (!tile.ends || !tile.ends.length) continue;
      tried++;
      view.send({ t: 'play', tile: tile.id, end: tile.ends[0] });
      const after = await A.until((m) => m.t === 'state' && m.game &&
        (m.game.phase !== 'playing' || m.game.turn !== turn), 2500);
      if (after) { moved = true; break; }
    }
    ok('نقلة اتعملت والدور اتغيّر', moved, 'tried ' + tried + ' tiles, errors ' +
      JSON.stringify(A.errors.concat(B.errors).map((e) => e.code)));
  } else {
    ok('الغرفة وصلت لحالة لعب', false, stA && stA.game ? stA.game.phase : 'no state');
  }

  console.log('حدود الشات');
  const before = A.errors.length;
  for (let i = 0; i < 12; i++) A.send({ t: 'chat', text: 'سبام ' + i });
  await new Promise((r) => setTimeout(r, 2500));
  const slowed = A.errors.slice(before).some((e) => e.code === 'slowdown');
  ok('الشات بيوقف السبام', slowed, JSON.stringify(A.errors.slice(before).map((e) => e.code)));

  console.log('الشلة');
  const clanName = 'شلة' + Math.random().toString(36).slice(2, 6);
  const c0 = await api('/api/clan/create', { token: tok, name: 'x' });
  ok('اسم شلة قصير مرفوض', c0.data && c0.data.error === 'badname', JSON.stringify(c0.data));
  const c1 = await api('/api/clan/create', { token: tok, name: clanName });
  ok('الشلة اتعملت', !!(c1.data && c1.data.ok && c1.data.clan), JSON.stringify(c1.data && c1.data.error));
  const clanCode = c1.data && c1.data.clan && c1.data.clan.code;
  ok('كود الشلة ٥ حروف', typeof clanCode === 'string' && /^[A-Z0-9]{5}$/.test(clanCode), String(clanCode));
  ok('العضو الأول هو الكبير', !!(c1.data && c1.data.clan && c1.data.clan.members.length === 1 && c1.data.clan.members[0].owner));
  const c1dup = await api('/api/clan/create', { token: tok, name: clanName + 'z' });
  ok('مش ينفع تعمل شلتين', c1dup.data && c1dup.data.error === 'already', JSON.stringify(c1dup.data));
  const cTaken = await api('/api/clan/create', { token: s2.data.token, name: clanName });
  ok('اسم شلة متكرر مرفوض', cTaken.data && cTaken.data.error === 'taken', JSON.stringify(cTaken.data));

  const badJoin = await api('/api/clan/join', { token: s2.data.token, code: 'ZZZZZ' });
  ok('كود غلط مرفوض', badJoin.data && badJoin.data.error === 'no-clan', JSON.stringify(badJoin.data));
  const j2 = await api('/api/clan/join', { token: s2.data.token, code: clanCode });
  ok('التاني انضم بكود الشلة', !!(j2.data && j2.data.ok && j2.data.clan && j2.data.clan.members.length === 2),
    JSON.stringify(j2.data && (j2.data.error || (j2.data.clan && j2.data.clan.members.length))));
  const sum = j2.data && j2.data.clan && j2.data.clan.members.reduce((n, m) => n + m.points, 0);
  ok('مجموع الشلة = مجموع نقاط الأعضاء', !!(j2.data && j2.data.clan && j2.data.clan.points === sum),
    'clan ' + (j2.data && j2.data.clan && j2.data.clan.points) + ' sum ' + sum);

  const mine = await api('/api/clan?token=' + encodeURIComponent(tok));
  ok('/api/clan بيرجّع شلتي', !!(mine.data && mine.data.ok && mine.data.clan && mine.data.clan.name === clanName));
  ok('لوحة الشلل فيها شلتي', !!(mine.data && (mine.data.board || []).some((b) => b.code === clanCode)));

  const tags = await api('/api/clans?names=' + encodeURIComponent(name + ',' + name2));
  ok('أسماء اللاعبين بترجع الشلة بتاعتهم', !!(tags.data && tags.data.ok &&
    tags.data.clans && tags.data.clans[name] === clanName && tags.data.clans[name2] === clanName), JSON.stringify(tags.data));

  const board = await api('/api/leaderboard?limit=50&token=' + encodeURIComponent(tok));
  const mineRow = board.data && (board.data.top || []).concat(board.data.me ? [board.data.me] : [])
    .find((r) => String(r.name).toLowerCase() === name.toLowerCase());
  ok('المتصدرين بيرجعوا اسم الشلة', !!(mineRow && mineRow.clan === clanName), JSON.stringify(mineRow && mineRow.clan));

  const kickBad = await api('/api/clan/kick', { token: s2.data.token, name: name });
  ok('مش الكبير مينفعش يشيل حد', kickBad.data && kickBad.data.error === 'not-owner', JSON.stringify(kickBad.data));
  const kick = await api('/api/clan/kick', { token: tok, name: name2 });
  ok('الكبير شال عضو', !!(kick.data && kick.data.ok && kick.data.clan && kick.data.clan.members.length === 1),
    JSON.stringify(kick.data && (kick.data.error || (kick.data.clan && kick.data.clan.members.length))));
  const goneClan = await api('/api/clan?token=' + encodeURIComponent(s2.data.token));
  ok('اللي اتشال بقى بره الشلة', !!(goneClan.data && goneClan.data.ok && !goneClan.data.clan));

  const disband = await api('/api/clan/disband', { token: tok });
  ok('الكبير حل الشلة', !!(disband.data && disband.data.ok && !disband.data.clan));
  const afterDisband = await api('/api/clan?token=' + encodeURIComponent(tok));
  ok('بعد الحل مفيش شلة', !!(afterDisband.data && afterDisband.data.ok && !afterDisband.data.clan));

  console.log('التقييم');
  const r0 = await api('/api/rating?token=' + encodeURIComponent(tok) + '&game=domino');
  ok('التقييم بيرجع موسم', !!(r0.data && r0.data.ok && /^\d{4}-\d{2}$/.test(r0.data.season)), String(r0.data && r0.data.season));
  ok('التقييم بيبدأ من ١٠٠٠ في الأربع ألعاب', !!(r0.data && r0.data.mine && r0.data.mine.games &&
    ['domino', 'tawla', 'skru', 'konkan'].every((g) => r0.data.mine.games[g] === r0.data.base)),
    JSON.stringify(r0.data && r0.data.mine && r0.data.mine.games));
  const rBad = await api('/api/rating?token=bogus');
  ok('التقييم محتاج جلسة', rBad.data && rBad.data.ok === false);
  const rGame = await api('/api/rating?token=' + encodeURIComponent(tok) + '&game=konkan');
  ok('التقييم بيتغيّر باللعبة', !!(rGame.data && rGame.data.ok && rGame.data.game === 'konkan'), String(rGame.data && rGame.data.game));
  const meR = await api('/api/me?token=' + encodeURIComponent(tok));
  ok('البروفايل فيه التقييم', !!(meR.data && meR.data.profile && meR.data.profile.rating &&
    meR.data.profile.rating.games && typeof meR.data.profile.rating.games.domino === 'number'));

  A.ws.close(); B.ws.close();
  console.log('\n' + pass + ' ok, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.log('CRASH ' + (e && e.stack || e)); process.exit(2); });
