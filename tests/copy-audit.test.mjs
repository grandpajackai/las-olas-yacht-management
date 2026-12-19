import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const banned = [
  /Essential Care/i,
  /Coastal Care/i,
  /Sportfish/i,
  /Complete Management/i,
  /four tailored/i,
  /Compare programs/i,
  /testimonial/i,
  /Needs Las Olas confirmation/i,
  /To confirm with Las Olas/i,
  /was not stated/i,
  /these totals are wrong/i,
  /\bstinc\b/i,
  /\bralfy\b/i,
  /\bevol\b/i,
  /gil marketing/i,
  /brandon/i,
  /demo filler/i,
  /DemoHarbor/i,
  /\binternal\b/i
];

function walk(directory) {
  const files = [];
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) files.push(...walk(path));
    else files.push(path);
  }
  return files;
}

test('generated pages stay noindex and do not name the retired tiers', () => {
  const htmlFiles = walk(join(root, 'docs')).filter(file => file.endsWith('.html'));
  assert.ok(htmlFiles.length >= 20);
  for (const file of htmlFiles) {
    const html = readFileSync(file, 'utf8');
    assert.match(html, /name="robots" content="noindex/, file);
    const copy = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\s(?:href|src|content)="[^"]*"/gi, '');
    const isWalkthrough = file.endsWith(`${join('walkthrough', 'index.html')}`);
    const patterns = isWalkthrough
      ? banned.filter(pattern => pattern.source !== 'brandon')
      : banned;
    for (const pattern of patterns) assert.doesNotMatch(copy, pattern, file);
    assert.doesNotMatch(copy, /\bmechanic\b/i, file);
    if (!isWalkthrough) {
      assert.doesNotMatch(copy, /for this conversation/i, file);
      assert.doesNotMatch(copy, /sample records/i, file);
      assert.doesNotMatch(copy, /Open the preview/i, file);
      assert.doesNotMatch(copy, /preview with sample/i, file);
      assert.doesNotMatch(html, /href="[^"]*walkthrough/i, file);
      assert.doesNotMatch(html, /href="https:\/\/app\.lasolasym\.com\/"/, file);
    }
  }
  const robots = readFileSync(join(root, 'docs', 'robots.txt'), 'utf8');
  assert.doesNotMatch(robots, /Sitemap:/i);
  assert.match(robots, /^Disallow: \/404\/$/m);
  assert.equal(readFileSync(join(root, 'docs', 'CNAME'), 'utf8').trim(), 'lasolasym.com');
  const home = readFileSync(join(root, 'docs', 'index.html'), 'utf8');
  assert.match(home, /rel="canonical" href="https:\/\/lasolasym\.com\/"/);
  assert.match(home, /property="og:url" content="https:\/\/lasolasym\.com\/"/);
  assert.doesNotMatch(home, /href="https:\/\/app\.lasolasym\.com\/"/);
  assert.doesNotMatch(home, /las-olas-yacht-management/);
  const sitemap = readFileSync(join(root, 'docs', 'sitemap.xml'), 'utf8');
  assert.match(sitemap, /<loc>https:\/\/lasolasym\.com\/</);
  assert.doesNotMatch(sitemap, /github\.io/);
  assert.doesNotMatch(sitemap, /walkthrough/);
  const pricing = readFileSync(join(root, 'docs', 'pricing', 'index.html'), 'utf8');
  assert.match(pricing, /http-equiv="refresh" content="0;url=\/estimate\/"/);
  assert.match(pricing, /rel="canonical" href="https:\/\/lasolasym\.com\/estimate\/"/);
  assert.equal(existsSync(join(root, 'docs', 'programs', 'index.html')), true);
  assert.equal(existsSync(join(root, 'docs', 'programs', 'essential-care', 'index.html')), true);
});

test('the public pricing file matches the source file', () => {
  const source = readFileSync(join(root, 'pricing.json'), 'utf8');
  const published = readFileSync(join(root, 'docs', 'pricing.json'), 'utf8');
  assert.equal(published, source);
  const data = JSON.parse(source);
  assert.deepEqual(data.brackets.map(item => item.rateCentsPerFoot), [5000, 6000, 7000]);
  assert.equal(data.brackets[2].hoursStatus, 'placeholder');
  assert.equal(data.priceBasis.status, 'assumption');
  assert.equal(data.included.find(item => item.id === 'washes').name, 'Two washdowns a month');
  assert.equal(data.program.name, 'Basic management');
  assert.match(data.program.summary, /priced by the foot/i);
  assert.doesNotMatch(data.program.summary, /three packages/i);
  assert.doesNotMatch(source, /Three exterior washes|ladder of packages/);
  assert.doesNotMatch(source, /\bmechanic\b/i);
});
