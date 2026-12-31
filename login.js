// Demo login only: the check runs in the browser, so it does not protect anything.
// Replace with Supabase Auth before putting real data in.
(() => {
  const loginName = u => u.username || u.name.split(' ')[0].toLowerCase();
  if (window.CLOUD || signedIn()) return;
  const accounts = db.users.filter(u => u.status === 'Active');
  document.body.classList.add('locked');
  document.body.insertAdjacentHTML('beforeend', `<div id="login"><form class="card">
    <img src="logo.webp" alt="Ami Care Products"><h1>Ami Care CRM</h1>
    <label>Username<input name="name" autocomplete="username" required></label>
    <label>Password<span class="pwWrap"><input name="pass" type="password" autocomplete="current-password" required><button type="button" class="pwEye" data-eye aria-pressed="false">Show</button></span></label>
    <p class="err" role="alert"></p><button class="btn primary">Log in</button>
    <p class="mute">Demo accounts: click one to log in</p>
    <div class="quick">${accounts.map(u => `<button type="button" class="btn" data-id="${esc(u.id)}">${esc(u.role)}<small>${esc(loginName(u))}</small></button>`).join('')}</div>
  </form></div>`);
  const box = document.querySelector('#login form');
  const enter = u => { localStorage.setItem(KEY + '-session', u.id); localStorage.setItem(KEY + '-user', u.id); save(); if (location.hash !== '#/setup') location.hash = '#/home'; location.reload() };
  box.onsubmit = e => {
    e.preventDefault();
    const u = accounts.find(a => loginName(a) === box.elements.name.value.trim().toLowerCase());
    if (u && box.elements.pass.value === (u.password || DEMO_PASSWORD)) enter(u);
    else box.querySelector('.err').textContent = 'Wrong username or password.';
  };
  box.querySelector('.quick').onclick = e => { const b = e.target.closest('[data-id]'); if (b) enter(accounts.find(u => u.id === b.dataset.id)) };
})();
