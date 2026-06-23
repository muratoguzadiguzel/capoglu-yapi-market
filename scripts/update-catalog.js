const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, '..', 'db.json');
const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));

const categories = [
  'İnşaat Malzemeleri',
  'Demir ve Çelik',
  'Boya ve Kimyasallar',
  'Seramik ve Fayans',
  'Elektrik Malzemeleri',
  'Su ve Tesisat',
  'Hırdavat',
  'İş Güvenliği',
  'Bahçe ve Dış Mekan',
];

const IMG = {
  cement: 'https://sc04.alicdn.com/kf/Hc071e5ff5b474744ba688a3e5b57f637B.jpg',
  mortar: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=900&q=80',
  block: 'https://images.unsplash.com/photo-1581094288338-2314fbf49182?auto=format&fit=crop&w=900&q=80',
  gypsum: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269a?auto=format&fit=crop&w=900&q=80',
  brick: 'https://images.unsplash.com/photo-1620397683763-67b8ad643d94?auto=format&fit=crop&w=900&q=80',
  rebar: 'https://images.unsplash.com/photo-1541888946425-d81bb192d82?auto=format&fit=crop&w=900&q=80',
  mesh: 'https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=900&q=80',
  angle: 'https://images.unsplash.com/photo-1581092918054-0c04c0cae227?auto=format&fit=crop&w=900&q=80',
  profile: 'https://images.unsplash.com/photo-1504917595217-d4dc5ebe6122?auto=format&fit=crop&w=900&q=80',
  flatbar: 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=900&q=80',
  paintInt: 'https://images.unsplash.com/photo-1562259949-e8e7689d7828?auto=format&fit=crop&w=900&q=80',
  paintExt: 'https://images.unsplash.com/photo-1589939705384-5185137a7f0f?auto=format&fit=crop&w=900&q=80',
  primer: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=80',
  grout: 'https://images.unsplash.com/photo-1615877279700-0265b309b59a?auto=format&fit=crop&w=900&q=80',
  silicone: 'https://images.unsplash.com/photo-1621905252507-b35492cc74b4?auto=format&fit=crop&w=900&q=80',
  tileFloor: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=900&q=80',
  tileWall: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=80',
  granite: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80',
  mosaic: 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=900&q=80',
  adhesive: 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=900&q=80',
  ledBulb: 'https://images.unsplash.com/photo-1558448963-d1fddb8e8a96?auto=format&fit=crop&w=900&q=80',
  switch: 'https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=900&q=80',
  cable: 'https://images.unsplash.com/photo-1621905252472-484ced326f42?auto=format&fit=crop&w=900&q=80',
  breaker: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=900&q=80',
  flood: 'https://images.unsplash.com/photo-1513828583688-c52646db42da?auto=format&fit=crop&w=900&q=80',
  pprc: 'https://images.unsplash.com/photo-1560636201-c08c2b24e147?auto=format&fit=crop&w=900&q=80',
  pvc: 'https://images.unsplash.com/photo-1585705276525-4c3d47776a82?auto=format&fit=crop&w=900&q=80',
  valve: 'https://images.unsplash.com/photo-1761353854551-361b1c804849?auto=format&fit=crop&w=900&q=80',
  faucet: 'https://images.unsplash.com/photo-1620626011761-996317b8d101?auto=format&fit=crop&w=900&q=80',
  flexHose: 'https://images.unsplash.com/photo-1607472586893-edb124636f63?auto=format&fit=crop&w=900&q=80',
  drill: 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=900&q=80',
  screwdriver: 'https://images.unsplash.com/photo-1638660388973-38e436003294?auto=format&fit=crop&w=900&q=80',
  hammer: 'https://images.unsplash.com/photo-1581783898377-1c85bf937427?auto=format&fit=crop&w=900&q=80',
  wrench: 'https://images.unsplash.com/photo-1581092918054-0c04c0cae227?auto=format&fit=crop&w=900&q=80',
  caulkGun: 'https://images.unsplash.com/photo-1621905252507-b35492cc74b4?auto=format&fit=crop&w=900&q=80',
  helmet: 'https://images.unsplash.com/photo-1589933474154-59ef3752ed8a?auto=format&fit=crop&w=900&q=80',
  gloves: 'https://images.unsplash.com/photo-1606107557195-0fe27a7b7ea7?auto=format&fit=crop&w=900&q=80',
  goggles: 'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?auto=format&fit=crop&w=900&q=80',
  vest: 'https://images.unsplash.com/photo-1612815164684-55324a5095a2?auto=format&fit=crop&w=900&q=80',
  boots: 'https://images.unsplash.com/photo-1605810235701-5b1729ef63cd?auto=format&fit=crop&w=900&q=80',
  hose: 'https://images.unsplash.com/photo-1416879595882-3373a048049b?auto=format&fit=crop&w=900&q=80',
  grass: 'https://images.unsplash.com/photo-1558904541-efa843a96f01?auto=format&fit=crop&w=900&q=80',
  pruner: 'https://images.unsplash.com/photo-1416878163427-9bfee240e6a7?auto=format&fit=crop&w=900&q=80',
  pot: 'https://images.unsplash.com/photo-1485958530072-f786c462ed81?auto=format&fit=crop&w=900&q=80',
  sprayer: 'https://images.unsplash.com/photo-1592150621744-081875df6a59?auto=format&fit=crop&w=900&q=80',
};

const catalog = [
  {
    category: 'İnşaat Malzemeleri',
    items: [
      { name: 'Portland Çimento 50 kg', price: 489, stock: 120, image: IMG.cement, description: 'CEM I 42.5 R Portland çimento, 50 kg kraft torba. Beton ve harç uygulamaları için.' },
      { name: 'Hazır Sıva Harcı 25 kg', price: 185, stock: 85, image: IMG.mortar, description: 'Su ile karıştırılarak kullanılan hazır kuru sıva harcı, 25 kg.' },
      { name: 'Gaz Beton Blok', price: 95, stock: 500, image: IMG.block, description: 'Ytong tipi gaz beton duvar bloğu, hafif ve ısı yalıtımlı.' },
      { name: 'Yapı Alçısı 30 kg', price: 320, stock: 60, image: IMG.gypsum, description: 'İç mekân sıva ve alçıpan uygulamaları için yapı alçısı, 30 kg.' },
      { name: "Tuğla (13,5'luk)", price: 12, stock: 2000, image: IMG.brick, description: '13,5 cm delikli yapı tuğlası, duvar örme ve bölme duvar işleri için.' },
    ],
  },
  {
    category: 'Demir ve Çelik',
    items: [
      { name: 'İnşaat Demiri 12 mm', price: 285, stock: 200, image: IMG.rebar, description: 'S420 nervürlü inşaat demiri, çap 12 mm, metre fiyatı.' },
      { name: 'Çelik Hasır', price: 1450, stock: 40, image: IMG.mesh, description: 'Kaynaklı çelik hasır Q188, döşeme ve temel uygulamaları için.' },
      { name: 'Köşebent Demir', price: 175, stock: 90, image: IMG.angle, description: 'L profil köşebent demir, çelik konstrüksiyon ve montaj işleri için.' },
      { name: 'Kutu Profil 40x40', price: 420, stock: 55, image: IMG.profile, description: '2 mm et kalınlığında kare kutu profil 40x40 mm, 6 metre boy.' },
      { name: 'Lama Demir', price: 95, stock: 150, image: IMG.flatbar, description: 'Düz lama demir çeşitli ölçülerde, kaynak ve bağlantı uygulamaları için.' },
    ],
  },
  {
    category: 'Boya ve Kimyasallar',
    items: [
      { name: 'Silikonlu İç Cephe Boyası', price: 1250, stock: 45, image: IMG.paintInt, description: 'Silikonlu, yıkanabilir iç cephe boyası, 15 litre kova.' },
      { name: 'Dış Cephe Boyası', price: 1750, stock: 35, image: IMG.paintExt, description: 'UV dayanımlı elastik dış cephe boyası, 10 litre.' },
      { name: 'Astar Boya', price: 650, stock: 50, image: IMG.primer, description: 'Akrilik astar boya, yüzey hazırlığı ve yapışma gücü için 10 litre.' },
      { name: 'Derz Dolgu Malzemesi', price: 89, stock: 120, image: IMG.grout, description: 'Seramik ve fayans derz dolgusu, su geçirmez formül, 5 kg.' },
      { name: 'Silikon Mastik', price: 75, stock: 200, image: IMG.silicone, description: 'Banyo ve mutfak için küf önleyici şeffaf silikon mastik, 280 ml.' },
    ],
  },
  {
    category: 'Seramik ve Fayans',
    items: [
      { name: '60x60 Porselen Seramik', price: 189, stock: 300, image: IMG.tileFloor, description: '60x60 cm porselen yer seramiği, mat yüzey, m² fiyatı.' },
      { name: 'Duvar Fayansı', price: 95, stock: 400, image: IMG.tileWall, description: '20x50 cm duvar fayansı, banyo ve mutfak uygulamaları için m².' },
      { name: 'Granit Seramik', price: 245, stock: 180, image: IMG.granite, description: 'Granit görünümlü porselen seramik, yüksek aşınma direnci, m².' },
      { name: 'Mozaik Fayans', price: 320, stock: 90, image: IMG.mosaic, description: 'Cam mozaik fayans, dekoratif duvar ve zemin uygulamaları, m².' },
      { name: 'Seramik Yapıştırıcısı', price: 145, stock: 110, image: IMG.adhesive, description: 'C2TE sınıfı seramik yapıştırıcısı, iç ve dış mekân, 25 kg.' },
    ],
  },
  {
    category: 'Elektrik Malzemeleri',
    items: [
      { name: 'LED Ampul 12W', price: 89, stock: 250, image: IMG.ledBulb, description: 'E27 duy 12W LED ampul, gün ışığı 6500K, enerji tasarruflu.' },
      { name: 'Anahtar-Priz Seti', price: 125, stock: 180, image: IMG.switch, description: 'Beyaz anahtar-priz seti, topraklı priz, ev ve ofis montajı için.' },
      { name: 'Elektrik Kablosu 2.5 mm²', price: 38, stock: 500, image: IMG.cable, description: 'NYM 3x2.5 mm² tesisat kablosu, metre fiyatı.' },
      { name: 'Otomatik Sigorta 16A', price: 95, stock: 150, image: IMG.breaker, description: '1P 16A otomatik sigorta, DIN ray montajlı.' },
      { name: 'LED Projektör', price: 650, stock: 45, image: IMG.flood, description: '50W LED projektör, IP65 dış mekân aydınlatma.' },
    ],
  },
  {
    category: 'Su ve Tesisat',
    items: [
      { name: 'PPRC Temiz Su Borusu', price: 65, stock: 300, image: IMG.pprc, description: '20 mm PPRC temiz su borusu, sıcak-soğuk tesisat, 4 metre boy.' },
      { name: 'PVC Atık Su Borusu', price: 85, stock: 220, image: IMG.pvc, description: '110 mm PVC atık su borusu, bina kanalizasyon tesisatı, 3 metre.' },
      { name: 'Küresel Vana', price: 195, stock: 75, image: IMG.valve, description: 'Pirinç küresel vana 1/2 inç, su hattı kesme ve kontrol için.' },
      { name: 'Lavabo Bataryası', price: 850, stock: 40, image: IMG.faucet, description: 'Krom lavabo bataryası, tek kollu, seramik kartuşlu.' },
      { name: 'Esnek Bağlantı Hortumu', price: 45, stock: 160, image: IMG.flexHose, description: 'Paslanmaz örgülü esnek bağlantı hortumu, 50 cm.' },
    ],
  },
  {
    category: 'Hırdavat',
    items: [
      { name: 'Matkap Seti', price: 1290, stock: 25, image: IMG.drill, description: '13 mm darbeli matkap seti, 800W motor, uç seti dahil.' },
      { name: 'Tornavida Takımı', price: 249, stock: 80, image: IMG.screwdriver, description: '6 parçalı manyetik uçlu tornavida takımı, plastik kutu.' },
      { name: 'Çekiç', price: 299, stock: 65, image: IMG.hammer, description: '500 g fiber saplı çekiç, çelik kafa, tırnak sökme çatalı.' },
      { name: 'Ayarlı İngiliz Anahtarı', price: 189, stock: 70, image: IMG.wrench, description: '250 mm ayarlı ingiliz anahtarı, krom vanadyum çelik.' },
      { name: 'Silikon Tabancası', price: 145, stock: 55, image: IMG.caulkGun, description: 'Profesyonel silikon ve mastik tabancası, çelik gövde.' },
    ],
  },
  {
    category: 'İş Güvenliği',
    items: [
      { name: 'Koruyucu Baret', price: 125, stock: 100, image: IMG.helmet, description: 'ABS koruyucu baret, ayarlanabilir kayış, EN 397 uyumlu.' },
      { name: 'İş Güvenliği Eldiveni', price: 45, stock: 200, image: IMG.gloves, description: 'Kaymaz nitril kaplı iş güvenliği eldiveni, çift.' },
      { name: 'Koruyucu Gözlük', price: 65, stock: 150, image: IMG.goggles, description: 'Şeffaf koruyucu gözlük, toz ve sıçrama korumalı.' },
      { name: 'Reflektörlü Yelek', price: 89, stock: 120, image: IMG.vest, description: 'Sarı reflektörlü iş güvenliği yeleği, ayarlanabilir beden.' },
      { name: 'Çelik Burunlu İş Ayakkabısı', price: 890, stock: 35, image: IMG.boots, description: 'S3 çelik burunlu iş ayakkabısı, kaymaz taban.' },
    ],
  },
  {
    category: 'Bahçe ve Dış Mekan',
    items: [
      { name: 'Bahçe Hortumu 25 m', price: 450, stock: 40, image: IMG.hose, description: '3 katmanlı bahçe sulama hortumu, 25 metre, basınç dayanımlı.' },
      { name: 'Çim Tohumu 1 kg', price: 185, stock: 60, image: IMG.grass, description: 'Karışık çim tohumu, 1 kg paket, hızlı çimlenme.' },
      { name: 'Budama Makası', price: 175, stock: 45, image: IMG.pruner, description: 'Paslanmaz çelik bıçaklı budama makası, ergonomik sap.' },
      { name: 'Plastik Saksı', price: 35, stock: 180, image: IMG.pot, description: '25 cm plastik saksı, drenaj delikli, bahçe ve balkon için.' },
      { name: 'Bahçe Sulama Tabancası', price: 95, stock: 75, image: IMG.sprayer, description: '7 fonksiyonlu bahçe sulama tabancası, hortum bağlantılı.' },
    ],
  },
];

const campaignNames = new Set([
  'Silikonlu İç Cephe Boyası',
  'LED Ampul 12W',
  'Matkap Seti',
  '60x60 Porselen Seramik',
]);

let id = 1;
const products = [];
const baseDate = new Date('2025-01-10T00:00:00.000Z');

for (const group of catalog) {
  for (const item of group.items) {
    const product = {
      id: `p${id}`,
      name: item.name,
      description: item.description,
      category: group.category,
      price: item.price,
      stock: item.stock,
      image: item.image,
      createdAt: new Date(baseDate.getTime() + id * 86400000).toISOString(),
      discountRate: campaignNames.has(item.name) ? 15 : 0,
    };
    products.push(product);
    id += 1;
  }
}

const validIds = new Set(products.map(p => p.id));
for (const cart of db.carts || []) {
  cart.items = (cart.items || []).filter(i => validIds.has(i.productId));
}

db.categories = categories;
db.products = products;

fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8');
console.log(`Guncellendi: ${categories.length} kategori, ${products.length} urun.`);
