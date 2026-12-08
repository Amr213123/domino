/* ============================================================
   طاولة ٣١ — Egyptian backgammon, shared by the Worker and the browser
   Pure functions over a plain-JSON match state.
   Rules: 15 checkers each, 24 points, no doubling cube, a game is
   worth 1 / 2 (مارس) / 3 (مارس مقفول) and the match runs to 31.
   ============================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && !root.TawlaEngine) root.TawlaEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var MODES = {
    tawla2: {
      id: 'tawla2', players: 2, target: 31, checkers: 15,
      name: { ar: 'طاولة ٣١ (٢ لاعبين)', en: 'Tawla 31 (2 players)' },
      desc: {
        ar: 'طاولة القهاوي المصرية — ١٥ قشاط • بدون ضرب • لحد ٣١ نقطة',
        en: 'Egyptian cafe backgammon - 15 checkers, no doubling, to 31 points'
      }
    }
  };

  /* point 0 .. 23, positive = seat 0, negative = seat 1.
     seat 0 runs 23 -> 0 and bears off past 0; seat 1 runs 0 -> 23. */
  var START = [-2, 0, 0, 0, 0, 5, 0, 3, 0, 0, 0, -5, 5, 0, 0, 0, -3, 0, -5, 0, 0, 0, 0, 2];

  function err(code) { var e = new Error(code); e.code = code; return e; }
  function other(s) { return s === 0 ? 1 : 0; }
  function own(s, v) { return s === 0 ? v > 0 : v < 0; }
  function cnt(board, i, s) { var v = board[i] || 0; return s === 0 ? (v > 0 ? v : 0) : (v < 0 ? -v : 0); }
  function inHome(i, s) { return s === 0 ? (i >= 0 && i <= 5) : (i >= 18 && i <= 23); }
  function furthest(board, s) {
    if (s === 0) { for (var i = 23; i >= 0; i--) { if (cnt(board, i, 0)) return i; } return -1; }
    for (var j = 0; j < 24; j++) { if (cnt(board, j, 1)) return j; }
    return -1;
  }
  function canBearOff(m, s) {
    if (m.bar[s] > 0) return false;
    for (var i = 0; i < 24; i++) { if (cnt(m.board, i, s) && !inHome(i, s)) return false; }
    return true;
  }
  function pipCount(m, s) {
    var p = 0;
    for (var i = 0; i < 24; i++) {
      var n = cnt(m.board, i, s);
      if (!n) continue;
      p += n * (s === 0 ? i + 1 : 24 - i);
    }
    return p + m.bar[s] * 25;
  }
  function totalOff(m, s) { return m.off[s]; }

  function createMatch(mode, names) {
    var md = MODES[mode] || MODES.tawla2;
    return {
      mode: md.id,
      target: md.target,
      phase: 'playing',
      board: START.slice(),
      bar: [0, 0],
      off: [0, 0],
      turn: 0,
      dice: [],
      d1: 0, d2: 0,
      rolled: false,
      score: [0, 0],
      gameNo: 1,
      lastGame: null,
      winner: null,
      names: names ? names.slice(0, 2) : ['A', 'B'],
      log: []
    };
  }

  function rollDice() {
    return [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
  }

  function roll(m, seat) {
    if (m.phase !== 'playing') throw err('round-over');
    if (seat !== m.turn) throw err('not-turn');
    if (m.rolled) throw err('already-rolled');
    var d = rollDice();
    m.d1 = d[0]; m.d2 = d[1];
    m.dice = d[0] === d[1] ? [d[0], d[0], d[0], d[0]] : [d[0], d[1]];
    m.rolled = true;
    if (!legalMoves(m, seat).length) { endTurn(m); }
    return m;
  }

  /* one checker move with one die, no maximality check */
  function movesWithDie(m, s, die) {
    var out = [];
    if (m.bar[s] > 0) {
      var entry = s === 0 ? 24 - die : die - 1;
      if (entry >= 0 && entry <= 23 && cnt(m.board, entry, other(s)) <= 1) {
        out.push({ from: 'bar', to: entry, die: die });
      }
      return out;
    }
    var bear = canBearOff(m, s);
    var far = bear ? furthest(m.board, s) : -1;
    for (var i = 0; i < 24; i++) {
      if (!cnt(m.board, i, s)) continue;
      var t = s === 0 ? i - die : i + die;
      if (t >= 0 && t <= 23) {
        if (cnt(m.board, t, other(s)) <= 1) out.push({ from: i, to: t, die: die });
      } else if (bear) {
        var exact = s === 0 ? (t === -1) : (t === 24);
        if (exact || i === far) out.push({ from: i, to: 'off', die: die });
      }
    }
    return out;
  }

  function cloneBoard(b) { return b.slice(); }

  function doApply(b, bar, off, s, mv) {
    if (mv.from === 'bar') {
      bar[s] -= 1;
    } else {
      b[mv.from] += s === 0 ? -1 : 1;
    }
    if (mv.to === 'off') {
      off[s] += 1;
      return;
    }
    var o = other(s);
    if (cnt(b, mv.to, o) === 1) {
      b[mv.to] = 0;
      bar[o] += 1;
    }
    b[mv.to] += s === 0 ? 1 : -1;
  }

  function stateKey(b, bar, dice) {
    return b.join(',') + '|' + bar.join(',') + '|' + dice.slice().sort().join('');
  }

  /* ---------- move generation ----------
     A move is legal only if it is part of a line that uses as many dice as
     the position allows. solve() memoises that per position. */
  var solveCache = new Map();

  function solve(b, bar, dice, s, memo) {
    var k = stateKey(b, bar, dice);
    if (memo.has(k)) return memo.get(k);
    var best = 0, firsts = [];
    var triedDie = {};
    for (var di = 0; di < dice.length; di++) {
      var die = dice[di];
      if (triedDie[die]) continue;
      triedDie[die] = 1;
      var opts = movesWithDie({ board: b, bar: bar, off: [0, 0] }, s, die);
      for (var oi = 0; oi < opts.length; oi++) {
        var mv = opts[oi];
        var nb = b.slice(), nbar = bar.slice();
        doApply(nb, nbar, [0, 0], s, mv);
        var nd = dice.slice(0, di).concat(dice.slice(di + 1));
        var sub = solve(nb, nbar, nd, s, memo);
        var used = 1 + sub.best;
        if (used > best) { best = used; firsts = [{ from: mv.from, to: mv.to, die: mv.die }]; }
        else if (used === best) {
          var dup = false;
          for (var f = 0; f < firsts.length; f++) { if (firsts[f].from === mv.from && firsts[f].to === mv.to) { dup = true; break; } }
          if (!dup) firsts.push({ from: mv.from, to: mv.to, die: mv.die });
        }
      }
    }
    var res = { best: best, firsts: firsts };
    memo.set(k, res);
    return res;
  }

  function bestDice(m, s) {
    var memo = new Map();
    return solve(m.board, m.bar, m.dice, s, memo);
  }

  /* the moves a player may actually make now */
  function legalMoves(m, s) {
    if (m.phase !== 'playing' || !m.rolled || m.turn !== s) return [];
    var key = stateKey(m.board, m.bar, m.dice) + '|' + s;
    var hit = solveCache.get(key);
    if (!hit) {
      hit = bestDice(m, s);
      if (solveCache.size > 300) solveCache.clear();
      solveCache.set(key, hit);
    }
    return hit.firsts;
  }

  /* every full line for the bot: longest first, capped */
  function sequences(m, s) {
    var best = bestDice(m, s).best;
    var out = [];
    var guard = 0;
    function walk(b, bar, dice, path) {
      guard++;
      if (guard > 20000 || out.length > 3000) return;
      var played = false;
      var triedDie = {};
      for (var di = 0; di < dice.length; di++) {
        var die = dice[di];
        if (triedDie[die]) continue;
        triedDie[die] = 1;
        var opts = movesWithDie({ board: b, bar: bar, off: [0, 0] }, s, die);
        for (var oi = 0; oi < opts.length; oi++) {
          var mv = opts[oi];
          var nb = b.slice(), nbar = bar.slice();
          doApply(nb, nbar, [0, 0], s, mv);
          played = true;
          var nd = dice.slice(0, di).concat(dice.slice(di + 1));
          walk(nb, nbar, nd, path.concat([{ from: mv.from, to: mv.to, die: mv.die }]));
        }
      }
      if (!played && path.length === best) out.push(path);
    }
    walk(m.board.slice(), m.bar.slice(), m.dice.slice(), []);
    return out;
  }

  function endTurn(m) {
    m.dice = [];
    m.rolled = false;
    m.d1 = 0; m.d2 = 0;
    m.turn = other(m.turn);
    m.log.push({ t: 'turn', seat: m.turn });
  }

  function playMove(m, seat, from, to) {
    if (m.phase !== 'playing') throw err('round-over');
    if (seat !== m.turn) throw err('not-turn');
    if (!m.rolled) throw err('must-roll');
    var legal = legalMoves(m, seat);
    var pick = null;
    for (var i = 0; i < legal.length; i++) {
      if (String(legal[i].from) === String(from) && String(legal[i].to) === String(to)) { pick = legal[i]; break; }
    }
    if (!pick) throw err('illegal');
    var wasBar = m.bar[other(seat)];
    doApply(m.board, m.bar, m.off, seat, pick);
    var di = m.dice.indexOf(pick.die);
    if (di >= 0) m.dice.splice(di, 1);
    m.log.push({ t: 'move', seat: seat, from: pick.from, to: pick.to, hit: m.bar[other(seat)] > wasBar });
    if (m.off[seat] >= 15) { finishGame(m, seat); return pick; }
    if (!m.dice.length || !legalMoves(m, seat).length) endTurn(m);
    return pick;
  }

  function finishGame(m, seat) {
    var loser = other(seat);
    var back = m.off[loser] === 0 && (m.bar[loser] > 0 || loserHasInWinnerHome(m, seat, loser));
    var gammon = m.off[loser] === 0;
    var pts = back ? 3 : (gammon ? 2 : 1);
    m.score[seat] += pts;
    m.lastGame = { winner: seat, points: pts, type: back ? 'backgammon' : (gammon ? 'gammon' : 'single') };
    m.winner = seat;
    m.phase = m.score[seat] >= m.target ? 'matchEnd' : 'roundEnd';
    m.dice = []; m.rolled = false;
  }

  function loserHasInWinnerHome(m, winner, loser) {
    /* the winner's home board is where the loser's stragglers would sit */
    var lo = winner === 0 ? 0 : 18, hi = winner === 0 ? 5 : 23;
    for (var i = lo; i <= hi; i++) { if (cnt(m.board, i, loser)) return true; }
    return false;
  }

  function nextRound(m) {
    if (m.phase !== 'roundEnd') throw err('no-round');
    var keepScore = m.score.slice();
    var keepNames = m.names.slice();
    var no = m.gameNo + 1;
    var fresh = createMatch(m.mode, keepNames);
    fresh.score = keepScore;
    fresh.gameNo = no;
    fresh.turn = (m.lastGame && m.lastGame.winner === 0) ? 0 : 1;
    Object.keys(fresh).forEach(function (k) { m[k] = fresh[k]; });
    return m;
  }

  function restart(m) {
    var keepNames = m.names.slice();
    var fresh = createMatch(m.mode, keepNames);
    Object.keys(fresh).forEach(function (k) { m[k] = fresh[k]; });
    return m;
  }

  /* ---------- bot ---------- */

  function evalBoard(m, s) {
    var o = other(s);
    var score = 0;
    score += (pipCount(m, o) - pipCount(m, s)) * 0.9;
    score += (m.off[s] - m.off[o]) * 14;
    score += (m.bar[o] - m.bar[s]) * 12;
    for (var i = 0; i < 24; i++) {
      var mine = cnt(m.board, i, s);
      var theirs = cnt(m.board, i, o);
      if (mine >= 2) score += inHome(i, s) ? 6 : 3;
      if (mine === 1) {
        /* a blot: how likely is it to be hit? */
        var danger = 0;
        for (var d = 1; d <= 6; d++) {
          var from = s === 0 ? i + d : i - d;
          if (from >= 0 && from <= 23 && cnt(m.board, from, o) > 0) danger++;
          if (m.bar[o] > 0 && ((s === 0 && i >= 18) || (s === 1 && i <= 5))) danger++;
        }
        score -= danger * 3.5;
      }
      if (theirs === 1 && inHome(i, s)) score += 2;
    }
    /* made points in a row block the opponent */
    var run = 0;
    for (var j = 0; j < 24; j++) {
      if (cnt(m.board, j, s) >= 2) { run++; if (run >= 3) score += 2; }
      else run = 0;
    }
    return score;
  }

  function bestSequence(m, s, level) {
    var seqs = sequences(m, s);
    if (!seqs.length) return null;
    var best = null, bestScore = -1e9;
    for (var i = 0; i < seqs.length; i++) {
      var b = m.board.slice(), bar = m.bar.slice(), off = m.off.slice();
      for (var k = 0; k < seqs[i].length; k++) doApply(b, bar, off, s, seqs[i][k]);
      var probe = { board: b, bar: bar, off: off, target: m.target };
      var sc = evalBoard(probe, s);
      if (level === 'easy') sc += Math.random() * 6;
      else if (level !== 'hard') sc += Math.random() * 1.2;
      if (sc > bestScore) { bestScore = sc; best = seqs[i]; }
    }
    return best;
  }

  /* one bot action: roll if needed, otherwise play a whole sequence */
  function botStep(m, seat, level) {
    if (m.phase !== 'playing' || m.turn !== seat) return false;
    if (!m.rolled) { roll(m, seat); return true; }
    var seq = bestSequence(m, seat, level);
    if (!seq || !seq.length) { endTurn(m); return true; }
    for (var i = 0; i < seq.length; i++) {
      if (m.phase !== 'playing' || m.turn !== seat) break;
      try { playMove(m, seat, seq[i].from, seq[i].to); } catch (e) { break; }
    }
    return true;
  }

  /* ---------- view ---------- */

  function viewFor(m, seat) {
    var legal = legalMoves(m, seat);
    return {
      mode: m.mode,
      phase: m.phase,
      board: m.board.slice(),
      bar: m.bar.slice(),
      off: m.off.slice(),
      turn: m.turn,
      dice: m.dice.slice(),
      d1: m.d1, d2: m.d2,
      rolled: m.rolled,
      target: m.target,
      score: m.score.slice(),
      gameNo: m.gameNo,
      lastGame: m.lastGame,
      winner: m.winner,
      names: m.names.slice(),
      legal: seat === m.turn ? legal : [],
      pips: [pipCount(m, 0), pipCount(m, 1)]
    };
  }

  function modeName(id, lang) {
    var md = MODES[id] || MODES.tawla2;
    return (md.name && (md.name[lang] || md.name.ar)) || id;
  }
  function modeDesc(id, lang) {
    var md = MODES[id] || MODES.tawla2;
    return (md.desc && (md.desc[lang] || md.desc.ar)) || '';
  }

  return {
    MODES: MODES,
    createMatch: createMatch,
    roll: roll,
    playMove: playMove,
    legalMoves: legalMoves,
    endTurn: endTurn,
    nextRound: nextRound,
    restart: restart,
    botStep: botStep,
    viewFor: viewFor,
    modeName: modeName,
    modeDesc: modeDesc,
    pipCount: pipCount,
    sequences: sequences,
    _internals: { movesWithDie: movesWithDie, canBearOff: canBearOff, cnt: cnt, other: other, evalBoard: evalBoard }
  };
});
