import { api, getUser, clearSession } from './api.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const todayISO = () => new Date().toISOString().slice(0, 10);

const ICONS = { Electronics: '💻', 'Books & Stationery': '📚', Clothing: '👕', 'ID & Cards': '🪪', Keys: '🔑', Bags: '🎒', Accessories: '⌚', Other: '📦' };
export const icon = (category) => ICONS[category] || '📦';

export function toast(message, kind = 'ok') {
  let box = $('#toast');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toast';
    box.setAttribute('role', 'status');
    document.body.append(box);
  }
  const el = document.createElement('div');
  el.className = `toast ${kind === 'err' ? 'err' : ''}`;
  el.textContent = message;
  box.append(el);
  setTimeout(() => el.remove(), 3500);
}

let metaCache;
export async function loadMeta() {
  metaCache ||= await api('/meta');
  return metaCache;
}

export function fillSelect(select, values, placeholder) {
  select.innerHTML = (placeholder ? `<option value="">${esc(placeholder)}</option>` : '') + values.map((v) => `<option>${esc(v)}</option>`).join('');
}

// Sends logged-out visitors to the login page; returns the user otherwise
export function requireAuth(role) {
  const user = getUser();
  if (!user) {
    location.href = `login.html?next=${encodeURIComponent(location.pathname.split('/').pop() + location.search)}`;
    return null;
  }
  if (role && user.role !== role) {
    location.href = 'index.html';
    return null;
  }
  return user;
}

export function renderHeader() {
  const user = getUser();
  const page = location.pathname.split('/').pop() || 'index.html';
  const link = (href, label) => `<a href="${href}" ${page === href ? 'aria-current="page"' : ''}>${label}</a>`;
  $('#site-header').innerHTML = `
    <div class="bar">
      <a class="brand" href="index.html">Campus <span>Lost &amp; Found</span></a>
      <nav aria-label="Main">
        ${link('index.html', 'Browse items')}
        ${link('report.html', 'Report an item')}
        ${user ? link('dashboard.html', 'My dashboard') : ''}
        ${user?.role === 'admin' ? link('admin.html', 'Admin') : ''}
        ${user ? `<span class="hello">Hi, ${esc(user.name.split(' ')[0])}</span><button id="logout" type="button">Log out</button>` : `${link('login.html', 'Log in')}${link('register.html', 'Register')}`}
      </nav>
    </div>`;
  $('#logout')?.addEventListener('click', () => {
    clearSession();
    location.href = 'index.html';
  });
}

export function itemCard(item) {
  const media = item.imageUrl ? `<img src="${esc(item.imageUrl)}" alt="${esc(item.name)}" loading="lazy">` : `<span aria-hidden="true">${icon(item.category)}</span>`;
  return `
    <a class="tag-card ${item.type}" href="item.html?id=${item._id}">
      <div class="tag-media">${media}</div>
      <div class="row"><span class="badge ${item.type}">${item.type === 'lost' ? 'Lost' : 'Found'}</span>${item.status === 'resolved' ? '<span class="badge resolved">Resolved</span>' : ''}</div>
      <h3>${esc(item.name)}</h3>
      <span class="meta">${esc(item.location)} · ${fmtDate(item.date)}</span>
      <span class="meta">${esc(item.category)}</span>
    </a>`;
}

export function claimHtml(c, { item = false, claimant = false, actions = false, withdraw = false } = {}) {
  const title = item && c.item ? `<a href="item.html?id=${c.item._id}">${esc(c.item.name)}</a>` : esc(c.claimant?.name || '');
  return `
    <article class="claim" data-id="${c._id}">
      <div class="claim-head"><strong>${title}</strong><span class="badge ${c.status}">${c.status}</span></div>
      ${claimant && item && c.claimant ? `<p class="meta">Claimed by ${esc(c.claimant.name)} (${esc(c.claimant.email)})</p>` : ''}
      ${claimant && !item && c.claimant ? `<p class="meta">${esc(c.claimant.email)}</p>` : ''}
      <p>${esc(c.message)}</p>
      ${c.contact ? `<p class="meta">Contact: ${esc(c.contact)}</p>` : ''}
      <p class="meta">Submitted ${fmtDate(c.createdAt)}</p>
      ${actions && c.status === 'pending' ? '<div class="row"><button class="btn btn-sm btn-found" data-act="approve">Approve</button><button class="btn btn-sm btn-danger" data-act="reject">Reject</button></div>' : ''}
      ${withdraw && c.status === 'pending' ? '<button class="btn btn-sm" data-act="withdraw">Withdraw claim</button>' : ''}
    </article>`;
}

// One click handler for approve / reject / withdraw buttons inside a container
export function bindClaimActions(container, reload) {
  container.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = btn.closest('[data-id]').dataset.id;
    const act = btn.dataset.act;
    try {
      if (act === 'withdraw') {
        if (!confirm('Withdraw this claim?')) return;
        await api(`/claims/${id}`, { method: 'DELETE' });
        toast('Claim withdrawn');
      } else {
        await api(`/claims/${id}/status`, { method: 'PUT', body: { status: act === 'approve' ? 'approved' : 'rejected' } });
        toast(act === 'approve' ? 'Claim approved' : 'Claim rejected');
      }
      reload();
    } catch (err) {
      toast(err.message, 'err');
    }
  });
}
