import { isCard, rankOf, suitOf } from './cards.js';
import { randomFrom } from './random.js';

/** @typedef {import('./types.js').HoldemInput} HoldemInput */
/** @typedef {import('./types.js').HoldemResult} HoldemResult */
/** @typedef {import('./types.js').Progress} Progress */

export const categories = [
  'Старшая карта', 'Пара', 'Две пары', 'Тройка', 'Стрит',
  'Флеш', 'Фулл-хаус', 'Каре', 'Стрит-флеш',
];
const CATEGORY = 16 ** 5;
/** @param {number} kind */
const pack = (kind, a = 0, b = 0, c = 0, d = 0, e = 0) =>
  kind * CATEGORY + (a << 16) + (b << 12) + (c << 8) + (d << 4) + e;
/** @param {number} score */
export const categoryOf = score => Math.floor(score / CATEGORY);
/** @param {number} mask */
const high = mask => 31 - Math.clz32(mask);

/** @param {number} mask */
function straightHigh(mask) {
  for (let top = 14; top >= 6; --top) {
    const run = 31 << (top - 4);
    if ((mask & run) === run) return top;
  }
  return (mask & 0x403c) === 0x403c ? 5 : 0;
}

/** @param {number} category @param {number} mask */
function bestHighs(category, mask) {
  const a = high(mask); mask ^= 1 << a;
  const b = high(mask); mask ^= 1 << b;
  const c = high(mask); mask ^= 1 << c;
  const d = high(mask); mask ^= 1 << d;
  return pack(category, a, b, c, d, high(mask));
}

// One workspace per evaluator; each synchronous call reuses the small buffers.
function makeEvaluator() {
  const counts = new Uint8Array(15);
  const suitCounts = new Uint8Array(4);
  const suitMasks = new Uint16Array(4);
  /** @param {number[]} cards */
  return (cards) => {
    counts.fill(0); suitCounts.fill(0); suitMasks.fill(0);
    let mask = 0;
    for (const card of cards) {
      const r = rankOf(card), s = suitOf(card), b = 1 << r;
      counts[r]++; suitCounts[s]++; suitMasks[s] |= b; mask |= b;
    }
    let flush = 0;
    for (let s = 0; s < 4; s++) if (suitCounts[s] >= 5) {
      flush = suitMasks[s];
      const top = straightHigh(flush);
      if (top) return pack(8, top);
      break;
    }
    let four = 0, three = 0, secondThree = 0, pair = 0, secondPair = 0;
    for (let r = 14; r >= 2; r--) {
      switch (counts[r]) {
        case 4: four = r; break;
        case 3: if (!three) three = r; else secondThree = r; break;
        case 2: if (!pair) pair = r; else if (!secondPair) secondPair = r; break;
      }
    }
    if (four) return pack(7, four, high(mask ^ (1 << four)));
    if (three && (pair || secondThree)) return pack(6, three, Math.max(pair, secondThree));
    if (flush) return bestHighs(5, flush);
    const top = straightHigh(mask);
    if (top) return pack(4, top);
    if (three) {
      const rest = mask ^ (1 << three), a = high(rest);
      return pack(3, three, a, high(rest ^ (1 << a)));
    }
    if (secondPair) return pack(2, pair, secondPair, high(mask ^ (1 << pair) ^ (1 << secondPair)));
    if (pair) {
      let rest = mask ^ (1 << pair);
      const a = high(rest); rest ^= 1 << a;
      const b = high(rest); rest ^= 1 << b;
      return pack(1, pair, a, b, high(rest));
    }
    return bestHighs(0, mask);
  };
}

const evaluate = makeEvaluator();
/** @param {number[]} cards */
export function evaluateHand(cards) {
  if (!Array.isArray(cards) || cards.length < 5 || cards.length > 7
      || !Array.from(cards).every(isCard) || new Set(cards).size !== cards.length) {
    throw new RangeError('Для оценки нужны 5–7 разных карт.');
  }
  return evaluate(cards);
}

/** @param {number} n @param {number} k */
function choose(n, k) {
  let c = 1n;
  for (let i = 1; i <= k; i++) c = c * BigInt(n - i + 1) / BigInt(i);
  return c;
}

export const EXACT_LIMIT = 90_000;
/** @param {HoldemInput} input @param {Progress} progress @returns {HoldemResult} */
export function equity(input, progress = () => {}) {
  const { players, board, trials = 35_000, seed = 1, exactLimit = EXACT_LIMIT } = input;
  if (!Array.isArray(players) || players.length < 2 || players.length > 10
      || !Array.from(players).every(hand => Array.isArray(hand) && hand.length === 2)
      || !Array.isArray(board) || board.length !== 5) {
    throw new RangeError('Укажите от 2 до 10 игроков и 5 позиций борда.');
  }
  if (!Number.isInteger(trials) || trials < 1 || trials > 500_000
      || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff
      || !Number.isInteger(exactLimit) || exactLimit < 0 || exactLimit > EXACT_LIMIT) {
    throw new RangeError('Проверьте настройки симуляции.');
  }

  const hands = players.map(hand => Array.from(hand));
  const table = Array.from(board);
  const slots = [...hands, table];
  const seen = new Set();
  /** @type {{ values: (number | null)[], indices: number[] }[]} */
  const groups = [];
  for (const values of slots) {
    const indices = [];
    for (let i = 0; i < values.length; i++) {
      const id = values[i];
      if (id === null) { indices.push(i); continue; }
      if (!isCard(id)) throw new RangeError('В сценарии есть неизвестное обозначение карты.');
      if (seen.has(id)) throw new RangeError('Одна и та же карта выбрана дважды.');
      seen.add(id);
    }
    if (indices.length) groups.push({ values, indices });
  }
  const deck = Array.from({ length: 52 }, (_, id) => id).filter(id => !seen.has(id));
  let remaining = deck.length;
  const combinations = groups.reduce((count, { indices }) => {
    const k = indices.length;
    const next = count * choose(remaining, k);
    remaining -= k;
    return next;
  }, 1n);
  const exact = combinations <= BigInt(exactLimit);
  const total = exact ? Number(combinations) : trials;
  const seven = /** @type {number[]} */ (new Array(7));
  const winners = new Uint8Array(hands.length);
  const rows = hands.map(() => ({ wins: 0, ties: 0, share: 0, square: 0 }));
  let done = 0;

  function sample() {
    // All unknown slots have been dealt by the sole callers of sample.
    for (let i = 0; i < 5; i++) seven[i] = /** @type {number} */ (table[i]);
    let best = -1, n = 0;
    for (let p = 0; p < hands.length; p++) {
      seven[5] = /** @type {number} */ (hands[p][0]); seven[6] = /** @type {number} */ (hands[p][1]);
      const score = evaluate(seven);
      if (score > best) { best = score; n = 0; }
      if (score === best) winners[n++] = p;
    }
    const share = 1 / n;
    for (let i = 0; i < n; i++) {
      const row = rows[winners[i]];
      if (n === 1) row.wins++; else row.ties++;
      row.share += share;
      row.square += share * share;
    }
    done++;
    if ((done & 1023) === 0) progress(done / total);
  }

  if (exact) {
    const taken = new Uint8Array(deck.length);
    /** @param {number} g */
    const walk = (g, j = 0, start = 0) => {
      if (g === groups.length) { sample(); return; }
      const { values, indices } = groups[g];
      if (j === indices.length) { walk(g + 1); return; }
      for (let i = start; i < deck.length; i++) {
        if (taken[i]) continue;
        taken[i] = 1; values[indices[j]] = deck[i];
        walk(g, j + 1, i + 1);
        taken[i] = 0;
      }
    };
    walk(0);
  } else {
    const random = randomFrom(seed);
    for (let t = 0; t < total; t++) {
      // Only shuffle the prefix that will be dealt. Each labeled player's
      // unordered hand and the unordered board have constant multiplicity.
      let dealt = 0;
      for (const { values, indices } of groups) for (const position of indices) {
        const pick = dealt + Math.floor(random() * (deck.length - dealt));
        const hold = deck[dealt]; deck[dealt] = deck[pick]; deck[pick] = hold;
        values[position] = deck[dealt++];
      }
      sample();
    }
  }
  progress(1);
  return {
    method: exact ? 'exact' : 'monte-carlo', combinations: combinations.toString(),
    samples: done, seed: exact ? null : seed,
    players: rows.map(({ wins, ties, share, square }) => {
      const p = share / done;
      const variance = Math.max(0, square / done - p * p);
      return {
        equity: p, win: wins / done, tie: ties / done, loss: (done - wins - ties) / done,
        wins, ties,
        margin: exact || done < 2 || variance < 1e-14 ? null : 1.96 * Math.sqrt(variance / (done - 1)),
      };
    }),
  };
}
