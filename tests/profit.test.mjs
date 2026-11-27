import test from 'node:test';
import assert from 'node:assert/strict';

import { calculateCampaign, scaleScenarios, spendForProfit } from '../lib/profit.js';

// spend 10,000 / CPC 2 = 5,000 clicks; 2.5% = 125 orders; AOV 200 = 25,000 revenue.
const base = {
  spend: 10_000,
  cpc: 2,
  conversionRate: 0.025,
  aov: 200,
  margin: 0.6,
  refundRate: 0.05,
  feeRate: 0.03,
};

const close = (actual, expected, tolerance = 1e-9) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not close to ${expected}`);

test('the funnel multiplies through', () => {
  const result = calculateCampaign(base);
  assert.equal(result.ok, true);
  assert.equal(result.clicks, 5_000);
  assert.equal(result.orders, 125);
  assert.equal(result.revenue, 25_000);
  close(result.refunds, 1_250);
  close(result.netRevenue, 23_750);
  close(result.cogs, 9_500);
  close(result.fees, 712.5);
  close(result.profit, 3_537.5);
  assert.equal(result.profitable, true);
});

test('ROAS, CAC and per-order profit are consistent', () => {
  const result = calculateCampaign(base);
  assert.equal(result.roas, 2.5);
  close(result.netRoas, 2.375);
  close(result.cac, 80);
  close(result.profitPerOrder, 28.3);
  close(result.marginPercent, 0.14894736842105264);
});

test('break-even is derived from refunds, fees and margin', () => {
  const result = calculateCampaign(base);
  const contribution = (1 - 0.05) * (0.6 - 0.03);
  close(result.contributionRate, contribution);
  close(result.breakEvenRoas, 1 / contribution);
  close(result.breakEvenCpa, 200 * contribution);
  close(result.breakEvenCvr, 2 / (200 * contribution));
});

test('a campaign below break-even reports a loss and a conversion warning', () => {
  const result = calculateCampaign({ ...base, conversionRate: 0.01 });
  assert.equal(result.profitable, false);
  assert.ok(result.profit < 0);
  assert.ok(result.warnings.some((warning) => /conversion rate/i.test(warning)));
});

test('zero contribution is called out as unfixable', () => {
  const result = calculateCampaign({ ...base, margin: 0.03, feeRate: 0.03 });
  assert.equal(result.ok, true);
  assert.equal(result.contributionRate, 0);
  assert.equal(result.breakEvenRoas, Infinity);
  assert.ok(result.warnings.some((warning) => /no contribution/i.test(warning)));
});

test('zero spend is allowed and produces an empty campaign', () => {
  const result = calculateCampaign({ ...base, spend: 0 });
  assert.equal(result.ok, true);
  assert.equal(result.clicks, 0);
  assert.equal(result.orders, 0);
  assert.equal(result.revenue, 0);
  assert.equal(result.profit, 0);
  assert.ok(result.warnings.some((warning) => /spend is zero/i.test(warning)));
});

test('invalid inputs return errors instead of numbers', () => {
  const cases = [
    { ...base, spend: -1 },
    { ...base, cpc: 0 },
    { ...base, conversionRate: 0 },
    { ...base, conversionRate: 1.5 },
    { ...base, aov: 0 },
    { ...base, margin: 0 },
    { ...base, margin: 1.2 },
    { ...base, refundRate: -0.1 },
    { ...base, refundRate: 1 },
    { ...base, feeRate: 0.6 },
  ];
  for (const input of cases) {
    const result = calculateCampaign(input);
    assert.equal(result.ok, false);
    assert.ok(result.errors.length > 0);
  }
});

test('scaling holds the unit economics constant', () => {
  const { ok, scenarios } = scaleScenarios(base, [0.5, 1, 2]);
  assert.equal(ok, true);
  assert.equal(scenarios.length, 3);
  close(scenarios[0].revenue, 12_500);
  close(scenarios[1].profit, 3_537.5);
  close(scenarios[2].revenue, 50_000);
  close(scenarios[2].profit, 3_537.5 * 2);
  assert.deepEqual(
    scenarios.map((s) => s.roas),
    [2.5, 2.5, 2.5],
  );
});

test('scaling refuses invalid input', () => {
  const result = scaleScenarios({ ...base, cpc: 0 });
  assert.equal(result.ok, false);
  assert.deepEqual(result.scenarios, []);
});

test('spend for a target profit inverts the contribution', () => {
  const result = spendForProfit(base, 1_000);
  assert.equal(result.ok, true);
  const verified = calculateCampaign({ ...base, spend: result.spend });
  close(verified.profit, 1_000, 1e-6);
});

test('spend for profit refuses a loss-making campaign', () => {
  const result = spendForProfit({ ...base, conversionRate: 0.001 }, 1_000);
  assert.equal(result.ok, false);
  assert.match(result.errors[0], /loses money/i);
});
