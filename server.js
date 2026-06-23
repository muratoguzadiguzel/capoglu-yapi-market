const express = require("express");
const path = require("path");
const fs = require("fs/promises");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, "db.json");
const DB_SEED = path.join(__dirname, "db.json");

const DEFAULT_CATEGORIES = [
  "El Aletleri",
  "Elektrikli Aletler",
  "Boya ve Dekorasyon",
  "Hırdavat",
  "Bahçe Ürünleri",
  "Tesisat Malzemeleri"
];

app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname, "public")));

async function ensureDb() {
  try {
    await fs.access(DB_PATH);
  } catch {
    await fs.mkdir(path.dirname(DB_PATH), { recursive: true });
    await fs.copyFile(DB_SEED, DB_PATH);
  }
}

async function readDb() {
  const raw = await fs.readFile(DB_PATH, "utf8");
  const db = JSON.parse(raw);
  let changed = false;

  if (!Array.isArray(db.categories) || !db.categories.length) {
    const fromProducts = Array.isArray(db.products)
      ? [...new Set(db.products.map(p => String(p.category || "").trim()).filter(Boolean))]
      : [];
    db.categories = fromProducts.length ? fromProducts : [...DEFAULT_CATEGORIES];
    changed = true;
  }

  if (Array.isArray(db.users)) {
    for (const user of db.users) {
      if (!user.username) {
        user.username = String(user.email || "").trim().toLowerCase();
        changed = true;
      }
      if (user.contactEmail === undefined) {
        user.contactEmail = "";
        changed = true;
      }
    }
  }

  if (changed) await writeDb(db);
  return db;
}

async function writeDb(db) {
  await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2), "utf8");
}

function uid(prefix) {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

function newToken() {
  return crypto.randomBytes(28).toString("hex");
}

function safeUser(u) {
  return {
    id: u.id,
    name: u.name,
    username: u.username || u.email || "",
    email: u.contactEmail || "",
    role: u.role,
    createdAt: u.createdAt
  };
}

function normalizeUsername(value) {
  return String(value || "").trim().toLowerCase();
}

function normalizeContactEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

function isValidPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length === 12 && digits.startsWith("905");
}

function normalizeCardNumber(number) {
  return String(number || "").replace(/\D/g, "");
}

function effectivePrice(product) {
  const price = Number(product.price);
  const rate = Number(product.discountRate || 0);
  if (rate > 0 && rate <= 90) return Number((price * (1 - rate / 100)).toFixed(2));
  return price;
}

function isValidExpiry(expiry) {
  const value = String(expiry || "").trim();
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(value)) return false;
  const [mm, yy] = value.split("/").map(Number);
  const now = new Date();
  const expYear = 2000 + yy;
  const expMonth = mm;
  if (expYear < now.getFullYear()) return false;
  if (expYear === now.getFullYear() && expMonth < now.getMonth() + 1) return false;
  return true;
}

async function auth(req, res, next) {
  const t = (req.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!t) return res.status(401).json({ message: "Giriş gerekli." });
  const db = await readDb();
  const user = db.users.find(u => Array.isArray(u.tokens) && u.tokens.includes(t));
  if (!user) return res.status(401).json({ message: "Oturum geçersiz." });
  req.db = db;
  req.user = user;
  req.token = t;
  next();
}

function adminOnly(req, res, next) {
  if (req.user.role !== "admin") return res.status(403).json({ message: "Yalnızca admin erişebilir." });
  next();
}

/* ──────────────── CATEGORIES ──────────────── */
app.get("/api/categories", async (_req, res) => {
  const db = await readDb();
  res.json(db.categories || []);
});

/* ──────────────── AUTH ──────────────── */
app.post("/api/auth/register", async (req, res) => {
  const { name, username, email, password } = req.body || {};
  const authErrors = [];
  const normalizedUsername = normalizeUsername(username);
  const normalizedEmail = normalizeContactEmail(email);
  if (!String(name || "").trim()) authErrors.push("Ad soyad zorunludur.");
  if (!normalizedUsername) authErrors.push("Kullanıcı adı zorunludur.");
  if (!normalizedEmail) authErrors.push("E-posta zorunludur.");
  if (normalizedEmail && !isValidEmail(normalizedEmail)) authErrors.push("Geçerli bir e-posta adresi girin.");
  if (!password) authErrors.push("Şifre zorunludur.");
  if (password && String(password).length < 6) authErrors.push("Şifre en az 6 karakter olmalıdır.");
  if (authErrors.length) return res.status(400).json({ message: "Kayıt bilgileri hatalı.", errors: authErrors });

  const db = await readDb();
  if (db.users.some(u => normalizeUsername(u.username || u.email) === normalizedUsername))
    return res.status(409).json({ message: "Bu kullanıcı adı zaten kayıtlı." });
  if (db.users.some(u => normalizeContactEmail(u.contactEmail) === normalizedEmail))
    return res.status(409).json({ message: "Bu e-posta ile zaten kayıt olunmuş." });

  const user = {
    id: uid("u"),
    name: String(name).trim(),
    username: normalizedUsername,
    email: normalizedUsername,
    contactEmail: normalizedEmail,
    password: String(password),
    role: "customer",
    tokens: [],
    createdAt: new Date().toISOString()
  };
  const t = newToken();
  user.tokens.push(t);
  db.users.push(user);
  db.carts.push({ userId: user.id, items: [] });
  await writeDb(db);
  res.status(201).json({ user: safeUser(user), token: t });
});

app.post("/api/auth/login", async (req, res) => {
  const { email, username, password } = req.body || {};
  const loginKey = normalizeUsername(username || email);
  if (!loginKey || !password) return res.status(400).json({ message: "Kullanıcı adı/e-posta ve şifre zorunludur." });
  const db = await readDb();
  const user = db.users.find(u =>
    normalizeUsername(u.username || u.email) === loginKey || normalizeContactEmail(u.contactEmail) === loginKey
  );
  if (!user || user.password !== String(password))
    return res.status(401).json({ message: "Kullanıcı adı/e-posta veya şifre hatalı." });

  user.tokens = Array.isArray(user.tokens) ? user.tokens : [];
  const t = newToken();
  user.tokens.push(t);
  await writeDb(db);
  res.json({ user: safeUser(user), token: t });
});

app.get("/api/auth/me", auth, (req, res) => res.json(safeUser(req.user)));

app.post("/api/auth/logout", auth, async (req, res) => {
  req.user.tokens = req.user.tokens.filter(x => x !== req.token);
  await writeDb(req.db);
  res.json({ ok: true });
});

app.patch("/api/auth/me", auth, async (req, res) => {
  const { name, email, password, newPassword } = req.body || {};
  const updateErrors = [];
  if (name) req.user.name = String(name).trim();
  if (email !== undefined) {
    const newContactEmail = normalizeContactEmail(email);
    if (!newContactEmail) updateErrors.push("E-posta zorunludur.");
    else if (!isValidEmail(newContactEmail)) updateErrors.push("Geçerli bir e-posta adresi girin.");
    else {
      const mailConflict = req.db.users.find(
        u => u.id !== req.user.id && normalizeContactEmail(u.contactEmail) === newContactEmail
      );
      if (mailConflict) updateErrors.push("Bu e-posta zaten kullanımda.");
      else req.user.contactEmail = newContactEmail;
    }
  }
  if ((password && !newPassword) || (!password && newPassword)) {
    updateErrors.push("Şifre değiştirmek için mevcut ve yeni şifre birlikte girilmelidir.");
  }
  if (password && newPassword) {
    if (req.user.password !== String(password)) updateErrors.push("Mevcut şifre hatalı.");
    if (String(newPassword).length < 6) updateErrors.push("Yeni şifre en az 6 karakter olmalıdır.");
  }
  if (updateErrors.length) {
    return res.status(400).json({ message: "Profil güncelleme hatası.", errors: updateErrors });
  }
  if (password && newPassword) {
    req.user.password = String(newPassword);
  }
  await writeDb(req.db);
  res.json(safeUser(req.user));
});

/* ──────────────── PRODUCTS ──────────────── */
app.get("/api/products", async (req, res) => {
  const db = await readDb();
  const category = String(req.query.category || "all");
  const search = String(req.query.search || "").trim().toLowerCase();
  const sort = String(req.query.sort || "");
  let list = [...db.products].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  if (category !== "all") list = list.filter(p => p.category === category);
  if (search) list = list.filter(p =>
    p.name.toLowerCase().includes(search) || p.description.toLowerCase().includes(search)
  );
  if (sort === "price_asc") list.sort((a, b) => Number(a.price) - Number(b.price));
  if (sort === "price_desc") list.sort((a, b) => Number(b.price) - Number(a.price));
  if (sort === "name_asc") list.sort((a, b) => String(a.name).localeCompare(String(b.name), "tr"));
  if (sort === "name_desc") list.sort((a, b) => String(b.name).localeCompare(String(a.name), "tr"));
  res.json(list);
});

app.get("/api/products/campaigns", async (_req, res) => {
  const db = await readDb();
  const list = [...db.products]
    .filter(p => Number(p.stock) > 0 && Number(p.discountRate) > 0)
    .sort((a, b) => Number(b.discountRate) - Number(a.discountRate))
    .slice(0, 6)
    .map(p => {
      const discountRate = Number(p.discountRate);
      const discountedPrice = Number((Number(p.price) * (1 - discountRate / 100)).toFixed(2));
      return { ...p, discountRate, discountedPrice };
    });
  res.json(list);
});

app.get("/api/products/:id", async (req, res) => {
  const db = await readDb();
  const p = db.products.find(p => p.id === req.params.id);
  if (!p) return res.status(404).json({ message: "Ürün bulunamadı." });
  res.json(p);
});

app.post("/api/products", auth, adminOnly, async (req, res) => {
  const { name, description, category, price, stock, image, discountRate } = req.body || {};
  const categories = req.db.categories || [];
  if (!String(name || "").trim() || !String(description || "").trim() || !categories.includes(category))
    return res.status(400).json({ message: "Ürün bilgileri eksik veya kategori geçersiz." });
  const p = Number(price), s = Number(stock);
  const dr = Number(discountRate || 0);
  if (isNaN(p) || p <= 0 || isNaN(s) || s < 0)
    return res.status(400).json({ message: "Fiyat ve stok geçersiz." });
  if (isNaN(dr) || dr < 0 || dr > 90)
    return res.status(400).json({ message: "Kampanya oranı 0-90 arasında olmalıdır." });

  const product = {
    id: uid("p"),
    name: String(name).trim(),
    description: String(description).trim(),
    category,
    price: p,
    stock: s,
    discountRate: dr,
    image: String(image || "").trim(),
    createdAt: new Date().toISOString()
  };
  req.db.products.unshift(product);
  await writeDb(req.db);
  res.status(201).json(product);
});

app.put("/api/products/:id", auth, adminOnly, async (req, res) => {
  const product = req.db.products.find(p => p.id === req.params.id);
  if (!product) return res.status(404).json({ message: "Ürün bulunamadı." });
  const b = req.body || {};
  if (b.name !== undefined) product.name = String(b.name).trim();
  if (b.description !== undefined) product.description = String(b.description).trim();
  if (b.category !== undefined) product.category = b.category;
  if (b.price !== undefined) product.price = Number(b.price);
  if (b.stock !== undefined) product.stock = Number(b.stock);
  if (b.discountRate !== undefined) product.discountRate = Number(b.discountRate);
  if (b.image !== undefined) product.image = String(b.image).trim();
  if (!(req.db.categories || []).includes(product.category)) return res.status(400).json({ message: "Kategori geçersiz." });
  if (isNaN(product.price) || product.price <= 0 || isNaN(product.stock) || product.stock < 0)
    return res.status(400).json({ message: "Fiyat/stok geçersiz." });
  if (isNaN(Number(product.discountRate || 0)) || Number(product.discountRate || 0) < 0 || Number(product.discountRate || 0) > 90)
    return res.status(400).json({ message: "Kampanya oranı 0-90 arasında olmalıdır." });
  product.discountRate = Number(product.discountRate || 0);
  product.updatedAt = new Date().toISOString();
  await writeDb(req.db);
  res.json(product);
});

app.delete("/api/products/:id", auth, adminOnly, async (req, res) => {
  const idx = req.db.products.findIndex(p => p.id === req.params.id);
  if (idx < 0) return res.status(404).json({ message: "Ürün bulunamadı." });
  req.db.products.splice(idx, 1);
  for (const cart of req.db.carts)
    cart.items = (cart.items || []).filter(it => it.productId !== req.params.id);
  await writeDb(req.db);
  res.json({ ok: true });
});

/* ──────────────── CART ──────────────── */
app.get("/api/cart", auth, async (req, res) => {
  let cart = req.db.carts.find(c => c.userId === req.user.id);
  if (!cart) { cart = { userId: req.user.id, items: [] }; req.db.carts.push(cart); await writeDb(req.db); }
  const items = cart.items.map(it => {
    const product = req.db.products.find(p => p.id === it.productId);
    if (!product) return null;
    return { productId: it.productId, quantity: it.quantity, product, lineTotal: effectivePrice(product) * it.quantity };
  }).filter(Boolean);
  res.json({ items, total: items.reduce((s, x) => s + x.lineTotal, 0) });
});

app.post("/api/cart/items", auth, async (req, res) => {
  const { productId, quantity = 1 } = req.body || {};
  const q = Number(quantity);
  if (!productId || isNaN(q) || q < 1) return res.status(400).json({ message: "Geçersiz istek." });
  const product = req.db.products.find(p => p.id === productId);
  if (!product) return res.status(404).json({ message: "Ürün bulunamadı." });
  let cart = req.db.carts.find(c => c.userId === req.user.id);
  if (!cart) { cart = { userId: req.user.id, items: [] }; req.db.carts.push(cart); }
  const item = cart.items.find(it => it.productId === productId);
  const next = (item?.quantity || 0) + q;
  if (next > product.stock) return res.status(400).json({ message: `Yetersiz stok. Mevcut: ${product.stock}` });
  if (item) item.quantity = next; else cart.items.push({ productId, quantity: q });
  await writeDb(req.db);
  res.json({ ok: true });
});

app.patch("/api/cart/items/:productId", auth, async (req, res) => {
  const cart = req.db.carts.find(c => c.userId === req.user.id);
  if (!cart) return res.status(404).json({ message: "Sepet bulunamadı." });
  const item = cart.items.find(it => it.productId === req.params.productId);
  if (!item) return res.status(404).json({ message: "Ürün sepette yok." });
  const q = Number(req.body?.quantity);
  if (isNaN(q) || q < 1) return res.status(400).json({ message: "Geçersiz miktar." });
  const product = req.db.products.find(p => p.id === req.params.productId);
  if (product && q > product.stock) return res.status(400).json({ message: `Yetersiz stok. Mevcut: ${product.stock}` });
  item.quantity = q;
  await writeDb(req.db);
  res.json({ ok: true });
});

app.delete("/api/cart/items/:productId", auth, async (req, res) => {
  const cart = req.db.carts.find(c => c.userId === req.user.id);
  if (cart) { cart.items = cart.items.filter(it => it.productId !== req.params.productId); await writeDb(req.db); }
  res.json({ ok: true });
});

/* ──────────────── ORDERS ──────────────── */
app.post("/api/orders", auth, async (req, res) => {
  const cart = req.db.carts.find(c => c.userId === req.user.id);
  if (!cart || !cart.items.length) return res.status(400).json({ message: "Sepet boş." });

  const { address, paymentMethod, cardInfo } = req.body || {};
  const orderErrors = [];
  if (!address || !address.fullName || !address.phone || !address.city || !address.district || !address.line) {
    orderErrors.push("Teslimat adresindeki zorunlu alanlar eksik.");
  }
  if (address?.phone && !isValidPhone(address.phone)) {
    orderErrors.push("Telefon numarası geçersiz. +90 5XX XXX XX XX formatında girin.");
  }
  if (!paymentMethod) {
    orderErrors.push("Ödeme yöntemi seçilmedi.");
  }
  if (paymentMethod === "Kredi/Banka Kartı") {
    if (!cardInfo || !cardInfo.number || !cardInfo.holder || !cardInfo.expiry || !cardInfo.cvv)
      orderErrors.push("Kart bilgileri eksik.");
    const cardNumber = normalizeCardNumber(cardInfo?.number);
    if (cardNumber.length !== 16)
      orderErrors.push("Kart numarası 16 haneli olmalıdır.");
    if (String(cardInfo?.holder || "").trim().length < 2)
      orderErrors.push("Kart sahibi adı geçersiz.");
    if (!isValidExpiry(cardInfo?.expiry))
      orderErrors.push("Kart son kullanma tarihi geçersiz veya geçmiş.");
    if (!/^\d{3}$/.test(String(cardInfo?.cvv || "")))
      orderErrors.push("CVV 3 haneli olmalıdır.");
  }
  if (orderErrors.length) {
    return res.status(400).json({ message: "Sipariş bilgileri hatalı.", errors: orderErrors });
  }

  let total = 0;
  const orderItems = [];
  for (const it of cart.items) {
    const product = req.db.products.find(p => p.id === it.productId);
    if (!product) return res.status(400).json({ message: "Sepette geçersiz ürün var." });
    if (it.quantity > product.stock) return res.status(400).json({ message: `${product.name} için stok yetersiz.` });
    product.stock -= it.quantity;
    const unitPrice = effectivePrice(product);
    const lineTotal = unitPrice * it.quantity;
    total += lineTotal;
    orderItems.push({ productId: product.id, name: product.name, quantity: it.quantity, price: unitPrice, lineTotal });
  }

  const safeCard = cardInfo && paymentMethod === "Kredi/Banka Kartı"
    ? { maskedNumber: "**** **** **** " + String(cardInfo.number).replace(/\s/g,"").slice(-4), holder: cardInfo.holder }
    : null;

  const order = {
    id: uid("o"),
    userId: req.user.id,
    userName: req.user.name,
    userEmail: req.user.email,
    status: "Hazırlanıyor",
    createdAt: new Date().toISOString(),
    items: orderItems,
    total,
    address,
    paymentMethod,
    cardInfo: safeCard
  };
  req.db.orders.unshift(order);
  cart.items = [];
  await writeDb(req.db);
  res.status(201).json(order);
});

app.get("/api/orders", auth, (req, res) => {
  const orders = req.user.role === "admin"
    ? req.db.orders
    : req.db.orders.filter(o => o.userId === req.user.id);
  res.json(orders);
});

app.get("/api/orders/:id", auth, (req, res) => {
  const order = req.db.orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ message: "Sipariş bulunamadı." });
  if (req.user.role !== "admin" && order.userId !== req.user.id) return res.status(403).json({ message: "Erişim izni yok." });
  res.json(order);
});

app.patch("/api/orders/:id/cancel", auth, async (req, res) => {
  const order = req.db.orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ message: "Sipariş bulunamadı." });
  if (req.user.role !== "admin" && order.userId !== req.user.id)
    return res.status(403).json({ message: "Bu siparişi iptal etme izniniz yok." });
  if (order.status !== "Hazırlanıyor")
    return res.status(400).json({ message: "Yalnızca hazırlanan siparişler iptal edilebilir." });

  for (const item of order.items || []) {
    const product = req.db.products.find(p => p.id === item.productId);
    if (product) product.stock += Number(item.quantity) || 0;
  }

  order.status = "İptal Edildi";
  order.updatedAt = new Date().toISOString();
  await writeDb(req.db);
  res.json(order);
});

app.patch("/api/orders/:id/status", auth, adminOnly, async (req, res) => {
  const status = String(req.body?.status || "").trim();
  if (!status) return res.status(400).json({ message: "Durum zorunludur." });
  const order = req.db.orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ message: "Sipariş bulunamadı." });
  order.status = status;
  order.updatedAt = new Date().toISOString();
  await writeDb(req.db);
  res.json(order);
});

app.delete("/api/admin/orders/:id", auth, adminOnly, async (req, res) => {
  const idx = req.db.orders.findIndex(o => o.id === req.params.id);
  if (idx < 0) return res.status(404).json({ message: "Sipariş bulunamadı." });
  req.db.orders.splice(idx, 1);
  await writeDb(req.db);
  res.json({ ok: true });
});

app.post("/api/admin/categories", auth, adminOnly, async (req, res) => {
  const name = String(req.body?.name || "").trim();
  if (!name) return res.status(400).json({ message: "Kategori adı zorunludur." });
  const exists = (req.db.categories || []).some(c => c.toLowerCase() === name.toLowerCase());
  if (exists) return res.status(409).json({ message: "Bu kategori zaten mevcut." });
  req.db.categories = Array.isArray(req.db.categories) ? req.db.categories : [];
  req.db.categories.push(name);
  await writeDb(req.db);
  res.status(201).json({ name });
});

app.delete("/api/admin/categories/:name", auth, adminOnly, async (req, res) => {
  const name = String(req.params.name || "").trim();
  const idx = (req.db.categories || []).findIndex(c => c.toLowerCase() === name.toLowerCase());
  if (idx < 0) return res.status(404).json({ message: "Kategori bulunamadı." });
  const hasProducts = req.db.products.some(p => String(p.category).toLowerCase() === name.toLowerCase());
  if (hasProducts) {
    return res.status(400).json({ message: "Bu kategoriye bağlı ürünler var. Önce ürünlerin kategorisini değiştirin." });
  }
  req.db.categories.splice(idx, 1);
  await writeDb(req.db);
  res.json({ ok: true });
});

/* ──────────────── ADMIN ──────────────── */
app.get("/api/admin/stats", auth, adminOnly, (req, res) => {
  const db = req.db;
  const totalProducts = db.products.length;
  const totalOrders = db.orders.length;
  const totalUsers = db.users.filter(u => u.role !== "admin").length;
  const totalRevenue = db.orders.filter(o => o.status !== "İptal Edildi").reduce((s, o) => s + o.total, 0);
  const pendingOrders = db.orders.filter(o => o.status === "Hazırlanıyor").length;
  const lowStock = db.products.filter(p => p.stock < 5).length;
  res.json({ totalProducts, totalOrders, totalUsers, totalRevenue, pendingOrders, lowStock });
});

app.get("/api/admin/users", auth, adminOnly, (req, res) => {
  res.json(req.db.users.map(u => ({
    ...safeUser(u),
    username: u.username || u.email || "",
    contactEmail: u.contactEmail || "",
    password: u.password
  })));
});

app.patch("/api/admin/users/:id", auth, adminOnly, async (req, res) => {
  const user = req.db.users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ message: "Kullanıcı bulunamadı." });
  if (req.body.role !== undefined) user.role = String(req.body.role);
  if (req.body.name !== undefined) user.name = String(req.body.name).trim();
  if (req.body.username !== undefined && String(req.body.username).trim()) {
    const newUsername = normalizeUsername(req.body.username);
    const conflict = req.db.users.find(u => u.id !== user.id && normalizeUsername(u.username || u.email) === newUsername);
    if (conflict) return res.status(409).json({ message: "Bu kullanıcı adı zaten kullanımda." });
    user.username = newUsername;
    user.email = newUsername;
  }
  if (req.body.contactEmail !== undefined) {
    const newContactEmail = normalizeContactEmail(req.body.contactEmail);
    if (newContactEmail && !isValidEmail(newContactEmail)) {
      return res.status(400).json({ message: "Geçerli bir e-posta girin." });
    }
    const mailConflict = req.db.users.find(u => u.id !== user.id && normalizeContactEmail(u.contactEmail) === newContactEmail);
    if (newContactEmail && mailConflict) return res.status(409).json({ message: "Bu e-posta kullanımda." });
    user.contactEmail = newContactEmail;
  }
  if (req.body.password !== undefined && String(req.body.password).trim().length >= 6) {
    user.password = String(req.body.password).trim();
  }
  await writeDb(req.db);
  res.json({ ...safeUser(user), username: user.username, contactEmail: user.contactEmail || "", password: user.password });
});

app.delete("/api/admin/users/:id", auth, adminOnly, async (req, res) => {
  if (req.params.id === req.user.id) return res.status(400).json({ message: "Kendi hesabınızı silemezsiniz." });
  const idx = req.db.users.findIndex(u => u.id === req.params.id);
  if (idx < 0) return res.status(404).json({ message: "Kullanıcı bulunamadı." });
  req.db.users.splice(idx, 1);
  req.db.carts = req.db.carts.filter(c => c.userId !== req.params.id);
  await writeDb(req.db);
  res.json({ ok: true });
});

/* ──────────────── FALLBACK ──────────────── */
app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, async () => {
  try {
    await ensureDb();
  } catch (err) {
    console.error("Veritabani baslatilamadi:", err.message);
    process.exit(1);
  }
  console.log(`\nCapoglu Yapi Market hazir: port ${PORT}`);
  if (process.env.NODE_ENV !== "production") {
    console.log(`Admin paneli: http://localhost:${PORT}/admin.html`);
  }
});
