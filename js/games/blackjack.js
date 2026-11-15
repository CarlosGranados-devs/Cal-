(function () {
  'use strict';
  var C = window.Nitro;
  var h = C.h;
  var U = C.util;

  var SUITS = [
    { s: '♠', red: false },
    { s: '♥', red: true },
    { s: '♦', red: true },
    { s: '♣', red: false }
  ];
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  function makeDeck() {
    var deck = [];
    SUITS.forEach(function (su) {
      RANKS.forEach(function (r) { deck.push({ r: r, s: su.s, red: su.red }); });
    });
    return U.shuffle(deck);
  }

  function value(card) {
    if (card.r === 'A') return 11;
    if (card.r === 'J' || card.r === 'Q' || card.r === 'K') return 10;
    return parseInt(card.r, 10);
  }

  function total(hand) {
    var t = 0;
    var aces = 0;
    hand.forEach(function (c) {
      t += value(c);
      if (c.r === 'A') aces++;
    });
    while (t > 21 && aces > 0) {
      t -= 10;
      aces--;
    }
    return t;
  }

  function cardEl(card, hidden, i) {
    if (hidden) {
      return h('div', { class: 'playing-card back', style: { '--i': i || 0 }, 'aria-label': 'carta oculta' },
        h('span', { class: 'card-back-mark', text: 'N' })
      );
    }
    return h('div', {
      class: 'playing-card' + (card.red ? ' red' : ''),
      style: { '--i': i || 0 },
      'aria-label': card.r + ' de ' + card.s
    },
      h('span', { class: 'card-rank', text: card.r }),
      h('span', { class: 'card-suit', text: card.s }),
      h('span', { class: 'card-rank bottom', text: card.r })
    );
  }

  function begin(ctx, bet, panel) {
    var taken = C.casino.take(bet);
    if (!taken.ok) {
      panel.fail('no tienes suficientes anillos');
      return;
    }

    ctx.root.innerHTML = '';
    var deck = makeDeck();
    var player = [deck.pop(), deck.pop()];
    var dealer = [deck.pop(), deck.pop()];
    var stake = bet;
    var done = false;

    var dealerCards = h('div', { class: 'hand-cards' });
    var playerCards = h('div', { class: 'hand-cards' });
    var dealerTotal = h('span', { class: 'hand-total' });
    var playerTotal = h('span', { class: 'hand-total' });
    var note = h('p', { class: 'g-msg casino-msg' });
    var betChip = h('span', { class: 'chip gold', text: 'apuesta ' + stake + ' ◎' });

    var hitBtn = h('button', { class: 'g-btn primary', text: 'pedir' });
    var standBtn = h('button', { class: 'g-btn', text: 'plantarse' });
    var dblBtn = h('button', { class: 'g-btn', text: 'doblar' });
    var actions = h('div', { class: 'casino-actions' }, hitBtn, standBtn, dblBtn);

    var table = h('div', { class: 'casino-table blackjack-table' },
      h('div', { class: 'bj-top' },
        h('span', { class: 'casino-kicker', text: 'blackjack · 21' }),
        betChip
      ),
      h('div', { class: 'bj-side' },
        h('span', { class: 'hand-label', text: 'crupier · nitro' }),
        dealerCards,
        dealerTotal
      ),
      h('div', { class: 'bj-divider' }),
      h('div', { class: 'bj-side' },
        h('span', { class: 'hand-label', text: 'tú' }),
        playerCards,
        playerTotal
      ),
      note,
      actions
    );

    ctx.root.appendChild(h('div', { class: 'g-wrap casino-game' }, table));
    ctx.status('apuesta: ' + stake + ' ◎');
    ctx.score('◎ ' + C.casino.balance());

    function render(reveal) {
      dealerCards.innerHTML = '';
      dealer.forEach(function (c, i) { dealerCards.appendChild(cardEl(c, !reveal && i === 1, i)); });
      playerCards.innerHTML = '';
      player.forEach(function (c, i) { playerCards.appendChild(cardEl(c, false, i)); });

      var pt = total(player);
      var dt = total(dealer);
      playerTotal.textContent = 'total ' + pt + (pt === 21 && player.length === 2 ? ' · blackjack' : '');
      dealerTotal.textContent = reveal ? 'total ' + dt : 'total ' + total([dealer[0]]) + ' + ?';
      ctx.score('◎ ' + C.casino.balance());
    }

    function refreshButtons() {
      hitBtn.disabled = done;
      standBtn.disabled = done;
      dblBtn.disabled = done || player.length !== 2 || C.casino.balance() < stake;
      dblBtn.textContent = player.length === 2 ? 'doblar (+' + stake + ' ◎)' : 'doblar';
    }

    function finishRound(mult, title, msg) {
      if (ctx.isDone()) return;
      var payout = Math.round(stake * mult);
      C.casino.finish(ctx, {
        stake: stake,
        payout: payout,
        title: title,
        msg: msg
      });
    }

    function dealerTurn(natural) {
      if (ctx.isDone()) return;
      done = true;
      refreshButtons();
      render(true);

      if (natural) {
        ctx.after(650, function () {
          if (total(dealer) === 21) finishRound(1, 'empate', 'los dos tienen blackjack');
          else finishRound(2.5, '¡blackjack!', '21 con dos cartas');
        });
        return;
      }

      var step = function () {
        if (ctx.isDone()) return;
        if (total(dealer) < 17) {
          dealer.push(deck.pop());
          render(true);
          ctx.sfx('tick');
          ctx.after(480, step);
          return;
        }
        ctx.after(380, function () {
          var pt = total(player);
          var dt = total(dealer);
          if (pt > 21) finishRound(0, 'te pasaste', 'con ' + pt + ' puntos');
          else if (dt > 21) finishRound(2, '¡el crupier se pasó!', 'con ' + dt + ' puntos');
          else if (pt > dt) finishRound(2, '¡ganaste!', pt + ' contra ' + dt);
          else if (pt === dt) finishRound(1, 'empate', 'los dos con ' + pt);
          else finishRound(0, 'gana el crupier', dt + ' contra ' + pt);
        });
      };
      ctx.after(500, step);
    }

    function hit() {
      if (done || ctx.isDone()) return;
      player.push(deck.pop());
      render(false);
      ctx.sfx('tick');
      var pt = total(player);
      if (pt > 21) {
        done = true;
        refreshButtons();
        render(true);
        note.textContent = 'te pasaste';
        ctx.after(600, function () { finishRound(0, 'te pasaste', 'con ' + pt + ' puntos'); });
      } else if (pt === 21) {
        done = true;
        refreshButtons();
        note.textContent = '21 · te plantas';
        ctx.after(350, function () { dealerTurn(false); });
      } else {
        refreshButtons();
      }
    }

    function stand() {
      if (done || ctx.isDone()) return;
      dealerTurn(false);
    }

    function double() {
      if (done || player.length !== 2 || ctx.isDone()) return;
      var extra = C.casino.take(stake);
      if (!extra.ok) {
        C.audio.play('bad');
        note.textContent = 'te faltan ' + extra.need + ' anillos para doblar';
        return;
      }
      stake += extra.stake;
      betChip.textContent = 'apuesta ' + stake + ' ◎';
      ctx.status('apuesta: ' + stake + ' ◎');
      player.push(deck.pop());
      render(false);
      ctx.sfx('pop');
      var pt = total(player);
      if (pt > 21) {
        done = true;
        refreshButtons();
        render(true);
        note.textContent = 'te pasaste';
        ctx.after(600, function () { finishRound(0, 'te pasaste', 'con ' + pt + ' puntos'); });
        return;
      }
      done = true;
      refreshButtons();
      note.textContent = 'doblada · ' + pt + ' puntos';
      ctx.after(600, function () { dealerTurn(false); });
    }

    hitBtn.addEventListener('click', hit);
    standBtn.addEventListener('click', stand);
    dblBtn.addEventListener('click', double);

    ctx.onKey(function (e) {
      var k = e.key.toLowerCase();
      if (k === 'h') hit();
      else if (k === 's') stand();
      else if (k === 'd') double();
    });

    note.textContent = 'tu turno · H pedir · S plantarse · D doblar';
    render(false);
    refreshButtons();
    ctx.sfx('pop');

    if (total(player) === 21) {
      note.textContent = '¡blackjack natural!';
      done = true;
      refreshButtons();
      ctx.after(650, function () { dealerTurn(true); });
    }
  }

  C.register({
    id: 'blackjack',
    name: 'Blackjack',
    desc: 'Acércate a 21 sin pasarte y gánale al crupier.',
    tag: 'casino',
    color: '#ffcf33',
    unit: '◎',
    fmt: function (b) { return C.casino.fmt(b) + ' ◎'; },
    icon: ['..####..', '.#....#.', '.#.##.#.', '.#.##.#.', '.#....#.', '.#.##.#.', '..####..', '........'],
    how: 'Apuesta tus anillos y recibe dos cartas.\nPide cartas para acercarte a 21 sin pasarte. El crupier se planta en 17.\nGanas el doble de tu apuesta; un blackjack natural paga 3:2.\nTeclas: H pedir · S plantarse · D doblar.',
    start: function (ctx) {
      var panel = C.casino.betPanel(ctx, {
        title: 'blackjack',
        sub: '21 o lo más cerca posible. el crupier se planta en 17. blackjack paga 3:2.',
        label: 'repartir',
        onBet: function (amount, p) { begin(ctx, amount, p); }
      });
      ctx.root.appendChild(panel.el);
      ctx.status('apuesta mínima ' + C.casino.MIN + ' ◎');
      ctx.score('◎ ' + C.casino.balance());
    }
  });
})();
