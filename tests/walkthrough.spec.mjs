import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const pageErrors = [];

async function openWalkthrough(page) {
  pageErrors.length = 0;
  page.on('pageerror', error => pageErrors.push(String(error)));
  page.on('console', message => {
    if (message.type() === 'error') pageErrors.push(message.text());
  });
  await page.goto('walkthrough/');
  await page.evaluate(() => document.querySelectorAll('img').forEach(image => { image.loading = 'eager'; }));
  await page.evaluate(async () => {
    await Promise.race([
      Promise.all(Array.from(document.images).map(image => image.decode().catch(() => undefined))),
      new Promise(resolve => setTimeout(resolve, 2500)),
    ]);
  });
}

test('the walkthrough is unlisted, self-contained, and keeps notes locally', async ({ page }, testInfo) => {
  await openWalkthrough(page);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('.walk-step')).toHaveCount(8);
  await expect(page.locator('nav[aria-label="Main navigation"]')).not.toContainText(/walkthrough/i);
  await expect(page.locator('nav[aria-label="Mobile navigation"]')).not.toContainText(/walkthrough/i);
  await expect(page.locator('footer')).not.toContainText(/walkthrough/i);
  const sitemap = await page.request.get('sitemap.xml');
  expect(await sitemap.text()).not.toMatch(/walkthrough/);

  const hrefs = await page.locator('a.walk-open').evaluateAll(links => links.map(link => link.href));
  expect(hrefs).toHaveLength(9);
  const unique = [...new Set(hrefs)];
  for (const href of unique) {
    const host = new URL(href).hostname;
    if (host !== '127.0.0.1') continue;
    const response = await page.request.get(href);
    expect(response.status(), href).toBeLessThan(400);
  }
  await expect(page.locator('a.walk-open[href="https://app.lasolasym.com/"]')).toHaveCount(1);
  await expect(page.locator('#step-pricing')).toContainText('budgetary estimate');
  await expect(page.locator('#step-pricing')).not.toContainText(/\$50/);
  await expect(page.locator('#step-estimate')).toContainText('52 ft');
  await expect(page.locator('#step-estimate')).toContainText('budgetary');
  await expect(page.locator('#step-owners')).toContainText('Jake Marcusky');
  await expect(page.locator('#step-owners')).toContainText('Nelson Pastor');
  await expect(page.locator('#step-owners')).toContainText('Multi-System Marine Specialist');
  await expect(page.locator('#step-owners')).toContainText('Send files to Brandon');
  await expect(page.locator('#step-owners')).not.toContainText(/still to come/i);
  await expect(page.locator('#step-app')).toContainText('Yacht owner');
  await expect(page.locator('#step-app')).toContainText('service history');
  await expect(page.locator('#step-next')).not.toContainText(/\$|contract/i);
  await expect(page.locator('#step-next')).not.toContainText(/names and photographs/i);
  await expect(page.locator('.walk-lead')).toContainText('Send files to Brandon');

  const images = page.locator('.walk-shot img');
  await expect(images).toHaveCount(8);
  const broken = await images.evaluateAll(nodes => nodes.filter(node => !node.complete || node.naturalWidth < 10).map(node => node.getAttribute('src')));
  expect(broken).toEqual([]);

  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const notes = page.locator('#notes-pricing');
  await page.locator('#step-pricing input[value="love"]').check();
  await notes.fill('The brackets feel clear.');
  await expect(page.locator('#walk-status')).toContainText('Saved in this browser');
  await page.reload();
  await expect(page.locator('#step-pricing input[value="love"]')).toBeChecked();
  await expect(notes).toHaveValue('The brackets feel clear.');

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('.walk-close [data-walk-export]').click(),
  ]);
  expect(download.suggestedFilename()).toBe('las-olas-meeting-notes.json');
  const exported = JSON.parse(readFileSync(await download.path(), 'utf8'));
  expect(exported.note).toMatch(/Nothing was sent/);
  const pricing = exported.steps.find(step => step.id === 'pricing');
  expect(pricing.reaction).toBe('love');
  expect(pricing.notes).toBe('The brackets feel clear.');
  await expect(page.locator('#walk-status')).toContainText('Nothing was sent');

  const overflow = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  expect(pageErrors, pageErrors.join('\n')).toEqual([]);

  await page.screenshot({ path: testInfo.outputPath('walkthrough.png'), fullPage: false });
});
