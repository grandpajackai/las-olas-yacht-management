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
  /essential-care/i,
  /coastal-care/i,
  /sportfish-care/i,
  /complete-management/i,
  /four tailored/i,
  /Compare programs/i,
  /testimonial/i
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
    for (const pattern of banned) assert.doesNotMatch(html, pattern, file);
  }
  const robots = readFileSync(join(root, 'docs', 'robots.txt'), 'utf8');
  assert.match(robots, /Sitemap:/);
  assert.equal(existsSync(join(root, 'docs', 'programs')), false);
});

test('the public pricing file matches the source file', () => {
  const source = readFileSync(join(root, 'pricing.json'), 'utf8');
  const published = readFileSync(join(root, 'docs', 'pricing.json'), 'utf8');
  assert.equal(published, source);
  const data = JSON.parse(source);
  assert.deepEqual(data.brackets.map(item => item.rateCentsPerFoot), [5000, 6000, 7000]);
  assert.equal(data.brackets[2].hoursStatus, 'placeholder');
  assert.equal(data.priceBasis.status, 'assumption');
});
