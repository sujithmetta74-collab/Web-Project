import { api, setSession, getUser } from './api.js';
import { $, renderHeader } from './ui.js';

renderHeader();
if (getUser()) location.href = 'dashboard.html';

const form = $('#auth-form');
const isRegister = form.dataset.mode === 'register';

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#form-error');
  err.textContent = '';
  const data = Object.fromEntries(new FormData(form));

  // Client-side checks (the server validates again)
  if (isRegister && data.password !== data.confirm) {
    err.textContent = 'Passwords do not match';
    return;
  }
  const btn = form.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    const body = isRegister ? { name: data.name, email: data.email, password: data.password } : { email: data.email, password: data.password };
    const { token, user } = await api(`/auth/${isRegister ? 'register' : 'login'}`, { method: 'POST', body });
    setSession(token, user);
    const next = new URLSearchParams(location.search).get('next');
    location.href = next && /^[\w.-]+\.html/.test(next) ? next : 'dashboard.html';
  } catch (ex) {
    err.textContent = ex.message;
    btn.disabled = false;
  }
});
