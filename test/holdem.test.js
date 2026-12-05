import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardId } from '../public/src/core/cards.js';
import { categoryOf, equity, evaluateHand } from '../public/src/core/holdem.js';
import { randomFrom } from '../public/src/core/random.js';
import { scenarios } from '../public/src/data/scenarios.js';

const cards = string => string.split(' ').map(c => c === '_' ? null : cardId(c));
const score = string => evaluateHand(cards(string));
const near = (actual, wanted, tolerance = 1e-10) => assert.ok(Math.abs(actual - wanted) < tolerance,
  `${actual} not within ${tolerance} of ${wanted}`);
const totalEquity = result => result.players.reduce((p, row) => p + row.equity, 0);

test('all nine categories are ordered correctly', () => {
  const values = [
    'As 3h 6d 9c Qs', 'As Ah 6d 9c Qs', 'As Ah 6d 6c Qs', 'As Ah Ad 9c Qs',
    '2s 3h 4d 5c 6s', '2s 3s 7s Js As', 'As Ah Ad 9c 9s', 'As Ah Ad Ac Qs', '2s 3s 4s 5s 6s',
  ].map(score);
  assert.deepEqual(values.map(categoryOf), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual([...values].sort((a, b) => a - b), values);
});

test('ties, wheel, two triples, three pairs and deep kickers', () => {
  assert.equal(categoryOf(score('As 2h 3d 4s 5c')), 4);
  assert.equal(categoryOf(score('As 2h 3d Qs Kc')), 0);
  assert.ok(score('2s 3h 4d 5c 6s') > score('As 2h 3d 4s 5c'));
  assert.ok(score('Ts Js Qs Ks As') > score('2s 3s 4s 5s As'));
  assert.equal(score('As Ah Ad Ks Kh Kd Qs'), score('As Ah Ad Ks Kh'));
  assert.equal(score('As Ah Ks Kh Qs Qh 2s'), score('As Ah Ks Kh Qs'));
  assert.ok(score('As Ah Kd Qc Js 2d 3h') > score('As Ah Kd Qc Ts 2d 3h'));
  assert.ok(score('As Ah Ad Ac Ks') > score('As Ah Ad Ac Qs'));
  assert.ok(score('As Ks Qs 9s 7s 4s 2s') > score('As Ks Qs 9s 6s 5s 4s'));
  assert.equal(score('As Ks Qs 9s 7s'), score('Ah Kh Qh 9h 7h'));
});

test('all 2,598,960 five-card sets match analytical category counts', () => {
  const total = new Array(9).fill(0);
  const hand = new Array(5);
  for (let a = 0; a < 48; a++) for (let b = a + 1; b < 49; b++)
    for (let c = b + 1; c < 50; c++) for (let d = c + 1; d < 51; d++)
      for (let e = d + 1; e < 52; e++) {
        hand[0] = a; hand[1] = b; hand[2] = c; hand[3] = d; hand[4] = e;
        total[categoryOf(evaluateHand(hand))]++;
      }
  assert.deepEqual(total, [1_302_540, 1_098_240, 123_552, 54_912, 10_200, 5108, 3744, 624, 40]);
});

test('direct seven-card evaluator equals the best over 21 subsets', () => {
  const random = randomFrom(77);
  for (let i = 0; i < 2400; i++) {
    const hand = new Set();
    while (hand.size < 7) hand.add(Math.floor(random() * 52));
    const cards = [...hand];
    let strongest = -1;
    for (let skip = 0; skip < 6; skip++) for (let next = skip + 1; next < 7; next++) {
      strongest = Math.max(strongest, evaluateHand(cards.filter((_, n) => n !== skip && n !== next)));
    }
    assert.equal(evaluateHand(cards), strongest, cards.join(','));
  }
});

test('on the river the board may force a 3-way tie', () => {
  const out = equity(scenarios['holdem-board']());
  assert.equal(out.method, 'exact');
  assert.equal(out.samples, 1);
  for (const row of out.players) {
    near(row.equity, 1 / 3); assert.equal(row.tie, 1); assert.equal(row.win, 0);
  }
});

test('three players may have a two-way tie, leaving one player out', () => {
  const out = equity({
    players: ['As 3d', 'Ah 2d', 'Jc Tc'].map(cards),
    board: cards('2s 2h Ac Ad 6c'),
  });
  assert.deepEqual(out.players.map(row => row.equity), [0.5, 0.5, 0]);
  assert.deepEqual(out.players.map(row => row.tie), [1, 1, 0]);
});

test('turn: exactly nine remaining hearts and six non-heart overcards win', () => {
  const out = equity({ players: [cards('Ah Kh'), cards('Jc Jd')], board: cards('2h 7h 9s 4c _') });
  assert.equal(out.samples, 44);
  assert.equal(out.method, 'exact');
  assert.equal(out.players[0].wins, 15);
  assert.equal(out.players[0].ties, 0);
  near(out.players[0].equity, 15 / 44);
});

test('flop: exact runouts and a seeded estimate agree', () => {
  const input = scenarios.holdem();
  const outcome = equity(input);
  assert.equal(outcome.samples, 990);
  assert.equal(outcome.combinations, '990');
  const estimate = equity({ ...input, exactLimit: 0, trials: 30_000, seed: 37 });
  assert.equal(estimate.method, 'monte-carlo');
  assert.equal(estimate.samples, 30_000);
  near(estimate.players[0].equity, outcome.players[0].equity, .013);
  assert.ok(estimate.players[0].margin > 0);
  assert.equal(outcome.players[0].margin, null);
});

test('unknown opponent slots and a partly specified board are counted once', () => {
  const out = equity({ players: ['As Ah', 'Kd _', '_ _'].map(cards), board: cards('2s 2h Js 4c 6c') });
  assert.equal(out.samples, 44 * 43 * 42 / 2);
  near(totalEquity(out), 1);
  const partial = equity({ players: ['As Ah', 'Kd Kc'].map(cards), board: cards('_ 2h _ 4c 6c') });
  assert.equal(partial.samples, 990);
});

test('preflop with ten uniformly random hands is reproducible and symmetric', () => {
  const input = {
    players: Array.from({ length: 10 }, () => [null, null]), board: Array(5).fill(null), trials: 18_000, seed: 123,
  };
  const original = structuredClone(input);
  const out = equity(input);
  assert.deepEqual(equity(input), out);
  assert.deepEqual(input, original);
  assert.equal(out.method, 'monte-carlo');
  assert.equal(out.seed, 123);
  near(totalEquity(out), 1);
  for (const row of out.players) {
    near(row.equity, .1, .012);
    near(row.win + row.tie + row.loss, 1);
  }
});

test('duplicates, unknown card IDs and malformed shapes are rejected', () => {
  assert.throws(() => evaluateHand(cards('As As 3c 4h 5d')), /разных/);
  assert.throws(() => equity({ players: ['As 2h', 'As _'].map(cards), board: Array(5).fill(null) }), /дважды/);
  assert.throws(() => equity({ players: [[52, null], [null, null]], board: Array(5).fill(null) }), /неизвестное/);
  assert.throws(() => equity({ players: [[0, null]], board: Array(5).fill(null) }), /игроков/);
  assert.throws(() => equity({ ...scenarios.holdem(), trials: 0 }), /настройки/);
});
