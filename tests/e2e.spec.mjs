import { expect, test } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';

const banned = [/Essential Care/i, /Coastal Care/i, /Sportfish/i, /Complete Management/i];

async function settle(page) {
  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
    for (const img of document.images) {
      if (img.loading === 'lazy') img.loading = 'eager';
    }
    await Promise.race([
      Promise.all([...document.images].map(img => img.decode().catch(() => undefined))),
      new Promise(resolve => setTimeout(resolve, 2500)),
    ]);
  });
}

async function shot(page, name) {
  const directory = process.env.SHOT_DIR;
  if (!directory) return;
  mkdirSync(directory, { recursive: true });
  const project = test.info().project.name;
  await page.screenshot({ path: `${directory}/${name}_${project}.png`, fullPage: true });
}

async function expectNoOverflow(page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(extra).toBeLessThanOrEqual(1);
}

async function noindex(page) {
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
}

test.beforeEach(async ({ page }) => {
  const leaks = [];
  page.on('request', request => {
    const host = new URL(request.url()).hostname;
    if (host !== '127.0.0.1' && host !== 'localhost') leaks.push(request.url());
  });
  page._leaks = leaks;
});

test.afterEach(async ({ page }) => {
  expect(page._leaks, 'no third-party requests').toEqual([]);
});

test('home, about, and pricing tell one program and name the owners', async ({ page }) => {
  await page.goto('./');
  await settle(page);
  await noindex(page);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('A captain and a mechanic.').first()).toBeVisible();
  await expect(page.getByText('Captain [Name — needs Las Olas confirmation]')).toBeVisible();
  await expect(page.getByText('Mechanic [Name — needs Las Olas confirmation]')).toBeVisible();
  await expect(page.getByText('To confirm with Las Olas').first()).toBeVisible();
  await expect(page.getByText('$50').first()).toBeVisible();
  await expect(page.getByText('$60').first()).toBeVisible();
  await expect(page.getByText('$70').first()).toBeVisible();
  const homeText = await page.locator('body').innerText();
  for (const pattern of banned) expect(homeText).not.toMatch(pattern);
  await expectNoOverflow(page);
  await shot(page, 'home');

  await page.goto('./about/');
  await settle(page);
  await noindex(page);
  await expect(page.getByRole('heading', { name: /A captain/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /placeholder portrait for the captain/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /placeholder portrait for the mechanic/ })).toBeVisible();
  await expect(page.getByText('does not state licenses')).toBeVisible();
  await expectNoOverflow(page);
  await shot(page, 'about');

  await page.goto('./pricing/');
  await settle(page);
  await noindex(page);
  await expect(page.locator('#brackets [data-bracket-id="b-20-40"]')).toContainText('6 system-check hours');
  await expect(page.locator('#brackets [data-bracket-id="b-20-40"]')).not.toContainText('Demo figure');
  await expect(page.locator('#brackets [data-bracket-id="b-60-80"]')).toContainText('Demo figure');
  await expect(page.locator('#brackets [data-bracket-id="b-60-80"]')).toContainText('Needs Las Olas confirmation');
  await expect(page.locator('#included')).toContainText('Biweekly system checks');
  await expect(page.locator('#included')).toContainText('Three exterior washes');
  await expect(page.locator('#included')).toContainText('Two interior cleanings');
  await expect(page.locator('#included')).toContainText('Monthly bottom cleaning');
  await expect(page.locator('#system-checks')).toContainText('A/C strainer cleaning');
  await expect(page.locator('#why-brackets')).toContainText('beam widens');
  await expect(page.locator('#open-points')).toContainText('20–40, 40–70, and 70–98');
  await expect(page.locator('body')).toContainText('per foot, per month');
  await expectNoOverflow(page);
  await shot(page, 'pricing');
});

test('calculator prices the published edges and refuses a bad length', async ({ page }, info) => {
  await page.goto('./estimate/');
  await settle(page);
  await noindex(page);
  const length = page.locator('#vessel-length');
  const total = page.locator('#estimate-total');
  const bracket = page.locator('#estimate-bracket');
  const hours = page.locator('#estimate-hours');
  const formula = page.locator('#estimate-formula');
  const hoursFlag = page.locator('#estimate-hours-flag');

  await expect(total).toHaveText('Add a length');
  await expect(total).not.toContainText('$');

  const cases = [
    ['20', '$1,000.00', '20–40 ft', '6 system-check hours / month', false],
    ['39.9', '$1,995.00', '20–40 ft', '6 system-check hours / month', false],
    ['39.90', '$1,995.00', '20–40 ft', '6 system-check hours / month', false],
    ['40', '$2,400.00', '40–60 ft', '8 system-check hours / month', false],
    ['52.5', '$3,150.00', '40–60 ft', '8 system-check hours / month', false],
    ['60', '$4,200.00', '60–80 ft', 'Demo figure · 10 system-check hours / month', true],
    ['80', '$5,600.00', '60–80 ft', 'Demo figure · 10 system-check hours / month', true],
    ['80.00', '$5,600.00', '60–80 ft', 'Demo figure · 10 system-check hours / month', true],
  ];
  for (const [value, money, range, hourText, placeholder] of cases) {
    await length.fill(value);
    await expect(total, value).toHaveText(money);
    await expect(bracket, value).toHaveText(range);
    await expect(hours, value).toHaveText(hourText);
    await expect(formula, value).toContainText(range.split(' ')[0] === '20–40' ? '$50.00' : range.startsWith('40') ? '$60.00' : '$70.00');
    if (placeholder) await expect(hoursFlag, value).toBeVisible();
    else await expect(hoursFlag, value).toBeHidden();
  }

  for (const value of ['19.99', '0.5', '80.01', '81', '90']) {
    await length.fill(value);
    await expect(total, value).toHaveText('Custom quote');
    await expect(total, value).not.toContainText('$');
    await expect(bracket, value).toHaveText('Outside published brackets');
  }

  await length.fill('0');
  await expect(total).toHaveText('Check the length');
  await expect(page.locator('#estimate-message')).toContainText('greater than zero');
  await length.fill('abc');
  await expect(page.locator('#estimate-message')).toContainText('two decimal places');
  await length.fill('20.999');
  await expect(total).toHaveText('Check the length');
  await length.fill('');
  await expect(total).toHaveText('Add a length');

  await page.getByRole('button', { name: '90 ft' }).click();
  await expect(total).toHaveText('Custom quote');

  if (info.project.name === 'mobile') await expect(page.locator('[data-dock-total]')).toHaveText('Custom quote');
  else await expect(page.locator('.estimate-dock')).toBeHidden();
  await expectNoOverflow(page);
  await shot(page, 'calculator');
});

test('add-ons update the live total by tap, keyboard, and drag', async ({ page }, info) => {
  await page.goto('./estimate/');
  await settle(page);
  const length = page.locator('#vessel-length');
  const name = page.locator('#vessel-name');
  const total = page.locator('#estimate-total');
  const wash = page.locator('[data-addon-id="extra-wash"]');

  await wash.locator('.addon-plus').click();
  await expect(wash.locator('[data-qty]')).toHaveText('1');
  await expect(total).toHaveText('Add a length');
  await expect(total).not.toContainText('$');

  await name.fill('Halcyon');
  await length.fill('52');
  await expect(page.locator('#estimate-heading')).toHaveText('Estimate for Halcyon');
  await expect(total).toHaveText('$3,536.00');
  await expect(page.locator('#estimate-lines')).toContainText('Extra exterior wash down × 1 — $416.00');

  await wash.locator('.addon-plus').click();
  await expect(total).toHaveText('$3,952.00');
  await wash.locator('.addon-minus').click();
  await expect(total).toHaveText('$3,536.00');

  const interior = page.locator('[data-addon-id="extra-interior"]');
  await interior.locator('h3').click();
  await expect(interior.locator('[data-qty]')).toHaveText('1');
  await expect(page.locator('#estimate-lines')).toContainText('Extra interior cleaning × 1');

  await page.locator('[data-addon-id="extra-bottom"] .addon-plus').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-addon-id="extra-bottom"] [data-qty]')).toHaveText('1');

  const wax = page.locator('[data-addon-id="wax"]');
  await wax.locator('.addon-grip').dragTo(page.locator('#estimate-drop'));
  await expect(wax.locator('[data-qty]')).toHaveText('1');
  await expect(page.locator('#estimate-selected [data-addon-id="wax"]')).toBeVisible();

  await length.fill('81');
  await expect(total).toHaveText('Custom quote');
  await expect(page.locator('#estimate-lines')).toContainText('noted, not added to a total');
  await expect(total).not.toContainText('$');

  await name.fill('<img src=x onerror=alert(1)>');
  await expect(page.locator('#estimate-heading img')).toHaveCount(0);
  await expect(page.locator('#estimate-heading')).toContainText('<img');

  await page.reload();
  await settle(page);
  await page.locator('#vessel-name').fill('Halcyon');
  await page.locator('#vessel-length').fill('52');
  await page.locator('[data-addon-id="extra-wash"] .addon-plus').click();
  await expect(page.locator('#estimate-total')).toHaveText('$3,536.00');
  if (info.project.name === 'mobile') await expect(page.locator('[data-dock-total]')).toHaveText('$3,536.00');
  await expectNoOverflow(page);
  await shot(page, 'calculator_filled');

  await page.locator('#vessel-length').fill('39.9');
  await page.locator('[data-addon-id="extra-wash"] .addon-minus').click();
  await expect(page.locator('#estimate-total')).toHaveText('$1,995.00');
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#download-estimate').click();
  const download = await downloadPromise;
  const text = readFileSync(await download.path(), 'utf8');
  expect(text).toContain('$1,995.00');
  expect(text).toContain('Halcyon');
  expect(text).toContain('Nothing has been sent');
  expect(text).toMatch(/needs Las Olas confirmation/i);
  expect(text).toContain('To confirm with Las Olas');
  await expect(page.locator('#estimate-summary')).toHaveValue(/\$1,995\.00/);
});

test('navigation reaches the estimate without a horizontal scroll', async ({ page }, info) => {
  await page.goto('./');
  await settle(page);
  if (info.project.name === 'mobile') {
    await page.getByRole('button', { name: 'Open navigation' }).click();
    await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Estimate' }).click();
  } else {
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Estimate' }).click();
  }
  await expect(page).toHaveURL(/estimate\/$/);
  await expect(page.locator('#vessel-length')).toBeVisible();
  await page.goto('./pricing/');
  await page.getByRole('link', { name: 'Estimate a yacht' }).click();
  await expect(page).toHaveURL(/estimate\/$/);
  await expectNoOverflow(page);

  const pricingFile = await page.request.get('pricing.json');
  expect(pricingFile.ok()).toBeTruthy();
  const data = await pricingFile.json();
  expect(data.brackets.map(item => item.rateCentsPerFoot)).toEqual([5000, 6000, 7000]);
  expect(data.brackets[2].systemCheckHoursPerMonth).toBe(10);
  expect(data.brackets[2].hoursStatus).toBe('placeholder');
});
