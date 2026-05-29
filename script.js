/* ==================== CUSTOMER AUTH SYSTEM ==================== */

/* ------ Storage helpers ------ */
function getCustDB() {
  try { return JSON.parse(localStorage.getItem('legacy_customers_db') || '[]'); }
  catch(e) { return []; }
}
function saveCustDB(arr) {
  try { localStorage.setItem('legacy_customers_db', JSON.stringify(arr)); } catch(e) {}
}
function hashPass(p) {
  // Simple hash (production should use bcrypt server-side)
  let h = 0;
  for (let i = 0; i < p.length; i++) { h = ((h << 5) - h) + p.charCodeAt(i); h |= 0; }
  return 'h_' + Math.abs(h).toString(36) + '_' + p.length;
}

/* ------ Session ------ */
let currentCustomer = null; // { id, name, phone }

function loadCustomerSession() {
  try {
    const s = sessionStorage.getItem('legacy_cust_session');
    if (s) currentCustomer = JSON.parse(s);
  } catch(e) {}
  updateAuthUI();
}
function saveCustomerSession(cust) {
  currentCustomer = cust;
  sessionStorage.setItem('legacy_cust_session', JSON.stringify(cust));
  updateAuthUI();
}
function clearCustomerSession() {
  currentCustomer = null;
  sessionStorage.removeItem('legacy_cust_session');
  updateAuthUI();
}

/* ------ UI ------ */
function updateAuthUI() {
  const btn = document.getElementById('customerAuthBtn');
  const label = document.getElementById('authBtnLabel');
  if (!btn) return;
  if (currentCustomer) {
    label.textContent = currentCustomer.name.split(' ')[0];
    // Show avatar initial
    btn.innerHTML = `<div class="customer-avatar">${currentCustomer.name[0]}</div><span id="authBtnLabel">${currentCustomer.name.split(' ')[0]}</span>`;
    renderCustomerDropdown();
  } else {
    btn.innerHTML = `<span style="font-size:16px">👤</span><span id="authBtnLabel">تسجيل الدخول</span>`;
    document.getElementById('customerDropdown').innerHTML = '';
  }
}

function renderCustomerDropdown() {
  const dd = document.getElementById('customerDropdown');
  if (!currentCustomer) { dd.innerHTML = ''; return; }
  const custOrders = (window.DB ? DB.orders.filter(o => o.phone === currentCustomer.phone) : []);
  dd.innerHTML = `
    <div class="cdd-header">
      <div class="cdd-name">👋 ${currentCustomer.name}</div>
      <div class="cdd-phone">${currentCustomer.phone}</div>
    </div>
    <div class="cdd-item" onclick="showMyOrders();toggleCustomerDropdown()">
      <span>📦</span> طلباتي
      ${custOrders.length ? `<span class="badge" style="margin-right:auto;font-size:10px">${custOrders.length}</span>` : ''}
    </div>
    <div class="cdd-item danger" onclick="customerLogout()">
      <span>🚪</span> تسجيل الخروج
    </div>`;
}

function toggleCustomerDropdown() {
  if (!currentCustomer) {
    openModal('customerAuthModal');
    return;
  }
  renderCustomerDropdown();
  const dd = document.getElementById('customerDropdown');
  dd.classList.toggle('open');
  // Close on outside click
  setTimeout(() => {
    document.addEventListener('click', function handler(e) {
      if (!document.getElementById('authBtnWrap').contains(e.target)) {
        dd.classList.remove('open');
        document.removeEventListener('click', handler);
      }
    });
  }, 10);
}

/* ------ Auth Tab Switch ------ */
function switchAuthTab(tab) {
  document.getElementById('tabLogin').classList.toggle('active', tab === 'login');
  document.getElementById('tabRegister').classList.toggle('active', tab === 'register');
  document.getElementById('loginForm').style.display = tab === 'login' ? 'flex' : 'none';
  document.getElementById('registerForm').style.display = tab === 'register' ? 'flex' : 'none';
}

/* ------ Login ------ */
function doCustomerLogin() {
  const phone = document.getElementById('loginPhone').value.trim();
  const pass  = document.getElementById('loginPass').value;
  if (!phone || !pass) { toast('أدخل رقم الجوال وكلمة المرور', 'error'); return; }

  // ---- تحقق من الأدمن أولاً ----
  if (phone === '0569529224' && pass === 'Pm,r3&aTu_PXMz+') {
    closeModal('customerAuthModal');
    document.getElementById('loginPhone').value = '';
    document.getElementById('loginPass').value = '';
    document.getElementById('admin-overlay').classList.add('open');
    document.body.style.overflow = 'hidden';
    renderAdminPanel('dashboard');
    toast('مرحباً بك في لوحة التحكم 👑', 'success');
    return;
  }

  // ---- تحقق من حساب الزبون ----
  const customers = getCustDB();
  const cust = customers.find(c => c.phone === phone && c.passHash === hashPass(pass));
  if (!cust) { toast('رقم الجوال أو كلمة المرور غير صحيحة', 'error'); return; }
  saveCustomerSession({ id: cust.id, name: cust.name, phone: cust.phone });
  closeModal('customerAuthModal');
  toast(`مرحباً ${cust.name} 👋`, 'success');
  document.getElementById('loginPhone').value = '';
  document.getElementById('loginPass').value = '';
}

/* ------ Register ------ */
function doCustomerRegister() {
  const name  = document.getElementById('regName').value.trim();
  const phone = document.getElementById('regPhone').value.trim();
  const pass  = document.getElementById('regPass').value;
  const pass2 = document.getElementById('regPassConfirm').value;
  if (!name || !phone || !pass) { toast('أدخل جميع البيانات المطلوبة', 'error'); return; }
  if (phone.length < 10) { toast('رقم الجوال غير صحيح', 'error'); return; }
  if (pass.length < 6)   { toast('كلمة المرور قصيرة — 6 أحرف على الأقل', 'error'); return; }
  if (pass !== pass2)    { toast('كلمتا المرور غير متطابقتين', 'error'); return; }
  const customers = getCustDB();
  if (customers.find(c => c.phone === phone)) { toast('هذا الجوال مسجل مسبقاً', 'error'); return; }
  const newCust = {
    id: 'cust_' + Date.now(),
    name, phone,
    passHash: hashPass(pass),
    joinDate: new Date().toLocaleDateString('ar-SA'),
  };
  customers.push(newCust);
  saveCustDB(customers);
  saveCustomerSession({ id: newCust.id, name: newCust.name, phone: newCust.phone });
  closeModal('customerAuthModal');
  toast(`تم إنشاء حسابك بنجاح 🎉`, 'success');
  // Clear fields
  ['regName','regPhone','regPass','regPassConfirm'].forEach(id => { document.getElementById(id).value = ''; });
}

/* ------ Logout ------ */
function customerLogout() {
  const dd = document.getElementById('customerDropdown');
  dd.classList.remove('open');
  clearCustomerSession();
  toast('تم تسجيل الخروج', 'success');
}

/* ------ My Orders ------ */
function showMyOrders() {
  if (!currentCustomer) { openModal('customerAuthModal'); return; }
  const myOrders = DB.orders.filter(o => o.phone === currentCustomer.phone);
  const body = document.getElementById('customerOrdersBody');
  if (!myOrders.length) {
    body.innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-muted)">📦 لا توجد طلبات بعد<br><small style="font-size:12px;margin-top:8px;display:block">ابدأ تسوقك الآن!</small></div>';
  } else {
    body.innerHTML = myOrders.map(o => `
      <div class="cust-order-row">
        <div>
          <div style="font-weight:700;color:var(--purple-bright);font-size:13px">#${o.num}</div>
          <div style="font-size:13px;margin-top:2px">${o.product}</div>
          <div style="font-size:11px;color:var(--text-muted);margin-top:2px">${o.date||''}</div>
        </div>
        <div style="text-align:left">
          <div style="font-weight:700">${o.total} ريال</div>
          <span class="badge ${o.status==='delivered'?'badge-green':o.status==='rejected'?'badge-red':o.status==='processing'?'badge-blue':''}" style="font-size:10px;margin-top:4px;display:inline-block">${statusAr(o.status)}</span>
        </div>
      </div>`).join('');
  }
  openModal('customerOrdersModal');
}

/* ------ Pre-fill checkout if logged in ------ */
function getCustomerPrefill() {
  if (!currentCustomer) return null;
  return { name: currentCustomer.name, phone: currentCustomer.phone };
}

/* Init on page load */
document.addEventListener('DOMContentLoaded', loadCustomerSession);
window.addEventListener('load', loadCustomerSession);

/* ==================== DATA ==================== */
const DB = {
  products: [
    { id:1, name:'Roblox 400 Robux', cat:'Roblox', price:9, oldPrice:12, emoji:'🎮', desc:'احصل على 400 Robux لحسابك على Roblox فوراً', delivery:'كود Robux: XXXXXXXX', featured:true, active:true, stock:999, sold:145 },
    { id:2, name:'Roblox 800 Robux', cat:'Roblox', price:15, oldPrice:20, emoji:'💎', desc:'احصل على 800 Robux لحسابك على Roblox فوراً', delivery:'كود Robux: YYYYYYYY', featured:true, active:true, stock:999, sold:210 },
    { id:3, name:'Roblox 2000 Robux', cat:'Roblox', price:35, oldPrice:null, emoji:'👑', desc:'احصل على 2000 Robux لحسابك على Roblox', delivery:'كود Robux: ZZZZZZZZ', featured:true, active:true, stock:999, sold:88 },
    { id:4, name:'بطاقة ستيم 50 ريال', cat:'Gift Cards', price:50, oldPrice:null, emoji:'🎁', desc:'بطاقة هدية Steam بقيمة 50 ريال سعودي', delivery:'كود Steam: STMXXXXXX', featured:true, active:true, stock:50, sold:67 },
    { id:5, name:'بطاقة ستيم 100 ريال', cat:'Gift Cards', price:100, oldPrice:null, emoji:'🎁', desc:'بطاقة هدية Steam بقيمة 100 ريال سعودي', delivery:'كود Steam: STMYYYYYY', featured:false, active:true, stock:30, sold:43 },
    { id:6, name:'حساب Minecraft', cat:'Game Accounts', price:25, oldPrice:40, emoji:'⛏️', desc:'حساب Minecraft Java Edition كامل الصلاحيات', delivery:'إيميل + كلمة مرور الحساب', featured:false, active:true, stock:15, sold:29 },
    { id:7, name:'FIFA 25 PC Key', cat:'Game Keys', price:75, oldPrice:120, emoji:'⚽', desc:'مفتاح FIFA 25 لمنصة PC عبر Origin', delivery:'مفتاح التفعيل: FIFAXXXXXX', featured:true, active:true, stock:20, sold:55 },
    { id:8, name:'PUBG UC 600', cat:'Game Top-ups', price:20, oldPrice:null, emoji:'🔫', desc:'600 UC لبوبجي موبايل', delivery:'تشحين مباشر للحساب', featured:false, active:true, stock:999, sold:178 },
    { id:9, name:'Netflix هدية شهر', cat:'Gift Cards', price:45, oldPrice:null, emoji:'🎬', desc:'اشتراك Netflix لمدة شهر كامل', delivery:'بيانات الحساب', featured:false, active:true, stock:10, sold:34 },
    { id:10, name:'VPN Premium سنة', cat:'Files & Tools', price:60, oldPrice:100, emoji:'🔒', desc:'اشتراك VPN مميز لمدة سنة كاملة', delivery:'بيانات الاشتراك', featured:false, active:true, stock:25, sold:19 },
    { id:11, name:'أكواد Discord Nitro', cat:'Digital Codes', price:30, oldPrice:null, emoji:'💜', desc:'Discord Nitro لمدة شهر', delivery:'كود Nitro: NITROXXXX', featured:false, active:true, stock:40, sold:62 },
    { id:12, name:'شحن Free Fire 1000', cat:'Game Top-ups', price:18, oldPrice:22, emoji:'🔥', desc:'1000 جوهرة Free Fire فورية', delivery:'شحن مباشر للحساب', featured:false, active:true, stock:999, sold:203 },
  ],
  orders: [],
  customers: [],
  coupons: [
    { code:'LEGACY10', discount:10, type:'percent', used:5, active:true },
    { code:'FIRST20', discount:20, type:'percent', used:2, active:true },
    { code:'SAVE5', discount:5, type:'fixed', used:8, active:true },
  ],
  notifications: [],
  nextProductId: 13,
  nextOrderNum: 100001,
};

/* ==================== LOCALSTORAGE PERSISTENCE ==================== */
function saveDB() {
  try {
    localStorage.setItem('legacy_db', JSON.stringify(DB));
    localStorage.setItem('legacy_banners', JSON.stringify(DB_banners || []));
    localStorage.setItem('legacy_sections', JSON.stringify(DB_sections || []));
  } catch(e) { console.warn('Storage save failed', e); }
}
function loadDB() {
  try {
    const d = localStorage.getItem('legacy_db');
    if (d) {
      const parsed = JSON.parse(d);
      DB.orders = parsed.orders || [];
      DB.customers = parsed.customers || [];
      DB.coupons = parsed.coupons || DB.coupons;
      DB.notifications = parsed.notifications || [];
      DB.nextOrderNum = parsed.nextOrderNum || DB.nextOrderNum;
      // Merge products - keep defaults if no custom ones
      if (parsed.products && parsed.products.length) {
        DB.products = parsed.products;
        DB.nextProductId = parsed.nextProductId || DB.nextProductId;
      }
    }
    const b = localStorage.getItem('legacy_banners');
    if (b) window._savedBanners = JSON.parse(b);
    const s = localStorage.getItem('legacy_sections');
    if (s) window._savedSections = JSON.parse(s);
    // Restore logo saved via backup restore
    const savedLogo = localStorage.getItem('legacy_logo');
    if (savedLogo) {
      window.addEventListener('load', () => {
        window._restoredLogo = savedLogo;
        const logoEls = document.querySelectorAll('.logo');
        logoEls.forEach(el => { el.innerHTML = `<img src="${savedLogo}" style="height:38px;object-fit:contain">`; });
        if (typeof currentLogoDataUrl !== 'undefined') currentLogoDataUrl = savedLogo;
      });
    }
  } catch(e) { console.warn('Storage load failed', e); }
}
loadDB();

// Load saved colors
try {
  const savedColors = localStorage.getItem('legacy_colors');
  if (savedColors) {
    const c = JSON.parse(savedColors);
    tempColors = c;
    // Will be applied after DOM loads
    window.addEventListener('load', () => {
      const root = document.documentElement;
      root.style.setProperty('--purple-main', c.primary);
      root.style.setProperty('--purple-bright', c.bright);
      root.style.setProperty('--purple-glow', c.glow);
      root.style.setProperty('--accent-cyan', c.accent);
      root.style.setProperty('--bg-primary', c.bg);
      root.style.setProperty('--text-primary', c.text);
    });
  }
} catch(e) {}

const CATEGORIES = [
  { id:'all', name:'الكل', icon:'🛍️' },
  { id:'Roblox', name:'Roblox', icon:'🎮' },
  { id:'Game Accounts', name:'حسابات الألعاب', icon:'🎯' },
  { id:'Game Keys', name:'مفاتيح الألعاب', icon:'🔑' },
  { id:'Gift Cards', name:'بطاقات الهدايا', icon:'🎁' },
  { id:'Files & Tools', name:'ملفات وأدوات', icon:'🔧' },
  { id:'Digital Codes', name:'أكواد رقمية', icon:'💻' },
  { id:'Game Top-ups', name:'شحن الألعاب', icon:'⚡' },
];

const REVIEWS = [
  { name:'أحمد الشهري', avatar:'أ', date:'منذ يومين', stars:5, text:'خدمة ممتازة وتسليم فوري! اشتريت Robux وأُرسلت خلال دقائق. أنصح الجميع.', product:'Roblox 800 Robux' },
  { name:'محمد العتيبي', avatar:'م', date:'منذ أسبوع', stars:5, text:'المتجر موثوق جداً، اشتريت بطاقة Steam وكانت تجربة رائعة. سأعود للشراء مجدداً.', product:'بطاقة ستيم 100 ريال' },
  { name:'سعد الغامدي', avatar:'س', date:'منذ 3 أيام', stars:5, text:'أفضل متجر رقمي في السعودية! أسعار منافسة وخدمة عملاء احترافية على الواتساب.', product:'FIFA 25 PC Key' },
  { name:'عبدالله القحطاني', avatar:'ع', date:'منذ 5 أيام', stars:4, text:'تجربة شراء سلسة وسهلة. واجهت سؤالاً بسيطاً وتم حله سريعاً عبر الدعم.', product:'Discord Nitro' },
  { name:'خالد المالكي', avatar:'خ', date:'منذ أسبوعين', stars:5, text:'Legacy هو المتجر المفضل لي! كل شراء كان سريع وبدون أي مشاكل. شكراً للفريق!', product:'PUBG UC 600' },
  { name:'فيصل الزهراني', avatar:'ف', date:'منذ 4 أيام', stars:5, text:'تعاملت معهم أكثر من 10 مرات، دائماً موثوقون وسريعون في التسليم. ممتاز!', product:'Free Fire 1000' },
];

let currentFilter = 'all';
let currentProduct = null;
let checkoutStep = 1;
let editingProductId = null;
let sliderIndex = 0;
let cart = [];
let receiptFile = null;
let currentOrderData = null;
let appliedCoupon = null;

/* ==================== INIT ==================== */
window.addEventListener('load', () => {
  setTimeout(() => {
    document.getElementById('loader').style.opacity = '0';
    setTimeout(() => { document.getElementById('loader').style.display = 'none'; }, 500);
  }, 2200);
  createParticles();
  renderCategories();
  renderSlider();
  renderProducts('home');
  renderProducts('store');
  renderReviews();
  renderFilters();
  updateCartCount();
  window.addEventListener('scroll', handleScroll);
});

function handleScroll() {
  const h = document.getElementById('header');
  if (window.scrollY > 50) h.classList.add('scrolled'); else h.classList.remove('scrolled');
}

/* ==================== PARTICLES ==================== */
function createParticles() {
  const c = document.getElementById('particles');
  for (let i = 0; i < 30; i++) {
    const p = document.createElement('div');
    const size = Math.random() * 4 + 1;
    p.className = 'particle';
    p.style.cssText = `width:${size}px;height:${size}px;left:${Math.random()*100}%;animation-duration:${Math.random()*15+8}s;animation-delay:${Math.random()*10}s;opacity:${Math.random()*0.5+0.1}`;
    c.appendChild(p);
  }
}

/* ==================== NAVIGATION ==================== */
function showSection(sec) {
  document.querySelectorAll('.page-section').forEach(p => p.classList.remove('active'));
  const target = document.getElementById(`page-${sec}`);
  if (target) { target.classList.add('active'); window.scrollTo(0,0); }
  document.querySelectorAll('.nav-link').forEach(n => {
    n.classList.toggle('active', n.textContent.trim() === getSectionLabel(sec));
  });
  closeNav();
}
function getSectionLabel(s) {
  const m = {home:'الرئيسية',store:'المتجر',tracker:'تتبع الطلب','support-page':'الدعم'};
  return m[s]||'';
}
function toggleNav() {
  document.getElementById('nav').classList.toggle('open');
}
function closeNav() {
  document.getElementById('nav').classList.remove('open');
}
function openWhatsapp() {
  window.open('https://wa.me/966569529224?text=مرحباً، أريد الاستفسار من متجر Legacy', '_blank');
}

/* ==================== CATEGORIES ==================== */
function renderCategories() {
  const g = document.getElementById('catGrid');
  const src = (typeof DB_sections!=='undefined' && DB_sections.length) ? DB_sections : CATEGORIES.filter(c=>c.id!=='all');
  g.innerHTML = src.map(c => {
    const count = DB.products.filter(p => p.cat === c.id && p.active).length;
    const hasBg = c.img && c.img.length > 10;
    return `<div class="cat-card neon-hover" onclick="filterByCategory('${c.id}');showSection('store')" style="${hasBg ? `background:linear-gradient(rgba(3,3,8,0.45),rgba(3,3,8,0.65)),url('${c.img}') center/cover no-repeat;` : ''}">
      <div class="cat-icon" style="${hasBg ? 'filter:drop-shadow(0 2px 8px rgba(0,0,0,0.8));font-size:32px' : ''}">${c.icon}</div>
      <div class="cat-name">${c.name}</div>
      <div class="cat-count">${count} منتج</div>
    </div>`;
  }).join('');
}

function filterByCategory(cat) {
  currentFilter = cat;
  renderProducts('store');
  renderFilters();
}

/* ==================== FILTERS ==================== */
function renderFilters() {
  const src = (typeof DB_sections!=='undefined' && DB_sections.length) ? DB_sections : CATEGORIES.filter(c=>c.id!=='all');
  const filters = [{ id:'all', label:'الكل' }, ...src.map(c=>({id:c.id,label:c.name}))];
  ['mainFilter','storeFilter'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = filters.map(f =>
      `<button class="filter-btn ${currentFilter===f.id?'active':''}" onclick="filterByCategory('${f.id}')">${f.label}</button>`
    ).join('');
  });
}

/* ==================== PRODUCTS ==================== */
function renderProducts(target) {
  const gridId = target === 'home' ? 'productsGrid' : 'storeGrid';
  const grid = document.getElementById(gridId);
  if (!grid) return;
  let prods = DB.products.filter(p => p.active);
  if (currentFilter !== 'all') prods = prods.filter(p => p.cat === currentFilter);
  if (target === 'home') prods = prods.sort((a,b) => b.sold - a.sold).slice(0, 8);
  grid.innerHTML = prods.length ? prods.map(productCard).join('') : '<div style="grid-column:1/-1;text-align:center;padding:60px;color:var(--text-muted)">لا توجد منتجات في هذه الفئة</div>';
}

function productCard(p) {
  const disc = p.oldPrice ? Math.round((1 - p.price/p.oldPrice)*100) : 0;
  return `<div class="product-card neon-hover" onclick="openProduct(${p.id})">
    <div class="product-img">
      ${p.image ? `<img src="${p.image}" alt="${p.name}" loading="lazy">` : `<div class="product-img-placeholder">${p.emoji}</div>`}
      ${p.featured ? '<div class="product-badge"><span class="badge badge-gold">⭐ مميز</span></div>' : ''}
      ${disc ? `<div class="product-discount">-${disc}%</div>` : ''}
    </div>
    <div class="product-body">
      <div class="product-cat">${p.cat}</div>
      <div class="product-name">${p.name}</div>
      <div class="product-desc">${p.desc}</div>
      <div class="product-footer">
        <div>
          <div class="product-price">${p.price} <span class="currency">ريال</span></div>
          ${p.oldPrice ? `<div class="product-old-price">${p.oldPrice} ريال</div>` : ''}
        </div>
        <button class="product-buy" onclick="event.stopPropagation();buyNow(${p.id})">شراء</button>
      </div>
    </div>
  </div>`;
}

function openProduct(id) {
  const p = DB.products.find(x => x.id === id);
  if (!p) return;
  currentProduct = p;
  document.getElementById('productModalTitle').textContent = p.name;
  document.getElementById('productModalBody').innerHTML = `
    <div class="product-detail-img" style="font-size:80px;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,var(--purple-deep),var(--bg-card));border-radius:12px;height:200px;margin-bottom:20px">${p.emoji}</div>
    <div class="badge" style="margin-bottom:12px">${p.cat}</div>
    <h2 style="margin-bottom:10px">${p.name}</h2>
    <p style="color:var(--text-secondary);font-size:15px;line-height:1.7;margin-bottom:20px">${p.desc}</p>
    <div style="display:flex;align-items:center;gap:16px;margin-bottom:20px">
      <div style="font-size:32px;font-weight:900;color:var(--purple-bright)">${p.price} <span style="font-size:16px;color:var(--text-secondary)">ريال</span></div>
      ${p.oldPrice ? `<div style="font-size:16px;color:var(--text-muted);text-decoration:line-through">${p.oldPrice} ريال</div>` : ''}
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <span class="badge badge-green">✓ متوفر (${p.stock})</span>
      <span class="badge badge-blue">⚡ تسليم فوري</span>
      <span class="badge">📦 مبيعات: ${p.sold}</span>
    </div>`;
  document.getElementById('productModalFooter').innerHTML = `
    <button class="btn btn-outline" onclick="addToCart(${p.id})">🛒 إضافة للسلة</button>
    <button class="btn btn-primary btn-lg" onclick="buyNow(${p.id})">شراء الآن</button>`;
  openModal('productModal');
}

/* ==================== SLIDER ==================== */
function renderSlider() {
  const featured = DB.products.filter(p => p.featured && p.active);
  const track = document.getElementById('sliderTrack');
  track.innerHTML = featured.map(p => `
    <div class="slider-card" onclick="openProduct(${p.id})">
      <div class="slider-card-bg">${p.emoji}</div>
      <div class="slider-card-body">
        <div class="slider-card-badge">⭐ منتج مميز</div>
        <div class="slider-card-title">${p.name}</div>
        <div style="color:var(--text-secondary);font-size:13px;margin-bottom:12px">${p.desc}</div>
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div class="slider-card-price">${p.price} ريال</div>
          <button class="btn btn-primary btn-sm" onclick="event.stopPropagation();buyNow(${p.id})">شراء</button>
        </div>
      </div>
    </div>`).join('');
  const nav = document.getElementById('sliderNav');
  nav.innerHTML = featured.map((_,i) => `<div class="slider-dot ${i===0?'active':''}" onclick="slideTo(${i})"></div>`).join('');
}

function slideTo(i) {
  const featured = DB.products.filter(p => p.featured && p.active);
  sliderIndex = Math.max(0, Math.min(i, featured.length - 3));
  const cardW = document.querySelector('.slider-card')?.offsetWidth || 300;
  document.getElementById('sliderTrack').style.transform = `translateX(${sliderIndex * (cardW + 20)}px)`;
  document.querySelectorAll('.slider-dot').forEach((d,idx) => d.classList.toggle('active', idx === sliderIndex));
}
function slideMove(dir) {
  const featured = DB.products.filter(p => p.featured && p.active);
  slideTo(Math.max(0, Math.min(sliderIndex - dir, featured.length - 1)));
}
setInterval(() => slideMove(-1), 4000);

/* ==================== REVIEWS ==================== */
function renderReviews() {
  document.getElementById('reviewsGrid').innerHTML = REVIEWS.map(r =>
    `<div class="review-card neon-hover">
      <div class="review-header">
        <div class="review-avatar">${r.avatar}</div>
        <div class="review-info"><div class="name">${r.name}</div><div class="date">${r.date}</div></div>
      </div>
      <div class="stars">${'★'.repeat(r.stars)}${'☆'.repeat(5-r.stars)}</div>
      <div class="review-text">${r.text}</div>
      <div class="review-product">✓ شراء موثق: ${r.product}</div>
    </div>`
  ).join('');
}

/* ==================== CART ==================== */
function addToCart(id) {
  const p = DB.products.find(x => x.id === id);
  if (!p) return;
  const ex = cart.find(c => c.id === id);
  if (ex) ex.qty++;
  else cart.push({ ...p, qty: 1 });
  updateCartCount();
  toast(`تمت إضافة "${p.name}" للسلة 🛒`, 'success');
  closeModal('productModal');
}

function updateCartCount() {
  const total = cart.reduce((s,c) => s + c.qty, 0);
  document.getElementById('cartCount').textContent = total;
}

function showCart() {
  const body = document.getElementById('cartBody');
  const footer = document.getElementById('cartFooter');
  if (!cart.length) {
    body.innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-muted)">🛒 السلة فارغة</div>';
    footer.innerHTML = '';
  } else {
    const total = cart.reduce((s,c) => s + c.price * c.qty, 0);
    body.innerHTML = cart.map(c => `
      <div style="display:flex;align-items:center;gap:14px;padding:14px 0;border-bottom:1px solid var(--border-subtle)">
        <div style="font-size:36px">${c.emoji}</div>
        <div style="flex:1">
          <div style="font-weight:600">${c.name}</div>
          <div style="font-size:13px;color:var(--text-muted)">${c.price} ريال × ${c.qty}</div>
        </div>
        <div style="font-weight:700;color:var(--purple-bright)">${c.price * c.qty} ريال</div>
        <button class="btn btn-danger btn-sm" onclick="removeFromCart(${c.id})">✕</button>
      </div>`).join('') + `<div style="padding:16px 0;display:flex;justify-content:space-between;font-size:18px;font-weight:700"><span>الإجمالي:</span><span style="color:var(--purple-bright)">${total} ريال</span></div>`;
    footer.innerHTML = `<button class="btn btn-outline" onclick="cart=[];updateCartCount();closeModal('cartModal')">🗑️ إفراغ السلة</button><button class="btn btn-primary" onclick="buyCart()">✓ إتمام الطلب</button>`;
  }
  openModal('cartModal');
}

function removeFromCart(id) {
  cart = cart.filter(c => c.id !== id);
  updateCartCount();
  showCart();
}

function buyCart() {
  if (!cart.length) return;
  closeModal('cartModal');
  const combined = { id: 'cart', name: `سلة (${cart.length} منتج)`, price: cart.reduce((s,c)=>s+c.price*c.qty,0), emoji:'🛒', cat:'متعدد', isCart: true };
  openCheckout(combined);
}

/* ==================== CHECKOUT ==================== */
function buyNow(id) {
  const p = DB.products.find(x => x.id === id);
  if (!p) return;
  closeModal('productModal');
  openCheckout(p);
}

function openCheckout(product) {
  currentProduct = product;
  checkoutStep = 1;
  appliedCoupon = null;
  receiptFile = null;
  renderCheckout();
  openModal('checkoutModal');
}

function renderCheckout() {
  const body = document.getElementById('checkoutBody');
  const p = currentProduct;
  if (!p) return;

  if (checkoutStep === 1) {
    body.innerHTML = `
      <div class="checkout-steps">
        <div class="step active">1. بيانات العميل</div>
        <div class="step">2. الدفع</div>
        <div class="step">3. التأكيد</div>
      </div>
      <div class="order-product-info">
        <div class="order-product-emoji">${p.emoji}</div>
        <div class="order-product-details">
          <div class="name">${p.name}</div>
          <div class="price">${p.price} ريال</div>
        </div>
      </div>
      <div class="input-group"><label>الاسم الكامل *</label><input type="text" class="input" id="cust_name" placeholder="محمد عبدالله"></div>
      <div class="input-group"><label>رقم الجوال *</label><input type="tel" class="input" id="cust_phone" placeholder="05xxxxxxxx" dir="ltr"></div>`;
    // Pre-fill if customer is logged in
    if (typeof currentCustomer !== 'undefined' && currentCustomer) {
      body.innerHTML += `<div style="display:flex;align-items:center;gap:8px;padding:8px 12px;background:rgba(0,255,128,0.06);border:1px solid rgba(0,255,128,0.2);border-radius:var(--radius-sm);font-size:12px;color:#00ff80">
        <span>✓</span> أنت مسجل دخول كـ <strong>${currentCustomer.name}</strong> — تم ملء البيانات تلقائياً
      </div>`;
      setTimeout(() => {
        const n = document.getElementById('cust_name');
        const ph = document.getElementById('cust_phone');
        if (n) n.value = currentCustomer.name;
        if (ph) ph.value = currentCustomer.phone;
      }, 10);
    }
    body.innerHTML += `
      <div>
        <div class="coupon-row">
          <input type="text" class="input" id="couponInput" placeholder="كود الخصم (اختياري)">
          <button class="btn btn-glass" onclick="applyCoupon()">تطبيق</button>
        </div>
        <div id="couponMsg" style="margin-top:6px;font-size:13px"></div>
      </div>
      <div id="orderSummary" style="background:rgba(124,0,204,0.08);border:1px solid var(--border-subtle);border-radius:var(--radius-sm);padding:14px">
        <div style="display:flex;justify-content:space-between;font-size:14px;margin-bottom:8px"><span style="color:var(--text-muted)">سعر المنتج:</span><span>${p.price} ريال</span></div>
        <div id="discountRow" style="display:none;justify-content:space-between;font-size:14px;margin-bottom:8px;color:#00ff80"><span>الخصم:</span><span id="discountAmt"></span></div>
        <div style="display:flex;justify-content:space-between;font-weight:700;font-size:16px;border-top:1px solid var(--border-subtle);padding-top:10px"><span>الإجمالي:</span><span id="finalTotal" style="color:var(--purple-bright)">${p.price} ريال</span></div>
      </div>
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button class="btn btn-outline" onclick="closeModal('checkoutModal')">إلغاء</button>
        <button class="btn btn-primary" onclick="checkoutNext()">التالي ←</button>
      </div>`;
  } else if (checkoutStep === 2) {
    const finalPrice = getFinalPrice();
    body.innerHTML = `
      <div class="checkout-steps">
        <div class="step done">✓ بيانات العميل</div>
        <div class="step active">2. الدفع</div>
        <div class="step">3. التأكيد</div>
      </div>
      <div style="font-size:15px;font-weight:600;margin-bottom:16px;color:var(--text-secondary)">يرجى تحويل المبلغ إلى الحساب البنكي التالي:</div>
      <div class="bank-info">
        <div class="bank-row"><label>اسم البنك</label><value>بنك الراجحي</value></div>
        <div class="bank-row"><label>رقم الحساب</label><value>469000010006086053450</value></div>
        <div class="bank-row"><label>رقم الآيبان</label><value>SA76 8000 0469 6080 1605 3450</value></div>
        <div class="bank-row"><label>اسم المستفيد</label><value>متجر Legacy الرقمي</value></div>
        <div class="bank-row" style="background:rgba(170,51,255,0.08);margin:-1px;border-radius:0 0 8px 8px"><label>المبلغ المطلوب</label><value style="color:var(--gold);font-size:18px">${finalPrice} ريال</value></div>
      </div>
      <div class="input-group" style="margin-top:16px">
        <label>رفع إيصال التحويل *</label>
        <div class="upload-area" id="uploadArea">
          <input type="file" accept="image/*,application/pdf" onchange="handleReceiptUpload(event)" id="receiptInput">
          <div class="upload-icon">📎</div>
          <div class="upload-text">اضغط لرفع الإيصال</div>
          <div class="upload-hint">صور بصيغة JPG, PNG, PDF مقبولة</div>
        </div>
        <div id="uploadPreview"></div>
      </div>
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:16px">
        <button class="btn btn-glass" onclick="checkoutStep=1;renderCheckout()">← رجوع</button>
        <button class="btn btn-primary" onclick="checkoutNext()">تأكيد الطلب ←</button>
      </div>`;
  } else if (checkoutStep === 3) {
    const order = currentOrderData;
    body.innerHTML = `
      <div class="order-success">
        <div class="success-icon">✓</div>
        <h2 style="margin-bottom:8px">تم استلام طلبك!</h2>
        <p style="color:var(--text-secondary);margin-bottom:20px">سيتم مراجعة الإيصال وتسليم المنتج خلال دقائق</p>
        <div class="order-number-box">
          <div style="font-size:12px;color:var(--text-muted);margin-bottom:6px">رقم طلبك</div>
          <div class="order-number">${order.num}</div>
        </div>
        <div style="text-align:right;background:rgba(124,0,204,0.08);border:1px solid var(--border-subtle);border-radius:12px;padding:16px;margin:16px 0">
          <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:14px"><span style="color:var(--text-muted)">المنتج:</span><span>${order.product}</span></div>
          <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:14px"><span style="color:var(--text-muted)">الاسم:</span><span>${order.name}</span></div>
          <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:14px"><span style="color:var(--text-muted)">الجوال:</span><span>${order.phone}</span></div>
          <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:700;border-top:1px solid var(--border-subtle);padding-top:10px"><span>المبلغ:</span><span style="color:var(--purple-bright)">${order.total} ريال</span></div>
        </div>
        <div class="badge" style="margin-bottom:16px">⏳ قيد المراجعة</div>
        <p style="font-size:13px;color:var(--text-muted)">احتفظ برقم طلبك لمتابعة حالة الطلب</p>
        <div style="display:flex;gap:10px;justify-content:center;margin-top:20px">
          <button class="btn btn-outline" onclick="closeModal('checkoutModal');showSection('tracker');document.getElementById('trackInput').value='${order.num}'">📦 تتبع الطلب</button>
          <button class="btn btn-primary" onclick="closeModal('checkoutModal')">إغلاق</button>
        </div>
      </div>`;
  }
}

function checkoutNext() {
  if (checkoutStep === 1) {
    const name = document.getElementById('cust_name')?.value?.trim();
    const phone = document.getElementById('cust_phone')?.value?.trim();
    if (!name || !phone) { toast('يرجى ملء الاسم ورقم الجوال', 'error'); return; }
    if (!/^05\d{8}$/.test(phone)) { toast('رقم الجوال غير صحيح (مثال: 05xxxxxxxx)', 'error'); return; }
    checkoutStep = 2;
    renderCheckout();
  } else if (checkoutStep === 2) {
    if (!receiptFile) { toast('يرجى رفع إيصال التحويل أولاً ✕', 'error'); return; }
    submitOrder();
  }
}

function getFinalPrice() {
  let price = currentProduct.price;
  if (appliedCoupon) {
    if (appliedCoupon.type === 'percent') price = Math.round(price * (1 - appliedCoupon.discount/100));
    else price = Math.max(0, price - appliedCoupon.discount);
  }
  return price;
}

function applyCoupon() {
  const code = document.getElementById('couponInput')?.value?.trim().toUpperCase();
  const c = DB.coupons.find(x => x.code === code && x.active);
  const msg = document.getElementById('couponMsg');
  if (!c) { msg.innerHTML = '<span style="color:var(--accent-pink)">✕ كود الخصم غير صالح</span>'; return; }
  appliedCoupon = c;
  const disc = c.type === 'percent' ? `${c.discount}%` : `${c.discount} ريال`;
  msg.innerHTML = `<span class="coupon-applied">✓ تم تطبيق خصم ${disc}</span>`;
  const finalPrice = getFinalPrice();
  const origPrice = currentProduct.price;
  const discAmt = origPrice - finalPrice;
  document.getElementById('discountRow').style.display = 'flex';
  document.getElementById('discountAmt').textContent = `-${discAmt} ريال`;
  document.getElementById('finalTotal').textContent = `${finalPrice} ريال`;
}

function handleReceiptUpload(e) {
  const f = e.target.files[0];
  if (!f) return;
  if (f.size > 5 * 1024 * 1024) { toast('حجم الملف كبير جداً (الحد الأقصى 5MB)', 'error'); return; }
  receiptFile = f;
  document.getElementById('uploadPreview').innerHTML = `<div class="upload-preview">✓ تم رفع الإيصال: ${f.name}</div>`;
  document.getElementById('uploadArea').style.borderColor = 'rgba(0,255,128,0.4)';
}

function submitOrder() {
  const name = document.querySelector('#checkoutBody #cust_name')?.value?.trim() || '';
  const phone = document.querySelector('#checkoutBody #cust_phone')?.value?.trim() || '';
  const orderNum = `LGY-${DB.nextOrderNum++}`;
  const finalPrice = getFinalPrice();
  const order = {
    id: Date.now(), num: orderNum, product: currentProduct.name, productId: currentProduct.id,
    name, phone, total: finalPrice, status: 'pending', receipt: receiptFile?.name || 'receipt.jpg',
    coupon: appliedCoupon?.code || null, date: new Date().toLocaleDateString('ar-SA'),
    time: new Date().toLocaleTimeString('ar-SA'),
  };
  DB.orders.unshift(order);
  const custEx = DB.customers.find(c => c.phone === phone);
  if (!custEx) DB.customers.push({ name, phone, orders: 1, total: finalPrice, date: order.date });
  else { custEx.orders++; custEx.total += finalPrice; }
  DB.notifications.unshift({ type:'order', msg:`طلب جديد #${orderNum} من ${name}`, time: order.time, read:false });
  currentOrderData = order;
  checkoutStep = 3;
  renderCheckout();
  updateOrderBadge();
  saveDB();
  toast('تم استلام طلبك بنجاح! 🎉', 'success');
  if (document.getElementById('admin-overlay').classList.contains('open')) {
    renderAdminPanel('dashboard');
  }
}

/* ==================== ORDER TRACKER ==================== */
function trackOrder() {
  const num = document.getElementById('trackInput').value.trim();
  const res = document.getElementById('trackerResult');
  if (!num) { res.innerHTML = '<p style="color:var(--accent-pink)">يرجى إدخال رقم الطلب</p>'; return; }
  const order = DB.orders.find(o => o.num === num);
  if (!order) {
    res.innerHTML = `<div class="glass-card" style="padding:24px;text-align:center"><div style="font-size:40px;margin-bottom:12px">🔍</div><p>لم يُعثر على طلب بهذا الرقم</p><p style="font-size:13px;color:var(--text-muted);margin-top:8px">تأكد من الرقم أو تواصل مع الدعم</p></div>`;
    return;
  }
  const steps = [
    { label:'استلام الطلب', desc:'تم استلام طلبك بنجاح', done:true, active:order.status==='pending' },
    { label:'مراجعة الدفع', desc:'جاري التحقق من إيصال التحويل', done:['verified','processing','delivered'].includes(order.status), active:order.status==='verified' },
    { label:'تجهيز المنتج', desc:'جاري تجهيز المنتج الرقمي', done:['processing','delivered'].includes(order.status), active:order.status==='processing' },
    { label:'تم التسليم', desc:'تم تسليم المنتج بنجاح', done:order.status==='delivered', active:false },
  ];
  const statusLabel = { pending:'⏳ قيد المراجعة', verified:'✓ تم التحقق', processing:'🔄 جاري التجهيز', delivered:'✅ تم التسليم', rejected:'✕ مرفوض' };
  res.innerHTML = `
    <div class="glass-card" style="padding:24px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;flex-wrap:wrap;gap:10px">
        <div><div style="font-size:12px;color:var(--text-muted)">رقم الطلب</div><div class="order-number" style="font-size:18px">${order.num}</div></div>
        <span class="badge ${order.status==='delivered'?'badge-green':order.status==='rejected'?'badge-red':''}">${statusLabel[order.status]||order.status}</span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:20px;font-size:14px">
        <div style="color:var(--text-muted)">المنتج: <span style="color:var(--text-primary)">${order.product}</span></div>
        <div style="color:var(--text-muted)">الإجمالي: <span style="color:var(--purple-bright);font-weight:700">${order.total} ريال</span></div>
        <div style="color:var(--text-muted)">العميل: <span style="color:var(--text-primary)">${order.name}</span></div>
        <div style="color:var(--text-muted)">التاريخ: <span style="color:var(--text-primary)">${order.date}</span></div>
      </div>
      <div class="tracker-steps">
        ${steps.map((s,i) => `
          <div class="tracker-step">
            <div class="tracker-step-indicator">
              <div class="tracker-dot ${s.done?'done':s.active?'active':''}">${s.done?'✓':i+1}</div>
              ${i < steps.length-1 ? `<div class="tracker-line ${s.done?'done':''}"></div>` : ''}
            </div>
            <div class="tracker-info">
              <h4 style="${s.active?'color:var(--purple-bright)':''}">${s.label}</h4>
              <p>${s.desc}</p>
            </div>
          </div>`).join('')}
      </div>
    </div>`;
}

/* ==================== SEARCH ==================== */
function handleSearch(q) {
  const query = q.toLowerCase().trim();
  if (!query) { renderProducts('store'); return; }
  const grid = document.getElementById('storeGrid');
  const results = DB.products.filter(p => p.active && (p.name.toLowerCase().includes(query) || p.desc.toLowerCase().includes(query) || p.cat.toLowerCase().includes(query)));
  grid.innerHTML = results.length ? results.map(productCard).join('') : '<div style="grid-column:1/-1;text-align:center;padding:60px;color:var(--text-muted)">لا توجد نتائج للبحث</div>';
  if (q) showSection('store');
}

/* ==================== MODAL UTILS ==================== */
function openModal(id) { document.getElementById(id).classList.add('open'); document.body.style.overflow='hidden'; }
function closeModal(id) { document.getElementById(id).classList.remove('open'); document.body.style.overflow=''; }
document.querySelectorAll('.modal-overlay').forEach(m => m.addEventListener('click', e => { if (e.target === m) closeModal(m.id); }));

/* ==================== TOAST ==================== */
function toast(msg, type='success') {
  const c = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `<span>${type==='success'?'✓':'✕'}</span> ${msg}`;
  c.appendChild(t);
  setTimeout(() => { t.style.opacity='0'; t.style.transform='translateX(-100%)'; t.style.transition='all 0.3s'; setTimeout(() => t.remove(), 300); }, 3500);
}

/* ==================== CHAT ==================== */
const chatReplies = [
  'مرحباً! كيف يمكنني مساعدتك؟ 😊',
  'شكراً لتواصلك مع Legacy! سنرد عليك في أسرع وقت.',
  'يمكنك تتبع طلبك من قسم "تتبع الطلب" في القائمة.',
  'جميع منتجاتنا أصلية ومضمونة 100%',
  'للمزيد من المساعدة، يمكنك التواصل عبر واتساب.',
  'هل تريد معرفة المزيد عن منتج معين؟',
];
let chatIndex = 0;
function sendChatMsg() {
  const inp = document.getElementById('chatInputField');
  const msg = inp.value.trim();
  if (!msg) return;
  const container = document.getElementById('chatMessages');
  const time = new Date().toLocaleTimeString('ar-SA', {hour:'2-digit',minute:'2-digit'});
  container.innerHTML += `<div class="chat-msg user"><div class="chat-bubble">${msg}</div><div class="chat-time">${time}</div></div>`;
  inp.value = '';
  container.scrollTop = container.scrollHeight;
  setTimeout(() => {
    container.innerHTML += `<div class="chat-msg bot"><div class="chat-bubble">${chatReplies[chatIndex % chatReplies.length]}</div><div class="chat-time">${time}</div></div>`;
    chatIndex++;
    container.scrollTop = container.scrollHeight;
  }, 1000);
}
function handleChatEnter(e) { if (e.key === 'Enter') sendChatMsg(); }

/* ==================== ADMIN ==================== */
function showAdminLogin() { openModal('adminLogin'); }
function doAdminLogin() {
  const u = document.getElementById('adminUser').value.trim();
  const p = document.getElementById('adminPass').value;
  if (u === '0569529224' && p === 'Pm,r3&aTu_PXMz+') {
    closeModal('adminLogin');
    document.getElementById('admin-overlay').classList.add('open');
    document.body.style.overflow = 'hidden';
    renderAdminPanel('dashboard');
    toast('مرحباً بك في لوحة التحكم 👑', 'success');
  } else {
    toast('رقم الهاتف أو كلمة المرور غير صحيحة', 'error');
  }
}
function exitAdmin() {
  document.getElementById('admin-overlay').classList.remove('open');
  document.body.style.overflow = '';
}

function adminNav(el, panel) {
  document.querySelectorAll('.admin-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('#adminNav .admin-nav-item').forEach(n => n.classList.remove('active'));
  const panelEl = document.getElementById('admin-' + panel);
  if (panelEl) panelEl.classList.add('active');
  if (el) el.classList.add('active');
  const titles = {dashboard:'لوحة الإحصاء','products-mgmt':'إدارة المنتجات','orders-mgmt':'الطلبات','customers-mgmt':'العملاء','coupons-mgmt':'الكوبونات','notifications-mgmt':'الإشعارات','banners-mgmt':'إدارة البانرات','sections-mgmt':'إدارة الأقسام','code-editor':'محرر الكود الحي','branding-mgmt':'الهوية البصرية'};
  document.getElementById('adminPageTitle').textContent = titles[panel] || '';
  renderAdminPanel(panel);
}
function switchAdminPanel(panel) {
  const el = document.querySelector('#adminNav [data-panel="' + panel + '"]');
  adminNav(el, panel);
}

function renderAdminPanel(panel) {
  if (!panel || panel === 'dashboard') {
    renderDashSummary(); renderRevenueChart(); renderQuickSummary();
    renderDashOrders(); renderDashNotifs(); updateOrderBadge();
  } else if (panel === 'products-mgmt')    renderAdminProducts();
  else if (panel === 'orders-mgmt')        { renderAdminOrders(); updateOrderBadge(); }
  else if (panel === 'customers-mgmt')     renderAdminCustomers();
  else if (panel === 'coupons-mgmt')       renderAdminCoupons();
  else if (panel === 'notifications-mgmt') renderAdminNotifications();
  else if (panel === 'banners-mgmt')       renderBannersAdmin();
  else if (panel === 'sections-mgmt')      renderSectionsAdmin();
  else if (panel === 'code-editor') {
    setTimeout(() => {
      const field = document.getElementById('codeEditorField');
      if (field && appliedCustomCSS) field.value = appliedCustomCSS;
    }, 50);
  }
  else if (panel === 'branding-mgmt') {
    const prev = document.getElementById('currentLogoPreview');
    if (prev) {
      if (currentLogoDataUrl) prev.innerHTML = `<img src="${currentLogoDataUrl}" class="logo-preview-img">`;
      else { const logo = document.querySelector('.logo'); prev.innerHTML = `<span style="font-family:var(--font-display);font-size:24px;font-weight:900;color:var(--purple-bright)">${logo ? logo.textContent : 'LEGACY'}</span>`; }
    }
  }
}

/* renderDashboard merged into renderAdminPanel */

function statusAr(s) {
  return {pending:'قيد المراجعة',verified:'تم التحقق',processing:'جاري التجهيز',delivered:'تم التسليم',rejected:'مرفوض'}[s]||s;
}

function renderAdminProducts() {
  const t = document.getElementById('adminProductsTable');
  const section = document.getElementById('admin-products-mgmt');
  // Add search bar if not exists
  let searchBar = document.getElementById('productsSearchBar');
  if (!searchBar && section) {
    const header = section.querySelector('.admin-section-header');
    if (header) {
      searchBar = document.createElement('input');
      searchBar.id = 'productsSearchBar';
      searchBar.type = 'text';
      searchBar.className = 'input';
      searchBar.placeholder = 'بحث في المنتجات...';
      searchBar.style.cssText = 'width:200px;margin-right:auto;font-size:13px;height:36px;padding:8px 12px';
      searchBar.oninput = () => filterProductsTable(searchBar.value);
      header.appendChild(searchBar);
    }
  }
  t.innerHTML = `<thead><tr><th>المنتج</th><th>الفئة</th><th>السعر</th><th>المخزون</th><th>المبيعات</th><th>مميز</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>` +
    DB.products.map(p => `<tr>
      <td><span style="font-size:20px">${p.emoji}</span> ${p.name}</td>
      <td><span class="badge">${p.cat}</span></td>
      <td style="color:var(--purple-bright);font-weight:700">${p.price} ر${p.oldPrice?`<span style="color:var(--text-muted);font-size:11px;text-decoration:line-through;margin-right:4px">${p.oldPrice}</span>`:''}</td>
      <td>${p.stock}</td>
      <td>${p.sold}</td>
      <td>${p.featured?'<span class="badge badge-gold">⭐</span>':'—'}</td>
      <td><span class="badge ${p.active?'badge-green':'badge-red'}">${p.active?'نشط':'مخفي'}</span></td>
      <td><div class="actions">
        <button class="btn btn-glass btn-sm" onclick="editProduct(${p.id})" title="تعديل">✏️</button>
        <button class="btn btn-danger btn-sm" onclick="deleteProduct(${p.id})" title="حذف">🗑️</button>
      </div></td>
    </tr>`).join('') + '</tbody>';
}

function renderAdminOrders() {
  const t = document.getElementById('adminOrdersTable');
  const section = document.getElementById('admin-orders-mgmt');
  // Add search bar if not exists
  let searchBar = document.getElementById('ordersSearchBar');
  if (!searchBar && section) {
    const header = section.querySelector('.admin-section-header');
    if (header) {
      searchBar = document.createElement('input');
      searchBar.id = 'ordersSearchBar';
      searchBar.type = 'text';
      searchBar.className = 'input';
      searchBar.placeholder = 'بحث في الطلبات...';
      searchBar.style.cssText = 'width:220px;margin-right:auto;font-size:13px;height:36px;padding:8px 12px';
      searchBar.oninput = () => filterOrdersTable(searchBar.value);
      header.appendChild(searchBar);
    }
  }
  t.innerHTML = `<thead><tr><th>رقم الطلب</th><th>المنتج</th><th>العميل</th><th>الجوال</th><th>المبلغ</th><th>الحالة</th><th>التاريخ</th><th>إجراءات</th></tr></thead><tbody>` +
    (DB.orders.length ? DB.orders.map(o => `<tr>
      <td style="font-family:monospace;color:var(--purple-bright)">${o.num}</td>
      <td>${o.product}</td>
      <td>${o.name}</td>
      <td dir="ltr" style="text-align:right">${o.phone}</td>
      <td style="font-weight:700">${o.total} ر</td>
      <td><span class="badge ${o.status==='delivered'?'badge-green':o.status==='rejected'?'badge-red':o.status==='processing'?'badge-blue':''}">${statusAr(o.status)}</span></td>
      <td style="font-size:12px;color:var(--text-muted)">${o.date||''}</td>
      <td><div class="actions">
        <button class="btn btn-success btn-sm" title="تسليم" onclick="updateOrderStatus('${o.id}','delivered')">✓</button>
        <button class="btn btn-primary btn-sm" title="جاري التجهيز" onclick="updateOrderStatus('${o.id}','processing')">🔄</button>
        <button class="btn btn-danger btn-sm" title="رفض" onclick="updateOrderStatus('${o.id}','rejected')">✕</button>
        <button class="btn btn-glass btn-sm" title="إرسال التسليم" onclick="openDeliveryModal('${o.id}')">📦</button>
        <button class="btn btn-glass btn-sm" title="تفاصيل" onclick="viewOrderDetail('${o.id}')">👁</button>
      </div></td>
    </tr>`).join('') : '<tr><td colspan="8" style="text-align:center;padding:30px;color:var(--text-muted)">لا توجد طلبات بعد</td></tr>') + '</tbody>';
}

function renderAdminCustomers() {
  const t = document.getElementById('adminCustomersTable');
  const section = document.getElementById('admin-customers-mgmt');
  let searchBar = document.getElementById('customersSearchBar');
  if (!searchBar && section) {
    const header = section.querySelector('.admin-section-header');
    if (header) {
      searchBar = document.createElement('input');
      searchBar.id = 'customersSearchBar';
      searchBar.type = 'text';
      searchBar.className = 'input';
      searchBar.placeholder = 'بحث في العملاء...';
      searchBar.style.cssText = 'width:200px;margin-right:auto;font-size:13px;height:36px;padding:8px 12px';
      searchBar.oninput = () => filterCustomersTable(searchBar.value);
      header.appendChild(searchBar);
    }
  }
  t.innerHTML = `<thead><tr><th>الاسم</th><th>الجوال</th><th>الطلبات</th><th>الإجمالي</th><th>تاريخ التسجيل</th><th>إجراءات</th></tr></thead><tbody>` +
    (DB.customers.length ? DB.customers.map(c => `<tr>
      <td style="font-weight:600">${c.name}</td>
      <td dir="ltr" style="text-align:right">${c.phone}</td>
      <td><span class="badge">${c.orders} طلب</span></td>
      <td style="color:var(--purple-bright);font-weight:700">${c.total} ر</td>
      <td style="font-size:12px;color:var(--text-muted)">${c.date}</td>
      <td><button class="btn btn-glass btn-sm" onclick="window.open('https://wa.me/966'+('${c.phone}'.replace(/^0/,''))+'?text=مرحباً ${c.name}','_blank')">📱</button></td>
    </tr>`).join('') : '<tr><td colspan="6" style="text-align:center;padding:30px;color:var(--text-muted)">لا يوجد عملاء بعد</td></tr>') + '</tbody>';
}

function renderAdminCoupons() {
  const t = document.getElementById('adminCouponsTable');
  t.innerHTML = `<thead><tr><th>الكود</th><th>الخصم</th><th>النوع</th><th>مرات الاستخدام</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>` +
    DB.coupons.map((c,i) => `<tr>
      <td style="font-family:monospace;font-weight:700;color:var(--gold)">${c.code}</td>
      <td style="color:var(--purple-bright);font-weight:700">${c.discount}${c.type==='percent'?'%':' ريال'}</td>
      <td>${c.type==='percent'?'نسبة':'مبلغ ثابت'}</td>
      <td>${c.used}</td>
      <td><span class="badge ${c.active?'badge-green':'badge-red'}" style="cursor:pointer" onclick="toggleCoupon(${i})">${c.active?'نشط':'موقف'}</span></td>
      <td><button class="btn btn-danger btn-sm" onclick="deleteCoupon(${i})">🗑️</button></td>
    </tr>`).join('') + '</tbody>';
}
function toggleCoupon(i) {
  DB.coupons[i].active = !DB.coupons[i].active;
  renderAdminCoupons();
  saveDB();
  toast(DB.coupons[i].active ? 'تم تفعيل الكوبون' : 'تم إيقاف الكوبون', 'success');
}
function deleteCoupon(i) {
  if (!confirm('حذف هذا الكوبون؟')) return;
  DB.coupons.splice(i, 1);
  renderAdminCoupons();
  saveDB();
  toast('تم حذف الكوبون', 'error');
}

function renderAdminNotifications() {
  const el = document.getElementById('adminNotifs');
  if (DB.notifications.length) {
    // Add clear all button
    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:1px solid var(--border-subtle)">
        <div style="font-size:13px;color:var(--text-muted)">${DB.notifications.length} إشعار</div>
        <button class="btn btn-glass btn-sm" onclick="clearAllNotifs()">🗑️ مسح الكل</button>
      </div>` +
      DB.notifications.map((n,i) => `
        <div style="display:flex;gap:12px;align-items:flex-start;padding:14px 16px;border-bottom:1px solid var(--border-subtle);background:${n.read?'transparent':'rgba(124,0,204,0.05)'}">
          <span style="font-size:20px">${n.type==='order'?'🛍️':'🔔'}</span>
          <div style="flex:1">
            <div style="font-size:14px">${n.msg}</div>
            <div style="font-size:11px;color:var(--text-muted);margin-top:3px">${n.time}</div>
          </div>
          <button class="btn btn-glass btn-sm" onclick="markNotifRead(${i})" style="font-size:10px;padding:4px 8px">${n.read?'✓ مقروء':'قراءة'}</button>
        </div>`).join('');
  } else {
    el.innerHTML = '<p style="text-align:center;padding:40px;color:var(--text-muted)">لا توجد إشعارات</p>';
  }
}
function markNotifRead(i) {
  DB.notifications[i].read = true;
  renderAdminNotifications();
  renderDashNotifs();
  saveDB();
}
function clearAllNotifs() {
  if (!confirm('مسح جميع الإشعارات؟')) return;
  DB.notifications = [];
  renderAdminNotifications();
  renderDashNotifs();
  updateOrderBadge();
  saveDB();
  toast('تم مسح جميع الإشعارات', 'success');
}

function updateOrderStatus(id, status) {
  const o = DB.orders.find(x => x.id == id);
  if (!o) return;
  o.status = status;
  DB.notifications.unshift({ type:'status', msg:`تم تحديث طلب ${o.num} إلى: ${statusAr(status)}`, time:new Date().toLocaleTimeString('ar-SA'), read:false });
  renderAdminOrders();
  renderDashNotifs && renderDashNotifs();
  updateOrderBadge();
  saveDB();
  toast(`تم تحديث حالة الطلب إلى: ${statusAr(status)}`, 'success');
}

function viewReceipt(name) {
  toast(`الإيصال: ${name} — في نظام حقيقي سيتم عرض صورة الإيصال هنا`, 'success');
}

function viewOrderDetail(id) {
  const o = DB.orders.find(x => x.id == id);
  if (!o) return;
  const p = DB.products.find(x => x.id === o.productId);
  document.getElementById('orderDetailBody').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:14px">
      <div class="order-number-box"><div class="order-number">${o.num}</div></div>
      ${[['المنتج',o.product],['العميل',o.name],['الجوال',`<span dir="ltr">${o.phone}</span>`],['المبلغ',o.total+' ريال'],['التاريخ',o.date+' '+o.time],['الكوبون',o.coupon||'لا يوجد'],['الحالة',statusAr(o.status)]].map(([k,v])=>`
        <div class="bank-row"><label>${k}</label><value>${v}</value></div>`).join('')}
      ${o.deliveryContent ? `<div style="margin-top:8px;padding:12px;background:rgba(0,255,128,0.05);border:1px solid rgba(0,255,128,0.2);border-radius:var(--radius-sm)">
        <div style="font-size:12px;color:#00ff80;margin-bottom:8px">✓ محتوى التسليم المُرسل:</div>
        <div style="font-family:monospace;font-size:13px;white-space:pre-wrap">${o.deliveryContent}</div>
      </div>` : ''}
      <div style="display:flex;gap:10px;margin-top:10px;flex-wrap:wrap">
        <button class="btn btn-success btn-sm" onclick="updateOrderStatus('${o.id}','delivered');closeModal('orderDetailModal')">✓ تسليم</button>
        <button class="btn btn-primary btn-sm" onclick="updateOrderStatus('${o.id}','processing');closeModal('orderDetailModal')">🔄 تجهيز</button>
        <button class="btn btn-glass btn-sm" onclick="closeModal('orderDetailModal');openDeliveryModal('${o.id}')">📦 إرسال المحتوى</button>
        <button class="btn btn-danger btn-sm" onclick="updateOrderStatus('${o.id}','rejected');closeModal('orderDetailModal')">✕ رفض</button>
      </div>
    </div>`;
  openModal('orderDetailModal');
}

function toggleProductActive(id) {
  const p = DB.products.find(x => x.id === id);
  if (!p) return;
  p.active = !p.active;
  renderAdminProducts();
  renderProducts('home');
  renderProducts('store');
  saveDB();
  toast(p.active ? `تم تفعيل "${p.name}"` : `تم إخفاء "${p.name}"`, 'success');
}

function openAddProduct() {
  editingProductId = null;
  if (typeof pendingProductImage !== 'undefined') pendingProductImage = '';
  document.getElementById('addProductTitle').textContent = 'إضافة منتج جديد';
  ['p_name','p_price','p_old_price','p_emoji','p_stock','p_desc','p_delivery'].forEach(id => { const el=document.getElementById(id); if(el) el.value=''; });
  document.getElementById('p_cat').value = 'Roblox';
  document.getElementById('p_featured').value = '0';
  document.getElementById('p_active').value = '1';
  const imgPrev = document.getElementById('productImgPreview'); if(imgPrev) imgPrev.innerHTML='';
  const imgArea = document.getElementById('productImageUploadArea'); if(imgArea) imgArea.style.borderColor='';
  openModal('addProductModal');
}

function editProduct(id) {
  const p = DB.products.find(x => x.id === id);
  if (!p) return;
  editingProductId = id;
  if (typeof pendingProductImage !== 'undefined') pendingProductImage = '';
  document.getElementById('addProductTitle').textContent = 'تعديل المنتج';
  document.getElementById('p_name').value = p.name;
  document.getElementById('p_cat').value = p.cat;
  document.getElementById('p_price').value = p.price;
  document.getElementById('p_old_price').value = p.oldPrice || '';
  document.getElementById('p_emoji').value = p.emoji;
  document.getElementById('p_stock').value = p.stock;
  document.getElementById('p_desc').value = p.desc;
  document.getElementById('p_delivery').value = p.delivery;
  document.getElementById('p_featured').value = p.featured ? '1' : '0';
  document.getElementById('p_active').value = p.active ? '1' : '0';
  const imgPrev = document.getElementById('productImgPreview');
  if (imgPrev) imgPrev.innerHTML = p.image ? `<img src="${p.image}" style="max-height:120px;border-radius:8px;margin-top:6px">` : '';
  openModal('addProductModal');
}

function deleteProduct(id) {
  if (!confirm('هل أنت متأكد من حذف هذا المنتج؟')) return;
  DB.products = DB.products.filter(p => p.id !== id);
  renderAdminProducts();
  renderProducts('home');
  renderProducts('store');
  renderSlider();
  renderCategories();
  saveDB();
  toast('تم حذف المنتج', 'error');
}

function addCoupon() {
  document.getElementById('new_coup_code').value = '';
  document.getElementById('new_coup_disc').value = '';
  document.getElementById('new_coup_type').value = 'percent';
  openModal('addCouponModal');
}
function saveNewCoupon() {
  const code = document.getElementById('new_coup_code').value.trim().toUpperCase();
  const discount = parseFloat(document.getElementById('new_coup_disc').value);
  const type = document.getElementById('new_coup_type').value;
  if (!code || !discount) { toast('يرجى ملء جميع الحقول', 'error'); return; }
  if (DB.coupons.find(c => c.code === code)) { toast('الكود موجود مسبقاً', 'error'); return; }
  DB.coupons.push({ code, discount, type, used: 0, active: true });
  closeModal('addCouponModal');
  renderAdminCoupons();
  saveDB();
  toast('تم إضافة الكوبون ✓', 'success');
}

/* ==================== BANNERS ==================== */
let DB_banners = [
  { id:1, title:'شاهد واستمتع مع Legacy', desc:'جميع المنتجات الرقمية في مكان واحد', btn:'تسوق الآن', color1:'#1a0533', color2:'#4a0080', img:'' },
  { id:2, title:'أكواد رقمية فورية ⚡', desc:'Steam · PlayStation · Netflix · Spotify وأكثر', btn:'اكتشف الآن', color1:'#000d1a', color2:'#003366', img:'' },
];
let bannerIndex = 0;
let editingBannerId = null;
let pendingBannerImage = '';

function renderBanners() {
  const track = document.getElementById('bannerTrack');
  const dots = document.getElementById('bannerDots');
  if (!track) return;
  const active = DB_banners.filter(b => b);
  if (!active.length) { track.innerHTML = ''; if(dots) dots.innerHTML=''; return; }
  track.innerHTML = active.map((b,i) => `
    <div class="banner-slide" style="background:linear-gradient(135deg,${b.color1},${b.color2})">
      ${b.img ? `<img src="${b.img}" alt="">` : ''}
      <div class="banner-slide-body">
        <h2>${b.title}</h2>
        <p>${b.desc}</p>
        <button class="btn btn-primary" onclick="showSection('store')">${b.btn}</button>
      </div>
    </div>`).join('');
  if (dots) dots.innerHTML = active.map((_,i) => `<div class="banner-dot ${i===0?'active':''}" onclick="goBanner(${i})"></div>`).join('');
  bannerIndex = 0;
  updateBannerPos();
}

function updateBannerPos() {
  const track = document.getElementById('bannerTrack');
  if (track) track.style.transform = `translateX(${bannerIndex * 100}%)`;
  document.querySelectorAll('.banner-dot').forEach((d,i) => d.classList.toggle('active', i === bannerIndex));
}
function bannerMove(dir) {
  bannerIndex = (bannerIndex - dir + DB_banners.length) % DB_banners.length;
  updateBannerPos();
}
function goBanner(i) { bannerIndex = i; updateBannerPos(); }

// Auto-slide
setInterval(() => { if(DB_banners.length) bannerMove(-1); }, 5000);

function openAddBanner(id) {
  editingBannerId = id || null;
  pendingBannerImage = '';
  const b = id ? DB_banners.find(x=>x.id===id) : null;
  document.getElementById('addBannerTitle').textContent = id ? 'تعديل البانر' : 'إضافة بانر جديد';
  document.getElementById('b_title').value = b ? b.title : '';
  document.getElementById('b_desc').value = b ? b.desc : '';
  document.getElementById('b_btn').value = b ? b.btn : 'تسوق الآن';
  document.getElementById('b_color1').value = b ? b.color1 : '#1a0533';
  document.getElementById('b_color2').value = b ? b.color2 : '#4a0080';
  document.getElementById('bannerImgPreview').innerHTML = b && b.img ? `<img src="${b.img}" style="max-height:80px;border-radius:8px">` : '';
  openModal('addBannerModal');
}

function handleBannerImageUpload(e) {
  const f = e.target.files[0]; if (!f) return;
  const reader = new FileReader();
  reader.onload = function(ev) {
    pendingBannerImage = ev.target.result;
    document.getElementById('bannerImgPreview').innerHTML = `<img src="${ev.target.result}" style="max-height:80px;border-radius:8px;margin-top:6px">`;
  };
  reader.readAsDataURL(f);
}

function saveBanner() {
  const title = document.getElementById('b_title').value.trim();
  if (!title) { toast('يرجى إدخال عنوان البانر', 'error'); return; }
  const data = {
    title, desc: document.getElementById('b_desc').value,
    btn: document.getElementById('b_btn').value || 'تسوق الآن',
    color1: document.getElementById('b_color1').value,
    color2: document.getElementById('b_color2').value,
    img: pendingBannerImage || (editingBannerId ? DB_banners.find(x=>x.id===editingBannerId)?.img : ''),
  };
  if (editingBannerId) {
    const idx = DB_banners.findIndex(x=>x.id===editingBannerId);
    DB_banners[idx] = { ...DB_banners[idx], ...data };
  } else {
    DB_banners.push({ id: Date.now(), ...data });
  }
  closeModal('addBannerModal');
  renderBanners();
  renderBannersAdmin();
  saveDB();
  toast('تم حفظ البانر ✓', 'success');
}

function deleteBanner(id) {
  if (!confirm('حذف هذا البانر؟')) return;
  DB_banners = DB_banners.filter(b => b.id !== id);
  renderBanners();
  renderBannersAdmin();
  saveDB();
  toast('تم حذف البانر', 'error');
}

function renderBannersAdmin() {
  const el = document.getElementById('bannersListAdmin');
  const prev = document.getElementById('adminBannerPreview');
  if (!el) return;
  el.innerHTML = DB_banners.length ? DB_banners.map((b,i) => `
    <div style="display:flex;align-items:center;gap:14px;padding:14px;border-bottom:1px solid var(--border-subtle)">
      <div style="width:60px;height:40px;border-radius:8px;background:linear-gradient(135deg,${b.color1},${b.color2});flex-shrink:0"></div>
      <div style="flex:1">
        <div style="font-weight:600;font-size:14px">${b.title}</div>
        <div style="font-size:12px;color:var(--text-muted)">${b.desc}</div>
      </div>
      <div style="display:flex;gap:6px">
        <button class="btn btn-glass btn-sm" onclick="openAddBanner(${b.id})">✏️</button>
        <button class="btn btn-danger btn-sm" onclick="deleteBanner(${b.id})">🗑️</button>
      </div>
    </div>`).join('') : '<p style="text-align:center;padding:30px;color:var(--text-muted)">لا توجد بانرات</p>';
  if (prev) {
    prev.innerHTML = DB_banners.map(b => `
      <div style="flex:0 0 100%;min-height:160px;background:linear-gradient(135deg,${b.color1},${b.color2});display:flex;align-items:center;padding:24px;border-radius:var(--radius);position:relative;overflow:hidden">
        ${b.img ? `<img src="${b.img}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.4">` : ''}
        <div style="position:relative;z-index:1">
          <div style="font-size:18px;font-weight:700;margin-bottom:6px">${b.title}</div>
          <div style="font-size:13px;color:rgba(255,255,255,0.7)">${b.desc}</div>
        </div>
      </div>`).join('');
    prev.style.display = 'flex';
    prev.style.gap = '12px';
    prev.style.overflow = 'hidden';
  }
}

/* ==================== CUSTOM SECTIONS ==================== */
let DB_sections = [...CATEGORIES.filter(c=>c.id!=='all')];
let editingSectionId = null;

let pendingSectionImage = '';

function openAddSection(id) {
  editingSectionId = id || null;
  const s = id ? DB_sections.find(x=>x.id===id) : null;
  document.getElementById('addSectionTitle').textContent = id ? 'تعديل القسم' : 'إضافة قسم جديد';
  document.getElementById('sec_name').value  = s ? s.name  : '';
  document.getElementById('sec_id').value    = s ? s.id    : '';
  document.getElementById('sec_icon').value  = s ? s.icon  : '📦';
  document.getElementById('sec_color').value = s ? (s.color || '#7c00cc') : '#7c00cc';
  pendingSectionImage = '';
  // Show existing image if any
  const prev = document.getElementById('sec_img_preview');
  const prevImg = document.getElementById('sec_img_preview_img');
  if (s && s.img) {
    prevImg.src = s.img;
    prev.style.display = 'block';
    pendingSectionImage = s.img;
  } else {
    prev.style.display = 'none';
    prevImg.src = '';
  }
  // Reset file input
  const fi = document.getElementById('sec_img_input');
  if (fi) fi.value = '';
  openModal('addSectionModal');
}

function handleSectionImageUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    pendingSectionImage = ev.target.result;
    const prev = document.getElementById('sec_img_preview');
    const prevImg = document.getElementById('sec_img_preview_img');
    prevImg.src = pendingSectionImage;
    prev.style.display = 'block';
  };
  reader.readAsDataURL(file);
}

function clearSectionImage() {
  pendingSectionImage = '';
  const prev = document.getElementById('sec_img_preview');
  const prevImg = document.getElementById('sec_img_preview_img');
  prev.style.display = 'none';
  prevImg.src = '';
  const fi = document.getElementById('sec_img_input');
  if (fi) fi.value = '';
}

function saveSection() {
  const name = document.getElementById('sec_name').value.trim();
  const id   = document.getElementById('sec_id').value.trim();
  if (!name || !id) { toast('يرجى ملء الاسم والمعرف', 'error'); return; }
  const existingImg = editingSectionId ? (DB_sections.find(x=>x.id===editingSectionId)?.img || '') : '';
  const data = {
    id, name,
    icon:  document.getElementById('sec_icon').value  || '📦',
    color: document.getElementById('sec_color').value,
    img:   pendingSectionImage || existingImg,
  };
  if (editingSectionId) {
    const idx = DB_sections.findIndex(x=>x.id===editingSectionId);
    DB_sections[idx] = data;
  } else {
    if (DB_sections.find(x=>x.id===id)) { toast('المعرف موجود بالفعل', 'error'); return; }
    DB_sections.push(data);
  }
  pendingSectionImage = '';
  closeModal('addSectionModal');
  renderSectionsAdmin();
  renderCategories();
  renderFilters();
  updateProductCategoryDropdown();
  saveDB();
  toast('تم حفظ القسم ✓', 'success');
}

function deleteSection(id) {
  if (!confirm('حذف هذا القسم؟ لن يتم حذف المنتجات.')) return;
  DB_sections = DB_sections.filter(s => s.id !== id);
  renderSectionsAdmin();
  renderCategories();
  renderFilters();
  updateProductCategoryDropdown();
  saveDB();
  toast('تم حذف القسم', 'error');
}

function renderSectionsAdmin() {
  const el = document.getElementById('sectionsListAdmin');
  const prev = document.getElementById('sectionsPreviewAdmin');
  if (!el) return;
  el.innerHTML = DB_sections.map(s => `
    <div style="display:flex;align-items:center;gap:14px;padding:12px;border-bottom:1px solid var(--border-subtle)">
      <div style="width:52px;height:52px;border-radius:10px;background:${s.img ? 'transparent' : (s.color||'var(--purple-deep)')};display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0;overflow:hidden;border:1px solid var(--border-subtle)">
        ${s.img ? `<img src="${s.img}" style="width:100%;height:100%;object-fit:cover;border-radius:10px">` : s.icon}
      </div>
      <div style="flex:1">
        <div style="font-weight:600">${s.name}</div>
        <div style="font-size:12px;color:var(--text-muted)" dir="ltr">${s.id} — ${DB.products.filter(p=>p.cat===s.id).length} منتج ${s.img ? '• 🖼️ صورة' : ''}</div>
      </div>
      <div style="display:flex;gap:6px">
        <button class="btn btn-glass btn-sm" onclick="openAddSection('${s.id}')">✏️</button>
        <button class="btn btn-danger btn-sm" onclick="deleteSection('${s.id}')">🗑️</button>
      </div>
    </div>`).join('') || '<p style="text-align:center;padding:30px;color:var(--text-muted)">لا توجد أقسام</p>';
  if (prev) {
    prev.innerHTML = DB_sections.map(s => `
      <div style="padding:20px 14px;text-align:center;background:var(--glass);border:1px solid var(--border-subtle);border-radius:var(--radius)">
        <div style="font-size:32px;margin-bottom:8px">${s.icon}</div>
        <div style="font-size:14px;font-weight:600">${s.name}</div>
        <div style="font-size:12px;color:var(--text-muted)">${DB.products.filter(p=>p.cat===s.id).length} منتج</div>
      </div>`).join('');
  }
}

function updateProductCategoryDropdown() {
  const sel = document.getElementById('p_cat');
  if (!sel) return;
  sel.innerHTML = DB_sections.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
}

/* ==================== CODE EDITOR ==================== */
let currentCodeTab = 'css';
let appliedCustomCSS = '';
let appliedCustomJS = '';
let customCSSEl = null;

const codeSnippets = {
  'theme-dark': `/* ثيم داكن احترافي */\n:root {\n  --bg-primary: #000000;\n  --bg-secondary: #050505;\n  --bg-card: #0a0a0a;\n  --purple-main: #8800ff;\n  --purple-bright: #bb44ff;\n}`,
  'theme-cyan': `/* ثيم سماوي */\n:root {\n  --purple-main: #0088cc;\n  --purple-bright: #00aaff;\n  --purple-glow: #44ccff;\n  --purple-deep: #001833;\n}`,
  'theme-gold': `/* ثيم ذهبي */\n:root {\n  --purple-main: #cc8800;\n  --purple-bright: #ffaa00;\n  --purple-glow: #ffcc44;\n  --purple-deep: #1a0f00;\n}`,
  'hero-3d': `/* تأثير 3D على الهيرو */\n.hero-orb {\n  transform-style: preserve-3d;\n  animation: orb-3d 8s linear infinite !important;\n}\n@keyframes orb-3d {\n  0% { transform: rotateY(0deg) rotateX(10deg); }\n  100% { transform: rotateY(360deg) rotateX(10deg); }\n}\n.hero-orb-inner { font-size: 80px !important; }`,
  'cards-glass': `/* بطاقات زجاجية */\n.product-card {\n  background: rgba(255,255,255,0.03) !important;\n  backdrop-filter: blur(30px) !important;\n  border: 1px solid rgba(255,255,255,0.1) !important;\n}\n.product-card:hover {\n  background: rgba(255,255,255,0.07) !important;\n  border-color: rgba(170,51,255,0.5) !important;\n}`,
  'neon-glow': `/* توهج نيون */\n.product-card:hover {\n  box-shadow: 0 0 30px var(--purple-main), 0 0 60px rgba(170,51,255,0.3) !important;\n}\n.btn-primary {\n  box-shadow: 0 0 20px var(--purple-main) !important;\n  text-shadow: 0 0 10px rgba(255,255,255,0.5);\n}\n.logo {\n  text-shadow: 0 0 20px var(--purple-bright);\n  animation: neon-flicker 3s infinite;\n}\n@keyframes neon-flicker {\n  0%,100% { opacity:1; }\n  92% { opacity:1; }\n  93% { opacity:0.4; }\n  94% { opacity:1; }\n}`,
};

function switchCodeTab(el, tab) {
  currentCodeTab = tab;
  document.querySelectorAll('.code-tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  const field = document.getElementById('codeEditorField');
  const wrapper = document.getElementById('codeEditorWrapper');
  if (tab === 'preview') {
    wrapper.innerHTML = `<div id="codePreviewArea" style="padding:20px;min-height:320px;background:rgba(0,0,0,0.3)"></div>`;
    runCode();
  } else {
    if (!document.getElementById('codeEditorField')) {
      wrapper.innerHTML = `<textarea class="code-textarea" id="codeEditorField" placeholder="اكتب الكود هنا..."></textarea>`;
    }
  }
}

function loadCodeSnippet(key) {
  switchCodeTab(document.querySelector('.code-tab'), 'css');
  document.querySelectorAll('.code-tab').forEach((t,i) => t.classList.toggle('active', i===0));
  currentCodeTab = 'css';
  document.getElementById('codeEditorField').value = codeSnippets[key] || '';
  document.getElementById('codeStatus').textContent = `تم تحميل: ${key}`;
}

function runCode() {
  const field = document.getElementById('codeEditorField');
  const previewArea = document.getElementById('codePreviewArea');
  const code = field ? field.value.trim() : '';
  document.getElementById('codeStatus').textContent = '⏳ جاري المعاينة...';
  
  if (currentCodeTab === 'css') {
    // Apply CSS temporarily
    let previewStyle = document.getElementById('__previewStyle');
    if (!previewStyle) {
      previewStyle = document.createElement('style');
      previewStyle.id = '__previewStyle';
      document.head.appendChild(previewStyle);
    }
    previewStyle.textContent = code;
    document.getElementById('codeStatus').textContent = '✓ تم تطبيق CSS للمعاينة — اضغط "تطبيق" للحفظ';
    toast('تم تطبيق CSS للمعاينة 👁️', 'success');
  } else if (currentCodeTab === 'js') {
    try {
      // eslint-disable-next-line no-new-func
      new Function(code)();
      document.getElementById('codeStatus').textContent = '✓ تم تنفيذ JavaScript';
      toast('تم تنفيذ الكود ✓', 'success');
    } catch(e) {
      document.getElementById('codeStatus').textContent = '✕ خطأ: ' + e.message;
      toast('خطأ في الكود: ' + e.message, 'error');
    }
  } else if (currentCodeTab === 'html') {
    if (previewArea) {
      previewArea.innerHTML = code;
      document.getElementById('codeStatus').textContent = '✓ معاينة HTML';
    }
  } else if (currentCodeTab === 'preview') {
    if (previewArea) {
      previewArea.innerHTML = `<div style="padding:20px;font-size:14px;color:var(--text-secondary)">المتجر يعمل في الخلفية. اخرج من لوحة التحكم لترى التغييرات.</div>`;
    }
  }
}

function applyCode() {
  const field = document.getElementById('codeEditorField');
  const code = field ? field.value.trim() : '';
  if (!code) return;
  
  if (currentCodeTab === 'css') {
    if (!customCSSEl) {
      customCSSEl = document.createElement('style');
      customCSSEl.id = '__customCSS';
      document.head.appendChild(customCSSEl);
    }
    customCSSEl.textContent = code;
    appliedCustomCSS = code;
    // Remove preview style
    const prev = document.getElementById('__previewStyle');
    if (prev) prev.remove();
    document.getElementById('codeStatus').textContent = '✓ تم حفظ CSS وتطبيقه على المتجر!';
    toast('✓ تم تطبيق CSS على المتجر!', 'success');
  } else if (currentCodeTab === 'js') {
    try {
      // eslint-disable-next-line no-new-func
      new Function(code)();
      appliedCustomJS = code;
      document.getElementById('codeStatus').textContent = '✓ تم تطبيق JS على المتجر!';
      toast('✓ تم تطبيق JavaScript على المتجر!', 'success');
    } catch(e) {
      document.getElementById('codeStatus').textContent = '✕ خطأ: ' + e.message;
      toast('خطأ: ' + e.message, 'error');
    }
  } else if (currentCodeTab === 'html') {
    const heroContent = document.querySelector('.hero-content');
    if (heroContent) { heroContent.innerHTML = code; }
    document.getElementById('codeStatus').textContent = '✓ تم تطبيق HTML!';
    toast('✓ تم تطبيق HTML!', 'success');
  }
}

function resetCode() {
  const el = document.getElementById('codeEditorField');
  if (el) el.value = '';
  const prev = document.getElementById('__previewStyle');
  if (prev) prev.remove();
  document.getElementById('codeStatus').textContent = 'تم إعادة التعيين';
  toast('تمت إعادة التعيين', 'success');
}

/* ==================== BRANDING ==================== */
const defaultColors = { primary:'#7c00cc', bright:'#aa33ff', glow:'#cc66ff', accent:'#00d4ff', bg:'#030308', text:'#f0e8ff' };
let tempColors = {...defaultColors};

function previewColor(type, val) {
  tempColors[type] = val;
  const i = {primary:1,bright:2,glow:3,accent:4,bg:5,text:6}[type];
  const box = document.getElementById('colorPreview'+i);
  if (box) box.style.background = val;
}

function applyColors() {
  const root = document.documentElement;
  root.style.setProperty('--purple-main', tempColors.primary);
  root.style.setProperty('--purple-bright', tempColors.bright);
  root.style.setProperty('--purple-glow', tempColors.glow);
  root.style.setProperty('--accent-cyan', tempColors.accent);
  root.style.setProperty('--bg-primary', tempColors.bg);
  root.style.setProperty('--text-primary', tempColors.text);
  // Derived
  root.style.setProperty('--purple-mid', tempColors.primary + '99');
  root.style.setProperty('--border-subtle', tempColors.primary + '33');
  root.style.setProperty('--border-mid', tempColors.primary + '66');
  root.style.setProperty('--border-bright', tempColors.bright + '99');
  root.style.setProperty('--shadow-purple', `0 0 30px ${tempColors.primary}66`);
  // Save colors
  try { localStorage.setItem('legacy_colors', JSON.stringify(tempColors)); } catch(e) {}
  toast('✓ تم تطبيق الألوان!', 'success');
}

function resetColors() {
  tempColors = {...defaultColors};
  document.getElementById('colorPrimary').value = defaultColors.primary;
  document.getElementById('colorBright').value = defaultColors.bright;
  document.getElementById('colorGlow').value = defaultColors.glow;
  document.getElementById('colorAccent').value = defaultColors.accent;
  document.getElementById('colorBg').value = defaultColors.bg;
  document.getElementById('colorText').value = defaultColors.text;
  [1,2,3,4,5,6].forEach((n,i) => {
    const k = ['primary','bright','glow','accent','bg','text'][i];
    const box = document.getElementById('colorPreview'+n);
    if (box) box.style.background = defaultColors[k];
  });
  const root = document.documentElement;
  Object.keys(defaultColors).forEach(k => {
    const vars = {primary:'--purple-main',bright:'--purple-bright',glow:'--purple-glow',accent:'--accent-cyan',bg:'--bg-primary',text:'--text-primary'};
    root.style.removeProperty(vars[k]);
  });
  toast('تم استعادة الألوان الافتراضية', 'success');
}

const themes = {
  purple: { primary:'#7c00cc', bright:'#aa33ff', glow:'#cc66ff', accent:'#00d4ff', bg:'#030308', text:'#f0e8ff' },
  cyan:   { primary:'#0088cc', bright:'#00aaff', glow:'#44ccff', accent:'#aa33ff', bg:'#000c14', text:'#e8f8ff' },
  gold:   { primary:'#cc8800', bright:'#ffaa00', glow:'#ffcc44', accent:'#ff6600', bg:'#0d0800', text:'#fff8e0' },
  red:    { primary:'#cc0033', bright:'#ff0055', glow:'#ff4477', accent:'#ffaa00', bg:'#0d0003', text:'#ffe0e8' },
  green:  { primary:'#008833', bright:'#00cc44', glow:'#44ff77', accent:'#00aaff', bg:'#000d04', text:'#e0ffe8' },
};

function applyTheme(name) {
  const t = themes[name];
  if (!t) return;
  tempColors = {...t};
  document.getElementById('colorPrimary').value = t.primary;
  document.getElementById('colorBright').value = t.bright;
  document.getElementById('colorGlow').value = t.glow;
  document.getElementById('colorAccent').value = t.accent;
  document.getElementById('colorBg').value = t.bg;
  document.getElementById('colorText').value = t.text;
  [1,2,3,4,5,6].forEach((n,i) => {
    const k = ['primary','bright','glow','accent','bg','text'][i];
    const box = document.getElementById('colorPreview'+n);
    if (box) box.style.background = t[k];
  });
  applyColors();
  toast(`✓ تم تطبيق الثيم: ${name}`, 'success');
}

let currentLogoDataUrl = '';
function handleLogoUpload(e) {
  const f = e.target.files[0]; if (!f) return;
  const reader = new FileReader();
  reader.onload = function(ev) {
    currentLogoDataUrl = ev.target.result;
    document.getElementById('currentLogoPreview').innerHTML = `<img src="${ev.target.result}" class="logo-preview-img" alt="شعار">`;
    // Apply to header logo
    const logoEl = document.querySelector('.logo');
    if (logoEl) {
      logoEl.innerHTML = `<img src="${ev.target.result}" style="height:36px;object-fit:contain" alt="شعار">`;
    }
    toast('✓ تم تحديث الشعار!', 'success');
  };
  reader.readAsDataURL(f);
}

function applyLogoText() {
  const text = document.getElementById('logoTextInput').value.trim();
  if (!text) return;
  const logoEl = document.querySelector('.logo');
  if (logoEl) logoEl.textContent = text;
  document.getElementById('currentLogoPreview').innerHTML = `<span style="font-family:var(--font-display);font-size:28px;font-weight:900;color:var(--purple-bright)">${text}</span>`;
  toast('✓ تم تحديث نص الشعار!', 'success');
}

function removeLogo() {
  currentLogoDataUrl = '';
  const logoEl = document.querySelector('.logo');
  if (logoEl) logoEl.textContent = 'LEGACY';
  document.getElementById('currentLogoPreview').innerHTML = '<span style="color:var(--text-muted)">لا يوجد شعار مخصص</span>';
  toast('تم إزالة الشعار', 'success');
}

function applyStoreName() {
  const name = document.getElementById('storeNameInput').value.trim();
  if (!name) return;
  document.title = name + ' | متجر المنتجات الرقمية';
  const footerLogo = document.querySelector('footer .logo');
  if (footerLogo && !currentLogoDataUrl) footerLogo.textContent = name;
  toast('✓ تم تحديث اسم المتجر!', 'success');
}

function applyTextSettings() {
  const t1 = document.getElementById('heroTitle1').value;
  const d1 = document.getElementById('heroDesc1').value;
  const cta1 = document.getElementById('heroCta1').value;
  const wa = document.getElementById('waNumber').value;
  if (t1) {
    const el = document.querySelector('.hero-title');
    if (el) el.innerHTML = `<span class="brand text-gradient">${t1.split(' ')[0]}</span><br>${t1.split(' ').slice(1).join(' ')}`;
  }
  if (d1) { const el = document.querySelector('.hero-desc'); if(el) el.textContent = d1; }
  if (cta1) { const el = document.querySelector('.hero-actions .btn-primary'); if(el) el.textContent = '🛍️ ' + cta1; }
  if (wa) {
    const waBtns = document.querySelectorAll('.whatsapp-btn');
    waBtns.forEach(b => b.onclick = () => window.open(`https://wa.me/${wa}`, '_blank'));
  }
  toast('✓ تم تطبيق النصوص!', 'success');
}

/* ==================== PRODUCT IMAGE UPLOAD ==================== */
let pendingProductImage = '';

function handleProductImageUpload(e) {
  const f = e.target.files[0]; if (!f) return;
  if (f.size > 5 * 1024 * 1024) { toast('حجم الصورة كبير (الحد 5MB)', 'error'); return; }
  const reader = new FileReader();
  reader.onload = function(ev) {
    pendingProductImage = ev.target.result;
    document.getElementById('productImgPreview').innerHTML = `<img src="${ev.target.result}" style="max-height:120px;border-radius:8px;margin-top:6px;object-fit:cover">`;
    document.getElementById('productImageUploadArea').style.borderColor = 'rgba(0,255,128,0.4)';
  };
  reader.readAsDataURL(f);
}

/* ==================== OVERRIDE saveProduct to support images ==================== */
function saveProduct() {
  const name = document.getElementById('p_name').value.trim();
  const price = parseFloat(document.getElementById('p_price').value);
  if (!name || !price) { toast('يرجى ملء الحقول الأساسية', 'error'); return; }
  const data = {
    name, cat: document.getElementById('p_cat').value,
    price, oldPrice: parseFloat(document.getElementById('p_old_price').value) || null,
    emoji: document.getElementById('p_emoji').value || '📦',
    stock: parseInt(document.getElementById('p_stock').value) || 999,
    desc: document.getElementById('p_desc').value,
    delivery: document.getElementById('p_delivery').value,
    featured: document.getElementById('p_featured').value === '1',
    active: document.getElementById('p_active').value === '1',
    image: pendingProductImage || (editingProductId ? DB.products.find(p=>p.id===editingProductId)?.image : '') || '',
  };
  if (editingProductId) {
    const idx = DB.products.findIndex(p => p.id === editingProductId);
    DB.products[idx] = { ...DB.products[idx], ...data };
    toast('تم تحديث المنتج بنجاح ✓', 'success');
  } else {
    DB.products.unshift({ id: DB.nextProductId++, sold: 0, ...data });
    toast('تم إضافة المنتج بنجاح ✓', 'success');
  }
  pendingProductImage = '';
  closeModal('addProductModal');
  renderAdminProducts();
  renderCategories();
  renderProducts('home');
  renderProducts('store');
  renderSlider();
  saveDB();
}

/* ==================== EXPORT / IMPORT ==================== */
function exportCSV(data, filename) {
  const keys = Object.keys(data[0] || {});
  const rows = [keys.join(','), ...data.map(r => keys.map(k => `"${String(r[k]||'').replace(/"/g,'""')}"`).join(','))];
  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}
function exportOrders() {
  if (!DB.orders.length) { toast('لا توجد طلبات للتصدير', 'error'); return; }
  exportCSV(DB.orders.map(o => ({ رقم_الطلب:o.num, المنتج:o.product, العميل:o.name, الجوال:o.phone, المبلغ:o.total, الحالة:statusAr(o.status), التاريخ:o.date })), 'طلبات_legacy.csv');
  toast('تم تصدير الطلبات ✓', 'success');
}
function exportCustomers() {
  if (!DB.customers.length) { toast('لا يوجد عملاء للتصدير', 'error'); return; }
  exportCSV(DB.customers.map(c => ({ الاسم:c.name, الجوال:c.phone, الطلبات:c.orders, الإجمالي:c.total, التاريخ:c.date })), 'عملاء_legacy.csv');
  toast('تم تصدير العملاء ✓', 'success');
}
function exportProducts() {
  exportCSV(DB.products.map(p => ({ الاسم:p.name, الفئة:p.cat, السعر:p.price, المبيعات:p.sold, الحالة:p.active?'نشط':'مخفي' })), 'منتجات_legacy.csv');
  toast('تم تصدير المنتجات ✓', 'success');
}
function exportAllJSON() { exportFullBackup(); } // legacy alias

function exportFullBackup() {
  // Collect everything including colors, logo, custom code, text settings
  const backup = {
    version: 2,
    date: new Date().toISOString(),
    DB: DB,
    DB_banners: DB_banners,
    DB_sections: DB_sections,
    colors: (() => { try { return JSON.parse(localStorage.getItem('legacy_colors') || 'null'); } catch(e){ return null; } })(),
    logoDataUrl: currentLogoDataUrl || null,
    customCSS: appliedCustomCSS || '',
    customJS: appliedCustomJS || '',
    textSettings: (() => { try { return JSON.parse(localStorage.getItem('legacy_text_settings') || 'null'); } catch(e){ return null; } })(),
  };
  const json = JSON.stringify(backup, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url;
  a.download = `legacy_backup_${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  toast('✅ تم حفظ النسخة الاحتياطية الكاملة', 'success');
}

async function importFullBackup(e) {
  const file = e.target.files[0];
  if (!file) return;
  const ok = await showConfirm(
    'سيتم استبدال جميع البيانات الحالية بالنسخة الاحتياطية. هل تريد المتابعة؟',
    'استعادة النسخة الاحتياطية', '📂', 'استعادة', 'btn-primary'
  );
  // Reset file input regardless
  e.target.value = '';
  if (!ok) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const backup = JSON.parse(ev.target.result);
      // Restore DB
      if (backup.DB) {
        if (backup.DB.products)       DB.products       = backup.DB.products;
        if (backup.DB.orders)         DB.orders         = backup.DB.orders;
        if (backup.DB.customers)      DB.customers      = backup.DB.customers;
        if (backup.DB.coupons)        DB.coupons        = backup.DB.coupons;
        if (backup.DB.notifications)  DB.notifications  = backup.DB.notifications;
        if (backup.DB.nextProductId)  DB.nextProductId  = backup.DB.nextProductId;
        if (backup.DB.nextOrderNum)   DB.nextOrderNum   = backup.DB.nextOrderNum;
      }
      // Restore banners
      if (backup.DB_banners && backup.DB_banners.length) {
        DB_banners = backup.DB_banners;
      }
      // Restore sections
      if (backup.DB_sections && backup.DB_sections.length) {
        DB_sections = backup.DB_sections;
      }
      // Restore colors
      if (backup.colors) {
        localStorage.setItem('legacy_colors', JSON.stringify(backup.colors));
        const root = document.documentElement;
        root.style.setProperty('--purple-main',   backup.colors.primary);
        root.style.setProperty('--purple-bright',  backup.colors.bright);
        root.style.setProperty('--purple-glow',    backup.colors.glow);
        root.style.setProperty('--accent-cyan',    backup.colors.accent);
        root.style.setProperty('--bg-primary',     backup.colors.bg);
        root.style.setProperty('--text-primary',   backup.colors.text);
      }
      // Restore logo
      if (backup.logoDataUrl) {
        currentLogoDataUrl = backup.logoDataUrl;
        const logoEls = document.querySelectorAll('.logo');
        logoEls.forEach(el => { el.innerHTML = `<img src="${backup.logoDataUrl}" style="height:38px;object-fit:contain">`; });
        localStorage.setItem('legacy_logo', backup.logoDataUrl);
      }
      // Restore custom CSS/JS
      if (backup.customCSS) {
        appliedCustomCSS = backup.customCSS;
        let st = document.getElementById('customStyleTag');
        if (!st) { st = document.createElement('style'); st.id = 'customStyleTag'; document.head.appendChild(st); }
        st.textContent = backup.customCSS;
      }
      // Restore text settings
      if (backup.textSettings) {
        localStorage.setItem('legacy_text_settings', JSON.stringify(backup.textSettings));
        if (backup.textSettings.heroTitle) {
          const el = document.getElementById('heroTitle');
          if (el) el.textContent = backup.textSettings.heroTitle;
        }
        if (backup.textSettings.heroSub) {
          const el = document.getElementById('heroSub');
          if (el) el.textContent = backup.textSettings.heroSub;
        }
        if (backup.textSettings.storeName) {
          const el = document.getElementById('storeNameDisplay');
          if (el) el.textContent = backup.textSettings.storeName;
        }
      }
      // Save everything to localStorage
      saveDB();
      localStorage.setItem('legacy_banners', JSON.stringify(DB_banners));
      localStorage.setItem('legacy_sections', JSON.stringify(DB_sections));
      // Re-render everything
      renderBanners();
      renderCategories();
      renderFilters();
      renderProducts('home');
      renderProducts('store');
      renderSlider();
      renderAdminPanel('dashboard');
      closeModal('exportModal');
      toast('✅ تم استعادة النسخة الاحتياطية بنجاح', 'success');
    } catch(err) {
      toast('❌ فشل قراءة الملف — تأكد أنه نسخة احتياطية صحيحة', 'error');
      console.error(err);
    }
  };
  reader.readAsText(file);
}
function resetAllData() {
  if (!confirm('⚠️ سيتم مسح جميع الطلبات والعملاء والإشعارات! هل أنت متأكد؟')) return;
  DB.orders = []; DB.customers = []; DB.notifications = []; DB.nextOrderNum = 100001;
  localStorage.removeItem('legacy_db');
  closeModal('exportModal');
  renderAdminPanel('dashboard');
  toast('تم مسح جميع البيانات', 'error');
}

/* ==================== DELIVERY MODAL ==================== */
let currentDeliveryOrderId = null;
function openDeliveryModal(orderId) {
  const o = DB.orders.find(x => x.id == orderId);
  if (!o) return;
  currentDeliveryOrderId = orderId;
  const p = DB.products.find(x => x.id === o.productId);
  const deliveryContent = p ? p.delivery : 'يرجى إضافة محتوى التسليم من إدارة المنتجات';
  document.getElementById('deliveryModalBody').innerHTML = `
    <div style="background:rgba(124,0,204,0.08);border:1px solid var(--border-subtle);border-radius:var(--radius-sm);padding:14px;margin-bottom:16px">
      <div style="font-size:12px;color:var(--text-muted)">الطلب</div>
      <div style="font-weight:700;color:var(--purple-bright)">${o.num}</div>
      <div style="font-size:13px;color:var(--text-secondary);margin-top:4px">${o.name} — ${o.phone}</div>
    </div>
    <div class="input-group">
      <label>محتوى التسليم الرقمي</label>
      <textarea class="textarea" id="deliveryContent" style="min-height:140px;font-family:monospace">${deliveryContent}</textarea>
    </div>
    <div class="input-group">
      <label>ملاحظة للعميل (اختياري)</label>
      <input type="text" class="input" id="deliveryNote" placeholder="شكراً لك على طلبك...">
    </div>
    <div style="padding:10px;background:rgba(0,255,128,0.05);border:1px solid rgba(0,255,128,0.2);border-radius:var(--radius-sm);font-size:13px;color:#00ff80;margin-top:8px">
      ✓ سيتم حفظ محتوى التسليم وتغيير حالة الطلب إلى "تم التسليم"
    </div>`;
  openModal('deliveryModal');
}
function markDelivered() {
  const id = currentDeliveryOrderId;
  const content = document.getElementById('deliveryContent')?.value;
  const o = DB.orders.find(x => x.id == id);
  if (o) {
    o.status = 'delivered';
    o.deliveryContent = content;
    o.deliveredAt = new Date().toLocaleString('ar-SA');
    DB.notifications.unshift({ type:'status', msg:`تم تسليم طلب ${o.num} للعميل ${o.name}`, time:new Date().toLocaleTimeString('ar-SA'), read:false });
  }
  closeModal('deliveryModal');
  renderAdminOrders();
  updateOrderBadge();
  saveDB();
  toast('تم التسليم بنجاح ✓', 'success');
}

/* ==================== ADMIN TABLE SEARCH ==================== */
function filterOrdersTable(q) {
  const rows = document.querySelectorAll('#adminOrdersTable tbody tr');
  rows.forEach(r => {
    r.style.display = r.textContent.toLowerCase().includes(q.toLowerCase()) ? '' : 'none';
  });
}
function filterProductsTable(q) {
  const rows = document.querySelectorAll('#adminProductsTable tbody tr');
  rows.forEach(r => {
    r.style.display = r.textContent.toLowerCase().includes(q.toLowerCase()) ? '' : 'none';
  });
}
function filterCustomersTable(q) {
  const rows = document.querySelectorAll('#adminCustomersTable tbody tr');
  rows.forEach(r => {
    r.style.display = r.textContent.toLowerCase().includes(q.toLowerCase()) ? '' : 'none';
  });
}

/* ==================== INIT BANNERS & SECTIONS FROM STORAGE ==================== */

(function initNewFeatures() {
  // Load saved banners/sections from localStorage
  if (window._savedBanners && window._savedBanners.length) DB_banners = window._savedBanners;
  if (window._savedSections && window._savedSections.length) DB_sections = window._savedSections;
  renderBanners();
  updateProductCategoryDropdown();
  // Show current logo in branding on admin open
})();


function updateOrderBadge() {
  const n = DB.orders.filter(o => o.status === 'pending').length;
  ['ordBadge','adminNavBadge'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = n;
    el.style.display = n > 0 ? 'inline-block' : 'none';
  });
}

/* ─────── DASH SUMMARY (stat cards) ─────── */
function renderDashSummary() {
  const el = document.getElementById('adminStats');
  if (!el) return;
  const totalRev = DB.orders.reduce((s,o)=>s+o.total, 0);
  const pending  = DB.orders.filter(o=>o.status==='pending').length;
  const delivered= DB.orders.filter(o=>o.status==='delivered').length;
  const cards = [
    { cls:'stat-ico-blue',
      svg:'<svg class="nav-icon-svg" viewBox="0 0 24 24"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>',
      val: DB.orders.length, lbl:'إجمالي الطلبات', sub: pending+' قيد المراجعة' },
    { cls:'stat-ico-gold',
      svg:'<svg class="nav-icon-svg" viewBox="0 0 24 24"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
      val: totalRev.toLocaleString('ar-SA')+' ر', lbl:'الإيرادات الكلية', sub: delivered+' طلب مُسلَّم' },
    { cls:'stat-ico-green',
      svg:'<svg class="nav-icon-svg" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
      val: DB.customers.length, lbl:'العملاء المسجلون', sub:'↑ نمو مستمر' },
    { cls:'stat-ico-purple',
      svg:'<svg class="nav-icon-svg" viewBox="0 0 24 24"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>',
      val: DB.products.filter(p=>p.active).length, lbl:'المنتجات النشطة', sub:'من '+DB.products.length+' إجمالاً' },
  ];
  el.innerHTML = cards.map(c=>`<div class="admin-stat-card">
    <div class="stat-ico ${c.cls}">${c.svg}</div>
    <div class="admin-stat-val">${c.val}</div>
    <div class="admin-stat-label">${c.lbl}</div>
    <div class="admin-stat-change">${c.sub}</div>
  </div>`).join('');
}

/* ─────── REVENUE CHART ─────── */
function renderRevenueChart() {
  const svg = document.getElementById('revenueChart');
  if (!svg) return;
  const seeds = [120,85,210,145,330,180,260];
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate()-i);
    days.push({lbl: d.toLocaleDateString('ar-SA',{weekday:'short'}), date: d.toLocaleDateString('ar-SA'), rev: seeds[6-i]});
  }
  DB.orders.forEach(o => { const d=days.find(x=>x.date===o.date); if(d) d.rev += o.total; });
  const max = Math.max(...days.map(d=>d.rev), 1);
  const W=560, H=160, pL=8, pR=8, pT=22, pB=28;
  const cW=W-pL-pR, cH=H-pT-pB;
  const bW = (cW/7)*0.52, gap = cW/7;
  let bars='', pts=[];
  days.forEach((d,i) => {
    const x=pL+i*gap+(gap-bW)/2, bH=(d.rev/max)*cH, y=pT+cH-bH;
    const alpha=0.4+(d.rev/max)*0.6;
    bars+=`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bW.toFixed(1)}" height="${bH.toFixed(1)}"
      rx="5" fill="url(#bg)" opacity="${alpha.toFixed(2)}"/>`;
    if (d.rev>0) bars+=`<text class="chart-bar-val" x="${(x+bW/2).toFixed(1)}" y="${(y-5).toFixed(1)}" text-anchor="middle">${d.rev}</text>`;
    bars+=`<text class="chart-day-lbl" x="${(x+bW/2).toFixed(1)}" y="${H-4}" text-anchor="middle">${d.lbl}</text>`;
    pts.push(`${(x+bW/2).toFixed(1)},${y.toFixed(1)}`);
  });
  const poly = pts.join(' ');
  const fillPts = pts[0].split(',')[0]+','+pT+cH+' '+poly+' '+pts[pts.length-1].split(',')[0]+','+pT+cH;
  svg.innerHTML = `<defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#aa33ff"/>
      <stop offset="100%" stop-color="#5500aa"/>
    </linearGradient>
    <linearGradient id="lineg" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#7c00cc"/>
      <stop offset="100%" stop-color="#aa33ff"/>
    </linearGradient>
  </defs>
  <line x1="${pL}" y1="${pT+cH}" x2="${W-pR}" y2="${pT+cH}" stroke="rgba(124,0,204,0.2)" stroke-width="1"/>
  ${bars}
  <polyline points="${poly}" fill="none" stroke="url(#lineg)" stroke-width="2" stroke-dasharray="4 2" opacity="0.5"/>`;
}

/* ─────── QUICK SUMMARY ─────── */
function renderQuickSummary() {
  const el = document.getElementById('quickSummary');
  if (!el) return;
  const today = new Date().toLocaleDateString('ar-SA');
  const todayOrders = DB.orders.filter(o=>o.date===today);
  const todayRev    = todayOrders.reduce((s,o)=>s+o.total, 0);
  const pending     = DB.orders.filter(o=>o.status==='pending').length;
  const top         = [...DB.products].sort((a,b)=>b.sold-a.sold)[0];
  const rows = [
    {lbl:'طلبات اليوم',    val: todayOrders.length},
    {lbl:'إيرادات اليوم',  val: todayRev+' ر'},
    {lbl:'قيد المراجعة',   val: pending, color: pending>0?'#ff006e':'#00ff80'},
    {lbl:'أكثر مبيعاً',    val: top ? top.name.slice(0,18) : '—'},
    {lbl:'إجمالي العملاء', val: DB.customers.length},
  ];
  el.innerHTML = rows.map(r=>`<div class="qs-row">
    <span style="color:var(--text-secondary)">${r.lbl}</span>
    <span class="qs-val" style="${r.color?'color:'+r.color:''}">${r.val}</span>
  </div>`).join('');
}

/* ─────── DASH ORDERS & NOTIFS ─────── */
function renderDashOrders() {
  const el = document.getElementById('dashOrders');
  if (!el) return;
  const list = DB.orders.slice(0,6);
  el.innerHTML = list.length ? list.map(o=>`<div style="display:flex;justify-content:space-between;align-items:center;padding:11px 0;border-bottom:1px solid var(--border-subtle);font-size:13px">
    <div>
      <div style="font-weight:700;color:var(--purple-bright)">${o.num}</div>
      <div style="color:var(--text-muted);margin-top:2px;font-size:12px">${o.name} — ${o.product.slice(0,20)}</div>
    </div>
    <div style="text-align:left">
      <div style="font-weight:700">${o.total} ر</div>
      <span class="badge ${o.status==='delivered'?'badge-green':o.status==='rejected'?'badge-red':''}" style="font-size:9px;margin-top:3px">${statusAr(o.status)}</span>
    </div>
  </div>`).join('') : '<p style="text-align:center;padding:24px;color:var(--text-muted)">لا توجد طلبات</p>';
}

function renderDashNotifs() {
  const el = document.getElementById('dashNotifs');
  const badge = document.getElementById('notifBadge');
  if (!el) return;
  const unread = DB.notifications.filter(n=>!n.read).length;
  if (badge) { badge.textContent=unread; badge.style.display=unread>0?'inline-block':'none'; }
  el.innerHTML = DB.notifications.slice(0,6).length ? DB.notifications.slice(0,6).map(n=>`
    <div style="display:flex;gap:10px;padding:10px 0;border-bottom:1px solid var(--border-subtle);font-size:13px;align-items:flex-start">
      <span style="font-size:18px;padding-top:1px">${n.type==='order'?'🛍️':'🔔'}</span>
      <div><div>${n.msg}</div><div style="font-size:11px;color:var(--text-muted);margin-top:2px">${n.time}</div></div>
    </div>`).join('') : '<p style="text-align:center;padding:24px;color:var(--text-muted)">لا توجد إشعارات</p>';
}


/* ====== Custom confirm() replacement works in iframes & sandboxed pages ====== */
let _confirmResolve = null;

function showConfirm(msg, title, icon, okLabel, okClass) {
  return new Promise(resolve => {
    _confirmResolve = resolve;
    document.getElementById('confirmMsg').textContent   = msg    || 'هل أنت متأكد؟';
    document.getElementById('confirmTitle').textContent = title  || 'تأكيد';
    document.getElementById('confirmIcon').textContent  = icon   || '⚠️';
    const btn = document.getElementById('confirmOkBtn');
    btn.textContent  = okLabel || 'تأكيد';
    btn.className    = 'btn ' + (okClass || 'btn-danger');
    openModal('confirmModal');
  });
}

function confirmResolve(result) {
  closeModal('confirmModal');
  if (_confirmResolve) { _confirmResolve(result); _confirmResolve = null; }
}

/* Override deleteProduct */
async function deleteProduct(id) {
  const p = DB.products.find(x => x.id === id);
  const ok = await showConfirm(
    'سيتم حذف المنتج نهائياً ولا يمكن التراجع.',
    'حذف المنتج: ' + (p ? p.name : ''),
    '\u{1F5D1}', 'حذف', 'btn-danger'
  );
  if (!ok) return;
  DB.products = DB.products.filter(x => x.id !== id);
  renderAdminProducts();
  renderProducts('home');
  renderProducts('store');
  renderSlider();
  renderCategories();
  saveDB();
  toast('تم حذف المنتج ✓', 'error');
}

/* Override deleteBanner */
async function deleteBanner(id) {
  const ok = await showConfirm('سيتم حذف البانر نهائياً.', 'حذف البانر', '\u{1F5BC}', 'حذف', 'btn-danger');
  if (!ok) return;
  DB_banners = DB_banners.filter(b => b.id !== id);
  renderBannersAdmin();
  renderBanners();
  saveDB();
  toast('تم حذف البانر', 'error');
}

/* Override deleteSection */
async function deleteSection(id) {
  const ok = await showConfirm('حذف هذا القسم؟ لن يتم حذف المنتجات.', 'حذف القسم', '\u{1F5C2}', 'حذف', 'btn-danger');
  if (!ok) return;
  DB_sections = DB_sections.filter(s => s.id !== id);
  renderSectionsAdmin();
  renderCategories();
  renderFilters();
  saveDB();
  toast('تم حذف القسم', 'error');
}

/* Override deleteCoupon */
async function deleteCoupon(i) {
  const ok = await showConfirm('سيتم حذف الكوبون نهائياً.', 'حذف الكوبون', '\u{1F39F}', 'حذف', 'btn-danger');
  if (!ok) return;
  DB.coupons.splice(i, 1);
  renderAdminCoupons();
  saveDB();
  toast('تم حذف الكوبون', 'error');
}

/* Override clearAllNotifs */
async function clearAllNotifs() {
  const ok = await showConfirm('سيتم مسح جميع الإشعارات.', 'مسح الإشعارات', '\u{1F514}', 'مسح', 'btn-danger');
  if (!ok) return;
  DB.notifications = [];
  renderAdminNotifications();
  renderDashNotifs();
  saveDB();
  toast('تم مسح الإشعارات', 'error');
}

/* Override resetAllData */
async function resetAllData() {
  const ok = await showConfirm('سيتم مسح جميع الطلبات والعملاء والإشعارات! هذا الإجراء لا يمكن التراجع عنه.', 'تحذير', '\u{1F6A8}', 'مسح الكل', 'btn-danger');
  if (!ok) return;
  DB.orders = []; DB.customers = []; DB.notifications = []; DB.nextOrderNum = 100001;
  localStorage.removeItem('legacy_db');
  closeModal('exportModal');
  renderAdminPanel('dashboard');
  toast('تم مسح جميع البيانات', 'error');
}

