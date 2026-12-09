/* ============================================================
   كونكان — الطاولة على الشاشة: ضهر ورق الخصوم ومجموعاتهم، الكوم
   والأرض، مجموعاتك، وإيدك باختيار حقيقي.
   Konkan table: opponent backs and melds, stock and open pile,
   your melds, and your hand with a real selection.
   ============================================================ */
(function () {
  'use strict';

  var K = window.KonkanEngine;
  if (!K) return;

  var L = {
    stock: ['الكوم', 'Stock'],
    discard: ['الأرض', 'Open pile'],
    yourHand: ['إيدك', 'Your hand'],
    cards: ['ورقة', 'cards'],
    points: ['نقطة', 'pts'],
    handValue: ['قيمة الإيد', 'Hand value'],
    drawHint: ['اسحب من الكوم أو خد اللي على الأرض', 'Draw from the stock or take the open card'],
    pickToMeld: ['اختار ٣ ورقات أو أكتر عشان تنزّل مجموعة', 'Pick 3+ cards to lay a meld'],
    pickToDiscard: ['اختار ورقة واحدة عشان ترميها', 'Pick one card to discard'],
    meld: ['نزّل المجموعة', 'Lay meld'],
    discardBtn: ['ارمي', 'Discard'],
    close: ['قفل', 'Close'],
    clear: ['إلغاء الاختيار', 'Clear'],
    turnOf: ['دور', 'Turn'],
    yourTurn: ['دورك', 'Your turn'],
    melds: ['المجموعات', 'Melds'],
    roundOver: ['الجولة خلصت', 'Round over'],
    nextRound: ['الجولة اللي بعدها', 'Next round'],
    newMatch: ['ماتش جديد', 'New match'],
    won: ['كسب الجولة', 'Won the round'],
    closed: ['قفل', 'closed'],
    stockOut: ['الكوم خلص', 'Stock ran out'],
    noMeld: ['مفيش مجموعة صح في الاختيار ده', 'That selection is not a valid meld'],
    waiting: ['مستنيين بداية الجولة', 'Waiting for the deal'],
    unknown: ['؟', '?']
  };
  function s(k, lang) { var v = L[k]; return v ? (lang === 'en' ? v[1] : v[0]) : k; }

  var sel = [];          /* selected card ids */
  var sig = '';          /* phase + turn + hand length, to drop a stale selection */

  function mk(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined && txt !== null) e.textContent = txt;
    return e;
  }

  function cardEl(c, opts) {
    opts = opts || {};
    var cls = 'kn-card' + (opts.cls ? ' ' + opts.cls : '') + (c.joker ? ' joker' : '');
    var node = mk(opts.button ? 'button' : 'div', cls);
    if (opts.button) node.type = 'button';
    node.setAttribute('data-id', c.id);
    var img = document.createElement('img');
    img.className = 'kn-face';
    img.alt = c.label || '';
    img.draggable = false;
    img.loading = 'lazy';
    img.src = '/cards/' + (c.joker ? 'joker' : c.id) + '.webp';
    node.appendChild(img);
    if (opts.selected) { node.classList.add('sel'); node.setAttribute('aria-pressed', 'true'); }
    return node;
  }

  function backEl(cls) {
    var node = mk('div', 'kn-card kn-back' + (cls ? ' ' + cls : ''));
    var img = document.createElement('img');
    img.className = 'kn-face';
    img.alt = '';
    img.src = '/cards/back.webp';
    node.appendChild(img);
    return node;
  }

  function handValue(hand) {
    var v = 0;
    (hand || []).forEach(function (c) { v += (c.value || 0); });
    return v;
  }

  function isMeld(cards) {
    try { return K.validMeld(cards.map(function (c) { return c.id; })); } catch (e) { return false; }
  }

  function render(ctx) {
    var root = document.getElementById('game-table');
    if (!root) return;
    var v = ctx.view;
    if (!v) {
      root.innerHTML = '';
      var wait = mk('div', 'kn-wrap kn-idle');
      wait.appendChild(mk('div', 'kn-idle-ico'));
      wait.appendChild(mk('div', 'kn-idle-txt', s('waiting', ctx.lang)));
      root.appendChild(wait);
      return;
    }
    var lang = ctx.lang;
    var mine = v.turn === ctx.you;
    var myTurn = mine && (v.phase === 'draw' || v.phase === 'discard');
    var next = v.phase + '|' + v.turn + '|' + (v.hand || []).length;
    if (next !== sig) { sig = next; sel = sel.filter(function (id) { return (v.hand || []).some(function (c) { return c.id === id; }); }); }

    root.innerHTML = '';
    var wrap = mk('div', 'kn-wrap');

    /* ---- opponents ---- */
    var ops = mk('div', 'kn-ops kn-ops' + Math.min(3, (v.names || []).length - 1));
    (v.names || []).forEach(function (nm, i) {
      if (i === ctx.you) return;
      var box = mk('div', 'kn-op' + (v.turn === i ? ' turn' : ''));
      var head = mk('div', 'kn-op-head');
      var who = mk('div', 'kn-op-who');
      who.appendChild(mk('span', 'kn-av', (nm || '?').slice(0, 1).toUpperCase()));
      who.appendChild(mk('span', 'kn-op-name', nm));
      head.appendChild(who);
      var cnt = v.handCounts[i] || 0;
      head.appendChild(mk('span', 'kn-pill', cnt + ' ' + s('cards', lang)));
      box.appendChild(head);
      var backs = mk('div', 'kn-op-backs');
      var shown = Math.min(cnt, 7);
      for (var k = 0; k < shown; k++) backs.appendChild(backEl('sm'));
      box.appendChild(backs);
      var melds = (v.melds && v.melds[i]) || [];
      if (melds.length) {
        var mr = mk('div', 'kn-op-melds');
        melds.forEach(function (meld) {
          var row = mk('div', 'kn-meld');
          meld.forEach(function (c) { row.appendChild(cardEl(c, { cls: 'xs' })); });
          mr.appendChild(row);
        });
        box.appendChild(mr);
      }
      ops.appendChild(box);
    });
    if (ops.childNodes.length) wrap.appendChild(ops);

    /* ---- the middle: stock and open pile ---- */
    var mid = mk('div', 'kn-mid');

    var stock = mk(myTurn && v.phase === 'draw' && v.stockCount > 0 ? 'button' : 'div', 'kn-pile kn-stock');
    stock.setAttribute('data-act', 'draw-stock');
    if (stock.tagName === 'BUTTON') stock.type = 'button';
    var stockLive = myTurn && v.phase === 'draw' && v.stockCount > 0;
    stock.classList.toggle('live', !!stockLive);
    stock.disabled = !stockLive;
    var stockCards = mk('div', 'kn-pile-cards');
    if (v.stockCount > 0) {
      stockCards.appendChild(backEl('sm'));
      if (v.stockCount > 3) stockCards.appendChild(backEl('sm'));
    } else {
      stockCards.appendChild(mk('div', 'kn-empty', '—'));
    }
    stock.appendChild(stockCards);
    stock.appendChild(mk('span', 'kn-pile-lbl', s('stock', lang)));
    stock.appendChild(mk('span', 'kn-pile-n', String(v.stockCount || 0)));
    if (stockLive) stock.addEventListener('click', function () { ctx.send({ t: 'konkan_draw', from: 'stock' }); });
    mid.appendChild(stock);

    var takeLive = myTurn && v.phase === 'draw' && !!v.discardTop;
    var pile = mk(takeLive ? 'button' : 'div', 'kn-pile kn-open' + (takeLive ? ' live' : ''));
    pile.setAttribute('data-act', 'draw-discard');
    if (pile.tagName === 'BUTTON') pile.type = 'button';
    pile.disabled = !takeLive;
    var pc = mk('div', 'kn-pile-cards');
    if (v.discardTop) {
      var topCard = cardEl(v.discardTop, { cls: 'sm' + (v.lastAction && v.lastAction.kind === 'discard' ? ' kn-new' : '') });
      pc.appendChild(topCard);
    } else {
      pc.appendChild(mk('div', 'kn-empty', '—'));
    }
    pile.appendChild(pc);
    pile.appendChild(mk('span', 'kn-pile-lbl', s('discard', lang)));
    if (takeLive) pile.addEventListener('click', function () { ctx.send({ t: 'konkan_draw', from: 'discard' }); });
    mid.appendChild(pile);

    wrap.appendChild(mid);

    /* ---- your melds ---- */
    var myMelds = (v.melds && v.melds[ctx.you]) || [];
    if (myMelds.length) {
      var mineBox = mk('div', 'kn-mine');
      mineBox.appendChild(mk('span', 'kn-side-lbl', s('melds', lang)));
      var mrows = mk('div', 'kn-melds');
      myMelds.forEach(function (meld) {
        var row = mk('div', 'kn-meld');
        meld.forEach(function (c) { row.appendChild(cardEl(c, { cls: 'xs' })); });
        mrows.appendChild(row);
      });
      mineBox.appendChild(mrows);
      wrap.appendChild(mineBox);
    }

    /* ---- your hand ---- */
    var handBox = mk('div', 'kn-handbox');
    var hh = mk('div', 'kn-hand-head');
    hh.appendChild(mk('span', 'kn-side-lbl', s('yourHand', lang)));
    var stats = mk('div', 'kn-hand-stats');
    stats.appendChild(mk('span', 'kn-pill', (v.hand || []).length + ' ' + s('cards', lang)));
    stats.appendChild(mk('span', 'kn-pill gold', handValue(v.hand) + ' ' + s('points', lang)));
    hh.appendChild(stats);
    handBox.appendChild(hh);

    var hand = mk('div', 'kn-hand' + ((v.hand || []).length >= 9 ? ' dense' : ''));
    (v.hand || []).forEach(function (c) {
      var node = cardEl(c, { button: true, selected: sel.indexOf(c.id) >= 0 });
      node.disabled = !myTurn;
      if (myTurn) {
        node.addEventListener('click', function () {
          var i = sel.indexOf(c.id);
          if (i >= 0) sel.splice(i, 1); else sel.push(c.id);
          render(ctx);
        });
      }
      hand.appendChild(node);
    });
    handBox.appendChild(hand);
    wrap.appendChild(handBox);

    /* ---- actions ---- */
    var acts = mk('div', 'kn-acts');
    if (myTurn) {
      var picked = (v.hand || []).filter(function (c) { return sel.indexOf(c.id) >= 0; });
      var canMeld = picked.length >= 3 && isMeld(picked);
      var canDiscard = picked.length === 1;
      if (v.phase === 'draw') {
        acts.appendChild(mk('span', 'kn-hint', s('drawHint', lang)));
      } else {
        var meldBtn = mk('button', 'btn gold sm', s('meld', lang));
        meldBtn.type = 'button';
        meldBtn.disabled = !canMeld;
        meldBtn.addEventListener('click', function () {
          var ids = sel.slice();
          sel = [];
          ctx.send({ t: 'konkan_meld', cards: ids });
        });
        acts.appendChild(meldBtn);

        var discBtn = mk('button', 'btn green sm', s('discardBtn', lang));
        discBtn.type = 'button';
        discBtn.disabled = !canDiscard;
        discBtn.addEventListener('click', function () {
          var id = sel[0];
          sel = [];
          ctx.send({ t: 'konkan_discard', card: id });
        });
        acts.appendChild(discBtn);

        if (v.canClose) {
          var closeBtn = mk('button', 'btn gold sm', s('close', lang));
          closeBtn.type = 'button';
          closeBtn.addEventListener('click', function () {
            sel = [];
            ctx.send({ t: 'konkan_close' });
          });
          acts.appendChild(closeBtn);
        }
        if (sel.length) {
          var clr = mk('button', 'btn ghost sm', s('clear', lang));
          clr.type = 'button';
          clr.addEventListener('click', function () { sel = []; render(ctx); });
          acts.appendChild(clr);
          acts.appendChild(mk('span', 'kn-hint' + (picked.length >= 3 && !canMeld ? ' bad' : ''),
            canMeld ? '' : (picked.length === 1 ? s('pickToDiscard', lang) : s('pickToMeld', lang))));
        }
      }
    } else {
      acts.appendChild(mk('span', 'kn-hint', s('turnOf', lang) + ' ' + (v.names[v.turn] || '')));
    }
    wrap.appendChild(acts);

    root.appendChild(wrap);
  }

  window.KonkanUI = { render: render };
})();
