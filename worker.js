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

/* a hand's pip total is hidden information. The engines put every seat's total
   in the view, so the worker strips it for everyone but you while the round is
   live; the reveal opens the hands anyway. */
function scrubPips(v, seat, live) {
  if (!v || !Array.isArray(v.seats)) return v;
  v.seats = v.seats.map((s, i) => {
    if (!s || i === seat) return s;
    const c = Object.assign({}, s);
    delete c.pips;
    return c;
  });
  return v;
}

function viewMatch(match, seat) {
  const g = gameOf(match.mode);
  let v;
  if (g === 'tawla') v = Tawla.viewFor(match, seat);
  else if (g === 'skru') v = Skru.viewFor(match, seat);
  else if (g === 'konkan') v = Konkan.viewFor(match, seat);
  else v = Engine.viewFor(match, seat);
  return scrubPips(v, seat, matchLive(match));
}

function matchLive(match) {
  if (!match) return false;
  const p = match.phase;
  return p !== 'roundEnd' && p !== 'matchEnd';
}

/* refusals the player causes on purpose: they are answers, not faults */
const KNOWN_ERRORS = ['auth', 'no-room', 'room-full', 'room-started', 'not-host', 'not-in-room',
  'not-enough', 'too-many', 'bad-mode', 'wrong-game', 'no-game', 'no-round', 'not-found',
  'only-lobby', 'slowdown', 'kicked', 'unknown', 'bad'];

const BOT_DELAY_MS = 900;
const EMPTY_ROOM_MS = 3 * 60 * 1000;
const RECONNECT_ROOM_MS = 20 * 60 * 1000;   // a room with a running match waits this long for a reconnect
const OFFLINE_TURN_MS = 30 * 1000;
const LOBBY_DROP_MS = 90 * 1000;          // a lobby seat held by someone who left is freed          // then the game keeps moving for an offline player
/* the cup: one knockout every half hour, eight seats, prizes symbolic for now */
const TOUR_NAME = 'كأس دومينو';
const TOUR_MODE = '2p';
const TOUR_SIZE = 8;
const TOUR_GAP_MS = 30 * 60 * 1000;
const TOUR_ROUND_MS = 15 * 60 * 1000;
const TOUR_PRIZES = [
  { place: 1, label: 'الكأس', note: 'الكأس بتظهر على بروفايلك', value: '' },
  { place: 2, label: 'الوصيف', note: 'ميدالية فضية', value: '' },
  { place: 3, label: 'نصف النهائي', note: 'شارة المركز التالت', value: '' }
];
const DIR_MS = 1500;                      // the lobby directory is rebuilt at most this often
const LOBBY_TTL_MS = 2 * 60 * 60 * 1000;
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const PBKDF2_ITERATIONS = 10000;   /* Cloudflare's per-request CPU budget cannot afford more: signup and the hash upgrade were returning error 1101 */
const PBKDF2_LEGACY = 10000;

/* password rule: letters + numbers, at least 6 characters, nothing else */
const PASS_MIN = 6;
const PASS_MAX = 200;
const PASS_RE = /^(?=.*\p{L})(?=.*\p{N})[\s\S]{6,200}$/u;

/* clans: a small group a player belongs to, with a shared score */
const CLAN_CAP = 20;
const CLAN_NAME_RE = /^[\p{L}\p{N} _.-]{2,20}$/u;

/* a player's ranked points: a human win is worth three, a human match one */
function clanPoints(acc) {
  const st = (acc && acc.stats) || {};
  return (Number(st.hWins) || 0) * 3 + (Number(st.hGames) || 0);
}

/* rating: one number per game, human matches only, reset on the first of the month */
const GAME_IDS = ['domino', 'tawla', 'skru', 'konkan'];
const RATING_BASE = 1000;
const RATING_K = 24;

/* the month a rating belongs to, read in the players' own timezone */
function seasonKey(now) {
  const d = new Date(now || Date.now());
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit'
    }).formatToParts(d);
    const y = parts.find((p) => p.type === 'year');
    const m = parts.find((p) => p.type === 'month');
    if (y && m) return y.value + '-' + m.value;
  } catch (e) { /* fall through to UTC */ }
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0');
}

function freshRatings() {
  const out = {};
  for (const g of GAME_IDS) out[g] = RATING_BASE;
  return out;
}

/* this season's numbers for an account; a new month starts everyone fresh and
   the finished month is kept, so the profile can show last season's badge */
function ratingState(acc) {
  const season = seasonKey();
  const held = acc && acc.rating && typeof acc.rating === 'object' ? acc.rating : null;
  if (held && held.season === season && held.games) {
    return {
      season: season, games: Object.assign(freshRatings(), held.games),
      last: held.last || null, at: held.at || 0,
      played: held.played || {}
    };
  }
  const last = held && held.games
    ? { season: held.season, games: Object.assign(freshRatings(), held.games) }
    : (held && held.last) || null;
  return { season: season, games: freshRatings(), last: last, at: 0, played: {} };
}

/* straight elo: what a game against this opposition is worth */
function ratingDelta(mine, oppAvg, won) {
  const expect = 1 / (1 + Math.pow(10, (oppAvg - mine) / 400));
  return Math.round(RATING_K * ((won ? 1 : 0) - expect));
}

function newClanCode() {
  const buf = new Uint8Array(5);
  crypto.getRandomValues(buf);
  let out = '';
  for (let i = 0; i < 5; i++) out += 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[buf[i] % 32];
  return out;
}

/* seeded admin: only the PBKDF2 salt + hash are in the repo, never the password */
const ADMIN_USER = 'admin';
const ADMIN_SALT = 'jy47JAuUnnRPXXI5jEbnVA==';
const ADMIN_HASH = 'kUOdQkXXR5Oe11DKa2JNX3k6gI20sJcodPlawpJUv7k=';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/* voice notes: a WebSocket frame is capped at 1 MiB, so keep clips far below it */
const VOICE_MAX_BYTES = 120000;          /* raw audio per clip (base64 ~160 KB) */
const VOICE_MAX_B64 = 160000;
const VOICE_KEEP = 24;                   /* clips kept per room */
const VOICE_MIMES = ['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac'];

/* live chat */
const CHAT_KEEP = 80;
const CHAT_MAX_TEXT = 200;

/* a chat word filter a stranger can rely on: one short list, applied before
   anything is stored or broadcast, so the room never holds the word */
const CHAT_BAD = ['كلب', 'حمار', 'غبي', 'حقير', 'شرموط', 'قحبة', 'عاهر', 'زبالة', 'تافه', 'طيز', 'نيك', 'خول', 'fuck', 'shit', 'bitch', 'asshole', 'idiot', 'retard', 'slut', 'whore', 'bastard', 'nigger'];

function chatFilter(text) {
  let out = String(text || ''), hits = 0;
  for (const w of CHAT_BAD) {
    const re = new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    out = out.replace(re, () => { hits += 1; return '***'; });
  }
  return { text: out, hits: hits };
}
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

/* a recovery code is the only way back into an account when the password is
   gone, so it is long, easy to read out, and stored only as a hash */
const CODE_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LEN = 12;

function newRecoveryCode() {
  const buf = new Uint8Array(CODE_LEN);
  crypto.getRandomValues(buf);
  let out = '';
  for (let i = 0; i < CODE_LEN; i++) {
    if (i > 0 && i % 4 === 0) out += '-';
    out += CODE_ALPHA[buf[i] % CODE_ALPHA.length];
  }
  return out;
}

function normCode(v) {
  return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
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
const BUILD = '35';

/* ---------------- worker entry ---------------- */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/healthz') return new Response('ok');

    /* client-side events worth counting: an invite link was opened, a match
       actually started. Public, small, and limited so it cannot be spun */
    if (path === '/api/track' && request.method === 'POST') {
      const res = await env.USERS.get(env.USERS.idFromName('users')).fetch('https://users/track', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: await request.text()
      });
      return new Response(res.body, { status: res.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    }

    if (path === '/api/league') {
      const tk = url.searchParams.get('token') || '';
      const res = await env.USERS.get(env.USERS.idFromName('users')).fetch('https://users/league?token=' + encodeURIComponent(tk));
      return new Response(res.body, { status: res.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
    }

    /* a player reports a chat line; the record lands in the admin queue */
    if (path === '/api/report' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const who = await verifyToken(env, String(body.token || ''));
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const res = await env.USERS.get(env.USERS.idFromName('users')).fetch('https://users/report', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-internal': '1' },
        body: JSON.stringify({
          room: body.room, from: who.user, target: body.target,
          text: body.text, why: body.why
        })
      });
      return new Response(res.body, { status: res.status, headers: { 'content-type': 'application/json; charset=utf-8' } });
    }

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
      if (path === '/api/admin/stats') {
        const res = await env.USERS.get(env.USERS.idFromName('users')).fetch('https://users/admin/stats');
        return new Response(res.body, {
          status: res.status,
          headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
        });
      }
      if (path === '/api/admin/user-act' && request.method === 'POST') {
        const res = await env.USERS.get(env.USERS.idFromName('users')).fetch('https://users/user-act', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-internal': '1' },
          body: body || '{}'
        });
        return new Response(res.body, { status: res.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
      }
      if (path === '/api/admin/reports') {
        const res = await env.USERS.get(env.USERS.idFromName('users')).fetch('https://users/reports', { headers: { 'x-internal': '1' } });
        return new Response(res.body, { status: res.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
      }
      if (path === '/api/admin/report-act' && request.method === 'POST') {
        const res = await env.USERS.get(env.USERS.idFromName('users')).fetch('https://users/report-act', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-internal': '1' },
          body: body || '{}'
        });
        return new Response(res.body, { status: res.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
      }
      if (path === '/api/admin/chat') {
        const code = String(url.searchParams.get('code') || '').toUpperCase();
        if (!code) return json({ ok: false, error: 'nocode' }, 400);
        const res = await env.ROOMS.get(env.ROOMS.idFromName('room:' + code)).fetch('https://room/chatlog', {
          headers: { 'x-internal': '1' }
        });
        return new Response(res.body, { status: res.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
      }
      if (path === '/api/admin/logs') {
        const res = await env.USERS.get(env.USERS.idFromName('users')).fetch('https://users/admin/logs');
        return new Response(res.body, {
          status: res.status,
          headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
        });
      }

      /* demo/ops: start the open cup now instead of waiting for its time */
      if (path === '/api/admin/tour') {
        const res = await env.TOUR.get(env.TOUR.idFromName('tour')).fetch('https://tour/start', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-internal': '1' },
          body: '{}'
        });
        return new Response(res.body, {
          status: res.status,
          headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
        });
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

    if (path.indexOf('/api/tour') === 0) {
      const body = request.method === 'POST' ? await request.text() : undefined;
      const res = await env.TOUR.get(env.TOUR.idFromName('tour')).fetch(
        'https://tour' + path.slice('/api/tour'.length) + url.search,
        { method: request.method, headers: { 'content-type': 'application/json' }, body: body }
      );
      return new Response(res.body, {
        status: res.status,
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
      });
    }

    if (path.indexOf('/api/') === 0) {
      const body = request.method === 'POST' ? await request.text() : undefined;
      /* never let a client hand us an internal header: the account object
         trusts x-user on the social socket, so it has to be stripped here */
      const fwd = new Headers(request.headers);
      fwd.delete('x-user');
      fwd.delete('x-internal');
      fwd.delete('x-admin');
      fwd.delete('x-ip');
      /* the edge is the only thing that may say who is calling */
      fwd.set('x-ip', request.headers.get('cf-connecting-ip') || request.headers.get('x-real-ip') || 'unknown');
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
      /* a ban is checked before any socket opens, so a banned account cannot
         sit at a table, watch a room or use its chat */
      try {
        const fr = await env.USERS.get(env.USERS.idFromName('users')).fetch(
          'https://users/flags?user=' + encodeURIComponent(String(who.user).toLowerCase()),
          { headers: { 'x-internal': '1' } });
        const fd = await fr.json();
        if (fd && fd.ok && fd.banned) return new Response('banned', { status: 403 });
      } catch (e) { /* the store answers for itself; a blip must not lock the door */ }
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

/* one place for the server's own errors: they land in the account store where
   the admin screen can show them, instead of only in the dashboard */
async function logErr(env, kind, msg, extra) {
  try {
    await env.USERS.get(env.USERS.idFromName('users')).fetch('https://users/log', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-internal': '1' },
      body: JSON.stringify(Object.assign({ kind: kind, msg: String(msg || '').slice(0, 300) }, extra || {}))
    });
  } catch (e) { /* logging must never be the reason something fails */ }
}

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

/* ============================================================
   League night: Friday 20:00 Cairo time, four hours, points only
   from all-human matches. Cairo observes DST, so the local clock is
   read through one Intl call and the rest is plain arithmetic.
   ============================================================ */

const LEAGUE_TZ = 'Africa/Cairo';
const LEAGUE_HOURS = 4;

function cairoOffset(ts) {
  const p = new Intl.DateTimeFormat('en-US', {
    timeZone: LEAGUE_TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
  }).formatToParts(new Date(ts));
  const o = {};
  for (const x of p) o[x.type] = x.value;
  const wall = Date.UTC(Number(o.year), Number(o.month) - 1, Number(o.day),
    Number(o.hour) % 24, Number(o.minute), Number(o.second));
  return wall - (ts - (ts % 1000));
}

/* the night that started most recently, and the one after it */
function leagueWindow(now) {
  const off = cairoOffset(now);
  const local = now + off;
  const day = 86400000;
  const wd = new Date(local).getUTCDay();          /* 0 = Sunday, 5 = Friday */
  const midnight = local - (local % day);
  let startLocal = midnight + (5 - wd) * day + 20 * 3600000;
  if (startLocal > local) startLocal -= 7 * day;
  const startsAt = startLocal - off;
  const win = LEAGUE_HOURS * 3600000;
  const key = new Date(startLocal).toISOString().slice(0, 10);
  const on = now < startsAt + win;
  return { on: on, key: key, startsAt: startsAt, endsAt: startsAt + win, nextAt: startsAt + 7 * day };
}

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
          createdAt: Date.now(), lastSeenAt: 0, isAdmin: true, mustChange: true
        });
      } else if (!existing.isAdmin) {
        await this.ctx.storage.put(key, Object.assign({}, existing, { isAdmin: true }));
      } else if (existing.hash === 'H73rxOApVYL89lPoXp5b6k+tPNRfiRG4xIMGbIosi/k=' && ADMIN_HASH !== existing.hash) {
        /* the owner asked for a fresh admin password: replace the shipped one,
           but never touch a password he has already set himself */
        await this.ctx.storage.put(key, Object.assign({}, existing, { salt: ADMIN_SALT, hash: ADMIN_HASH, iter: 0, mustChange: true }));
      }
      /* the shipped password works once: until the owner sets his own, which
         then lives in this store instead of in the repo */
      if (existing && !existing.passSet && !existing.mustChange) {
        await this.ctx.storage.put(key, Object.assign({}, existing, { mustChange: true }));
      }
    });
  }

  /* a fixed-window counter per key: signup, login and guest creation each get
     their own budget, so one script cannot fill the store or guess passwords */
  async rate(key, limit, windowMs) {
    const now = Date.now();
    const k = 'rl:' + key;
    const cur = await this.ctx.storage.get(k);
    if (!cur || cur.reset < now) {
      await this.ctx.storage.put(k, { n: 1, reset: now + windowMs });
      return { ok: true };
    }
    if (cur.n >= limit) return { ok: false, retry: Math.ceil((cur.reset - now) / 1000) };
    cur.n += 1;
    await this.ctx.storage.put(k, cur);
    return { ok: true };
  }

  /* ---- counting ----
     One record holds every number the owner wants to read: sessions, guest
     sign-ups, guest to account conversion, rooms opened and rooms that ever got
     a second player, invite clicks, first match started and finished, and a
     per-day table of finished matches by game. Day one and day seven are kept
     per account, decided by the account's own age, so "returned" means came
     back, not was online. */
  async anState() {
    return (await this.ctx.storage.get('an')) || {
      sessions: 0, guests: 0, claims: 0, inviteClicks: 0, roomsCreated: 0, roomsFilled: 0,
      firstStarted: 0, firstFinished: 0, byDay: {}
    };
  }
  async anBump(fn) {
    const a = await this.anState();
    fn(a);
    const keys = Object.keys(a.byDay || {}).sort();
    while (keys.length > 31) delete a.byDay[keys.shift()];
    await this.ctx.storage.put('an', a);
    return a;
  }
  async anTouch(acc, key) {
    if (!acc || !acc.createdAt) return;
    const day = Math.floor((Date.now() - Number(acc.createdAt)) / 86400000);
    if ((day === 1 && !acc.d1) || (day === 7 && !acc.d7)) {
      if (day === 1) acc.d1 = true;
      if (day === 7) acc.d7 = true;
      await this.ctx.storage.put(key, acc);
    }
  }
  dayKeyOf(ts) {
    const d = new Date(ts);
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }

  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    const ip = request.headers.get('x-ip') || 'unknown';

    /* a client-side event the server cannot see on its own: an invite link was
       opened, or a match actually started on a table */
    if (path === '/track' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const ev = String(body.ev || '');
      if (ev === 'invite') {
        await this.anBump((a) => { a.inviteClicks = (a.inviteClicks || 0) + 1; });
        return json({ ok: true });
      }
      if (ev === 'match-end') {
        const who = String(body.user || '');
        const game = String(body.game || 'domino');
        const key = who ? 'u:' + who.toLowerCase() : '';
        const acc = key ? await this.ctx.storage.get(key) : null;
        await this.anBump((a) => {
          const day = this.dayKeyOf(Date.now());
          a.byDay = a.byDay || {};
          a.byDay[day] = a.byDay[day] || {};
          a.byDay[day][game] = (a.byDay[day][game] || 0) + 1;
        });
        if (acc && !acc.finishedAt) {
          acc.finishedAt = Date.now();
          await this.ctx.storage.put(key, acc);
          await this.anBump((a) => { a.firstFinished = (a.firstFinished || 0) + 1; });
        }
        return json({ ok: true });
      }
      if (ev === 'match-start') {
        const who = String(body.user || '');
        const game = String(body.game || 'domino');
        const key = who ? 'u:' + who.toLowerCase() : '';
        const acc = key ? await this.ctx.storage.get(key) : null;
        await this.anBump((a) => {
          const day = this.dayKeyOf(Date.now());
          a.byDay = a.byDay || {};
          a.byDay[day] = a.byDay[day] || {};
          a.byDay[day][game + ':start'] = (a.byDay[day][game + ':start'] || 0) + 1;
        });
        if (acc && !acc.startedAt) {
          acc.startedAt = Date.now();
          await this.ctx.storage.put(key, acc);
          await this.anBump((a) => { a.firstStarted = (a.firstStarted || 0) + 1; });
        }
        if (acc) await this.anTouch(acc, key);
        return json({ ok: true });
      }
      return json({ ok: true, skipped: true });
    }

    if (path === '/room-created' && request.method === 'POST') {
      if (request.headers.get('x-internal') !== '1') return json({ ok: false, error: 'forbidden' }, 403);
      await this.anBump((a) => { a.roomsCreated = (a.roomsCreated || 0) + 1; });
      return json({ ok: true });
    }

    if (path === '/room-filled' && request.method === 'POST') {
      if (request.headers.get('x-internal') !== '1') return json({ ok: false, error: 'forbidden' }, 403);
      await this.anBump((a) => { a.roomsFilled = (a.roomsFilled || 0) + 1; });
      return json({ ok: true });
    }

    if (path === '/league') {
      const win = leagueWindow(Date.now());
      const board = (win.key ? await this.ctx.storage.get('lg:' + win.key) : null) || { pts: {}, games: {} };
      const pts = board.pts || {}, games = board.games || {};
      const rows = Object.keys(pts).map((u) => ({
        name: u, pts: Number(pts[u]) || 0, games: Number(games[u]) || 0
      })).sort((a, b) => b.pts - a.pts || b.games - a.games || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      const all = await this.ctx.storage.list({ prefix: 'u:' });
      const disp = {};
      for (const acc of all.values()) if (acc && acc.username) disp[String(acc.username).toLowerCase()] = acc.username;
      for (const r of rows) if (disp[r.name]) r.name = disp[r.name];
      const who = await this.sessionOf(url, '');
      let me = null;
      if (who) {
        const u = String(who).toLowerCase();
        const idx = rows.findIndex((r) => r.name.toLowerCase() === u);
        me = { pts: Number(pts[u]) || 0, games: Number(games[u]) || 0, rank: idx >= 0 ? idx + 1 : 0 };
      }
      return json({ ok: true, on: win.on, key: win.key, startsAt: win.startsAt, endsAt: win.endsAt,
        nextAt: win.nextAt, top: rows.slice(0, 10), players: rows.length, me: me });
    }

    if (path === '/admin/stats') {
      const a = await this.anState();
      /* how many accounts were old enough to come back, and how many did */
      const all = await this.ctx.storage.list({ prefix: 'u:' });
      let eligible1 = 0, back1 = 0, eligible7 = 0, back7 = 0, accounts = 0, guests = 0;
      const now = Date.now();
      for (const acc of all.values()) {
        if (!acc || !acc.username) continue;
        accounts++;
        if (acc.guest) guests++;
        const age = now - Number(acc.createdAt || now);
        if (age >= 2 * 86400000) { eligible1++; if (acc.d1) back1++; }
        if (age >= 8 * 86400000) { eligible7++; if (acc.d7) back7++; }
      }
      return json({
        ok: true, stats: a,
        accounts, guests,
        d1: { eligible: eligible1, back: back1, pct: eligible1 ? Math.round((back1 / eligible1) * 100) : 0 },
        d7: { eligible: eligible7, back: back7, pct: eligible7 ? Math.round((back7 / eligible7) * 100) : 0 }
      });
    }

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
      /* the owner can never lock himself out of his own game */
      const isOwner = !!(existing && existing.isAdmin);

      if (path === '/signup') {
        /* shared networks are the norm here, so one address may open plenty of
           accounts; the cap only stops an endless stream */
        const lim = await this.rate('signup:' + ip, 60, 60 * 60 * 1000);
        if (!lim.ok) return json({ ok: false, error: 'slowdown', retry: lim.retry }, 429);
      } else if (!isOwner) {
        /* no per-address limit on signing in: carrier NAT puts a whole street
           behind one address. Guessing is stopped per name instead */
        const ul = await this.rate('login:' + username.toLowerCase(), 10, 15 * 60 * 1000);
        if (!ul.ok) return json({ ok: false, error: 'slowdown', retry: ul.retry }, 429);
      }

      if (path === '/signup') {
        if (existing) return json({ ok: false, error: 'taken' }, 409);
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const hash = await derive(password, salt, PBKDF2_ITERATIONS);
        await this.ctx.storage.put(key, {
          username: username, salt: b64(salt), hash: hash, iter: PBKDF2_ITERATIONS,
          createdAt: Date.now(), lastSeenAt: Date.now(), isAdmin: false
        });
      } else {
        if (!existing || !existing.salt) return json({ ok: false, error: 'badlogin' }, 401);
        const iter = Number(existing.iter) || PBKDF2_LEGACY;
        const hash = await derive(password, unb64(existing.salt), iter);
        if (hash !== existing.hash) return json({ ok: false, error: 'badlogin' }, 401);
        /* an old hash is re-cut at today's cost the first time it is used */
        if (iter < PBKDF2_ITERATIONS) {
          const freshSalt = crypto.getRandomValues(new Uint8Array(16));
          const fresh = await derive(password, freshSalt, PBKDF2_ITERATIONS);
          await this.ctx.storage.put(key, Object.assign({}, existing, {
            salt: b64(freshSalt), hash: fresh, iter: PBKDF2_ITERATIONS
          }));
        }
      }

      let account = await this.ctx.storage.get(key);
      /* an account from before recovery codes existed gets one now, shown once */
      let newCode = '';
      if (!account.guest && !account.rcHash && !account.mustChange) {
        const made = await this.mintCode(account);
        account = made.acc;
        newCode = made.code;
      }
      const token = randomToken();
      await this.ctx.storage.put('s:' + token, { user: account.username, exp: Date.now() + SESSION_MS });
      await this.ctx.storage.put(key, Object.assign({}, account, { lastSeenAt: Date.now() }));
      await this.anBump((a) => { a.sessions = (a.sessions || 0) + 1; });
      await this.anTouch(account, key);
      return json({ ok: true, token: token, username: account.username, admin: !!account.isAdmin,
        mustChange: !!account.mustChange, newCode: newCode });
    }

    /* a player who opened a room link gets a throwaway account and can play
       right away; nothing here needs a password, and the account is flagged so
       it stays out of the leaderboard until it is claimed */
    if (path === '/guest' && request.method === 'POST') {
      const gl = await this.rate('guest:' + ip, 200, 60 * 60 * 1000);
      if (!gl.ok) return json({ ok: false, error: 'slowdown', retry: gl.retry }, 429);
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
      await this.anBump((a) => { a.sessions = (a.sessions || 0) + 1; a.guests = (a.guests || 0) + 1; });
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
        username: username, guest: false, salt: b64(salt), hash: hash,
        iter: PBKDF2_ITERATIONS, createdAt: Date.now()
      });
      delete next.guest;
      await this.ctx.storage.put(key, next);
      await this.anBump((a) => { a.claims = (a.claims || 0) + 1; });
      const hist = await this.ctx.storage.get('h:' + who.toLowerCase());
      if (hist) await this.ctx.storage.put('h:' + username.toLowerCase(), hist);
      const rel = await this.ctx.storage.get('fr:' + who.toLowerCase());
      if (rel) await this.ctx.storage.put('fr:' + username.toLowerCase(), rel);
      await this.ctx.storage.delete('u:' + who.toLowerCase());
      await this.ctx.storage.delete('h:' + who.toLowerCase());
      await this.ctx.storage.delete('fr:' + who.toLowerCase());
      const made = await this.mintCode(next);
      const token = randomToken();
      await this.ctx.storage.put('s:' + token, { user: username, exp: Date.now() + SESSION_MS });
      return json({ ok: true, token: token, username: username, newCode: made.code });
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
      let newCode = '';
      if (acc && !acc.guest && !acc.rcHash && !acc.mustChange) {
        const made = await this.mintCode(acc);
        newCode = made.code;
      }
      return json({ ok: true, username: session.user, admin: !!(acc && acc.isAdmin), newCode: newCode,
        guest: !!(acc && acc.guest), mustChange: !!(acc && acc.mustChange) });
    }

    /* what the room needs to know before it lets someone talk: a mute and a
       ban live on the account, not in the room, so they follow the player */
    if (path === '/flags') {
      if (request.headers.get('x-internal') !== '1') return json({ ok: false, error: 'forbidden' }, 403);
      const u = String(url.searchParams.get('user') || '').toLowerCase();
      const acc = u ? await this.ctx.storage.get('u:' + u) : null;
      if (!acc) return json({ ok: true, muted: false, until: 0, banned: false });
      const until = Number(acc.muteUntil) || 0;
      return json({ ok: true, muted: until > Date.now(), until: until, banned: !!acc.banned });
    }

    if (path === '/report' && request.method === 'POST') {
      if (request.headers.get('x-internal') !== '1') return json({ ok: false, error: 'forbidden' }, 403);
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const rep = {
        id: 'r' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100).toString(36),
        at: Date.now(),
        room: String(body.room || '').slice(0, 12),
        from: String(body.from || '').slice(0, 40),
        target: String(body.target || '').slice(0, 40),
        text: String(body.text || '').slice(0, 240),
        why: String(body.why || '').slice(0, 40),
        state: 'open'
      };
      const list = (await this.ctx.storage.get('reports')) || [];
      list.unshift(rep);
      await this.ctx.storage.put('reports', list.slice(0, 300));
      await this.anBump((a) => { a.reports = (a.reports || 0) + 1; });
      return json({ ok: true, id: rep.id });
    }

    if (path === '/reports') {
      if (request.headers.get('x-internal') !== '1') return json({ ok: false, error: 'forbidden' }, 403);
      const list = (await this.ctx.storage.get('reports')) || [];
      return json({ ok: true, reports: list.filter((r) => r.state === 'open').slice(0, 100) });
    }

    /* the admin can also act on a name directly, without waiting for a report */
    if (path === '/user-act' && request.method === 'POST') {
      if (request.headers.get('x-internal') !== '1') return json({ ok: false, error: 'forbidden' }, 403);
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const u = String(body.user || '').toLowerCase();
      const key = 'u:' + u;
      const acc = u ? await this.ctx.storage.get(key) : null;
      if (!acc) return json({ ok: false, error: 'nouser' }, 404);
      const act = String(body.act || '');
      const hrs = Math.max(1, Math.min(168, Number(body.hours) || 24));
      if (act === 'mute') await this.ctx.storage.put(key, Object.assign({}, acc, { muteUntil: Date.now() + hrs * 3600000 }));
      else if (act === 'unmute') await this.ctx.storage.put(key, Object.assign({}, acc, { muteUntil: 0 }));
      else if (act === 'ban') await this.ctx.storage.put(key, Object.assign({}, acc, { banned: true, banAt: Date.now() }));
      else if (act === 'unban') await this.ctx.storage.put(key, Object.assign({}, acc, { banned: false }));
      else return json({ ok: false, error: 'noact' }, 400);
      return json({ ok: true });
    }

    if (path === '/report-act' && request.method === 'POST') {
      if (request.headers.get('x-internal') !== '1') return json({ ok: false, error: 'forbidden' }, 403);
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const list = (await this.ctx.storage.get('reports')) || [];
      const rep = list.find((r) => r.id === String(body.id || ''));
      if (!rep) return json({ ok: false, error: 'noreport' }, 404);
      const act = String(body.act || 'dismiss');
      const key = 'u:' + String(rep.target || '').toLowerCase();
      const acc = rep.target ? await this.ctx.storage.get(key) : null;
      if (act === 'mute' && acc) {
        const hrs = Math.max(1, Math.min(168, Number(body.hours) || 24));
        await this.ctx.storage.put(key, Object.assign({}, acc, { muteUntil: Date.now() + hrs * 3600000 }));
      } else if (act === 'unmute' && acc) {
        await this.ctx.storage.put(key, Object.assign({}, acc, { muteUntil: 0 }));
      } else if (act === 'ban' && acc) {
        await this.ctx.storage.put(key, Object.assign({}, acc, { banned: true, banAt: Date.now() }));
      } else if (act === 'unban' && acc) {
        await this.ctx.storage.put(key, Object.assign({}, acc, { banned: false }));
      }
      rep.state = act === 'dismiss' ? 'dismissed' : 'acted';
      rep.act = act;
      rep.actAt = Date.now();
      await this.ctx.storage.put('reports', list);
      return json({ ok: true, report: rep });
    }

    if (path === '/admin/users') {
      const out = [];
      const all = await this.ctx.storage.list({ prefix: 'u:' });
      for (const pair of all) {
        const v = pair[1];
        if (!v || !v.username) continue;
        out.push({
          username: v.username, createdAt: v.createdAt || 0,
          lastSeenAt: v.lastSeenAt || 0, isAdmin: !!v.isAdmin, susp: !!v.susp
        });
      }
      out.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      return json({ ok: true, users: out });
    }

    /* the owner sets his own admin password here: it then lives in this store,
       not in the repo, and the shipped one stops being the way in */
    if (path === '/pass' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const who = await this.sessionOf(url, body.token);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const acc = await this.account(who);
      if (!acc || !acc.isAdmin) return json({ ok: false, error: 'forbidden' }, 403);
      const password = String(body.password || '');
      if (password.length < PASS_MIN || password.length > PASS_MAX || !PASS_RE.test(password)) {
        return json({ ok: false, error: 'shortpass' }, 400);
      }
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const hash = await derive(password, salt, PBKDF2_ITERATIONS);
      const after = Object.assign({}, acc, {
        salt: b64(salt), hash: hash, iter: PBKDF2_ITERATIONS, passSet: true, mustChange: false
      });
      await this.ctx.storage.put('u:' + acc.username.toLowerCase(), after);
      const made = after.rcHash ? { acc: after, code: '' } : await this.mintCode(after);
      return json({ ok: true, newCode: made.code });
    }

    /* username + recovery code sets a new password; the code is single use and
       a fresh one comes back with the answer */
    if (path === '/recover' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const uname = String(body.username || '').trim().toLowerCase();
      const acc = await this.account(uname);
      if (!acc || !acc.isAdmin) {
        /* per name, not per address, for the same reason as sign-in */
        const ul = await this.rate('rcode:' + uname, 10, 15 * 60 * 1000);
        if (!ul.ok) return json({ ok: false, error: 'slowdown', retry: ul.retry }, 429);
      }
      const password = String(body.password || '');
      if (!acc || acc.guest || !acc.rcHash || !acc.rcSalt) return json({ ok: false, error: 'badcode' }, 401);
      const iter = Number(acc.rcIter) || PBKDF2_ITERATIONS;
      const got = await derive(normCode(body.code), unb64(acc.rcSalt), iter);
      if (got !== acc.rcHash) return json({ ok: false, error: 'badcode' }, 401);
      if (password.length < PASS_MIN || password.length > PASS_MAX || !PASS_RE.test(password)) {
        return json({ ok: false, error: 'shortpass' }, 400);
      }
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const hash = await derive(password, salt, PBKDF2_ITERATIONS);
      const sessions = await this.ctx.storage.list({ prefix: 's:' });
      for (const pair of sessions) {
        const v = pair[1];
        if (v && String(v.user).toLowerCase() === acc.username.toLowerCase()) await this.ctx.storage.delete(pair[0]);
      }
      const made = await this.mintCode(Object.assign({}, acc, {
        salt: b64(salt), hash: hash, iter: PBKDF2_ITERATIONS, passSet: true, mustChange: false
      }));
      return json({ ok: true, username: acc.username, newCode: made.code });
    }

    if (path === '/log' && request.method === 'POST') {
      if (request.headers.get('x-internal') !== '1') return json({ ok: false, error: 'forbidden' }, 403);
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const at = Date.now();
      /* نفس الخطأ متكرر في دقيقة = سطر واحد بعدّاد، مش ٣٠ سطر */
      const recent = await this.ctx.storage.list({ prefix: 'log:' });
      const ringKeys = [...recent.keys()].sort();
      const lastKey = ringKeys.length ? ringKeys[ringKeys.length - 1] : '';
      const last = lastKey ? recent.get(lastKey) : null;
      const sameMsg = String(body.msg || '').slice(0, 300);
      if (last && last.msg === sameMsg && last.kind === String(body.kind || 'error').slice(0, 30) &&
          last.room === String(body.room || '').slice(0, 12) && at - last.at < 60000) {
        await this.ctx.storage.put(lastKey, Object.assign({}, last, { at: at, n: (last.n || 1) + 1 }));
        return json({ ok: true });
      }
      await this.ctx.storage.put('log:' + at + '-' + Math.floor(Math.random() * 1000), {
        at: at, kind: String(body.kind || 'error').slice(0, 30),
        msg: sameMsg, n: 1,
        room: String(body.room || '').slice(0, 12), user: String(body.user || '').slice(0, 40)
      });
      /* keep the ring short: the newest 300 lines are enough to see a pattern */
      const all = await this.ctx.storage.list({ prefix: 'log:' });
      const keys = [...all.keys()].sort();
      for (const k of keys.slice(0, Math.max(0, keys.length - 300))) await this.ctx.storage.delete(k);
      return json({ ok: true });
    }

    if (path === '/admin/logs') {
      const all = await this.ctx.storage.list({ prefix: 'log:' });
      const rows = [];
      for (const pair of all) rows.push(pair[1]);
      rows.sort((a, b) => b.at - a.at);
      return json({ ok: true, logs: rows.slice(0, 100) });
    }

    /* a report is kept for the admin; nothing is decided automatically */
    if (path === '/report' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const who = await this.sessionOf(url, body.token);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const target = String(body.name || '').trim();
      if (!target || target.toLowerCase() === who.toLowerCase()) return json({ ok: false, error: 'bad' }, 400);
      const k = 'rep:' + target.toLowerCase();
      const list = (await this.ctx.storage.get(k)) || [];
      list.unshift({ by: who, reason: String(body.reason || '').slice(0, 200), at: Date.now() });
      await this.ctx.storage.put(k, list.slice(0, 50));
      return json({ ok: true });
    }

    /* blocking hides that player's chat from you; it is not a room ban */
    if (path === '/block' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const who = await this.sessionOf(url, body.token);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const target = String(body.name || '').trim().toLowerCase();
      if (!target || target === who.toLowerCase()) return json({ ok: false, error: 'bad' }, 400);
      const k = 'blk:' + who.toLowerCase();
      const map = (await this.ctx.storage.get(k)) || {};
      if (body.off) delete map[target]; else map[target] = Date.now();
      await this.ctx.storage.put(k, map);
      return json({ ok: true, blocked: Object.keys(map) });
    }

    /* the player deletes their own account: the row, the sessions, the history
       and their name in other people's friend lists all go */
    if (path === '/delete' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const who = await this.sessionOf(url, body.token);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const acc = await this.account(who);
      if (!acc) return json({ ok: false, error: 'auth' }, 401);
      if (acc.isAdmin) return json({ ok: false, error: 'forbidden' }, 403);
      if (!acc.guest) {
        const iter = Number(acc.iter) || PBKDF2_LEGACY;
        const hash = await derive(String(body.password || ''), unb64(acc.salt), iter);
        if (hash !== acc.hash) return json({ ok: false, error: 'badlogin' }, 401);
      }
      const low = acc.username.toLowerCase();
      const sessions = await this.ctx.storage.list({ prefix: 's:' });
      for (const pair of sessions) {
        const v = pair[1];
        if (v && String(v.user).toLowerCase() === low) await this.ctx.storage.delete(pair[0]);
      }
      await this.ctx.storage.delete('u:' + low);
      await this.ctx.storage.delete('h:' + low);
      await this.ctx.storage.delete('fr:' + low);
      await this.ctx.storage.delete('blk:' + low);
      /* take the name out of everyone else's lists */
      const rels = await this.ctx.storage.list({ prefix: 'fr:' });
      for (const pair of rels) {
        const v = pair[1] || {};
        const friends = Array.isArray(v.friends) ? v.friends.filter((x) => String(x).toLowerCase() !== low) : [];
        const out = Array.isArray(v.out) ? v.out.filter((x) => String(x).toLowerCase() !== low) : [];
        const inc = Array.isArray(v.in) ? v.in.filter((x) => String(x).toLowerCase() !== low) : [];
        if (friends.length !== (v.friends || []).length || out.length !== (v.out || []).length || inc.length !== (v.in || []).length) {
          await this.ctx.storage.put(pair[0], Object.assign({}, v, { friends: friends, out: out, in: inc }));
        }
      }
      return json({ ok: true });
    }

    /* every other device is signed out */
    if (path === '/logout-all' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const who = await this.sessionOf(url, body.token);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const all = await this.ctx.storage.list({ prefix: 's:' });
      let n = 0;
      for (const pair of all) {
        const v = pair[1];
        if (v && String(v.user).toLowerCase() === who.toLowerCase() && pair[0] !== 's:' + String(body.token || '')) {
          await this.ctx.storage.delete(pair[0]);
          n += 1;
        }
      }
      return json({ ok: true, signedOut: n });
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
      let acc = await this.account(who);
      if (!acc) return json({ ok: false, error: 'auth' }, 401);
      const hist = (await this.ctx.storage.get('h:' + who.toLowerCase())) || [];
      /* accounts that played before human-only numbers existed start those at
         zero; fill them once from the matches still on record so the profile
         never shows more human matches than matches */
      const st0 = acc.stats || {};
      if (!st0.hBack && Number(st0.games) > 0) {
        let hg = 0, hw = 0;
        for (const m of hist) {
          if (Number(m.bots) > 0) continue;
          if ((m.opp || []).some((o) => o && o.bot)) continue;
          hg += 1;
          if (m.won) hw += 1;
        }
        const st = Object.assign({}, st0, {
          hGames: Math.max(Number(st0.hGames) || 0, hg),
          hWins: Math.max(Number(st0.hWins) || 0, hw),
          hBack: true
        });
        acc = Object.assign({}, acc, { stats: st });
        await this.ctx.storage.put('u:' + who.toLowerCase(), acc);
      }
      const blk = (await this.ctx.storage.get('blk:' + who.toLowerCase())) || {};
      const prof = this.profileOf(acc);
      const mine = await this.clanOf(acc.username);
      prof.clan = mine ? { code: mine.code, name: mine.name, owner: String(mine.owner).toLowerCase() === acc.username.toLowerCase() } : null;
      const rs = ratingState(acc);
      prof.rating = { season: rs.season, games: rs.games, last: rs.last };
      return json({ ok: true, profile: prof, history: hist.slice(0, HISTORY_KEEP),
        blocked: Object.keys(blk) });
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

    /* ---------- clans ---------- */

    if (path === '/clans' ) {
      /* internal: room and lobby want the clan name next to each player */
      const names = String(url.searchParams.get('names') || '').split(',').filter(Boolean).slice(0, 40);
      const out = {};
      for (const nm of names) {
        const code = await this.ctx.storage.get('clu:' + nm.toLowerCase());
        if (!code) continue;
        const clan = await this.ctx.storage.get('cl:' + code);
        if (clan) out[nm] = clan.name;
      }
      return json({ ok: true, clans: out });
    }

    if (path === '/clan') {
      const who = await this.sessionOf(url);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const clan = await this.clanOf(who);
      return json({ ok: true, clan: await this.clanView(clan), board: await this.clanBoard() });
    }

    if (path === '/clan/create' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const who = await this.sessionOf(url, body.token);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const acc = await this.account(who);
      if (!acc || acc.guest) return json({ ok: false, error: 'auth' }, 401);
      const lim = await this.rate('clan:' + who.toLowerCase(), 5, 60 * 60 * 1000);
      if (!lim.ok) return json({ ok: false, error: 'slowdown', retry: lim.retry }, 429);
      if (await this.clanOf(who)) return json({ ok: false, error: 'already' }, 409);
      const name = String(body.name || '').trim().replace(/\s+/g, ' ');
      if (!CLAN_NAME_RE.test(name)) return json({ ok: false, error: 'badname' }, 400);
      if (await this.ctx.storage.get('cln:' + name.toLowerCase())) return json({ ok: false, error: 'taken' }, 409);
      let code = '';
      for (let i = 0; i < 8; i++) {
        const c = newClanCode();
        if (!(await this.ctx.storage.get('cl:' + c))) { code = c; break; }
      }
      if (!code) return json({ ok: false, error: 'busy' }, 503);
      const clan = { code: code, name: name, owner: acc.username, members: [acc.username], createdAt: Date.now() };
      await this.ctx.storage.put('cl:' + code, clan);
      await this.ctx.storage.put('cln:' + name.toLowerCase(), code);
      await this.ctx.storage.put('clu:' + acc.username.toLowerCase(), code);
      return json({ ok: true, clan: await this.clanView(clan), board: await this.clanBoard() });
    }

    if (path === '/clan/join' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const who = await this.sessionOf(url, body.token);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const acc = await this.account(who);
      if (!acc || acc.guest) return json({ ok: false, error: 'auth' }, 401);
      const lim = await this.rate('clanj:' + who.toLowerCase(), 20, 60 * 60 * 1000);
      if (!lim.ok) return json({ ok: false, error: 'slowdown', retry: lim.retry }, 429);
      if (await this.clanOf(who)) return json({ ok: false, error: 'already' }, 409);
      const code = String(body.code || '').trim().toUpperCase();
      const clan = code ? await this.ctx.storage.get('cl:' + code) : null;
      if (!clan) return json({ ok: false, error: 'no-clan' }, 404);
      if ((clan.members || []).length >= CLAN_CAP) return json({ ok: false, error: 'full' }, 409);
      const members = (clan.members || []).concat([acc.username]);
      const next = Object.assign({}, clan, { members: members });
      await this.ctx.storage.put('cl:' + clan.code, next);
      await this.ctx.storage.put('clu:' + acc.username.toLowerCase(), clan.code);
      return json({ ok: true, clan: await this.clanView(next), board: await this.clanBoard() });
    }

    if (path === '/clan/leave' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const who = await this.sessionOf(url, body.token);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const clan = await this.clanOf(who);
      if (!clan) return json({ ok: false, error: 'no-clan' }, 404);
      const acc = await this.account(who);
      const me = acc ? acc.username : who;
      const rest = (clan.members || []).filter((n) => String(n).toLowerCase() !== String(me).toLowerCase());
      await this.ctx.storage.delete('clu:' + String(me).toLowerCase());
      if (!rest.length) {
        await this.ctx.storage.delete('cl:' + clan.code);
        await this.ctx.storage.delete('cln:' + String(clan.name).toLowerCase());
        return json({ ok: true, clan: null, board: await this.clanBoard() });
      }
      const next = Object.assign({}, clan, {
        members: rest,
        owner: String(clan.owner).toLowerCase() === String(me).toLowerCase() ? rest[0] : clan.owner
      });
      await this.ctx.storage.put('cl:' + clan.code, next);
      return json({ ok: true, clan: null, board: await this.clanBoard() });
    }

    if (path === '/clan/kick' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const who = await this.sessionOf(url, body.token);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const clan = await this.clanOf(who);
      if (!clan) return json({ ok: false, error: 'no-clan' }, 404);
      if (String(clan.owner).toLowerCase() !== String(who).toLowerCase()) return json({ ok: false, error: 'not-owner' }, 403);
      const target = String(body.name || '').trim().toLowerCase();
      if (!target) return json({ ok: false, error: 'not-in-clan' }, 404);
      if (target === String(who).toLowerCase()) return json({ ok: false, error: 'not-owner' }, 400);
      if (!(clan.members || []).some((n) => String(n).toLowerCase() === target)) return json({ ok: false, error: 'not-in-clan' }, 404);
      const rest = clan.members.filter((n) => String(n).toLowerCase() !== target);
      await this.ctx.storage.delete('clu:' + target);
      const next = Object.assign({}, clan, { members: rest });
      await this.ctx.storage.put('cl:' + clan.code, next);
      return json({ ok: true, clan: await this.clanView(next), board: await this.clanBoard() });
    }

    if (path === '/clan/disband' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const who = await this.sessionOf(url, body.token);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const clan = await this.clanOf(who);
      if (!clan) return json({ ok: false, error: 'no-clan' }, 404);
      if (String(clan.owner).toLowerCase() !== String(who).toLowerCase()) return json({ ok: false, error: 'not-owner' }, 403);
      for (const n of clan.members || []) await this.ctx.storage.delete('clu:' + String(n).toLowerCase());
      await this.ctx.storage.delete('cl:' + clan.code);
      await this.ctx.storage.delete('cln:' + String(clan.name).toLowerCase());
      return json({ ok: true, clan: null, board: await this.clanBoard() });
    }

    if (path === '/rating') {
      const who = await this.sessionOf(url);
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      const acc = await this.account(who);
      if (!acc) return json({ ok: false, error: 'auth' }, 401);
      const want = String(url.searchParams.get('game') || '');
      const game = GAME_IDS.indexOf(want) >= 0 ? want : 'domino';
      const rs = ratingState(acc);

      /* the board is this month, this game: only players who finished a human
         match this season have a number that means anything */
      const rows = [];
      const all = await this.ctx.storage.list({ prefix: 'u:' });
      for (const pair of all) {
        const a = pair[1];
        if (!a || !a.username || a.guest) continue;
        const st = ratingState(a);
        if (!st.played || !st.played[game]) continue;
        rows.push({
          name: a.username,
          displayName: this.dname(a),
          avatar: a.avatar || '',
          rating: Number(st.games[game]) || RATING_BASE
        });
      }
      rows.sort((x, y) => (y.rating - x.rating) || x.name.localeCompare(y.name));
      let me = null;
      const meIdx = rows.findIndex((r) => String(r.name).toLowerCase() === String(acc.username).toLowerCase());
      if (meIdx >= 0) me = { rating: rows[meIdx].rating, rank: meIdx + 1, total: rows.length };
      const board = rows.slice(0, 20).map((r, i) => Object.assign({ rank: i + 1 }, r));
      return json({
        ok: true, game: game, season: rs.season, base: RATING_BASE,
        mine: { season: rs.season, games: rs.games, last: rs.last },
        board: board, me: me, total: rows.length
      });
    }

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
      const clanIdx = await this.ctx.storage.list({ prefix: 'clu:' });
      const clanNames = {};
      for (const pair of clanIdx) {
        const clan = await this.ctx.storage.get('cl:' + pair[1]);
        if (clan) clanNames[String(pair[0]).slice(4)] = clan.name;
      }
      const all = await this.ctx.storage.list({ prefix: 'u:' });
      for (const pair of all) {
        const v = pair[1];
        if (!v || !v.username || v.guest) continue;
        if (scope === 'friends' && !only[v.username.toLowerCase()]) continue;
        const st = v.stats || {};
        rows.push({
          name: v.username, displayName: this.dname(v), avatar: v.avatar || '',
          matchesWon: st.hWins || 0, games: st.hGames || 0,
          roundsWon: st.roundsWon || 0, best: st.best || 0, admin: !!v.isAdmin,
          allWins: st.matchesWon || 0, allGames: st.games || 0,
          clan: clanNames[v.username.toLowerCase()] || ''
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
    /* the tournament (and anything else on the server) talks to a player's
       social socket through here; a browser can never call it */
    if (path === '/notice' && request.method === 'POST') {
      if (request.headers.get('x-internal') !== '1') return json({ ok: false, error: 'forbidden' }, 403);
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const to = Array.isArray(body.to) ? body.to.map(String) : [];
      const msg = body.msg || {};
      if (!to.length) return json({ ok: true, sent: 0 });
      let sent = 0;
      for (const ws of this.ctx.getWebSockets()) {
        const a = ws.deserializeAttachment() || {};
        if (to.indexOf(String(a.user)) < 0) continue;
        wsSend(ws, msg);
        sent += 1;
      }
      return json({ ok: true, sent: sent });
    }

    if (path === '/cup' && request.method === 'POST') {
      if (request.headers.get('x-internal') !== '1') return json({ ok: false, error: 'forbidden' }, 403);
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const acc = await this.account(String(body.user || ''));
      if (!acc) return json({ ok: false, error: 'nouser' }, 404);
      const cups = Array.isArray(acc.cups) ? acc.cups.slice() : [];
      cups.unshift({ name: String(body.name || TOUR_NAME), at: Number(body.at) || Date.now() });
      await this.ctx.storage.put('u:' + acc.username.toLowerCase(),
        Object.assign({}, acc, { cups: cups.slice(0, 20) }));
      return json({ ok: true });
    }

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
      const bots = Number(body.bots) || botNames.length;
      const seats = (body.seats && typeof body.seats === 'object') ? body.seats : {};
      const teams = !!body.teams;
      const teamOf = Array.isArray(body.teamOf) ? body.teamOf : [];
      const scores = Array.isArray(body.scores) ? body.scores : [];
      const rounds = (body.rounds && typeof body.rounds === 'object') ? body.rounds : {};
      const target = Number(body.target) || 0;
      const w = (body.winnerSeat === null || body.winnerSeat === undefined) ? -1 : Number(body.winnerSeat);
      if (!mode || !humans.length) return json({ ok: true, skipped: true });

      const lgw = leagueWindow(Date.now());
      /* win trading: two accounts that keep meeting, with the same one taking
         every win. Nothing else in a room can see that pattern. */
      const pairHumans = (humans.length === 2 && !bots) ? humans.map((x) => String(x).toLowerCase()).sort() : null;
      const pairKey = pairHumans ? 'pt:' + pairHumans[0] + '|' + pairHumans[1] : '';
      const pairRec = pairKey ? ((await this.ctx.storage.get(pairKey)) || { n: 0, first: 0, wins: {}, flagged: false }) : null;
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
        /* numbers a stranger can trust: only all-human matches count on the
           board, so nobody climbs it by farming the computer */
        st.hGames = Number(st.hGames) || 0;
        st.hWins = Number(st.hWins) || 0;
        const susp = !!(acc.susp || (pairRec && pairRec.flagged));
        if (!bots) {
          st.hGames += 1;
          if (won && !susp) st.hWins += 1;
        }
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
        /* league night: a win is 3, turning up is 1, and the computer never counts */
        if (lgw.on && !bots) {
          const lk = 'lg:' + lgw.key;
          const lb = (await this.ctx.storage.get(lk)) || { pts: {}, games: {} };
          lb.pts = lb.pts || {}; lb.games = lb.games || {};
          const lu = acc.username.toLowerCase();
          lb.pts[lu] = (Number(lb.pts[lu]) || 0) + (won ? 3 : 1);
          lb.games[lu] = (Number(lb.games[lu]) || 0) + 1;
          await this.ctx.storage.put(lk, lb);
        }
        /* a finished match is a finished match, bot or human: the first one is
           what "أول ماتش خلص" counts, and a human match never passes /track */
        if (!acc.finishedAt) {
          await this.ctx.storage.put('u:' + acc.username.toLowerCase(), Object.assign({}, acc, { stats: st, day: day, finishedAt: Date.now() }));
          await this.anBump((a) => { a.firstFinished = (a.firstFinished || 0) + 1; });
        }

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

      /* the pair book: five or more meetings inside six hours with one side
         taking ninety percent or more of them is trading, not a rivalry */
      if (pairRec && pairHumans) {
        const at = Date.now();
        if (!pairRec.first) pairRec.first = at;
        pairRec.n = (Number(pairRec.n) || 0) + 1;
        const winUser = w >= 0 ? (humans.find((h) => Number(seats[h]) === w) || '').toLowerCase() : '';
        if (winUser) pairRec.wins[winUser] = (Number(pairRec.wins[winUser]) || 0) + 1;
        const top = Object.keys(pairRec.wins).reduce((m, k) => Math.max(m, Number(pairRec.wins[k]) || 0), 0);
        if (!pairRec.flagged && pairRec.n >= 5 && (at - pairRec.first) < 6 * 3600000 && top / pairRec.n >= 0.9) {
          pairRec.flagged = true;
          for (const u of pairHumans) {
            const a2 = await this.account(u);
            if (a2 && !a2.susp) {
              await this.ctx.storage.put('u:' + u, Object.assign({}, a2, { susp: true, suspAt: at }));
              await this.anBump((a) => { a.suspects = (a.suspects || 0) + 1; });
            }
          }
        }
        await this.ctx.storage.put(pairKey, pairRec);
      }

      /* the rating: humans only, per game, so farming the computer moves nothing */
      if (!bots && !(pairRec && pairRec.flagged)) {
        const gameId = GAME_IDS.indexOf(game) >= 0 ? game : gameOf(mode);
        const rows = [];
        for (const h of humans) {
          const acc = await this.account(h);
          if (!acc) continue;
          const seat = Number(seats[h]);
          rows.push({
            acc: acc,
            seat: seat,
            won: w >= 0 && (teams ? teamOf[seat] === w : seat === w),
            state: ratingState(acc)
          });
        }
        for (const row of rows) {
          const rivals = rows.filter((o) => o !== row &&
            (teams ? teamOf[o.seat] !== teamOf[row.seat] : true));
          const oppAvg = rivals.length
            ? rivals.reduce((sum, o) => sum + (Number(o.state.games[gameId]) || RATING_BASE), 0) / rivals.length
            : RATING_BASE;
          const mine = Number(row.state.games[gameId]) || RATING_BASE;
          const next = Math.max(100, mine + ratingDelta(mine, oppAvg, row.won));
          const games = Object.assign({}, row.state.games);
          games[gameId] = next;
          const played = Object.assign({}, row.state.played || {});
          played[gameId] = Date.now();
          await this.ctx.storage.put('u:' + row.acc.username.toLowerCase(), Object.assign({}, row.acc, {
            rating: {
              season: row.state.season, games: games, last: row.state.last || null,
              at: Date.now(), played: played
            }
          }));
        }
      }
      return json({ ok: true });
    }

    return json({ ok: false, error: 'notfound' }, 404);
  }

  /* ---------- accounts, friends and presence: helpers ---------- */

  async clanOf(name) {
    const code = await this.ctx.storage.get('clu:' + String(name || '').toLowerCase());
    return code ? ((await this.ctx.storage.get('cl:' + code)) || null) : null;
  }

  async clanView(clan) {
    if (!clan) return null;
    const members = [];
    let total = 0;
    for (const name of clan.members || []) {
      const acc = await this.account(name);
      const pts = acc ? clanPoints(acc) : 0;
      total += pts;
      members.push({
        name: acc ? acc.username : name,
        displayName: acc ? this.dname(acc) : name,
        avatar: (acc && acc.avatar) || '',
        points: pts,
        owner: String(name).toLowerCase() === String(clan.owner).toLowerCase()
      });
    }
    members.sort((a, b) => (b.points - a.points) || a.name.localeCompare(b.name));
    return { code: clan.code, name: clan.name, owner: clan.owner, points: total, members: members, cap: CLAN_CAP };
  }

  async clanBoard() {
    const map = {};
    const clans = await this.ctx.storage.list({ prefix: 'cl:' });
    for (const pair of clans) {
      const c = pair[1];
      if (!c || !c.code) continue;
      map[c.code] = { code: c.code, name: c.name, points: 0, members: (c.members || []).length };
    }
    if (!Object.keys(map).length) return [];
    const idx = await this.ctx.storage.list({ prefix: 'clu:' });
    const byName = {};
    for (const pair of idx) byName[String(pair[0]).slice(4)] = pair[1];
    const accounts = await this.ctx.storage.list({ prefix: 'u:' });
    for (const pair of accounts) {
      const a = pair[1];
      if (!a || !a.username || a.guest) continue;
      const code = byName[a.username.toLowerCase()];
      if (code && map[code]) map[code].points += clanPoints(a);
    }
    return Object.values(map)
      .sort((x, y) => (y.points - x.points) || (y.members - x.members) || x.name.localeCompare(y.name))
      .slice(0, 20);
  }

  /* store a fresh code as a hash and hand the readable one back once */
  async mintCode(acc) {
    const code = newRecoveryCode();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const hash = await derive(normCode(code), salt, PBKDF2_ITERATIONS);
    const next = Object.assign({}, acc, {
      rcSalt: b64(salt), rcHash: hash, rcIter: PBKDF2_ITERATIONS, rcAt: Date.now()
    });
    await this.ctx.storage.put('u:' + String(next.username).toLowerCase(), next);
    return { acc: next, code: code };
  }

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
        matchesWon: st.matchesWon || 0, streak: st.streak || 0, best: st.best || 0,
        hGames: st.hGames || 0, hWins: st.hWins || 0
      },
      cups: Array.isArray(acc.cups) ? acc.cups.slice(0, 12) : []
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
      this.markDirty();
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
      this.markDirty();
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

  /* a hundred rooms changing state used to mean a hundred fan-outs to every
     open lobby. The directory is rebuilt at most once per window instead. */
  markDirty() {
    if (this.pending) return;
    this.pending = true;
    this.ctx.storage.setAlarm(Date.now() + DIR_MS).catch(() => {});
  }

  async alarm() {
    this.pending = false;
    this.broadcast();
  }

  broadcast() {
    const sockets = this.ctx.getWebSockets();
    if (!sockets.length) return;
    const msg = JSON.stringify({ t: 'rooms', rooms: this.list() });
    for (const ws of sockets) {
      try { ws.send(msg); } catch (e) { /* gone */ }
    }
  }

  /* drop rooms whose Durable Object is gone, and refresh live details */
  async prune() {
    const now = Date.now();
    if (this.lastPrune && now - this.lastPrune < 20000) return this.rooms;
    this.lastPrune = now;
    let changed = false;
    for (const code of Object.keys(this.rooms)) {
      const cached = this.rooms[code] || {};
      if (!cached.at || now - cached.at > LOBBY_TTL_MS) { delete this.rooms[code]; changed = true; continue; }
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

    /* the admin reads a room's recent chat after a complaint: internal only,
       the last sixty lines, with deletions kept as a dash */
    if (url.pathname === '/chatlog') {
      if (request.headers.get('x-internal') !== '1') return json({ ok: false, error: 'forbidden' }, 403);
      const chat = (this.room && this.room.chat) || [];
      return json({ ok: true, code: (this.room && this.room.code) || '', chat: chat.slice(-60).map((m) => ({ at: m.at, name: m.name, text: m.text, sys: !!m.sys, deleted: !!m.deleted })) });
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

  /* the host's chair: empty means whoever is here takes it, so a room never
     freezes because the owner closed the tab */
  hostGone() {
    if (!this.room) return true;
    const h = this.room.players.find((p) => p.name === this.room.host);
    if (!h) return true;
    if (h.isBot) return false;
    return !this.isConnected(h.name);
  }

  async takeHost(by) {
    if (!this.room || !by || this.room.host === by) return false;
    this.room.host = by;
    this.pushSys('host', by);
    await this.save();
    this.broadcast();
    await this.updateDirectory();
    return true;
  }

  /* host or admin: remove a player and disconnect them */
  async kick(name, by) {
    if (!this.room) return { ok: false, error: 'no-room' };
    const idx = this.room.players.findIndex((p) => p.name === name);
    if (idx < 0) return { ok: false, error: 'not-found' };
    this.room.players.splice(idx, 1);
    await this.refreshClans();
    this.pushSys('kick', name, by || 'admin');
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

  /* a per-player, per-kind throttle that lives in memory: chat reactions, read
     acks and typing are the cheapest things to spam, and none of them may cost
     a storage write. A message over the limit is dropped, not queued. */
  throttled(user, kind, ms) {
    const now = Date.now();
    if (!this.rl) this.rl = {};
    const k = kind + ':' + user;
    const last = this.rl[k] || 0;
    if (now - last < ms) return true;
    this.rl[k] = now;
    /* the map is one small entry per player per kind; keep it from growing */
    const keys = Object.keys(this.rl);
    if (keys.length > 400) for (const x of keys) if (now - this.rl[x] > 600000) delete this.rl[x];
    return false;
  }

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
      if (this.room.tour) {
        const wname = winnerSeat >= 0 ? String(names[winnerSeat] || '') : '';
        await this.env.TOUR.get(this.env.TOUR.idFromName('tour')).fetch('https://tour/result', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-internal': '1' },
          body: JSON.stringify({ code: this.room.code, winner: wname, names: names })
        });
      }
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

  /* a seat changes hands from a guest name to a real account name: the room,
     the running match, the counters and the chat all follow it, so the player
     stops looking like a guest in a match they are still playing */
  async renamePlayer(from, to) {
    if (!this.room || !from || !to || from === to) return;
    const p = this.room.players.find((x) => x.name === from);
    if (!p) return;
    if (this.room.players.some((x) => x.name === to)) return;
    p.name = to;
    if (this.room.host === from) this.room.host = to;
    const m = this.room.match;
    if (m) {
      if (Array.isArray(m.seats)) m.seats.forEach((s2) => { if (s2 && s2.name === from) s2.name = to; });
      if (Array.isArray(m.names)) m.names = m.names.map((n) => (n === from ? to : n));
      if (Array.isArray(m.players)) m.players = m.players.map((n) => (n === from ? to : n));
    }
    ['roundWins', 'ack', 'seen', 'typing', 'auto'].forEach((k) => {
      const o = this.room[k];
      if (o && Object.prototype.hasOwnProperty.call(o, from)) { o[to] = o[from]; delete o[from]; }
    });
    if (this.live && Object.prototype.hasOwnProperty.call(this.live, from)) {
      this.live[to] = this.live[from];
      delete this.live[from];
    }
    (this.room.chat || []).forEach((c) => { if (c.who === from) c.who = to; if (c.by === from) c.by = to; });
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() || {};
      if (a.user === from) {
        ws.serializeAttachment({ user: to, admin: !!a.admin });
        wsSend(ws, { t: 'renamed', from: from, to: to });
      }
    }
    this.pushSys('rename', to, from);
    await this.save();
    this.broadcast();
    await this.updateDirectory();
    await this.scheduleAuto();
  }

  /* eight lines in twelve seconds is a person; thirty is a script */
  /* the room's copy of an account's moderation state, refreshed at most once
     a minute per player: a mute or ban lands on the account, the room obeys it */
  async modState(user) {
    if (!this.mod) this.mod = {};
    const k = String(user || '').toLowerCase();
    const cur = this.mod[k];
    if (cur && Date.now() - cur.at < 60000) return cur;
    let out = { at: Date.now(), muted: false, until: 0, banned: false };
    try {
      const r = await this.env.USERS.get(this.env.USERS.idFromName('users')).fetch(
        'https://users/flags?user=' + encodeURIComponent(k), { headers: { 'x-internal': '1' } });
      const d = await r.json();
      if (d && d.ok) out = { at: Date.now(), muted: !!d.muted, until: Number(d.until) || 0, banned: !!d.banned };
    } catch (e) { /* no store, no mute: the room still works */ }
    this.mod[k] = out;
    return out;
  }

  chatAllowed(name) {
    const now = Date.now();
    if (!this.room.chatAt) this.room.chatAt = {};
    const list = (this.room.chatAt[name] || []).filter((x) => now - x < 12000);
    if (list.length >= 8) { this.room.chatAt[name] = list; return false; }
    list.push(now);
    this.room.chatAt[name] = list;
    return true;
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

  /* a dead seat is not a full room: the directory and the join check count
     bots plus people who are actually connected */
  presentCount() {
    if (!this.room) return 0;
    return this.room.players.filter((p) => p.isBot || this.isConnected(p.name)).length;
  }

  summary() {
    const mode = MODES[this.room.mode];
    const humans = this.room.players.filter((p) => !p.isBot);
    return {
      code: this.room.code, mode: this.room.mode, host: humans.length ? humans[0].name : '',
      names: this.room.players.map((p) => p.name),
      online: humans.map((p) => ({ name: p.name, on: this.isConnected(p.name) })),
      count: this.presentCount(), capacity: mode.players,
      isPrivate: !!this.room.isPrivate, phase: this.room.phase,
      at: Date.now(), touched: this.room.touchedAt || 0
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
        clan: (this.room.clans && this.room.clans[p.name]) || '',
        connected: p.isBot ? true : this.isConnected(p.name)
      })),
      isPrivate: !!this.room.isPrivate,
      phase: this.room.phase,
      host: this.room.host,
      botLevel: this.room.botLevel || 'normal'
    };
  }

  /* the clan name that sits next to each player: decoration only, never blocks a seat */
  async refreshClans() {
    if (!this.room) return;
    const names = this.room.players.filter((p) => !p.isBot).map((p) => p.name);
    if (!names.length) { this.room.clans = {}; return; }
    try {
      const res = await this.env.USERS.get(this.env.USERS.idFromName('users')).fetch(
        'https://users/clans?names=' + encodeURIComponent(names.join(','))
      );
      if (res.ok) {
        const data = await res.json();
        this.room.clans = (data && data.clans) || {};
      }
    } catch (e) { /* leave the last known map in place */ }
  }

  broadcast() {
    if (!this.room) return;
    const room = this.publicRoom();
    /* which tile started this round: the first state of a round carries a
       chain of exactly one tile, so the table can be laid out the same way
       for everyone, and the same way again after a reload */
    let seedId = null;
    const st = this.room.match;
    if (st && st.chain) {
      if (st.chain.length === 1) this.room.chainSeed = st.chain[0].id;
      else if (this.room.chainSeed && !st.chain.some((t) => t.id === this.room.chainSeed)) this.room.chainSeed = null;
      seedId = this.room.chainSeed || null;
    }
    for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment() || {};
      const seat = this.room.players.findIndex((p) => p.name === a.user);
      if (seat < 0) continue;
      wsSend(ws, {
        t: 'state',
        room: room,
        you: seat,
        game: this.room.match ? viewMatch(this.room.match, seat) : null,
        seedId: seedId,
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
      const code = (e && e.code) ? e.code : 'error';
      wsError(ws, code, e && e.message ? e.message : '');
      /* the expected refusals are not errors; anything else is worth a line */
      if (KNOWN_ERRORS.indexOf(code) < 0) {
        logErr(this.env, 'room', (msg.t || '?') + ': ' + code + ' ' + (e && e.message ? e.message : ''),
          { room: this.room ? this.room.code : '', user: (ws.deserializeAttachment() || {}).user || '' });
      }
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
    if (this.room && this.room.host && this.hostGone()) {
      const next = this.room.players.find((p) => !p.isBot && this.isConnected(p.name));
      if (next) {
        this.room.host = next.name;
        this.pushSys('host', next.name);
        await this.save();
        this.broadcast();
        await this.updateDirectory();
      }
    }
    if (this.room && matchLive(this.room.match)) {
      const p = this.room.players[this.room.match.turn];
      if (p && !p.isBot && !this.isConnected(p.name)) {
        await this.ctx.storage.setAlarm(Date.now() + OFFLINE_TURN_MS);
      }
      return;
    }
    /* a lobby seat held by someone who is gone is freed for a real player */
    if (this.room && this.room.phase === 'lobby' && this.room.players.some((p) => !p.isBot && !this.isConnected(p.name))) {
      await this.ctx.storage.setAlarm(Date.now() + LOBBY_DROP_MS);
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
        try {
          await this.env.USERS.get(this.env.USERS.idFromName('users')).fetch('https://users/room-created', {
            method: 'POST', headers: { 'x-internal': '1' }
          });
        } catch (e) { /* best effort */ }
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
        /* a cup room is stamped from the tournament's own record, never from
           anything the client sends */
        try {
          const tr = await this.env.TOUR.get(this.env.TOUR.idFromName('tour')).fetch(
            'https://tour/room?code=' + encodeURIComponent(this.room.code)
          );
          const td = await tr.json();
          if (td && td.ok) {
            this.room.tour = { id: td.tour, round: td.round, slot: td.slot, a: td.a || '', b: td.b || '' };
            this.room.isPrivate = true;
          }
        } catch (e) { /* not a cup room */ }
        void mode;
      }

      /* a banned account does not get a seat, whatever code it holds */
      {
        const st0 = await this.modState(user);
        if (st0.banned) { const e = new Error('banned'); e.code = 'banned'; throw e; }
      }
      /* a cup room belongs to the two players the tournament named, so a code
         that leaks is not a way in */
      if (this.room.tour && this.room.tour.a && this.room.phase === 'lobby'
          && user !== this.room.tour.a && user !== this.room.tour.b) {
        const e = new Error('cup-seat'); e.code = 'cup-seat'; throw e;
      }
      const cameBack = this.room.players.some((p) => p.name === user) && this.room.phase !== 'lobby';
      let seat = this.room.players.findIndex((p) => p.name === user);
      if (seat < 0) {
        if (this.room.phase !== 'lobby') { const e = new Error('room-started'); e.code = 'room-started'; throw e; }
        if (this.presentCount() >= MODES[this.room.mode].players) {
          const e = new Error('room-full'); e.code = 'room-full'; throw e;
        }
        this.room.players.push({ name: user, isBot: false, isAdmin: isAdminUser });
        seat = this.room.players.length - 1;
        if (!this.room.anFilled && this.room.players.filter((p) => !p.isBot).length >= 2) {
          this.room.anFilled = true;
          try {
            await this.env.USERS.get(this.env.USERS.idFromName('users')).fetch('https://users/room-filled', {
              method: 'POST', headers: { 'x-internal': '1' }
            });
          } catch (e) { /* best effort */ }
        }
        this.pushSys('join', user);
        await this.trimChat();
      }
      this.room.players[seat].isAdmin = isAdminUser;
      await this.refreshClans();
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
    let isHost = this.room.host === user;
    /* the host has gone: the first person to act takes the chair */
    if (!isHost && this.hostGone()) {
      await this.takeHost(user);
      isHost = true;
    }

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
        const raw = String(msg.text || '').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX_TEXT);
        if (!raw) return;
        const st = await this.modState(user);
        if (st.banned) { wsSend(ws, { t: 'error', code: 'banned' }); return; }
        if (st.muted) { wsSend(ws, { t: 'error', code: 'muted' }); return; }
        if (!this.chatAllowed(user)) { wsSend(ws, { t: 'error', code: 'slowdown' }); return; }
        const filtered = chatFilter(raw);
        const text = filtered.text;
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
        if (this.throttled(user, 'react', 700)) return;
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
        if (this.throttled(user, 'ack', 350)) return;
        const field = msg.t === 'chatAck' ? 'ack' : 'seen';
        if (!this.room[field]) this.room[field] = {};
        const seq = Math.max(0, Math.min(Number(msg.seq) || 0, this.room.msgSeq || 0));
        if ((this.room[field][user] || 0) >= seq) return;
        this.room[field][user] = seq;
        this.broadcast();
        return;
      }

      case 'typing': {
        if (this.throttled(user, 'typing', 900)) return;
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
        await this.refreshClans();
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

      case 'kick': {
        const name = String(msg.name || '');
        const target = this.room.players.find((p) => p.name === name);
        if (!target || target.isBot || name === user) { const e = new Error('not-found'); e.code = 'not-found'; throw e; }
        const gone = !this.isConnected(target.name);
        if (!isHost && !isAdminUser) { const e = new Error('not-host'); e.code = 'not-host'; throw e; }
        /* a live player can only be removed before the match; a dead seat any time */
        if (!gone && this.room.phase !== 'lobby') { const e = new Error('only-lobby'); e.code = 'only-lobby'; throw e; }
        const out = await this.kick(name, user);
        wsSend(ws, { t: 'kicked', name: name, closed: !!out.closed });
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

      /* a guest who has just made an account keeps the seat: the new session
         is verified here, then the seat takes the account's name */
      case 'identify': {
        const tok = String(msg.token || '');
        if (!tok) { const e = new Error('auth'); e.code = 'auth'; throw e; }
        const res = await this.env.USERS.get(this.env.USERS.idFromName('users')).fetch(
          'https://users/verify?token=' + encodeURIComponent(tok)
        );
        const data = await res.json().catch(() => null);
        if (!data || !data.ok || !data.username) { const e = new Error('auth'); e.code = 'auth'; throw e; }
        if (String(data.username) === user) return;
        await this.renamePlayer(user, String(data.username));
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

  /* ---------- bots and players who have gone ---------- */

  /* one automatic turn for a seat. A bot plays its own turn, and an absent
     player gets the same legal move played for them, so a dropped phone never
     stops the table for the other seats. */
  async scheduleAuto() {
    if (!this.room) return;
    const m = this.room.match;
    if (m && matchLive(m)) {
      const p = this.room.players[m.turn];
      if (p && p.isBot) { await this.ctx.storage.setAlarm(Date.now() + BOT_DELAY_MS); return; }
      if (p && !p.isBot && !this.isConnected(p.name)) {
        await this.ctx.storage.setAlarm(Date.now() + OFFLINE_TURN_MS);
        return;
      }
    }
    /* a round waiting for a tap from a table where everyone has gone */
    if (m && m.phase === 'roundEnd' && this.allHumansGone()) {
      await this.ctx.storage.setAlarm(Date.now() + OFFLINE_TURN_MS);
    }
  }

  /* kept for every call site that already asks for a bot turn */
  async scheduleBot() { return this.scheduleAuto(); }

  allHumansGone() {
    if (!this.room) return false;
    const humans = (this.room.players || []).filter((p) => !p.isBot);
    if (!humans.length) return false;
    return humans.every((p) => !this.isConnected(p.name));
  }

  nextRoundOf(m) {
    const g = gameOf(m.mode);
    if (g === 'tawla') return Tawla.nextRound(m);
    if (g === 'skru') return Skru.nextRound(m);
    if (g === 'konkan') return Konkan.nextRound(m);
    return Engine.nextRound(m);
  }

  autoMove(seat, level) {
    const m = this.room && this.room.match;
    if (!m || seat < 0 || !m.seats && !m.names) return false;
    const g = gameOf(m.mode);
    const lv = level || 'normal';
    if (g === 'tawla') {
      try { return Tawla.botStep(m, seat, lv); } catch (e) { return false; }
    }
    if (g === 'skru') {
      try { return Skru.botStep(m, seat, lv); } catch (e) { return false; }
    }
    if (g === 'konkan') {
      /* one turn is a list of acts: draw, maybe melds, then a discard */
      try {
        for (let step = 0; step < 8; step++) {
          const acts = Konkan.botTurn(m, seat, lv);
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
      const hand = m.seats[seat].hand;
      const opts = [];
      hand.forEach((t) => {
        Engine.endsFor(m, t).forEach((end) => opts.push({ tile: t, end: end }));
      });
      if (opts.length) {
        const pick = lv === 'easy'
          ? opts[Math.floor(Math.random() * opts.length)]
          : this.botPick(m, seat, opts, lv);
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

  botMove() {
    const m = this.room.match;
    const seat = m.turn;
    const bot = this.room.players[seat];
    if (!bot || !bot.isBot) return false;
    return this.autoMove(seat, this.room.botLevel || 'normal');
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
    const m = this.room.match;

    if (m && m.phase === 'playing') {
      const seat = m.turn;
      const p = this.room.players[seat];
      if (p && p.isBot) {
        this.botMove();
        this.syncPhase();
        await this.save();
        this.broadcast();
        await this.updateDirectory();
        await this.scheduleAuto();
        return;
      }
      /* the grace is over: play one legal turn for the player who is gone */
      if (p && !p.isBot && !this.isConnected(p.name)) {
        /* one game turn can be several engine steps (skru draws, then chooses):
           keep stepping while the turn is still theirs, never one step per alarm */
        for (let step = 0; step < 8; step++) {
          this.autoMove(seat, 'normal');
          const mm = this.room && this.room.match;
          if (!mm || !matchLive(mm) || mm.turn !== seat) break;
        }
        if (!this.room.auto) this.room.auto = {};
        const n = (this.room.auto[p.name] || 0) + 1;
        this.room.auto[p.name] = n;
        if (n === 1) this.pushSys('away', p.name);
        this.syncPhase();
        await this.save();
        this.broadcast();
        await this.updateDirectory();
        await this.scheduleAuto();
        return;
      }
    }

    /* nobody is left to press "next round": the server starts it */
    if (m && m.phase === 'roundEnd' && this.allHumansGone()) {
      try { this.nextRoundOf(m); } catch (e) { /* the engine refused; leave it */ }
      this.syncPhase();
      await this.save();
      this.broadcast();
      await this.scheduleAuto();
      return;
    }

    if (this.room.phase === 'lobby') {
      const gone = this.room.players.filter((p) => !p.isBot && !this.isConnected(p.name));
      if (gone.length) {
        for (const g of gone) {
          this.room.players = this.room.players.filter((x) => x.name !== g.name);
          this.pushSys('leave', g.name);
        }
        if (this.hostGone()) {
          const next = this.room.players.find((p) => !p.isBot);
          if (next) this.room.host = next.name;
        }
        if (!this.room.players.some((p) => !p.isBot)) {
          await this.destroy();
          return;
        }
        await this.save();
        this.broadcast();
        await this.updateDirectory();
        return;
      }
    }

    if (this.ctx.getWebSockets().length === 0) {
      await this.destroy();
    }
  }
}

/* ============================================================
   Tournament: one knockout cup, eight seats, rooms made on demand
   ============================================================ */

export class Tournament {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.t = null;
    this.ctx.blockConcurrencyWhile(async () => {
      this.t = (await this.ctx.storage.get('t')) || null;
    });
  }

  blank(now) {
    const startAt = Math.ceil((now + 60000) / TOUR_GAP_MS) * TOUR_GAP_MS;
    return {
      id: 'cup-' + startAt, name: TOUR_NAME, mode: TOUR_MODE, size: TOUR_SIZE,
      startAt: startAt, state: 'open', entries: [], rounds: [], roundEndsAt: 0,
      champion: null, runnerUp: null, history: []
    };
  }

  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;

    /* the room asks whether its code belongs to a live cup match */
    if (path === '/room') {
      if (!this.t) return json({ ok: false });
      const hit = this.findSlot(String(url.searchParams.get('code') || '').toUpperCase());
      if (!hit) return json({ ok: false });
      const sl = (this.t.rounds[hit.round] || [])[hit.slot] || {};
      return json({ ok: true, tour: this.t.id, round: hit.round, slot: hit.slot, mode: this.t.mode,
        a: (sl.a && sl.a.user) || '', b: (sl.b && sl.b.user) || '' });
    }

    if (path === '/result' && request.method === 'POST') {
      if (request.headers.get('x-internal') !== '1') return json({ ok: false, error: 'forbidden' }, 403);
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      await this.ensure();
      const hit = this.findSlot(String(body.code || '').toUpperCase());
      if (!hit) return json({ ok: false, error: 'noslot' }, 404);
      await this.finish(hit.round, hit.slot, String(body.winner || ''));
      return json({ ok: true });
    }

    if (path === '/start' && request.method === 'POST') {
      if (request.headers.get('x-internal') !== '1') return json({ ok: false, error: 'forbidden' }, 403);
      await this.ensure();
      const t = this.t;
      if (t.state !== 'open') return json({ ok: false, error: 'closed' }, 400);
      if (t.entries.length < 2) return json({ ok: false, error: 'few' }, 400);
      const tell = [];
      this.startBracket(Date.now(), tell);
      await this.ctx.storage.put('t', t);
      await this.notify(tell);
      return json({ ok: true, tour: t.id, pairs: tell.length });
    }

    if (path === '/state') {
      await this.ensure();
      const who = await verifyToken(this.env, url.searchParams.get('token') || '');
      return json(Object.assign({ ok: true }, this.view(who && who.user)));
    }

    if (path === '/enter' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const who = await verifyToken(this.env, body.token || '');
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      await this.ensure();
      const t = this.t;
      if (t.state !== 'open') return json({ ok: false, error: 'closed' }, 400);
      if (t.entries.length >= t.size) return json({ ok: false, error: 'full' }, 400);
      if (!t.entries.some((e) => e.user === who.user)) {
        const me = await this.env.USERS.get(this.env.USERS.idFromName('users')).fetch(
          'https://users/me?token=' + encodeURIComponent(body.token || '')
        ).then((r) => r.json()).catch(() => null);
        const name = (me && me.ok && me.profile && (me.profile.displayName || me.profile.username)) || who.user;
        t.entries.push({ user: who.user, name: String(name), at: Date.now() });
        await this.ctx.storage.put('t', t);
      }
      return json(Object.assign({ ok: true }, this.view(who.user)));
    }

    if (path === '/leave' && request.method === 'POST') {
      let body = {};
      try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'invalid' }, 400); }
      const who = await verifyToken(this.env, body.token || '');
      if (!who) return json({ ok: false, error: 'auth' }, 401);
      await this.ensure();
      const t = this.t;
      if (t.state === 'open') {
        t.entries = t.entries.filter((e) => e.user !== who.user);
        await this.ctx.storage.put('t', t);
      }
      return json(Object.assign({ ok: true }, this.view(who.user)));
    }

    return json({ ok: false, error: 'notfound' }, 404);
  }

  findSlot(code) {
    if (!code || !this.t) return null;
    for (let r = 0; r < this.t.rounds.length; r++) {
      const slots = this.t.rounds[r];
      for (let i = 0; i < slots.length; i++) {
        if (slots[i] && slots[i].code === code) return { round: r, slot: i };
      }
    }
    return null;
  }

  view(who) {
    const t = this.t || this.blank(Date.now());
    const entry = who ? t.entries.find((e) => e.user === who) : null;
    /* a cup room code is an invitation for two players, not a public field:
       everyone else sees the bracket without the way into a live table */
    const rounds = (t.rounds || []).map((slots) => (slots || []).map((sl) => {
      if (!sl) return sl;
      const mine = !!who && ((sl.a && sl.a.user === who) || (sl.b && sl.b.user === who));
      return { a: sl.a, b: sl.b, code: mine ? sl.code : '', winner: sl.winner, endedAt: sl.endedAt };
    }));
    return {
      tour: {
        id: t.id, name: t.name, mode: t.mode, size: t.size, state: t.state,
        startAt: t.startAt, roundEndsAt: t.roundEndsAt || 0,
        entries: t.entries.map((e) => ({ user: e.user, name: e.name })),
        rounds: rounds, champion: t.champion, runnerUp: t.runnerUp,
        prizes: TOUR_PRIZES, history: (t.history || []).slice(0, 5)
      },
      me: !!entry
    };
  }

  /* the clock does the work: a cup starts on its own, a round that runs out of
     time still advances, and the next cup is posted before this one ends */
  async ensure() {
    const now = Date.now();
    if (!this.t) this.t = this.blank(now);
    /* a cup that is over makes room for the next one on the clock */
    if (this.t.state === 'done' && now > (this.t.doneAt || 0) + TOUR_GAP_MS) this.t = this.blank(now);
    const t = this.t;
    let changed = false;
    const tell = [];

    if (t.state === 'open' && now >= t.startAt) {
      if (t.entries.length >= 2) {
        this.startBracket(now, tell);
        changed = true;
      } else {
        t.startAt = Math.ceil((now + 60000) / TOUR_GAP_MS) * TOUR_GAP_MS;
        changed = true;
      }
    }

    if (t.state === 'running') {
      const r = t.rounds.length - 1;
      const slots = t.rounds[r] || [];
      const live = slots.filter((s) => s && s.a && s.b && !s.winner);
      if (live.length && now > (t.roundEndsAt || 0)) {
        /* the round ran out: the player who was listed first goes through */
        for (const s of live) { s.winner = s.a.user; s.endedAt = now; s.auto = true; }
        changed = true;
      }
      if (slots.every((s) => !s || s.winner)) {
        this.nextRound(now, tell);
        changed = true;
      }
    }

    if (changed) {
      await this.ctx.storage.put('t', t);
      await this.notify(tell);
    }
    return t;
  }

  startBracket(now, tell) {
    const t = this.t;
    const list = t.entries.slice(0, t.size);
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = list[i]; list[i] = list[j]; list[j] = tmp;
    }
    const slots = [];
    for (let i = 0; i < list.length; i += 2) {
      const a = list[i], b = list[i + 1] || null;
      slots.push(this.slot(0, slots.length, a, b));
    }
    t.rounds = [slots];
    t.state = 'running';
    t.roundEndsAt = now + TOUR_ROUND_MS;
    t.champion = null;
    t.runnerUp = null;
    for (const s of slots) if (s.b) tell.push(...this.pairMsg(s));
  }

  slot(round, index, a, b) {
    return {
      a: a ? { user: a.user, name: a.name } : null,
      b: b ? { user: b.user, name: b.name } : null,
      code: 'T' + (round + 1) + (index + 1) + String(Math.floor(Math.random() * 90) + 10),
      winner: b ? '' : (a ? a.user : ''),
      endedAt: 0
    };
  }

  /* each player hears their own opponent's name, not the whole pair */
  pairMsg(s) {
    const out = [];
    if (s.a) out.push({ to: [s.a.user], msg: { t: 'tourMatch', code: s.code, opp: s.b ? s.b.name : '', tour: this.t.id } });
    if (s.b) out.push({ to: [s.b.user], msg: { t: 'tourMatch', code: s.code, opp: s.a ? s.a.name : '', tour: this.t.id } });
    return out;
  }

  nextRound(now, tell) {
    const t = this.t;
    const r = t.rounds.length - 1;
    const slots = t.rounds[r];
    const winners = slots.map((s) => {
      if (!s) return null;
      const who = s.winner === (s.a && s.a.user) ? s.a : (s.winner === (s.b && s.b.user) ? s.b : (s.a || s.b));
      return who || null;
    }).filter(Boolean);
    if (winners.length <= 1) {
      t.state = 'done';
      t.doneAt = now;
      t.champion = winners[0] || null;
      const loser = slots.map((s) => (s && s.winner === (s.a && s.a.user) ? s.b : s.a)).filter(Boolean)[0] || null;
      t.runnerUp = t.champion ? loser : null;
      t.history = [{ id: t.id, at: now, champion: t.champion, runnerUp: t.runnerUp }].concat(t.history || []).slice(0, 10);
      if (t.champion) tell.push({ to: [t.champion.user], msg: { t: 'tourWon', name: t.name, tour: t.id } });
      return;
    }
    const next = [];
    for (let i = 0; i < winners.length; i += 2) {
      next.push(this.slot(r + 1, next.length, winners[i], winners[i + 1] || null));
    }
    t.rounds.push(next);
    t.roundEndsAt = now + TOUR_ROUND_MS;
    for (const s of next) if (s.b) tell.push(...this.pairMsg(s));
  }

  async finish(round, slotIndex, winner) {
    const t = this.t;
    const s = t.rounds[round] && t.rounds[round][slotIndex];
    if (!s || s.winner) return;
    const ok = winner && ((s.a && s.a.user === winner) || (s.b && s.b.user === winner));
    s.winner = ok ? winner : (s.a ? s.a.user : (s.b ? s.b.user : ''));
    s.endedAt = Date.now();
    await this.ctx.storage.put('t', t);
    await this.ensure();
    if (t.state === 'done' && t.champion) {
      try {
        await this.env.USERS.get(this.env.USERS.idFromName('users')).fetch('https://users/cup', {
          method: 'POST', headers: { 'content-type': 'application/json', 'x-internal': '1' },
          body: JSON.stringify({ user: t.champion.user, name: t.name, at: Date.now() })
        });
      } catch (e) { /* the cup still counts in the tournament record */ }
    }
  }

  async notify(list) {
    if (!list || !list.length) return;
    for (const item of list) {
      try {
        await this.env.USERS.get(this.env.USERS.idFromName('users')).fetch('https://users/notice', {
          method: 'POST', headers: { 'content-type': 'application/json', 'x-internal': '1' },
          body: JSON.stringify(item)
        });
      } catch (e) { /* a missing socket is not an error */ }
    }
  }
}

/* exported for tests/rating.mjs: the season rollover and the elo maths.
   Workers only allow functions and handlers as exports, so the constants go
   out through a function. */
function ratingInfo() {
  return { base: RATING_BASE, k: RATING_K, games: GAME_IDS.slice() };
}

export { seasonKey, ratingState, ratingDelta, ratingInfo };
