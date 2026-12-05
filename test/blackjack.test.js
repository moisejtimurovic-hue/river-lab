import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeBlackjack, handValue } from '../public/src/core/blackjack.js';

const move = (result, id) => result.actions.find(action => action.id === id);
const near = (actual, expected, tolerance = 1e-10) => assert.ok(Math.abs(actual - expected) < tolerance,
  `${actual} not within ${tolerance} of ${expected}`);

test('aces are flexible and only the original two cards make a natural', () => {
  assert.deepEqual(handValue([1, 1]), { total: 12, soft: true, bust: false, natural: false });
  assert.deepEqual(handValue([1, 1, 9]), { total: 21, soft: true, bust: false, natural: false });
  assert.deepEqual(handValue([6, 1, 8]), { total: 15, soft: false, bust: false, natural: false });
  assert.deepEqual(handValue([1, 13]), { total: 21, soft: true, bust: false, natural: true });
  assert.deepEqual(handValue([13, 3, 9]), { total: 22, soft: false, bust: true, natural: false });
  assert.throws(() => handValue([14, 10]), /достоинство/);
});

// Published, independent EV fixtures: Michael Shackleford, Blackjack
// Appendix 9 (6ds17r4, 6dh17r4), tables conditioned on no dealer natural.
const published = [
  [{ hand: [6, 5], dealer: 6 }, [-.150826, .341332, .682665], 'double'],
  [{ hand: [6, 5], dealer: 1 }, [-.661883, .147596, .129710], 'hit'],
  [{ hand: [10, 6], dealer: 10 }, [-.540954, -.534676, -1.069351], 'hit'],
  [{ hand: [6, 5], dealer: 1, rules: { hitSoft17: true } }, [-.595078, .108668, .124007], 'double'],
];
for (const [index, [input, returns, best]] of published.entries()) {
  test(`published six-deck EV cross-check ${index + 1}: S17/H17 and A/6/10`, () => {
    const result = analyzeBlackjack(input);
    assert.equal(result.best, best);
    ['stand', 'hit', 'double'].forEach((id, i) => near(move(result, id).ev, returns[i], .000001));
    assert.equal(result.conditional, [1, 10].includes(input.dealer));
  });
}

test('deck count and dealer soft 17 rule actually change results', () => {
  const s17 = analyzeBlackjack({ hand: [10, 8], dealer: 1 });
  const h17 = analyzeBlackjack({ hand: [10, 8], dealer: 1, rules: { hitSoft17: true } });
  const single = analyzeBlackjack({ hand: [10, 8], dealer: 1, rules: { decks: 1 } });
  assert.ok(s17.dealer[0] > h17.dealer[0]);
  near(s17.naturalChance, 95 / 309);
  near(single.naturalChance, 15 / 49);
  assert.notEqual(move(s17, 'stand').ev, move(single, 'stand').ev);
});

test('natural pushes against the dealer’s natural and follows the payout rule', () => {
  const input = { hand: [1, 12], dealer: 1, rules: { decks: 1 } };
  const first = analyzeBlackjack(input), second = analyzeBlackjack({ ...input, rules: { decks: 1, payout: 1.2 } });
  assert.equal(first.best, 'natural');
  assert.equal(first.conditional, false);
  near(first.actions[0].tie, 15 / 49);
  near(first.actions[0].ev, 1.5 * 34 / 49);
  near(second.actions[0].ev, 1.2 * 34 / 49);
});

test('late surrender, disabling Double, and a drawn 21 are honored', () => {
  const result = analyzeBlackjack({ hand: [10, 6], dealer: 10, rules: { surrender: true, double: false } });
  assert.equal(result.best, 'surrender');
  assert.equal(move(result, 'double'), undefined);
  assert.equal(move(result, 'surrender').ev, -.5);
  assert.equal(move(result, 'surrender').loss, 1);
  const drawn = analyzeBlackjack({ hand: [8, 10, 3], dealer: 6, rules: { surrender: true } });
  assert.deepEqual(drawn.actions.map(a => a.id), ['stand']);
  near(drawn.actions[0].ev, 1 - drawn.dealer[4]);
});

test('double uses one extra card and the 2-unit stake', () => {
  const result = analyzeBlackjack({ hand: [6, 10], dealer: 5 });
  // For hard 16 every safe single draw reaches 17–21; the published EV is
  // recomputed from the returned signed probability distribution.
  const double = move(result, 'double');
  near(double.ev, 2 * (double.win - double.loss));
  assert.deepEqual(double.outcomes.map(x => x.net), [-2, 0, 2]);
  assert.equal(double.method, 'exact');
});

test('one split of A,A agrees with the independently published EV and simulated returns', () => {
  const input = { hand: [1, 1], dealer: 6, trials: 180_000, seed: 94 };
  const result = analyzeBlackjack(input);
  const split = move(result, 'split');
  assert.equal(result.best, 'split');
  assert.equal(split.method, 'hybrid');
  assert.equal(split.samples, input.trials);
  assert.ok(split.outcomes.every(({ net }) => Math.abs(net) <= 2));
  near(split.ev, .682366, .000001);
  near(split.simulationEv, split.ev, .016);
  assert.deepEqual(split, move(analyzeBlackjack(input), 'split'));
});

test('one split of 8,8 shares dealer outcome; DAS changes the return', () => {
  const input = { hand: [8, 8], dealer: 6, trials: 100_000, seed: 665 };
  const off = move(analyzeBlackjack({ ...input, rules: { doubleAfterSplit: false } }), 'split');
  const on = move(analyzeBlackjack(input), 'split');
  assert.ok(on.ev > off.ev + .05);
  for (const row of [off, on]) near(row.simulationEv, row.ev, row.samplingMargin * 2);
  assert.ok(on.outcomes.some(({ net }) => Math.abs(net) === 4));
  assert.ok(off.outcomes.every(({ net }) => Math.abs(net) <= 2));
  assert.equal(move(analyzeBlackjack({ ...input, rules: { split: false } }), 'split'), undefined);
  assert.equal(move(analyzeBlackjack({ hand: [12, 13], dealer: 6 }), 'split'), undefined);
});

test('probabilities and payouts are conserved for exact and simulated outcomes', () => {
  const inputs = [
    { hand: [8, 8], dealer: 9 }, { hand: [1, 7], dealer: 10 }, { hand: [10, 8, 10], dealer: 7 },
    { hand: [10, 6], dealer: 1, rules: { surrender: true } }, { hand: [1, 1], dealer: 10, rules: { decks: 2 } },
  ];
  for (const input of inputs) {
    const result = analyzeBlackjack({ ...input, trials: 5000 });
    if (result.dealer) near(result.dealer.reduce((a, p) => a + p, 0), 1);
    for (const row of result.actions) {
      near(row.win + row.tie + row.loss, 1);
      near(row.outcomes.reduce((a, entry) => a + entry.probability, 0), 1);
      near(row.outcomes.reduce((a, entry) => a + entry.net * entry.probability, 0), row.simulationEv ?? row.ev);
    }
  }
});

test('rejects an exhausted rank and a hit after the hand was terminal', () => {
  assert.throws(() => analyzeBlackjack({ hand: [2, 2, 2, 2], dealer: 2, rules: { decks: 1 } }), /недостаточно/);
  assert.throws(() => analyzeBlackjack({ hand: [1, 10, 3], dealer: 2 }), /Нельзя/);
  assert.throws(() => analyzeBlackjack({ hand: [10, 10, 8, 2], dealer: 2 }), /Нельзя/);
  assert.throws(() => analyzeBlackjack({ hand: [8, 8], dealer: 2, rules: { payout: 2 } }), /правила игры/);
});
