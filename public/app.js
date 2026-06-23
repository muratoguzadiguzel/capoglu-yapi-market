'use strict';

/* ══════════════════════════════════════════
   STATE
══════════════════════════════════════════ */
const S = {
  token:            localStorage.getItem('cym_token') || '',
  user:             null,
  categories:       [],
  products:         [],
  selectedCategory: 'all',
  sort:             '',
  search:           '',
  campaignProducts: [],
  campaignIndex:    0,
  campaignTimer:    null,
  cart:             { items: [], total: 0 },
  orders:           [],
  authMode:         'login',
  cartOpen:         false,
};

const ORDER_STATUS_CSS = {
  'Hazırlanıyor':   'status-preparing',
  'Kargoya Verildi':'status-shipped',
  'Teslim Edildi':  'status-delivered',
};

/* ══════════════════════════════════════════
   ELEMENT REFERENCES
══════════════════════════════════════════ */
const $ = id => document.getElementById(id);

const el = {
  searchInput: $('search-input'),
  productCategoryFilter: $('product-category-filter'),
  productSortFilter: $('product-sort-filter'),
  products:    $('products'),
  sectionTitle:$('section-title'),
  productCount:$('product-count'),
  cartBtn:     $('cart-btn'),
  cartBadge:   $('cart-badge'),
  cartPanel:   $('cart-panel'),
  cartOverlay: $('cart-overlay'),
  closeCart:   $('close-cart'),
  cartItems:   $('cart-items'),
  cartTotal:   $('cart-total'),
  createOrder: $('create-order'),
  authZone:    $('auth-zone'),
  authModal:   $('auth-modal'),
  closeAuth:   $('close-auth'),
  tabLogin:    $('tab-login'),
  tabRegister: $('tab-register'),
  authName:    $('auth-name'),
  nameField:   $('name-field'),
  authEmail:   $('auth-email'),
  registerEmailField: $('register-email-field'),
  authRegisterEmail: $('auth-register-email'),
  authPassword:$('auth-password'),
  authMsg:     $('auth-msg'),
  authSubmit:  $('auth-submit'),
  authForm:    $('auth-form'),
  detailModal: $('detail-modal'),
  detailContent:$('detail-content'),
  closeDetail: $('close-detail'),
  ordersModal: $('orders-modal'),
  ordersList:  $('orders-list'),
  closeOrders: $('close-orders'),
  profileModal:$('profile-modal'),
  profileForm: $('profile-form'),
  profileName: $('profile-name'),
  profileEmail:$('profile-email'),
  profileOldPw:$('profile-old-pw'),
  profileNewPw:$('profile-new-pw'),
  profileMsg:  $('profile-msg'),
  closeProfile:$('close-profile'),
  footerCats:  $('footer-cats'),
  yearEl:      $('year'),
  campaignTrack: $('campaign-track'),
  campaignPrev: $('campaign-prev'),
  campaignNext: $('campaign-next'),
};

/* ══════════════════════════════════════════
   API HELPER
══════════════════════════════════════════ */
async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (S.token) headers.Authorization = `Bearer ${S.token}`;
  const res = await fetch(path, { ...options, headers });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Bir hata oluştu.', errors: [] }));
    const details = Array.isArray(data.errors) ? data.errors.filter(Boolean) : [];
    if (details.length) {
      throw new Error(details.join('\n'));
    }
    throw new Error(data.message || 'Bir hata oluştu.');
  }
  return res.json();
}

function fmt(n) {
  return Number(n).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
}

function effectivePrice(p) {
  const rate = Number(p?.discountRate || 0);
  const price = Number(p?.price || 0);
  if (rate > 0 && rate <= 90) return Number((price * (1 - rate / 100)).toFixed(2));
  return price;
}

function priceHtml(p, size = 'card') {
  const rate = Number(p?.discountRate || 0);
  const discounted = effectivePrice(p);
  if (rate > 0) {
    const priceClass = size === 'detail' ? 'detail-price' : 'product-price';
    return `<div class="${priceClass} price-discounted">
      <span class="price-current">${fmt(discounted)}</span>
      <span class="price-old">${fmt(p.price)}</span>
      <span class="price-badge">%${rate} İndirim</span>
    </div>`;
  }
  const priceClass = size === 'detail' ? 'detail-price' : 'product-price';
  return `<div class="${priceClass}">${fmt(p.price)}</div>`;
}

function statusClass(status) {
  return ORDER_STATUS_CSS[status] || 'status-default';
}

function setFieldError(target, message = '') {
  if (!target) return;
  const messages = Array.isArray(message) ? message.filter(Boolean) : (message ? [message] : []);
  if (messages.length) {
    target.textContent = messages.join('\n');
    target.style.whiteSpace = 'pre-line';
    target.classList.remove('hidden');
    return;
  }
  target.textContent = '';
  target.classList.add('hidden');
}

/* ══════════════════════════════════════════
   RENDER — CATEGORIES
══════════════════════════════════════════ */
function renderCategories() {
  const all = ['all', ...S.categories];

  if (el.footerCats) {
    el.footerCats.innerHTML = S.categories.map(c => `<li>${c}</li>`).join('');
  }
  if (el.productCategoryFilter) {
    el.productCategoryFilter.innerHTML = all.map(cat => {
      const label = cat === 'all' ? 'Tüm Kategoriler' : cat;
      return `<option value="${cat}" ${cat === S.selectedCategory ? 'selected' : ''}>${label}</option>`;
    }).join('');
  }
}

function renderCampaignSlider() {
  if (!el.campaignTrack) return;
  if (!S.campaignProducts.length) {
    el.campaignTrack.innerHTML = '<p style="margin:0;color:var(--muted);">Aktif kampanya ürünü bulunamadı.</p>';
    return;
  }
  const p = S.campaignProducts[S.campaignIndex];
  el.campaignTrack.innerHTML = `
    <article class="campaign-item">
      <img src="${p.image || ''}" alt="${p.name}" />
      <div>
        <div class="campaign-name">${p.name}</div>
        <div class="campaign-meta">${p.category}</div>
        <div class="campaign-price-row">
          <span class="campaign-price">${fmt(p.discountedPrice)}</span>
          <span class="campaign-old-price">${fmt(p.price)}</span>
          <span class="campaign-discount">%${p.discountRate} İndirim</span>
        </div>
        <div style="margin-top:10px;">
          <button class="btn btn-outline btn-sm" data-campaign-go="${p.id}">Ürüne Git</button>
        </div>
      </div>
    </article>
  `;
}

function setCampaignIndex(next) {
  if (!S.campaignProducts.length) return;
  const len = S.campaignProducts.length;
  S.campaignIndex = (next + len) % len;
  renderCampaignSlider();
}

function startCampaignAutoSlide() {
  if (S.campaignTimer) clearInterval(S.campaignTimer);
  if (S.campaignProducts.length < 2) return;
  S.campaignTimer = setInterval(() => setCampaignIndex(S.campaignIndex + 1), 4000);
}

/* ══════════════════════════════════════════
   RENDER — PRODUCTS
══════════════════════════════════════════ */
function stockBadge(stock) {
  if (stock <= 0)  return '<span class="stock-badge stock-out">Tükendi</span>';
  if (stock < 5)   return `<span class="stock-badge stock-low">Son ${stock} adet</span>`;
  return             `<span class="stock-badge stock-ok">Stokta</span>`;
}

function renderProducts() {
  const count = S.products.length;
  el.productCount.textContent = count ? `${count} ürün listelendi` : '';

  if (!count) {
    el.products.innerHTML = '<p style="color:var(--muted);padding:30px 0;">Bu kriterlere uygun ürün bulunamadı.</p>';
    return;
  }
  el.products.innerHTML = S.products.map(p => `
    <article class="product-card">
      <div class="product-card-img">
        <img src="${p.image || 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=800&q=60'}"
             alt="${p.name}" loading="lazy" />
        <span class="cat-badge">${p.category}</span>
        ${stockBadge(p.stock)}
      </div>
      <div class="product-card-body">
        <div class="product-name">${p.name}</div>
        <div class="product-desc">${p.description}</div>
        ${priceHtml(p)}
        <div class="product-actions">
          <button class="btn btn-outline btn-sm" data-detail="${p.id}">Detay</button>
          <button class="btn btn-primary btn-sm" data-add="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>
            + Sepet
          </button>
        </div>
      </div>
    </article>
  `).join('');
}

/* ══════════════════════════════════════════
   RENDER — PRODUCT DETAIL MODAL
══════════════════════════════════════════ */
function openDetailModal(productId) {
  const p = S.products.find(x => x.id === productId);
  if (!p) return;
  const stockInfo = p.stock <= 0
    ? '<span style="color:var(--danger);font-weight:600;">Stok tükendi</span>'
    : p.stock < 5
      ? `<span style="color:#b45309;font-weight:600;">Son ${p.stock} adet!</span>`
      : `<span style="color:var(--success);font-weight:600;">Stokta (${p.stock} adet)</span>`;

  el.detailContent.innerHTML = `
    <div class="detail-grid">
      <div>
        <img src="${p.image || ''}" alt="${p.name}" class="detail-img" />
      </div>
      <div class="detail-info">
        <span class="cat-badge" style="position:static;display:inline-block;margin-bottom:8px;">${p.category}</span>
        <h3>${p.name}</h3>
        <p style="color:var(--muted);font-size:.9rem;">${p.description}</p>
        ${priceHtml(p, 'detail')}
        <div class="detail-stock">${stockInfo}</div>
        <div style="display:flex;gap:10px;margin-top:auto;">
          <button class="btn btn-primary w-full" data-add="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>
            Sepete Ekle
          </button>
        </div>
      </div>
    </div>
  `;
  el.detailModal.showModal();
}

/* ══════════════════════════════════════════
   RENDER — CART
══════════════════════════════════════════ */
function updateCartBadge() {
  const total = S.cart.items.reduce((s, it) => s + it.quantity, 0);
  if (total > 0) {
    el.cartBadge.textContent = total;
    el.cartBadge.classList.remove('hidden');
    el.cartBtn.classList.add('has-badge');
  } else {
    el.cartBadge.classList.add('hidden');
    el.cartBtn.classList.remove('has-badge');
  }
}

function renderCart() {
  updateCartBadge();

  if (!S.user) {
    el.cartItems.innerHTML = `
      <div class="cart-empty">
        <p>Sepeti kullanmak için giriş yapın.</p>
        <button class="btn btn-primary" id="cart-login-btn">Giriş Yap</button>
      </div>`;
    el.cartItems.querySelector('#cart-login-btn')?.addEventListener('click', () => {
      closeCartPanel();
      el.authModal.showModal();
    });
    el.cartTotal.textContent = fmt(0);
    return;
  }

  if (!S.cart.items.length) {
    el.cartItems.innerHTML = `
      <div class="cart-empty">
        <p>Sepetiniz boş.</p>
      </div>`;
    el.cartTotal.textContent = fmt(0);
    return;
  }

  el.cartItems.innerHTML = S.cart.items.map(it => {
    const unit = effectivePrice(it.product);
    const unitLabel = Number(it.product.discountRate || 0) > 0
      ? `<span class="price-old" style="font-size:.78rem;">${fmt(it.product.price)}</span> ${fmt(unit)} / adet`
      : `${fmt(unit)} / adet`;
    return `
    <div class="cart-item">
      <img src="${it.product.image || ''}" alt="${it.product.name}" />
      <div class="cart-item-info">
        <div class="cart-item-name">${it.product.name}</div>
        <div class="cart-item-price">${unitLabel}</div>
        <div class="cart-qty-row">
          <button class="qty-btn" data-qty-minus="${it.productId}">−</button>
          <span class="qty-value">${it.quantity}</span>
          <button class="qty-btn" data-qty-plus="${it.productId}">+</button>
          <button class="cart-item-remove" data-remove-cart="${it.productId}" title="Çıkar">Sil</button>
        </div>
        <div style="font-size:.85rem;font-weight:700;color:var(--primary);margin-top:4px;">${fmt(it.lineTotal)}</div>
      </div>
    </div>`;
  }).join('');

  el.cartTotal.textContent = fmt(S.cart.total);
}

function openCartPanel() {
  S.cartOpen = true;
  el.cartPanel.classList.add('open');
  el.cartOverlay.classList.remove('hidden');
}

function closeCartPanel() {
  S.cartOpen = false;
  el.cartPanel.classList.remove('open');
  el.cartOverlay.classList.add('hidden');
}

/* ══════════════════════════════════════════
   RENDER — AUTH ZONE
══════════════════════════════════════════ */
function renderAuthZone() {
  if (S.user) {
    el.authZone.innerHTML = `
      <div class="user-dropdown" id="user-dropdown">
        <button class="user-btn" id="user-btn">${S.user.name}</button>
        <div class="dropdown-menu" id="dropdown-menu">
          <button class="dropdown-item" id="dd-orders">Siparişlerim</button>
          <button class="dropdown-item" id="dd-profile">Profil Ayarları</button>
          ${S.user.role === 'admin' ? '<div class="dropdown-divider"></div><a class="dropdown-item" href="/admin.html">Admin Paneli</a>' : ''}
          <div class="dropdown-divider"></div>
          <button class="dropdown-item danger" id="dd-logout">Çıkış Yap</button>
        </div>
      </div>`;
    bindDropdown();
  } else {
    el.authZone.innerHTML = `<button id="open-auth" class="nav-icon-btn">Giriş Yap</button>`;
    document.getElementById('open-auth').addEventListener('click', () => el.authModal.showModal());
  }
}

function bindDropdown() {
  const btn  = $('user-btn');
  const menu = $('dropdown-menu');
  btn?.addEventListener('click', e => { e.stopPropagation(); menu.classList.toggle('open'); });
  document.addEventListener('click', () => menu?.classList.remove('open'), { once: false });

  $('dd-orders')?.addEventListener('click', () => { menu.classList.remove('open'); openOrdersModal(); });
  $('dd-profile')?.addEventListener('click', () => { menu.classList.remove('open'); openProfileModal(); });
  $('dd-logout')?.addEventListener('click',  () => { menu.classList.remove('open'); logout(); });
}

/* ══════════════════════════════════════════
   RENDER — ORDERS
══════════════════════════════════════════ */
function openOrdersModal() {
  if (!S.user) { el.authModal.showModal(); return; }
  renderOrdersList();
  el.ordersModal.showModal();
}

function renderOrdersList() {
  if (!S.orders.length) {
    el.ordersList.innerHTML = '<div class="order-empty"><p>Henüz sipariş vermediniz.</p></div>';
    return;
  }
  el.ordersList.innerHTML = S.orders.map(o => `
    <div class="order-card">
      <div class="order-header">
        <div>
          <div class="order-id">${o.id}</div>
          <div style="font-size:.85rem;">${new Date(o.createdAt).toLocaleDateString('tr-TR', { day:'2-digit', month:'long', year:'numeric' })}</div>
        </div>
        <span class="order-status ${statusClass(o.status)}">${o.status}</span>
      </div>
      <div class="order-items-list">
        ${o.items.map(it => `${it.name} × ${it.quantity}`).join(', ')}
      </div>
      <div class="order-total">${fmt(o.total)}</div>
      ${o.status === 'Hazırlanıyor' ? `<div class="order-actions"><button class="btn btn-danger order-cancel-btn" data-cancel-order="${o.id}">Siparişi İptal Et</button></div>` : ''}
    </div>
  `).join('');
}

/* ══════════════════════════════════════════
   RENDER — PROFILE
══════════════════════════════════════════ */
function openProfileModal() {
  if (!S.user) return;
  el.profileName.value  = S.user.name;
  el.profileEmail.value = S.user.email;
  el.profileOldPw.value = '';
  el.profileNewPw.value = '';
  el.profileMsg.textContent = '';
  el.profileModal.showModal();
}

/* ══════════════════════════════════════════
   DATA LOADERS
══════════════════════════════════════════ */
async function loadProducts() {
  const qs = new URLSearchParams();
  if (S.selectedCategory !== 'all') qs.set('category', S.selectedCategory);
  if (S.sort) qs.set('sort', S.sort);
  if (S.search.trim()) qs.set('search', S.search.trim());
  S.products = await api(`/api/products?${qs}`);
  el.sectionTitle.textContent = S.selectedCategory === 'all' ? 'Tüm Ürünler' : S.selectedCategory;
  renderProducts();
}

async function loadCampaignProducts() {
  S.campaignProducts = await api('/api/products/campaigns');
  S.campaignIndex = 0;
  renderCampaignSlider();
  startCampaignAutoSlide();
}

async function loadCart() {
  if (!S.user) { renderCart(); return; }
  S.cart = await api('/api/cart');
  renderCart();
}

async function loadOrders() {
  if (!S.user) return;
  S.orders = await api('/api/orders');
}

/* ══════════════════════════════════════════
   AUTH ACTIONS
══════════════════════════════════════════ */
function setAuthMode(mode) {
  S.authMode = mode;
  const isReg = mode === 'register';
  el.authSubmit.textContent  = isReg ? 'Kayıt Ol' : 'Giriş Yap';
  el.tabLogin.classList.toggle('active', !isReg);
  el.tabRegister.classList.toggle('active', isReg);
  el.nameField.classList.toggle('hidden', !isReg);
  el.registerEmailField?.classList.toggle('hidden', !isReg);
  el.authName.toggleAttribute('required', isReg);
  el.authRegisterEmail?.toggleAttribute('required', isReg);
  // Sekme değişince formu temizle
  el.authName.value     = '';
  el.authEmail.value    = '';
  if (el.authRegisterEmail) el.authRegisterEmail.value = '';
  el.authPassword.value = '';
  setFieldError(el.authMsg, '');
}

async function logout() {
  try { await api('/api/auth/logout', { method: 'POST' }); } catch (_) {}
  S.user   = null;
  S.token  = '';
  S.orders = [];
  S.cart   = { items: [], total: 0 };
  localStorage.removeItem('cym_token');
  renderAuthZone();
  renderCart();
}

/* ══════════════════════════════════════════
   BOOTSTRAP
══════════════════════════════════════════ */
async function init() {
  if (el.yearEl) el.yearEl.textContent = new Date().getFullYear();

  S.categories = await api('/api/categories');
  renderCategories();

  if (S.token) {
    try {
      S.user = await api('/api/auth/me');
    } catch (_) {
      S.token = '';
      localStorage.removeItem('cym_token');
    }
  }
  renderAuthZone();
  await loadProducts();
  await loadCampaignProducts();
  await loadCart();
  if (S.user) await loadOrders();
}

/* ══════════════════════════════════════════
   EVENT LISTENERS
══════════════════════════════════════════ */
el.productCategoryFilter?.addEventListener('change', async () => {
  S.selectedCategory = el.productCategoryFilter.value || 'all';
  renderCategories();
  await loadProducts();
});

el.productSortFilter?.addEventListener('change', async () => {
  S.sort = el.productSortFilter.value || '';
  await loadProducts();
});

// Search
let searchTimer;
el.searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(async () => {
    S.search = el.searchInput.value;
    await loadProducts();
  }, 280);
});

// Product grid clicks
el.products.addEventListener('click', async e => {
  const detailBtn = e.target.closest('[data-detail]');
  if (detailBtn) { openDetailModal(detailBtn.dataset.detail); return; }

  const addBtn = e.target.closest('[data-add]');
  if (addBtn) {
    if (!S.user) { el.authModal.showModal(); return; }
    try {
      await api('/api/cart/items', { method: 'POST', body: JSON.stringify({ productId: addBtn.dataset.add, quantity: 1 }) });
      await loadCart();
      await loadProducts();
    } catch (err) { alert(err.message); }
  }
});

// Detail modal add btn
el.detailContent.addEventListener('click', async e => {
  const addBtn = e.target.closest('[data-add]');
  if (!addBtn) return;
  if (!S.user) { el.detailModal.close(); el.authModal.showModal(); return; }
  try {
    await api('/api/cart/items', { method: 'POST', body: JSON.stringify({ productId: addBtn.dataset.add, quantity: 1 }) });
    await loadCart();
    await loadProducts();
    el.detailModal.close();
    openCartPanel();
  } catch (err) { alert(err.message); }
});

// Cart button
el.cartBtn.addEventListener('click', () => S.cartOpen ? closeCartPanel() : openCartPanel());
el.cartOverlay.addEventListener('click', closeCartPanel);
el.closeCart.addEventListener('click', closeCartPanel);

// Cart item interactions
el.cartItems.addEventListener('click', async e => {
  const plusBtn  = e.target.closest('[data-qty-plus]');
  const minusBtn = e.target.closest('[data-qty-minus]');
  const removeBtn= e.target.closest('[data-remove-cart]');

  if (plusBtn) {
    const item = S.cart.items.find(it => it.productId === plusBtn.dataset.qtyPlus);
    if (!item) return;
    try {
      await api(`/api/cart/items/${plusBtn.dataset.qtyPlus}`, { method: 'PATCH', body: JSON.stringify({ quantity: item.quantity + 1 }) });
      await loadCart();
    } catch (err) { alert(err.message); }
  }
  if (minusBtn) {
    const item = S.cart.items.find(it => it.productId === minusBtn.dataset.qtyMinus);
    if (!item) return;
    if (item.quantity <= 1) {
      if (!confirm('Bu ürünü sepetten çıkarmak istiyor musunuz?')) return;
      try {
        await api(`/api/cart/items/${minusBtn.dataset.qtyMinus}`, { method: 'DELETE' });
        await loadCart();
      } catch (err) { alert(err.message); }
    } else {
      try {
        await api(`/api/cart/items/${minusBtn.dataset.qtyMinus}`, { method: 'PATCH', body: JSON.stringify({ quantity: item.quantity - 1 }) });
        await loadCart();
      } catch (err) { alert(err.message); }
    }
  }
  if (removeBtn) {
    try {
      await api(`/api/cart/items/${removeBtn.dataset.removeCart}`, { method: 'DELETE' });
      await loadCart();
    } catch (err) { alert(err.message); }
  }
});

// ════════════════════════════════════════════════
//  CHECKOUT MODAL
// ════════════════════════════════════════════════
const co = {
  modal:       $('checkout-modal'),
  closeBtn:    $('close-checkout'),
  // step bodies
  body1:       $('cs-step-1'),
  body2:       $('cs-step-2'),
  body3:       $('cs-step-3'),
  // indicators
  ind1:        $('cs-ind-1'),
  ind2:        $('cs-ind-2'),
  ind3:        $('cs-ind-3'),
  // nav
  next1:       $('cs-next-1'),
  next2:       $('cs-next-2'),
  back2:       $('cs-back-2'),
  back3:       $('cs-back-3'),
  confirm:     $('cs-confirm'),
  summary:     $('cs-summary'),
  errorMsg:    $('checkout-error'),
  // address
  addrName:    $('addr-name'),
  addrPhone:   $('addr-phone'),
  addrCity:    $('addr-city'),
  addrDistrict:$('addr-district'),
  addrLine:    $('addr-line'),
  addrTitle:   $('addr-title'),
  // payment
  payCard:     $('pay-card'),
  payCod:      $('pay-cod'),
  cardFields:  $('card-fields'),
  cardNumber:  $('card-number'),
  cardHolder:  $('card-holder'),
  cardExpiry:  $('card-expiry'),
  cardCvv:     $('card-cvv'),
  step1Error:  $('checkout-error-step-1'),
  step2Error:  $('checkout-error-step-2'),
};

let coStep = 1;

function coShowStep(n) {
  coStep = n;
  setFieldError(co.step1Error, '');
  setFieldError(co.step2Error, '');
  [co.body1, co.body2, co.body3].forEach((b, i) => b.classList.toggle('hidden', i + 1 !== n));
  [co.ind1, co.ind2, co.ind3].forEach((ind, i) => {
    ind.classList.remove('active', 'done');
    if (i + 1 < n) ind.classList.add('done');
    else if (i + 1 === n) ind.classList.add('active');
  });
}

function coOpenModal() {
  coStep = 1;
  co.addrName.value = S.user?.name || '';
  co.addrPhone.value = '';
  co.addrCity.value = '';
  co.addrDistrict.value = '';
  co.addrLine.value = '';
  co.addrTitle.value = '';
  co.payCod.checked = true;
  co.cardFields.classList.add('hidden');
  co.cardNumber.value = '';
  co.cardHolder.value = '';
  co.cardExpiry.value = '';
  co.cardCvv.value = '';
  setFieldError(co.step1Error, '');
  setFieldError(co.step2Error, '');
  co.errorMsg.classList.add('hidden');
  coShowStep(1);
  co.modal.showModal();
}

// Telefon: +90 5XX XXX XX XX — önek sabit, kullanıcı 9 rakam girer
const PHONE_PREFIX = '+90 5';
function phoneDigits() {
  // prefix sonrasındaki rakamları döndür (sadece rakam, max 9)
  return co.addrPhone.value.slice(PHONE_PREFIX.length).replace(/\D/g, '').slice(0, 9);
}
function renderPhone(digits) {
  // Format: +90 5XX XXX XX XX
  let d = digits;
  let out = PHONE_PREFIX;
  if (d.length > 0) out += d.slice(0, 2);
  if (d.length > 2) out += ' ' + d.slice(2, 5);
  if (d.length > 5) out += ' ' + d.slice(5, 7);
  if (d.length > 7) out += ' ' + d.slice(7, 9);
  return out;
}
co.addrPhone.addEventListener('focus', () => {
  if (!co.addrPhone.value.startsWith(PHONE_PREFIX)) {
    co.addrPhone.value = PHONE_PREFIX;
  }
  // Cursor'u sona taşı
  setTimeout(() => { co.addrPhone.setSelectionRange(co.addrPhone.value.length, co.addrPhone.value.length); }, 0);
});
co.addrPhone.addEventListener('input', () => {
  const digits = phoneDigits();
  co.addrPhone.value = renderPhone(digits);
});
co.addrPhone.addEventListener('keydown', e => {
  // Prefix'e geri gitmeyi engelle
  const minPos = PHONE_PREFIX.length;
  if (e.key === 'Backspace' && co.addrPhone.selectionStart <= minPos && co.addrPhone.selectionEnd <= minPos) {
    e.preventDefault(); return;
  }
  const nav = ['Tab','ArrowLeft','ArrowRight','Home','End'];
  if (nav.includes(e.key)) return;
  if ((e.ctrlKey || e.metaKey) && ['a','c','v','x'].includes(e.key.toLowerCase())) return;
  // Rakam değilse engelle
  if (!/^\d$/.test(e.key) && e.key !== 'Delete' && e.key !== 'Backspace') { e.preventDefault(); return; }
  // 9 rakam dolmuşsa yeni rakam engelle
  if (/^\d$/.test(e.key) && phoneDigits().length >= 9) e.preventDefault();
});

// Show/hide card fields when payment method changes
document.querySelectorAll('input[name="payment"]').forEach(r => {
  r.addEventListener('change', () => {
    co.cardFields.classList.toggle('hidden', r.value !== 'Kredi/Banka Kartı' || !r.checked);
    if (co.payCard.checked) co.cardFields.classList.remove('hidden');
    else co.cardFields.classList.add('hidden');
  });
});

// Card number: sadece rakam, otomatik XXXX XXXX XXXX XXXX formatı, max 19 karakter
co.cardNumber.addEventListener('input', e => {
  const raw = co.cardNumber.value.replace(/\D/g, '').slice(0, 16);
  const formatted = raw.replace(/(.{4})/g, '$1 ').trim();
  // Cursor konumunu koru
  const selStart = co.cardNumber.selectionStart;
  co.cardNumber.value = formatted;
});
co.cardNumber.addEventListener('keydown', e => {
  // Rakam, backspace, delete, tab, ok tuşları, ctrl/cmd kombinasyonları dışında engelle
  const allowed = ['Backspace','Delete','Tab','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'];
  if (allowed.includes(e.key)) return;
  if ((e.ctrlKey || e.metaKey) && ['a','c','v','x'].includes(e.key.toLowerCase())) return;
  if (!/^\d$/.test(e.key)) e.preventDefault();
});

// Expiry: sadece rakam, otomatik MM/YY formatı, geçerli ay kontrolü
co.cardExpiry.addEventListener('input', () => {
  let digits = co.cardExpiry.value.replace(/\D/g, '').slice(0, 4);
  // Ay 01-12 arasında olmalı
  if (digits.length >= 2) {
    let month = parseInt(digits.slice(0, 2), 10);
    if (month === 0) digits = '01' + digits.slice(2);
    else if (month > 12) digits = '12' + digits.slice(2);
  }
  co.cardExpiry.value = digits.length >= 3 ? digits.slice(0, 2) + '/' + digits.slice(2) : digits;
});
co.cardExpiry.addEventListener('keydown', e => {
  const allowed = ['Backspace','Delete','Tab','ArrowLeft','ArrowRight'];
  if (allowed.includes(e.key)) return;
  if ((e.ctrlKey || e.metaKey) && ['a','c','v','x'].includes(e.key.toLowerCase())) return;
  if (!/^\d$/.test(e.key)) e.preventDefault();
});

// CVV: sadece rakam, tam 3 hane
co.cardCvv.addEventListener('input', () => {
  co.cardCvv.value = co.cardCvv.value.replace(/\D/g, '').slice(0, 3);
});
co.cardCvv.addEventListener('keydown', e => {
  const allowed = ['Backspace','Delete','Tab','ArrowLeft','ArrowRight'];
  if (allowed.includes(e.key)) return;
  if ((e.ctrlKey || e.metaKey) && ['a','c','v','x'].includes(e.key.toLowerCase())) return;
  if (!/^\d$/.test(e.key)) e.preventDefault();
  // 3 hane dolmuşsa yeni rakam engelle
  if (/^\d$/.test(e.key) && co.cardCvv.value.length >= 3) e.preventDefault();
});

// Kart sahibi adı: sadece harf ve boşluk
co.cardHolder.addEventListener('input', () => {
  co.cardHolder.value = co.cardHolder.value.replace(/[^a-zA-ZğüşıöçĞÜŞİÖÇ\s]/g, '').toUpperCase();
});
co.cardHolder.addEventListener('keydown', e => {
  const allowed = ['Backspace','Delete','Tab','ArrowLeft','ArrowRight','Home','End',' '];
  if (allowed.includes(e.key)) return;
  if ((e.ctrlKey || e.metaKey) && ['a','c','v','x'].includes(e.key.toLowerCase())) return;
  if (!/^[a-zA-ZğüşıöçĞÜŞİÖÇ]$/.test(e.key)) e.preventDefault();
});

co.closeBtn.addEventListener('click', () => co.modal.close());

co.next1.addEventListener('click', () => {
  const n = co.addrName.value.trim();
  const c = co.addrCity.value.trim();
  const d = co.addrDistrict.value.trim();
  const l = co.addrLine.value.trim();
  const phoneNum = phoneDigits();
  const errors = [];
  if (!n) errors.push('Ad soyad alanı zorunludur.');
  if (!c) errors.push('Şehir alanı zorunludur.');
  if (!d) errors.push('İlçe alanı zorunludur.');
  if (!l) errors.push('Adres detayı alanı zorunludur.');
  if (phoneNum.length !== 9) errors.push('Telefon numarasını eksiksiz girin (+90 5XX XXX XX XX).');
  if (errors.length) {
    setFieldError(co.step1Error, errors);
    return;
  }
  setFieldError(co.step1Error, '');
  coShowStep(2);
});

co.back2.addEventListener('click', () => coShowStep(1));

co.next2.addEventListener('click', () => {
  const errors = [];
  if (co.payCard.checked) {
    const num = co.cardNumber.value.replace(/\s/g,'');
    if (num.length < 16) errors.push('Geçerli bir kart numarası girin (16 hane).');

    if (!co.cardHolder.value.trim()) errors.push('Kart üzerindeki adı girin.');

    const expVal = co.cardExpiry.value;
    if (expVal.length < 5) {
      errors.push('Son kullanma tarihini AA/YY formatında girin.');
    } else {
      const [mm, yy] = expVal.split('/').map(Number);
      const now = new Date();
      const expYear  = 2000 + yy;
      const expMonth = mm; // 1-indexed
      if (expYear < now.getFullYear() || (expYear === now.getFullYear() && expMonth < now.getMonth() + 1)) {
        errors.push('Kartın son kullanma tarihi geçmiş. Lütfen geçerli bir kart girin.');
      }
    }

    if (co.cardCvv.value.length !== 3) errors.push('CVV 3 haneli olmalıdır.');
  }
  if (errors.length) {
    setFieldError(co.step2Error, errors);
    return;
  }
  setFieldError(co.step2Error, '');
  // Build summary
  const payMethod = document.querySelector('input[name="payment"]:checked').value;
  const items = S.cart.items;
  const total = items.reduce((s, i) => s + effectivePrice(i.product) * i.quantity, 0);
  const lastFour = co.cardNumber.value.replace(/\s/g, '').slice(-4);
  co.summary.innerHTML = `
    <div class="sum-section">
      <div class="sum-label">Teslimat Adresi</div>
      <div class="sum-value">
        ${co.addrName.value.trim()}<br>
        ${co.addrPhone.value.trim()}<br>
        ${co.addrLine.value.trim()}, ${co.addrDistrict.value.trim()} / ${co.addrCity.value.trim()}
        ${co.addrTitle.value.trim() ? '<br><em>(' + co.addrTitle.value.trim() + ')</em>' : ''}
      </div>
    </div>
    <div class="sum-section">
      <div class="sum-label">Ödeme Yöntemi</div>
      <div class="sum-value">${payMethod}${payMethod === 'Kredi/Banka Kartı' ? ' — •••• •••• •••• ' + lastFour : ''}</div>
    </div>
    <div class="sum-section">
      <div class="sum-label">Sipariş İçeriği</div>
      <ul class="sum-items">
        ${items.map(i => `<li><span>${i.product.name} × ${i.quantity}</span><span>${fmt(effectivePrice(i.product) * i.quantity)}</span></li>`).join('')}
      </ul>
      <div class="sum-total"><span>Toplam</span><span>${fmt(total)}</span></div>
    </div>`;
  co.errorMsg.classList.add('hidden');
  coShowStep(3);
});

co.back3.addEventListener('click', () => coShowStep(2));

co.confirm.addEventListener('click', async () => {
  co.confirm.disabled = true;
  co.confirm.textContent = 'İşleniyor…';
  co.errorMsg.classList.add('hidden');

  const payMethod = document.querySelector('input[name="payment"]:checked').value;
  const address = {
    fullName: co.addrName.value.trim(),
    phone:    co.addrPhone.value.trim(),
    city:     co.addrCity.value.trim(),
    district: co.addrDistrict.value.trim(),
    line:     co.addrLine.value.trim(),
    title:    co.addrTitle.value.trim(),
  };
  const cardInfo = payMethod === 'Kredi/Banka Kartı' ? {
    number: co.cardNumber.value,
    holder: co.cardHolder.value.trim().toUpperCase(),
    expiry: co.cardExpiry.value,
    cvv:    co.cardCvv.value,
  } : null;

  try {
    await api('/api/orders', { method: 'POST', body: JSON.stringify({ address, paymentMethod: payMethod, cardInfo }) });
    await loadCart();
    await loadProducts();
    await loadOrders();
    co.modal.close();
    closeCartPanel();
    // Success toast
    const t = document.createElement('div');
    t.className = 'toast toast-success';
    t.innerHTML = 'Siparişiniz alındı. <a href="#" id="view-orders-link">Siparişlerimi Gör</a>';
    document.body.appendChild(t);
    $('view-orders-link')?.addEventListener('click', e => { e.preventDefault(); t.remove(); openOrdersModal(); });
    setTimeout(() => t.remove(), 6000);
  } catch (err) {
    co.errorMsg.textContent = err.message || 'Sipariş oluşturulamadı.';
    co.errorMsg.style.whiteSpace = 'pre-line';
    co.errorMsg.classList.remove('hidden');
  } finally {
    co.confirm.disabled = false;
    co.confirm.textContent = 'Siparişi Onayla';
  }
});

// Open checkout modal instead of direct order
el.createOrder.addEventListener('click', () => {
  if (!S.user) { closeCartPanel(); el.authModal.showModal(); return; }
  if (!S.cart.items.length) { alert('Sepetiniz boş.'); return; }
  closeCartPanel();
  coOpenModal();
});

// Auth modal
el.closeAuth.addEventListener('click',   () => el.authModal.close());
el.tabLogin.addEventListener('click',    () => setAuthMode('login'));
el.tabRegister.addEventListener('click', () => setAuthMode('register'));

el.authForm.addEventListener('submit', async e => {
  e.preventDefault();
  const isReg = S.authMode === 'register';
  const loginOrUsername = el.authEmail.value.trim();
  const registerEmail = el.authRegisterEmail.value.trim().toLowerCase();
  const payload = { email: loginOrUsername, password: el.authPassword.value };
  if (isReg) {
    payload.name = el.authName.value.trim();
    payload.username = loginOrUsername;
    payload.email = registerEmail;
  }
  const errors = [];
  if (isReg && !payload.name) errors.push('Ad soyad alanı zorunludur.');
  if (!loginOrUsername) errors.push('Kullanıcı adı zorunludur.');
  if (isReg && !registerEmail) errors.push('E-posta zorunludur.');
  if (isReg && registerEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registerEmail))
    errors.push('Geçerli bir e-posta adresi girin.');
  if (!payload.password) errors.push('Şifre zorunludur.');
  if (isReg && payload.password && payload.password.length < 6) errors.push('Şifre en az 6 karakter olmalıdır.');
  if (errors.length) {
    setFieldError(el.authMsg, errors);
    return;
  }
  setFieldError(el.authMsg, '');
  try {
    const res = await api(isReg ? '/api/auth/register' : '/api/auth/login', { method: 'POST', body: JSON.stringify(payload) });
    S.user  = res.user;
    S.token = res.token;
    localStorage.setItem('cym_token', S.token);
    el.authModal.close();
    el.authForm.reset();
    renderAuthZone();
    await loadCart();
    await loadOrders();
    await loadProducts();
    await loadCampaignProducts();
  } catch (err) {
    setFieldError(el.authMsg, err.message || 'Giriş işlemi başarısız.');
  }
});

el.campaignPrev?.addEventListener('click', () => {
  setCampaignIndex(S.campaignIndex - 1);
  startCampaignAutoSlide();
});

el.campaignNext?.addEventListener('click', () => {
  setCampaignIndex(S.campaignIndex + 1);
  startCampaignAutoSlide();
});

el.campaignTrack?.addEventListener('click', e => {
  const goBtn = e.target.closest('[data-campaign-go]');
  if (!goBtn) return;
  openDetailModal(goBtn.dataset.campaignGo);
});

// Detail modal close
el.closeDetail.addEventListener('click', () => el.detailModal.close());

// Orders modal
el.closeOrders.addEventListener('click', () => el.ordersModal.close());
el.ordersList.addEventListener('click', async e => {
  const cancelBtn = e.target.closest('[data-cancel-order]');
  if (!cancelBtn) return;
  if (!confirm('Bu siparişi iptal etmek istediğinize emin misiniz?')) return;
  try {
    await api(`/api/orders/${cancelBtn.dataset.cancelOrder}/cancel`, { method: 'PATCH' });
    await loadOrders();
    await loadProducts();
    renderOrdersList();
    const t = document.createElement('div');
    t.className = 'toast toast-success';
    t.textContent = 'Siparişiniz iptal edildi.';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3500);
  } catch (err) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = err.message || 'Sipariş iptal edilemedi.';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }
});

// Profile modal
el.closeProfile.addEventListener('click', () => el.profileModal.close());
el.profileForm.addEventListener('submit', async e => {
  e.preventDefault();
  const payload = { name: el.profileName.value.trim() };
  const errors = [];
  const email = el.profileEmail.value.trim().toLowerCase();
  if (!email) errors.push('E-posta zorunludur.');
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Geçerli bir e-posta adresi girin.');
  else payload.email = email;
  if (el.profileOldPw.value || el.profileNewPw.value) {
    if (!el.profileOldPw.value || !el.profileNewPw.value)
      errors.push('Şifre değiştirmek için mevcut ve yeni şifre birlikte girilmelidir.');
    if (el.profileNewPw.value && el.profileNewPw.value.length < 6)
      errors.push('Yeni şifre en az 6 karakter olmalıdır.');
  }
  if (errors.length) {
    el.profileMsg.textContent = errors.join('\n');
    el.profileMsg.style.whiteSpace = 'pre-line';
    el.profileMsg.className   = 'form-msg error';
    return;
  }
  if (el.profileMsg) el.profileMsg.style.whiteSpace = '';
  if (el.profileOldPw.value || el.profileNewPw.value) {
    payload.password    = el.profileOldPw.value;
    payload.newPassword = el.profileNewPw.value;
  }
  try {
    const updated = await api('/api/auth/me', { method: 'PATCH', body: JSON.stringify(payload) });
    S.user = { ...S.user, ...updated };
    el.profileMsg.textContent = 'Bilgileriniz güncellendi.';
    el.profileMsg.className   = 'form-msg success';
    renderAuthZone();
  } catch (err) {
    el.profileMsg.textContent = err.message;
    el.profileMsg.style.whiteSpace = 'pre-line';
    el.profileMsg.className   = 'form-msg error';
  }
});

// Close modals on backdrop click
document.addEventListener('click', e => {
  if (e.target === el.authModal)    el.authModal.close();
  if (e.target === el.detailModal)  el.detailModal.close();
  if (e.target === el.ordersModal)  el.ordersModal.close();
  if (e.target === el.profileModal) el.profileModal.close();
});

/* ══════════════════════════════════════════
   INIT
══════════════════════════════════════════ */
init().catch(console.error);
