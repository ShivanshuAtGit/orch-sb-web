// Turns the API's answer into the page's list. Shared by the browser and the tests.
export function renderItems(data) {
  const label = data.filter === 'all' ? 'All items' : `Only ${data.filter}`;
  const rows = data.items.map((i) => `<li>${escape(i.name)}</li>`).join('');
  return `<h2>${escape(label)}</h2><ul>${rows}</ul>`;
}

function escape(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}
