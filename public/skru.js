/* ============================================================
   سكرو — the Egyptian card game, shared by the Worker and the browser
   Four cards each, lowest total wins, five rounds, power cards on the
   way out, and a "سكرو!" call that gives everyone else one last turn.
   ============================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && !root.SkruEngine) root.SkruEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var MODES = {};
  [2, 3, 4, 5, 6].forEach(function (n) {
    MODES['skru' + n] = {
      id: 'skru' + n, players: n, rounds: 5, handSize: 4,
      name: { ar: 'سكرو ' + n + ' لاعبين', en: 'Skru (' + n + ' players)' },
      desc: { ar: '٤ كروت لكل لاعب • أقل نقط يكسب', en: '4 cards each - lowest total wins' }
    };
  });

  var POWERS = { '7': 'peek_own', '8': 'peek_own', '9': 'peek_other', '10': 'peek_other', swap: 'blind_swap', kaab: 'kaab', basra: 'basra' };

  /* the deck: numbers 1-6 four times, 7-10 four times (with powers),
     J/Q/K as the three big powers at 10 points, two screwdrivers (-1),
     four plain skru cards (0) and four bombs */
  function buildDeck() {
    var deck = [], n = 0;
    function add(kind, value, copies) {
      for (var i = 0; i < copies; i++) { n++; deck.push({ id: 'c' + n, kind: kind, value: value }); }
    }
    for (var v = 1; v <= 6; v++) add('n' + v, v, 4);
    add('7', 7, 4); add('8', 8, 4); add('9', 9, 4); add('10', 10, 4);
    add('swap', 10, 4); add('kaab', 10, 4); add('basra', 10, 4);
    add('green', 0, 4); add('red', -1, 2);
    add('p20', 20, 2); add('p25', 25, 2);
    return deck;
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function err(code) { var e = new Error(code); e.code = code; return e; }
  function cardById(m, id) {
    for (var i = 0; i < m.deck.length; i++) if (m.deck[i].id === id) return m.deck[i];
    for (var p = 0; p < m.hands.length; p++) {
      var h = m.hands[p];
      for (var k = 0; k < h.length; k++) if (h[k] && h[k].id === id) return h[k];
    }
    if (m.drawn && m.drawn.id === id) return m.drawn;
    for (var d = 0; d < m.discard.length; d++) if (m.discard[d].id === id) return m.discard[d];
    return null;
  }
  function handTotal(m, seat) {
    var t = 0;
    (m.hands[seat] || []).forEach(function (c) { if (c) t += c.value; });
    return t;
  }
  function powerOf(card) { return card ? (POWERS[card.kind] || null) : null; }

  function createMatch(mode, names) {
    var md = MODES[mode] || MODES.skru2;
    var m = {
      mode: md.id,
      rounds: md.rounds,
      handSize: md.handSize,
      players: names.slice(0, md.players),
      names: names.slice(0, md.players),
      roundNo: 0,
      totals: names.map(function () { return 0; }),
      roundScores: null,
      phase: 'choose',
      turn: 0,
      deck: [],
      discard: [],
      hands: [],
      drawn: null,
      pendingPower: null,
      known: [],
      skruCaller: -1,
      finalDone: {},
      lastRound: null,
      winner: null
    };
    startRound(m);
    return m;
  }

  function startRound(m) {
    var deck = shuffle(buildDeck());
    m.roundNo += 1;
    m.hands = m.players.map(function () { return []; });
    m.known = m.players.map(function () { return {}; });
    m.deck = deck;
    m.discard = [];
    m.drawn = null;
    m.pendingPower = null;
    m.skruCaller = -1;
    m.roundScores = null;
    m.lastRound = null;
    for (var r = 0; r < m.handSize; r++) {
      for (var p = 0; p < m.players.length; p++) m.hands[p].push(m.deck.pop());
    }
    /* everyone gets one look at their two bottom cards before the first move */
    for (var q = 0; q < m.players.length; q++) {
      for (var k = m.handSize - 2; k < m.handSize; k++) {
        if (m.hands[q][k]) m.known[q][m.hands[q][k].id] = true;
      }
    }
    m.discard.push(m.deck.pop());
    m.turn = (m.roundNo - 1) % m.players.length;
    m.phase = 'choose';
  }

  function topDiscard(m) { return m.discard.length ? m.discard[m.discard.length - 1] : null; }
  function current(m) { return m.turn; }

  function requireTurn(m, seat, phases) {
    if (m.phase === 'roundEnd' || m.phase === 'matchEnd') throw err('round-over');
    if (seat !== m.turn) throw err('not-turn');
    if (phases && phases.indexOf(m.phase) < 0) throw err('bad-phase');
  }

  /* ---------- actions ---------- */

  function drawCard(m, seat) {
    requireTurn(m, seat, ['choose']);
    if (!m.deck.length) {
      /* reshuffle the pile under the top card */
      var top = m.discard.pop();
      m.deck = shuffle(m.discard);
      m.discard = top ? [top] : [];
    }
    if (!m.deck.length) throw err('no-cards');
    m.drawn = m.deck.pop();
    m.phase = 'drawn';
    return m;
  }

  function pushDiscard(m, seat, card) {
    if (!card) return;
    m.discard.push(card);
    var pw = powerOf(card);
    if (pw) {
      m.pendingPower = { power: pw, seat: seat, card: card.id };
      m.phase = 'action';
    }
  }

  function discardDrawn(m, seat) {
    requireTurn(m, seat, ['drawn']);
    var card = m.drawn;
    m.drawn = null;
    m.phase = 'choose';
    pushDiscard(m, seat, card);
    if (m.phase !== 'action') endTurn(m);
    return m;
  }

  function swapIn(m, seat, slot) {
    requireTurn(m, seat, ['drawn']);
    var h = m.hands[seat];
    if (slot < 0 || slot >= h.length) throw err('bad-slot');
    var out = h[slot];
    h[slot] = m.drawn;
    m.drawn = null;
    if (out) delete m.known[seat][out.id];
    m.known[seat][h[slot].id] = true;
    m.phase = 'choose';
    pushDiscard(m, seat, out);
    if (m.phase !== 'action') endTurn(m);
    return m;
  }

  function takeDiscard(m, seat, slot) {
    requireTurn(m, seat, ['choose']);
    var top = topDiscard(m);
    if (!top) throw err('no-discard');
    var h = m.hands[seat];
    if (slot < 0 || slot >= h.length) throw err('bad-slot');
    var out = h[slot];
    h[slot] = m.discard.pop();
    if (out) delete m.known[seat][out.id];
    m.known[seat][h[slot].id] = true;
    pushDiscard(m, seat, out);
    if (m.phase !== 'action') endTurn(m);
    return m;
  }

  /* guess the top card's kind with one of yours: right and it leaves your hand */
  function matchDump(m, seat, slot) {
    requireTurn(m, seat, ['choose']);
    var top = topDiscard(m);
    if (!top) throw err('no-discard');
    var h = m.hands[seat];
    if (slot < 0 || slot >= h.length) throw err('bad-slot');
    var card = h[slot];
    if (!card) throw err('bad-slot');
    if (card.kind === top.kind) {
      h.splice(slot, 1);
      m.discard.push(card);
      m.lastDump = { seat: seat, ok: true, kind: card.kind };
      if (!h.length) { finishRound(m, seat); return m; }
      endTurn(m);
      return m;
    }
    m.lastDump = { seat: seat, ok: false, kind: card.kind };
    if (m.deck.length) {
      h.push(m.deck.pop());
      m.phase = 'choose';
    }
    endTurn(m);
    return m;
  }

  function usePower(m, seat, payload) {
    if (m.phase !== 'action' || !m.pendingPower || m.pendingPower.seat !== seat) throw err('no-power');
    var pw = m.pendingPower.power;
    payload = payload || {};
    if (pw === 'peek_own') {
      var slot = Number(payload.slot);
      var c = m.hands[seat][slot];
      if (!c) throw err('bad-slot');
      m.known[seat][c.id] = true;
    } else if (pw === 'peek_other') {
      var ts = Number(payload.target_seat), tslot = Number(payload.target_slot);
      var oc = m.hands[ts] && m.hands[ts][tslot];
      if (!oc) throw err('bad-slot');
      m.known[seat][oc.id] = true;
    } else if (pw === 'blind_swap') {
      var ms = Number(payload.my_slot), os = Number(payload.target_seat), oslot = Number(payload.target_slot);
      var mine = m.hands[seat][ms], theirs = m.hands[os] && m.hands[os][oslot];
      if (!mine || !theirs) throw err('bad-slot');
      m.hands[seat][ms] = theirs;
      m.hands[os][oslot] = mine;
      delete m.known[seat][mine.id];
      delete m.known[os][theirs.id];
    } else if (pw === 'kaab') {
      for (var p = 0; p < m.players.length; p++) {
        if (p === seat) continue;
        var pool = m.hands[p].filter(function (x) { return x; });
        if (pool.length) m.known[seat][pool[Math.floor(Math.random() * pool.length)].id] = true;
      }
    } else if (pw === 'basra') {
      var bs = Number(payload.slot);
      var bc = m.hands[seat][bs];
      if (!bc) throw err('bad-slot');
      m.hands[seat].splice(bs, 1);
      m.discard.push(bc);
      delete m.known[seat][bc.id];
      if (!m.hands[seat].length) { m.pendingPower = null; finishRound(m, seat); return m; }
    }
    m.pendingPower = null;
    m.phase = 'choose';
    endTurn(m);
    return m;
  }

  function skipPower(m, seat) {
    if (m.phase !== 'action' || !m.pendingPower || m.pendingPower.seat !== seat) throw err('no-power');
    m.pendingPower = null;
    m.phase = 'choose';
    endTurn(m);
    return m;
  }

  function callSkru(m, seat) {
    requireTurn(m, seat, ['choose']);
    if (m.skruCaller >= 0) throw err('already-called');
    m.skruCaller = seat;
    endTurn(m);
    return m;
  }

  function endTurn(m) {
    if (m.phase === 'roundEnd' || m.phase === 'matchEnd') return;
    var n = m.players.length;
    var next = (m.turn + 1) % n;
    if (m.skruCaller >= 0 && next === m.skruCaller) {
      m.drawn = null;
      m.pendingPower = null;
      m.phase = 'choose';
      finishRound(m, -1);
      return;
    }
    m.turn = next;
    m.phase = 'choose';
    m.drawn = null;
    m.pendingPower = null;
  }

  function finishRound(m, emptySeat) {
    var totals = m.players.map(function (_, i) { return handTotal(m, i); });
    var lowest = Math.min.apply(null, totals);
    var scores = totals.slice();
    var winner = -1;
    if (emptySeat >= 0) {
      winner = emptySeat;
      scores = totals.map(function (t, i) { return i === emptySeat ? 0 : t; });
    } else {
      var lows = [];
      totals.forEach(function (t, i) { if (t === lowest) lows.push(i); });
      winner = lows[0];
      scores = totals.map(function (t, i) { return t === lowest ? 0 : t; });
      if (m.skruCaller >= 0 && scores[m.skruCaller] !== 0) scores[m.skruCaller] = totals[m.skruCaller] * 2;
    }
    m.roundScores = scores;
    scores.forEach(function (s, i) { m.totals[i] += s; });
    m.lastRound = { winner: winner, scores: scores, totals: m.totals.slice(), cards: m.hands.map(function (h) { return h.slice(); }) };
    var minTotal = Math.min.apply(null, m.totals);
    var best = [];
    m.totals.forEach(function (t, i) { if (t === minTotal) best.push(i); });
    if (m.roundNo >= m.rounds) {
      m.winner = best[0];
      m.phase = 'matchEnd';
    } else {
      m.phase = 'roundEnd';
    }
  }

  function nextRound(m) {
    if (m.phase !== 'roundEnd') throw err('no-round');
    startRound(m);
    return m;
  }

  function restart(m) {
    var names = m.names.slice();
    var fresh = createMatch(m.mode, names);
    Object.keys(fresh).forEach(function (k) { m[k] = fresh[k]; });
    return m;
  }

  /* ---------- bot ---------- */

  function knownValue(m, seat, card) {
    if (!card) return 0;
    return m.known[seat][card.id] ? card.value : 7;   /* unknown counts as a middling guess */
  }

  function botStep(m, seat, level) {
    if (m.phase === 'roundEnd' || m.phase === 'matchEnd' || m.turn !== seat) return false;
    var hand = m.hands[seat];
    var self = this;

    if (m.phase === 'action') {
      var pw = m.pendingPower && m.pendingPower.power;
      var unknown = [];
      for (var i = 0; i < hand.length; i++) if (hand[i] && !m.known[seat][hand[i].id]) unknown.push(i);
      var worst = 0;
      for (var w = 1; w < hand.length; w++) if (knownValue(m, seat, hand[w]) > knownValue(m, seat, hand[worst])) worst = w;
      try {
        if (pw === 'peek_own') usePower(m, seat, { slot: unknown.length ? unknown[0] : 0 });
        else if (pw === 'peek_other') usePower(m, seat, { target_seat: (seat + 1) % m.players.length, target_slot: Math.floor(Math.random() * m.handSize) });
        else if (pw === 'blind_swap') {
          var target = (seat + 1) % m.players.length;
          usePower(m, seat, { my_slot: worst, target_seat: target, target_slot: Math.floor(Math.random() * (m.hands[target] || []).length) });
        } else if (pw === 'kaab') usePower(m, seat, {});
        else if (pw === 'basra') usePower(m, seat, { slot: worst });
        else skipPower(m, seat);
      } catch (e) { skipPower(m, seat); }
      return true;
    }

    if (m.phase === 'drawn') {
      var drawn = m.drawn;
      var worstSlot = 0, worstVal = -99;
      for (var k = 0; k < hand.length; k++) {
        var v = knownValue(m, seat, hand[k]);
        if (v > worstVal) { worstVal = v; worstSlot = k; }
      }
      var drawnVal = drawn.value;
      var keepPower = !!powerOf(drawn) && drawnVal >= 10;
      if (drawnVal < worstVal && !keepPower) {
        swapIn(m, seat, worstSlot);
      } else {
        discardDrawn(m, seat);
      }
      return true;
    }

    /* choose */
    var known = 0, cnt = 0;
    for (var z = 0; z < hand.length; z++) { if (hand[z] && m.known[seat][hand[z].id]) { known += hand[z].value; cnt++; } }
    var guessTotal = known + (hand.length - cnt) * 7;
    if (cnt >= 2 && guessTotal <= 8 && m.skruCaller < 0 && Math.random() < 0.75) {
      callSkru(m, seat);
      return true;
    }
    var top = topDiscard(m);
    if (top && top.value <= 3) {
      /* a cheap card on the ground: take it and drop our worst */
      var worst2 = 0, wv = -99;
      for (var q = 0; q < hand.length; q++) { var vv = knownValue(m, seat, hand[q]); if (vv > wv) { wv = vv; worst2 = q; } }
      try { takeDiscard(m, seat, worst2); return true; } catch (e) { /* fall through */ }
    }
    if (top && Math.random() < 0.35) {
      for (var d = 0; d < hand.length; d++) {
        if (hand[d] && hand[d].kind === top.kind) { try { matchDump(m, seat, d); return true; } catch (e) { /* ignore */ } }
      }
    }
    drawCard(m, seat);
    return true;
  }

  /* ---------- view ---------- */

  function cardView(m, seat, card, reveal) {
    if (!card) return null;
    if (reveal || m.known[seat] && m.known[seat][card.id]) return { id: card.id, kind: card.kind, value: card.value, known: true };
    return { id: card.id, known: false };
  }

  function viewFor(m, seat) {
    var reveal = m.phase === 'roundEnd' || m.phase === 'matchEnd';
    var me = {
      seat: seat,
      hand: (m.hands[seat] || []).map(function (c) { return cardView(m, seat, c, reveal); })
    };
    var others = [];
    for (var p = 0; p < m.players.length; p++) {
      if (p === seat) continue;
      others.push({
        seat: p, name: m.names[p], count: (m.hands[p] || []).length,
        cards: reveal ? (m.hands[p] || []).map(function (c) { return c ? { id: c.id, kind: c.kind, value: c.value, known: true } : null; }) : null,
        total: reveal ? handTotal(m, p) : null
      });
    }
    return {
      mode: m.mode,
      phase: m.phase,
      turn: m.turn,
      roundNo: m.roundNo,
      rounds: m.rounds,
      names: m.names.slice(),
      players: m.players,
      me: me,
      others: others,
      handCounts: m.hands.map(function (h) { return h.length; }),
      deckCount: m.deck.length,
      discard: m.discard.length ? [{ id: m.discard[m.discard.length - 1].id, kind: m.discard[m.discard.length - 1].kind, value: m.discard[m.discard.length - 1].value, known: true }] : [],
      drawn: m.drawn ? { id: m.drawn.id, kind: m.drawn.kind, value: m.drawn.value, known: true } : null,
      pendingPower: m.pendingPower && m.pendingPower.seat === seat ? m.pendingPower.power : (m.pendingPower ? 'waiting' : null),
      skruCaller: m.skruCaller,
      totals: m.totals.slice(),
      roundScores: m.roundScores,
      lastRound: m.lastRound ? { winner: m.lastRound.winner, scores: m.lastRound.scores, totals: m.lastRound.totals } : null,
      lastDump: m.lastDump || null,
      winner: m.winner
    };
  }

  function modeName(id, lang) {
    var md = MODES[id] || MODES.skru2;
    return (md.name && (md.name[lang] || md.name.ar)) || id;
  }
  function modeDesc(id, lang) {
    var md = MODES[id] || MODES.skru2;
    return (md.desc && (md.desc[lang] || md.desc.ar)) || '';
  }

  return {
    MODES: MODES,
    POWERS: POWERS,
    buildDeck: buildDeck,
    createMatch: createMatch,
    drawCard: drawCard,
    discardDrawn: discardDrawn,
    swapIn: swapIn,
    takeDiscard: takeDiscard,
    matchDump: matchDump,
    usePower: usePower,
    skipPower: skipPower,
    callSkru: callSkru,
    endTurn: endTurn,
    nextRound: nextRound,
    restart: restart,
    botStep: botStep,
    viewFor: viewFor,
    modeName: modeName,
    modeDesc: modeDesc,
    handTotal: handTotal,
    topDiscard: topDiscard
  };
});
