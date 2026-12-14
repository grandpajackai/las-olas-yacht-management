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
  await expect(page.getByRole('heading', { name: /Jake and/ })).toBeVisible();
  await expect(page.locator('#owners')).toContainText('Jake Marcusky');
  await expect(page.locator('#owners')).toContainText('Nelson Pastor');
  await expect(page.locator('#owners')).toContainText('Multi-Marine Specialist');
  await expect(page.locator('#owners img[src*="jake-marcusky"]')).toBeVisible();
  await expect(page.locator('#owners img[src*="nelson-pastor"]')).toBeVisible();
  await expect(page.locator('#owner-app')).toContainText('preview with sample records');
  await expect(page.locator('#owner-app')).toContainText('Your plan');
  await expect(page.locator('#pricing-preview')).toContainText('Three packages');
  await expect(page.locator('#pricing-preview')).toContainText('Two washdowns a month');
  await expect(page.locator('#pricing-preview')).toContainText('Questions? Reach out');
  await expect(page.getByText('Clean the interior, make the beds')).toBeVisible();
  await expect(page.getByText('Fair, upfront pricing for captain and crew we hand-select ourselves.')).toBeVisible();
  await expect(page.locator('#pricing-preview')).toContainText('20–under 40 ft');
  await expect(page.locator('#pricing-preview')).toContainText('$50');
  await expect(page.locator('#pricing-preview')).toContainText('$60');
  await expect(page.locator('#pricing-preview')).toContainText('$70');
  await expect(page.locator('#pricing-preview [data-bracket-id="b-20-40"]')).not.toContainText('Draft');
  await expect(page.locator('#pricing-preview [data-bracket-id="b-40-60"]')).not.toContainText('Draft');
  await expect(page.locator('#pricing-preview [data-bracket-id="b-60-80"]')).not.toContainText('Draft');
  const homeText = await page.locator('body').innerText();
  expect(homeText).not.toMatch(/\bmechanic\b/i);
  expect(homeText).not.toMatch(/ladder of packages/i);
  expect(homeText).not.toMatch(/To confirm/i);
  expect(homeText).not.toMatch(/totals are wrong/i);
  expect(homeText).not.toMatch(/40–70/);
  for (const pattern of banned) expect(homeText).not.toMatch(pattern);
  await expectNoOverflow(page);
  await shot(page, 'home');

  await page.goto('./about/');
  await settle(page);
  await noindex(page);
  await expect(page.getByRole('heading', { name: /Jake and/ })).toBeVisible();
  await expect(page.locator('img[src*="jake-marcusky"]')).toBeVisible();
  await expect(page.locator('img[src*="nelson-pastor"]')).toBeVisible();
  await expect(page.locator('body')).toContainText('USCG 100 Ton');
  await expect(page.locator('body')).toContainText('ABYC Certified');
  await expect(page.locator('body')).toContainText('Multi-Marine Specialist');
  await expect(page.locator('body')).not.toContainText('Name and photograph to come.');
  await expect(page.locator('body')).not.toContainText('Needs Las Olas');
  await expectNoOverflow(page);
  await shot(page, 'about');

  await page.goto('./pricing/');
  await settle(page);
  await noindex(page);
  await expect(page.locator('.draft-ribbon')).toContainText('Working figures for this conversation');
  await expect(page.locator('#brackets [data-bracket-id="b-20-40"]')).toContainText('20–under 40 ft');
  await expect(page.locator('#brackets [data-bracket-id="b-20-40"]')).toContainText('6 system-check hours');
  await expect(page.locator('#brackets [data-bracket-id="b-20-40"]')).not.toContainText('Draft');
  await expect(page.locator('#brackets [data-bracket-id="b-40-60"]')).toContainText('40–under 60 ft');
  await expect(page.locator('#brackets [data-bracket-id="b-40-60"]')).not.toContainText('Draft');
  await expect(page.locator('#brackets [data-bracket-id="b-60-80"]')).not.toContainText('Draft');
  await expect(page.locator('#brackets [data-bracket-id="b-40-60"]')).toContainText('8 system-check hours');
  await expect(page.locator('#brackets [data-bracket-id="b-60-80"]')).toContainText('10 system-check hours');
  await expect(page.locator('.edge-rule')).toContainText('40 ft takes the middle rate');
  await expect(page.locator('#included')).toContainText('Biweekly system checks');
  await expect(page.locator('#included')).toContainText('Two washdowns a month');
  await expect(page.locator('#brackets [data-bracket-id="b-20-40"]')).toContainText('visit report');
  await expect(page.locator('#brackets [data-bracket-id="b-40-60"]')).toContainText('8 system-check hours');
  await expect(page.locator('#brackets')).toContainText('Questions? Reach out');
  await expect(page.locator('#system-checks')).toContainText('A/C strainer cleaning');
  await expect(page.locator('#why-brackets')).toContainText('beam widens');
  await expect(page.locator('#notes')).toContainText('40–70, and 70–98');
  await expect(page.locator('#notes')).toContainText('still a preview');
  await expect(page.locator('body')).not.toContainText('was not stated');
  await expect(page.locator('body')).not.toContainText('Needs Las Olas confirmation');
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
  const hoursDraft = page.locator('#estimate-hours-draft');

  await expect(total).toHaveText('Add a length');
  await expect(total).not.toContainText('$');

  const cases = [
    ['20', '$1,000.00', '20–under 40 ft', '6 system-check hours a month', false, 'b-20-40'],
    ['39.9', '$1,995.00', '20–under 40 ft', '6 system-check hours a month', false, 'b-20-40'],
    ['39.90', '$1,995.00', '20–under 40 ft', '6 system-check hours a month', false, 'b-20-40'],
    ['40', '$2,400.00', '40–under 60 ft', '8 system-check hours a month', false, 'b-40-60'],
    ['52.5', '$3,150.00', '40–under 60 ft', '8 system-check hours a month', false, 'b-40-60'],
    ['60', '$4,200.00', '60–80 ft', '10 system-check hours a month', true, 'b-60-80'],
    ['80', '$5,600.00', '60–80 ft', '10 system-check hours a month', true, 'b-60-80'],
    ['80.00', '$5,600.00', '60–80 ft', '10 system-check hours a month', true, 'b-60-80'],
  ];
  for (const [value, money, range, hourText, placeholder, id] of cases) {
    await length.fill(value);
    await expect(total, value).toHaveText(money);
    await expect(bracket, value).toHaveText(range);
    await expect(hours, value).toHaveText(hourText);
    await expect(page.locator('#estimate-unit'), value).toContainText(Number(value) < 40 ? '$50.00' : Number(value) < 60 ? '$60.00' : '$70.00');
    await expect(page.locator('#estimate-period'), value).toHaveText('per month');
    await expect(page.locator('#your-package'), value).toHaveAttribute('data-bracket-id', id);
    await expect(page.locator('#your-package'), value).toHaveClass(/is-current/);
    await expect(page.locator('#package-chip'), value).toHaveText('Your package');
    await expect(page.locator('#estimate-formula')).toHaveCount(0);
    await expect(page.locator('#budgetary'), value).toContainText('Budgetary estimate, not a final quote');
    await expect(page.locator('#ei-package'), value).toHaveValue(new RegExp(range.replace('–', '.')));
    await expect(page.locator('#ei-total'), value).toHaveValue(money + ' per month');
    await expect(page.locator('#ei-length'), value).toHaveValue(value);
    await expect(hoursDraft, value).toBeHidden();
    await expect(page.locator('#estimate-visit'), value).toBeHidden();
  }

  for (const value of ['19.99', '0.5', '80.01', '81', '90']) {
    await length.fill(value);
    await expect(total, value).toHaveText('Custom quote');
    await expect(total, value).not.toContainText('$');
    await expect(bracket, value).toHaveText('Outside published brackets');
    await expect(page.locator('#estimate-message'), value).toContainText('Our packages cover');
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

  await page.locator('#vessel-name').fill('Halcyon');
  await length.fill('40');
  await expect(page.locator('#your-package')).toHaveAttribute('data-bracket-id', 'b-40-60');
  await expect(page.locator('#estimate-app')).not.toContainText('20–under 40 ft');
  await expect(page.locator('#estimate-app')).not.toContainText('takes the middle rate');
  await expect(total).toHaveText('$2,400.00');
  await expectNoOverflow(page);
  await shot(page, 'estimate_40');

  await length.fill('72');
  await page.locator('[data-addon-id="extra-wash"] .addon-plus').click();
  await expect(total).toHaveText('$5,040.00');
  await expect(page.locator('#estimate-addons')).toContainText('$576.00');
  await expect(page.locator('#estimate-visit')).toHaveText('$5,616.00');
  await expect(page.locator('#your-package')).toHaveAttribute('data-bracket-id', 'b-60-80');
  await shot(page, 'estimate_72');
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
  await expect(total).toHaveText('$3,120.00');
  await expect(page.locator('#estimate-visit')).toHaveText('$3,536.00');
  await expect(page.locator('#estimate-lines')).toContainText('Extra exterior wash down × 1 — $416.00 per visit');

  await wash.locator('.addon-plus').click();
  await expect(total).toHaveText('$3,120.00');
  await expect(page.locator('#estimate-visit')).toHaveText('$3,952.00');
  await wash.locator('.addon-minus').click();
  await expect(page.locator('#estimate-visit')).toHaveText('$3,536.00');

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
  await expect(page.locator('#estimate-total')).toHaveText('$3,120.00');
  await expect(page.locator('#estimate-visit')).toHaveText('$3,536.00');
  if (info.project.name === 'mobile') {
    await expect(page.locator('[data-dock-total]')).toHaveText('$3,120.00');
    await expect(page.locator('[data-dock-visit]')).toContainText('$3,536.00');
  }
  await expectNoOverflow(page);

  const downloadPromise = page.waitForEvent('download');
  await page.locator('#download-estimate').click();
  const download = await downloadPromise;
  const text = readFileSync(await download.path(), 'utf8');
  expect(text).toContain('Program fee: $3,120.00 per month');
  expect(text).toContain('This visit: $3,536.00');
  expect(text).toContain('Halcyon');
  expect(text).toContain('Nothing has been sent');
  expect(text).not.toMatch(/Needs Las Olas confirmation/);
  expect(text).not.toContain('To confirm with Las Olas');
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
  expect(data.brackets.map(item => item.label)).toEqual(['20–under 40 ft', '40–under 60 ft', '60–80 ft']);
  expect(data.addons.map(item => item.id)).not.toContain('metal');
  expect(JSON.stringify(data)).not.toMatch(/mirror|brandon|gil marketing|cors/i);
});

test('old program addresses point at pricing', async ({ page }) => {
  const paths = [
    'programs/',
    'programs/essential-care/',
    'programs/essential/',
    'programs/essential-management/',
    'programs/coastal-care/',
    'programs/coastal/',
    'programs/coastal-management/',
    'programs/complete-management/',
    'programs/complete/',
    'programs/complete-care/',
    'programs/sportfish-care/',
    'programs/sportfish/',
    'programs/sport-fish/',
    'programs/sport-fish-care/',
  ];
  for (const path of paths) {
    const response = await page.request.get(path);
    expect(response.ok(), path).toBeTruthy();
    const html = await response.text();
    expect(html, path).toContain('noindex');
    expect(html, path).toContain('http-equiv="refresh"');
    expect(html, path).toContain('/pricing/');
    const copy = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\s(?:href|src|content)="[^"]*"/gi, '');
    expect(copy, path).not.toMatch(/Essential Care|Coastal Care|Complete Management|Sportfish/i);
  }
  await page.goto('./programs/essential/');
  await expect(page).toHaveURL(/pricing\/$/);
  await page.goto('./programs/coastal/');
  await expect(page).toHaveURL(/pricing\/$/);
  await noindex(page);
});

test('estimate chrome leaves the fee, the selected add-on, and the last card clear', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./estimate/');
  await settle(page);
  await page.locator('#vessel-name').fill('Aurelia');
  await page.locator('#vessel-length').fill('72');
  await page.locator('[data-addon-id="extra-wash"] .addon-plus').click();
  await expect(page.locator('#estimate-total')).toHaveText('$5,040.00');
  await expect(page.locator('#estimate-visit')).toHaveText('$5,616.00');

  const overlaps = (a, b) => b.height > 0 && b.width > 0 && !(a.bottom <= b.top + 1 || a.top >= b.bottom - 1 || a.right <= b.left + 1 || a.left >= b.right - 1);
  const rect = selector => page.locator(selector).evaluate(el => {
    const box = el.getBoundingClientRect();
    return {
      top: box.top,
      bottom: box.bottom,
      left: box.left,
      right: box.right,
      width: box.width,
      height: box.height,
      scrollGap: el.scrollWidth - el.clientWidth,
      text: (el.textContent || '').trim(),
    };
  });
  const frames = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

  await page.locator('[data-addon-id="extra-wash"]').evaluate(el => el.scrollIntoView({ block: 'start', inline: 'nearest' }));
  await frames();
  const header = await rect('.site-header');
  const wash = await rect('[data-addon-id="extra-wash"]');
  expect(overlaps(wash, header), 'selected add-on is under the header').toBe(false);
  expect(wash.top).toBeGreaterThanOrEqual(header.bottom - 1);

  await page.locator('[data-addon-id="wax"] h3').evaluate(el => el.scrollIntoView({ block: 'end', inline: 'nearest' }));
  await frames();
  const wax = await rect('[data-addon-id="wax"] h3');
  if (info.project.name === 'mobile') {
    const dock = await rect('.estimate-dock');
    expect(overlaps(wax, dock), 'Wax and polish is under the dock').toBe(false);
    expect(wax.bottom).toBeLessThanOrEqual(dock.top + 1);
    const viewport = page.viewportSize();
    const total = await rect('[data-dock-total]');
    const visit = await rect('[data-dock-visit]');
    expect(total.text).toBe('$5,040.00');
    expect(total.scrollGap).toBeLessThanOrEqual(1);
    expect(total.left).toBeGreaterThanOrEqual(-1);
    expect(total.right).toBeLessThanOrEqual(viewport.width + 1);
    expect(visit.text).toContain('$5,616.00');
    expect(visit.scrollGap).toBeLessThanOrEqual(1);
    expect(visit.right).toBeLessThanOrEqual(viewport.width + 1);
    const pad = await page.evaluate(() => parseFloat(getComputedStyle(document.body).paddingBottom) || 0);
    expect(pad).toBeGreaterThanOrEqual(dock.height - 1);
  }

  await page.locator('.addon-board h2').evaluate(el => el.scrollIntoView({ block: 'start', inline: 'nearest' }));
  await frames();
  const headerAtAddons = await rect('.site-header');
  const addonHeading = await rect('.addon-board h2');
  expect(addonHeading.top).toBeGreaterThanOrEqual(headerAtAddons.bottom - 1);
  const inquiryAtAddons = await rect('#estimate-inquiry');
  expect(inquiryAtAddons.bottom).toBeLessThanOrEqual(addonHeading.top + 1);
  if (info.project.name !== 'mobile') {
    const result = await rect('#estimate-result');
    if (result.bottom > headerAtAddons.top && result.top < headerAtAddons.bottom) {
      expect(overlaps(result, headerAtAddons), 'result block is under the header').toBe(false);
    }
  }
  await page.locator('.system-covers h2').evaluate(el => el.scrollIntoView({ block: 'start', inline: 'nearest' }));
  await frames();
  const covers = await rect('.system-covers h2');
  const headerAtCovers = await rect('.site-header');
  expect(covers.top).toBeGreaterThanOrEqual(headerAtCovers.bottom - 1);
  await expectNoOverflow(page);
});

test('the length slider stays in step with the field, the keys, and the quick picks', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./estimate/');
  await settle(page);
  const slider = page.locator('#vessel-length-slider');
  const length = page.locator('#vessel-length');
  const total = page.locator('#estimate-total');
  const readout = page.locator('#length-readout');
  await expect(slider).toHaveAttribute('aria-valuetext', 'Length not set');
  await expect(readout).toHaveText('—');
  await expect(total).toHaveText('Add a length');

  async function dragTo(feet) {
    await slider.scrollIntoViewIfNeeded();
    const box = await slider.boundingBox();
    const pad = 14;
    const track = Math.max(1, box.width - pad * 2);
    const x = box.x + pad + ((feet - 15) / 75) * track;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 1, { steps: 6 });
    await page.mouse.up();
    return Number(await slider.inputValue());
  }

  async function keyTo(feet) {
    await slider.focus();
    let current = Number(await slider.inputValue());
    let guard = 0;
    while (current !== feet && guard < 80) {
      await page.keyboard.press(current < feet ? 'ArrowRight' : 'ArrowLeft');
      current = Number(await slider.inputValue());
      guard += 1;
    }
    await expect(slider).toHaveValue(String(feet));
  }

  const dragged = await dragTo(40);
  expect(Math.abs(dragged - 40)).toBeLessThanOrEqual(4);
  await expect(length).toHaveValue(String(dragged));
  await expect(total).not.toHaveText('Add a length');
  await keyTo(40);
  await expect(length).toHaveValue('40');
  await expect(readout).toHaveText('40 ft');
  await expect(total).toHaveText('$2,400.00');
  await expect(page.locator('#estimate-hours')).toHaveText('8 system-check hours a month');
  await expect(page.locator('#your-package')).toHaveAttribute('data-bracket-id', 'b-40-60');

  await keyTo(72);
  await expect(length).toHaveValue('72');
  await expect(readout).toHaveText('72 ft');
  await expect(total).toHaveText('$5,040.00');
  await expect(page.locator('#estimate-hours')).toHaveText('10 system-check hours a month');
  await expect(page.locator('#your-package')).toHaveAttribute('data-bracket-id', 'b-60-80');

  await page.locator('[data-addon-id="extra-wash"] .addon-plus').click();
  await expect(page.locator('#estimate-lines')).toContainText('$576.00');
  await length.fill('40');
  await expect(slider).toHaveValue('40');
  await expect(total).toHaveText('$2,400.00');
  await expect(page.locator('#estimate-lines')).toContainText('$320.00');
  await expect(page.locator('#estimate-visit')).toHaveText('$2,720.00');

  await page.getByRole('button', { name: '70 ft' }).click();
  await expect(slider).toHaveValue('70');
  await expect(length).toHaveValue('70');
  await expect(readout).toHaveText('70 ft');
  await expect(total).toHaveText('$4,900.00');
  await expect(page.locator('#your-package')).toHaveAttribute('data-bracket-id', 'b-60-80');

  await page.getByRole('button', { name: '90 ft' }).click();
  await expect(slider).toHaveValue('90');
  await expect(total).toHaveText('Custom quote');

  await slider.scrollIntoViewIfNeeded();
  const sliderBox = await slider.boundingBox();
  const headerBox = await page.locator('.site-header').boundingBox();
  expect(sliderBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 1);
  expect(sliderBox.x).toBeGreaterThanOrEqual(-1);
  expect(sliderBox.x + sliderBox.width).toBeLessThanOrEqual(page.viewportSize().width + 1);
  if (info.project.name === 'mobile') {
    const dockBox = await page.locator('.estimate-dock').boundingBox();
    expect(sliderBox.y + sliderBox.height).toBeLessThanOrEqual(dockBox.y + 1);
  }
  await expectNoOverflow(page);
});

test('the inquiry can name several services and rides under the estimate', async ({ page }) => {
  await page.goto('./contact/?interest=Interior%20care');
  await settle(page);
  await noindex(page);
  const interior = page.locator('#inquiry-form input[name="interest"][value="Interior care"]');
  const exterior = page.locator('#inquiry-form input[name="interest"][value="Exterior detailing"]');
  await expect(interior).toBeChecked();
  await expect(page.locator('#inquiry-form select')).toHaveCount(1);
  await exterior.check();
  await expect(interior).toBeChecked();
  await expect(exterior).toBeChecked();
  await page.locator('#name').fill('Ada Marin');
  await page.locator('#email').fill('ada@example.com');
  await page.locator('#phone').fill('954-555-0100');
  await page.locator('#vessel').fill('Sample 52');
  await page.locator('#length').fill('52 ft');
  await page.locator('#location').fill('Fort Lauderdale');
  await page.locator('#inquiry-form').evaluate(form => form.requestSubmit());
  await expect(page.locator('#inquiry-form .form-result')).toBeVisible();
  await expect(page.locator('#inquiry-form .form-result')).toContainText(/doesn.t send yet/i);
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#inquiry-form [data-inquiry-download]').click();
  const download = await downloadPromise;
  const text = readFileSync(await download.path(), 'utf8');
  expect(text).toContain('Interior care, Exterior detailing');
  expect(text).toContain('This preview doesn’t send yet');
  expect(text).not.toMatch(/\bmechanic\b/i);
  await expectNoOverflow(page);

  await page.goto('./estimate/');
  await settle(page);
  await page.locator('#vessel-length').fill('52');
  await expect(page.locator('#estimate-total')).toHaveText('$3,120.00');
  await expect(page.locator('#your-package')).toContainText('Two washdowns a month');
  await expect(page.locator('#your-package')).toContainText('visit report');
  await expect(page.locator('#budgetary')).toBeVisible();
  const resultBox = await page.locator('#estimate-result').boundingBox();
  const formBox = await page.locator('#estimate-inquiry').boundingBox();
  const addonBox = await page.locator('.addon-board').boundingBox();
  expect(formBox.y).toBeGreaterThan(resultBox.y + resultBox.height - 1);
  expect(addonBox.y).toBeGreaterThan(formBox.y + 40);
  await expect(page.locator('#ei-length')).toHaveValue('52');
  await expect(page.locator('#ei-package')).toHaveValue(/40.under 60 ft/);
  await expect(page.locator('#ei-total')).toHaveValue('$3,120.00 per month');
  await page.locator('#ei-length').fill('28');
  await expect(page.locator('#estimate-total')).toHaveText('$1,400.00');
  await expect(page.locator('#your-package')).toHaveAttribute('data-bracket-id', 'b-20-40');
  const maintenance = page.locator('#estimate-inquiry-form input[value="Maintenance & systems"]');
  const concierge = page.locator('#estimate-inquiry-form input[value="Yacht concierge"]');
  await maintenance.check();
  await concierge.check();
  await page.locator('#ei-name').fill('Ada Marin');
  await page.locator('#ei-email').fill('ada@example.com');
  await page.locator('#ei-vessel').fill('Sample 28');
  await page.locator('#estimate-inquiry-form').evaluate(form => form.requestSubmit());
  await expect(page.locator('#estimate-inquiry-form .form-result')).toBeVisible();
  const estimateDownloadPromise = page.waitForEvent('download');
  await page.locator('#estimate-inquiry-form [data-inquiry-download]').click();
  const estimateDownload = await estimateDownloadPromise;
  const brief = readFileSync(await estimateDownload.path(), 'utf8');
  expect(brief).toContain('Maintenance & systems, Yacht concierge');
  expect(brief).toContain('20–under 40 ft');
  expect(brief).toContain('$1,400.00 per month');
  expect(brief).toContain('Budgetary estimate, not a final quote');
  expect(brief).toContain('This preview doesn’t send yet');
  expect(brief).not.toMatch(/sent to Las Olas|formspree|mailto:/i);
  await expectNoOverflow(page);
});
