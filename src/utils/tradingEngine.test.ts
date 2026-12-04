import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EDITORIAL_PAUSE_QUOTES,
  INITIAL_EQUITY_SERIES,
  INITIAL_TRADES,
  OUTER_MARGIN_CANDLESTICKS,
  WELCOME_QUOTES,
  appendTradeToWorkspace,
  calculateTradeMetrics,
  evaluateGuardrail,
  getNextQuoteIndex,
  getPlaybookStats,
  selectNonRepeatingWelcomeQuote,
  validateOnboardingEmail,
  type SimpleStorage,
} from './tradingEngine.ts';

test('calculateTradeMetrics computes XAUUSD BUY net P&L and R-multiple accurately', () => {
  const res = calculateTradeMetrics({
    symbol: 'XAUUSD',
    direction: 'BUY',
    lotSize: 0.5,
    entry: 2642.5,
    exit: 2654.5,
    stopLoss: 2637.5,
  });

  assert.equal(res.isValid, true);
  assert.equal(res.netPnl, 600);
  assert.equal(res.riskAmount, 250);
  assert.equal(res.rMultiple, 2.4);
  assert.equal(res.moveUnits, 12);
  assert.equal(res.isProfit, true);
});

test('calculateTradeMetrics computes EURUSD SELL P&L and R-multiple accurately', () => {
  const res = calculateTradeMetrics({
    symbol: 'EURUSD',
    direction: 'SELL',
    lotSize: 1.5,
    entry: 1.0865,
    exit: 1.0825,
    stopLoss: 1.0885,
  });

  assert.equal(res.isValid, true);
  assert.equal(res.netPnl, 600);
  assert.equal(res.riskAmount, 300);
  assert.equal(res.rMultiple, 2);
  assert.equal(res.moveUnits, 40);
});

test('calculateTradeMetrics computes NAS100 losing trade as negative P&L and negative R', () => {
  const res = calculateTradeMetrics({
    symbol: 'NAS100',
    direction: 'BUY',
    lotSize: 0.5,
    entry: 21140,
    exit: 21110,
    stopLoss: 21110,
  });

  assert.equal(res.isValid, true);
  assert.equal(res.netPnl, -300);
  assert.equal(res.rMultiple, -1);
  assert.equal(res.isProfit, false);
});

test('calculateTradeMetrics rejects invalid zero lot size or zero stop distance', () => {
  const zeroLot = calculateTradeMetrics({
    symbol: 'XAUUSD',
    direction: 'BUY',
    lotSize: 0,
    entry: 2640,
    exit: 2650,
    stopLoss: 2635,
  });
  assert.equal(zeroLot.isValid, false);
  assert.ok(zeroLot.validationMessage);

  const zeroStop = calculateTradeMetrics({
    symbol: 'XAUUSD',
    direction: 'BUY',
    lotSize: 1,
    entry: 2640,
    exit: 2650,
    stopLoss: 2640,
  });
  assert.equal(zeroStop.isValid, false);
  assert.match(zeroStop.validationMessage ?? '', /Stop loss/i);
});

test('evaluateGuardrail transitions cleanly across safe, caution, and critical thresholds', () => {
  const safe = evaluateGuardrail(0.9, 3.0, 10000);
  assert.equal(safe.status, 'safe');
  assert.equal(safe.usedDollars, 90);
  assert.equal(safe.remainingDollars, 210);

  const caution = evaluateGuardrail(1.8, 3.0, 10000);
  assert.equal(caution.status, 'caution');
  assert.equal(caution.utilizationPct, 60);

  const critical = evaluateGuardrail(2.8, 3.0, 10000);
  assert.equal(critical.status, 'critical');
  assert.equal(critical.remainingDollars, 20);
});

test('getPlaybookStats returns distinct setup telemetry', () => {
  const all = getPlaybookStats('all');
  const sweep = getPlaybookStats('liquidity-sweep');
  assert.equal(all.winRate, 66.7);
  assert.equal(all.profitFactor, 3.2);
  assert.ok(sweep.winRate > all.winRate);
});

test('appendTradeToWorkspace updates balance, today P&L, trades list, and equity curve', () => {
  const next = appendTradeToWorkspace(
    {
      balance: 13200,
      todayPnl: 500,
      todayPct: 5.0,
      todayR: 2.0,
      trades: INITIAL_TRADES,
      equitySeries: INITIAL_EQUITY_SERIES,
    },
    {
      symbol: 'XAUUSD',
      direction: 'BUY',
      setup: 'Liquidity Sweep',
      lotSize: 0.5,
      pnl: 600,
      rMultiple: 2.4,
      grade: 'A+',
    }
  );

  assert.equal(next.balance, 13800);
  assert.equal(next.todayPnl, 1100);
  assert.equal(next.todayR, 4.4);
  assert.equal(next.trades[0].symbol, 'XAUUSD');
  assert.equal(next.equitySeries[next.equitySeries.length - 1].equity, 13800);
});

test('validateOnboardingEmail rejects empty and malformed emails and accepts valid emails', () => {
  assert.equal(validateOnboardingEmail('').valid, false);
  assert.equal(validateOnboardingEmail('not-an-email').valid, false);
  assert.equal(validateOnboardingEmail('trader@pipvault.io').valid, true);
});

test('selectNonRepeatingWelcomeQuote chooses from 10 quotes and never repeats last shown quote', () => {
  assert.equal(WELCOME_QUOTES.length, 10);
  const storeMap = new Map<string, string>();
  const mockStorage: SimpleStorage = {
    getItem: (k) => storeMap.get(k) ?? null,
    setItem: (k, v) => {
      storeMap.set(k, v);
    },
  };

  let prevIdx = -1;
  for (let i = 0; i < 20; i++) {
    // Even with a fixed random function returning 0, it must alternate and never repeat
    const pick = selectNonRepeatingWelcomeQuote(mockStorage, () => 0);
    assert.notEqual(pick.index, prevIdx);
    assert.ok(pick.quote.length > 10);
    prevIdx = pick.index;
  }
});

test('EDITORIAL_PAUSE_QUOTES and OUTER_MARGIN_CANDLESTICKS meet layout constraints', () => {
  assert.equal(EDITORIAL_PAUSE_QUOTES.length, 2);
  assert.equal(getNextQuoteIndex(0, EDITORIAL_PAUSE_QUOTES.length), 1);
  assert.equal(getNextQuoteIndex(1, EDITORIAL_PAUSE_QUOTES.length), 0);

  assert.ok(
    OUTER_MARGIN_CANDLESTICKS.length >= 8 && OUTER_MARGIN_CANDLESTICKS.length <= 12
  );
  for (const c of OUTER_MARGIN_CANDLESTICKS) {
    // Must stay strictly in distant outer margins (<= 10% left or >= 90% right)
    assert.ok(c.xPct <= 10 || c.xPct >= 90);
    assert.ok(c.wickHeight > c.bodyHeight);
  }
});
