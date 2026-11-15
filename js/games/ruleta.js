(function () {
  'use strict';
  var C = window.Nitro;
  var h = C.h;
  var U = C.util;

  var RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
  var OUTSIDE = [
    ['rojo', 'rojo', '×2'],
    ['negro', 'negro', '×2'],
    ['par', 'par', '×2'],
    ['impar', 'impar', '×2'],
    ['bajo', '1 a 18', '×2'],
    ['alto', '19 a 36', '×2'],
    ['d1', '1ª docena', '×3'],
    ['d2', '2ª docena', '×3'],
    ['d3', '3ª docena', '×3']
  ];

  function colorClass(n) {
    if (n === 0) return 'verde';
    return RED.indexOf(n) >= 0 ? 'rojo' : 'negro';
  }

  function colorName(n) {
    if (n === 0) return 'verde';
    return RED.indexOf(n) >= 0 ? 'rojo' : 'negro';
  }

  function labelFor(bet) {
    if (bet.type === 'pleno') return 'pleno al ' + bet.num;
    for (var i = 0; i < OUTSIDE.length; i++) {
      if (OUTSIDE[i][0] === bet.type) return OUTSIDE[i][1];
    }
    return bet.type;
  }

  function multOf(type) {
    if (type === 'pleno') return 36;
    if (type === 'd1' || type === 'd2' || type === 'd3') return 3;
    return 2;
  }

  function wins(n, bet) {
    if (bet.type === 'pleno') return n === bet.num;
    if (n === 0) return false;
    if (bet.type === 'rojo') return RED.indexOf(n) >= 0;
    if (bet.type === 'negro') return RED.indexOf(n) < 0;
    if (bet.type === 'par') return n % 2 === 0;
    if (bet.type === 'impar') return n % 2 === 1;
    if (bet.type === 'bajo') return n <= 18;
    if (bet.type === 'alto') return n >= 19;
    if (bet.type === 'd1') return n <= 12;
    if (bet.type === 'd2') return n >= 13 && n <= 24;
    if (bet.type === 'd3') return n >= 25;
    return false;
  }

  function wheelBg() {
    var stops = [];
    var step = 360 / 37;
    for (var i = 0; i <= 36; i++) {
      var col = i === 0 ? '#1f9d55' : (RED.indexOf(i) >= 0 ? '#b83232' : '#14181f');
      stops.push(col + ' ' + (i * step).toFixed(2) + 'deg ' + ((i + 1) * step).toFixed(2) + 'deg');
    }
    return 'conic-gradient(' + stops.join(',') + ')';
  }

  function spin(ctx, stake, panel, bet) {
    var taken = C.casino.take(stake);
    if (!taken.ok) {
      panel.fail('no tienes suficientes anillos');
      return;
    }

    ctx.root.innerHTML = '';
    var result = U.rand(0, 36);
    var resultEl = h('div', { class: 'roulette-result', text: '?' });
    var wheel = h('div', { class: 'roulette-wheel', style: { background: wheelBg() } });
    var note = h('p', { class: 'g-msg casino-msg', text: 'girando…' });
    var betLabel = labelFor(bet);
    var mult = multOf(bet.type);

    var stage = h('div', { class: 'g-wrap casino-game' },
      h('div', { class: 'casino-table roulette-table' },
        h('div', { class: 'bj-top' },
          h('span', { class: 'casino-kicker', text: 'ruleta europea' }),
          h('span', { class: 'chip gold', text: 'apuesta ' + stake + ' ◎' })
        ),
        h('div', { class: 'roulette-wheel-wrap' },
          h('div', { class: 'roulette-pointer' }),
          wheel,
          resultEl
        ),
        h('p', { class: 'roulette-bet-label', text: betLabel + ' · paga ' + mult + 'x' }),
        note
      )
    );
    ctx.root.appendChild(stage);
    ctx.status('apuesta: ' + stake + ' ◎');
    ctx.score('◎ ' + C.casino.balance());
    ctx.sfx('spin');
    wheel.classList.add('spinning');

    var ticker = ctx.every(80, function () {
      var r = U.rand(0, 36);
      resultEl.textContent = String(r);
      resultEl.className = 'roulette-result ' + colorClass(r);
    });

    ctx.after(1150, function () {
      ticker();
      wheel.classList.remove('spinning');
      resultEl.textContent = String(result);
      resultEl.className = 'roulette-result ' + colorClass(result) + ' g-pop';
      ctx.sfx('pop');

      var win = wins(result, bet);
      var payout = win ? Math.round(stake * mult) : 0;
      note.textContent = win ? '¡acertaste!' : 'esta vez no entró';

      ctx.after(750, function () {
        C.casino.finish(ctx, {
          stake: stake,
          payout: payout,
          title: 'salió el ' + result + ' · ' + colorName(result),
          msg: 'tu apuesta a ' + betLabel + (win ? ' acertó' : ' no entró')
        });
      });
    });
  }

  C.register({
    id: 'ruleta',
    name: 'Ruleta',
    desc: 'Elige color, paridad, docena o un número exacto. La bola decide.',
    tag: 'casino',
    color: '#ff5a5f',
    unit: '◎',
    fmt: function (b) { return C.casino.fmt(b) + ' ◎'; },
    icon: ['..####..', '.#.##.#.', '##.##.##', '.#.##.#.', '.#.##.#.', '##.##.##', '.#.##.#.', '..####..'],
    how: 'Apuesta a rojo, negro, par, impar, bajo, alto o una docena. También puedes ir a un número exacto.\nLa ruleta europea tiene 37 casillas: del 0 al 36. El 0 es verde y hace perder las apuestas exteriores.\nLos pagos van de ×2 a ×36 según el riesgo.',
    start: function (ctx) {
      var bet = { type: 'rojo', num: null };
      var numBtns = [];
      var outBtns = {};
      var pickNote = h('p', { class: 'roulette-pick' });
      var numGrid = h('div', { class: 'roulette-grid' });
      var outside = h('div', { class: 'roulette-outside' });

      function paintSelection() {
        numBtns.forEach(function (b) {
          b.classList.toggle('on', bet.type === 'pleno' && bet.num === b._num);
        });
        Object.keys(outBtns).forEach(function (k) {
          outBtns[k].classList.toggle('on', bet.type === k);
        });
        pickNote.textContent = 'apuesta: ' + labelFor(bet) + ' · paga ' + multOf(bet.type) + 'x';
      }

      function choose(type, num) {
        bet.type = type;
        bet.num = num == null ? null : num;
        C.audio.play('tick');
        paintSelection();
      }

      for (var n = 0; n <= 36; n++) {
        (function (num) {
          var b = h('button', {
            class: 'rnum ' + colorClass(num) + (num === 0 ? ' zero' : ''),
            type: 'button',
            text: String(num),
            onclick: function () { choose('pleno', num); }
          });
          b._num = num;
          numBtns.push(b);
          numGrid.appendChild(b);
        })(n);
      }

      OUTSIDE.forEach(function (o) {
        var b = h('button', { class: 'rbet', type: 'button' },
          h('b', { text: o[1] }),
          h('small', { text: o[2] })
        );
        b.addEventListener('click', function () { choose(o[0]); });
        outBtns[o[0]] = b;
        outside.appendChild(b);
      });

      var board = h('div', { class: 'roulette-board' },
        pickNote,
        numGrid,
        outside
      );

      var panel = C.casino.betPanel(ctx, {
        title: 'ruleta',
        sub: 'elige una apuesta y gira. el 0 es verde y se lleva las apuestas exteriores.',
        label: 'girar',
        extra: board,
        onBet: function (amount, p) { spin(ctx, amount, p, bet); }
      });

      ctx.root.appendChild(panel.el);
      paintSelection();
      ctx.status('apuesta mínima ' + C.casino.MIN + ' ◎');
      ctx.score('◎ ' + C.casino.balance());
    }
  });
})();
