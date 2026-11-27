export const config = {
  brand: {
    product: 'Campaign Profit',
    logo: 'assets/bifro-logo-light.png',
    logoAlt: 'Bifro',
    tagline: 'ROAS is not profit.',
    footerLine: 'Practical tools for Canadian small businesses.',
    company: 'Bifro Tech Inc.',
    url: 'https://bifro.ca',
  },

  currency: {
    code: 'CAD',
    locale: 'en-CA',
    symbol: '$',
  },

  /** Prefilled example. Values are strings so the form reads naturally. */
  defaults: {
    spend: '10,000',
    cpc: '2.00',
    conversionRate: '2.5',
    aov: '200',
    margin: '60',
    refundRate: '5',
    feeRate: '3',
    targetProfit: '',
  },

  cta: {
    heading: 'Want the account audited against these numbers?',
    body: 'We rebuild campaigns around contribution, not the ROAS dashboard. Canadian accounts, plain reporting.',
    label: 'Talk to Bifro',
    url: 'https://bifro.ca',
    rel: 'noopener',
  },
};
