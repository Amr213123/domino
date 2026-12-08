/* ============================================================
   سكرو — the table on screen: four cards each, the pile, the drawn
   card, the power cards, and the سكرو! call.
   ============================================================ */
(function () {
  'use strict';

  var L = {
    deck: ['الكومة', 'Pile'],
    discard: ['الأرض', 'Ground'],
    drawn: ['الكارت المسحوب', 'Drawn'],
    yourCards: ['كروتك', 'Your cards'],
    draw: ['اسحب', 'Draw'],
    takeDiscard: ['اسحب المكشوف', 'Take the top card'],
    matchDiscard: ['رمي مطابق', 'Match dump'],
    discardDrawn: ['ارمي الكارت المسحوب', 'Discard it'],
    swapIn: ['بدّل الكارت', 'Swap it in'],
    swapHint: ['اختار كارت من كروتك عشان تبدّله', 'Pick a card to swap out'],
    takeHint: ['اختار كارت من كروتك يتبدل بالمكشوف', 'Pick the card you give up'],
    matchHint: ['اختار كارت لو نفس نوع اللي على الأرض', 'Pick a card that matches the ground'],
    call: ['سكرو!', 'SKRU!'],
    skip: ['تخطّي', 'Skip'],
    pow_peek_own: ['شوف كارت من عندك', 'Peek one of yours'],
    pow_peek_other: ['شوف كارت عند خصم', 'Peek an opponent'],
    pow_blind_swap: ['خد وهات', 'Blind swap'],
    pow_kaab: ['كعب داير', 'Kaab dayer'],
    pow_basra: ['البصرة', 'Basra'],
    reveal: ['اكشف', 'Reveal'],
    roundEnd: ['خلصت الجولة', 'Round over'],
    nextRound: ['الجولة اللي بعدها', 'Next round'],
    newMatch: ['ماتش جديد', 'New match'],
    won: ['كسبت', 'You won'],
    lowest: ['أقل نقط', 'lowest total'],
    called: ['حد قال سكرو! — آخر دور للباقي', 'Someone called SKRU - last turn'],
    youCalled: ['انت قلت سكرو!', 'You called SKRU'],
    unknown: ['؟', '?'],
    round: ['جولة', 'Round'],
    total: ['المجموع', 'Total'],
    penalty: ['غلط! خدت كارت عقاب', 'Wrong - penalty card'],
    dumpOk: ['صح! الكارت خرج', 'Right - the card is gone'],
    turnOf: ['دور', 'Turn']
  };
  function s(k, lang) { var v = L[k]; return v ? (lang === 'en' ? v[1] : v[0]) : k; }

  var pick = null;      /* swap | take | match | power */
  var pickSlot = null;  /* first slot of a two-step power */
  var lastPhase = '';

  function mk(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined && txt !== null) e.textContent = txt;
    return e;
  }

  var KIND_LABEL = {
    n1: '1', n2: '2', n3: '3', n4: '4', n5: '5', n6: '6',
    '7': '7', '8': '8', '9': '9', '10': '10',
    swap: '10', kaab: '10', basra: '10',
    green: '0', red: '-1', p20: '+20', p25: '+25'
  };
  var KIND_SUB = {
    swap: ['خد وهات', 'Swap'], kaab: ['كعب داير', 'Kaab'], basra: ['البصرة', 'Basra'],
    '7': ['شوف كارتك', 'Peek own'], '8': ['شوف كارتك', 'Peek own'],
    '9': ['شوف غيرك', 'Peek other'], '10': ['شوف غيرك', 'Peek other'],
    green: ['سكرو', 'Skru'], red: ['سكرو درايفر', 'Screwdriver'],
    p20: ['قنبلة', 'Bomb'], p25: ['قنبلة', 'Bomb']
  };

  function cardEl(card, opts) {
    opts = opts || {};
    var el = mk(opts.clickable ? 'button' : 'div', 'sk-card' + (opts.cls ? ' ' + opts.cls : ''));
    if (opts.clickable) el.type = 'button';
    if (!card || !card.known) {
      el.classList.add('back');
      el.appendChild(mk('span', 'sk-back-mark', s('unknown', opts.lang)));
      return el;
    }
    var label = KIND_LABEL[card.kind] || String(card.value);
    el.appendChild(mk('span', 'sk-val', label));
    var sub = KIND_SUB[card.kind];
    if (sub) el.appendChild(mk('span', 'sk-sub', opts.lang === 'en' ? sub[1] : sub[0]));
    if (card.kind === 'red') el.classList.add('best');
    else if (card.kind === 'green') el.classList.add('zero');
    else if (card.kind === 'p20' || card.kind === 'p25') el.classList.add('bomb');
    else if (sub) el.classList.add('power');
    return el;
  }

  function render(ctx) {
    var root = document.getElementById('game-table');
    if (!root) return;
    var v = ctx.view;
    if (!v) return;
    if (v.phase !== lastPhase) { pick = null; pickSlot = null; lastPhase = v.phase; }
    root.innerHTML = '';
    var wrap = mk('div', 'sk-wrap');
    var mine = v.turn === ctx.you;

    /* opponents */
    var ops = mk('div', 'sk-ops');
    v.others.forEach(function (o) {
      var box = mk('div', 'sk-op' + (v.turn === o.seat ? ' turn' : ''));
      var head = mk('div', 'sk-op-head');
      head.appendChild(mk('span', 'sk-op-name', (o.name || '') + (v.skruCaller === o.seat ? ' · ' + s('call', ctx.lang) : '')));
      head.appendChild(mk('span', 'sk-op-cnt', o.count + ' ' + s('yourCards', ctx.lang)));
      box.appendChild(head);
      var row = mk('div', 'sk-op-cards');
      if (o.cards) {
        o.cards.forEach(function (c) { row.appendChild(cardEl(c, { lang: ctx.lang, cls: 'sm' })); });
        if (o.total !== null && o.total !== undefined) box.appendChild(mk('div', 'sk-op-total', s('total', ctx.lang) + ' ' + o.total));
      } else {
        for (var i = 0; i < o.count; i++) row.appendChild(cardEl(null, { lang: ctx.lang, cls: 'sm' }));
      }
      box.appendChild(row);
      if (pick === 'power' && ctx.view.pendingPower === 'peek_other') {
        box.classList.add('pickable');
        box.addEventListener('click', function () {
          ctx.send({ t: 'skru_power', target_seat: o.seat, target_slot: 0 });
          pick = null;
        });
      }
      ops.appendChild(box);
    });
    wrap.appendChild(ops);

    /* middle: pile, ground, drawn */
    var mid = mk('div', 'sk-mid');
    var pile = mk('div', 'sk-slot');
    pile.appendChild(mk('div', 'sk-pile', String(v.deckCount)));
    pile.appendChild(mk('span', 'sk-slot-lbl', s('deck', ctx.lang)));
    mid.appendChild(pile);

    var ground = mk('div', 'sk-slot');
    ground.appendChild(v.discard.length ? cardEl(v.discard[0], { lang: ctx.lang }) : mk('div', 'sk-empty', '—'));
    ground.appendChild(mk('span', 'sk-slot-lbl', s('discard', ctx.lang)));
    if (mine && v.phase === 'choose' && v.discard.length && pick !== 'take') {
      ground.classList.add('pickable');
      ground.addEventListener('click', function () {
        pick = (pick === 'take') ? null : 'take';
        ctx.render();
      });
    }
    mid.appendChild(ground);

    var drawnBox = mk('div', 'sk-slot');
    drawnBox.appendChild(v.drawn ? cardEl(v.drawn, { lang: ctx.lang, cls: 'big' }) : mk('div', 'sk-empty', '—'));
    drawnBox.appendChild(mk('span', 'sk-slot-lbl', s('drawn', ctx.lang)));
    mid.appendChild(drawnBox);
    wrap.appendChild(mid);

    /* my hand */
    var myBox = mk('div', 'sk-mine');
    myBox.appendChild(mk('div', 'sk-mine-head', s('yourCards', ctx.lang) + ' · ' + s('round', ctx.lang) + ' ' + v.roundNo + '/' + v.rounds));
    var hand = mk('div', 'sk-hand');
    v.me.hand.forEach(function (c, idx) {
      var wantPick = mine && (
        (v.phase === 'drawn' && pick === 'swap') ||
        (v.phase === 'choose' && pick === 'take') ||
        (v.phase === 'choose' && pick === 'match') ||
        (v.phase === 'action' && (v.pendingPower === 'peek_own' || v.pendingPower === 'basra' || v.pendingPower === 'blind_swap'))
      );
      var el = cardEl(c, { lang: ctx.lang, clickable: wantPick, cls: wantPick ? 'pickable' : '' });
      if (wantPick) {
        el.addEventListener('click', function () {
          if (v.phase === 'drawn' && pick === 'swap') { ctx.send({ t: 'skru_swap', slot: idx }); pick = null; }
          else if (v.phase === 'choose' && pick === 'take') { ctx.send({ t: 'skru_take', slot: idx }); pick = null; }
          else if (v.phase === 'choose' && pick === 'match') { ctx.send({ t: 'skru_match', slot: idx }); pick = null; }
          else if (v.phase === 'action' && v.pendingPower === 'peek_own') { ctx.send({ t: 'skru_power', slot: idx }); }
          else if (v.phase === 'action' && v.pendingPower === 'basra') { ctx.send({ t: 'skru_power', slot: idx }); }
          else if (v.phase === 'action' && v.pendingPower === 'blind_swap') {
            pickSlot = idx;
            ctx.send({ t: 'skru_power', my_slot: idx, target_seat: (ctx.you + 1) % v.players, target_slot: 0 });
          }
          ctx.render();
        });
      }
      hand.appendChild(el);
    });
    myBox.appendChild(hand);
    wrap.appendChild(myBox);

    /* what the game is asking for */
    var bar = mk('div', 'sk-bar');
    if (v.phase === 'choose' && mine) {
      if (pick === 'take') bar.appendChild(mk('div', 'sk-hint', s('takeHint', ctx.lang)));
      else if (pick === 'match') bar.appendChild(mk('div', 'sk-hint', s('matchHint', ctx.lang)));
      var row = mk('div', 'sk-btns');
      if (pick === 'take' || pick === 'match') {
        var cancel = mk('button', 'btn ghost', s('skip', ctx.lang));
        cancel.type = 'button';
        cancel.addEventListener('click', function () { pick = null; ctx.render(); });
        row.appendChild(cancel);
      } else {
        var bDraw = mk('button', 'btn primary', s('draw', ctx.lang));
        bDraw.type = 'button';
        bDraw.addEventListener('click', function () { ctx.send({ t: 'skru_draw' }); });
        row.appendChild(bDraw);
        var bTake = mk('button', 'btn secondary', s('takeDiscard', ctx.lang));
        bTake.type = 'button';
        bTake.disabled = !v.discard.length;
        bTake.addEventListener('click', function () { pick = 'take'; ctx.render(); });
        row.appendChild(bTake);
        var bMatch = mk('button', 'btn secondary', s('matchDiscard', ctx.lang));
        bMatch.type = 'button';
        bMatch.disabled = !v.discard.length;
        bMatch.addEventListener('click', function () { pick = 'match'; ctx.render(); });
        row.appendChild(bMatch);
        if (v.skruCaller < 0) {
          var bCall = mk('button', 'btn danger', s('call', ctx.lang));
          bCall.type = 'button';
          bCall.addEventListener('click', function () { ctx.send({ t: 'skru_call' }); });
          row.appendChild(bCall);
        }
      }
      bar.appendChild(row);
    } else if (v.phase === 'drawn' && mine) {
      bar.appendChild(mk('div', 'sk-hint', s('swapHint', ctx.lang)));
      var row2 = mk('div', 'sk-btns');
      var bSwap = mk('button', 'btn primary', s('swapIn', ctx.lang));
      bSwap.type = 'button';
      bSwap.addEventListener('click', function () { pick = 'swap'; ctx.render(); });
      row2.appendChild(bSwap);
      var bDrop = mk('button', 'btn secondary', s('discardDrawn', ctx.lang));
      bDrop.type = 'button';
      bDrop.addEventListener('click', function () { ctx.send({ t: 'skru_discard' }); });
      row2.appendChild(bDrop);
      bar.appendChild(row2);
    } else if (v.phase === 'action' && mine && v.pendingPower) {
      bar.appendChild(mk('div', 'sk-hint', s('pow_' + v.pendingPower, ctx.lang)));
      var row3 = mk('div', 'sk-btns');
      if (v.pendingPower === 'kaab') {
        var bRev = mk('button', 'btn primary', s('reveal', ctx.lang));
        bRev.type = 'button';
        bRev.addEventListener('click', function () { ctx.send({ t: 'skru_power', slot: 0 }); });
        row3.appendChild(bRev);
      }
      var bSkip = mk('button', 'btn ghost', s('skip', ctx.lang));
      bSkip.type = 'button';
      bSkip.addEventListener('click', function () { ctx.send({ t: 'skru_skip_power' }); });
      row3.appendChild(bSkip);
      bar.appendChild(row3);
    } else if (v.phase !== 'roundEnd' && v.phase !== 'matchEnd') {
      var who = v.names[v.turn] || '';
      bar.appendChild(mk('div', 'sk-hint', s('turnOf', ctx.lang) + ' ' + who + (v.skruCaller >= 0 ? ' · ' + s('called', ctx.lang) : '')));
    }
    wrap.appendChild(bar);

    /* the totals already sit in the player cards and the score bar above, so
       there is no separate strip down here any more */

    root.appendChild(wrap);

    if (v.phase === 'roundEnd' || v.phase === 'matchEnd') {
      var ov = mk('div', 'tw-over');
      var card = mk('div', 'tw-over-card');
      var lr = v.lastRound;
      card.appendChild(mk('h3', 'tw-over-t', v.phase === 'matchEnd'
        ? (v.winner === ctx.you ? s('won', ctx.lang) : (v.names[v.winner] || '') + ' ' + s('won', ctx.lang))
        : s('roundEnd', ctx.lang)));
      if (lr) {
        v.names.forEach(function (nm, i) {
          var li = mk('div', 'sk-line' + (i === ctx.you ? ' me' : ''));
          li.appendChild(document.createTextNode(nm + '  '));
          var nn = mk('span', 'ov-num', '+' + lr.scores[i] + ' (' + v.totals[i] + ')');
          nn.setAttribute('dir', 'ltr');
          li.appendChild(nn);
          card.appendChild(li);
        });
      }
      var nx = mk('button', 'btn primary', s(v.phase === 'matchEnd' ? 'newMatch' : 'nextRound', ctx.lang));
      nx.type = 'button';
      nx.addEventListener('click', function () {
        ctx.send({ t: v.phase === 'matchEnd' ? 'restart' : 'skru_next' });
      });
      card.appendChild(nx);
      ov.appendChild(card);
      root.appendChild(ov);
    }
  }

  window.SkruUI = { render: render, reset: function () { pick = null; pickSlot = null; lastPhase = ''; } };
})();
