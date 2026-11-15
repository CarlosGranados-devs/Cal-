(function () {
  'use strict';
  var C = window.Nitro;
  var h = C.h;
  var S = C.store;

  var MIN = 5;
  var MAX = 500;
  var CHIPS = [5, 10, 25, 50, 100, 250];

  function stats() {
    var d = S.get();
    if (!d.casino || typeof d.casino !== 'object') {
      d.casino = { wagered: 0, payout: 0, profit: 0, best: 0, plays: 0 };
      S.save();
    }
    return d.casino;
  }

  function balance() {
    return S.get().rings;
  }

  function take(n) {
    n = Math.round(n || 0);
    var r = S.spendRings(n);
    if (!r.ok) return r;
    var c = stats();
    c.wagered += n;
    c.plays += 1;
    S.save();
    return { ok: true, rings: r.rings, stake: n };
  }

  function settle(stake, payout) {
    stake = Math.max(0, Math.round(stake || 0));
    payout = Math.max(0, Math.round(payout || 0));
    var d = S.get();
    var c = stats();
    var net = payout - stake;
    c.payout += payout;
    c.profit += net;
    if (net > c.best) c.best = net;
    if (payout > 0) d.rings += payout;
    if (net > 0) d.ringsTotal += net;
    S.save();
    return { net: net, rings: d.rings };
  }

  function fmt(n) {
    n = Math.round(n || 0);
    return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
  }

  function wallet() {
    return h('span', { class: 'chip gold casino-wallet-chip', text: '◎ ' + balance() + ' anillos' });
  }

  function finish(ctx, o) {
    var res = settle(o.stake, o.payout);
    var net = res.net;
    var txt = fmt(net) + ' ◎';
    ctx.finish({
      noRings: true,
      win: net >= 0,
      score: net > 0 ? net : null,
      scoreText: o.scoreText || txt,
      title: o.title || (net > 0 ? '¡ganaste!' : net < 0 ? 'perdiste' : 'empate'),
      msg: (o.msg ? o.msg + ' · ' : '') + 'apuesta ' + o.stake + ' ◎ · ' + txt,
      ringDelta: net
    });
    return net;
  }

  function betPanel(ctx, opts) {
    opts = opts || {};
    var min = opts.min || MIN;
    var max = opts.max || MAX;
    var bal = balance();
    var amount = opts.amount != null ? opts.amount : Math.min(Math.max(min, 25), Math.max(min, Math.min(max, bal)));
    var locked = false;

    var input = h('input', {
      class: 'g-input casino-amount-input',
      type: 'number',
      inputmode: 'numeric',
      min: String(min),
      max: String(max),
      step: '5',
      value: String(amount),
      'aria-label': 'cantidad a apostar'
    });
    var walletEl = h('div', { class: 'casino-wallet' });
    var chipsEl = h('div', { class: 'casino-chips' });
    var quickEl = h('div', { class: 'casino-quick' });
    var msg = h('p', { class: 'g-msg casino-msg' });
    var go = h('button', { class: 'g-btn casino-go', type: 'button' });

    function clamp(n) {
      n = Math.round(n || 0);
      if (!isFinite(n) || n < min) n = min;
      if (n > max) n = max;
      return n;
    }

    function fail(t) {
      C.audio.play('bad');
      msg.textContent = t;
      go.classList.remove('g-shake');
      void go.offsetWidth;
      go.classList.add('g-shake');
      ctx.vibrate(20);
    }

    function paint() {
      var bal = balance();
      walletEl.innerHTML = '';
      walletEl.appendChild(wallet());

      chipsEl.innerHTML = '';
      CHIPS.forEach(function (v) {
        var b = h('button', {
          class: 'casino-chip chip-' + v + (v === amount ? ' on' : ''),
          type: 'button',
          'aria-label': 'apostar ' + v + ' anillos',
          text: String(v),
          onclick: function () {
            if (locked) return;
            C.audio.play('tick');
            setAmount(v);
          }
        });
        if (v > max || v > bal || locked) b.disabled = true;
        chipsEl.appendChild(b);
      });

      quickEl.innerHTML = '';
      [['mitad', function () { setAmount(Math.floor(amount / 2)); }],
       ['doble', function () { setAmount(amount * 2); }],
       ['máx', function () { setAmount(Math.min(max, balance())); }]].forEach(function (q) {
        quickEl.appendChild(h('button', {
          class: 'casino-quick-btn',
          type: 'button',
          text: q[0],
          disabled: locked,
          onclick: function () {
            if (locked) return;
            C.audio.play('tick');
            q[1]();
          }
        }));
      });

      var poor = bal < min;
      go.disabled = locked || poor;
      go.textContent = poor ? 'sin anillos suficientes' : (opts.label || 'apostar') + ' ' + amount + ' ◎';
      input.disabled = locked;
      if (poor) msg.textContent = 'necesitas al menos ' + min + ' ◎. juega otros minijuegos para ganar anillos.';
    }

    function setAmount(n) {
      amount = clamp(n);
      input.value = String(amount);
      msg.textContent = '';
      paint();
    }

    input.addEventListener('input', function () {
      amount = clamp(parseInt(input.value, 10) || min);
    });
    input.addEventListener('blur', function () { setAmount(amount); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        go.click();
      }
    });

    go.addEventListener('click', function () {
      if (locked) return;
      var v = clamp(parseInt(input.value, 10) || amount);
      if (v < min) { fail('la apuesta mínima es ' + min + ' ◎'); return; }
      if (v > max) { fail('la apuesta máxima es ' + max + ' ◎'); return; }
      if (v > balance()) { fail('te faltan ' + (v - balance()) + ' anillos'); return; }
      amount = v;
      msg.textContent = '';
      if (opts.onBet) opts.onBet(amount, panel);
    });

    var panel = {
      el: null,
      amount: function () { return amount; },
      setAmount: setAmount,
      refresh: paint,
      lock: function (t) {
        locked = true;
        if (t) msg.textContent = t;
        paint();
      },
      unlock: function () {
        locked = false;
        msg.textContent = '';
        paint();
      },
      fail: fail,
      message: function (t) { msg.textContent = t || ''; }
    };

    var head = h('div', { class: 'casino-head' },
      h('div', { class: 'casino-head-text' },
        h('span', { class: 'casino-kicker', text: opts.kicker || 'mesa de nitro' }),
        h('b', { class: 'casino-title', text: opts.title || 'haz tu apuesta' })
      ),
      walletEl
    );

    var amountRow = h('div', { class: 'casino-amount-row' },
      h('label', { class: 'casino-label', text: 'apuesta' }),
      h('div', { class: 'casino-amount-box' }, input, h('span', { class: 'casino-unit', text: '◎' }))
    );

    panel.el = h('div', { class: 'casino-panel' },
      head,
      opts.sub ? h('p', { class: 'casino-sub', text: opts.sub }) : null,
      amountRow,
      chipsEl,
      quickEl,
      opts.extra || null,
      msg,
      go
    );

    paint();
    return panel;
  }

  C.casino = {
    MIN: MIN,
    MAX: MAX,
    CHIPS: CHIPS,
    balance: balance,
    take: take,
    settle: settle,
    finish: finish,
    fmt: fmt,
    wallet: wallet,
    betPanel: betPanel,
    stats: stats
  };
})();
