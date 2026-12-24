import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
const source = await readFile(new URL('../scripts/placeholder-utils.js', import.meta.url), 'utf8');
const {
  buildPlaceholderResults,
  extractPlaceholderTokens,
  getPlaceholderLocale,
  getPlaceholderMap,
  getPlaceholderPrefix,
  getPlaceholderSheetPath,
  normalizePlaceholderKey,
  readPlaceholderSheet,
} = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

const sheet = (...rows) => ({ data: rows.map(([Key, Text]) => ({ Key, Text })) });
const check = (tokens, target, authored = target, prefix = 'default', environment = 'preview') => (
  buildPlaceholderResults({
    tokens,
    prefix,
    environment,
    targetSheet: { status: 'available', sheet: target },
    authoredSheet: { status: 'available', sheet: authored },
  })
);

test('reports available keys as a pass and normalizes tokens like runtime placeholders', () => {
  assert.deepEqual(extractPlaceholderTokens('Copy {{support-email}} and {{ readStory }}'), [
    'support-email',
    'readStory',
  ]);
  assert.equal(normalizePlaceholderKey('support-email'), 'supportEmail');
  const results = check(
    ['support-email', 'supportEmail'],
    sheet(['Support Email', 'Contact us']),
  );
  assert.equal(results.length, 1);
  assert.equal(results[0].alignment, 'YES');
  assert.match(results[0].reasoning, /All 1 placeholder token is available/);
});

test('reports authored keys missing from the target environment as unpublished', () => {
  const results = check(
    ['bookNow'],
    sheet(['home', 'Home']),
    sheet(['home', 'Home'], ['bookNow', 'Book now']),
  );
  assert.equal(results[0].alignment, 'NO');
  assert.match(results[0].reasoning, /{{bookNow}}.*not published to preview \(locale: en\)/);
  assert.equal(typeof results[0].suggestions, 'string');
});

test('reports keys absent from both sheets as missing', () => {
  const results = check(['doesNotExist'], sheet(['home', 'Home']));
  assert.equal(results[0].alignment, 'NO');
  assert.match(results[0].reasoning, /{{doesNotExist}}.*doesn't exist.*locale: en; environment: preview/);
});

test('reports a missing target sheet as not published', async () => {
  const response = { status: 404, ok: false };
  const targetSheet = await readPlaceholderSheet('/fr/placeholders.json', async () => response);
  const results = buildPlaceholderResults({
    tokens: ['exploreCollection'],
    prefix: 'fr',
    environment: 'live',
    targetSheet,
    authoredSheet: { status: 'available', sheet: sheet(['exploreCollection', 'Explorer']) },
  });
  assert.equal(results[0].alignment, 'NO');
  assert.equal(results[0].reasoning, 'The fr placeholders sheet is not published to live.');
});

test('reports lookup errors as could not verify instead of passing', () => {
  const results = buildPlaceholderResults({
    tokens: ['exploreCollection'],
    prefix: 'default',
    environment: 'preview',
    targetSheet: { status: 'error', reason: 'Request timed out.' },
    authoredSheet: { status: 'available', sheet: sheet(['exploreCollection', 'Explore']) },
  });
  assert.equal(results[0].alignment, 'NA');
  assert.match(results[0].reasoning, /Could not verify.*Request timed out/);
  assert.match(results[0].reasoning, /Tokens found on the page: {{exploreCollection}}/);
  assert.equal(typeof results[0].suggestions, 'string');
});

test('does not fail tokens when the authored sheet cannot be checked', () => {
  const results = buildPlaceholderResults({
    tokens: ['exploreCollection'],
    prefix: 'default',
    environment: 'preview',
    targetSheet: { status: 'available', sheet: sheet(['home', 'Home']) },
    authoredSheet: { status: 'error', reason: 'Request timed out.' },
  });
  assert.equal(results.length, 1);
  assert.equal(results[0].alignment, 'NA');
  assert.match(results[0].reasoning, /Could not verify whether {{exploreCollection}} exist/);
});

test('reports empty target text as a non-blocking warning', () => {
  const results = check(['emptyKey'], sheet(['emptyKey', '   ']));
  assert.equal(results[0].alignment, 'YES');
  assert.equal(results[1].alignment, 'NA');
  assert.match(results[1].reasoning, /Warning: {{emptyKey}} has empty text/);
});

test('uses the French sheet for pages under /fr/', () => {
  const prefix = getPlaceholderPrefix('/fr/stories/example');
  assert.equal(prefix, 'fr');
  assert.equal(getPlaceholderLocale(prefix), 'fr');
  assert.equal(getPlaceholderSheetPath(prefix), '/fr/placeholders.json');
  const results = check(
    ['exploreCollection'],
    sheet(['exploreCollection', 'Explorer']),
    sheet(['exploreCollection', 'Explorer']),
    prefix,
  );
  assert.match(results[0].reasoning, /locale: fr/);
});

test('fails closed when the sheet response is not a placeholders sheet', async () => {
  const targetSheet = await readPlaceholderSheet('/placeholders.json', async () => ({
    status: 200,
    ok: true,
    json: async () => ({ data: 'not a sheet' }),
  }));
  assert.equal(targetSheet.status, 'error');
  assert.throws(() => getPlaceholderMap({ data: [{}] }), /invalid row/i);
});
