/* ============================================================
   طاولة ٣١ — the board on screen. Reads the per-seat view the server
   sends, draws it, and sends tawla_roll / tawla_move back.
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
    noMoves: ['مفيش حركة — الدور اتنقل', 'No moves - turn passed']
  };
  function s(key, lang) { var v = L[key]; return v ? (lang === 'en' ? v[1] : v[0]) : key; }

  var root = null;
  var sel = null;

  function mk(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined && txt !== null) e.textContent = txt;
    return e;
  }

  /* the flat board: bottom row is points 11..0 left to right,
     top row is points 12..23, so seat 0's home is bottom right */
  var BOTTOM = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];
  var TOP = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];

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

  function pointCell(view, i, you, ctx, row) {
    var o = owner(view.board, i);
    var n = o < 0 ? 0 : cnt(view.board, i, o);
    var cell = mk('button', 'tw-pt' + (o === you ? ' mine' : (o >= 0 ? ' theirs' : '')) + (row === 'top' ? ' top' : ' bot'));
    cell.type = 'button';
    cell.setAttribute('data-point', String(i));
    var tri = mk('span', 'tw-tri');
    cell.appendChild(tri);
    var stack = mk('span', 'tw-stack');
    var shown = Math.min(n, 5);
    for (var k = 0; k < shown; k++) {
      var ch = mk('span', 'tw-chk' + (o === 0 ? ' w' : ' b'));
      if (n > 5 && k === shown - 1) ch.setAttribute('data-more', String(n));
      stack.appendChild(ch);
    }
    if (n > 5) {
      var badge = mk('span', 'tw-num', String(n));
      stack.appendChild(badge);
    }
    cell.appendChild(stack);
    if (n && o === you && ctx.view.phase === 'playing' && ctx.view.turn === you && ctx.view.legal.length) {
      var from = String(i);
      var can = ctx.view.legal.some(function (m) { return String(m.from) === from; });
      if (can) {
        cell.classList.add('can');
        cell.addEventListener('click', function () {
          sel = (sel === from) ? null : from;
          ctx.render();
        });
      }
    }
    if (sel !== null) {
      var isDest = ctx.view.legal.some(function (m) { return String(m.from) === sel && String(m.to) === String(i); });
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
    var tray = mk('div', 'tw-off' + (seat === 0 ? ' w' : ' b'));
    var n = view.off[seat] || 0;
    var label = mk('span', 'tw-off-n', String(n));
    tray.appendChild(label);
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

  function render(ctx) {
    root = document.getElementById('game-table');
    if (!root) return;
    var view = ctx.view;
    if (!view) return;
    root.innerHTML = '';
    var wrap = mk('div', 'tw-wrap');

    /* score strip */
    var head = mk('div', 'tw-head');
    var youName = (view.names[ctx.you] || '') + ' ' + view.score[ctx.you];
    var opName = (view.names[1 - ctx.you] || '') + ' ' + view.score[1 - ctx.you];
    head.appendChild(mk('span', 'tw-who' + (view.turn === ctx.you ? ' on' : ''), youName));
    head.appendChild(mk('span', 'tw-vs', s('score', ctx.lang) + ' · ' + s('to', ctx.lang) + ' ' + view.target));
    head.appendChild(mk('span', 'tw-who' + (view.turn !== ctx.you ? ' on' : ''), opName));
    wrap.appendChild(head);

    /* the two rows of points, top row is the opponent's half */
    var boardEl = mk('div', 'tw-board');
    var topRow = mk('div', 'tw-row top');
    var orderTop = ctx.you === 0 ? TOP.slice() : TOP.slice().reverse();
    orderTop.forEach(function (i) { topRow.appendChild(pointCell(view, i, ctx.you, ctx, 'top')); });
    boardEl.appendChild(topRow);

    var mid = mk('div', 'tw-mid');
    var barW = mk('div', 'tw-bar' + (cnt(view.bar, 0, ctx.you) || cnt(view.bar, 0, 1 - ctx.you) ? ' has' : ''));
    var barMine = view.bar[ctx.you] || 0;
    var barTheirs = view.bar[1 - ctx.you] || 0;
    barW.appendChild(mk('span', 'tw-bar-n w', String(barMine)));
    barW.appendChild(mk('span', 'tw-bar-lbl', s('bar', ctx.lang)));
    barW.appendChild(mk('span', 'tw-bar-n b', String(barTheirs)));
    if (barMine > 0 && view.turn === ctx.you && view.legal.some(function (m) { return m.from === 'bar'; })) {
      barW.classList.add('can');
      barW.addEventListener('click', function () { sel = (sel === 'bar') ? null : 'bar'; ctx.render(); });
    }
    mid.appendChild(offTray(view, 1 - ctx.you, ctx.you, ctx));
    mid.appendChild(barW);
    mid.appendChild(offTray(view, ctx.you, ctx.you, ctx));
    boardEl.appendChild(mid);

    var botRow = mk('div', 'tw-row bot');
    var orderBot = ctx.you === 0 ? BOTTOM.slice() : BOTTOM.slice().reverse();
    orderBot.forEach(function (i) { botRow.appendChild(pointCell(view, i, ctx.you, ctx, 'bot')); });
    boardEl.appendChild(botRow);
    wrap.appendChild(boardEl);

    /* dice + action */
    var foot = mk('div', 'tw-foot');
    var dice = mk('div', 'tw-dice');
    if (view.rolled || view.dice.length) {
      var d1 = view.d1 || 0, d2 = view.d2 || 0;
      dice.appendChild(mk('span', 'tw-die', d1 ? String(d1) : '·'));
      dice.appendChild(mk('span', 'tw-die', d2 ? String(d2) : '·'));
      if (view.dice.length) dice.appendChild(mk('span', 'tw-left', '×' + view.dice.length));
    } else {
      dice.appendChild(mk('span', 'tw-die idle', '·'));
      dice.appendChild(mk('span', 'tw-die idle', '·'));
    }
    foot.appendChild(dice);

    var hint = mk('div', 'tw-hint');
    if (view.phase === 'playing') {
      if (view.turn !== ctx.you) hint.textContent = s('theirTurn', ctx.lang);
      else if (!view.rolled) hint.textContent = s('yourTurn', ctx.lang);
      else if (!view.legal.length) hint.textContent = s('noMoves', ctx.lang);
      else hint.textContent = s('hint', ctx.lang);
    }
    foot.appendChild(hint);

    if (view.phase === 'playing' && view.turn === ctx.you && !view.rolled) {
      var rollBtn = mk('button', 'btn primary tw-roll', s('roll', ctx.lang));
      rollBtn.type = 'button';
      rollBtn.addEventListener('click', function () { ctx.send({ t: 'tawla_roll' }); });
      foot.appendChild(rollBtn);
    }
    wrap.appendChild(foot);

    root.appendChild(wrap);

    /* end of a game */
    if (view.phase === 'roundEnd' || view.phase === 'matchEnd') {
      var ov = mk('div', 'tw-over');
      var card = mk('div', 'tw-over-card');
      var lg = view.lastGame || { winner: 0, points: 1, type: 'single' };
      var who = lg.winner === ctx.you ? s('youWon', ctx.lang) : ((view.names[lg.winner] || '') + ' ' + s('theyWon', ctx.lang));
      card.appendChild(mk('h3', 'tw-over-t', who));
      card.appendChild(mk('p', 'tw-over-p', s(lg.type, ctx.lang) + ' · ' + lg.points + ' ' + s('score', ctx.lang) + '  (' + view.score[0] + ' - ' + view.score[1] + ')'));
      if (view.phase === 'matchEnd') {
        card.appendChild(mk('p', 'tw-over-p', s('newMatch', ctx.lang)));
        if (ctx.host) {
          var again = mk('button', 'btn primary', s('newMatch', ctx.lang));
          again.type = 'button';
          again.addEventListener('click', function () { ctx.send({ t: 'restart' }); });
          card.appendChild(again);
        }
      } else {
        var nx = mk('button', 'btn primary', s('nextRound', ctx.lang));
        nx.type = 'button';
        nx.addEventListener('click', function () { ctx.send({ t: 'tawla_next' }); });
        card.appendChild(nx);
      }
      ov.appendChild(card);
      root.appendChild(ov);
    }
  }

  window.TawlaUI = { render: render, reset: function () { sel = null; } };
})();
