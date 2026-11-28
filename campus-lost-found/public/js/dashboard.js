import { api } from './api.js';
import { $, $$, esc, fmtDate, renderHeader, requireAuth, claimHtml, bindClaimActions } from './ui.js';

renderHeader();
requireAuth();

const panels = { listings: $('#tab-listings'), claims: $('#tab-claims'), received: $('#tab-received') };

$$('.tabs button').forEach((b) =>
  b.addEventListener('click', () => {
    $$('.tabs button').forEach((x) => x.setAttribute('aria-selected', x === b));
    Object.entries(panels).forEach(([k, el]) => (el.hidden = k !== b.dataset.tab));
  })
);

async function load() {
  try {
    const [mine, claims, received] = await Promise.all([api('/items/mine'), api('/claims/mine'), api('/claims/received')]);

    panels.listings.innerHTML = mine.items.length
      ? `<div class="table-wrap"><table><thead><tr><th>Item</th><th>Type</th><th>Date</th><th>Status</th><th>Pending claims</th></tr></thead><tbody>${mine.items
          .map((i) => `<tr><td><a href="item.html?id=${i._id}">${esc(i.name)}</a></td><td><span class="badge ${i.type}">${i.type}</span></td><td>${fmtDate(i.date)}</td><td><span class="badge ${i.status}">${i.status}</span></td><td>${i.pendingClaims}</td></tr>`)
          .join('')}</tbody></table></div>`
      : '<p class="empty">You have not reported anything yet. <a href="report.html">Report an item</a>.</p>';

    panels.claims.innerHTML = claims.claims.length ? claims.claims.map((c) => claimHtml(c, { item: true, withdraw: true })).join('') : '<p class="empty">You have not claimed any items. Browse listings to find yours.</p>';
    panels.received.innerHTML = received.claims.length ? received.claims.map((c) => claimHtml(c, { item: true, claimant: true, actions: true })).join('') : '<p class="empty">No one has claimed your items yet.</p>';

    const pending = received.claims.filter((c) => c.status === 'pending').length;
    $('#received-count').textContent = pending ? ` (${pending} pending)` : '';
  } catch (err) {
    panels.listings.innerHTML = `<p class="empty">${esc(err.message)}</p>`;
  }
}

Object.values(panels).forEach((p) => bindClaimActions(p, load));
load();
