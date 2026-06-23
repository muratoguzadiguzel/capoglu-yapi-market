'use strict';

/* ══════════════════════════════════════════
   STATE
══════════════════════════════════════════ */
const A = {
  token:      localStorage.getItem('cym_token') || '',
  user:       null,
  categories: [],
  products:   [],
  orders:     [],
  users:      [],
  currentTab: 'dashboard',
  editingProductId: null,
};

const ORDER_STATUSES = ['Hazırlanıyor', 'Kargoya Verildi', 'Teslim Edildi', 'İptal Edildi'];

/* ══════════════════════════════════════════
   HELPERS
══════════════════════════════════════════ */
const $ = id => document.getElementById(id);

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (A.token) headers.Authorization = `Bearer ${A.token}`;
  const res = await fetch(path, { ...options, headers });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Hata oluştu.', errors: [] }));
    const details = Array.isArray(data.errors) ? data.errors.filter(Boolean) : [];
    if (details.length) throw new Error(details.join('\n'));
    throw new Error(data.message || 'Hata oluştu.');
  }
  return res.json();
}

function fmt(n) {
  return Number(n).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
}

function escHtml(str) {
  return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function statusBadgeClass(status) {
  const map = {
    'Hazırlanıyor':    'badge-preparing',
    'Kargoya Verildi': 'badge-shipped',
    'Teslim Edildi':   'badge-delivered',
    'İptal Edildi':    'badge-cancelled',
  };
  return map[status] || 'badge-default';
}

function stockClass(stock) {
  if (stock <= 0) return 'stock-out';
  if (stock < 5)  return 'stock-low';
  return 'stock-ok';
}

function showMsg(elId, message, type = 'error') {
  const el = $(elId);
  if (!el) return;
  el.textContent = message;
  el.className = `msg ${type}`;
  el.classList.remove('hidden');
  setTimeout(() => { if (el.textContent === message) el.classList.add('hidden'); }, 4000);
}

function populateCategorySelect() {
  const pfCat = $('pf-category');
  if (!pfCat) return;
  pfCat.innerHTML = A.categories.map(c => `<option value="${escHtml(c)}">${escHtml(c)}</option>`).join('');
}

/* ══════════════════════════════════════════
   TABS
══════════════════════════════════════════ */
function switchTab(tab) {
  A.currentTab = tab;
  document.querySelectorAll('.tab-section').forEach(s => s.classList.add('hidden'));
  document.querySelectorAll('.nav-item[data-tab]').forEach(b => b.classList.remove('active'));

  const section = $(`tab-${tab}`);
  if (section) section.classList.remove('hidden');

  const navBtn = document.querySelector(`.nav-item[data-tab="${tab}"]`);
  if (navBtn) navBtn.classList.add('active');

  const titles = { dashboard: 'Gösterge Paneli', products: 'Ürün Yönetimi', orders: 'Sipariş Yönetimi', users: 'Üye Yönetimi' };
  const titleEl = $('page-title');
  if (titleEl) titleEl.textContent = titles[tab] || 'Admin';

  // Reload data for the tab
  if (tab === 'dashboard') loadDashboard();
  if (tab === 'products')  { renderProductList(); renderCategoryList(); }
  if (tab === 'orders')    renderOrderList();
  if (tab === 'users')     renderUserList();
}

/* ══════════════════════════════════════════
   AUTH
══════════════════════════════════════════ */
async function tryAutoLogin() {
  if (!A.token) return false;
  try {
    A.user = await api('/api/auth/me');
    if (A.user.role !== 'admin') { A.user = null; A.token = ''; return false; }
    return true;
  } catch (_) {
    A.token = ''; localStorage.removeItem('cym_token');
    return false;
  }
}

function showPanel() {
  $('login-wall').classList.add('hidden');
  $('panel-content').classList.remove('hidden');
  const ui = $('admin-user-info');
  if (ui) ui.textContent = `Giriş: ${A.user.name}`;
}

function showLoginWall() {
  $('login-wall').classList.remove('hidden');
  $('panel-content').classList.add('hidden');
}

async function doLogin(email, password) {
  const res = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  if (res.user.role !== 'admin') throw new Error('Bu hesabın admin yetkisi yok.');
  A.user  = res.user;
  A.token = res.token;
  localStorage.setItem('cym_token', A.token);
  showPanel();
  await loadAll();
  switchTab('dashboard');
}

async function logout() {
  try { await api('/api/auth/logout', { method: 'POST' }); } catch (_) {}
  A.user  = null;
  A.token = '';
  localStorage.removeItem('cym_token');
  showLoginWall();
}

/* ══════════════════════════════════════════
   DATA LOADERS
══════════════════════════════════════════ */
async function loadAll() {
  [A.categories, A.products, A.orders, A.users] = await Promise.all([
    api('/api/categories'),
    api('/api/products'),
    api('/api/orders'),
    api('/api/admin/users'),
  ]);

  populateCategorySelect();
}

async function loadDashboard() {
  try {
    const stats = await api('/api/admin/stats');
    $('stat-products').textContent = stats.totalProducts;
    $('stat-orders').textContent   = stats.totalOrders;
    $('stat-users').textContent    = stats.totalUsers;
    $('stat-revenue').textContent  = fmt(stats.totalRevenue);
    $('stat-pending').textContent  = stats.pendingOrders;
    $('stat-lowstock').textContent = stats.lowStock;
  } catch (err) { console.error(err); }

  const recentOrders = [...A.orders].slice(0, 5);
  const el = $('dash-recent-orders');
  if (!el) return;
  if (!recentOrders.length) { el.innerHTML = '<div class="empty-state"><div class="big">-</div><p>Henüz sipariş yok.</p></div>'; return; }
  el.innerHTML = `
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Sipariş No</th>
            <th>Müşteri</th>
            <th>Tutar</th>
            <th>Durum</th>
            <th>Tarih</th>
          </tr>
        </thead>
        <tbody>
          ${recentOrders.map(o => `
            <tr>
              <td><code style="font-size:.78rem;">${o.id}</code></td>
              <td>${escHtml(o.userName || o.userEmail)}</td>
              <td>${fmt(o.total)}</td>
              <td><span class="badge ${statusBadgeClass(o.status)}">${escHtml(o.status)}</span></td>
              <td>${new Date(o.createdAt).toLocaleDateString('tr-TR')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>`;
}

/* ══════════════════════════════════════════
   PRODUCTS TAB
══════════════════════════════════════════ */
function renderProductList(filter = '') {
  const el = $('admin-product-list');
  if (!el) return;
  const key = filter.toLowerCase();
  const list = key
    ? A.products.filter(p => p.name.toLowerCase().includes(key) || p.category.toLowerCase().includes(key))
    : A.products;

  if (!list.length) { el.innerHTML = '<div class="empty-state"><div class="big">-</div><p>Ürün bulunamadı.</p></div>'; return; }
  el.innerHTML = list.map(p => `
    <div class="product-row">
      <img src="${escHtml(p.image || '')}" alt="${escHtml(p.name)}" class="product-row-img"
           onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22100%22 height=%22100%22><rect fill=%22%23f1f5f9%22 width=%22100%25%22 height=%22100%25%22/><text x=%2250%25%22 y=%2255%25%22 text-anchor=%22middle%22 fill=%22%2394a3b8%22 font-size=%2224%22>YOK</text></svg>'" />
      <div class="product-row-info">
        <div class="product-row-name">${escHtml(p.name)}</div>
        <div class="product-row-meta">
          ${escHtml(p.category)} | <span class="${stockClass(p.stock)}">Stok: ${p.stock}</span>
          ${Number(p.discountRate || 0) > 0 ? ` | Kampanya: %${Number(p.discountRate)}` : ''}
        </div>
      </div>
      <div class="product-row-price">${fmt(p.price)}</div>
      <div class="tbl-actions">
        <button class="btn btn-outline btn-sm" data-edit-product="${p.id}">Düzenle</button>
        <button class="btn btn-danger btn-sm" data-delete-product="${p.id}">Sil</button>
      </div>
    </div>
  `).join('');
}

function resetProductForm() {
  A.editingProductId = null;
  $('product-form-title').textContent = 'Yeni Ürün Ekle';
  $('pf-submit').textContent = 'Ürünü Kaydet';
  $('pf-id').value          = '';
  $('pf-name').value        = '';
  $('pf-description').value = '';
  $('pf-price').value       = '';
  $('pf-stock').value       = '';
  $('pf-discount-rate').value = '';
  $('pf-image').value       = '';
  const prev = $('pf-image-preview');
  if (prev) prev.classList.add('hidden');
  const cats = $('pf-category');
  if (cats && A.categories.length) cats.value = A.categories[0];
  $('pf-msg').classList.add('hidden');
}

function fillProductForm(p) {
  A.editingProductId = p.id;
  $('product-form-title').textContent = 'Ürünü Düzenle';
  $('pf-submit').textContent = 'Güncelle';
  $('pf-id').value          = p.id;
  $('pf-name').value        = p.name;
  $('pf-description').value = p.description;
  $('pf-category').value    = p.category;
  $('pf-price').value       = p.price;
  $('pf-stock').value       = p.stock;
  $('pf-discount-rate').value = Number(p.discountRate || 0);
  $('pf-image').value       = p.image || '';
  updateImagePreview(p.image || '');
  $('pf-msg').classList.add('hidden');
  $('tab-products').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function updateImagePreview(url) {
  const prev = $('pf-image-preview');
  if (!prev) return;
  if (url) {
    prev.innerHTML = `<img src="${escHtml(url)}" alt="Önizleme" />`;
    prev.classList.remove('hidden');
  } else {
    prev.classList.add('hidden');
  }
}

function renderCategoryList() {
  const el = $('admin-category-list');
  if (!el) return;
  if (!A.categories.length) {
    el.innerHTML = '<div class="empty-state"><div class="big">-</div><p>Kategori bulunamadı.</p></div>';
    return;
  }
  el.innerHTML = A.categories.map(cat => `
    <div class="category-row">
      <span>${escHtml(cat)}</span>
      <button class="btn btn-danger btn-sm" data-delete-category="${escHtml(cat)}">Sil</button>
    </div>
  `).join('');
}

/* ══════════════════════════════════════════
   ORDERS TAB
══════════════════════════════════════════ */
function renderOrderList(filter = 'all') {
  const el = $('admin-order-list');
  if (!el) return;
  const list = filter === 'all' ? A.orders : A.orders.filter(o => o.status === filter);

  if (!list.length) { el.innerHTML = '<div class="empty-state"><div class="big">-</div><p>Sipariş bulunamadı.</p></div>'; return; }
  el.innerHTML = list.map(o => {
    const addr = o.address;
    const addrHtml = addr
      ? `<div class="order-addr">
           ${escHtml(addr.fullName)} | ${escHtml(addr.phone)}<br>
           ${escHtml(addr.line)}, ${escHtml(addr.district)} / ${escHtml(addr.city)}
         </div>`
      : '';
    const payHtml = o.paymentMethod
      ? `<span class="order-pay">${escHtml(o.paymentMethod)}${o.cardInfo ? ' - ' + escHtml(o.cardInfo.maskedNumber) : ''}</span>`
      : '';
    return `
    <div class="order-row">
      <div class="order-row-header">
        <div>
          <div class="order-row-id">${o.id}</div>
          <div class="order-row-user">${escHtml(o.userName || o.userEmail)}</div>
        </div>
        <span class="badge ${statusBadgeClass(o.status)}" id="badge-${o.id}">${escHtml(o.status)}</span>
      </div>
      <div class="order-row-items">${o.items.map(it => `${escHtml(it.name)} × ${it.quantity}`).join(', ')}</div>
      ${addrHtml}
      <div class="order-row-footer">
        <div>
          <span class="order-row-total">${fmt(o.total)}</span>
          <span style="font-size:.78rem;color:var(--muted);margin-left:8px;">${new Date(o.createdAt).toLocaleString('tr-TR', {day:'2-digit',month:'2-digit',year:'numeric'})}</span>
          ${payHtml}
        </div>
        <div class="status-action">
          <select class="status-select" data-order-status="${o.id}">
            ${ORDER_STATUSES.map(s => `<option value="${escHtml(s)}" ${o.status === s ? 'selected' : ''}>${escHtml(s)}</option>`).join('')}
          </select>
          <button class="btn btn-sm btn-save-status" data-save-status="${o.id}">Kaydet</button>
          <button class="btn btn-danger btn-sm" data-delete-order="${o.id}">Kaydı Sil</button>
          <span class="save-indicator hidden" id="saved-${o.id}">Kaydedildi</span>
        </div>
      </div>
    </div>`;
  }).join('');
}

/* ══════════════════════════════════════════
   USERS TAB
══════════════════════════════════════════ */
function renderUserList(filter = '') {
  const el = $('admin-user-list');
  if (!el) return;
  const key = filter.toLowerCase();
  const list = key
    ? A.users.filter(u =>
        u.name.toLowerCase().includes(key) ||
        String(u.username || u.email || "").toLowerCase().includes(key) ||
        String(u.contactEmail || "").toLowerCase().includes(key)
      )
    : A.users;

  if (!list.length) { el.innerHTML = '<div class="empty-state"><div class="big">-</div><p>Üye bulunamadı.</p></div>'; return; }
  el.innerHTML = `
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Ad Soyad</th>
            <th>Kullanıcı Adı</th>
            <th>E-posta</th>
            <th>Şifre</th>
            <th>Rol</th>
            <th>Kayıt Tarihi</th>
            <th>İşlemler</th>
          </tr>
        </thead>
        <tbody>
          ${list.map(u => `
            <tr>
              <td>${escHtml(u.name)}</td>
              <td>${escHtml(u.username || u.email || '')}</td>
              <td>${escHtml(u.contactEmail || '—')}</td>
              <td><span class="pw-cell">${escHtml(u.password || '—')}</span></td>
              <td><span class="badge ${u.role === 'admin' ? 'badge-admin' : 'badge-customer'}">${u.role === 'admin' ? 'Admin' : 'Müşteri'}</span></td>
              <td>${u.createdAt ? new Date(u.createdAt).toLocaleDateString('tr-TR') : '—'}</td>
              <td>
                <div class="tbl-actions">
                  <button class="btn btn-outline btn-sm" data-edit-user="${u.id}">Düzenle</button>
                  <button class="btn btn-danger btn-sm" data-delete-user="${u.id}" ${u.id === A.user.id ? 'disabled title="Kendinizi silemezsiniz"' : ''}>Sil</button>
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>`;
}

function openEditUserModal(userId) {
  const user = A.users.find(u => u.id === userId);
  if (!user) return;
  $('eu-id').value       = user.id;
  $('eu-name').value     = user.name;
  $('eu-username').value = user.username || user.email || '';
  $('eu-contact-email').value = user.contactEmail || '';
  $('eu-password').value = user.password || '';
  $('eu-role').value     = user.role;
  $('eu-msg').classList.add('hidden');
  // Göster/gizle butonu reset
  const pwInput = $('eu-password');
  pwInput.type = 'password';
  $('edit-user-modal').showModal();
}

// Şifre göster/gizle
$('eu-pw-toggle')?.addEventListener('click', () => {
  const inp = $('eu-password');
  inp.type = inp.type === 'password' ? 'text' : 'password';
});

/* ══════════════════════════════════════════
   EVENT LISTENERS
══════════════════════════════════════════ */

// Sidebar tabs
document.querySelectorAll('.nav-item[data-tab]').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

// Sidebar logout
$('sidebar-logout')?.addEventListener('click', logout);

// Mobile menu toggle
$('menu-toggle')?.addEventListener('click', () => {
  $('sidebar').classList.toggle('open');
});
document.addEventListener('click', e => {
  const sidebar = $('sidebar');
  const toggle  = $('menu-toggle');
  if (sidebar?.classList.contains('open') && !sidebar.contains(e.target) && e.target !== toggle) {
    sidebar.classList.remove('open');
  }
});

// Login form
$('login-form')?.addEventListener('submit', async e => {
  e.preventDefault();
  const errEl = $('login-error');
  errEl.classList.add('hidden');
  try {
    await doLogin($('login-email').value.trim(), $('login-password').value);
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  }
});

// Product form
$('product-form')?.addEventListener('submit', async e => {
  e.preventDefault();
  const payload = {
    name:        $('pf-name').value.trim(),
    description: $('pf-description').value.trim(),
    category:    $('pf-category').value,
    price:       Number($('pf-price').value),
    stock:       Number($('pf-stock').value),
    discountRate:Number($('pf-discount-rate').value || 0),
    image:       $('pf-image').value.trim(),
  };
  try {
    if (A.editingProductId) {
      const updated = await api(`/api/products/${A.editingProductId}`, { method: 'PUT', body: JSON.stringify(payload) });
      const idx = A.products.findIndex(p => p.id === updated.id);
      if (idx >= 0) A.products[idx] = updated;
      showMsg('pf-msg', 'Ürün güncellendi.', 'success');
    } else {
      const created = await api('/api/products', { method: 'POST', body: JSON.stringify(payload) });
      A.products.unshift(created);
      showMsg('pf-msg', 'Ürün eklendi.', 'success');
    }
    resetProductForm();
    renderProductList();
  } catch (err) { showMsg('pf-msg', err.message, 'error'); }
});

$('pf-reset')?.addEventListener('click', resetProductForm);

// Image preview on URL input
$('pf-image')?.addEventListener('input', function () { updateImagePreview(this.value.trim()); });

// Product list actions
$('admin-product-list')?.addEventListener('click', e => {
  const editBtn   = e.target.closest('[data-edit-product]');
  const deleteBtn = e.target.closest('[data-delete-product]');

  if (editBtn) {
    const p = A.products.find(x => x.id === editBtn.dataset.editProduct);
    if (p) fillProductForm(p);
    return;
  }
  if (deleteBtn) {
    if (!confirm('Bu ürünü silmek istediğinize emin misiniz?')) return;
    api(`/api/products/${deleteBtn.dataset.deleteProduct}`, { method: 'DELETE' })
      .then(() => {
        A.products = A.products.filter(p => p.id !== deleteBtn.dataset.deleteProduct);
        renderProductList($('product-search')?.value || '');
      })
      .catch(err => alert(err.message));
  }
});

// Product search
$('product-search')?.addEventListener('input', function () { renderProductList(this.value); });

$('category-form')?.addEventListener('submit', async e => {
  e.preventDefault();
  const name = $('cat-name').value.trim();
  if (!name) { showMsg('cat-msg', 'Kategori adı zorunludur.'); return; }
  try {
    await api('/api/admin/categories', { method: 'POST', body: JSON.stringify({ name }) });
    A.categories.push(name);
    populateCategorySelect();
    renderCategoryList();
    $('cat-name').value = '';
    showMsg('cat-msg', 'Kategori eklendi.', 'success');
  } catch (err) {
    showMsg('cat-msg', err.message, 'error');
  }
});

$('admin-category-list')?.addEventListener('click', async e => {
  const deleteBtn = e.target.closest('[data-delete-category]');
  if (!deleteBtn) return;
  const name = deleteBtn.dataset.deleteCategory;
  if (!confirm(`"${name}" kategorisini silmek istediğinize emin misiniz?`)) return;
  try {
    await api(`/api/admin/categories/${encodeURIComponent(name)}`, { method: 'DELETE' });
    A.categories = A.categories.filter(c => c !== name);
    populateCategorySelect();
    renderCategoryList();
    showMsg('cat-msg', 'Kategori silindi.', 'success');
  } catch (err) {
    showMsg('cat-msg', err.message, 'error');
  }
});

// Order status save (via Kaydet button)
$('admin-order-list')?.addEventListener('click', async e => {
  const saveBtn = e.target.closest('[data-save-status]');
  if (saveBtn) {
    const orderId = saveBtn.dataset.saveStatus;
    const sel = $('admin-order-list').querySelector(`[data-order-status="${orderId}"]`);
    if (!sel) return;
    saveBtn.disabled = true;
    saveBtn.textContent = '...';
    try {
      const updated = await api(`/api/orders/${orderId}/status`, { method: 'PATCH', body: JSON.stringify({ status: sel.value }) });
      const idx = A.orders.findIndex(o => o.id === updated.id);
      if (idx >= 0) A.orders[idx] = updated;
      const badge = $(`badge-${orderId}`);
      if (badge) { badge.textContent = updated.status; badge.className = `badge ${statusBadgeClass(updated.status)}`; }
      const ind = $(`saved-${orderId}`);
      if (ind) { ind.classList.remove('hidden'); setTimeout(() => ind.classList.add('hidden'), 2500); }
      if (A.currentTab === 'dashboard') loadDashboard();
    } catch (err) {
      alert(err.message);
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Kaydet';
    }
    return;
  }

  const deleteBtn = e.target.closest('[data-delete-order]');
  if (deleteBtn) {
    if (!confirm('Bu sipariş kaydını kalıcı olarak silmek istediğinize emin misiniz?')) return;
    try {
      await api(`/api/admin/orders/${deleteBtn.dataset.deleteOrder}`, { method: 'DELETE' });
      A.orders = A.orders.filter(o => o.id !== deleteBtn.dataset.deleteOrder);
      renderOrderList($('order-filter')?.value || 'all');
      loadDashboard();
    } catch (err) {
      alert(err.message);
    }
  }
});

// Order filter
$('order-filter')?.addEventListener('change', function () { renderOrderList(this.value); });

// User list actions
$('admin-user-list')?.addEventListener('click', e => {
  const editBtn   = e.target.closest('[data-edit-user]');
  const deleteBtn = e.target.closest('[data-delete-user]');

  if (editBtn) { openEditUserModal(editBtn.dataset.editUser); return; }
  if (deleteBtn) {
    if (!confirm('Bu üyeyi silmek istediğinize emin misiniz?')) return;
    api(`/api/admin/users/${deleteBtn.dataset.deleteUser}`, { method: 'DELETE' })
      .then(() => {
        A.users = A.users.filter(u => u.id !== deleteBtn.dataset.deleteUser);
        renderUserList($('user-search')?.value || '');
      })
      .catch(err => alert(err.message));
  }
});

// User search
$('user-search')?.addEventListener('input', function () { renderUserList(this.value); });

// Edit user modal
$('close-edit-user')?.addEventListener('click', () => $('edit-user-modal').close());

$('edit-user-form')?.addEventListener('submit', async e => {
  e.preventDefault();
  const id       = $('eu-id').value;
  const newUsername = $('eu-username').value.trim();
  const newContactEmail = $('eu-contact-email').value.trim().toLowerCase();
  const newPw    = $('eu-password').value.trim();
  if (!newUsername) { showMsg('eu-msg', 'Kullanıcı adı boş olamaz.', 'error'); return; }
  if (newContactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newContactEmail)) {
    showMsg('eu-msg', 'Geçerli bir e-posta girin.', 'error');
    return;
  }
  if (newPw && newPw.length < 6) { showMsg('eu-msg', 'Şifre en az 6 karakter olmalıdır.', 'error'); return; }
  const payload = {
    name:  $('eu-name').value.trim(),
    username: newUsername,
    contactEmail: newContactEmail,
    role:  $('eu-role').value,
    ...(newPw ? { password: newPw } : {})
  };
  try {
    const updated = await api(`/api/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
    const idx = A.users.findIndex(u => u.id === id);
    if (idx >= 0) A.users[idx] = { ...A.users[idx], ...updated };
    $('edit-user-modal').close();
    renderUserList($('user-search')?.value || '');
  } catch (err) { showMsg('eu-msg', err.message, 'error'); }
});

// Close edit user modal on backdrop
document.addEventListener('click', e => {
  if (e.target === $('edit-user-modal')) $('edit-user-modal').close();
});

/* ══════════════════════════════════════════
   BOOTSTRAP
══════════════════════════════════════════ */
async function init() {
  const loggedIn = await tryAutoLogin();
  if (loggedIn) {
    showPanel();
    await loadAll();
    switchTab('dashboard');
  } else {
    showLoginWall();
  }
}

init().catch(console.error);
