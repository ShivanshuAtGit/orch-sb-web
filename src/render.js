// Turns the API's answer into the page's list. Shared by the browser and the tests.
export function renderItems(data) {
  const label = data.filter === 'all' ? 'All items' : `Only ${data.filter}`;
  const rows = data.items.map((i) => `<li>${escape(i.name)}</li>`).join('');
  const body = data.items.length === 0 ? '<p>No items.</p>' : `<ul>${rows}</ul>`;
  return `<h2>${escape(label)}</h2>${body}`;
}

// The pill buttons: All first, then one per { kind, label }. `selected` is a kind, or null for All.
export function renderFilters(filters, selected) {
  const pills = [{ kind: null, label: 'All' }, ...(filters ?? [])];
  return pills
    .map((f) => {
      const active = (f.kind ?? null) === (selected ?? null);
      const kind = f.kind === null ? '' : ` data-kind="${escape(f.kind)}"`;
      const cls = active ? 'pill active' : 'pill';
      return `<button type="button" class="${cls}" aria-pressed="${active}"${kind}>${escape(f.label)}</button>`;
    })
    .join('');
}

export function itemsUrl(api, kind) {
  return kind ? `${api}/items?filter=${encodeURIComponent(kind)}` : `${api}/items`;
}

const DOWN = 'The items API is not running.';

// Holds the page's state. The filter lives here only, not in the URL, so a reload opens on All.
export function createItemsPage({ api, fetch, listEl, filtersEl }) {
  let filters = [];
  let latest = 0;

  async function load(kind) {
    const id = ++latest;
    listEl.innerHTML = '';
    listEl.textContent = 'Loading…';
    try {
      const res = await fetch(itemsUrl(api, kind));
      if (!res.ok) throw new Error(`status ${res.status}`);
      const data = await res.json();
      if (id !== latest) return;
      // The buttons come from the first (unfiltered) response only.
      if (kind === null) filters = data.filters ?? [];
      filtersEl.innerHTML = renderFilters(filters, kind);
      listEl.textContent = '';
      listEl.innerHTML = renderItems(data);
    } catch {
      if (id !== latest) return;
      filtersEl.innerHTML = renderFilters(filters, kind);
      listEl.innerHTML = '';
      listEl.textContent = DOWN;
    }
  }

  return {
    start: () => load(null),
    select: (kind) => load(kind || null),
  };
}

function escape(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}
