(function () {
  'use strict';
  var C = window.Nitro;
  var h = C.h;
  var U = C.util;

  var SYMBOLS = [
    { id: 'ring', ch: '◎', color: '#ffcf33', name: 'anillo', plural: 'anillos', x3: 2, weight: 5 },
    { id: 'heart', ch: '♥', color: '#ff5a5f', name: 'corazón', plural: 'corazones', x3: 3, weight: 5 },
    { id: 'clover', ch: '♣', color: '#7bd957', name: 'trébol', plural: 'tréboles', x3: 4, weight: 4 },
    { id: 'star', ch: '★', color: '#38d9ff', name: 'estrella', plural: 'estrellas', x3: 6, weight: 3 },
    { id: 'gem', ch: '◆', color: '#a78bfa', name: 'gema', plural: 'gemas', x3: 10, weight: 2 },
    { id: 'seven', ch: '7', color: '#ff8a14', name: 'siete', plural: 'sietes', x3: 20, weight: 1 }
  ];

  function pickSymbol() {
    var pool = [];
    SYMBOLS.forEach(function (s) {
      for (var i = 0; i < s.weight; i++) pool.push(s);
    });
    return U.pick(pool);
  }

  function reelEl() {
    return h('div', { class: 'reel' }, h('span', { class: 'slot-symbol', text: '◎' }));
  }

  function setSymbol(reel, sym) {
    var span = reel.firstChild;
    span.textContent = sym.ch;
    span.style.color = sym.color;
    span.setAttribute('data-sym', sym.id);
  }

  function spin(ctx, stake, panel) {
    var taken = C.casino.take(stake);
    if (!taken.ok) {
      panel.fail('no tienes suficientes anillos');
      return;
    }

    ctx.root.innerHTML = '';
    var final = [pickSymbol(), pickSymbol(), pickSymbol()];
    var reels = [reelEl(), reelEl(), reelEl()];
    var note = h('p', { class: 'g-msg casino-msg', text: 'girando…' });
    var pay = h('div', { class: 'slot-pay' });

    SYMBOLS.slice().reverse().forEach(function (s) {
      pay.appendChild(h('span', { class: 'slot-pay-item' },
        h('b', { style: { color: s.color }, text: s.ch }),
        h('small', { text: '×' + s.x3 })
      ));
    });
    pay.appendChild(h('span', { class: 'slot-pay-item' },
      h('b', { text: '2 iguales' }),
      h('small', { text: '×1.5' })
    ));

    var stage = h('div', { class: 'g-wrap casino-game' },
      h('div', { class: 'casino-table slot-table' },
        h('div', { class: 'bj-top' },
          h('span', { class: 'casino-kicker', text: 'tragamonedas de nitro' }),
          h('span', { class: 'chip gold', text: 'apuesta ' + stake + ' ◎' })
        ),
        h('div', { class: 'slot-machine' },
          h('div', { class: 'slot-reels' }, reels),
          h('div', { class: 'slot-line' })
        ),
        note,
        pay
      )
    );
    ctx.root.appendChild(stage);
    ctx.status('apuesta: ' + stake + ' ◎');
    ctx.score('◎ ' + C.casino.balance());
    ctx.sfx('spin');

    reels.forEach(function (reel, i) {
      reel.classList.add('spinning');
      setSymbol(reel, pickSymbol());
      var ticker = ctx.every(55 + i * 12, function () {
        setSymbol(reel, pickSymbol());
      });
      ctx.after(720 + i * 330, function () {
        ticker();
        reel.classList.remove('spinning');
        setSymbol(reel, final[i]);
        reel.classList.add('g-pop');
        ctx.sfx('tick');
      });
    });

    ctx.after(1850, function () {
      var counts = {};
      final.forEach(function (s) { counts[s.id] = (counts[s.id] || 0) + 1; });
      var payout = 0;
      var title;
      var msg;

      if (counts[final[0].id] === 3) {
        payout = Math.round(stake * final[0].x3);
        title = '¡tres ' + final[0].plural + '!';
        msg = 'el rodillo se portó';
      } else {
        var pair = null;
        final.forEach(function (s) {
          if (counts[s.id] === 2 && !pair) pair = s;
        });
        if (pair) {
          payout = Math.round(stake * 1.5);
          title = 'dos ' + pair.plural;
          msg = 'premio menor por pareja';
        } else {
          title = 'no hubo suerte';
          msg = 'los rodillos no coincidieron';
        }
      }

      note.textContent = payout > 0 ? '¡premio!' : 'sin premio';
      ctx.after(550, function () {
        C.casino.finish(ctx, {
          stake: stake,
          payout: payout,
          title: title,
          msg: msg
        });
      });
    });
  }

  C.register({
    id: 'tragamonedas',
    name: 'Tragamonedas',
    desc: 'Tres rodillos, seis símbolos y un premio que puede llegar a ×20.',
    tag: 'casino',
    color: '#a78bfa',
    unit: '◎',
    fmt: function (b) { return C.casino.fmt(b) + ' ◎'; },
    icon: ['########', '#.#..#.#', '#......#', '#.####.#', '#.#..#.#', '#.####.#', '########', '..#..#..'],
    how: 'Alinea tres símbolos iguales para llevarte el premio grande.\nDos símbolos iguales pagan ×1.5. Tres iguales pagan según el símbolo, hasta ×20 con los sietes.\nCada tirada usa tu apuesta y se resuelve al instante.',
    start: function (ctx) {
      var panel = C.casino.betPanel(ctx, {
        title: 'tragamonedas',
        sub: 'tres rodillos. tres iguales pagan el premio grande; dos iguales pagan ×1.5.',
        label: 'girar',
        onBet: function (amount, p) { spin(ctx, amount, p); }
      });
      ctx.root.appendChild(panel.el);
      ctx.status('apuesta mínima ' + C.casino.MIN + ' ◎');
      ctx.score('◎ ' + C.casino.balance());
    }
  });
})();
