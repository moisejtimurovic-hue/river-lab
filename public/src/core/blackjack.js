import { blackjackPips, isBjRank } from './cards.js';
import { randomFrom } from './random.js';

/** @typedef {import('./types.js').BlackjackInput} BlackjackInput */
/** @typedef {import('./types.js').BlackjackResult} BlackjackResult */
/** @typedef {import('./types.js').BlackjackRules} BlackjackRules */
/** @typedef {import('./types.js').BlackjackAction} BlackjackAction */
/** @typedef {import('./types.js').BlackjackRow} BlackjackRow */
/** @typedef {import('./types.js').BlackjackValue} BlackjackValue */
/** @typedef {import('./types.js').LossTieWin} LossTieWin */
/** @typedef {import('./types.js').DealerOutcome} DealerOutcome */
/** @typedef {import('./types.js').SplitPolicy} SplitPolicy */
/** @typedef {import('./types.js').Progress} Progress */
/** @typedef {(p: number, total: number, soft: boolean, branch: number, left: number, valid: number) => void} DrawVisitor */

/** @type {Readonly<BlackjackRules>} */
export const defaultRules = Object.freeze({
  decks: 6, hitSoft17: false, double: true, split: true,
  doubleAfterSplit: true, surrender: false, payout: 1.5,
});

/** @param {number} total @param {boolean} soft @param {number} pip @returns {[number, boolean]} */
export function addCard(total, soft, pip) {
  total += pip;
  if (pip === 1 && total <= 11) { total += 10; soft = true; }
  if (soft && total > 21) { total -= 10; soft = false; }
  return [total, soft];
}

/** @param {number[]} hand @returns {BlackjackValue} */
export function handValue(hand) {
  if (!Array.isArray(hand) || !Array.from(hand).every(isBjRank)) {
    throw new RangeError('В руке есть неизвестное достоинство карты.');
  }
  let total = 0, soft = false;
  for (const rank of hand) [total, soft] = addCard(total, soft, blackjackPips(rank));
  return { total, soft, bust: total > 21, natural: hand.length === 2 && total === 21 };
}

/** @param {Int16Array} counts @param {number} forbidden @param {boolean} hitSoft17 */
function finiteTables(counts, forbidden, hitSoft17) {
  let count = 0, eligible = 0, radix = 1;
  const weight = /** @type {number[]} */ (new Array(11));
  for (let r = 1; r <= 10; r++) {
    count += counts[r];
    if (r !== forbidden) eligible += counts[r];
    weight[r] = radix;
    radix *= counts[r] + 1; // <= 129 × 33⁹ for eight decks, exactly representable.
  }
  /** @type {Map<number, DealerOutcome>[]} */
  const dealerMemo = Array.from({ length: 44 }, () => new Map());
  /** @type {Map<number, LossTieWin>[]} */
  const playerMemo = Array.from({ length: 44 }, () => new Map());
  /** @type {Map<number, DealerOutcome>} */
  const holeMemo = new Map();
  /** @param {number} total @param {boolean} soft */
  const hitDealer = (total, soft) => total < 17 || (total === 17 && soft && hitSoft17);

  /** Buckets 0–4 are dealer 17–21; bucket 5 is bust.
   * @param {number} total @param {boolean} soft @param {number} key @param {number} left @returns {DealerOutcome}
   */
  function dealer(total, soft, key, left) {
    if (total > 21) return [0, 0, 0, 0, 0, 1];
    if (!hitDealer(total, soft)) {
      const one = /** @type {DealerOutcome} */ ([0, 0, 0, 0, 0, 0]); one[total - 17] = 1; return one;
    }
    const memo = dealerMemo[total * 2 + Number(soft)];
    const saved = memo.get(key);
    if (saved) return saved;
    const out = /** @type {DealerOutcome} */ ([0, 0, 0, 0, 0, 0]);
    for (let rank = 1; rank <= 10; rank++) {
      if (!counts[rank]) continue;
      const p = counts[rank] / left;
      const [t, s] = addCard(total, soft, rank);
      counts[rank]--;
      accumulate(out, dealer(t, s, key + weight[rank], left - 1), p);
      counts[rank]++;
    }
    memo.set(key, out);
    return out;
  }

  let open = 0;
  /** @param {number} key @param {number} left @param {number} valid @returns {DealerOutcome} */
  function hole(key, left, valid) {
    const saved = holeMemo.get(key);
    if (saved) return saved;
    const out = /** @type {DealerOutcome} */ ([0, 0, 0, 0, 0, 0]);
    for (let rank = 1; rank <= 10; rank++) {
      if (rank === forbidden || !counts[rank]) continue;
      const p = counts[rank] / valid;
      const hand = addCard(...addCard(0, false, open), rank);
      counts[rank]--;
      accumulate(out, dealer(...hand, key + weight[rank], left - 1), p);
      counts[rank]++;
    }
    holeMemo.set(key, out);
    return out;
  }

  /** @param {number} total @param {number} key @param {number} left @param {number} valid @returns {LossTieWin} */
  const stand = (total, key, left, valid) =>
    total > 21 ? [1, 0, 0] : standVs(total, hole(key, left, valid));

  /** @param {number} total @param {boolean} soft @param {number} key @param {number} left @param {number} valid @param {DrawVisitor} visit */
  function eachDraw(total, soft, key, left, valid, visit) {
    for (let rank = 1; rank <= 10; rank++) {
      if (!counts[rank]) continue;
      const allowed = rank !== forbidden;
      // The unseen hole occupies one eligible card. Marginalize it before
      // choosing an action, rather than optimizing against a revealed hole.
      const probability = (counts[rank] - (allowed ? counts[rank] / valid : 0)) / (left - 1);
      if (!(probability > 0)) continue;
      const [t, s] = addCard(total, soft, rank);
      counts[rank]--;
      visit(probability, t, s, key + weight[rank], left - 1, valid - Number(allowed));
      counts[rank]++;
    }
  }

  /** @param {number} total @param {boolean} soft @param {number} key @param {number} left @param {number} valid @param {boolean} once @returns {LossTieWin} */
  function draw(total, soft, key, left, valid, once) {
    const out = /** @type {LossTieWin} */ ([0, 0, 0]);
    eachDraw(total, soft, key, left, valid, (probability, t, s, branch, n, e) => {
      accumulate(out, once ? stand(t, branch, n, e) : play(t, s, branch, n, e), probability);
    });
    return out;
  }

  /** @param {number} total @param {boolean} soft @param {number} key @param {number} left @param {number} valid @returns {LossTieWin} */
  function play(total, soft, key, left, valid) {
    if (total > 21) return [1, 0, 0];
    if (total === 21) return stand(total, key, left, valid);
    const memo = playerMemo[total * 2 + Number(soft)];
    const saved = memo.get(key);
    if (saved) return saved;
    const stay = stand(total, key, left, valid);
    const hit = draw(total, soft, key, left, valid, false);
    const best = profit(hit) > profit(stay) ? hit : stay;
    memo.set(key, best);
    return best;
  }

  /** @param {number} pair @param {boolean} canDouble @param {SplitPolicy} policy */
  function splitExpectation(pair, canDouble, policy) {
    /** @param {number} total @param {boolean} soft @param {number} key @param {number} n @param {number} e @param {boolean} first @returns {number} */
    function settle(total, soft, key, n, e, first) {
      if (pair === 1 || total >= 21) return profit(stand(total, key, n, e));
      const action = policy(total, soft, first && canDouble);
      if (action === 'stand') return profit(stand(total, key, n, e));
      let ev = 0;
      eachDraw(total, soft, key, n, e, (p, t, s, branch, left, valid) => {
        ev += p * (action === 'double' ? 2 * profit(stand(t, branch, left, valid))
          : settle(t, s, branch, left, valid, false));
      });
      return ev;
    }
    let marginal = 0;
    eachDraw(...addCard(0, false, pair), 0, count, eligible, (p, t, s, key, n, e) => {
      marginal += p * settle(t, s, key, n, e, true);
    });
    // The two hands use the same policy, which depends only on that hand
    // and the dealer upcard. Exchanging their stopping sequences preserves
    // the uniform conditional shoe. For either hand the unused hand's and
    // dealer's sequences can also be exchanged. EV is twice the marginal;
    // this does not assume the two hands' returns are independent.
    return 2 * marginal;
  }

  /** @param {number} up @param {number} total @param {boolean} soft @param {boolean} canHit @param {boolean} canDouble */
  return (up, total, soft, canHit, canDouble) => {
    open = up;
    return {
      dealer: hole(0, count, eligible),
      stand: stand(total, 0, count, eligible),
      hit: canHit ? draw(total, soft, 0, count, eligible, false) : null,
      double: canDouble ? draw(total, soft, 0, count, eligible, true) : null,
      splitExpectation,
    };
  };
}

/** @param {number[]} out @param {number[]} next @param {number} p */
function accumulate(out, next, p) {
  for (let j = 0; j < out.length; j++) out[j] += next[j] * p;
}

/** @param {number} total @param {DealerOutcome} dealer @returns {LossTieWin} */
function standVs(total, dealer) {
  const out = /** @type {LossTieWin} */ ([0, 0, dealer[5]]);
  for (let i = 0; i < 5; i++) out[total > i + 17 ? 2 : total === i + 17 ? 1 : 0] += dealer[i];
  return out;
}
/** @param {LossTieWin} vector */
const profit = vector => vector[2] - vector[0];

/** Fixed total-based strategy from an infinite-deck recursion. The deals
 * themselves use the same finite shoe, without replacement, including a hidden hole.
 * @param {number} up @param {number} forbidden @param {BlackjackRules} rules @returns {SplitPolicy}
 */
function splitPolicy(up, forbidden, rules) {
  const weights = [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 4];
  /** @type {Map<number, DealerOutcome>} */
  const dealerMemo = new Map();
  /** @type {Map<number, {ev: number, action: 'stand' | 'hit'}>} */
  const playerMemo = new Map();
  /** @param {number} total @param {boolean} soft @returns {DealerOutcome} */
  function dealer(total, soft) {
    if (total > 21) return [0, 0, 0, 0, 0, 1];
    if (total >= 17 && !(total === 17 && soft && rules.hitSoft17)) {
      const one = /** @type {DealerOutcome} */ ([0, 0, 0, 0, 0, 0]); one[total - 17] = 1; return one;
    }
    const key = total * 2 + Number(soft);
    const saved = dealerMemo.get(key);
    if (saved) return saved;
    const out = /** @type {DealerOutcome} */ ([0, 0, 0, 0, 0, 0]);
    for (let r = 1; r <= 10; r++) accumulate(out, dealer(...addCard(total, soft, r)), weights[r] / 13);
    dealerMemo.set(key, out);
    return out;
  }
  const outcomes = /** @type {DealerOutcome} */ ([0, 0, 0, 0, 0, 0]);
  for (let r = 1; r <= 10; r++) if (r !== forbidden) {
    accumulate(outcomes, dealer(...addCard(...addCard(0, false, up), r)),
      weights[r] / (13 - (weights[forbidden] || 0)));
  }
  /** @param {number} total */
  const stand = total => total > 21 ? -1 : profit(standVs(total, outcomes));
  /** @param {number} total @param {boolean} soft @param {boolean} once */
  const hit = (total, soft, once) => {
    let ev = 0;
    for (let r = 1; r <= 10; r++) {
      const [t, s] = addCard(total, soft, r);
      ev += weights[r] / 13 * (once ? stand(t) : play(t, s).ev);
    }
    return ev;
  };
  /** @param {number} total @param {boolean} soft @returns {{ev: number, action: 'stand' | 'hit'}} */
  function play(total, soft) {
    if (total >= 21) return { ev: stand(total), action: 'stand' };
    const key = total * 2 + Number(soft);
    const saved = playerMemo.get(key);
    if (saved) return saved;
    const stay = stand(total), take = hit(total, soft, false);
    const best = /** @type {{ev: number, action: 'stand' | 'hit'}} */ (
      take > stay ? { ev: take, action: 'hit' } : { ev: stay, action: 'stand' });
    playerMemo.set(key, best);
    return best;
  }
  return (total, soft, canDouble) => {
    const best = play(total, soft);
    return canDouble && total < 21 && 2 * hit(total, soft, true) > best.ev ? 'double' : best.action;
  };
}

/** @param {Int16Array} initial @param {number} up @param {number} pair @param {number} forbidden
 * @param {BlackjackRules} rules @param {SplitPolicy} policy @param {number} ev @param {number} trials
 * @param {number} seed @param {Progress} progress @returns {BlackjackRow}
 */
function simulateSplit(initial, up, pair, forbidden, rules, policy, ev, trials, seed, progress) {
  const random = randomFrom(seed);
  const counts = new Int16Array(11);
  const size = initial.reduce((a, b) => a + b, 0);
  const valid = size - (initial[forbidden] || 0);
  /** @type {Map<number, number>} */
  const histogram = new Map();
  let left = size, sum = 0, square = 0, win = 0, tie = 0, loss = 0;
  /** @param {number} limit */
  function take(limit, except = 0) {
    let ticket = (random() * limit) | 0;
    for (let rank = 1; rank <= 10; rank++) {
      if (rank === except) continue;
      ticket -= counts[rank];
      if (ticket < 0) { counts[rank]--; left--; return rank; }
    }
    throw new Error('В колоде не осталось карт.');
  }
  function playHand() {
    let [total, soft] = addCard(...addCard(0, false, pair), take(left));
    let stake = 1;
    if (pair !== 1) {
      let first = true;
      while (total < 21) {
        const action = policy(total, soft, first && rules.double && rules.doubleAfterSplit);
        if (action === 'stand') break;
        [total, soft] = addCard(total, soft, take(left));
        if (action === 'double') { stake = 2; break; }
        first = false;
      }
    }
    return [total, stake];
  }
  /** @param {number} total @param {number} dealer @param {number} stake */
  function score(total, dealer, stake) {
    if (total > 21) return -stake;
    if (dealer > 21 || total > dealer) return stake;
    return total === dealer ? 0 : -stake;
  }
  for (let i = 0; i < trials; i++) {
    counts.set(initial);
    left = size;
    let [d, soft] = addCard(...addCard(0, false, up), take(valid, forbidden));
    const [a, stakeA] = playHand(), [b, stakeB] = playHand();
    if (a <= 21 || b <= 21) {
      while (d < 17 || (d === 17 && soft && rules.hitSoft17)) [d, soft] = addCard(d, soft, take(left));
    }
    const net = score(a, d, stakeA) + score(b, d, stakeB);
    histogram.set(net, (histogram.get(net) || 0) + 1);
    if (net > 0) win++; else if (net < 0) loss++; else tie++;
    sum += net;
    square += net * net;
    if ((i & 2047) === 0) progress(0.60 + 0.39 * (i + 1) / trials);
  }
  const simulationEv = sum / trials;
  return {
    id: 'split', method: 'hybrid', samples: trials,
    win: win / trials, tie: tie / trials, loss: loss / trials, ev, simulationEv,
    samplingMargin: trials < 2 ? null : 1.96 * Math.sqrt(Math.max(0, square / trials - simulationEv * simulationEv) / (trials - 1)),
    outcomes: [...histogram].sort((a, b) => a[0] - b[0]).map(([net, n]) => ({ net, probability: n / trials })),
  };
}

/** @param {BlackjackAction} id @param {LossTieWin} vector @returns {BlackjackRow} */
function roundAction(id, vector, stake = 1, positive = stake) {
  const [loss, tie, win] = vector;
  return {
    id, loss, tie, win, ev: positive * win - stake * loss, method: 'exact',
    outcomes: [{ net: -stake, probability: loss }, { net: 0, probability: tie },
      { net: positive, probability: win }].filter(row => row.probability > 0),
  };
}

/** @param {BlackjackInput} input @param {Progress} progress @returns {BlackjackResult} */
export function analyzeBlackjack(input, progress = () => {}) {
  const { hand, dealer, rules: override = {}, trials = 65_000, seed = 1 } = input;
  const rules = { ...defaultRules, ...override };
  if (!Array.isArray(hand) || hand.length < 2 || hand.length > 21 || !isBjRank(dealer)) {
    throw new RangeError('Выберите минимум 2 карты игрока и открытую карту дилера.');
  }
  if (![1, 2, 4, 6, 8].includes(rules.decks) || ![1.5, 1.2].includes(rules.payout)
      || /** @type {const} */ (['hitSoft17', 'double', 'split', 'doubleAfterSplit', 'surrender']).some(k => typeof rules[k] !== 'boolean')
      || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff
      || !Number.isInteger(trials) || trials < 1 || trials > 500_000) {
    throw new RangeError('Проверьте правила игры и параметры расчёта.');
  }
  const value = handValue(hand);
  const rankCounts = new Uint8Array(14);
  for (const r of [dealer, ...hand]) {
    if (++rankCounts[r] > 4 * rules.decks) throw new RangeError('В колоде недостаточно карт этого достоинства.');
  }
  for (let i = 2; i < hand.length; i++) {
    if (handValue(hand.slice(0, i)).total >= 21) {
      throw new RangeError('Нельзя брать ещё одну карту после 21 очка или перебора.');
    }
  }

  const counts = new Int16Array(11).fill(4 * rules.decks);
  counts[0] = 0; counts[10] *= 4;
  const up = blackjackPips(dealer);
  for (const rank of [dealer, ...hand]) counts[blackjackPips(rank)]--;
  const forbidden = up === 1 ? 10 : up === 10 ? 1 : 0;
  const naturalChance = forbidden ? counts[forbidden] / (52 * rules.decks - hand.length - 1) : 0;
  progress(0.08);
  if (value.bust || value.natural) {
    const action = value.bust ? roundAction('bust', [1, 0, 0])
      : roundAction('natural', [0, naturalChance, 1 - naturalChance], 1, rules.payout);
    progress(1);
    return { value, rules, naturalChance, conditional: false, dealer: null, best: action.id, close: false, actions: [action] };
  }
  const canHit = value.total < 21;
  const two = hand.length === 2;
  const tables = finiteTables(counts, forbidden, rules.hitSoft17)(
    up, value.total, value.soft, canHit, canHit && two && rules.double,
  );
  const actions = [roundAction('stand', tables.stand)];
  if (tables.hit) actions.push(roundAction('hit', tables.hit));
  if (tables.double) actions.push(roundAction('double', tables.double, 2));
  if (canHit && two && rules.surrender) actions.push(roundAction('surrender', [1, 0, 0], 0.5));
  const canSplit = two && rules.split && hand[0] === hand[1];
  if (canSplit) {
    const pair = blackjackPips(hand[0]);
    const policy = splitPolicy(up, forbidden, rules);
    const ev = tables.splitExpectation(pair, rules.double && rules.doubleAfterSplit, policy);
    actions.push(simulateSplit(counts, up, pair, forbidden, rules, policy, ev, trials, seed, progress));
  }
  const sorted = [...actions].sort((a, b) => b.ev - a.ev);
  const close = sorted.length > 1 && sorted[0].ev - sorted[1].ev <= .0005;
  progress(1);
  return {
    value, rules, naturalChance, conditional: Boolean(forbidden), dealer: tables.dealer,
    best: sorted[0].id, close, seed: canSplit ? seed : null, actions,
  };
}
