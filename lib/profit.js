/**
 * Campaign unit economics.
 *
 * All inputs are monthly and in the configured currency. The model is a single
 * funnel — spend → clicks → orders → revenue → contribution — with refunds and
 * payment fees applied to revenue before margin. No curve fitting, no forecast.
 */

export function calculateCampaign(input) {
  const errors = [];

  const spend = Number(input.spend);
  const cpc = Number(input.cpc);
  const cvr = Number(input.conversionRate);
  const aov = Number(input.aov);
  const margin = Number(input.margin);
  const refundRate = Number(input.refundRate);
  const feeRate = Number(input.feeRate);

  if (!Number.isFinite(spend) || spend < 0) errors.push('Ad spend must be zero or more.');
  if (!Number.isFinite(cpc) || cpc <= 0) errors.push('Cost per click must be above zero.');
  if (!Number.isFinite(cvr) || cvr <= 0 || cvr > 1) errors.push('Conversion rate must be between 0.01% and 100%.');
  if (!Number.isFinite(aov) || aov <= 0) errors.push('Average order value must be above zero.');
  if (!Number.isFinite(margin) || margin <= 0 || margin > 1) errors.push('Gross margin must be between 1% and 100%.');
  if (!Number.isFinite(refundRate) || refundRate < 0 || refundRate >= 1) errors.push('Refund rate must be between 0% and 99%.');
  if (!Number.isFinite(feeRate) || feeRate < 0 || feeRate >= 0.5) errors.push('Payment fee must be between 0% and 50%.');

  if (errors.length) return { ok: false, errors };

  const clicks = spend / cpc;
  const orders = clicks * cvr;
  const revenue = orders * aov;
  const refunds = revenue * refundRate;
  const netRevenue = revenue - refunds;
  const cogs = netRevenue * (1 - margin);
  const fees = netRevenue * feeRate;
  const profit = netRevenue - cogs - fees - spend;

  const contributionRate = (1 - refundRate) * (margin - feeRate);
  const breakEvenRoas = contributionRate > 0 ? 1 / contributionRate : Infinity;
  const breakEvenCpa = aov * contributionRate;
  const breakEvenCvr = cpc / breakEvenCpa;
  const roas = spend > 0 ? revenue / spend : 0;
  const netRoas = spend > 0 ? netRevenue / spend : 0;
  const cac = orders > 0 ? spend / orders : 0;
  const profitPerOrder = orders > 0 ? profit / orders : 0;
  const marginPercent = netRevenue > 0 ? profit / netRevenue : 0;

  const warnings = [];
  if (contributionRate <= 0) {
    warnings.push(
      'After refunds, fees and delivery cost there is no contribution left. No amount of ad spend fixes this.',
    );
  } else if (cvr < breakEvenCvr) {
    warnings.push(
      `At this click price you need a ${(breakEvenCvr * 100).toFixed(2)}% conversion rate to break even; you entered ${(
        cvr * 100
      ).toFixed(2)}%.`,
    );
  }
  if (spend === 0) warnings.push('Spend is zero, so there are no clicks, orders or revenue to report.');

  return {
    ok: true,
    errors,
    warnings,
    input: { spend, cpc, cvr, aov, margin, refundRate, feeRate },
    clicks,
    orders,
    revenue,
    refunds,
    netRevenue,
    cogs,
    fees,
    profit,
    roas,
    netRoas,
    cac,
    profitPerOrder,
    marginPercent,
    contributionRate,
    breakEvenRoas,
    breakEvenCpa,
    breakEvenCvr,
    profitable: profit > 0,
  };
}

/**
 * Scale the same unit economics across spend levels.
 * Conversion rate and CPC are held constant on purpose: this shows the
 * arithmetic, not a promise that the auction will cooperate.
 */
export function scaleScenarios(input, multipliers = [0.5, 1, 2, 3]) {
  const base = calculateCampaign(input);
  if (!base.ok) return { ok: false, errors: base.errors, scenarios: [] };

  const scenarios = multipliers.map((multiplier) => {
    const scaled = calculateCampaign({ ...input, spend: base.input.spend * multiplier });
    return {
      multiplier,
      spend: scaled.input.spend,
      revenue: scaled.revenue,
      profit: scaled.profit,
      roas: scaled.roas,
      cac: scaled.cac,
      orders: scaled.orders,
    };
  });

  return { ok: true, scenarios };
}

/** Spend required to reach a target monthly profit, or null if impossible. */
export function spendForProfit(input, targetProfit) {
  const base = calculateCampaign({ ...input, spend: 1 });
  if (!base.ok) return { ok: false, errors: base.errors };

  // With spend = 1, revenue − refunds − COGS − fees is the contribution per
  // dollar of spend. Profit(S) = S × contribution − S.
  const contributionPerSpend = base.revenue - base.refunds - base.cogs - base.fees;
  const perSpend = contributionPerSpend - 1;
  const target = Number(targetProfit);

  if (!Number.isFinite(target)) return { ok: false, errors: ['Target profit must be a number.'] };
  if (perSpend <= 0) return { ok: false, errors: ['This campaign loses money at every spend level.'] };

  return { ok: true, spend: target / perSpend, profitable: true };
}
