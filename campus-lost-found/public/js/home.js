import { api } from './api.js';
import { $, esc, itemCard, renderHeader, loadMeta, fillSelect } from './ui.js';

renderHeader();
const form = $('#filters');
let page = 1;

function debounce(fn, ms = 300) {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

async function load() {
  const params = new URLSearchParams({ page, limit: 9 });
  for (const [k, v] of new FormData(form)) if (v) params.set(k, v);
  const grid = $('#grid');
  try {
    const { items, total, pages } = await api(`/items?${params}`);
    const filtered = [...params.keys()].some((k) => !['page', 'limit', 'sort', 'status'].includes(k));
    $('#results-title').textContent = filtered ? 'Search results' : 'Recently reported';
    $('#count').textContent = `${total} ${total === 1 ? 'item' : 'items'}`;
    grid.innerHTML = items.length ? items.map(itemCard).join('') : '<p class="empty">No items match your search. Try fewer filters, or report the item yourself.</p>';
    $('#pager').innerHTML = pages > 1 ? `<button class="btn btn-sm" id="prev" ${page <= 1 ? 'disabled' : ''}>Previous</button><span>Page ${page} of ${pages}</span><button class="btn btn-sm" id="next" ${page >= pages ? 'disabled' : ''}>Next</button>` : '';
    $('#prev')?.addEventListener('click', () => { page--; load(); });
    $('#next')?.addEventListener('click', () => { page++; load(); });
  } catch (err) {
    grid.innerHTML = `<p class="empty">${esc(err.message)}</p>`;
  }
}

const meta = await loadMeta();
fillSelect($('#category'), meta.categories, 'All categories');
fillSelect($('#location'), meta.buildings, 'All locations');

form.addEventListener('submit', (e) => { e.preventDefault(); page = 1; load(); });
form.addEventListener('change', () => { page = 1; load(); });
$('#q').addEventListener('input', debounce(() => { page = 1; load(); }));
load();
