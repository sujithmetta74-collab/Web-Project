import { api, getUser } from './api.js';
import { $, esc, fmtDate, icon, toast, renderHeader, loadMeta, fillSelect, claimHtml, bindClaimActions, todayISO } from './ui.js';

renderHeader();
const id = new URLSearchParams(location.search).get('id');
const root = $('#item-root');
let item;

async function load() {
  try {
    ({ item } = await api(`/items/${id}`));
    await render();
  } catch (err) {
    root.innerHTML = `<p class="empty">${esc(err.message)}</p>`;
  }
}

async function render() {
  const user = getUser();
  const isOwner = !!user && item.reportedBy?._id === user.id;
  const manage = isOwner || user?.role === 'admin';
  const media = item.imageUrl ? `<img src="${esc(item.imageUrl)}" alt="${esc(item.name)}">` : `<span aria-hidden="true">${icon(item.category)}</span>`;
  document.title = `${item.name} - Campus Lost & Found`;

  root.innerHTML = `
    <div class="detail">
      <div class="tag-media">${media}</div>
      <div class="stack">
        <div>
          <div class="row"><span class="badge ${item.type}">${item.type === 'lost' ? 'Lost' : 'Found'}</span><span class="badge ${item.status}">${item.status}</span></div>
          <h1>${esc(item.name)}</h1>
          <p>${esc(item.description)}</p>
          <dl class="facts">
            <dt>Category</dt><dd>${esc(item.category)}</dd>
            <dt>Location</dt><dd>${esc(item.location)}</dd>
            <dt>Date</dt><dd>${fmtDate(item.date)}</dd>
            <dt>Reported by</dt><dd>${esc(item.reportedBy?.name || 'Unknown')}</dd>
          </dl>
        </div>
        <section id="claim-area"></section>
        ${manage ? `<section class="panel" id="manage">
            <h2>Manage this listing</h2>
            <div class="row">
              <button class="btn btn-sm" id="edit-btn" type="button">Edit details</button>
              <button class="btn btn-sm" id="status-btn" type="button">${item.status === 'open' ? 'Mark as resolved' : 'Reopen listing'}</button>
              <button class="btn btn-sm btn-danger" id="delete-btn" type="button">Delete</button>
            </div>
            <form id="edit-form" hidden novalidate>
              <div class="field"><label for="e-name">Item name</label><input id="e-name" name="name" required minlength="2" maxlength="100" value="${esc(item.name)}"></div>
              <div class="form-grid">
                <div class="field"><label for="e-category">Category</label><select id="e-category" name="category"></select></div>
                <div class="field"><label for="e-location">Location</label><select id="e-location" name="location"></select></div>
              </div>
              <div class="field"><label for="e-date">Date</label><input id="e-date" name="date" type="date" max="${todayISO()}" value="${new Date(item.date).toISOString().slice(0, 10)}"></div>
              <div class="field"><label for="e-desc">Description</label><textarea id="e-desc" name="description" rows="3" maxlength="1000">${esc(item.description)}</textarea></div>
              <p class="form-error" id="edit-error" role="alert"></p>
              <button class="btn btn-primary" type="submit">Save changes</button>
            </form>
          </section>
          <section><h2>Claims</h2><div id="claims-list"></div></section>` : ''}
      </div>
    </div>`;

  renderClaimArea(user, isOwner);
  if (manage) await setupManage();
}

function renderClaimArea(user, isOwner) {
  const area = $('#claim-area');
  if (item.status !== 'open') return (area.innerHTML = '<p class="alert">This item has been resolved, so new claims are closed.</p>');
  if (isOwner) return (area.innerHTML = '');
  if (!user) return (area.innerHTML = `<p class="alert">Is this yours? <a href="login.html?next=${encodeURIComponent(`item.html?id=${id}`)}">Log in</a> to submit a claim.</p>`);

  area.innerHTML = `
    <form class="panel" id="claim-form" novalidate>
      <h2>Claim this item</h2>
      <div class="field"><label for="c-message">How can you prove it is yours?</label>
        <textarea id="c-message" name="message" rows="3" required minlength="5" maxlength="500" placeholder="Describe marks, contents, or when and where you lost it"></textarea></div>
      <div class="field"><label for="c-contact">Phone or email (optional)</label><input id="c-contact" name="contact" maxlength="100"></div>
      <p class="form-error" id="claim-error" role="alert"></p>
      <button class="btn btn-primary" type="submit">Submit claim</button>
    </form>`;
  $('#claim-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#claim-error');
    err.textContent = '';
    const data = Object.fromEntries(new FormData(e.target));
    if (data.message.trim().length < 5) return (err.textContent = 'Please write at least 5 characters');
    try {
      await api('/claims', { method: 'POST', body: { itemId: id, ...data } });
      toast('Claim submitted');
      area.innerHTML = '<p class="alert">Claim submitted. The person who reported this item will review it. Track it in your dashboard.</p>';
    } catch (ex) {
      err.textContent = ex.message;
    }
  });
}

async function setupManage() {
  const meta = await loadMeta();
  fillSelect($('#e-category'), meta.categories);
  fillSelect($('#e-location'), meta.buildings);
  $('#e-category').value = item.category;
  // a location typed freely when the item was created may not be in the list
  if (![...$('#e-location').options].some((o) => o.value === item.location)) $('#e-location').add(new Option(item.location, item.location));
  $('#e-location').value = item.location;

  $('#edit-btn').addEventListener('click', () => ($('#edit-form').hidden = !$('#edit-form').hidden));
  $('#edit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('#edit-error').textContent = '';
    try {
      await api(`/items/${id}`, { method: 'PUT', body: Object.fromEntries(new FormData(e.target)) });
      toast('Listing updated');
      load();
    } catch (ex) {
      $('#edit-error').textContent = ex.message;
    }
  });
  $('#status-btn').addEventListener('click', async () => {
    try {
      await api(`/items/${id}`, { method: 'PUT', body: { status: item.status === 'open' ? 'resolved' : 'open' } });
      toast('Status updated');
      load();
    } catch (ex) {
      toast(ex.message, 'err');
    }
  });
  $('#delete-btn').addEventListener('click', async () => {
    if (!confirm('Delete this listing and all its claims? This cannot be undone.')) return;
    try {
      await api(`/items/${id}`, { method: 'DELETE' });
      toast('Listing deleted');
      location.href = 'dashboard.html';
    } catch (ex) {
      toast(ex.message, 'err');
    }
  });

  const list = $('#claims-list');
  const loadClaims = async () => {
    const { claims } = await api(`/claims/item/${id}`);
    list.innerHTML = claims.length ? claims.map((c) => claimHtml(c, { claimant: true, actions: true })).join('') : '<p class="meta">No claims yet.</p>';
  };
  bindClaimActions(list, () => {
    loadClaims();
    api(`/items/${id}`).then((r) => { item = r.item; $('#status-btn').textContent = item.status === 'open' ? 'Mark as resolved' : 'Reopen listing'; });
  });
  loadClaims();
}

load();
