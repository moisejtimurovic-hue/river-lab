import { cardId } from '../core/cards.js';
import { defaultRules } from '../core/blackjack.js';

const cards = list => list.map(value => value === null ? null : cardId(value));
const poker = (players, board) => () => ({ players: players.map(cards), board: cards(board), trials: 35_000 });
const blackjack = (hand, dealer, options = {}) => () => ({ hand: [...hand], dealer, rules: { ...defaultRules, ...options } });

export const scenarios = {
  holdem: poker([['Ah', 'Jh'], ['Ks', 'Kd']], ['Qh', '10h', '2c', null, null]),
  'holdem-preflop': poker([['As', 'Kd'], [null, null]], [null, null, null, null, null]),
  'holdem-board': poker([['2c', '2d'], ['As', 'Ad'], ['Kd', '3c']], ['10h', 'Jh', 'Qh', 'Kh', 'Ah']),
  'holdem-river': poker([['Ah', 'Jh'], [null, null]], ['Qh', '10h', '2c', '7d', null]),
  blackjack: blackjack([8, 8], 6),
  'bj-stand': blackjack([10, 8], 6),
  'bj-soft': blackjack([1, 6], 2, { hitSoft17: true }),
  'bj-peek': blackjack([10, 6], 10, { surrender: true }),
  'bj-payout': blackjack([1, 12], 1),
  'bj-double': blackjack([5, 6], 6),
};

export const blankHoldem = () => ({
  players: [[null, null], [null, null]], board: Array(5).fill(null), trials: 35_000,
});
export const blankBlackjack = () => ({ hand: [null, null], dealer: null, rules: { ...defaultRules } });
