(function () {
  'use strict';
  var C = window.Nitro;
  var h = C.h;
  var U = C.util;

  var BETS = {
    bajo: { label: '2 a 6', desc: 'suma baja', mult: 2, test: function (a, b, s) { return s <= 6; } },
    siete: { label: 'siete exacto', desc: 'la suma justa', mult: 5, test: function (a, b, s) { return s === 7; } },
    alto: { label: '8 a 12', desc: 'suma alta', mult: 2, test: function (a, b, s) { return s >= 8; } },
    doble: { label: 'doble', desc: 'los dos iguales', mult: 5, test: function (a, b) { return a === b; } }
  };

  function dieEl() {
    var el = h('div', { class: 'die', 'data-face': '1' });
    for (var i = 0; i < 9; i++) el.appendChild(h('span', { class: 'pip' }));
    return el;
  }

  function setFace(el, n) {
    el.setAttribute('data-face', String(n));
  }

  function roll(ctx, stake, panel, selected) {
    var taken = C.casino.take(stake);
    if (!taken.ok) {
      panel.fail('no tienes suficientes anillos');
      return;
    }

    ctx.root.innerHTML = '';
    var a = U.rand(1, 6);
    var b = U.rand(1, 6);
    var sum = a + b;
    var opt = BETS[selected];
    var d1 = dieEl();
    var d2 = dieEl();
    var sumEl = h('div', { class: 'dice-sum', text: '?' });
    var note = h('p', { class: 'g-msg casino-msg', text: 'rodando…' });

    setFace(d1, U.rand(1, 6));
    setFace(d2, U.rand(1, 6));

    var stage = h('div', { class: 'g-wrap casino-game' },
      h('div', { class: 'casino-table dice-table' },
        h('div', { class: 'bj-top' },
          h('span', { class: 'casino-kicker', text: 'dados de nitro' }),
          h('span', { class: 'chip gold', text: 'apuesta ' + stake + ' ◎' })
        ),
        h('div', { class: 'dice-wrap' }, d1, d2),
        sumEl,
        h('p', { class: 'dice-bet-label', text: opt.label + ' · paga ×' + opt.mult }),
        note
      )
    );
    ctx.root.appendChild(stage);
    ctx.status('apuesta: ' + stake + ' ◎');
    ctx.score('◎ ' + C.casino.balance());
    ctx.sfx('spin');
    d1.classList.add('rolling');
    d2.classList.add('rolling');

    var ticker = ctx.every(70, function () {
      setFace(d1, U.rand(1, 6));
      setFace(d2, U.rand(1, 6));
    });

    ctx.after(900, function () {
      ticker();
      d1.classList.remove('rolling');
      d2.classList.remove('rolling');
      setFace(d1, a);
      setFace(d2, b);
      d1.classList.add('g-pop');
      d2.classList.add('g-pop');
      sumEl.textContent = String(sum);
      sumEl.classList.add('g-pop');
      ctx.sfx('pop');

      var win = opt.test(a, b, sum);
      var payout = win ? Math.round(stake * opt.mult) : 0;
      note.textContent = win ? '¡la apuesta entró!' : 'esta vez no entró';

      ctx.after(700, function () {
        C.casino.finish(ctx, {
          stake: stake,
          payout: payout,
          title: 'salió ' + a + ' + ' + b + ' = ' + sum,
          msg: 'tu apuesta a ' + opt.label + (win ? ' acertó' : ' no entró')
        });
      });
    });
  }

  C.register({
    id: 'dados',
    name: 'Dados',
    desc: 'Adivina si la suma será baja, siete exacto o alta. O apuesta al doble.',
    tag: 'casino',
    color: '#38d9ff',
    unit: '◎',
    fmt: function (b) { return C.casino.fmt(b) + ' ◎'; },
    icon: ['########', '#.#..#.#', '#......#', '#.#..#.#', '#......#', '#.#..#.#', '########', '........'],
    how: 'Se lanzan dos dados y suman sus caras.\nApuesta a que la suma será de 2 a 6, exactamente 7, o de 8 a 12. También puedes apostar a que saldrá un doble.\nCada opción tiene su propio pago: desde ×2 hasta ×5.',
    start: function (ctx) {
      var selected = 'bajo';
      var optsEl = h('div', { class: 'dice-bets' });
      var buttons = {};

      function paint() {
        Object.keys(buttons).forEach(function (k) {
          buttons[k].classList.toggle('on', k === selected);
        });
      }

      Object.keys(BETS).forEach(function (k) {
        var o = BETS[k];
        var b = h('button', { class: 'dice-bet', type: 'button' },
          h('b', { text: o.label }),
          h('small', { text: o.desc + ' · ×' + o.mult })
        );
        b.addEventListener('click', function () {
          selected = k;
          C.audio.play('tick');
          paint();
        });
        buttons[k] = b;
        optsEl.appendChild(b);
      });

      var panel = C.casino.betPanel(ctx, {
        title: 'dados',
        sub: 'elige una apuesta y lanza los dados. dos dados, una sola tirada.',
        label: 'lanzar',
        extra: optsEl,
        onBet: function (amount, p) { roll(ctx, amount, p, selected); }
      });

      ctx.root.appendChild(panel.el);
      paint();
      ctx.status('apuesta mínima ' + C.casino.MIN + ' ◎');
      ctx.score('◎ ' + C.casino.balance());
    }
  });
})();
