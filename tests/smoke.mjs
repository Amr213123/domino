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

  console.log('server');
  const health = await fetch(BASE + '/healthz');
  ok('/healthz', health.status === 200 && (await health.text()).trim() === 'ok');
  const home = await fetch(BASE + '/');
  ok('/ يفتح', home.status === 200);

  console.log('accounts');
  const name = rand(), pass1 = 'domino' + Math.floor(Math.random() * 900 + 100);
  const signup = await api('/api/signup', { username: name, password: pass1 });
  ok('تسجيل حساب جديد', signup.data && signup.data.ok === true, JSON.stringify(signup.data));
  const token = signup.data && signup.data.token;
  ok('التسجيل بيرجّع جلسة', !!token);

  const dup = await api('/api/signup', { username: name, password: pass1 });
  ok('نفس الاسم مرفوض', dup.data && dup.data.error === 'taken', JSON.stringify(dup.data));

  const shortPass = await api('/api/signup', { username: rand(), password: '12' });
  ok('باسورد قصير مرفوض', shortPass.data && shortPass.data.error === 'shortpass', JSON.stringify(shortPass.data));

  const bad = await api('/api/login', { username: name, password: 'wrongpass1' });
  ok('باسورد غلط مرفوض', bad.data && bad.data.error === 'badlogin', JSON.stringify(bad.data));

  const login = await api('/api/login', { username: name, password: pass1 });
  ok('تسجيل الدخول', login.data && login.data.ok === true, JSON.stringify(login.data));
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

  A.ws.close(); B.ws.close();
  console.log('\n' + pass + ' ok, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.log('CRASH ' + (e && e.stack || e)); process.exit(2); });
