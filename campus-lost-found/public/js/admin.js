import { api } from './api.js';
import { $, $$, esc, fmtDate, toast, renderHeader, requireAuth, claimHtml, bindClaimActions } from './ui.js';

renderHeader();
requireAuth('admin');

$$('.tabs button').forEach((b) =>
  b.addEventListener('click', () => {
    $$('.tabs button').forEach((x) => x.setAttribute('aria-selected', x === b));
    $$('.admin-panel').forEach((p) => (p.hidden = p.id !== `panel-${b.dataset.tab}`));
  })
);

function bars(el, data) {
  const max = Math.max(1, ...Object.values(data));
  const rows = Object.entries(data).sort((a, b) => b[1] - a[1]);
  el.innerHTML = rows.length ? rows.map(([k, v]) => `<div class="bar-row"><span>${esc(k)}</span><div class="bar"><span data-w="${Math.round((v / max) * 100)}"></span></div><b>${v}</b></div>`).join('') : '<p class="meta">No data yet.</p>';
  $$('.bar span', el).forEach((s) => (s.style.width = `${s.dataset.w}%`)); // set via CSSOM so the strict CSP allows it
}

async function loadStats() {
  const s = await api('/admin/stats');
  $('#stats').innerHTML = [
    ['Users', s.users], ['Listings', s.items], ['Open items', s.byStatus.open || 0], ['Resolved', s.byStatus.resolved || 0],
    ['Claims', s.claims], ['Pending claims', s.claimsByStatus.pending || 0],
  ].map(([l, n]) => `<div class="stat"><b>${n}</b>${l}</div>`).join('');
  bars($('#chart-category'), s.byCategory);
  bars($('#chart-type'), { Lost: s.byType.lost || 0, Found: s.byType.found || 0 });
}

async function loadItems() {
  const { items } = await api('/admin/items');
  $('#items-body').innerHTML = items
    .map((i) => `<tr data-id="${i._id}"><td><a href="item.html?id=${i._id}">${esc(i.name)}</a></td><td><span class="badge ${i.type}">${i.type}</span></td><td><span class="badge ${i.status}">${i.status}</span></td><td>${esc(i.reportedBy?.name || '-')}</td><td>${fmtDate(i.date)}</td>
      <td><div class="row"><button class="btn btn-sm" data-item-act="toggle" data-status="${i.status}">${i.status === 'open' ? 'Resolve' : 'Reopen'}</button><button class="btn btn-sm btn-danger" data-item-act="delete">Delete</button></div></td></tr>`)
    .join('');
}

async function loadClaims() {
  const { claims } = await api('/admin/claims');
  $('#claims-list').innerHTML = claims.length ? claims.map((c) => claimHtml(c, { item: true, claimant: true, actions: true })).join('') : '<p class="empty">No claims yet.</p>';
}

async function loadUsers() {
  const { users } = await api('/admin/users');
  $('#users-body').innerHTML = users.map((u) => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${u.role}</td><td>${fmtDate(u.createdAt)}</td></tr>`).join('');
}

const refresh = () => Promise.all([loadStats(), loadItems(), loadClaims(), loadUsers()]).catch((e) => toast(e.message, 'err'));

$('#items-body').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-item-act]');
  if (!btn) return;
  const id = btn.closest('tr').dataset.id;
  try {
    if (btn.dataset.itemAct === 'delete') {
      if (!confirm('Delete this listing and its claims?')) return;
      await api(`/items/${id}`, { method: 'DELETE' });
      toast('Listing deleted');
    } else {
      await api(`/items/${id}`, { method: 'PUT', body: { status: btn.dataset.status === 'open' ? 'resolved' : 'open' } });
      toast('Status updated');
    }
    refresh();
  } catch (err) {
    toast(err.message, 'err');
  }
});
bindClaimActions($('#claims-list'), refresh);
refresh();
