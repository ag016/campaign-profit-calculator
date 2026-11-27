# Campaign Profit Calculator

**ROAS is not profit.**

Put in ad spend, cost per click, conversion rate, order value, margin, refunds
and fees. The calculator returns contribution, break-even ROAS, the cost per
customer you can actually afford, and the spend needed to hit a target profit.

Built and maintained by [Bifro Tech Inc.](https://bifro.ca)

---

## What it does

- **The real number.** Revenue minus refunds, delivery cost, payment fees and ad
  spend. A campaign is profitable or it is not; the tool does not round up.
- **Break-even ROAS.** Derived from margin, refunds and fees, not guessed at.
- **Maximum CAC.** What one customer can cost before the campaign stops adding
  money, plus the conversion rate needed at your click price.
- **A scale table.** The same unit economics at 0.5×, 1×, 2× and 3× spend, with
  an explicit warning that real auctions do not stay linear.
- **Target spend.** Enter a monthly profit target and get the spend implied by
  the current funnel, or a straight answer that it is unreachable.
- **A cost breakdown.** A waterfall from revenue to profit, so the gap is visible.

## Quick start

```bash
git clone https://github.com/ag016/campaign-profit-calculator.git
cd campaign-profit-calculator
npm test        # funnel, break-even, scaling, invalid input
npm run check   # no secrets, no network calls, no dangling DOM ids
npm start       # http://localhost:4178
```

Any static file server works. Opening `index.html` directly will not work because
browsers block ES modules on `file://`.

## Configuration

| File | What to change |
| --- | --- |
| `config.js` | Defaults, currency, wordmark, CTA |
| `lib/profit.js` | Model, break-even, scaling, target spend |
| `lib/format.js` | Money parsing and display |
| `styles.css` | Colours via the `:root` tokens |

Defaults are a Canadian e-commerce example in CAD. Change `config.defaults` for a
different starting point; the maths is currency-agnostic.

## How the math works

```
clicks        = spend ÷ CPC
orders        = clicks × conversion rate
revenue       = orders × AOV
net revenue   = revenue × (1 − refund rate)
COGS          = net revenue × (1 − margin)
fees          = net revenue × fee rate
profit        = net revenue − COGS − fees − spend

contribution  = (1 − refund rate) × (margin − fee rate)
break-even    = 1 ÷ contribution                      (ROAS on gross revenue)
max CAC       = AOV × contribution
break-even CVR= CPC ÷ max CAC
```

`spendForProfit` inverts the same model: profit is linear in spend while CPC,
conversion and AOV are held constant, so the required spend can be solved
directly.

## Changing the header, footer and logo

Every page shares one header and one footer, both driven by
[config.js](config.js).

1. Replace `assets/bifro-logo-light.png` with your own wordmark. Use a
   transparent PNG or SVG, roughly 3:1 wide, with dark artwork for the light
   paper background. Keep the filename, or point `brand.logo` at the new path.
2. Set `brand.logo` to that path. An empty string hides the image and leaves the
   product name in place.
3. Update `brand.logoAlt` so screen readers announce the right name.
4. Update `brand.product`, `brand.footerLine`, `brand.company` and `brand.url`
   for the rest of the chrome.
5. The copyright year is filled at runtime, so it never goes stale.

The markup is in `index.html`. Header and footer elements carry `data-config`
hooks that `app.js` fills from `config.js`, so a rebrand rarely touches HTML. For
a dark fork, point `brand.logo` at
`assets/bifro-logo-dark.png` and flip the CSS tokens in `:root`.

The Bifro name and logo are trademarks. If you deploy a fork, replace them with
your own unless you are Bifro.

## Theme and palette

The clay palette — `#f8eee4` paper, `#2c1609` ink,
`#a8481c` accent — is a starting point, not a fixed brand. Every visual token sits at the top of
[`styles.css`](styles.css) in `:root`:

| Token | Default | What it controls |
| --- | --- | --- |
| `--paper` | `#f8eee4` | page background and dot grid |
| `--ink` | `#2c1609` | headings, body text, rules and shadows |
| `--accent` | `#a8481c` | buttons, highlights and chart bars |
| `--line` | `#e6d5c4` | hairlines, borders and dividers |
| `--font` | Futura → Century Gothic | body text and controls |
| `--serif` | American Typewriter → Rockwell | display headings |
| `--mono` | system monospace | eyebrows, labels and figures |

Change those values and the whole page follows: cards, meters, charts, focus
rings, shadows and the background dot grid all derive from the tokens. Swap the
font stacks for any installed family, or add a `<link>` to a web font in
`index.html`. Product name, wordmark, footer copy and links are configured
separately — see [Changing the header, footer and logo](#changing-the-header-footer-and-logo).

Everything visual — palette, typography, spacing, radii and shadows — is
customizable; nothing about the design is locked. It is plain CSS with no build step: edit
`styles.css`, refresh the page.

## Privacy

No cookies, no storage, no analytics, no external assets. Inputs live in the form
and disappear on reload. `npm run check` fails the build if client code begins
making network calls.

## Deployment

GitHub Pages is wired up in
[.github/workflows/deploy-pages.yml](.github/workflows/deploy-pages.yml). It runs
the checks, stages the public files (including `assets/`) into `_site`, and
deploys on push to `main`. Enable Pages → Source: GitHub Actions once.

Any static host works. No environment variables, no server.

## Limitations

- Linear scaling. CPC rises and conversion falls as spend grows; the 3× column is
  arithmetic, not a forecast.
- One campaign, one average order value. No product mix, subscriptions or repeat
  purchases.
- Margin is a single input. It ignores shipping subsidies, returns processing and
  fixed costs.
- Refunds and fees are percentages of net revenue; fixed per-order fees are not
  modelled.
- No attribution window, incrementality or organic cannibalisation.
- Canadian defaults, but no tax handling (GST/HST is not modelled).

## Need this customised?

MIT licensed, free to use commercially. Bifro Tech Inc. builds contribution
dashboards, connects them to ad accounts and rewrites reporting around profit
instead of platform ROAS.

- **Email:** info@bifro.ca
- **Website:** [bifro.ca](https://bifro.ca)

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md)
first — commits need a DCO sign-off. Changes to the model need a test with a hand
calculation.

## Licence

MIT © [Bifro Tech Inc.](https://bifro.ca). See [LICENSE](LICENSE) and
[NOTICE.md](NOTICE.md). The Bifro name and logo are trademarks and are not
licensed by MIT.
