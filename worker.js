/* ============================================================
   Domino online on Cloudflare Workers
   - static client from ./public (assets binding)
   - Users  Durable Object: accounts, password hashes, sessions
   - Lobby  Durable Object: public room directory + create/join
   - Room   Durable Object: one per room code, game + chat
   ============================================================ */

import './public/game.js';
import './public/tawla.js';
import './public/skru.js';
import './public/konkan.js';

const Engine = globalThis.DominoEngine;
const Tawla = globalThis.TawlaEngine;
const Skru = globalThis.SkruEngine;
const Konkan = globalThis.KonkanEngine;

/* one room server, four games: the mode id says which engine owns the match */
const MODES = Object.assign({}, Engine.MODES, Tawla.MODES, Skru.MODES, Konkan.MODES);

/* a day, for the daily streak, read in the players' timezone */
function dayKey(ms) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(new Date(ms));
  } catch (e) {
    return new Date(ms).toISOString().slice(0, 10);
  }
}

function gameOf(mode) {
  if (Tawla.MODES[mode]) return 'tawla';
  if (Skru.MODES[mode]) return 'skru';
  if (Konkan.MODES[mode]) return 'konkan';
  return 'domino';
}

function createMatch(mode, names) {
  const g = gameOf(mode);
  if (g === 'tawla') return Tawla.createMatch(mode, names);
  if (g === 'skru') return Skru.createMatch(mode, names);
  if (g === 'konkan') return Konkan.createMatch(mode, names);
  return Engine.createMatch(mode, names);
}

function viewMatch(match, seat) {
  const g = gameOf(match.mode);
  if (g === 'tawla') return Tawla.viewFor(match, seat);
  if (g === 'skru') return Skru.viewFor(match, seat);
  if (g === 'konkan') return Konkan.viewFor(match, seat);
  return Engine.viewFor(match, seat);
}

function matchLive(match) {
  if (!match) return false;
  const p = match.phase;
  return p !== 'roundEnd' && p !== 'matchEnd';
}

const BOT_DELAY_MS = 900;
const EMPTY_ROOM_MS = 3 * 60 * 1000;
const RECONNECT_ROOM_MS = 20 * 60 * 1000;   // a room with a running match waits this long for a reconnect
const OFFLINE_TURN_MS = 30 * 1000;          // then the game keeps moving for an offline player
const LOBBY_TTL_MS = 2 * 60 * 60 * 1000;
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const PBKDF2_ITERATIONS = 10000;

/* password rule: letters + numbers, at least 6 characters, nothing else */
const PASS_MIN = 6;
const PASS_MAX = 200;
const PASS_RE = /^(?=.*\p{L})(?=.*\p{N})[\s\S]{6,200}$/u;

/* seeded admin: only the PBKDF2 salt + hash are in the repo, never the password */
const ADMIN_USER = 'admin';
const ADMIN_SALT = 'sciUTeah8YROu+scBTRuYQ==';
const ADMIN_HASH = 'H73rxOApVYL89lPoXp5b6k+tPNRfiRG4xIMGbIosi/k=';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/* voice notes: a WebSocket frame is capped at 1 MiB, so keep clips far below it */
const VOICE_MAX_BYTES = 120000;          /* raw audio per clip (base64 ~160 KB) */
const VOICE_MAX_B64 = 160000;
const VOICE_KEEP = 24;                   /* clips kept per room */
const VOICE_MIMES = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac'];

/* live chat */
const CHAT_KEEP = 80;
const CHAT_MAX_TEXT = 200;
const REACTIONS = ['👍', '❤️', '😂', '😮', '😢'];
/* quick-chat phrases: only the key travels, each client renders it in its own language */
const QUICK_KEYS = ['attack', 'retreat', 'group', 'wait', 'nice', 'safe', 'bravo', 'start', 'sorry', 'thanks'];

/* ---------------- profile, friends, stats ----------------
   The social layer lives in the same Users Durable Object as the accounts,
   so a stat, a friendship and a match result all survive a redeploy and a
   restart of every room. No new bindings, no new secrets. */

const AVATARS = [
  'lion', 'tiger', 'eagle', 'wolf', 'fox', 'panda',
  'koala', 'shark', 'dragon', 'cards', 'dice', 'crown'
];
const DISPLAY_RE = /^[\p{L}\p{N} _.-]{2,20}$/u;
const HISTORY_KEEP = 20;                 /* matches kept per player */
const PRESENCE_PING_MS = 90000;          /* a socket that stops pinging reads offline */
const FRIENDS_MAX = 200;

/* ---------------- helpers ---------------- */

function json(data, status) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

function wsSend(ws, msg) {
  try { ws.send(JSON.stringify(msg)); } catch (e) { /* socket gone */ }
}

function wsError(ws, code, message) {
  wsSend(ws, { t: 'error', code: code, message: message || code });
}

function b64ToBytes(b64) {
  const bin = atob(b64);
  const len = bin.length;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToB64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  }
  return btoa(s);
}

function voiceId() {
  return 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function randomCode() {
  let out = '';
  for (let i = 0; i < 6; i++) out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return out;
}

function randomToken() {
  const b = crypto.getRandomValues(new Uint8Array(24));
  let s = '';
  for (let i = 0; i < b.length; i++) s += b[i].toString(16).padStart(2, '0');
  return s;
}

function b64(bytes) {
  let s = '';
  const u = new Uint8Array(bytes);
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s);
}

function unb64(str) {
  const bin = atob(str);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}

async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt, iterations: iterations, hash: 'SHA-256' }, key, 256
  );
  return b64(bits);
}

const NAME_RE = /^[\p{L}\p{N}_]{3,18}$/u;
const GUEST_PREFIX = 'ضيف';

/* the one place the build is named. It is stamped into the asset query strings
   in index.html and into the service worker's cache name when those files are
   served, so a deploy cannot leave the two out of step by hand. */
const BUILD = '30';

/* ---------------- worker entry ---------------- */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/healthz') return new Response('ok');

    if (path.indexOf('/api/admin/') === 0) {
      const token = url.searchParams.get('token') || '';
      const who = await verifyToken(env, token);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      if (!who.admin) return json({ ok: false, error: 'forbidden' }, 403);
      const body = request.method === 'POST' ? await request.text() : undefined;
      const headers = { 'content-type': 'application/json', 'x-admin': '1' };
      if (path === '/api/admin/users') {
        const res = await env.USERS.get(env.USERS.idFromName('users')).fetch('https://users/admin/users');
        return new Response(res.body, { status: res.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
      }
      const sub = path === '/api/admin/rooms' ? '/admin/rooms'
        : path === '/api/admin/close' ? '/admin/close'
        : path === '/api/admin/kick' ? '/admin/kick' : '';
      if (!sub) return json({ ok: false, error: 'notfound' }, 404);
      const res = await env.LOBBY.get(env.LOBBY.idFromName('lobby')).fetch('https://lobby' + sub, {
        method: request.method, headers: headers, body: body
      });
      return new Response(res.body, { status: res.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    }

    /* the room server reports a finished match here; a browser must not be
       able to write stats straight into the account store */
    if (path === '/api/match') return json({ ok: false, error: 'notfound' }, 404);

    if (path.indexOf('/api/') === 0) {
      const body = request.method === 'POST' ? await request.text() : undefined;
      /* never let a client hand us an internal header: the account object
         trusts x-user on the social socket, so it has to be stripped here */
      const fwd = new Headers(request.headers);
      fwd.delete('x-user');
      fwd.delete('x-internal');
      fwd.delete('x-admin');
      const res = await env.USERS.get(env.USERS.idFromName('users')).fetch(
        'https://users' + path.slice(4) + url.search,
        { method: request.method, headers: fwd, body: body }
      );
      return new Response(res.body, {
        status: res.status,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
      });
    }

    if (path === '/ws' || path === '/ws/') {
      const token = url.searchParams.get('token') || '';
      const who = await verifyToken(env, token);
      if (!who) return new Response('unauthorized', { status: 401 });
      const headers = new Headers(request.headers);
      headers.set('x-user', encodeURIComponent(who.user));
      headers.set('x-admin', who.admin ? '1' : '0');
      const forwarded = new Request(request, { headers: headers });
      /* the social socket: presence, friend requests and room invites. It is
         its own connection so it stays up while the player moves between rooms. */
      if (url.searchParams.get('social')) {
        return env.USERS.get(env.USERS.idFromName('users')).fetch('https://users/social', forwarded);
      }
      const code = (url.searchParams.get('room') || '').trim().toUpperCase();
      if (code) return env.ROOMS.get(env.ROOMS.idFromName('room:' + code)).fetch(forwarded);
      return env.LOBBY.get(env.LOBBY.idFromName('lobby')).fetch(forwarded);
    }

    /* the shell is stamped with the build on the way out: the same value goes
       into every ?v= query and into the service worker's cache name, and none
       of it is cached, so a returning player cannot keep an old app.js */
    if (path === '/' || path === '/index.html' || path === '/sw.js') {
      const res = await env.ASSETS.fetch(request);
      if (!res.ok) return res;
      let txt = await res.text();
      txt = txt.replace(/__BUILD__/g, BUILD).replace(/\?v=[A-Za-z0-9._-]+/g, '?v=' + BUILD);
      return new Response(txt, {
        status: 200,
        headers: {
          'content-type': path === '/sw.js' ? 'application/javascript; charset=utf-8' : 'text/html; charset=utf-8',
          'cache-control': 'no-store'
        }
      });
    }

    return env.ASSETS.fetch(request);
  }
};

async function verifyToken(env, token) {
  if (!token) return null;
  const res = await env.USERS.get(env.USERS.idFromName('users')).fetch(
    'https://users/verify?token=' + encodeURIComponent(token)
  );
  if (!res.ok) return null;
  const data = await res.json();
  if (!data || !data.ok) return null;
  return { user: data.username, admin: !!data.admin };
}

function userFrom(request) {
  const raw = request.headers.get('x-user');
  if (!raw) return '';
  try { return decodeURIComponent(raw); } catch (e) { return ''; }
}

/* ============================================================
   Users: accounts + sessions
   ============================================================ */

export class Users {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.ctx.blockConcurrencyWhile(async () => {
      const key = 'u:' + ADMIN_USER.toLowerCase();
      const existing = await this.ctx.storage.get(key);
      if (!existing) {
        await this.ctx.storage.put(key, {
          username: ADMIN_USER, salt: ADMIN_SALT, hash: ADMIN_HASH,
          createdAt: Date.now(), lastSeenAt: 0, isAdmin: true
        });
      } else if (!existing.isAdmin) {
        await this.ctx.storage.put(key, Object.assign({}, existing, { isAdmin: true }));
      }
    });
  }

  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/signup' || path === '/login') {
      let body;
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const username = String(body.username || '').trim();
      const password = String(body.password || '');
      if (!NAME_RE.test(username)) return json({ ok: false, error: 'badname' }, 400);
      if (path === '/signup') {
        if (password.length < PASS_MIN || password.length > PASS_MAX || !PASS_RE.test(password)) {
          return json({ ok: false, error: 'shortpass' }, 400);
        }
      }

      const key = 'u:' + username.toLowerCase();
      const existing = await this.ctx.storage.get(key);

      if (path === '/signup') {
        if (existing) return json({ ok: false, error: 'taken' }, 409);
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const hash = await derive(password, salt, PBKDF2_ITERATIONS);
        await this.ctx.storage.put(key, {
          username: username, salt: b64(salt), hash: hash,
          createdAt: Date.now(), lastSeenAt: Date.now(), isAdmin: false
        });
      } else {
        if (!existing || !existing.salt) return json({ ok: false, error: 'badlogin' }, 401);
        const hash = await derive(password, unb64(existing.salt), PBKDF2_ITERATIONS);
        if (hash !== existing.hash) return json({ ok: false, error: 'badlogin' }, 401);
      }

      const account = await this.ctx.storage.get(key);
      const token = randomToken();
      await this.ctx.storage.put('s:' + token, { user: account.username, exp: Date.now() + SESSION_MS });
      await this.ctx.storage.put(key, Object.assign({}, account, { lastSeenAt: Date.now() }));
      return json({ ok: true, token: token, username: account.username, admin: !!account.isAdmin });
    }

    /* a player who opened a room link gets a throwaway account and can play
       right away; nothing here needs a password, and the account is flagged so
       it stays out of the leaderboard until it is claimed */
    if (path === '/guest' && request.method === 'POST') {
      let made = null;
      for (let i = 0; i < 8; i++) {
        const num = 1000 + Math.floor(Math.random() * 9000);
        const uname = GUEST_PREFIX + num;
        const key = 'u:' + uname.toLowerCase();
        if (await this.ctx.storage.get(key)) continue;
        const acc = { username: uname, guest: true, createdAt: Date.now(), lastSeenAt: Date.now() };
        await this.ctx.storage.put(key, acc);
        made = acc;
        break;
      }
      if (!made) return json({ ok: false, error: 'busy' }, 503);
      const token = randomToken();
      await this.ctx.storage.put('s:' + token, { user: made.username, exp: Date.now() + SESSION_MS });
      return json({ ok: true, token: token, username: made.username, guest: true });
    }

    /* turning a guest into a real account keeps the stats and the history */
    if (path === '/claim' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const who = await this.sessionOf(url, body.token);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const guest = await this.account(who);
      if (!guest) return json({ ok: false, error: 'auth' }, 401);
      if (!guest.guest) return json({ ok: false, error: 'claimed' }, 409);
      const username = String(body.username || '').trim();
      const password = String(body.password || '');
      if (!NAME_RE.test(username)) return json({ ok: false, error: 'badname' }, 400);
      if (password.length < PASS_MIN || password.length > PASS_MAX || !PASS_RE.test(password)) {
        return json({ ok: false, error: 'shortpass' }, 400);
      }
      const key = 'u:' + username.toLowerCase();
      if (await this.ctx.storage.get(key)) return json({ ok: false, error: 'taken' }, 409);
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const hash = await derive(password, salt, PBKDF2_ITERATIONS);
      const next = Object.assign({}, guest, {
        username: username, guest: false, salt: b64(salt), hash: hash, createdAt: Date.now()
      });
      delete next.guest;
      await this.ctx.storage.put(key, next);
      const hist = await this.ctx.storage.get('h:' + who.toLowerCase());
      if (hist) await this.ctx.storage.put('h:' + username.toLowerCase(), hist);
      const rel = await this.ctx.storage.get('fr:' + who.toLowerCase());
      if (rel) await this.ctx.storage.put('fr:' + username.toLowerCase(), rel);
      await this.ctx.storage.delete('u:' + who.toLowerCase());
      await this.ctx.storage.delete('h:' + who.toLowerCase());
      await this.ctx.storage.delete('fr:' + who.toLowerCase());
      const token = randomToken();
      await this.ctx.storage.put('s:' + token, { user: username, exp: Date.now() + SESSION_MS });
      return json({ ok: true, token: token, username: username });
    }

    if (path === '/verify') {
      const token = url.searchParams.get('token') || '';
      if (!token) return json({ ok: false }, 401);
      const session = await this.ctx.storage.get('s:' + token);
      if (!session || session.exp < Date.now()) return json({ ok: false }, 401);
      const key = 'u:' + String(session.user).toLowerCase();
      const acc = await this.ctx.storage.get(key);
      if (acc && Date.now() - (acc.lastSeenAt || 0) > 60000) {
        await this.ctx.storage.put(key, Object.assign({}, acc, { lastSeenAt: Date.now() }));
      }
      return json({ ok: true, username: session.user, admin: !!(acc && acc.isAdmin), guest: !!(acc && acc.guest) });
    }

    if (path === '/admin/users') {
      const out = [];
      const all = await this.ctx.storage.list({ prefix: 'u:' });
      for (const pair of all) {
        const v = pair[1];
        if (!v || !v.username) continue;
        out.push({
          username: v.username, createdAt: v.createdAt || 0,
          lastSeenAt: v.lastSeenAt || 0, isAdmin: !!v.isAdmin
        });
      }
      out.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      return json({ ok: true, users: out });
    }

    if (path === '/logout') {
      let body = {};
      try { body = await request.json(); } catch (e) { /* ignore */ }
      if (body.token) await this.ctx.storage.delete('s:' + String(body.token));
      return json({ ok: true });
    }

    /* ---------- the social socket ---------- */

    if (path === '/social') {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });
      /* the socket's identity comes from a real session, never from a header:
         x-user is only ever set by the edge for a token it just verified */
      const tok = url.searchParams.get('token') || '';
      const sess = tok ? await this.ctx.storage.get('s:' + tok) : null;
      const user = (sess && sess.exp > Date.now()) ? String(sess.user) : '';
      if (!user) return new Response('unauthorized', { status: 401 });
      const pair = new WebSocketPair();
      const server = pair[1];
      server.serializeAttachment({ user: user });
      this.ctx.acceptWebSocket(server);
      this.markOn(user);
      wsSend(server, Object.assign({ t: 'social' }, await this.snapshot(user)));
      await this.pushPresence();
      return new Response(null, { status: 101, webSocket: pair[0] });
    }

    /* ---------- profile ---------- */

    if (path === '/me') {
      const who = await this.sessionOf(url);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const acc = await this.account(who);
      if (!acc) return json({ ok: false, error: 'auth' }, 401);
      const hist = (await this.ctx.storage.get('h:' + who.toLowerCase())) || [];
      return json({ ok: true, profile: this.profileOf(acc), history: hist.slice(0, HISTORY_KEEP) });
    }

    if (path === '/profile' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const who = await this.sessionOf(url, body.token);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const acc = await this.account(who);
      if (!acc) return json({ ok: false, error: 'auth' }, 401);
      const name = String(body.displayName || '').trim().replace(/\s+/g, ' ');
      const avatar = String(body.avatar || '').trim();
      if (name && !DISPLAY_RE.test(name)) return json({ ok: false, error: 'badname' }, 400);
      if (avatar && AVATARS.indexOf(avatar) < 0) return json({ ok: false, error: 'badavatar' }, 400);
      const next = Object.assign({}, acc, {
        displayName: name || acc.username,
        avatar: avatar || acc.avatar || ''
      });
      await this.ctx.storage.put('u:' + who.toLowerCase(), next);
      return json({ ok: true, profile: this.profileOf(next) });
    }

    /* ---------- friends ---------- */

    if (path === '/friends') {
      const who = await this.sessionOf(url);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      return json(Object.assign({ ok: true }, await this.snapshot(who)));
    }

    if (path === '/friend/add' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const who = await this.sessionOf(url, body.token);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const target = String(body.name || '').trim().replace(/^@/, '');
      if (!NAME_RE.test(target)) return json({ ok: false, error: 'badname' }, 400);
      const me = await this.account(who);
      const them = await this.account(target);
      if (!them) return json({ ok: false, error: 'nouser' }, 404);
      const ml = who.toLowerCase(), tl = them.username.toLowerCase();
      if (ml === tl) return json({ ok: false, error: 'self' }, 400);
      const mine = await this.rel(who);
      const theirs = await this.rel(them.username);
      if (mine.friends.indexOf(tl) >= 0) return json({ ok: false, error: 'already' }, 409);
      if (mine.friends.length >= FRIENDS_MAX) return json({ ok: false, error: 'too-many' }, 400);
      /* they already asked me: this add accepts their request instead of
         stacking a second one that both sides would have to clear */
      if (mine.in.indexOf(tl) >= 0) {
        mine.in = mine.in.filter((x) => x !== tl);
        theirs.out = theirs.out.filter((x) => x !== ml);
        if (mine.friends.indexOf(tl) < 0) mine.friends.push(tl);
        if (theirs.friends.indexOf(ml) < 0) theirs.friends.push(ml);
        await this.saveRel(who, mine);
        await this.saveRel(them.username, theirs);
        this.notify(them.username, { t: 'friendOk', name: me.username, displayName: this.dname(me), avatar: me.avatar || '' });
        this.notify(me.username, { t: 'friendOk', name: them.username, displayName: this.dname(them), avatar: them.avatar || '' });
        return json({ ok: true, friends: true });
      }
      if (mine.out.indexOf(tl) < 0) mine.out.push(tl);
      if (theirs.in.indexOf(ml) < 0) theirs.in.push(ml);
      await this.saveRel(who, mine);
      await this.saveRel(them.username, theirs);
      this.notify(them.username, {
        t: 'friendReq', name: me.username, displayName: this.dname(me), avatar: me.avatar || ''
      });
      return json({ ok: true, pending: true });
    }

    if ((path === '/friend/accept' || path === '/friend/decline' || path === '/friend/remove') && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const who = await this.sessionOf(url, body.token);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const target = String(body.name || '').trim();
      const them = await this.account(target);
      if (!them) return json({ ok: false, error: 'nouser' }, 404);
      const ml = who.toLowerCase(), tl = them.username.toLowerCase();
      const mine = await this.rel(who);
      const theirs = await this.rel(them.username);
      if (path === '/friend/accept') {
        mine.in = mine.in.filter((x) => x !== tl);
        if (mine.friends.indexOf(tl) < 0) mine.friends.push(tl);
        theirs.out = theirs.out.filter((x) => x !== ml);
        if (theirs.friends.indexOf(ml) < 0) theirs.friends.push(ml);
        await this.saveRel(who, mine);
        await this.saveRel(them.username, theirs);
        this.notify(them.username, { t: 'friendOk', name: who, displayName: this.dname(await this.account(who)), avatar: '' });
      } else if (path === '/friend/decline') {
        mine.in = mine.in.filter((x) => x !== tl);
        theirs.out = theirs.out.filter((x) => x !== ml);
        await this.saveRel(who, mine);
        await this.saveRel(them.username, theirs);
      } else {
        mine.friends = mine.friends.filter((x) => x !== tl);
        mine.in = mine.in.filter((x) => x !== tl);
        mine.out = mine.out.filter((x) => x !== tl);
        theirs.friends = theirs.friends.filter((x) => x !== ml);
        theirs.in = theirs.in.filter((x) => x !== ml);
        theirs.out = theirs.out.filter((x) => x !== ml);
        await this.saveRel(who, mine);
        await this.saveRel(them.username, theirs);
        this.notify(them.username, { t: 'friendGone', name: who });
      }
      return json(Object.assign({ ok: true }, await this.snapshot(who)));
    }

    /* ---------- leaderboard ---------- */

    if (path === '/leaderboard') {
      const who = await this.sessionOf(url);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const limit = Math.max(1, Math.min(50, Number(url.searchParams.get('limit')) || 20));
      const scope = url.searchParams.get('scope') === 'friends' ? 'friends' : 'all';
      const mine = await this.rel(who);
      const only = {};
      if (scope === 'friends') {
        only[who.toLowerCase()] = 1;
        mine.friends.forEach((f) => { only[String(f).toLowerCase()] = 1; });
      }
      const rows = [];
      const all = await this.ctx.storage.list({ prefix: 'u:' });
      for (const pair of all) {
        const v = pair[1];
        if (!v || !v.username || v.guest) continue;
        if (scope === 'friends' && !only[v.username.toLowerCase()]) continue;
        const st = v.stats || {};
        rows.push({
          name: v.username, displayName: this.dname(v), avatar: v.avatar || '',
          matchesWon: st.matchesWon || 0, games: st.games || 0,
          roundsWon: st.roundsWon || 0, best: st.best || 0, admin: !!v.isAdmin
        });
      }
      rows.sort((a, b) => (b.matchesWon - a.matchesWon) || (b.games - a.games) || a.name.localeCompare(b.name));
      const top = rows.slice(0, limit).map((r, i) => Object.assign({ rank: i + 1 }, r));
      let rank = 0;
      for (let i = 0; i < rows.length; i++) {
        if (rows[i].name.toLowerCase() === who.toLowerCase()) { rank = i + 1; break; }
      }
      const me = rank ? Object.assign({ rank: rank }, rows[rank - 1]) : null;
      return json({ ok: true, top: top, me: me, total: rows.length, scope: scope });
    }

    /* a friend just opened a public room: ping the friends who are here now */
    if (path === '/room-open' && request.method === 'POST') {
      if (request.headers.get('x-internal') !== '1') return json({ ok: false, error: 'forbidden' }, 403);
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const host = String(body.user || '');
      const code = String(body.code || '').toUpperCase();
      const mode = String(body.mode || '');
      if (!host || !code) return json({ ok: true, skipped: true });
      const acc = await this.account(host);
      const r = await this.rel(host);
      const from = this.card(acc, true) || { name: host, displayName: host };
      let sent = 0;
      for (const f of r.friends) {
        const fa = await this.account(f);
        if (!fa || !this.isOn(fa.username)) continue;
        for (const ws of this.socketsOf(fa.username)) {
          wsSend(ws, { t: 'roomOpen', from: from.name, name: from.displayName, avatar: from.avatar || '', code: code, mode: mode });
          sent += 1;
        }
      }
      return json({ ok: true, sent: sent });
    }

    if (path === '/history') {
      const who = await this.sessionOf(url);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const hist = (await this.ctx.storage.get('h:' + who.toLowerCase())) || [];
      return json({ ok: true, history: hist.slice(0, HISTORY_KEEP) });
    }

    /* ---------- a finished match, from the room server ---------- */

    if (path === '/match' && request.method === 'POST') {
      if (request.headers.get('x-internal') !== '1') return json({ ok: false, error: 'forbidden' }, 403);
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const mode = String(body.mode || '');
      const game = String(body.game || '');
      const names = Array.isArray(body.names) ? body.names.map(String) : [];
      const humans = Array.isArray(body.humans) ? body.humans.map(String) : [];
      const botNames = Array.isArray(body.botNames) ? body.botNames.map(String) : [];
      const seats = (body.seats && typeof body.seats === 'object') ? body.seats : {};
      const teams = !!body.teams;
      const teamOf = Array.isArray(body.teamOf) ? body.teamOf : [];
      const scores = Array.isArray(body.scores) ? body.scores : [];
      const rounds = (body.rounds && typeof body.rounds === 'object') ? body.rounds : {};
      const target = Number(body.target) || 0;
      const w = (body.winnerSeat === null || body.winnerSeat === undefined) ? -1 : Number(body.winnerSeat);
      if (!mode || !humans.length) return json({ ok: true, skipped: true });

      for (const h of humans) {
        const acc = await this.account(h);
        if (!acc) continue;
        const seat = Number(seats[h]);
        const won = w >= 0 && (teams ? teamOf[seat] === w : seat === w);
        const st = Object.assign({ games: 0, roundsWon: 0, matchesWon: 0, streak: 0, best: 0 }, acc.stats || {});
        st.games += 1;
        if (won) {
          st.matchesWon += 1;
          st.streak += 1;
          if (st.streak > st.best) st.best = st.streak;
        } else {
          st.streak = 0;
        }
        st.roundsWon += Number(rounds[h]) || 0;
        /* the daily streak counts days with a finished match, not matches */
        const today = dayKey(Date.now());
        const yest = dayKey(Date.now() - 86400000);
        const d = acc.day || {};
        let dn = Number(d.n) || 0;
        if (d.last === today) { /* already counted today */ }
        else if (d.last === yest) dn += 1;
        else dn = 1;
        const day = { n: dn, last: today, best: Math.max(Number(d.best) || 0, dn) };
        await this.ctx.storage.put('u:' + acc.username.toLowerCase(), Object.assign({}, acc, { stats: st, day: day }));

        const opp = [];
        names.forEach((nm, i) => {
          if (nm === h) return;
          opp.push({
            name: nm,
            score: teams ? (scores[teamOf[i]] || 0) : (scores[i] || 0),
            bot: botNames.indexOf(nm) >= 0
          });
        });
        const hk = 'h:' + acc.username.toLowerCase();
        const hist = (await this.ctx.storage.get(hk)) || [];
        hist.unshift({
          at: Date.now(), mode: mode, game: game, won: !!won,
          score: teams ? (scores[teamOf[seat]] || 0) : (scores[seat] || 0),
          target: target, opp: opp, rounds: Number(rounds[h]) || 0, bots: botNames.length
        });
        await this.ctx.storage.put(hk, hist.slice(0, HISTORY_KEEP));
      }
      return json({ ok: true });
    }

    return json({ ok: false, error: 'notfound' }, 404);
  }

  /* ---------- accounts, friends and presence: helpers ---------- */

  async account(name) {
    if (!name) return null;
    return (await this.ctx.storage.get('u:' + String(name).toLowerCase())) || null;
  }

  dname(acc) {
    if (!acc) return '';
    return acc.displayName || acc.username;
  }

  async sessionOf(url, fallback) {
    const token = url.searchParams.get('token') || fallback || '';
    if (!token) return '';
    const s = await this.ctx.storage.get('s:' + token);
    if (!s || s.exp < Date.now()) return '';
    return s.user;
  }

  profileOf(acc) {
    if (!acc) return null;
    const st = acc.stats || {};
    return {
      username: acc.username,
      displayName: this.dname(acc),
      avatar: acc.avatar || '',
      since: acc.createdAt || 0,
      guest: !!acc.guest,
      day: {
        n: Number((acc.day && acc.day.n) || 0),
        best: Number((acc.day && acc.day.best) || 0),
        today: !!(acc.day && acc.day.last === dayKey(Date.now()))
      },
      stats: {
        games: st.games || 0, roundsWon: st.roundsWon || 0,
        matchesWon: st.matchesWon || 0, streak: st.streak || 0, best: st.best || 0
      }
    };
  }

  relKey(name) { return 'fr:' + String(name).toLowerCase(); }

  async rel(name) {
    const v = (await this.ctx.storage.get(this.relKey(name))) || {};
    return {
      friends: Array.isArray(v.friends) ? v.friends.slice() : [],
      in: Array.isArray(v.in) ? v.in.slice() : [],
      out: Array.isArray(v.out) ? v.out.slice() : []
    };
  }

  async saveRel(name, r) { await this.ctx.storage.put(this.relKey(name), r); }

  card(acc, online) {
    if (!acc) return null;
    const st = acc.stats || {};
    return {
      name: acc.username, displayName: this.dname(acc), avatar: acc.avatar || '',
      matchesWon: st.matchesWon || 0, games: st.games || 0, online: !!online
    };
  }

  async snapshot(name) {
    const acc = await this.account(name);
    const r = await this.rel(name);
    const friends = [];
    for (const f of r.friends) {
      const fa = await this.account(f);
      const c = this.card(fa, fa && this.isOn(fa.username));
      if (c) friends.push(c);
    }
    friends.sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0) || (b.matchesWon - a.matchesWon) || a.name.localeCompare(b.name));
    const inReq = [];
    for (const f of r.in) {
      const fa = await this.account(f);
      const c = this.card(fa, false);
      if (c) inReq.push(c);
    }
    const outReq = [];
    for (const f of r.out) {
      const fa = await this.account(f);
      const c = this.card(fa, false);
      if (c) outReq.push(c);
    }
    return { profile: this.profileOf(acc), friends: friends, in: inReq, out: outReq };
  }

  /* ---------- presence ---------- */

  socketsOf(name) {
    const out = [];
    const want = String(name).toLowerCase();
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() || {};
      if (a.user && a.user.toLowerCase() === want) out.push(ws);
    }
    return out;
  }

  markOn(name) {
    if (!this.pings) this.pings = {};
    this.pings[name] = Date.now();
  }

  /* online = a live social socket that is still answering. A closed tab fires
     webSocketClose, and a socket that goes quiet reads offline after 90s, so
     the dot never lies for long. */
  isOn(name) {
    if (!name) return false;
    if (!this.socketsOf(name).length) return false;
    const at = (this.pings && this.pings[name]) || 0;
    return !at || Date.now() - at < PRESENCE_PING_MS;
  }

  notify(name, msg) {
    const list = this.socketsOf(name);
    for (const ws of list) wsSend(ws, msg);
    return list.length;
  }

  async pushPresence() {
    const cache = {};
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() || {};
      const me = a.user;
      if (!me) continue;
      let r = cache[me];
      if (!r) { r = await this.rel(me); cache[me] = r; }
      const on = {};
      for (const f of r.friends) {
        const fa = await this.account(f);
        if (fa) on[fa.username] = this.isOn(fa.username);
      }
      wsSend(ws, { t: 'presence', on: on });
    }
  }

  async webSocketMessage(ws, raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch (e) { return; }
    if (!msg || typeof msg.t !== 'string') return;
    const a = ws.deserializeAttachment() || {};
    const me = a.user || '';
    if (!me) { wsError(ws, 'auth'); return; }
    this.markOn(me);

    if (msg.t === 'ping') { wsSend(ws, { t: 'pong' }); return; }

    if (msg.t === 'hi') {
      wsSend(ws, Object.assign({ t: 'social' }, await this.snapshot(me)));
      await this.pushPresence();
      return;
    }

    if (msg.t === 'invite') {
      const to = String(msg.to || '').trim();
      const code = String(msg.code || '').trim().toUpperCase();
      if (!to || !code) return;
      const them = await this.account(to);
      if (!them) { wsSend(ws, { t: 'inviteFail', reason: 'nouser', name: to }); return; }
      const mine = await this.rel(me);
      if (mine.friends.indexOf(them.username.toLowerCase()) < 0) {
        wsSend(ws, { t: 'inviteFail', reason: 'not-friend', name: them.username });
        return;
      }
      const acc = await this.account(me);
      const sent = this.notify(them.username, {
        t: 'invited', from: me, fromName: this.dname(acc), avatar: (acc && acc.avatar) || '',
        code: code, mode: String(msg.mode || '')
      });
      wsSend(ws, { t: 'inviteSent', name: them.username, online: sent > 0 });
      return;
    }
  }

  async webSocketClose(ws) {
    const a = (ws.deserializeAttachment && ws.deserializeAttachment()) || {};
    if (a.user) { delete (this.pings || {})[a.user]; }
    await this.pushPresence();
  }

  async webSocketError(ws) { await this.webSocketClose(ws); }
}

/* ============================================================
   Lobby: public room directory + create/join handshake
   ============================================================ */

export class Lobby {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.rooms = {};
    this.ctx.blockConcurrencyWhile(async () => {
      this.rooms = (await this.ctx.storage.get('rooms')) || {};
    });
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === '/admin/rooms') {
      await this.prune();
      const rooms = Object.keys(this.rooms).map((k) => this.rooms[k]);
      return json({ ok: true, rooms: rooms });
    }

    if (url.pathname === '/admin/close' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { /* ignore */ }
      const code = String(body.code || '').toUpperCase();
      if (!code) return json({ ok: false, error: 'bad' }, 400);
      try {
        await this.env.ROOMS.get(this.env.ROOMS.idFromName('room:' + code)).fetch('https://room/close', { method: 'POST' });
      } catch (e) { /* room may already be gone */ }
      delete this.rooms[code];
      await this.ctx.storage.put('rooms', this.rooms);
      this.broadcast();
      return json({ ok: true });
    }

    if (url.pathname === '/admin/kick' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { /* ignore */ }
      const code = String(body.code || '').toUpperCase();
      const name = String(body.name || '');
      if (!code || !name) return json({ ok: false, error: 'bad' }, 400);
      const res = await this.env.ROOMS.get(this.env.ROOMS.idFromName('room:' + code)).fetch('https://room/kick', {
        method: 'POST', body: JSON.stringify({ name: name })
      });
      const data = await res.json().catch(() => ({ ok: false }));
      if (data && data.closed) delete this.rooms[code];
      await this.ctx.storage.put('rooms', this.rooms);
      this.broadcast();
      return json(data, res.ok ? 200 : 400);
    }

    if (url.pathname === '/update' && request.method === 'POST') {
      const body = await request.json();
      if (body.remove) delete this.rooms[body.remove];
      else if (body.room) this.rooms[body.room.code] = body.room;
      await this.ctx.storage.put('rooms', this.rooms);
      this.broadcast();
      return new Response('ok');
    }

    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('websocket only', { status: 426 });
    }
    const pair = new WebSocketPair();
    const server = pair[1];
    server.serializeAttachment({ user: userFrom(request) });
    this.ctx.acceptWebSocket(server);
    wsSend(server, { t: 'rooms', rooms: this.list() });
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  prune() {
    const now = Date.now();
    let changed = false;
    for (const code of Object.keys(this.rooms)) {
      const r = this.rooms[code];
      if (!r || now - (r.at || 0) > LOBBY_TTL_MS) { delete this.rooms[code]; changed = true; }
    }
    if (changed) this.ctx.storage.put('rooms', this.rooms);
  }

  list() {
    this.prune();
    return Object.values(this.rooms)
      .filter((r) => !r.isPrivate && r.phase === 'lobby' && r.count < r.capacity)
      .sort((a, b) => b.count - a.count)
      .slice(0, 40)
      .map((r) => ({
        code: r.code, mode: r.mode, host: r.host || '', names: r.names || [],
        count: r.count, capacity: r.capacity
      }));
  }

  broadcast() {
    const msg = JSON.stringify({ t: 'rooms', rooms: this.list() });
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.send(msg); } catch (e) { /* gone */ }
    }
  }

  /* drop rooms whose Durable Object is gone, and refresh live details */
  async prune() {
    let changed = false;
    for (const code of Object.keys(this.rooms)) {
      const cached = this.rooms[code] || {};
      let live = null;
      try {
        const res = await this.env.ROOMS.get(this.env.ROOMS.idFromName('room:' + code)).fetch('https://room/');
        if (res.ok) live = await res.json();
      } catch (e) { live = null; }
      if (!live || !live.mode) { delete this.rooms[code]; changed = true; continue; }
      const fresh = {
        code: code, mode: live.mode, host: live.host || '', names: live.names || [],
        online: live.online || [],
        count: live.count, capacity: live.capacity, isPrivate: !!live.isPrivate,
        phase: live.phase, at: cached.at || Date.now()
      };
      if (JSON.stringify(fresh) !== JSON.stringify(cached)) { this.rooms[code] = fresh; changed = true; }
    }
    if (changed) await this.ctx.storage.put('rooms', this.rooms);
    return this.rooms;
  }

  async webSocketMessage(ws, raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch (e) { return; }
    if (!msg || typeof msg.t !== 'string') return;
    const user = (ws.deserializeAttachment() || {}).user || '';
    if (!user) { wsError(ws, 'auth'); return; }

    if (msg.t === 'hello') {
      await this.prune();
      wsSend(ws, { t: 'welcome', username: user });
      wsSend(ws, { t: 'rooms', rooms: this.list() });
      return;
    }

    if (msg.t === 'rooms') {
      await this.prune();
      wsSend(ws, { t: 'rooms', rooms: this.list() });
      return;
    }

    if (msg.t === 'create') {
      const mode = MODES[msg.mode] ? msg.mode : '2p';
      const m = MODES[mode];
      let code = randomCode();
      let guard = 0;
      while (this.rooms[code] && guard++ < 20) code = randomCode();
      this.rooms[code] = {
        code: code, mode: mode, host: user, names: [user],
        online: [{ name: user, on: true }],
        count: 1, capacity: m.players, isPrivate: !!msg.private,
        phase: 'lobby', at: Date.now()
      };
      await this.ctx.storage.put('rooms', this.rooms);
      this.broadcast();
      wsSend(ws, { t: 'room', code: code, create: { code: code, mode: mode, private: !!msg.private } });
      return;
    }

    /* one tap: drop the player into the next open public room for this mode,
       and open a fresh one when nothing is waiting */
    if (msg.t === 'quick') {
      const mode = MODES[msg.mode] ? msg.mode : '2p';
      await this.prune();
      let pick = '';
      let best = -1;
      for (const code of Object.keys(this.rooms)) {
        const r = this.rooms[code];
        if (!r || r.isPrivate || r.mode !== mode) continue;
        if (r.phase !== 'lobby') continue;
        if (r.count >= r.capacity) continue;
        if (r.count > best) { best = r.count; pick = code; }
      }
      if (pick) { wsSend(ws, { t: 'room', code: pick, quick: true }); return; }
      const m = MODES[mode];
      let code = randomCode();
      let guard = 0;
      while (this.rooms[code] && guard++ < 20) code = randomCode();
      this.rooms[code] = {
        code: code, mode: mode, host: user, names: [user],
        online: [{ name: user, on: true }],
        count: 1, capacity: m.players, isPrivate: false,
        phase: 'lobby', at: Date.now()
      };
      await this.ctx.storage.put('rooms', this.rooms);
      this.broadcast();
      wsSend(ws, { t: 'room', code: code, create: { code: code, mode: mode, private: false }, quick: true });
      return;
    }

    if (msg.t === 'join') {
      const code = String(msg.code || '').trim().toUpperCase();
      const r = this.rooms[code];
      if (!r) { wsError(ws, 'no-room'); return; }
      if (r.phase !== 'lobby') { wsError(ws, 'room-started'); return; }
      if (r.count >= r.capacity) { wsError(ws, 'room-full'); return; }
      wsSend(ws, { t: 'room', code: code });
      return;
    }
  }

  async webSocketClose() { /* nothing to clean */ }
  async webSocketError() { /* nothing to clean */ }
}

/* ============================================================
   Room: one Durable Object per room code
   ============================================================ */

const PRESENCE_MS = 25000;

export class Room {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.room = null;
    this.ctx.blockConcurrencyWhile(async () => {
      this.room = (await this.ctx.storage.get('room')) || null;
    });
  }

  async fetch(request) {
    const user = userFrom(request);
    const url = new URL(request.url);

    if (url.pathname === '/close') {
      await this.destroy();
      return json({ ok: true });
    }

    if (url.pathname === '/kick') {
      let body = {};
      try { body = await request.json(); } catch (e) { /* ignore */ }
      const out = await this.kick(String(body.name || ''));
      return json(out, out.ok ? 200 : 400);
    }

    if (request.headers.get('Upgrade') !== 'websocket') {
      return json(this.room ? this.summary() : null, this.room ? 200 : 404);
    }
    const admin = request.headers.get('x-admin') === '1';
    const pair = new WebSocketPair();
    const server = pair[1];
    server.serializeAttachment({ user: user, admin: admin });
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  /* admin: remove a player and disconnect them */
  async kick(name) {
    if (!this.room) return { ok: false, error: 'no-room' };
    const idx = this.room.players.findIndex((p) => p.name === name);
    if (idx < 0) return { ok: false, error: 'not-found' };
    this.room.players.splice(idx, 1);
    this.pushSys('kick', name, 'admin');
    await this.trimChat();
    if (this.room.match) { this.room.match = null; this.room.phase = 'lobby'; }
    if (this.room.host === name) {
      const next = this.room.players.find((p) => !p.isBot);
      if (next) this.room.host = next.name;
    }
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() || {};
      if (a.user === name) {
        wsSend(ws, { t: 'error', code: 'kicked', message: 'kicked' });
        try { ws.close(4001, 'kicked'); } catch (e) { /* gone */ }
      }
    }
    if (!this.room.players.some((p) => !p.isBot)) {
      await this.destroy();
      return { ok: true, closed: true };
    }
    await this.save();
    this.broadcast();
    await this.updateDirectory();
    await this.scheduleBot();
    return { ok: true };
  }

  /* ---------- state ---------- */

  async save() {
    if (!this.room) { await this.ctx.storage.deleteAll(); return; }
    this.room.touchedAt = Date.now();
    await this.ctx.storage.put('room', this.room);
    /* a match that has just ended is written to every human's stats once */
    if (this.room.needReport) {
      this.room.needReport = false;
      await this.ctx.storage.put('room', this.room);
      await this.reportMatch();
    }
  }

  /* every round that ends is counted for the player who took it, so the
     profile can show rounds won and not only the match result */
  noteRound() {
    const m = this.room && this.room.match;
    if (!m) return;
    if (m.phase !== 'roundEnd' && m.phase !== 'matchEnd') return;
    const g = gameOf(m.mode);
    const no = g === 'tawla' ? (m.gameNo || 0) : (g === 'skru' ? (m.roundNo || 0) : (m.round || 0));
    if (!this.room.roundWins) this.room.roundWins = {};
    if (!this.room.countedRound) this.room.countedRound = 0;
    if (no <= this.room.countedRound) return;
    this.room.countedRound = no;
    let w = null;
    if (g === 'domino') w = (m.roundResult && m.roundResult.winner !== undefined) ? m.roundResult.winner : null;
    else if (g === 'tawla') w = (m.lastGame && m.lastGame.winner !== undefined) ? m.lastGame.winner : m.winner;
    else if (g === 'skru') w = (m.lastRound && m.lastRound.winner !== undefined) ? m.lastRound.winner : null;
    else w = (m.roundResult && m.roundResult.winner !== undefined) ? m.roundResult.winner : null;
    if (w === null || w === undefined || w < 0) return;
    const teams = g === 'domino' && !!m.teams;
    const names = (g === 'tawla' || g === 'skru') ? (m.names || []) : (m.seats || []).map((s) => s.name);
    const teamOf = teams ? (m.teamOf || []) : names.map((_, i) => i);
    names.forEach((nm, i) => {
      if (teamOf[i] !== w) return;
      this.room.roundWins[nm] = (this.room.roundWins[nm] || 0) + 1;
    });
  }

  /* one finished match -> one line of stats per human player. Bot seats are
     named in the record so a history row can say who the opponent was. */
  async reportMatch() {
    const m = this.room && this.room.match;
    if (!m) return;
    const g = gameOf(m.mode);
    const names = (g === 'tawla' || g === 'skru') ? (m.names || []) : (m.seats || []).map((s) => s.name);
    if (!names.length) return;
    const humans = [], botNames = [], seats = {};
    (this.room.players || []).forEach((p, i) => {
      if (p.isBot) botNames.push(p.name);
      else { humans.push(p.name); seats[p.name] = i; }
    });
    if (!humans.length) return;
    const teams = g === 'domino' && !!m.teams;
    const teamOf = teams ? (m.teamOf || []) : names.map((_, i) => i);
    const scores = g === 'domino' ? (m.scores || [])
      : g === 'tawla' ? (m.score || [])
        : g === 'skru' ? (m.totals || [])
          : (m.seats || []).map((s) => s.total || 0);
    const raw = g === 'domino' ? m.matchWinner : (g === 'tawla' ? m.winner : (g === 'skru' ? m.winner : m.matchWinner));
    const winnerSeat = (raw === null || raw === undefined) ? -1 : raw;
    try {
      await this.env.USERS.get(this.env.USERS.idFromName('users')).fetch('https://users/match', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-internal': '1' },
        body: JSON.stringify({
          mode: m.mode, game: g, names: names, humans: humans, seats: seats,
          botNames: botNames, bots: botNames.length, teams: teams, teamOf: teamOf,
          scores: scores, winnerSeat: winnerSeat, rounds: this.room.roundWins || {},
          target: m.target || m.rounds || 0
        })
      });
    } catch (e) { /* the table is already cleared; a lost stat line is not worth an error */ }
  }

  /* keep the chat short and drop the audio of clips that fall out of it */
  async trimChat() {
    if (!this.room) return;
    if (!this.room.chat) this.room.chat = [];
    if (this.room.chat.length <= CHAT_KEEP) return;
    const gone = this.room.chat.slice(0, this.room.chat.length - CHAT_KEEP);
    this.room.chat = this.room.chat.slice(-CHAT_KEEP);
    for (const m of gone) {
      if (m.voice && m.voice.id) await this.dropVoice(m.voice.id);
    }
  }

  async dropVoice(id) {
    if (!id) return;
    try { await this.ctx.storage.delete('v:' + id); } catch (e) { /* already gone */ }
    if (this.room && Array.isArray(this.room.voiceIds)) {
      this.room.voiceIds = this.room.voiceIds.filter((x) => x !== id);
    }
  }

  /* ---- live chat helpers ---- */

  chatEntry(fields) {
    if (!this.room.chat) this.room.chat = [];
    this.room.msgSeq = (this.room.msgSeq || 0) + 1;
    const entry = Object.assign({
      id: 'm' + this.room.msgSeq, seq: this.room.msgSeq, ts: Date.now()
    }, fields);
    this.room.chat.push(entry);
    return entry;
  }

  pushSys(kind, who, by) {
    if (!this.room) return;
    this.chatEntry({ sys: kind, who: who, by: by || '', name: '' });
  }

  resolveReply(id) {
    if (!id) return null;
    const r = (this.room.chat || []).find((x) => x.id === String(id));
    if (!r || r.sys || r.deleted) return null;
    const preview = r.text ? r.text : (r.q ? '' : (r.voice ? '🎤' : ''));
    const out = { id: r.id, name: r.name || '', text: String(preview).slice(0, 80) };
    if (r.q) out.q = r.q;
    return out;
  }

  /* seat -> team (teams mode only), -1 when the mode has no teams */
  teamIndex(name) {
    if (!this.room) return -1;
    const mode = MODES[this.room.mode];
    if (!mode || !mode.teams) return -1;
    const seat = (this.room.players || []).findIndex((p) => p.name === name);
    return seat < 0 ? -1 : seat % 2;
  }

  typingNames(ch) {
    const t = (this.room && this.room.typing) || {};
    const now = Date.now();
    const out = [];
    for (const k of Object.keys(t)) {
      const v = t[k];
      const at = typeof v === 'number' ? v : ((v && v.at) || 0);
      const c = typeof v === 'number' ? 'all' : ((v && v.ch) || 'all');
      if (now - at < 5000 && c === (ch || 'all')) out.push(k);
    }
    return out;
  }

  /* typing per viewer: team typing only for people on the same team */
  typingView(seat) {
    const ps = (this.room && this.room.players) || [];
    const me = ps[seat] ? ps[seat].name : '';
    const myTeam = this.teamIndex(me);
    let team = this.typingNames('team');
    team = myTeam < 0 ? [] : team.filter((n) => this.teamIndex(n) === myTeam);
    return { all: this.typingNames('all'), team: team };
  }

  /* chat as each client should see it: delivery + read marks resolved here */
  viewChat(seat) {
    const chat = (this.room && this.room.chat) || [];
    const humans = (this.room.players || []).filter((p) => !p.isBot);
    const online = humans.filter((p) => this.isConnected(p.name)).map((p) => p.name);
    const ack = (this.room && this.room.ack) || {};
    const seen = (this.room && this.room.seen) || {};
    const me = (this.room.players || [])[seat];
    const myTeam = me ? this.teamIndex(me.name) : -1;
    return chat.filter((m) => {
      if (m.sys) return true;
      if (m.ch !== 'team') return true;
      return myTeam >= 0 && m.team === myTeam;
    }).map((m) => {
      if (m.sys) return m;
      const others = online.filter((n) => n !== m.name);
      const delivered = others.length ? others.every((n) => (ack[n] || 0) >= m.seq) : false;
      const read = others.length ? others.every((n) => (seen[n] || 0) >= m.seq) : false;
      return {
        id: m.id, seq: m.seq, ts: m.ts, name: m.name, text: m.text,
        q: m.q, ch: m.ch || 'all', team: m.team,
        voice: m.voice, replyTo: m.replyTo, reactions: m.reactions,
        deleted: !!m.deleted, delivered: delivered, read: read
      };
    });
  }

  summary() {
    const mode = MODES[this.room.mode];
    const humans = this.room.players.filter((p) => !p.isBot);
    return {
      code: this.room.code, mode: this.room.mode, host: humans.length ? humans[0].name : '',
      names: this.room.players.map((p) => p.name),
      online: humans.map((p) => ({ name: p.name, on: this.isConnected(p.name) })),
      count: this.room.players.length, capacity: mode.players,
      isPrivate: !!this.room.isPrivate, phase: this.room.phase, at: Date.now()
    };
  }

  /* presence = a live socket AND a recent heartbeat. The client pings every
     10s, so a player who closes the tab or drops goes offline on their own
     even if the socket has not been reaped yet. */
  markSeen(name) {
    if (!name) return;
    if (!this.live) this.live = {};
    this.live[name] = Date.now();
  }

  isConnected(name) {
    if (!name) return false;
    const seen = (this.live && this.live[name]) || 0;
    if (Date.now() - seen > PRESENCE_MS) return false;
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment();
      if (a && a.user === name) return true;
    }
    return false;
  }

  presenceSnapshot() {
    const out = {};
    for (const p of (this.room && this.room.players) || []) {
      if (p.isBot) continue;
      out[p.name] = this.isConnected(p.name);
    }
    return out;
  }

  presenceChanged() {
    const now = this.presenceSnapshot();
    const prev = this.lastPresence || {};
    let changed = Object.keys(prev).length !== Object.keys(now).length;
    if (!changed) {
      for (const k in now) { if (!!prev[k] !== !!now[k]) { changed = true; break; } }
    }
    this.lastPresence = now;
    return changed;
  }

  publicRoom() {
    const mode = MODES[this.room.mode];
    return {
      code: this.room.code,
      mode: this.room.mode,
      capacity: mode.players,
      players: this.room.players.map((p, i) => ({
        name: p.name, seat: i, isBot: !!p.isBot, isAdmin: !!p.isAdmin,
        connected: p.isBot ? true : this.isConnected(p.name)
      })),
      isPrivate: !!this.room.isPrivate,
      phase: this.room.phase,
      host: this.room.host,
      botLevel: this.room.botLevel || 'normal'
    };
  }

  broadcast() {
    if (!this.room) return;
    const room = this.publicRoom();
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() || {};
      const seat = this.room.players.findIndex((p) => p.name === a.user);
      if (seat < 0) continue;
      wsSend(ws, {
        t: 'state',
        room: room,
        you: seat,
        game: this.room.match ? viewMatch(this.room.match, seat) : null,
        gameId: gameOf(this.room.mode),
        chat: this.viewChat(seat),
        typing: this.typingView(seat),
        voiceMode: this.room.voiceMode || 'p2p'
      });
    }
  }

  /* tell the host's online friends that a public table just opened */
  async announceOpen() {
    if (!this.room || this.room.isPrivate || this.room.announced) return;
    if (this.room.phase !== 'lobby') return;
    this.room.announced = true;
    try {
      await this.env.USERS.get(this.env.USERS.idFromName('users')).fetch('https://users/room-open', {
        method: 'POST',
        headers: { 'x-internal': '1', 'content-type': 'application/json' },
        body: JSON.stringify({ user: this.room.host, code: this.room.code, mode: this.room.mode })
      });
    } catch (e) { /* best effort */ }
  }

  async updateDirectory() {
    if (!this.room) return;
    try {
      await this.env.LOBBY.get(this.env.LOBBY.idFromName('lobby')).fetch('https://lobby/update', {
        method: 'POST', body: JSON.stringify({ room: this.summary() })
      });
    } catch (e) { /* best effort */ }
  }

  async destroy() {
    const code = this.room && this.room.code;
    this.room = null;
    await this.ctx.storage.deleteAll();
    if (code) {
      try {
        await this.env.LOBBY.get(this.env.LOBBY.idFromName('lobby')).fetch('https://lobby/update', {
          method: 'POST', body: JSON.stringify({ remove: code })
        });
      } catch (e) { /* ignore */ }
    }
    for (const ws of this.ctx.getWebSockets()) {
      wsSend(ws, { t: 'error', code: 'room-closed' });
      try { ws.close(1000, 'room closed'); } catch (e) { /* ignore */ }
    }
  }

  /* ---------- sockets ---------- */

  async webSocketMessage(ws, raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch (e) { return; }
    if (!msg || typeof msg.t !== 'string') return;
    try {
      await this.handle(ws, msg);
    } catch (e) {
      wsError(ws, e && e.code ? e.code : 'error', e && e.message ? e.message : '');
    }
  }

  async webSocketClose(ws) {
    try {
      const a = (ws.deserializeAttachment && ws.deserializeAttachment()) || {};
      if (a.user && this.live) this.live[a.user] = 0;
      this.broadcast();
      await this.updateDirectory();
    } catch (e) { /* a throwing close handler would leave the socket half-closed */ }
    if (this.ctx.getWebSockets().length === 0) {
      const wait = (this.room && this.room.match) ? RECONNECT_ROOM_MS : EMPTY_ROOM_MS;
      await this.ctx.storage.setAlarm(Date.now() + wait);
      return;
    }
    if (this.room && matchLive(this.room.match)) {
      const p = this.room.players[this.room.match.turn];
      if (p && !p.isBot && !this.isConnected(p.name)) {
        await this.ctx.storage.setAlarm(Date.now() + OFFLINE_TURN_MS);
      }
    }
  }

  async webSocketError(ws) {
    await this.webSocketClose(ws);
  }

  /* ---------- protocol ---------- */

  async handle(ws, msg) {
    const att = ws.deserializeAttachment() || {};
    const user = att.user || '';
    const isAdminUser = !!att.admin;
    if (!user) { const e = new Error('auth'); e.code = 'auth'; throw e; }
    this.markSeen(user);

    if (msg.t === 'hello') {
      if (!this.room) {
        const create = msg.create || {};
        if (!create.mode || !MODES[create.mode]) {
          const e = new Error('no-room'); e.code = 'no-room'; throw e;
        }
        const mode = MODES[create.mode];
        this.room = {
          code: String(create.code || '').toUpperCase(),
          mode: create.mode,
          isPrivate: !!create.private,
          host: user,
          phase: 'lobby',
          players: [{ name: user, isBot: false, isAdmin: isAdminUser }],
          match: null,
          chat: [],
          voiceMode: 'p2p',
          msgSeq: 0,
          ack: {},
          seen: {},
          typing: {},
          botSeq: 0,
          touchedAt: Date.now()
        };
        if (!this.room.code) this.room.code = 'ROOM';
        void mode;
      }

      const cameBack = this.room.players.some((p) => p.name === user) && this.room.phase !== 'lobby';
      let seat = this.room.players.findIndex((p) => p.name === user);
      if (seat < 0) {
        if (this.room.phase !== 'lobby') { const e = new Error('room-started'); e.code = 'room-started'; throw e; }
        if (this.room.players.length >= MODES[this.room.mode].players) {
          const e = new Error('room-full'); e.code = 'room-full'; throw e;
        }
        this.room.players.push({ name: user, isBot: false, isAdmin: isAdminUser });
        seat = this.room.players.length - 1;
        this.pushSys('join', user);
        await this.trimChat();
      }
      this.room.players[seat].isAdmin = isAdminUser;
      ws.serializeAttachment({ user: user, admin: isAdminUser });
      wsSend(ws, { t: 'joined', code: this.room.code, rejoin: cameBack, seat: seat });
      await this.save();
      this.broadcast();
      await this.updateDirectory();
      await this.scheduleBot();
      void this.announceOpen();
      return;
    }

    if (msg.t === 'ping') {
      wsSend(ws, { t: 'pong' });
      if (this.presenceChanged()) { this.broadcast(); await this.updateDirectory(); }
      return;
    }

    if (!this.room) { const e = new Error('no-room'); e.code = 'no-room'; throw e; }
    const seat = this.room.players.findIndex((p) => p.name === user);
    if (seat < 0) { const e = new Error('not-in-room'); e.code = 'not-in-room'; throw e; }
    const isHost = this.room.host === user;

    if (msg.t.indexOf('tawla_') === 0 || msg.t.indexOf('skru_') === 0 || msg.t.indexOf('konkan_') === 0) {
      await this.gameAction(seat, msg);
      return;
    }

    /* domino's action names are not welcome in the other three games: a stray
       one used to reach the domino engine and throw a raw JS error at the player */
    if (msg.t === 'play' || msg.t === 'draw' || msg.t === 'pass' || msg.t === 'next') {
      if (gameOf(this.room.mode) !== 'domino') {
        const e = new Error('wrong-game'); e.code = 'wrong-game'; throw e;
      }
    }

    switch (msg.t) {
      case 'chat': {
        const text = String(msg.text || '').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX_TEXT);
        if (!text) return;
        const ch = msg.ch === 'team' ? 'team' : 'all';
        const team = ch === 'team' ? this.teamIndex(user) : -1;
        if (ch === 'team' && team < 0) return;
        this.chatEntry({
          name: user, text: text, ch: ch, team: team,
          replyTo: this.resolveReply(msg.replyTo), reactions: {}
        });
        if (this.room.typing) delete this.room.typing[user];
        await this.trimChat();
        await this.save();
        this.broadcast();
        return;
      }

      case 'chatQuick': {
        const key = String(msg.key || '');
        if (QUICK_KEYS.indexOf(key) < 0) return;
        const ch = msg.ch === 'team' ? 'team' : 'all';
        const team = ch === 'team' ? this.teamIndex(user) : -1;
        if (ch === 'team' && team < 0) return;
        this.chatEntry({ name: user, text: '', q: key, ch: ch, team: team, reactions: {} });
        if (this.room.typing) delete this.room.typing[user];
        await this.trimChat();
        await this.save();
        this.broadcast();
        return;
      }

      case 'chatVoice': {
        const data = typeof msg.data === 'string' ? msg.data : '';
        const mime = String(msg.mime || '').split(';')[0].trim().toLowerCase();
        const dur = Math.max(0, Math.min(31, Number(msg.dur) || 0));
        if (!data || data.length > VOICE_MAX_B64) return;
        if (!VOICE_MIMES.some((m) => mime.indexOf(m) === 0)) return;
        let bytes;
        try { bytes = b64ToBytes(data); } catch (e) { return; }
        if (!bytes || !bytes.byteLength || bytes.byteLength > VOICE_MAX_BYTES) return;
        const id = voiceId();
        try { await this.ctx.storage.put('v:' + id, bytes.buffer); } catch (e) { return; }
        if (!this.room.voiceIds) this.room.voiceIds = [];
        const vch = msg.ch === 'team' ? 'team' : 'all';
        const vteam = vch === 'team' ? this.teamIndex(user) : -1;
        if (vch === 'team' && vteam < 0) return;
        this.chatEntry({
          name: user, ch: vch, team: vteam,
          replyTo: this.resolveReply(msg.replyTo), reactions: {},
          voice: { id: id, dur: Math.round(dur * 10) / 10, mime: mime, size: bytes.byteLength }
        });
        this.room.voiceIds.push(id);
        if (this.room.typing) delete this.room.typing[user];
        await this.trimChat();
        while (this.room.voiceIds.length > VOICE_KEEP) {
          await this.dropVoice(this.room.voiceIds[0]);
        }
        await this.save();
        this.broadcast();
        return;
      }

      case 'chatReact': {
        const emoji = String(msg.emoji || '');
        if (REACTIONS.indexOf(emoji) < 0) return;
        const m = (this.room.chat || []).find((x) => x.id === String(msg.id || ''));
        if (!m || m.sys || m.deleted) return;
        if (!m.reactions) m.reactions = {};
        const list = m.reactions[emoji] || [];
        const i = list.indexOf(user);
        if (i >= 0) list.splice(i, 1); else list.push(user);
        if (list.length) m.reactions[emoji] = list; else delete m.reactions[emoji];
        await this.save();
        this.broadcast();
        return;
      }

      case 'chatDelete': {
        const m = (this.room.chat || []).find((x) => x.id === String(msg.id || ''));
        if (!m || m.sys || m.deleted) return;
        if (m.name !== user && !isAdminUser) return;
        if (m.voice && m.voice.id) await this.dropVoice(m.voice.id);
        m.deleted = true;
        delete m.text;
        delete m.q;
        delete m.voice;
        delete m.reactions;
        delete m.replyTo;
        await this.save();
        this.broadcast();
        return;
      }

      case 'chatAck':
      case 'chatSeen': {
        const field = msg.t === 'chatAck' ? 'ack' : 'seen';
        if (!this.room[field]) this.room[field] = {};
        const seq = Math.max(0, Math.min(Number(msg.seq) || 0, this.room.msgSeq || 0));
        if ((this.room[field][user] || 0) >= seq) return;
        this.room[field][user] = seq;
        this.broadcast();
        return;
      }

      case 'typing': {
        if (!this.room.typing) this.room.typing = {};
        const tch = msg.ch === 'team' ? 'team' : 'all';
        if (msg.on) this.room.typing[user] = { at: Date.now(), ch: tch };
        else delete this.room.typing[user];
        for (const w of this.ctx.getWebSockets()) {
          const a = w.deserializeAttachment() || {};
          const s2 = this.room.players.findIndex((p) => p.name === a.user);
          if (s2 < 0) continue;
          wsSend(w, { t: 'typing', ch: this.typingView(s2) });
        }
        return;
      }

      /* WebRTC voice: relay offers, answers and ICE between two players in this room */
      case 'rtc': {
        const to = String(msg.to || '');
        const kind = String(msg.kind || '');
        if (!to || to === user) return;
        if (['offer', 'answer', 'ice', 'bye', 'hello'].indexOf(kind) < 0) return;
        if (!this.room.players.some((p) => p.name === to)) return;
        const payload = JSON.stringify({ t: 'rtc', from: user, kind: kind, data: msg.data || null });
        for (const w of this.ctx.getWebSockets()) {
          const a = w.deserializeAttachment() || {};
          if (a.user !== to) continue;
          try { w.send(payload); } catch (e) { /* gone */ }
        }
        return;
      }

      case 'voiceMode': {
        const m = String(msg.mode || '');
        if (m !== 'relay') return;
        if (!this.room) return;
        if (this.room.voiceMode === 'relay') return;
        this.room.voiceMode = 'relay';
        await this.save();
        this.broadcast();
        return;
      }

      case 'vframe': {
        if (!this.room || this.room.voiceMode !== 'relay') return;
        const data = String(msg.data || '');
        if (!data || data.length > 4096) return;
        const now = Date.now();
        this.vfAt = this.vfAt || {};
        if (now - (this.vfAt[user] || 0) < 35) return;
        this.vfAt[user] = now;
        const payload = JSON.stringify({ t: 'vframe', from: user, data: data });
        for (const w of this.ctx.getWebSockets()) {
          const a = w.deserializeAttachment() || {};
          if (!a.user || a.user === user) continue;
          if (!this.isConnected(a.user)) continue;
          try { w.send(payload); } catch (e) { /* gone */ }
        }

        return;
      }

      case 'voiceGet': {
        const id = String(msg.id || '');
        if (!/^v[0-9a-z]{4,24}$/.test(id)) return;
        if (!this.room.chat) return;
        const entry = this.room.chat.find((m) => m.voice && m.voice.id === id);
        if (!entry) { wsSend(ws, { t: 'voiceFail', id: id }); return; }
        let buf = null;
        try { buf = await this.ctx.storage.get('v:' + id); } catch (e) { buf = null; }
        if (!buf) { wsSend(ws, { t: 'voiceFail', id: id }); return; }
        wsSend(ws, {
          t: 'voiceData', id: id, mime: entry.voice.mime,
          dur: entry.voice.dur, data: bytesToB64(buf)
        });
        return;
      }

      case 'leave': {
        this.room.players.splice(seat, 1);
        this.pushSys('leave', user);
        await this.trimChat();
        if (this.room.match) { this.room.match = null; this.room.phase = 'lobby'; }
        if (!this.room.players.some((p) => !p.isBot)) {
          await this.destroy();
        } else {
          if (isHost) {
            const next = this.room.players.find((p) => !p.isBot);
            if (next) this.room.host = next.name;
          }
          await this.save();
          this.broadcast();
          await this.updateDirectory();
          await this.scheduleBot();
        }
        try { ws.close(1000, 'left'); } catch (e) { /* ignore */ }
        return;
      }

      case 'mode': {
        if (!isHost || this.room.phase !== 'lobby') { const e = new Error('not-host'); e.code = 'not-host'; throw e; }
        const mode = MODES[msg.mode];
        if (!mode) { const e = new Error('bad-mode'); e.code = 'bad-mode'; throw e; }
        if (this.room.players.length > mode.players) { const e = new Error('too-many'); e.code = 'too-many'; throw e; }
        this.room.mode = msg.mode;
        await this.save(); this.broadcast(); await this.updateDirectory();
        return;
      }

      case 'botLevel': {
        if (!isHost) { const e = new Error('not-host'); e.code = 'not-host'; throw e; }
        const lv = String(msg.level || '');
        if (['easy', 'normal', 'hard'].indexOf(lv) < 0) return;
        this.room.botLevel = lv;
        await this.save(); this.broadcast();
        return;
      }

      case 'solo': {
        if (!isHost) { const e = new Error('not-host'); e.code = 'not-host'; throw e; }
        if (this.room.phase !== 'lobby') { const e = new Error('room-started'); e.code = 'room-started'; throw e; }
        const lv = String(msg.level || this.room.botLevel || 'normal');
        if (['easy', 'normal', 'hard'].indexOf(lv) >= 0) this.room.botLevel = lv;
        const smode = MODES[this.room.mode];
        while (this.room.players.length < smode.players) {
          this.room.botSeq = (this.room.botSeq || 0) + 1;
          this.room.players.push({ name: 'بوت ' + this.room.botSeq, isBot: true });
        }
        this.room.match = createMatch(this.room.mode, this.room.players.map((p) => p.name));
        this.room.phase = 'playing';
        /* a new match starts its own round counters: carrying them over skipped
           every round below the previous match's last one and credited the old
           totals a second time */
        this.room.roundWins = {};
        this.room.countedRound = 0;
        this.room.needReport = false;
        await this.save(); this.broadcast(); await this.updateDirectory();
        await this.scheduleBot();
        return;
      }

      case 'addBot': {
        if (!isHost || this.room.phase !== 'lobby') { const e = new Error('not-host'); e.code = 'not-host'; throw e; }
        if (this.room.players.length >= MODES[this.room.mode].players) {
          const e = new Error('room-full'); e.code = 'room-full'; throw e;
        }
        this.room.botSeq = (this.room.botSeq || 0) + 1;
        this.room.players.push({ name: 'بوت ' + this.room.botSeq, isBot: true });
        await this.save(); this.broadcast(); await this.updateDirectory();
        return;
      }

      case 'removeBot': {
        if (!isHost || this.room.phase !== 'lobby') { const e = new Error('not-host'); e.code = 'not-host'; throw e; }
        for (let i = this.room.players.length - 1; i >= 0; i--) {
          if (this.room.players[i].isBot) { this.room.players.splice(i, 1); break; }
        }
        await this.save(); this.broadcast(); await this.updateDirectory();
        return;
      }

      case 'start': {
        if (!isHost) { const e = new Error('not-host'); e.code = 'not-host'; throw e; }
        if (this.room.phase !== 'lobby') { const e = new Error('room-started'); e.code = 'room-started'; throw e; }
        const mode = MODES[this.room.mode];
        if (this.room.players.length !== mode.players) {
          const e = new Error('not-enough'); e.code = 'not-enough'; throw e;
        }
        this.room.match = createMatch(this.room.mode, this.room.players.map((p) => p.name));
        this.room.phase = 'playing';
        this.room.roundWins = {};
        this.room.countedRound = 0;
        this.room.needReport = false;
        await this.save(); this.broadcast(); await this.updateDirectory();
        await this.scheduleBot();
        return;
      }

      case 'play': {
        if (!this.room.match) { const e = new Error('no-game'); e.code = 'no-game'; throw e; }
        Engine.playTile(this.room.match, seat, String(msg.tile || ''), msg.end);
        this.syncPhase();
        await this.save(); this.broadcast();
        await this.scheduleBot();
        return;
      }

      case 'draw': {
        if (!this.room.match) { const e = new Error('no-game'); e.code = 'no-game'; throw e; }
        Engine.drawTile(this.room.match, seat);
        this.syncPhase();
        await this.save(); this.broadcast();
        await this.scheduleBot();
        return;
      }

      case 'pass': {
        if (!this.room.match) { const e = new Error('no-game'); e.code = 'no-game'; throw e; }
        Engine.passTurn(this.room.match, seat);
        this.syncPhase();
        await this.save(); this.broadcast();
        await this.scheduleBot();
        return;
      }

      case 'next': {
        if (!this.room.match) { const e = new Error('no-game'); e.code = 'no-game'; throw e; }
        if (this.room.match.phase !== 'roundEnd') { const e = new Error('no-round'); e.code = 'no-round'; throw e; }
        Engine.nextRound(this.room.match);
        this.syncPhase();
        await this.save(); this.broadcast();
        await this.scheduleBot();
        return;
      }

      case 'restart': {
        if (!isHost) { const e = new Error('not-host'); e.code = 'not-host'; throw e; }
        this.room.match = null;
        this.room.phase = 'lobby';
        await this.save(); this.broadcast(); await this.updateDirectory();
        return;
      }

      /* a create/join that lands on a room socket (a double tap, a retry)
         must not cost the player their seat: ignore it */
      case 'create':
      case 'join':
        return;

      default: {
        const e = new Error('unknown'); e.code = 'unknown'; throw e;
      }
    }
  }

  /* طاولة ٣١ and سكرو moves: one entry point, the match mode decides the engine */
  async gameAction(seat, msg) {
    const m = this.room.match;
    if (!m) { const e = new Error('no-game'); e.code = 'no-game'; throw e; }
    const g = gameOf(m.mode);
    if (g === 'tawla') {
      switch (msg.t) {
        case 'tawla_roll': Tawla.roll(m, seat); break;
        case 'tawla_move': Tawla.playMove(m, seat, msg.from, msg.to); break;
        case 'tawla_next': Tawla.nextRound(m); break;
        default: { const e = new Error('unknown'); e.code = 'unknown'; throw e; }
      }
    } else if (g === 'skru') {
      switch (msg.t) {
        case 'skru_draw': Skru.drawCard(m, seat); break;
        case 'skru_discard': Skru.discardDrawn(m, seat); break;
        case 'skru_swap': Skru.swapIn(m, seat, Number(msg.slot)); break;
        case 'skru_take': Skru.takeDiscard(m, seat, Number(msg.slot)); break;
        case 'skru_match': Skru.matchDump(m, seat, Number(msg.slot)); break;
        case 'skru_power': Skru.usePower(m, seat, msg); break;
        case 'skru_skip_power': Skru.skipPower(m, seat); break;
        case 'skru_call': Skru.callSkru(m, seat); break;
        case 'skru_next': Skru.nextRound(m); break;
        default: { const e = new Error('unknown'); e.code = 'unknown'; throw e; }
      }
    } else if (g === 'konkan') {
      switch (msg.t) {
        case 'konkan_draw': Konkan.draw(m, seat, msg.from === 'discard' ? 'discard' : 'stock'); break;
        case 'konkan_meld': Konkan.meld(m, seat, Array.isArray(msg.cards) ? msg.cards.map(String) : []); break;
        case 'konkan_discard': Konkan.discard(m, seat, String(msg.card || '')); break;
        case 'konkan_close': Konkan.close(m, seat); break;
        case 'konkan_next': Konkan.nextRound(m); break;
        default: { const e = new Error('unknown'); e.code = 'unknown'; throw e; }
      }
    } else {
      const e = new Error('unknown'); e.code = 'unknown'; throw e;
    }
    this.syncPhase();
    await this.save();
    this.broadcast();
    await this.updateDirectory();
    await this.scheduleBot();
  }

  syncPhase() {
    if (!this.room.match) return;
    const p = this.room.match.phase;
    this.room.phase = p === 'matchEnd' ? 'matchEnd' : (p === 'roundEnd' ? 'roundEnd' : 'playing');
    this.noteRound();
    if (p === 'matchEnd') this.room.needReport = true;
  }

  /* ---------- bots ---------- */

  async scheduleBot() {
    if (!this.room || !matchLive(this.room.match)) return;
    const p = this.room.players[this.room.match.turn];
    if (!p || !p.isBot) return;
    await this.ctx.storage.setAlarm(Date.now() + BOT_DELAY_MS);
  }

  botMove() {
    const m = this.room.match;
    const seat = m.turn;
    const bot = this.room.players[seat];
    if (!bot || !bot.isBot) return false;
    const g = gameOf(m.mode);
    if (g === 'tawla') {
      try { return Tawla.botStep(m, seat, this.room.botLevel || 'normal'); } catch (e) { return false; }
    }
    if (g === 'skru') {
      try { return Skru.botStep(m, seat, this.room.botLevel || 'normal'); } catch (e) { return false; }
    }
    if (g === 'konkan') {
      /* one bot turn is a list of acts: draw, maybe melds, then a discard */
      try {
        const level = this.room.botLevel || 'normal';
        for (let step = 0; step < 8; step++) {
          const acts = Konkan.botTurn(m, seat, level);
          if (!acts || !acts.length) return true;
          for (const a of acts) {
            Konkan.apply(m, seat, a);
            if (m.phase === 'roundEnd' || m.phase === 'matchEnd' || m.turn !== seat) return true;
          }
          if (m.phase !== 'discard' || m.turn !== seat) return true;
        }
        return true;
      } catch (e) { return false; }
    }
    try {
      const level = this.room.botLevel || 'normal';
      const hand = m.seats[seat].hand;
      const opts = [];
      hand.forEach((t) => {
        Engine.endsFor(m, t).forEach((end) => opts.push({ tile: t, end: end }));
      });
      if (opts.length) {
        const pick = level === 'easy'
          ? opts[Math.floor(Math.random() * opts.length)]
          : this.botPick(m, seat, opts, level);
        Engine.playTile(m, seat, pick.tile.id, pick.end);
      } else if (m.boneyard.length) {
        Engine.drawTile(m, seat);
      } else {
        Engine.passTurn(m, seat);
      }
      return true;
    } catch (e) {
      try { Engine.passTurn(m, seat); } catch (e2) { /* give up */ }
      return true;
    }
  }

  /* normal: dump the heaviest tile but keep a follow-up in hand.
     hard: same, plus keeps doubles, watches the endgame and blocks short hands. */
  botPick(m, seat, opts, level) {
    const hand = m.seats[seat].hand;
    const hard = level === 'hard';
    let best = opts[0], bestScore = -1e9;
    for (const o of opts) {
      const t = o.tile;
      const after = hand.filter((x) => x.id !== t.id);
      let score = t.a + t.b;
      if (!after.length) score += 1000;
      const ends = Engine.endsFor(m, t);
      let newLeft = m.leftEnd, newRight = m.rightEnd;
      if (ends.indexOf('start') >= 0) { newLeft = t.a; newRight = t.b; }
      else if (o.end === 'left') newLeft = (t.a === m.leftEnd ? t.b : t.a);
      else if (o.end === 'right') newRight = (t.b === m.rightEnd ? t.a : t.b);
      const follows = after.filter((x) => x.a === newLeft || x.b === newLeft || x.a === newRight || x.b === newRight).length;
      score += follows * (hard ? 4 : 2);
      if (hard) {
        if (t.a === t.b) score -= 6;
        if (!m.boneyard.length) {
          const dead = after.filter((x) => x.a === t.a || x.b === t.a || x.a === t.b || x.b === t.b).length;
          score -= dead * 2;
        }
        const oppMin = m.seats.reduce((min, s, i) => (i === seat ? min : Math.min(min, s.hand.length)), 99);
        if (oppMin <= 2) score += (t.a + t.b) * 2;
      }
      if (score > bestScore) { bestScore = score; best = o; }
    }
    return best;
  }

  async alarm() {
    if (!this.room) return;

    if (this.room.match && this.room.match.phase === 'playing') {
      const p = this.room.players[this.room.match.turn];
      if (p && p.isBot) {
        this.botMove();
        this.syncPhase();
        await this.save();
        this.broadcast();
        await this.updateDirectory();
        await this.scheduleBot();
        return;
      }
    }

    if (this.room.match && this.room.match.phase === 'playing' && gameOf(this.room.match.mode) === 'domino') {
      const q = this.room.players[this.room.match.turn];
      if (q && !q.isBot && !this.isConnected(q.name)) {
        try {
          if (!Engine.hasPlay(this.room.match, this.room.match.turn)) {
            if (this.room.match.boneyard.length) Engine.drawTile(this.room.match, this.room.match.turn);
            else Engine.passTurn(this.room.match, this.room.match.turn);
          }
        } catch (e) { /* ignore */ }
        this.syncPhase();
        await this.save();
        this.broadcast();
        await this.scheduleBot();
        await this.ctx.storage.setAlarm(Date.now() + OFFLINE_TURN_MS);
        return;
      }
    }

    if (this.ctx.getWebSockets().length === 0) {
      await this.destroy();
    }
  }
}
