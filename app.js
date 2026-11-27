import { config } from './config.js';
import { calculateCampaign, scaleScenarios, spendForProfit } from './lib/profit.js';
import { parseAmount, parsePercent, formatMoney, formatMultiple, formatPercent } from './lib/format.js';

const FIELDS = {
  spend: document.querySelector('#spend'),
  cpc: document.querySelector('#cpc'),
  conversionRate: document.querySelector('#conversion-rate'),
  aov: document.querySelector('#aov'),
  margin: document.querySelector('#margin'),
  refundRate: document.querySelector('#refund-rate'),
  feeRate: document.querySelector('#fee-rate'),
  targetProfit: document.querySelector('#target-profit'),
};

const form = document.querySelector('#profit-form');
const results = document.querySelector('#results');
const verdict = document.querySelector('#verdict');
const verdictHint = document.querySelector('#verdict-hint');
const statList = document.querySelector('#stat-list');
const waterfall = document.querySelector('#waterfall');
const scaleBody = document.querySelector('#scale-body');
const warnings = document.querySelector('#warnings');
const targetPanel = document.querySelector('#target-panel');
const targetValue = document.querySelector('#target-value');
const targetHint = document.querySelector('#target-hint');
const formError = document.querySelector('#form-error');

const money = (value) => formatMoney(value, config.currency);
const percent = (value) => formatPercent(value, 2);

function readInput() {
  return {
    spend: parseAmount(FIELDS.spend.value),
    cpc: parseAmount(FIELDS.cpc.value),
    conversionRate: parsePercent(FIELDS.conversionRate.value),
    aov: parseAmount(FIELDS.aov.value),
    margin: parsePercent(FIELDS.margin.value),
    refundRate: parsePercent(FIELDS.refundRate.value),
    feeRate: parsePercent(FIELDS.feeRate.value),
  };
}

function stat(label, value, note) {
  return `<li><span class="label">${label}</span><strong>${value}</strong>${
    note ? `<span class="note">${note}</span>` : ''
  }</li>`;
}

function renderWaterfall(result) {
  const rows = [
    { label: 'Revenue', value: result.revenue, sign: 1 },
    { label: 'Refunds', value: -result.refunds, sign: -1 },
    { label: 'Delivery cost', value: -result.cogs, sign: -1 },
    { label: 'Payment fees', value: -result.fees, sign: -1 },
    { label: 'Ad spend', value: -result.input.spend, sign: -1 },
  ];
  const max = Math.max(result.revenue, 1);

  waterfall.innerHTML = rows
    .map(
      (row) => `
      <div class="waterfall-row">
        <span class="waterfall-label">${row.label}</span>
        <div class="waterfall-track">
          <span class="waterfall-bar ${row.sign < 0 ? 'is-negative' : ''}" style="width:${Math.min(
            100,
            (Math.abs(row.value) / max) * 100,
          )}%"></span>
        </div>
        <span class="waterfall-value ${row.sign < 0 ? 'negative' : 'positive'}">${money(row.value)}</span>
      </div>`,
    )
    .join('');

  waterfall.insertAdjacentHTML(
    'beforeend',
    `<div class="waterfall-row is-total">
      <span class="waterfall-label">Profit</span>
      <div class="waterfall-track"><span class="waterfall-bar is-total" style="width:${Math.min(
        100,
        (Math.abs(result.profit) / max) * 100,
      )}%"></span></div>
      <span class="waterfall-value ${result.profit >= 0 ? 'positive' : 'negative'}">${money(result.profit)}</span>
    </div>`,
  );
}

function render(input, result, scale) {
  results.hidden = false;
  formError.hidden = true;

  verdict.textContent = `${result.profit >= 0 ? '+' : '−'}${money(Math.abs(result.profit))}`;
  verdict.className = `verdict ${result.profit >= 0 ? 'is-positive' : 'is-negative'}`;
  verdictHint.textContent = result.profit >= 0
    ? `Profit on ${money(result.input.spend)} of spend, after refunds, delivery and fees.`
    : `Loss on ${money(result.input.spend)} of spend. The campaign does not cover its own costs.`;

  statList.innerHTML = [
    stat('Revenue', money(result.revenue), `${Math.round(result.orders).toLocaleString(config.currency.locale)} orders`),
    stat('Net revenue', money(result.netRevenue), `${percent(result.input.refundRate)} refunded`),
    stat('ROAS', formatMultiple(result.roas), `break-even ${formatMultiple(result.breakEvenRoas)}`),
    stat('Cost per customer', money(result.cac), `max ${money(result.breakEvenCpa)}`),
    stat('Profit per order', money(result.profitPerOrder), `${percent(result.marginPercent)} of net revenue`),
    stat('Clicks', Math.round(result.clicks).toLocaleString(config.currency.locale), `${percent(result.input.cvr)} convert`),
  ].join('');

  renderWaterfall(result);

  scaleBody.innerHTML = scale.scenarios
    .map(
      (scenario) => `
      <tr${scenario.multiplier === 1 ? ' class="is-current"' : ''}>
        <td>${money(scenario.spend)}<span class="multiplier">${scenario.multiplier}×</span></td>
        <td class="numeric">${Math.round(scenario.orders).toLocaleString(config.currency.locale)}</td>
        <td class="numeric">${money(scenario.revenue)}</td>
        <td class="numeric ${scenario.profit >= 0 ? 'positive' : 'negative'}">${money(scenario.profit)}</td>
        <td class="numeric">${formatMultiple(scenario.roas)}</td>
        <td class="numeric">${money(scenario.cac)}</td>
      </tr>`,
    )
    .join('');

  warnings.innerHTML =
    result.warnings.length || !result.profitable
      ? `<ul class="warnings">
          ${result.warnings.map((warning) => `<li>${escapeHtml(warning)}</li>`).join('')}
          ${
            !result.profitable && result.contributionRate > 0
              ? `<li>The gap is ${money(Math.abs(result.profit))} a month. Either raise order value, improve conversion, or cut the click price.</li>`
              : ''
          }
        </ul>`
      : '';

  const target = parseAmount(FIELDS.targetProfit.value);
  if (Number.isFinite(target) && target > 0) {
    const needed = spendForProfit(input, target);
    targetPanel.hidden = false;
    if (needed.ok) {
      targetValue.textContent = money(needed.spend);
      targetHint.textContent = `At this CPC, conversion rate and margin, that spend produces roughly ${money(
        target,
      )} of profit. It ignores auction pressure and creative fatigue.`;
    } else {
      targetValue.textContent = 'Not reachable';
      targetHint.textContent = needed.errors[0];
    }
  } else {
    targetPanel.hidden = true;
  }

  window.__profit = result;
}

function escapeHtml(text) {
  return String(text ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
}

function update() {
  const input = readInput();
  const result = calculateCampaign(input);

  if (!result.ok) {
    results.hidden = true;
    verdict.textContent = '—';
    verdict.className = 'verdict';
    verdictHint.textContent = 'Check the highlighted inputs.';
    formError.hidden = false;
    formError.textContent = result.errors[0];
    statList.innerHTML = '';
    return;
  }

  const scale = scaleScenarios(input);
  render(input, result, scale);
}

let timer;
form.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(update, 120);
});

form.addEventListener('submit', (event) => event.preventDefault());

document.querySelector('#reset').addEventListener('click', () => {
  for (const [key, value] of Object.entries(config.defaults)) {
    FIELDS[key].value = value;
  }
  update();
  FIELDS.spend.focus();
});

document.querySelector('#print').addEventListener('click', () => window.print());

/* -------------------------------------------------------------------- boot */

document.querySelectorAll('[data-config="logo"]').forEach((img) => {
  if (config.brand.logo) {
    img.src = config.brand.logo;
    img.alt = config.brand.logoAlt;
  } else {
    img.hidden = true;
  }
});
document.querySelectorAll('[data-config="product"]').forEach((node) => {
  node.textContent = config.brand.product;
});
document.querySelectorAll('[data-config="footer-line"]').forEach((node) => {
  node.textContent = config.brand.footerLine;
});
document.querySelectorAll('[data-config="company"]').forEach((node) => {
  node.textContent = config.brand.company;
});
document.querySelectorAll('[data-config="year"]').forEach((node) => {
  node.textContent = String(new Date().getFullYear());
});
document.title = `${config.brand.product} — ${config.brand.tagline}`;

if (config.cta?.url) {
  const aside = document.createElement('aside');
  aside.className = 'cta';
  aside.innerHTML = `<h3>${escapeHtml(config.cta.heading)}</h3><p>${escapeHtml(
    config.cta.body,
  )}</p><a class="button" href="${escapeHtml(config.cta.url)}" rel="${escapeHtml(
    config.cta.rel,
  )}">${escapeHtml(config.cta.label)}</a>`;
  document.querySelector('.method').after(aside);
}

update();
