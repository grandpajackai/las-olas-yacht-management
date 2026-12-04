/* Pure pricing for the Las Olas vessel estimate.
   Reads pricing.json. Does not touch the network or the DOM.
   Monthly cents = round(lengthHundredths * rateCentsPerFoot / 100), half up. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.LasOlasPricing = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function divRound100(product) {
    const sign = product < 0 ? -1 : 1;
    const magnitude = Math.abs(product);
    return sign * Math.floor((magnitude + 50) / 100);
  }

  function formatUSD(cents) {
    const negative = cents < 0;
    const amount = Math.abs(Math.round(cents));
    const dollars = Math.floor(amount / 100);
    const remainder = amount % 100;
    const grouped = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (negative ? '-' : '') + '$' + grouped + '.' + String(remainder).padStart(2, '0');
  }

  function formatFeet(hundredths) {
    const negative = hundredths < 0;
    const amount = Math.abs(hundredths);
    const whole = Math.floor(amount / 100);
    const fraction = amount % 100;
    let body = String(whole);
    if (fraction !== 0) {
      body = fraction % 10 === 0
        ? whole + '.' + (fraction / 10)
        : whole + '.' + String(fraction).padStart(2, '0');
    }
    return (negative ? '-' : '') + body + ' ft';
  }

  function parseLength(raw) {
    if (raw == null) return { status: 'empty' };
    let text = String(raw).trim().toLowerCase();
    if (!text) return { status: 'empty' };
    text = text.replace(/\s+/g, '');
    text = text.replace(/\.+$/g, '');
    text = text.replace(/(feet|foot|ft)$/g, '');
    text = text.replace(/\.+$/g, '');
    if (!text) return { status: 'empty' };
    if (!/^\d+(\.\d{0,2})?$/.test(text) || text.length > 8) return { status: 'invalid' };
    const parts = text.split('.');
    const whole = parts[0];
    const fraction = parts[1] || '';
    if (whole.length > 4) return { status: 'invalid' };
    const hundredths = Number(whole) * 100 + Number((fraction + '00').slice(0, 2));
    if (!Number.isSafeInteger(hundredths)) return { status: 'invalid' };
    if (hundredths <= 0) return { status: 'invalid', reason: 'nonpositive' };
    return { status: 'ok', hundredths: hundredths };
  }

  function feetToHundredths(feet) {
    return Math.round(Number(feet) * 100);
  }

  function inBracket(hundredths, bracket) {
    const minimum = feetToHundredths(bracket.minFt);
    const maximum = feetToHundredths(bracket.maxFt);
    const aboveFloor = bracket.minInclusive ? hundredths >= minimum : hundredths > minimum;
    const belowCeiling = bracket.maxInclusive ? hundredths <= maximum : hundredths < maximum;
    return aboveFloor && belowCeiling;
  }

  function cleanQuantity(value, maximum) {
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0) return 0;
    return Math.min(maximum, Math.floor(number));
  }

  function coverageLabel(pricing) {
    const brackets = pricing.brackets || [];
    if (!brackets.length) return 'the published brackets';
    const first = brackets[0];
    const last = brackets[brackets.length - 1];
    return first.minFt + '–' + last.maxFt + ' ft';
  }

  function quote(pricing, lengthRaw, selections) {
    const parsed = parseLength(lengthRaw);
    const brackets = Array.isArray(pricing && pricing.brackets) ? pricing.brackets : [];
    const addons = Array.isArray(pricing && pricing.addons) ? pricing.addons : [];
    const defaults = (pricing && pricing.addonDefaults) || {};
    const base = {
      kind: parsed.status,
      hundredths: parsed.status === 'ok' ? parsed.hundredths : null,
      lengthLabel: parsed.status === 'ok' ? formatFeet(parsed.hundredths) : null,
      bracketId: null,
      bracketLabel: null,
      rateCentsPerFoot: null,
      hours: null,
      hoursStatus: null,
      programCents: null,
      totalCents: null,
      lines: [],
      message: ''
    };

    if (parsed.status === 'empty') {
      base.message = 'Enter a length in feet to see the monthly estimate.';
      return base;
    }
    if (parsed.status === 'invalid') {
      base.message = parsed.reason === 'nonpositive'
        ? 'Enter a length greater than zero. For example, 52 or 39.9.'
        : 'Use a length in feet, up to two decimal places. For example, 52 or 39.9.';
      return base;
    }

    const bracket = brackets.find(function (item) { return inBracket(parsed.hundredths, item); }) || null;
    const chosen = Array.isArray(selections) ? selections : [];

    function lineFor(addon, quantity) {
      const product = parsed.hundredths * addon.rateCentsPerFoot * quantity;
      return {
        id: addon.id,
        name: addon.name,
        quantity: quantity,
        demoCents: divRound100(product),
        counted: Boolean(bracket)
      };
    }

    const lines = [];
    chosen.forEach(function (selection) {
      const addon = addons.find(function (item) { return item.id === selection.id; });
      if (!addon || !Number.isInteger(addon.rateCentsPerFoot)) return;
      const maximum = Number.isInteger(addon.maxQuantity) ? addon.maxQuantity : (defaults.maxQuantity || 8);
      const quantity = cleanQuantity(selection.quantity, maximum);
      if (!quantity) return;
      lines.push(lineFor(addon, quantity));
    });
    base.lines = lines;

    if (!bracket) {
      const span = coverageLabel(pricing);
      base.kind = 'custom';
      base.bracketLabel = 'Outside published brackets';
      base.message = 'Custom quote. Published brackets cover ' + span + '. Lengths outside that span are quoted individually.';
      return base;
    }

    if (!Number.isInteger(bracket.rateCentsPerFoot)) {
      base.kind = 'invalid';
      base.message = 'This estimate is unavailable until the pricing file is corrected.';
      return base;
    }

    const programCents = divRound100(parsed.hundredths * bracket.rateCentsPerFoot);
    const addonCents = lines.reduce(function (sum, line) { return sum + line.demoCents; }, 0);
    base.kind = 'priced';
    base.bracketId = bracket.id;
    base.bracketLabel = bracket.label;
    base.rateCentsPerFoot = bracket.rateCentsPerFoot;
    base.hours = bracket.systemCheckHoursPerMonth;
    base.hoursStatus = bracket.hoursStatus;
    base.programCents = programCents;
    base.totalCents = programCents + addonCents;
    base.message = 'Basic management before add-ons: ' + formatUSD(programCents) + '.';
    return base;
  }

  return {
    parseLength: parseLength,
    quote: quote,
    formatUSD: formatUSD,
    formatFeet: formatFeet
  };
});
