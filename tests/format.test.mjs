import test from 'node:test';
import assert from 'node:assert/strict';

import {
  parseAmount,
  parsePercent,
  formatMoney,
  formatCompact,
  formatPercent,
  formatMultiple,
} from '../lib/format.js';

const closeTo = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} is not close to ${expected}`);

test('parseAmount understands plain numbers', () => {
  assert.equal(parseAmount('500000'), 500_000);
  assert.equal(parseAmount(' 2,500 '), 2_500);
  assert.equal(parseAmount('$120,000'), 120_000);
  assert.equal(parseAmount('0.5'), 0.5);
  assert.equal(parseAmount(42), 42);
});

test('parseAmount understands k/m/b shorthand', () => {
  assert.equal(parseAmount('75k'), 75_000);
  assert.equal(parseAmount('75 K'), 75_000);
  assert.equal(parseAmount('1.2m'), 1_200_000);
  assert.equal(parseAmount('2 mn'), 2_000_000);
  assert.equal(parseAmount('1bn'), 1_000_000_000);
  assert.equal(parseAmount('$12k'), 12_000);
});

test('parseAmount rejects junk instead of guessing', () => {
  for (const value of ['', '   ', 'abc', '5k extra', 'k', '--5', '5L', null, undefined, NaN]) {
    assert.ok(Number.isNaN(parseAmount(value)), `expected NaN for ${String(value)}`);
  }
});

test('parsePercent treats typed values as percentages', () => {
  closeTo(parsePercent('35'), 0.35);
  closeTo(parsePercent('35%'), 0.35);
  closeTo(parsePercent('0.35'), 0.0035);
  closeTo(parsePercent('3.5'), 0.035);
  assert.ok(Number.isNaN(parsePercent('sixty')));
});

test('parsePercent accepts fractions passed from code', () => {
  closeTo(parsePercent(35), 0.35);
  closeTo(parsePercent(0.65), 0.65);
  assert.ok(Number.isNaN(parsePercent(NaN)));
});

test('formatMoney uses Canadian dollars by default', () => {
  assert.equal(formatMoney(500000), '$500,000');
  assert.match(formatMoney(5000, { locale: 'en-US', currency: 'USD' }), /\$5,000/);
  assert.equal(formatMoney(NaN), '—');
});

test('formatCompact produces readable shorthand', () => {
  assert.equal(formatCompact(500_000), '$500K');
  assert.equal(formatCompact(1_500_000), '$1.5M');
  assert.equal(formatCompact(12_000_000), '$12M');
  assert.equal(formatCompact(9_500), '$9.5K');
  assert.equal(formatCompact(800), '$800');
  assert.equal(formatCompact(250_000, { symbol: '€' }), '€250K');
});

test('formatPercent does not round small values to zero', () => {
  assert.equal(formatPercent(0.35), '35%');
  assert.equal(formatPercent(0.035), '3.5%');
  assert.equal(formatPercent(0.0004), '0.04%');
  assert.equal(formatPercent(0.35, 0), '35%');
});

test('formatMultiple trims trailing zeroes', () => {
  assert.equal(formatMultiple(2.5), '2.5x');
  assert.equal(formatMultiple(2), '2x');
  assert.equal(formatMultiple(2.345), '2.35x');
});
