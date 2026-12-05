export const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const suits = [
  { code: 's', symbol: '♠', label: 'Пики', name: 'пик', tone: 'ink' },
  { code: 'h', symbol: '♥', label: 'Червы', name: 'червей', tone: 'red' },
  { code: 'd', symbol: '♦', label: 'Бубны', name: 'бубен', tone: 'red' },
  { code: 'c', symbol: '♣', label: 'Трефы', name: 'треф', tone: 'ink' },
];

/** @param {string} notation */
export function cardId(notation) {
  const code = notation.slice(-1).toLowerCase();
  const face = notation.slice(0, -1).toUpperCase().replace(/^T$/, '10');
  const rank = ranks.indexOf(face);
  const suit = suits.findIndex(entry => entry.code === code);
  if (rank === -1 || suit === -1) throw new RangeError(`Неизвестная карта: ${notation}`);
  return suit * 13 + rank;
}

/** @param {number} id */
export const rankOf = id => id % 13 + 2;
/** @param {number} id */
export const suitOf = id => (id / 13) | 0;
/** @param {number} id */
export const cardName = id => `${ranks[id % 13]} ${suits[suitOf(id)].name}`;
/** @param {number} rank */
export const bjFace = rank => ranks[rank - 2] ?? 'A';
export const pickerBjRanks = [1, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
/** @param {number} rank */
export const blackjackPips = rank => Math.min(rank, 10);
/** @param {unknown} id @returns {id is number} */
export const isCard = id => typeof id === 'number' && Number.isInteger(id) && id >= 0 && id < 52;
/** @param {unknown} rank @returns {rank is number} */
export const isBjRank = rank => typeof rank === 'number' && Number.isInteger(rank) && rank >= 1 && rank <= 13;
