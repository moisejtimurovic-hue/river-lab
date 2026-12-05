export type Card = number;
export type BlackjackRank = number;
export type Progress = (fraction: number) => void;

export interface HoldemInput {
  players: [Card | null, Card | null][];
  board: [Card | null, Card | null, Card | null, Card | null, Card | null];
  trials?: number;
  seed?: number;
  exactLimit?: number;
}

export interface EquityRow {
  equity: number;
  win: number;
  tie: number;
  loss: number;
  wins: number;
  ties: number;
  margin: number | null;
}

export interface HoldemResult {
  method: 'exact' | 'monte-carlo';
  combinations: string;
  samples: number;
  seed: number | null;
  players: EquityRow[];
}

export interface BlackjackRules {
  decks: number;
  hitSoft17: boolean;
  double: boolean;
  split: boolean;
  doubleAfterSplit: boolean;
  surrender: boolean;
  payout: number;
}

export interface BlackjackInput {
  hand: BlackjackRank[];
  dealer: BlackjackRank;
  rules?: Partial<BlackjackRules>;
  trials?: number;
  seed?: number;
}

export interface BlackjackValue {
  total: number;
  soft: boolean;
  bust: boolean;
  natural: boolean;
}

export type LossTieWin = [number, number, number];
export type DealerOutcome = [number, number, number, number, number, number];
export type BasicAction = 'stand' | 'hit' | 'double';
export type BlackjackAction = BasicAction | 'split' | 'surrender' | 'bust' | 'natural';
export type SplitPolicy = (total: number, soft: boolean, canDouble: boolean) => BasicAction;

export interface BlackjackRow {
  id: BlackjackAction;
  method: 'exact' | 'hybrid';
  win: number;
  tie: number;
  loss: number;
  ev: number;
  simulationEv?: number;
  samplingMargin?: number | null;
  samples?: number;
  outcomes: { net: number; probability: number }[];
}

export interface BlackjackResult {
  value: BlackjackValue;
  rules: BlackjackRules;
  naturalChance: number;
  conditional: boolean;
  dealer: DealerOutcome | null;
  best: BlackjackAction;
  close: boolean;
  seed?: number | null;
  actions: BlackjackRow[];
}

export type ComputeRequest =
  | { game: 'holdem'; input: HoldemInput }
  | { game: 'blackjack'; input: BlackjackInput };

export type ComputeResponse =
  | { type: 'progress'; progress: number }
  | { type: 'error'; message: string }
  | { type: 'result'; result: HoldemResult | BlackjackResult };
