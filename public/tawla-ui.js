/* ============================================================
   طاولة ٣١ — the board on screen. Reads the per-seat view the server
   sends, draws it, and sends tawla_roll / tawla_move back.

   The board is laid out like a real tawla: a wooden frame, a felt
   inset, two halves of six points each, the bar down the middle and
   an off tray at each end. Everything is sized from the board box so
   it fills whatever space the screen gives it.
   ============================================================ */
(function () {
  'use strict';

  var L = {
    roll: ['ارمي الزهر', 'Roll the dice'],
    yourTurn: ['دورك', 'Your turn'],
    theirTurn: ['دور الخصم', 'Opponent'],
    bar: ['البار', 'Bar'],
    off: ['برّه', 'Off'],
    pips: ['عدّة', 'Pips'],
    score: ['النقط', 'Score'],
    to: ['لحد', 'to'],
    gammon: ['مارس', 'Gammon'],
    backgammon: ['مارس مقفول', 'Backgammon'],
    single: ['كسب الدور', 'Won the game'],
    nextRound: ['الجولة اللي بعدها', 'Next game'],
    newMatch: ['ماتش جديد', 'New match'],
    waiting: ['مستنيين باقي اللاعبين', 'Waiting for the others'],
    youWon: ['كسبت', 'You won'],
    theyWon: ['كسب', 'won'],
    hint: ['دوس على قشاط مضيء وحرّكه للخانة الخضراء', 'Tap a lit checker, then a green point'],
    noMoves: ['مفيش حركة — الدور اتنقل', 'No moves - turn passed'],
    round: ['جولة', 'Game']
  };
  function s(key, lang) { var v = L[key]; return v ? (lang === 'en' ? v[1] : v[0]) : key; }

  var root = null;
  var sel = null;
  var lastCtx = null;
  var rzTimer = null;

  function mk(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined && txt !== null) e.textContent = txt;
    return e;
  }

  /* bottom row is points 11..0 left to right, top row is points
     12..23; the two rows are cut in half so the bar can sit between
     them, which is what makes it read as a board and not a grid */
  var BOTTOM = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];
  var TOP = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];
  var OFF_TOTAL = 15;

  function cnt(board, i, seat) {
    var v = board[i] || 0;
    return seat === 0 ? (v > 0 ? v : 0) : (v < 0 ? -v : 0);
  }
  function owner(board, i) {
    var v = board[i] || 0;
    if (v > 0) return 0;
    if (v < 0) return 1;
    return -1;
  }

  /* a die with real pips instead of a digit */
  function dieEl(v) {
    var d = mk('span', 'tw-die' + (v ? '' : ' idle'));
    d.setAttribute('data-v', String(v || 0));
    for (var i = 0; i < 9; i++) d.appendChild(mk('i', 'dp'));
    return d;
  }

  function pointCell(view, i, you, ctx, row) {
    var o = owner(view.board, i);
    var n = o < 0 ? 0 : cnt(view.board, i, o);
    var cell = mk('button', 'tw-pt ' + row + (o === you ? ' mine' : (o >= 0 ? ' theirs' : '')));
    cell.type = 'button';
    cell.setAttribute('data-point', String(i));
    var tri = mk('span', 'tw-tri');
    cell.appendChild(tri);
    cell.appendChild(mk('span', 'tw-idx', String(i)));
    var stack = mk('span', 'tw-stack');
    var shown = Math.min(n, 5);
    for (var k = 0; k < shown; k++) {
      var ch = mk('span', 'tw-chk' + (o === 0 ? ' w' : ' b'));
      if (n > 5 && k === shown - 1) ch.setAttribute('data-more', String(n));
      stack.appendChild(ch);
    }
    if (n > 5) stack.appendChild(mk('span', 'tw-num', String(n)));
    cell.appendChild(stack);
    if (n && o === you && view.phase === 'playing' && view.turn === you && view.legal.length) {
      var from = String(i);
      var can = view.legal.some(function (m) { return String(m.from) === from; });
      if (can) {
        cell.classList.add('can');
        cell.addEventListener('click', function () {
          sel = (sel === from) ? null : from;
          ctx.render();
        });
      }
    }
    if (sel !== null) {
      var isDest = view.legal.some(function (m) { return String(m.from) === sel && String(m.to) === String(i); });
      if (isDest) {
        cell.classList.add('dest');
        cell.addEventListener('click', function () {
          ctx.send({ t: 'tawla_move', from: sel, to: i });
          sel = null;
        });
      }
    }
    return cell;
  }

  function offTray(view, seat, you, ctx) {
    var tray = mk('div', 'tw-off' + (seat === you ? ' mine' : ' theirs'));
    var n = view.off[seat] || 0;
    tray.appendChild(mk('span', 'tw-off-n', n + '/' + OFF_TOTAL));
    tray.appendChild(mk('span', 'tw-off-lbl', s('off', ctx.lang)));
    if (sel !== null) {
      var isDest = ctx.view.legal.some(function (m) { return String(m.from) === sel && m.to === 'off'; });
      if (isDest) {
        tray.classList.add('dest');
        tray.addEventListener('click', function () {
          ctx.send({ t: 'tawla_move', from: sel, to: 'off' });
          sel = null;
        });
      }
    }
    return tray;
  }

  /* digits read left to right even inside an Arabic sentence */
  function numEl(text) {
    var sp = mk('span', 'ov-num', text);
    sp.setAttribute('dir', 'ltr');
    return sp;
  }

  function sideBlock(name, view, seat, you, lang) {
    var on = view.phase === 'playing' && view.turn === seat;
    var box = mk('div', 'tw-side' + (seat === you ? ' you' : ' them') + (on ? ' on' : ''));
    box.appendChild(mk('span', 'tw-side-name', name || ''));
    /* the points already live in the player card and the score bar, so this
       row carries only the pips left next to the dice */
    var meta = (view.pips ? view.pips[seat] : 0) + ' ' + s('pips', lang);
    box.appendChild(mk('span', 'tw-side-meta', meta));
    return box;
  }

  function render(ctx) {
    root = document.getElementById('game-table');
    if (!root) return;
    var view = ctx.view;
    if (!view) return;
    lastCtx = ctx;
    var lang = ctx.lang;
    var you = ctx.you;
    var them = 1 - you;
    root.innerHTML = '';

    var wrap = mk('div', 'tw-wrap');

    /* ---- hud: who is where, the pips, and the dice ---- */
    var hud = mk('div', 'tw-hud');
    hud.appendChild(sideBlock(view.names[you], view, you, you, lang));
    var dbox = mk('div', 'tw-dice-box');
    if (view.rolled || (view.dice && view.dice.length)) {
      dbox.appendChild(dieEl(view.d1 || 0));
      dbox.appendChild(dieEl(view.d2 || 0));
      if (view.dice && view.dice.length) dbox.appendChild(mk('span', 'tw-left', '×' + view.dice.length));
    } else {
      dbox.classList.add('empty');
    }
    hud.appendChild(dbox);
    hud.appendChild(sideBlock(view.names[them], view, them, you, lang));
    wrap.appendChild(hud);

    /* ---- the board ---- */
    var frame = mk('div', 'tw-frame');
    var boardEl = mk('div', 'tw-board');

    var orderTop = you === 0 ? TOP.slice() : TOP.slice().reverse();
    var orderBot = you === 0 ? BOTTOM.slice() : BOTTOM.slice().reverse();

    boardEl.appendChild(offTray(view, them, you, ctx));

    var halfA = mk('div', 'tw-half');
    var topA = mk('div', 'tw-quad top');
    orderTop.slice(0, 6).forEach(function (i) { topA.appendChild(pointCell(view, i, you, ctx, 'top')); });
    var botA = mk('div', 'tw-quad bot');
    orderBot.slice(0, 6).forEach(function (i) { botA.appendChild(pointCell(view, i, you, ctx, 'bot')); });
    halfA.appendChild(topA);
    halfA.appendChild(botA);
    boardEl.appendChild(halfA);

    var barMine = view.bar[you] || 0;
    var barTheirs = view.bar[them] || 0;
    var barEl = mk('div', 'tw-bar');
    barEl.appendChild(mk('span', 'tw-bar-n w', String(barMine)));
    barEl.appendChild(mk('span', 'tw-bar-lbl', s('bar', lang)));
    barEl.appendChild(mk('span', 'tw-bar-n b', String(barTheirs)));
    if (barMine > 0 && view.turn === you && view.legal.some(function (m) { return m.from === 'bar'; })) {
      barEl.classList.add('can');
      barEl.addEventListener('click', function () { sel = (sel === 'bar') ? null : 'bar'; ctx.render(); });
    }
    boardEl.appendChild(barEl);

    var halfB = mk('div', 'tw-half');
    var topB = mk('div', 'tw-quad top');
    orderTop.slice(6).forEach(function (i) { topB.appendChild(pointCell(view, i, you, ctx, 'top')); });
    var botB = mk('div', 'tw-quad bot');
    orderBot.slice(6).forEach(function (i) { botB.appendChild(pointCell(view, i, you, ctx, 'bot')); });
    halfB.appendChild(topB);
    halfB.appendChild(botB);
    boardEl.appendChild(halfB);

    boardEl.appendChild(offTray(view, you, you, ctx));

    frame.appendChild(boardEl);
    wrap.appendChild(frame);

    /* ---- one obvious action ---- */
    var act = mk('div', 'tw-actions');
    var hint = mk('div', 'tw-hint');
    if (view.phase === 'playing') {
      if (view.turn !== you) hint.textContent = s('theirTurn', lang);
      else if (!view.rolled) hint.textContent = s('yourTurn', lang);
      else if (!view.legal.length) hint.textContent = s('noMoves', lang);
      else hint.textContent = s('hint', lang);
    } else if (view.phase === 'waiting') {
      hint.textContent = s('waiting', lang);
    }
    act.appendChild(hint);
    if (view.phase === 'playing' && view.turn === you && !view.rolled) {
      var rollBtn = mk('button', 'btn primary tw-roll', s('roll', lang));
      rollBtn.type = 'button';
      rollBtn.addEventListener('click', function () { ctx.send({ t: 'tawla_roll' }); });
      act.appendChild(rollBtn);
    } else {
      act.classList.add('idle');
    }
    wrap.appendChild(act);
    root.appendChild(wrap);

    /* end of a game */
    if (view.phase === 'roundEnd' || view.phase === 'matchEnd') {
      var ov = mk('div', 'tw-over');
      var card = mk('div', 'tw-over-card');
      var lg = view.lastGame || { winner: 0, points: 1, type: 'single' };
      var who = lg.winner === you ? s('youWon', lang) : ((view.names[lg.winner] || '') + ' ' + s('theyWon', lang));
      card.appendChild(mk('h3', 'tw-over-t', who));
      var line1 = mk('p', 'tw-over-p');
      line1.appendChild(document.createTextNode(s(lg.type, lang) + ' · ' + lg.points + ' ' + s('score', lang) + ' '));
      line1.appendChild(numEl(view.score[0] + ' - ' + view.score[1]));
      card.appendChild(line1);
      if (view.pips) {
        [you, them].forEach(function (seat) {
          var li = mk('p', 'tw-over-p tw-over-seat');
          li.appendChild(document.createTextNode((view.names[seat] || '') + ' · ' + view.pips[seat] + ' ' + s('pips', lang) + ' · '));
          li.appendChild(numEl(view.score[seat] + '/' + view.target));
          card.appendChild(li);
        });
      }
      if (view.phase === 'matchEnd') {
        card.appendChild(mk('p', 'tw-over-p', s('newMatch', lang)));
        if (ctx.host) {
          var again = mk('button', 'btn primary', s('newMatch', lang));
          again.type = 'button';
          again.addEventListener('click', function () { ctx.send({ t: 'restart' }); });
          card.appendChild(again);
        }
      } else {
        var nx = mk('button', 'btn primary', s('nextRound', lang));
        nx.type = 'button';
        nx.addEventListener('click', function () { ctx.send({ t: 'tawla_next' }); });
        card.appendChild(nx);
      }
      ov.appendChild(card);
      root.appendChild(ov);
    }

    /* size the pieces from the board box, so nothing is fixed in pixels.
       Runs after the end-of-round block is in place, so a shorter board gets
       smaller pieces instead of spilling out of the wood. */
    var bw = boardEl.clientWidth || 640;
    var bh = boardEl.clientHeight || 400;
    var pointW = Math.max(12, (bw - 150) / 12);
    var byHeight = Math.max(10, ((bh - 26) / 6) * 0.92);
    var chk = Math.round(Math.min(34, Math.max(13, pointW * 1.28), byHeight));
    boardEl.style.setProperty('--chk', chk + 'px');
    wrap.style.setProperty('--die', Math.round(Math.min(40, Math.max(24, bw * 0.046))) + 'px');
    wrap.style.setProperty('--offw', Math.round(Math.min(58, Math.max(30, bw * 0.062))) + 'px');
    wrap.style.setProperty('--barw', Math.round(Math.min(30, Math.max(16, bw * 0.032))) + 'px');
  }

  /* the board is sized by the layout, so a resize has to re-measure */
  window.addEventListener('resize', function () {
    clearTimeout(rzTimer);
    rzTimer = setTimeout(function () { if (lastCtx) render(lastCtx); }, 120);
  });

  window.TawlaUI = { render: render, reset: function () { sel = null; } };
})();
