import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const { parseLength, quote, formatUSD, formatFeet } = require('../docs/assets/pricing-engine.js');
const pricing = JSON.parse(readFileSync(new URL('../pricing.json', import.meta.url), 'utf8'));

function priced(length, selections = []) {
  return quote(pricing, length, selections);
}

test('parses feet, including a trailing unit and two decimals', () => {
  assert.deepEqual(parseLength(''), { status: 'empty' });
  assert.deepEqual(parseLength('   '), { status: 'empty' });
  assert.equal(parseLength('39.9').hundredths, 3990);
  assert.equal(parseLength('39.90').hundredths, 3990);
  assert.equal(parseLength(' 40 ft ').hundredths, 4000);
  assert.equal(parseLength('60.').hundredths, 6000);
  assert.equal(parseLength('80.00 feet').hundredths, 8000);
  assert.equal(parseLength('80.01').hundredths, 8001);
  assert.equal(parseLength('0').status, 'invalid');
  assert.equal(parseLength('-5').status, 'invalid');
  assert.equal(parseLength('abc').status, 'invalid');
  assert.equal(parseLength('20.999').status, 'invalid');
  assert.equal(parseLength('10000').status, 'invalid');
});

test('published brackets use the higher edge and include 80', () => {
  const edges = [
    ['20', 'b-20-40', 100000, 6, 'stated'],
    ['39.9', 'b-20-40', 199500, 6, 'stated'],
    ['40', 'b-40-60', 240000, 8, 'stated'],
    ['52', 'b-40-60', 312000, 8, 'stated'],
    ['52.5', 'b-40-60', 315000, 8, 'stated'],
    ['59.99', 'b-40-60', 359940, 8, 'stated'],
    ['60', 'b-60-80', 420000, 10, 'placeholder'],
    ['70', 'b-60-80', 490000, 10, 'placeholder'],
    ['80', 'b-60-80', 560000, 10, 'placeholder'],
    ['80.00', 'b-60-80', 560000, 10, 'placeholder']
  ];
  for (const [length, id, cents, hours, hoursStatus] of edges) {
    const result = priced(length);
    assert.equal(result.kind, 'priced', length);
    assert.equal(result.bracketId, id, length);
    assert.equal(result.totalCents, cents, length);
    assert.equal(result.hours, hours, length);
    assert.equal(result.hoursStatus, hoursStatus, length);
    assert.equal(formatUSD(result.totalCents).includes('$'), true);
  }
  assert.equal(formatUSD(priced('39.9').totalCents), '$1,995.00');
  assert.equal(formatUSD(priced('40').totalCents), '$2,400.00');
  assert.equal(formatFeet(3990), '39.9 ft');
  assert.equal(formatFeet(8000), '80 ft');
  assert.equal(formatFeet(8001), '80.01 ft');
});

test('lengths outside 20–80 are a custom quote with no dollar total', () => {
  for (const length of ['0.5', '19.99', '19', '80.01', '81', '90', '150']) {
    const result = priced(length);
    assert.equal(result.kind, 'custom', length);
    assert.equal(result.totalCents, null, length);
    assert.equal(result.programCents, null, length);
    assert.match(result.message, /Custom quote/);
  }
});

test('add-ons change only a priced total, and unknown ids are ignored', () => {
  const one = priced('52', [{ id: 'extra-wash', quantity: 1 }]);
  assert.equal(one.programCents, 312000);
  assert.equal(one.lines[0].demoCents, 41600);
  assert.equal(one.totalCents, 353600);
  const two = priced('52', [{ id: 'extra-wash', quantity: 2 }]);
  assert.equal(two.totalCents, 395200);
  const capped = priced('52', [{ id: 'extra-wash', quantity: 99 }]);
  assert.equal(capped.lines[0].quantity, 8);
  assert.equal(priced('52', [{ id: 'nope', quantity: 3 }]).totalCents, 312000);
  const custom = priced('90', [{ id: 'extra-wash', quantity: 2 }]);
  assert.equal(custom.kind, 'custom');
  assert.equal(custom.totalCents, null);
  assert.equal(custom.lines[0].counted, false);
  assert.equal(custom.lines[0].quantity, 2);
});

test('the engine follows the file instead of hard-coded Las Olas cuts', () => {
  const sample = {
    brackets: [
      { id: 'a', label: '10–12 ft', minFt: 10, maxFt: 12, minInclusive: true, maxInclusive: false, rateCentsPerFoot: 100, systemCheckHoursPerMonth: 1, hoursStatus: 'stated' },
      { id: 'b', label: '12–14 ft', minFt: 12, maxFt: 14, minInclusive: true, maxInclusive: true, rateCentsPerFoot: 200, systemCheckHoursPerMonth: 9, hoursStatus: 'placeholder' }
    ],
    addons: [{ id: 'wax', name: 'Wax', rateCentsPerFoot: 50 }],
    addonDefaults: { maxQuantity: 4 }
  };
  assert.equal(quote(sample, '10', []).bracketId, 'a');
  assert.equal(quote(sample, '12', []).bracketId, 'b');
  assert.equal(quote(sample, '12', []).totalCents, 2400);
  assert.equal(quote(sample, '14', []).hoursStatus, 'placeholder');
  assert.equal(quote(sample, '9', []).kind, 'custom');
  assert.equal(quote(sample, '14.01', []).kind, 'custom');
  const withWax = quote(sample, '12', [{ id: 'wax', quantity: 1 }]);
  assert.equal(withWax.totalCents, 2400 + 600);
});
