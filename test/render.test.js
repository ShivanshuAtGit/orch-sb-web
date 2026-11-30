import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderItems } from '../src/render.js';

test('lists every item under its filter label', () => {
  const html = renderItems({ items: [{ id: 1, name: 'Apple' }], filter: 'all' });
  assert.equal(html, '<h2>All items</h2><ul><li>Apple</li></ul>');
});

test('escapes names', () => {
  assert.match(renderItems({ items: [{ id: 1, name: '<b>' }], filter: 'fruit' }), /&lt;b&gt;/);
});
