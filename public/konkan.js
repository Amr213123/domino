/* ============================================================
   Konkan (Egyptian Rummy) engine — shared by the server and the browser.
   Pure functions over a plain-JSON match state. Card ids are strings:
   'S7' (spades 7), 'H10', 'DA', 'CK' ... and 'JOKER0' / 'JOKER1'.
   ============================================================ */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && !root.KonkanEngine) root.KonkanEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SUITS = ['S', 'H', 'D', 'C'];
  var GLYPH = { S: '♠', H: '♥', D: '♦', C: '♣' };
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  var NUM = { A: 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10, J: 11, Q: 12, K: 13 };
  var VAL = { A: 11, K: 10, Q: 10, J: 10, '10': 10, '9': 9, '8': 8, '7': 7, '6': 6, '5': 5, '4': 4, '3': 3, '2': 2 };
  var JOKER_VALUE = 20;

  var MODES = {
    '2p': { id: '2p', players: 2, handSize: 7, target: 101, teams: false,
      name: { ar: '٢ لاعبين', en: '2 Players' },
      desc: { ar: '٧ ورقات لكل واحد — اللي يقفل الأول بيكسب الجولة', en: '7 cards each, first to close wins the round' } },
    '3p': { id: '3p', players: 3, handSize: 7, target: 101, teams: false,
      name: { ar: '٣ لاعبين', en: '3 Players' },
      desc: { ar: '٧ ورقات لكل واحد — نفس القوانين', en: '7 cards each, same rules' } },
    '4p': { id: '4p', players: 4, handSize: 7, target: 101, teams: false,
      name: { ar: '٤ لاعبين', en: '4 Players' },
      desc: { ar: '٧ ورقات لكل واحد — نفس القوانين', en: '7 cards each, same rules' } }
  };

  /* This engine is hosted next to three other games, and 2p/3p/4p already
     belong to دومينو. The room server routes on the mode id, so konkan's modes
     are published under their own names. Nothing about the rules changes: the
     same seats, hand size and target, only the key the server sees. */
  ['2p', '3p', '4p'].forEach(function (k) {
    var m = MODES[k];
    MODES['konkan' + m.players] = {
      id: 'konkan' + m.players, players: m.players, handSize: m.handSize,
      target: m.target, teams: m.teams, name: m.name, desc: m.desc
    };
    /* the bare ids belong to دومينو now, so konkan stops publishing them */
    delete MODES[k];
  });

  /* ---------------- cards ---------------- */

  var MEMO = {};
  function C(id) {
    if (MEMO[id]) return MEMO[id];
    var c;
    if (id === 'JOKER0' || id === 'JOKER1') {
      c = { id: id, joker: true, suit: '', rank: 'JK', num: 0, value: JOKER_VALUE, glyph: '★', red: false, label: 'جوكر' };
    } else {
      var suit = id.charAt(0), rank = id.slice(1);
      c = { id: id, joker: false, suit: suit, rank: rank, num: NUM[rank], value: VAL[rank],
            glyph: GLYPH[suit], red: (suit === 'H' || suit === 'D'), label: rank + GLYPH[suit] };
    }
    MEMO[id] = c;
    return c;
  }

  function newDeck() {
    var d = [];
    for (var s = 0; s < SUITS.length; s++) {
      for (var r = 0; r < RANKS.length; r++) d.push(SUITS[s] + RANKS[r]);
    }
    d.push('JOKER0');
    d.push('JOKER1');
    return d;
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function handValue(ids) {
    var v = 0;
    for (var i = 0; i < ids.length; i++) v += C(ids[i]).value;
    return v;
  }

  function sortHand(ids) {
    return ids.slice().sort(function (a, b) {
      var A = C(a), B = C(b);
      if (A.joker !== B.joker) return A.joker ? 1 : -1;
      if (A.suit !== B.suit) return SUITS.indexOf(A.suit) - SUITS.indexOf(B.suit);
      return A.num - B.num;
    });
  }

  function sortMeld(ids) {
    return ids.slice().sort(function (a, b) {
      var A = C(a), B = C(b);
      if (A.joker !== B.joker) return A.joker ? 1 : -1;
      return A.num - B.num;
    });
  }

  /* ---------------- meld validation ---------------- */

  function runOk(nums, jokers, len, aceHigh) {
    var v = nums.map(function (n) { return (n === 1 && aceHigh) ? 14 : n; });
    v.sort(function (a, b) { return a - b; });
    for (var i = 1; i < v.length; i++) if (v[i] === v[i - 1]) return false;
    var min = v[0], max = v[v.length - 1];
    var span = max - min + 1;
    if (jokers === 0) return span === len;
    if (span === len - 1) return (min > 1 || max < 14);
    if (span === len) return true;
    return false;
  }

  function validMeld(ids) {
    if (!ids || ids.length < 3 || ids.length > 13) return false;
    var jokers = 0, real = [];
    for (var i = 0; i < ids.length; i++) {
      var c = C(ids[i]);
      if (c.joker) jokers++; else real.push(c);
    }
    if (jokers > 1) return false;
    if (!real.length) return false;

    /* set: same rank, different suits, 3 or 4 cards */
    var sameRank = true;
    for (var k = 1; k < real.length; k++) if (real[k].rank !== real[0].rank) { sameRank = false; break; }
    if (sameRank) {
      if (ids.length > 4) return false;
      var seen = {};
      for (var m = 0; m < real.length; m++) {
        if (seen[real[m].suit]) return false;
        seen[real[m].suit] = 1;
      }
      return true;
    }

    /* run: same suit, consecutive, ace low or high, no wrap */
    var suit = real[0].suit;
    for (var q = 1; q < real.length; q++) if (real[q].suit !== suit) return false;
    var nums = real.map(function (c) { return c.num; });
    return runOk(nums, jokers, ids.length, false) || runOk(nums, jokers, ids.length, true);
  }

  /* ---------------- best decomposition ---------------- */

  function popcount(x) {
    var n = 0;
    while (x) { x &= (x - 1); n++; }
    return n;
  }

  function bestMelds(cards) {
    var n = cards.length;
    if (n < 3) return { melds: [], deadwood: cards.slice(), value: handValue(cards), count: 0 };
    var cands = [];
    var total = 1 << n;
    for (var mask = 1; mask < total; mask++) {
      if (popcount(mask) < 3) continue;
      var ids = [];
      for (var i = 0; i < n; i++) if (mask & (1 << i)) ids.push(cards[i]);
      if (validMeld(ids)) cands.push({ mask: mask, ids: ids, v: handValue(ids) });
    }
    if (!cands.length) return { melds: [], deadwood: cards.slice(), value: handValue(cards), count: 0 };

    var memo = {};
    function idsOf(mask) {
      var out = [];
      for (var i = 0; i < n; i++) if (mask & (1 << i)) out.push(cards[i]);
      return out;
    }
    function solve(avail) {
      if (memo[avail]) return memo[avail];
      var best = { cov: 0, dead: handValue(idsOf(avail)), melds: [] };
      for (var k = 0; k < cands.length; k++) {
        var c = cands[k];
        if ((c.mask & avail) !== c.mask) continue;
        var sub = solve(avail & ~c.mask);
        var cov = popcount(c.mask) + sub.cov;
        if (cov > best.cov || (cov === best.cov && sub.dead < best.dead)) {
          best = { cov: cov, dead: sub.dead, melds: [c.ids].concat(sub.melds) };
        }
      }
      memo[avail] = best;
      return best;
    }
    var res = solve(total - 1);
    var used = {};
    res.melds.forEach(function (ids) { ids.forEach(function (id) { used[id] = 1; }); });
    return {
      melds: res.melds,
      deadwood: cards.filter(function (id) { return !used[id]; }),
      value: res.dead,
      count: res.cov
    };
  }

  /* ---------------- match ---------------- */

  function need(cond, code) {
    if (!cond) {
      var e = new Error(code || 'bad-move');
      e.code = code || 'bad-move';
      throw e;
    }
  }

  function createMatch(modeId, names, rules) {
    var mode = MODES[modeId] || MODES['konkan2'];
    var R = rules || {};
    var list = (names || []).slice(0, mode.players);
    while (list.length < mode.players) list.push('لاعب ' + (list.length + 1));
    var m = {
      mode: mode.id,
      target: (R.target === 151 || R.target === 201) ? R.target : mode.target,
      reshuffleOn: !!R.reshuffle,
      handSize: mode.handSize,
      round: 1,
      dealer: 0,
      turn: 0,
      phase: 'draw',
      actionN: 0,
      lastAction: null,
      roundResult: null,
      matchWinner: null,
      matchWinnerLabel: '',
      stock: [],
      discard: [],
      seats: list.map(function (name, i) {
        return { name: name, seat: i, hand: [], melds: [], total: 0, out: false, drawn: null };
      })
    };
    dealRound(m);
    return m;
  }

  function dealRound(m) {
    var deck = shuffle(newDeck());
    m.seats.forEach(function (s) {
      s.hand = [];
      s.melds = [];
      s.out = false;
      s.drawn = null;
    });
    for (var r = 0; r < m.handSize; r++) {
      for (var i = 0; i < m.seats.length; i++) m.seats[i].hand.push(deck.pop());
    }
    m.discard = [deck.pop()];
    m.stock = deck;
    m.phase = 'draw';
    m.turn = m.dealer % m.seats.length;
    m.lastAction = null;
    m.roundResult = null;
    m.reshuffled = false;
    m.stockEmpty = false;
    m.turns = 0;
    m.seats.forEach(function (s) { s.hand = sortHand(s.hand); });
  }

  function reshuffle(m) {
    if (m.discard.length <= 1) return;
    var top = m.discard.pop();
    m.stock = shuffle(m.discard.slice());
    m.discard = [top];
    m.lastAction = { n: ++m.actionN, kind: 'reshuffle', seat: -1 };
  }

  function draw(m, seat, from) {
    need(m.phase === 'draw', 'phase');
    need(m.turn === seat, 'turn');
    var s = m.seats[seat];
    var id;
    if (from === 'discard') {
      if (!m.discard.length) { endRound(m, -1, 'stock'); return null; }
      id = m.discard.pop();
    } else {
      if (!m.stock.length && m.reshuffleOn) reshuffle(m);
      if (!m.stock.length) { endRound(m, -1, 'stock'); return null; }
      id = m.stock.pop();
      if (!m.stock.length) m.stockEmpty = !m.reshuffleOn;
    }
    s.hand = sortHand(s.hand.concat([id]));
    s.drawn = id;
    m.phase = 'discard';
    m.lastAction = { n: ++m.actionN, kind: 'draw', seat: seat, from: (from === 'discard' ? 'discard' : 'stock'), card: id };
    return id;
  }

  function meld(m, seat, ids) {
    need(m.phase === 'discard', 'phase');
    need(m.turn === seat, 'turn');
    var s = m.seats[seat];
    ids = (ids || []).slice();
    need(ids.length >= 3, 'meld-size');
    need(validMeld(ids), 'bad-meld');
    for (var i = 0; i < ids.length; i++) need(s.hand.indexOf(ids[i]) >= 0, 'no-card');
    need(s.hand.length - ids.length >= 1, 'keep-one');
    s.hand = s.hand.filter(function (id) { return ids.indexOf(id) < 0; });
    s.melds.push(sortMeld(ids));
    m.lastAction = { n: ++m.actionN, kind: 'meld', seat: seat, cards: ids.slice() };
  }

  function discard(m, seat, id) {
    need(m.phase === 'discard', 'phase');
    need(m.turn === seat, 'turn');
    var s = m.seats[seat];
    need(s.hand.indexOf(id) >= 0, 'no-card');
    s.hand = s.hand.filter(function (x) { return x !== id; });
    m.discard.push(id);
    s.drawn = null;
    m.lastAction = { n: ++m.actionN, kind: 'discard', seat: seat, card: id };
    m.phase = 'draw';
    m.turn = (m.turn + 1) % m.seats.length;
    m.turns = (m.turns || 0) + 1;
    if (m.stockEmpty) { endRound(m, -1, 'stock'); return; }
    if (m.turns >= 80) endRound(m, -1, 'long');
  }

  function canClose(m, seat) {
    var s = m.seats[seat];
    if (!s || m.phase !== 'discard' || m.turn !== seat) return false;
    if (s.hand.length < 4) return false;
    return bestMelds(s.hand).deadwood.length === 1;
  }

  function close(m, seat) {
    need(canClose(m, seat), 'cannot-close');
    var s = m.seats[seat];
    var best = bestMelds(s.hand);
    best.melds.forEach(function (ids) { s.melds.push(sortMeld(ids)); });
    var last = best.deadwood[0];
    s.hand = [];
    m.discard.push(last);
    s.out = true;
    m.lastAction = { n: ++m.actionN, kind: 'close', seat: seat, card: last };
    endRound(m, seat, 'close');
  }

  function endRound(m, closer, reason) {
    var res = { closer: closer, reason: reason || 'close', points: [], roundPoints: [], totals: [] };
    m.seats.forEach(function (s, i) {
      var p = (i === closer) ? 0 : handValue(s.hand);
      s.total += p;
      res.points.push(p);
      res.roundPoints.push(p);
    });
    res.totals = m.seats.map(function (s) { return s.total; });
    res.scores = res.totals;
    res.names = m.seats.map(function (s) { return s.name; });
    res.winner = (closer >= 0) ? closer : null;
    res.winnerLabel = (closer >= 0) ? m.seats[closer].name : '';
    res.pointsWon = 0;
    m.roundResult = res;
    m.phase = 'roundEnd';
    var over = false;
    for (var i = 0; i < m.seats.length; i++) if (m.seats[i].total >= m.target) over = true;
    if (over) {
      var win = 0;
      for (var k = 1; k < m.seats.length; k++) if (m.seats[k].total < m.seats[win].total) win = k;
      m.phase = 'matchEnd';
      m.matchWinner = win;
      m.matchWinnerLabel = m.seats[win].name;
      m.roundResult.matchWinner = win;
    }
  }

  function nextRound(m) {
    need(m.phase === 'roundEnd', 'phase');
    m.round++;
    m.dealer = (m.dealer + 1) % m.seats.length;
    dealRound(m);
  }

  function viewFor(m, seat) {
    var me = m.seats[seat] || m.seats[0];
    return {
      mode: m.mode,
      target: m.target,
      rules: { target: m.target, reshuffle: !!m.reshuffleOn },
      round: m.round,
      phase: m.phase,
      turn: m.turn,
      you: seat,
      names: m.seats.map(function (s) { return s.name; }),
      scores: m.seats.map(function (s) { return s.total; }),
      handCounts: m.seats.map(function (s) { return s.hand.length; }),
      melds: m.seats.map(function (s) {
        return s.melds.map(function (ids) { return ids.map(C); });
      }),
      hand: me.hand.map(C),
      stockCount: m.stock.length,
      discardTop: m.discard.length ? C(m.discard[m.discard.length - 1]) : null,
      discardCount: m.discard.length,
      canClose: (m.phase === 'discard' && m.turn === seat) ? canClose(m, seat) : false,
      outSeat: (function () { for (var i = 0; i < m.seats.length; i++) if (m.seats[i].out) return i; return -1; })(),
      lastAction: m.lastAction ? {
        n: m.lastAction.n, kind: m.lastAction.kind, seat: m.lastAction.seat,
        from: m.lastAction.from || '',
        card: m.lastAction.card ? C(m.lastAction.card) : null,
        cards: m.lastAction.cards ? m.lastAction.cards.map(C) : null
      } : null,
      roundResult: m.roundResult,
      matchWinner: m.matchWinner,
      matchWinnerLabel: m.matchWinnerLabel
    };
  }

  /* ---------------- bots ---------------- */

  function potential(ids) {
    var score = 0, byRank = {}, bySuit = {};
    ids.forEach(function (id) {
      var c = C(id);
      if (c.joker) { score += 6; return; }
      (byRank[c.rank] = byRank[c.rank] || []).push(c);
      (bySuit[c.suit] = bySuit[c.suit] || []).push(c);
    });
    Object.keys(byRank).forEach(function (r) {
      var n = byRank[r].length;
      if (n >= 2) score += (n === 2 ? 3 : 6);
    });
    Object.keys(bySuit).forEach(function (su) {
      var nums = bySuit[su].map(function (c) { return c.num; }).sort(function (a, b) { return a - b; });
      for (var i = 1; i < nums.length; i++) {
        var d = nums[i] - nums[i - 1];
        if (d === 1) score += 3;
        else if (d === 2) score += 1;
      }
    });
    return score;
  }

  function gainOf(hand, id) {
    var before = bestMelds(hand);
    var after = bestMelds(hand.concat([id]));
    return (before.value - after.value) + (after.count - before.count) * 2 +
      (potential(hand.concat([id])) - potential(hand));
  }

  function botDrawFrom(m, seat, level) {
    var top = m.discard.length ? m.discard[m.discard.length - 1] : null;
    if (!m.stock.length) return 'discard';
    if (!top) return 'stock';
    var hand = m.seats[seat].hand;
    if (level === 'easy') return Math.random() < 0.3 ? 'discard' : 'stock';
    var gain = gainOf(hand, top);
    if (level === 'normal') return gain >= 6 ? 'discard' : 'stock';
    /* hard: take a card that builds a meld or that makes the hand closeable next turn */
    var after = bestMelds(hand.concat([top]));
    if (gain >= 6) return 'discard';
    if (after.deadwood.length === 2 && bestMelds(hand).deadwood.length > 2) return 'discard';
    if (m.stock.length <= 4 && gain >= 2) return 'discard';
    return 'stock';
  }

  function pickDiscard(m, seat, level, rest) {
    if (!rest.length) return null;
    if (level === 'easy') return rest[Math.floor(Math.random() * rest.length)];

    if (level === 'normal') {
      /* beginner play: throw the most expensive card */
      var byValue = rest.slice().sort(function (a, b) { return C(b).value - C(a).value; });
      return byValue[0];
    }

    /* hard: throw the card that leaves the best hand behind —
       least deadwood, most meld potential, and a live path to closing */
    var best = null;
    for (var i = 0; i < rest.length; i++) {
      var after = rest.filter(function (x, k) { return k !== i; });
      var dead = bestMelds(after);
      var score = handValue(after) - potential(after);
      if (dead.deadwood.length === 2) score -= 10;      /* one good draw away from a close */
      else if (dead.deadwood.length === 3) score -= 3;
      var cand = { id: rest[i], score: score, value: C(rest[i]).value };
      if (!best || score < best.score || (score === best.score && cand.value > best.value)) best = cand;
    }
    return best.id;
  }

  function botTurn(m, seat, level) {
    var acts = [];
    if (m.phase === 'draw') {
      acts.push({ t: 'draw', from: botDrawFrom(m, seat, level) });
      return acts;
    }
    if (m.phase !== 'discard' || m.turn !== seat) return acts;

    if (canClose(m, seat)) {
      acts.push({ t: 'close' });
      return acts;
    }

    var s = m.seats[seat];
    var rest = s.hand.slice();
    var best = bestMelds(rest);
    var melds = best.melds.slice();

    if (level === 'easy') {
      /* lazy: only lay something down half the time, and only one meld */
      melds = (melds.length && Math.random() < 0.5) ? [melds[0]] : [];
    } else if (level === 'normal') {
      /* lay down the melds but always keep a card to throw */
      var keep = [];
      var left = rest.length;
      melds.forEach(function (ids) {
        if (left - ids.length >= 1) { keep.push(ids); left -= ids.length; }
      });
      melds = keep;
    } else {
      /* hard: hold cards while the stock is healthy so a one-turn close stays possible,
         and lay everything down once the round is about to end on the stock */
      /* hard: lay down every meld it can (that keeps a card to throw), biggest first */
      var keep2 = [];
      var left2 = rest.length;
      melds.slice().sort(function (a, b) { return b.length - a.length; }).forEach(function (ids) {
        var after = left2 - ids.length;
        if (after >= 1) { keep2.push(ids); left2 = after; }
      });
      melds = keep2;
    }

    melds.forEach(function (ids) {
      acts.push({ t: 'meld', cards: ids });
      rest = rest.filter(function (id) { return ids.indexOf(id) < 0; });
    });

    if (rest.length === 1) {
      acts.push({ t: 'close' });
      return acts;
    }
    if (!rest.length) {
      /* cannot happen (we always keep one) but stay safe */
      return acts;
    }
    acts.push({ t: 'discard', card: pickDiscard(m, seat, level, rest) });
    return acts;
  }

  function apply(m, seat, act) {
    if (!act) return null;
    if (act.t === 'draw') return draw(m, seat, act.from);
    if (act.t === 'meld') return meld(m, seat, act.cards);
    if (act.t === 'discard') return discard(m, seat, act.card);
    if (act.t === 'close') return close(m, seat);
    need(false, 'bad-action');
  }

  function modeName(id, lang) {
    var m = MODES[id];
    if (!m) return id;
    return (m.name && (m.name[lang] || m.name.ar)) || id;
  }

  function modeDesc(id, lang) {
    var m = MODES[id];
    if (!m) return '';
    return (m.desc && (m.desc[lang] || m.desc.ar)) || '';
  }

  return {
    MODES: MODES,
    SUITS: SUITS,
    RANKS: RANKS,
    C: C,
    card: C,
    newDeck: newDeck,
    handValue: handValue,
    sortHand: sortHand,
    sortMeld: sortMeld,
    validMeld: validMeld,
    bestMelds: bestMelds,
    createMatch: createMatch,
    dealRound: dealRound,
    draw: draw,
    meld: meld,
    discard: discard,
    close: close,
    canClose: canClose,
    nextRound: nextRound,
    viewFor: viewFor,
    botTurn: botTurn,
    botDrawFrom: botDrawFrom,
    apply: apply,
    potential: potential,
    modeName: modeName,
    modeDesc: modeDesc
  };
});
