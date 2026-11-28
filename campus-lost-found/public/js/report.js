import { api } from './api.js';
import { $, $$, esc, fmtDate, toast, renderHeader, loadMeta, fillSelect, requireAuth, todayISO } from './ui.js';

renderHeader();
requireAuth();

const form = $('#report-form');
const meta = await loadMeta();
fillSelect($('#category'), meta.categories, 'Choose a category');
fillSelect($('#location'), meta.buildings, 'Choose a location');
$('#date').max = todayISO();
$('#date').value = todayISO();

const preset = new URLSearchParams(location.search).get('type');
if (['lost', 'found'].includes(preset)) $(`input[name=type][value=${preset}]`).checked = true;

// Custom feature: duplicate-item / possible-match alert, shown while the user fills the form
const alertBox = $('#dup-alert');
let timer;
async function checkDuplicates() {
  const name = $('#name').value.trim();
  if (name.length < 3) return (alertBox.hidden = true);
  const q = new URLSearchParams({ name, category: $('#category').value, location: $('#location').value });
  try {
    const { matches } = await api(`/items/duplicates?${q}`);
    alertBox.hidden = !matches.length;
    alertBox.innerHTML = matches.length
      ? `<strong>Similar items are already listed.</strong> Check these before posting a new one:<ul>${matches
          .map((m) => `<li><a href="item.html?id=${m._id}" target="_blank" rel="noopener">${esc(m.name)}</a> (${m.type}, ${esc(m.location)}, ${fmtDate(m.date)})</li>`)
          .join('')}</ul>`
      : '';
  } catch {
    alertBox.hidden = true;
  }
}
['name', 'category', 'location'].forEach((id) =>
  $(`#${id}`).addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(checkDuplicates, 400);
  })
);

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#form-error');
  err.textContent = '';
  const file = $('#image').files[0];
  if (file && file.size > 2 * 1024 * 1024) return (err.textContent = 'Image must be 2 MB or smaller');
  if (file && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return (err.textContent = 'Use a JPG, PNG or WebP image');

  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    const { item } = await api('/items', { method: 'POST', form: new FormData(form) });
    toast('Item reported');
    location.href = `item.html?id=${item._id}`;
  } catch (ex) {
    err.textContent = ex.message;
    btn.disabled = false;
  }
});
