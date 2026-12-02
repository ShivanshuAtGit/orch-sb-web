import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderItems, renderFilters, itemsUrl, createItemsPage } from '../src/render.js';

test('lists every item under its filter label', () => {
  const html = renderItems({ items: [{ id: 1, name: 'Apple' }], filter: 'all' });
  assert.equal(html, '<h2>All items</h2><ul><li>Apple</li></ul>');
});

test('escapes names', () => {
  assert.match(renderItems({ items: [{ id: 1, name: '<b>' }], filter: 'fruit' }), /&lt;b&gt;/);
});

const filters = [
  { kind: 'fruit', label: 'Fruit' },
  { kind: 'veg', label: 'Vegetables' },
];

// Pull out each button as { label, active } from the rendered html.
function buttons(html) {
  return [...html.matchAll(/<button([^>]*)>(.*?)<\/button>/g)].map((m) => ({
    attrs: m[1],
    label: m[2],
    active: /aria-pressed="true"/.test(m[1]) && /class="[^"]*\bactive\b/.test(m[1]),
    pressedFalse: /aria-pressed="false"/.test(m[1]) && !/\bactive\b/.test(m[1]),
  }));
}

test('renderFilters: All first, then one button per filter using its label', () => {
  const b = buttons(renderFilters(filters, null));
  assert.deepEqual(b.map((x) => x.label), ['All', 'Fruit', 'Vegetables']);
});

test('renderFilters: with no selection only All is active', () => {
  const b = buttons(renderFilters(filters, null));
  assert.equal(b[0].active, true);
  assert.equal(b[1].pressedFalse, true);
  assert.equal(b[2].pressedFalse, true);
});

test('renderFilters: only the selected kind is active', () => {
  const b = buttons(renderFilters(filters, 'fruit'));
  assert.equal(b[0].pressedFalse, true);
  assert.equal(b[1].active, true);
  assert.equal(b[2].pressedFalse, true);
});

test('renderFilters: empty or missing filters gives only All', () => {
  assert.deepEqual(buttons(renderFilters([], null)).map((x) => x.label), ['All']);
  assert.deepEqual(buttons(renderFilters(undefined, null)).map((x) => x.label), ['All']);
});

test('renderFilters: escapes label and kind', () => {
  const html = renderFilters([{ kind: 'a"><i>', label: '<b>x</b>' }], null);
  assert.ok(!html.includes('<b>x'));
  assert.ok(!html.includes('<i>'));
  assert.match(html, /&lt;b&gt;x&lt;\/b&gt;/);
  assert.match(html, /data-kind="a&quot;&gt;&lt;i&gt;"/);
});

test('itemsUrl: filter goes in the query', () => {
  assert.equal(itemsUrl('http://api', 'fruit'), 'http://api/items?filter=fruit');
});

test('itemsUrl: no kind means no query', () => {
  assert.equal(itemsUrl('http://api', null), 'http://api/items');
});

test('itemsUrl: encodes the kind', () => {
  assert.equal(itemsUrl('http://api', 'a b&c'), 'http://api/items?filter=a%20b%26c');
});

test('renderItems: empty list shows a message', () => {
  assert.match(renderItems({ items: [], filter: 'fruit' }), /No items\./);
});

// ---- page controller, with a fake fetch and fake elements ----

const ok = (body) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) });
const all = {
  filter: 'all',
  filters,
  items: [{ id: 1, name: 'Apple' }, { id: 2, name: 'Carrot' }],
};
const onlyFruit = { filter: 'fruit', items: [{ id: 1, name: 'Apple' }] };

function setup(handler) {
  const calls = [];
  const fetch = (url) => {
    calls.push(url);
    return handler(url, calls.length);
  };
  const listEl = { innerHTML: '', textContent: '' };
  const filtersEl = { innerHTML: '' };
  const page = createItemsPage({ api: 'http://api', fetch, listEl, filtersEl });
  return { calls, listEl, filtersEl, page };
}

const route = (url) => (url.includes('filter=fruit') ? ok(onlyFruit) : ok(all));

test('page.start: loads /items, shows buttons with All active and the full list', async () => {
  const { calls, listEl, filtersEl, page } = setup(route);
  await page.start();
  assert.deepEqual(calls, ['http://api/items']);
  const b = buttons(filtersEl.innerHTML);
  assert.deepEqual(b.map((x) => x.label), ['All', 'Fruit', 'Vegetables']);
  assert.equal(b[0].active, true);
  assert.match(listEl.innerHTML, /Apple/);
  assert.match(listEl.innerHTML, /Carrot/);
});

test('page.select: loads ?filter=kind, shows that kind and marks its button', async () => {
  const { calls, listEl, filtersEl, page } = setup(route);
  await page.start();
  await page.select('fruit');
  assert.equal(calls[1], 'http://api/items?filter=fruit');
  assert.match(listEl.innerHTML, /Apple/);
  assert.doesNotMatch(listEl.innerHTML, /Carrot/);
  const b = buttons(filtersEl.innerHTML);
  assert.equal(b[1].active, true);
  assert.equal(b[0].pressedFalse, true);
});

test('page.select(null): back to All with no filter param', async () => {
  const { calls, listEl, filtersEl, page } = setup(route);
  await page.start();
  await page.select('fruit');
  await page.select(null);
  assert.equal(calls[2], 'http://api/items');
  assert.match(listEl.innerHTML, /Carrot/);
  assert.equal(buttons(filtersEl.innerHTML)[0].active, true);
});

test('page always starts on All with no filter param', async () => {
  const first = setup(route);
  await first.page.start();
  await first.page.select('fruit');
  const second = setup(route);
  await second.page.start();
  assert.deepEqual(second.calls, ['http://api/items']);
  assert.equal(buttons(second.filtersEl.innerHTML)[0].active, true);
});

test('loading: list shows Loading… and buttons stay while a filter loads', async () => {
  let release;
  const { listEl, filtersEl, page } = setup((url) =>
    url.includes('filter=') ? new Promise((r) => (release = () => r(ok(onlyFruit)))) : ok(all),
  );
  await page.start();
  const pending = page.select('fruit');
  assert.equal(listEl.textContent, 'Loading…');
  assert.equal(listEl.innerHTML, '');
  assert.equal(buttons(filtersEl.innerHTML).length, 3);
  release();
  await pending;
  assert.match(listEl.innerHTML, /Apple/);
});

test('empty: a filter with no items shows the message and keeps the buttons', async () => {
  const { listEl, filtersEl, page } = setup((url) =>
    url.includes('filter=veg') ? ok({ filter: 'veg', items: [] }) : ok(all),
  );
  await page.start();
  await page.select('veg');
  assert.match(listEl.innerHTML, /No items\./);
  assert.equal(buttons(filtersEl.innerHTML).length, 3);
});

test('error: start with a failing API shows the API-down message', async () => {
  const { listEl, page } = setup(() => Promise.reject(new Error('down')));
  await page.start();
  assert.equal(listEl.textContent, 'The items API is not running.');
});

test('error: a failing filter request shows the message and keeps the buttons', async () => {
  const { listEl, filtersEl, page } = setup((url) =>
    url.includes('filter=') ? Promise.reject(new Error('down')) : ok(all),
  );
  await page.start();
  await page.select('fruit');
  assert.equal(listEl.textContent, 'The items API is not running.');
  assert.equal(buttons(filtersEl.innerHTML).length, 3);
});

test('error: a non-ok response shows the message', async () => {
  const { listEl, page } = setup(() => Promise.resolve({ ok: false, json: () => Promise.resolve({}) }));
  await page.start();
  assert.equal(listEl.textContent, 'The items API is not running.');
});

test('a filtered response that carries filters[] does not change the buttons', async () => {
  const { filtersEl, page } = setup((url) =>
    url.includes('filter=fruit')
      ? ok({ ...onlyFruit, filters: [{ kind: 'zzz', label: 'Zzz' }] })
      : ok(all),
  );
  await page.start();
  await page.select('fruit');
  assert.deepEqual(buttons(filtersEl.innerHTML).map((x) => x.label), ['All', 'Fruit', 'Vegetables']);
});

test('a slow older response does not overwrite a newer one', async () => {
  const releases = {};
  const { listEl, page } = setup((url) => {
    if (!url.includes('filter=')) return ok(all);
    const kind = url.split('=')[1];
    return new Promise((r) => (releases[kind] = () => r(ok({ filter: kind, items: [{ id: 9, name: kind }] }))));
  });
  await page.start();
  const a = page.select('fruit');
  const b = page.select('veg');
  releases.veg();
  await b;
  releases.fruit();
  await a;
  assert.match(listEl.innerHTML, /veg/);
  assert.doesNotMatch(listEl.innerHTML, /fruit/);
});
