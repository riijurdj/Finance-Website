const {
  calculateRSI, calculateMACD, calculateMA, detectVolumeSpike, applySignalRules,
} = require('../services/signal.service');

describe('calculateRSI', () => {
  it('returns null with fewer than period+1 closes', () => {
    expect(calculateRSI([1, 2, 3], 14)).toBeNull();
  });

  it('returns 100 for a strictly increasing price series (all gains, no losses)', () => {
    const closes = Array.from({ length: 20 }, (_, i) => 100 + i);
    expect(calculateRSI(closes, 14)).toBe(100);
  });

  it('returns 0 for a strictly decreasing price series (all losses, no gains)', () => {
    const closes = Array.from({ length: 20 }, (_, i) => 200 - i);
    expect(calculateRSI(closes, 14)).toBe(0);
  });

  it('returns a mid-range value for a choppy series', () => {
    const closes = [100, 102, 101, 103, 102, 104, 103, 105, 104, 106, 105, 107, 106, 108, 107];
    const rsi = calculateRSI(closes, 14);
    expect(rsi).toBeGreaterThan(0);
    expect(rsi).toBeLessThan(100);
  });
});

describe('calculateMA', () => {
  it('returns null with fewer closes than the period', () => {
    expect(calculateMA([1, 2, 3], 5)).toBeNull();
  });

  it('averages exactly the most recent N closes', () => {
    const closes = Array.from({ length: 60 }, (_, i) => i + 1); // 1..60
    // last 20 closes are 41..60, average = (41+60)/2 = 50.5
    expect(calculateMA(closes, 20)).toBeCloseTo(50.5, 5);
  });

  it('ignores closes older than the window', () => {
    const closes = [1000, 1000, 1000, 10, 20, 30]; // only last 3 should count
    expect(calculateMA(closes, 3)).toBeCloseTo(20, 5);
  });
});

describe('calculateMACD', () => {
  it('returns null with fewer than slowPeriod+signalPeriod closes', () => {
    const closes = Array.from({ length: 30 }, (_, i) => 100 + i);
    expect(calculateMACD(closes)).toBeNull();
  });

  it('is bullish (positive histogram) deep into a sustained uptrend', () => {
    const closes = Array.from({ length: 80 }, (_, i) => 100 + i * 2);
    const result = calculateMACD(closes);
    expect(result.histogram).toBeGreaterThan(0);
  });

  it('is bearish (negative histogram) deep into a sustained downtrend', () => {
    const closes = Array.from({ length: 80 }, (_, i) => 500 - i * 2);
    const result = calculateMACD(closes);
    expect(result.histogram).toBeLessThan(0);
  });

  it('histogram is exactly macd - signal', () => {
    const closes = Array.from({ length: 60 }, (_, i) => 100 + Math.sin(i / 3) * 10);
    const result = calculateMACD(closes);
    expect(result.histogram).toBeCloseTo(result.macd - result.signal, 8);
  });
});

describe('detectVolumeSpike', () => {
  it('returns false with insufficient history', () => {
    expect(detectVolumeSpike([100, 200, 300])).toBe(false);
  });

  it('returns false when volume is in line with the recent average', () => {
    const volumes = Array(20).fill(1000).concat([1100]); // today only 10% above average
    expect(detectVolumeSpike(volumes)).toBe(false);
  });

  it('returns true when volume is more than 2x the recent average', () => {
    const volumes = Array(20).fill(1000).concat([2500]); // today 2.5x average
    expect(detectVolumeSpike(volumes)).toBe(true);
  });
});

describe('applySignalRules', () => {
  it('returns BUY when RSI is oversold, price is above the 50MA, and MACD is bullish', () => {
    expect(applySignalRules(30, 110, 105, 100, 5)).toBe('BUY');
  });

  it('returns SELL when RSI is overbought, price is below the 20MA, and MACD is bearish', () => {
    expect(applySignalRules(75, 95, 100, 90, -5)).toBe('SELL');
  });

  it('returns HOLD when RSI is oversold but MACD is still bearish (no confirmation)', () => {
    expect(applySignalRules(30, 110, 105, 100, -5)).toBe('HOLD');
  });

  it('returns HOLD when RSI is oversold but price is below the 50MA', () => {
    expect(applySignalRules(30, 90, 105, 100, 5)).toBe('HOLD');
  });

  it('returns HOLD when indicators are all in neutral range', () => {
    expect(applySignalRules(50, 100, 100, 100, 0)).toBe('HOLD');
  });
});
