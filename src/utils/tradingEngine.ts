export type CalculatorSymbol = 'XAUUSD' | 'NAS100' | 'EURUSD';
export type TradeDirection = 'BUY' | 'SELL';
export type PlaybookSetupKey = 'all' | 'liquidity-sweep' | 'fvg' | 'cisd';

export interface InstrumentConfig {
  symbol: CalculatorSymbol;
  name: string;
  unitLabel: string;
  decimals: number;
  step: number;
  /** Dollar value per 1.00 price unit per 1.00 standard lot */
  dollarPerUnitPerLot: number;
  /** Price increment representing 1 pip or 1 point for display */
  unitSize: number;
  defaults: {
    direction: TradeDirection;
    lotSize: number;
    entry: number;
    exit: number;
    stopLoss: number;
  };
}

export const INSTRUMENT_CONFIGS: Record<CalculatorSymbol, InstrumentConfig> = {
  XAUUSD: {
    symbol: 'XAUUSD',
    name: 'Gold Spot',
    unitLabel: 'pts',
    decimals: 2,
    step: 0.5,
    dollarPerUnitPerLot: 100, // 100 oz contract: $1 move = $100 per 1.0 lot
    unitSize: 1,
    defaults: {
      direction: 'BUY',
      lotSize: 0.5,
      entry: 2642.5,
      exit: 2654.5,
      stopLoss: 2637.5,
    },
  },
  NAS100: {
    symbol: 'NAS100',
    name: 'US100 Index',
    unitLabel: 'pts',
    decimals: 1,
    step: 1,
    dollarPerUnitPerLot: 20, // E-mini / CFD standard $20 per point per 1.0 lot
    unitSize: 1,
    defaults: {
      direction: 'BUY',
      lotSize: 0.5,
      entry: 21140.0,
      exit: 21208.0,
      stopLoss: 21110.0,
    },
  },
  EURUSD: {
    symbol: 'EURUSD',
    name: 'Euro / US Dollar',
    unitLabel: 'pips',
    decimals: 5,
    step: 0.0005,
    dollarPerUnitPerLot: 100000, // 100,000 units: 0.0001 (1 pip) = $10 per 1.0 lot
    unitSize: 0.0001,
    defaults: {
      direction: 'SELL',
      lotSize: 1.5,
      entry: 1.0865,
      exit: 1.0825,
      stopLoss: 1.0885,
    },
  },
};

export interface TradeCalcInput {
  symbol: CalculatorSymbol;
  direction: TradeDirection;
  lotSize: number;
  entry: number;
  exit: number;
  stopLoss: number;
}

export interface TradeCalcResult {
  netPnl: number;
  rMultiple: number;
  riskAmount: number;
  moveUnits: number;
  isProfit: boolean;
  isValid: boolean;
  validationMessage: string | null;
}

export function calculateTradeMetrics(input: TradeCalcInput): TradeCalcResult {
  const cfg = INSTRUMENT_CONFIGS[input.symbol];
  const { direction, lotSize, entry, exit, stopLoss } = input;

  if (
    !Number.isFinite(lotSize) ||
    !Number.isFinite(entry) ||
    !Number.isFinite(exit) ||
    !Number.isFinite(stopLoss) ||
    lotSize <= 0 ||
    entry <= 0 ||
    exit <= 0 ||
    stopLoss <= 0
  ) {
    return {
      netPnl: 0,
      rMultiple: 0,
      riskAmount: 0,
      moveUnits: 0,
      isProfit: false,
      isValid: false,
      validationMessage: 'Enter positive prices and lot size.',
    };
  }

  const sign = direction === 'BUY' ? 1 : -1;
  const priceDiff = (exit - entry) * sign;
  const netPnl = Math.round(priceDiff * lotSize * cfg.dollarPerUnitPerLot * 100) / 100;

  const adverseStopDistance = (entry - stopLoss) * sign;
  const riskDistance = Math.abs(entry - stopLoss);

  if (riskDistance === 0) {
    return {
      netPnl,
      rMultiple: 0,
      riskAmount: 0,
      moveUnits: Math.round((priceDiff / cfg.unitSize) * 10) / 10,
      isProfit: netPnl >= 0,
      isValid: false,
      validationMessage: 'Stop loss cannot equal entry price.',
    };
  }

  const riskAmount =
    Math.round(riskDistance * lotSize * cfg.dollarPerUnitPerLot * 100) / 100;
  const rMultiple = Math.round((netPnl / riskAmount) * 100) / 100;
  const moveUnits = Math.round((priceDiff / cfg.unitSize) * 10) / 10;

  return {
    netPnl,
    rMultiple,
    riskAmount,
    moveUnits,
    isProfit: netPnl >= 0,
    isValid: true,
    validationMessage:
      adverseStopDistance < 0
        ? 'Stop is beyond entry (breakeven / trailing stop).'
        : null,
  };
}

export type GuardrailStatus = 'safe' | 'caution' | 'critical';

export interface GuardrailEvaluation {
  drawdownPct: number;
  limitPct: number;
  utilizationRatio: number; // 0..1 clamped for bar fill
  utilizationPct: number; // 0..100+
  status: GuardrailStatus;
  statusLabel: string;
  usedDollars: number;
  remainingDollars: number;
}

export function evaluateGuardrail(
  drawdownPct: number,
  limitPct: number,
  accountBalance = 13200
): GuardrailEvaluation {
  const safeDrawdown = Math.max(0, Number.isFinite(drawdownPct) ? drawdownPct : 0);
  const safeLimit = Math.max(0.5, Number.isFinite(limitPct) ? limitPct : 3.0);
  const rawRatio = safeDrawdown / safeLimit;
  const utilizationRatio = Math.min(1, rawRatio);
  const utilizationPct = Math.round(rawRatio * 100);

  let status: GuardrailStatus = 'safe';
  let statusLabel = 'Protected · Optimal Margin';

  if (rawRatio >= 0.85) {
    status = 'critical';
    statusLabel =
      rawRatio >= 1
        ? 'Limit Reached · Execution Locked'
        : 'Critical · Hard Stop Imminent';
  } else if (rawRatio >= 0.5) {
    status = 'caution';
    statusLabel = 'Caution · Reduce Lot Sizing';
  }

  const maxAllowedDollars = (accountBalance * safeLimit) / 100;
  const usedDollars = Math.round(((accountBalance * safeDrawdown) / 100) * 100) / 100;
  const remainingDollars = Math.max(
    0,
    Math.round((maxAllowedDollars - usedDollars) * 100) / 100
  );

  return {
    drawdownPct: Math.round(safeDrawdown * 100) / 100,
    limitPct: safeLimit,
    utilizationRatio,
    utilizationPct,
    status,
    statusLabel,
    usedDollars,
    remainingDollars,
  };
}

export interface PlaybookSetupMetrics {
  key: PlaybookSetupKey;
  label: string;
  winRate: number;
  profitFactor: number;
  avgR: number;
  trades: number;
  sessionEdge: string;
}

export const PLAYBOOK_SETUPS: Record<PlaybookSetupKey, PlaybookSetupMetrics> = {
  all: {
    key: 'all',
    label: 'All Setups',
    winRate: 66.7,
    profitFactor: 3.2,
    avgR: 0.56,
    trades: 48,
    sessionEdge: 'London & NY Open',
  },
  'liquidity-sweep': {
    key: 'liquidity-sweep',
    label: 'Liquidity Sweep',
    winRate: 72.4,
    profitFactor: 3.85,
    avgR: 0.82,
    trades: 21,
    sessionEdge: 'NY AM Killzone',
  },
  fvg: {
    key: 'fvg',
    label: 'FVG',
    winRate: 64.3,
    profitFactor: 2.95,
    avgR: 0.51,
    trades: 16,
    sessionEdge: 'London Open',
  },
  cisd: {
    key: 'cisd',
    label: 'CISD',
    winRate: 60.0,
    profitFactor: 2.64,
    avgR: 0.44,
    trades: 11,
    sessionEdge: 'Silver Bullet',
  },
};

export function getPlaybookStats(key: PlaybookSetupKey): PlaybookSetupMetrics {
  return PLAYBOOK_SETUPS[key] ?? PLAYBOOK_SETUPS.all;
}

export interface WorkspaceTrade {
  id: string;
  date: string;
  symbol: string;
  direction: TradeDirection;
  setup: string;
  lotSize: number;
  pnl: number;
  rMultiple: number;
  grade: 'A+' | 'A' | 'B';
}

export interface EquityPoint {
  label: string;
  date: string;
  equity: number;
  delta: number;
  rMultiple: number;
  instrument: string;
}

export const INITIAL_TRADES: WorkspaceTrade[] = [
  {
    id: 'tr-106',
    date: 'Today · 09:42',
    symbol: 'XAUUSD',
    direction: 'BUY',
    setup: 'Liquidity Sweep',
    lotSize: 0.5,
    pnl: 500,
    rMultiple: 2.0,
    grade: 'A+',
  },
  {
    id: 'tr-105',
    date: 'Yesterday · 14:15',
    symbol: 'NAS100',
    direction: 'BUY',
    setup: 'FVG',
    lotSize: 0.4,
    pnl: 620,
    rMultiple: 2.4,
    grade: 'A+',
  },
  {
    id: 'tr-104',
    date: 'Nov 28 · 10:08',
    symbol: 'EURUSD',
    direction: 'SELL',
    setup: 'CISD',
    lotSize: 1.5,
    pnl: 340,
    rMultiple: 1.35,
    grade: 'A',
  },
  {
    id: 'tr-103',
    date: 'Nov 27 · 08:50',
    symbol: 'XAUUSD',
    direction: 'BUY',
    setup: 'Liquidity Sweep',
    lotSize: 0.5,
    pnl: 490,
    rMultiple: 1.95,
    grade: 'A+',
  },
  {
    id: 'tr-102',
    date: 'Nov 26 · 15:20',
    symbol: 'US30',
    direction: 'SELL',
    setup: 'FVG',
    lotSize: 0.3,
    pnl: -250,
    rMultiple: -1.0,
    grade: 'B',
  },
];

export const INITIAL_EQUITY_SERIES: EquityPoint[] = [
  { label: 'D1', date: 'Nov 14', equity: 10000, delta: 0, rMultiple: 0, instrument: 'Start' },
  { label: 'D2', date: 'Nov 16', equity: 10380, delta: 380, rMultiple: 1.5, instrument: 'XAUUSD' },
  { label: 'D3', date: 'Nov 18', equity: 10210, delta: -170, rMultiple: -0.7, instrument: 'EURUSD' },
  { label: 'D4', date: 'Nov 19', equity: 10840, delta: 630, rMultiple: 2.5, instrument: 'NAS100' },
  { label: 'D5', date: 'Nov 21', equity: 11290, delta: 450, rMultiple: 1.8, instrument: 'XAUUSD' },
  { label: 'D6', date: 'Nov 23', equity: 11040, delta: -250, rMultiple: -1.0, instrument: 'US30' },
  { label: 'D7', date: 'Nov 25', equity: 11750, delta: 710, rMultiple: 2.8, instrument: 'XAUUSD' },
  { label: 'D8', date: 'Nov 27', equity: 12080, delta: 330, rMultiple: 1.3, instrument: 'EURUSD' },
  { label: 'D9', date: 'Nov 29', equity: 12700, delta: 620, rMultiple: 2.4, instrument: 'NAS100' },
  { label: 'D10', date: 'Today', equity: 13200, delta: 500, rMultiple: 2.0, instrument: 'XAUUSD' },
];

export interface WorkspaceStateSnapshot {
  balance: number;
  todayPnl: number;
  todayPct: number;
  todayR: number;
  trades: WorkspaceTrade[];
  equitySeries: EquityPoint[];
}

export function appendTradeToWorkspace(
  current: WorkspaceStateSnapshot,
  trade: Omit<WorkspaceTrade, 'id' | 'date'>
): WorkspaceStateSnapshot {
  const nextBalance = Math.round((current.balance + trade.pnl) * 100) / 100;
  const nextTodayPnl = Math.round((current.todayPnl + trade.pnl) * 100) / 100;
  const baseStartOfDay = Math.max(1000, current.balance - current.todayPnl);
  const nextTodayPct = Math.round((nextTodayPnl / baseStartOfDay) * 10000) / 100;
  const nextTodayR = Math.round((current.todayR + trade.rMultiple) * 100) / 100;

  const newTrade: WorkspaceTrade = {
    ...trade,
    id: `tr-${Date.now()}`,
    date: 'Just now',
  };

  const nextPoint: EquityPoint = {
    label: `D${current.equitySeries.length + 1}`,
    date: 'Live Log',
    equity: nextBalance,
    delta: trade.pnl,
    rMultiple: trade.rMultiple,
    instrument: trade.symbol,
  };

  return {
    balance: nextBalance,
    todayPnl: nextTodayPnl,
    todayPct: nextTodayPct,
    todayR: nextTodayR,
    trades: [newTrade, ...current.trades].slice(0, 12),
    equitySeries: [...current.equitySeries, nextPoint].slice(-14),
  };
}

export interface OnboardingValidationResult {
  valid: boolean;
  emailError: string | null;
}

export function validateOnboardingEmail(email: string): OnboardingValidationResult {
  const trimmed = email.trim();
  if (!trimmed) {
    return { valid: false, emailError: 'Enter your email address to reserve workspace access.' };
  }
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailPattern.test(trimmed)) {
    return { valid: false, emailError: 'Enter a valid email format (e.g. trader@desk.com).' };
  }
  return { valid: true, emailError: null };
}

/**
 * Curated set of 10 disciplined trading quotes for the 5-second minimalist Welcome Screen.
 */
export const WELCOME_QUOTES: readonly string[] = [
  'Discipline is the bridge between your edge and your equity.',
  'A calm mind sees liquidity where an anxious mind sees noise.',
  'Master your mind first, and the charts will follow.',
  'Plan the trade. Protect the drawdown. Let probability do the work.',
  'Your journal is the mirror your P&L will never lie to.',
  'Patience enters where impulse gets stopped out.',
  'Consistency is built from repeating quiet, high-probability rules.',
  'Protect your capital on red days so your edge compounds on green days.',
  'A+ setups require stillness; A+ results require unemotional execution.',
  'You do not control the candle—only your risk, your entry, and your exit.',
];

export const WELCOME_QUOTE_STORAGE_KEY = 'pipvault_last_welcome_quote_idx';

export interface SimpleStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

/**
 * Randomly selects a quote from WELCOME_QUOTES while guaranteeing it never repeats
 * the last shown quote persisted in localStorage.
 */
export function selectNonRepeatingWelcomeQuote(
  storage?: SimpleStorage | null,
  randomFn: () => number = Math.random
): { index: number; quote: string } {
  const total = WELCOME_QUOTES.length;
  let lastIndex = -1;

  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (store) {
      const raw = store.getItem(WELCOME_QUOTE_STORAGE_KEY);
      if (raw !== null) {
        const parsed = Number.parseInt(raw, 10);
        if (Number.isInteger(parsed) && parsed >= 0 && parsed < total) {
          lastIndex = parsed;
        }
      }
    }
  } catch {
    lastIndex = -1;
  }

  const candidates: number[] = [];
  for (let i = 0; i < total; i++) {
    if (i !== lastIndex) candidates.push(i);
  }

  const pickPos = Math.min(
    candidates.length - 1,
    Math.max(0, Math.floor(randomFn() * candidates.length))
  );
  const chosenIndex = candidates[pickPos] ?? 0;

  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    store?.setItem(WELCOME_QUOTE_STORAGE_KEY, String(chosenIndex));
  } catch {
    // Ignore storage write errors in restricted contexts
  }

  return { index: chosenIndex, quote: WELCOME_QUOTES[chosenIndex] };
}

/**
 * Quiet editorial quote pause quotes cycling smoothly every 6 seconds.
 */
export const EDITORIAL_PAUSE_QUOTES: readonly string[] = [
  'Your journal is the mirror your P&L will never lie to.',
  'Plan the trade. Protect the drawdown. Let probability do the work.',
];

export function getNextQuoteIndex(currentIndex: number, total: number): number {
  if (total <= 0) return 0;
  return (currentIndex + 1) % total;
}

export interface OuterMarginCandlestick {
  id: string;
  side: 'left' | 'right';
  xPct: number;
  yPct: number;
  wickHeight: number;
  bodyHeight: number;
  bodyTopOffset: number;
  bodyWidth: number;
  tone: 'emerald' | 'slate';
  variant: 'a' | 'b';
  durationSec: number;
  delaySec: number;
}

/**
 * 10 ultra-minimal depth candlesticks confined strictly to the distant outer margins
 * (x <= 9% on the left, x >= 91% on the right) at 8% opacity with 2.5px blur so they
 * never overlap or compete with centered headlines or numbers.
 */
export const OUTER_MARGIN_CANDLESTICKS: OuterMarginCandlestick[] = [
  // Left distant outer margin (5 candles)
  { id: 'om-l1', side: 'left', xPct: 2.4, yPct: 22, wickHeight: 96, bodyHeight: 42, bodyTopOffset: 24, bodyWidth: 5, tone: 'emerald', variant: 'a', durationSec: 12.4, delaySec: 0.3 },
  { id: 'om-l2', side: 'left', xPct: 4.2, yPct: 18, wickHeight: 118, bodyHeight: 56, bodyTopOffset: 28, bodyWidth: 6, tone: 'emerald', variant: 'b', durationSec: 14.2, delaySec: 2.1 },
  { id: 'om-l3', side: 'left', xPct: 6.0, yPct: 24, wickHeight: 82, bodyHeight: 30, bodyTopOffset: 22, bodyWidth: 5, tone: 'slate', variant: 'a', durationSec: 11.6, delaySec: 1.2 },
  { id: 'om-l4', side: 'left', xPct: 3.1, yPct: 68, wickHeight: 108, bodyHeight: 48, bodyTopOffset: 26, bodyWidth: 6, tone: 'emerald', variant: 'b', durationSec: 13.8, delaySec: 3.4 },
  { id: 'om-l5', side: 'left', xPct: 5.2, yPct: 64, wickHeight: 88, bodyHeight: 34, bodyTopOffset: 22, bodyWidth: 5, tone: 'slate', variant: 'a', durationSec: 15.0, delaySec: 0.9 },

  // Right distant outer margin (5 candles)
  { id: 'om-r1', side: 'right', xPct: 92.6, yPct: 16, wickHeight: 90, bodyHeight: 36, bodyTopOffset: 24, bodyWidth: 5, tone: 'slate', variant: 'b', durationSec: 13.2, delaySec: 1.5 },
  { id: 'om-r2', side: 'right', xPct: 94.5, yPct: 12, wickHeight: 122, bodyHeight: 58, bodyTopOffset: 28, bodyWidth: 6, tone: 'emerald', variant: 'a', durationSec: 11.8, delaySec: 2.8 },
  { id: 'om-r3', side: 'right', xPct: 96.4, yPct: 19, wickHeight: 98, bodyHeight: 44, bodyTopOffset: 24, bodyWidth: 5, tone: 'emerald', variant: 'b', durationSec: 14.6, delaySec: 0.6 },
  { id: 'om-r4', side: 'right', xPct: 93.4, yPct: 66, wickHeight: 112, bodyHeight: 52, bodyTopOffset: 26, bodyWidth: 6, tone: 'emerald', variant: 'a', durationSec: 12.9, delaySec: 1.9 },
  { id: 'om-r5', side: 'right', xPct: 95.6, yPct: 62, wickHeight: 84, bodyHeight: 32, bodyTopOffset: 20, bodyWidth: 5, tone: 'slate', variant: 'b', durationSec: 15.4, delaySec: 3.1 },
];
