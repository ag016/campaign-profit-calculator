# AGENTS.md

Notes for anyone — human or agent — changing this repository.

## What this is

A static campaign profit model: spend → clicks → orders → revenue → contribution.
No build step, no dependencies, no server, no network calls.

## Layout

```
index.html        inputs, result panel, waterfall, scale table, method
styles.css        tokens plus calculator components
config.js         defaults, currency, wordmark, CTA
lib/profit.js     calculateCampaign(), scaleScenarios(), spendForProfit()
lib/format.js     parseAmount(), parsePercent(), money and multiple formatting
app.js            field binding, rendering, target spend, print
tests/            node:test suites for the model and formatting
scripts/check.mjs static checks (run in CI)
```

## Commands

```bash
npm test        # funnel, break-even, scaling, target spend, formatting
npm run check   # secret scan, offline check, DOM id and asset checks
npm run verify  # both, in CI order
npm start       # http://localhost:4178
```

## Rules

1. **Profit is the headline.** ROAS is a supporting metric. Do not promote it to
   the verdict or hide refunds and fees to make a number look better.
2. **The model stays pure.** Funnel maths lives in `lib/profit.js` and is tested
   against hand calculations. `app.js` reads fields and renders only.
3. **Label the linear assumption.** The scale table must keep the warning that
   CPC and conversion are held constant. Never present it as a forecast.
4. **Break-even is derived, not configured.** It comes from margin, refunds and
   fees. Do not add a "target ROAS" input that bypasses contribution.
5. **Missing or invalid input hides results.** Errors are visible and the stale
   numbers are removed; never render a previous campaign's profit next to new
   invalid inputs.
6. **Currency is plural.** Change `config.currency` and the defaults together,
   and check `formatMoney` and the placeholders.
7. **Accessibility is part of done.** Labels with units, visible focus, result
   panel `aria-live`, and a print stylesheet that keeps the breakdown.
8. **Keep the brand chrome standard.** Swap copy and the wordmark through
   `config.js` (`brand.*`), not with one-off HTML edits; changing the logo should
   stay a one-line change.

## Design tokens

The interface is themed entirely through CSS custom properties at the top of
`styles.css` (`:root`). Each tool has its own base palette and type pairing; both
are documented in `README.md` as public customization points, so treat them as
configuration rather than incidental styling.

- Use `var(--paper)`, `var(--ink)`, `var(--accent)`, `var(--line)`, `var(--font)`,
  `var(--serif)` and `var(--mono)` in rules. Do not hardcode hex values outside
  `:root`, or a retheme will leave stray colours behind.
- For transparency over ink, use
  `color-mix(in srgb, var(--ink) N%, transparent)` instead of a fixed `rgba()` so
  the tint follows the palette.
- `--paper` and the `theme-color` meta in `index.html` must match.
- Structure is stable; colours, fonts, radii and shadows are editable. The
  semantic HTML, the no-network rule and the tests are not.

## Tests

`node --test tests/*.test.mjs`. The suite asserts the funnel identities, a hand
calculation of profit, break-even ROAS/CAC/CVR, zero-contribution handling,
zero spend, invalid inputs, scaling linearity and target-spend inversion.
