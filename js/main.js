// ===== CKR BOUTIQUE — Main JS + Carrito de Compras =====

// ===== ADDI — CONFIGURACIÓN =====
const ADDI_ALLY_SLUG = 'ckrboutique-ecommerce';

// ===== BREVO — EMAIL MARKETING (sin API key, via formulario público) =====
const BREVO_FORM_URL = 'https://47b1f749.sibforms.com/serve/MUIFAA-IsvjPheutjKfFn3MDr4wtyygWknBQ-3LRZ6zcMVkrL6cHkZUv9rg-3WcO_L3rvvedlcz07gCsbgNEIZfiRfBcWFkbmuqbZuikLBoW2WAopiFAL18t3RbbOJZcEJCCeFpzqYb4upPWBGgrSNnyALLw00jVDHfJl7gNje6rJvaVeIJLU6LmQQHvf1L9tdBIRzRDBPLVK_tkgQ==';

async function saveContactBrevo({ nombre, email, tel, dir }) {
  try {
    const body = new URLSearchParams({
      EMAIL: email,
      FIRSTNAME: nombre,
      SMS: tel,
      ADDRESS: dir,
      email_address_check: '',
      locale: 'es'
    });
    await fetch(BREVO_FORM_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    });
  } catch(e) { /* silencioso — no bloquea el checkout */ }
}

// ---- NAVBAR & MENU ----
function toggleMenu() {
  const menu = document.getElementById('mobileMenu');
  menu.classList.toggle('open');
}

// Los desplegables del menú (Mujeres, Hombres, etc.) se abren con :hover.
// Como el panel es alto, tapa la primera fila de productos de la sección a
// la que se salta al hacer clic — y como seguir con el mouse ahí ENCIMA
// cuenta como "hover", el panel se reabre solo y no deja hacer clic en
// nada de abajo. Con la clase .menu-cerrado (display:none !important) lo
// forzamos cerrado apenas se hace clic, sin importar que el mouse se
// quede sobre esa zona, y solo se vuelve a habilitar cuando el mouse
// realmente sale del todo del menú (mouseleave).
document.querySelectorAll('.nav-dropdown').forEach(li => {
  li.addEventListener('mouseleave', () => li.classList.remove('menu-cerrado'));
});
document.querySelectorAll('.nav-dropdown-menu a').forEach(a => {
  a.addEventListener('click', () => {
    const li = a.closest('.nav-dropdown');
    if (li) li.classList.add('menu-cerrado');
  });
});

window.addEventListener('scroll', () => {
  const nav = document.getElementById('navbar');
  if (window.scrollY > 50) {
    nav.style.background = 'rgba(10,10,10,0.98)';
  } else {
    nav.style.background = 'rgba(10,10,10,0.92)';
  }
});

// Las fichas NO se esconden para animarlas: en celulares lentos o al bajar
// rapido quedaban huecos en blanco (dic 2026).

// ---- FOTOS: REINTENTAR SI FALLAN ----
// Con mala señal una foto puede fallar una vez; el navegador no la vuelve a
// pedir y queda en blanco. Se reintenta hasta 4 veces y al volver la conexion.
const ESPERAS_FOTO = [1000, 3000, 8000, 20000];
function reintentarFoto(img) {
  const n = Number(img.dataset.intentos || 0);
  if (n >= ESPERAS_FOTO.length || img.dataset.esperando) return;
  img.dataset.intentos = n + 1;
  img.dataset.esperando = '1';
  setTimeout(() => {
    delete img.dataset.esperando;
    const url = new URL(img.src, location.href);
    url.searchParams.set('r', n + 1);
    img.loading = 'eager';
    img.src = url.href;
  }, ESPERAS_FOTO[n]);
}
const esFotoDeFicha = el => el.tagName === 'IMG' && !!el.closest('.product-card');
document.addEventListener('error', e => {
  if (esFotoDeFicha(e.target)) { e.target.dataset.fallo = '1'; reintentarFoto(e.target); }
}, true);
document.addEventListener('load', e => {
  if (e.target.tagName === 'IMG') delete e.target.dataset.fallo;
}, true);
window.addEventListener('online', () => {
  document.querySelectorAll('.product-card img[data-fallo]').forEach(img => {
    img.dataset.intentos = 0;
    reintentarFoto(img);
  });
});


// ===== STOCK WEBHOOK (Google Apps Script) =====
const CKR_STOCK_WEBHOOK = 'https://script.google.com/macros/s/AKfycbwg9Exn5g-aEe3hpP3-MCHZz-mAUKXYve_FU1Sha7xwSbhLy7B6eWnvf1XrcrF29bs/exec';

// ===== CARRITO DE COMPRAS =====

let cart = JSON.parse(localStorage.getItem('ckr_cart') || '[]');

function saveCart() {
  localStorage.setItem('ckr_cart', JSON.stringify(cart));
}

function parsePrice(priceText) {
  // "$380.000 COP" → 380000
  return parseInt(priceText.replace(/\./g, '').replace(/\D/g, ''));
}

function formatPrice(num) {
  return '$' + num.toLocaleString('es-CO') + ' COP';
}

// ---- BADGE ----
function updateCartBadge() {
  const total = cart.reduce((sum, i) => sum + i.qty, 0);
  const badge = document.getElementById('cartBadge');
  if (total > 0) {
    badge.textContent = total;
    badge.style.display = 'flex';
  } else {
    badge.style.display = 'none';
  }
}

// ---- TOAST ----
function showToast() {
  const toast = document.getElementById('cartToast');
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2200);
}

// ---- AGREGAR AL CARRITO ----
function addToCart(name, price, size, isSale) {
  const existing = cart.find(i => i.name === name && i.size === size);
  if (existing) {
    existing.qty++;
  } else {
    cart.push({ name, price, size, qty: 1, isSale: !!isSale });
  }
  saveCart();
  updateCartBadge();
  showToast();
  if (typeof fbq !== 'undefined') {
    fbq('track', 'AddToCart', { value: price, currency: 'COP', content_name: name, content_type: 'product' });
  }
}

// ---- QUITAR DEL CARRITO ----
function removeFromCart(index) {
  cart.splice(index, 1);
  saveCart();
  updateCartBadge();
  renderCartItems();
}

function changeQty(index, delta) {
  cart[index].qty += delta;
  if (cart[index].qty <= 0) {
    cart.splice(index, 1);
  }
  saveCart();
  updateCartBadge();
  renderCartItems();
}

// ---- RENDERIZAR ITEMS ----
function renderCartItems() {
  const container = document.getElementById('cartItems');
  const totalEl = document.getElementById('cartTotal');

  if (cart.length === 0) {
    container.innerHTML = `
      <div class="cart-empty">
        <p>Tu carrito está vacío</p>
        <p style="font-size:0.8rem;color:#999;margin-top:8px">¡Agrega tus prendas favoritas!</p>
      </div>`;
    totalEl.textContent = '$0 COP';
    return;
  }

  let total = 0;
  container.innerHTML = cart.map((item, i) => {
    total += item.price * item.qty;
    return `
      <div class="cart-item">
        <div class="cart-item-info">
          <div class="cart-item-name">${item.name}</div>
          <div class="cart-item-size">Talla: <strong>${item.size}</strong></div>
          <div class="cart-item-price">${formatPrice(item.price)}</div>
        </div>
        <div class="cart-item-controls">
          <button onclick="changeQty(${i}, -1)">−</button>
          <span>${item.qty}</span>
          <button onclick="changeQty(${i}, 1)">+</button>
          <button class="remove-btn" onclick="removeFromCart(${i})" title="Eliminar">🗑</button>
        </div>
      </div>`;
  }).join('');

  totalEl.textContent = formatPrice(total);
}

// ---- ABRIR / CERRAR CARRITO ----
function openCart() {
  document.getElementById('cartDrawer').classList.add('open');
  document.getElementById('cartOverlay').classList.add('open');
  renderCartItems();
}

function closeCart() {
  document.getElementById('cartDrawer').classList.remove('open');
  document.getElementById('cartOverlay').classList.remove('open');
}

// ---- SELECTOR DE TALLA ----
let pendingProduct = null;

function parseTallas(text) {
  const clean = (text || '').replace(/tallas?\s*:\s*/i, '').trim();
  if (!clean) return [];
  return clean.split(/[\s\/\-,]+/).map(s => s.trim()).filter(Boolean).map(s =>
    /^u[ní]ica$/i.test(s) ? 'Única' : s.toUpperCase()
  );
}

function showSizeSelector(name, price, sizes, imgSrc, waUrl, colors) {
  pendingProduct = { name, price, talla: null, color: null };
  const available = sizes && sizes.length > 0 ? sizes : ['XS','S','M','L','XL','Única'];

  document.getElementById('sizeProductName').textContent = name;
  document.getElementById('pmPrice').textContent = formatPrice(price);
  document.getElementById('pmImg').alt = name;
  document.getElementById('pmWa').href = waUrl || 'https://wa.me/573017604292';
  document.getElementById('pmSizes').innerHTML = available.map(s =>
    `<button class="pm-talla-btn" onclick="highlightTalla('${s}')">${s}</button>`
  ).join('');
  const hint = document.getElementById('pmNoTalla');
  if (hint) hint.style.display = 'none';

  const colorLabel = document.getElementById('pmColorLabel');
  const colorBox = document.getElementById('pmColors');
  if (colors && colors.length > 0) {
    pendingProduct.colors = colors;
    colorLabel.style.display = 'block';
    colorBox.style.display = 'flex';
    colorBox.innerHTML = colors.map(c =>
      `<button class="pm-talla-btn" onclick="highlightColor('${c.nombre}')">${c.nombre}</button>`
    ).join('');
    highlightColor(colors[0].nombre);
  } else {
    colorLabel.style.display = 'none';
    colorBox.style.display = 'none';
    colorBox.innerHTML = '';
    document.getElementById('pmImg').src = imgSrc || '';
  }

  document.getElementById('sizeModal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function highlightColor(colorName) {
  if (!pendingProduct || !pendingProduct.colors) return;
  const c = pendingProduct.colors.find(x => x.nombre === colorName);
  if (!c) return;
  pendingProduct.color = colorName;
  document.getElementById('pmImg').src = c.img;
  document.querySelectorAll('#pmColors .pm-talla-btn').forEach(b => b.classList.remove('selected'));
  const btn = [...document.querySelectorAll('#pmColors .pm-talla-btn')].find(b => b.textContent === colorName);
  if (btn) btn.classList.add('selected');
}

function highlightTalla(size) {
  if (!pendingProduct) return;
  pendingProduct.talla = size;
  document.querySelectorAll('#pmSizes .pm-talla-btn').forEach(b => b.classList.remove('selected'));
  const btn = [...document.querySelectorAll('#pmSizes .pm-talla-btn')].find(b => b.textContent === size);
  if (btn) btn.classList.add('selected');
  const hint = document.getElementById('pmNoTalla');
  if (hint) hint.style.display = 'none';
}

function addToCartFromModal() {
  if (!pendingProduct) return;
  if (!pendingProduct.talla) {
    const hint = document.getElementById('pmNoTalla');
    if (hint) hint.style.display = 'block';
    return;
  }
  const nombreFinal = pendingProduct.color
    ? `${pendingProduct.name} - ${pendingProduct.color}`
    : pendingProduct.name;
  addToCart(nombreFinal, pendingProduct.price, pendingProduct.talla);
  closeSizeModal();
  openCart();
}

function selectSize(size) {
  highlightTalla(size);
  addToCartFromModal();
}

function closeSizeModal() {
  document.getElementById('sizeModal').style.display = 'none';
  document.body.style.overflow = '';
  pendingProduct = null;
}

// ---- INICIALIZAR BOTONES CON TALLA DINÁMICA ----
function initSizeButtons() {
  document.querySelectorAll('.btn-agregar').forEach(btn => {
    const m = (btn.getAttribute('onclick') || '').match(/showSizeSelector\('(.+?)',\s*(\d+)\)/);
    if (!m) return;
    const name = m[1], price = parseInt(m[2]);
    const card = btn.closest('.product-card');
    const sizesText = card?.querySelector('.product-sizes')?.textContent || '';
    const sizes = parseTallas(sizesText);
    const imgSrc = card?.querySelector('img')?.src || '';
    const waHref = card?.querySelector('.btn-whatsapp')?.getAttribute('href') || '';
    const colorsAttr = card?.querySelector('.product-colors')?.getAttribute('data-colors');
    let colors = null;
    if (colorsAttr) {
      try { colors = JSON.parse(colorsAttr); } catch (e) { colors = null; }
    }
    const open = () => showSizeSelector(name, price, sizes, imgSrc, waHref, colors);
    btn.removeAttribute('onclick');
    btn.addEventListener('click', open);
  });
}

// ---- FORMULARIO DE DATOS DEL CLIENTE ----
let _checkoutCallback = null;
let _checkoutRequiereCedula = false;

function showCustomerForm(callback, requiereCedula) {
  _checkoutCallback = callback;
  _checkoutRequiereCedula = !!requiereCedula;
  document.getElementById('cf-cedula-field').style.display = _checkoutRequiereCedula ? 'block' : 'none';
  document.getElementById('customerFormModal').style.display = 'flex';
}

function closeCustomerForm() {
  document.getElementById('customerFormModal').style.display = 'none';
  _checkoutCallback = null;
}

function submitCustomerForm() {
  const nombre = document.getElementById('cf-nombre').value.trim();
  const cedula = document.getElementById('cf-cedula').value.trim();
  const email  = document.getElementById('cf-email').value.trim();
  const tel    = document.getElementById('cf-tel').value.trim();
  const dir    = document.getElementById('cf-dir').value.trim();
  const ciudad = document.getElementById('cf-ciudad').value.trim();
  const depto  = document.getElementById('cf-depto').value.trim();
  const cp     = document.getElementById('cf-cp').value.trim();
  if (!nombre || !email || !tel || !dir || !ciudad || !depto || !cp) {
    alert('Por favor completa todos los campos para continuar.');
    return;
  }
  if (_checkoutRequiereCedula && !cedula) {
    alert('Para pagar a crédito necesitamos tu número de cédula.');
    return;
  }
  const callback = _checkoutCallback; // guardar antes de cerrar, closeCustomerForm() lo pone en null
  closeCustomerForm();
  saveContactBrevo({ nombre, email, tel, dir: `${dir}, ${ciudad}, ${depto}` }); // guarda en Brevo en paralelo
  if (callback) callback({ nombre, cedula, email, tel, dir, ciudad, depto, cp });
}

// ---- REGISTRAR PEDIDO PENDIENTE DE GUÍA (Addi / WhatsApp — confirmación manual) ----
function registrarPedidoPendiente(cliente, total) {
  if (!CKR_STOCK_WEBHOOK) return;
  const pedido = {
    cliente,
    items: cart.map(itemParaPedido),
    total,
    metodo: cliente.metodo
  };
  fetch(CKR_STOCK_WEBHOOK, {
    method: 'POST', mode: 'no-cors',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ accion: 'registrar_pedido', pedido: JSON.stringify(pedido) }).toString()
  }).catch(function(){});
}

// ---- CHECKOUT POR WHATSAPP ----
function checkoutWhatsApp() {
  if (cart.length === 0) {
    alert('Tu carrito está vacío. Agrega productos primero.');
    return;
  }
  closeCart();
  showCustomerForm(({ nombre, email, tel, dir, ciudad, depto, cp }) => {
    let msg = '¡Hola CKR Boutique! 🛍️ Quiero hacer el siguiente pedido:\n\n';
    let total = 0;
    cart.forEach((item, i) => {
      msg += `${i + 1}. *${item.name}*\n`;
      msg += `   Talla: ${item.size} · Cant: ${item.qty}\n`;
      msg += `   ${formatPrice(item.price * item.qty)}\n\n`;
      total += item.price * item.qty;
    });
    msg += `━━━━━━━━━━━━━━━\n*TOTAL: ${formatPrice(total)}*\n\n`;
    if (cart.some(i => i.isSale)) {
      msg += `⚠️ *Incluye productos en SALE — código CKR10 no aplica sobre precios de liquidación.*\n\n`;
    }
    msg += `📋 *Datos de envío:*\n`;
    msg += `👤 ${nombre}\n📧 ${email}\n📞 ${tel}\n📍 ${dir}, ${ciudad}, ${depto}`;
    if (typeof fbq !== 'undefined') {
      fbq('track', 'InitiateCheckout', { value: total, currency: 'COP', num_items: cart.reduce((s,i)=>s+i.qty,0), content_type: 'product' });
    }
    registrarPedidoPendiente({ nombre, email, tel, dir, ciudad, depto, cp, metodo: 'whatsapp' }, total);
    window.open('https://wa.me/573017604292?text=' + encodeURIComponent(msg), '_blank');
  });
}

// ---- CHECKOUT CON ADDI (directo en la página — redirige a Addi a decidir el crédito) ----
function checkoutAddi() {
  if (cart.length === 0) {
    alert('Tu carrito está vacío. Agrega productos primero.');
    return;
  }
  closeCart();
  showCustomerForm(({ nombre, cedula, email, tel, dir, ciudad, depto, cp }) => {
    const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
    if (typeof fbq !== 'undefined') {
      fbq('track', 'InitiateCheckout', { value: total, currency: 'COP', num_items: cart.reduce((s,i)=>s+i.qty,0), content_type: 'product', payment_method: 'addi' });
    }
    const pedido = {
      cliente: { nombre, cedula, email, tel, dir, ciudad, depto, cp },
      items: cart.map(itemParaPedido),
      total
    };
    addiIniciarCheckout(pedido);
  }, true); // true = requiere cédula
}

// Llama al backend (Apps Script) para crear la transacción en Addi y
// redirige al cliente a la página de Addi donde decide si acepta el crédito.
// Se usa JSONP (script dinámico) en vez de fetch() normal porque las
// respuestas de Apps Script no traen headers CORS legibles desde el navegador.
function addiIniciarCheckout(pedido) {
  const overlay = document.createElement('div');
  overlay.id = 'addi-loading-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:99999;display:flex;align-items:center;justify-content:center;color:#fff;font-size:1.1rem;text-align:center;padding:20px;';
  overlay.innerHTML = '<div>⏳ Conectando con Addi...<br><small style="opacity:.8">No cierres esta ventana</small></div>';
  document.body.appendChild(overlay);

  const cbName = 'addiCb_' + Date.now();
  const cleanup = () => {
    const s = document.getElementById(cbName + '_script');
    if (s) s.remove();
    delete window[cbName];
    overlay.remove();
  };

  window[cbName] = function (res) {
    cleanup();
    if (res && res.ok && res.redirectUrl) {
      window.location.href = res.redirectUrl;
    } else {
      alert((res && res.error) || 'No se pudo iniciar el pago con Addi. Intenta de nuevo o elige otro método.');
    }
  };

  const script = document.createElement('script');
  script.id = cbName + '_script';
  script.src = CKR_STOCK_WEBHOOK + '?accion=addi_crear_transaccion'
    + '&callback=' + encodeURIComponent(cbName)
    + '&pedido=' + encodeURIComponent(JSON.stringify(pedido));
  script.onerror = () => { cleanup(); alert('No se pudo conectar con Addi. Revisa tu conexión e intenta de nuevo.'); };
  document.body.appendChild(script);

  // Salvavidas: si Addi/Apps Script no responde en 20s, no dejar a la clienta esperando para siempre.
  setTimeout(() => {
    if (window[cbName]) { cleanup(); alert('Addi está tardando demasiado en responder. Intenta de nuevo en un momento.'); }
  }, 20000);
}

// ---- CHECKOUT CON SISTECREDITO (crea la transaccion en el backend y redirige) ----
function checkoutSistecredito() {
  if (cart.length === 0) {
    alert('Tu carrito está vacío. Agrega productos primero.');
    return;
  }
  closeCart();
  showCustomerForm(({ nombre, cedula, email, tel, dir, ciudad, depto, cp }) => {
    const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
    if (typeof fbq !== 'undefined') {
      fbq('track', 'InitiateCheckout', { value: total, currency: 'COP', num_items: cart.reduce((s,i)=>s+i.qty,0), content_type: 'product', payment_method: 'sistecredito' });
    }
    sistecreditoIniciarCheckout({
      tienda: 'ckrnow',
      cliente: { nombre, cedula, email, tel, dir, ciudad, depto, cp },
      items: cart.map(itemParaPedido),
      total
    });
  }, true);
}

function sistecreditoIniciarCheckout(pedido) {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:99999;display:flex;align-items:center;justify-content:center;color:#fff;font-size:1.1rem;text-align:center;padding:20px;';
  overlay.innerHTML = '<div>⏳ Conectando con Sistecrédito...<br><small style="opacity:.8">No cierres esta ventana</small></div>';
  document.body.appendChild(overlay);

  const cbName = 'sisteCb_' + Date.now();
  const cleanup = () => {
    const s = document.getElementById(cbName + '_script');
    if (s) s.remove();
    delete window[cbName];
    overlay.remove();
  };
  window[cbName] = function (res) {
    cleanup();
    if (res && res.ok && res.redirectUrl) {
      window.location.href = res.redirectUrl;
    } else {
      alert((res && res.error) || 'No se pudo iniciar el pago con Sistecrédito. Intenta de nuevo o elige otro método.');
    }
  };
  const script = document.createElement('script');
  script.id = cbName + '_script';
  script.src = CKR_STOCK_WEBHOOK + '?accion=sistecredito_crear_transaccion'
    + '&callback=' + encodeURIComponent(cbName)
    + '&pedido=' + encodeURIComponent(JSON.stringify(pedido));
  script.onerror = () => { cleanup(); alert('No se pudo conectar con Sistecrédito. Revisa tu conexión e intenta de nuevo.'); };
  document.body.appendChild(script);
  setTimeout(() => {
    if (window[cbName]) { cleanup(); alert('Sistecrédito está tardando demasiado en responder. Intenta de nuevo en un momento.'); }
  }, 45000);
}

// ---- WIDGET DE CUOTAS ADDI EN PRODUCTOS ----
function injectAddiWidgets() {
  document.querySelectorAll('.product-info').forEach(info => {
    const priceEl = info.querySelector('.product-price');
    if (!priceEl || info.querySelector('addi-widget')) return;
    const price = parsePrice(priceEl.textContent);
    if (price < 100000) return;
    const widget = document.createElement('addi-widget');
    widget.setAttribute('price', String(price));
    widget.setAttribute('ally-slug', ADDI_ALLY_SLUG);
    widget.className = 'addi-cuotas';
    priceEl.after(widget);
  });
}


// ---- WOMPI CHECKOUT ----
const WOMPI_PUBLIC_KEY = 'pub_prod_q37sErxb7ePerWO5XBkg8EtkaEtNtedu';
const WOMPI_INTEGRITY_SECRET = 'prod_integrity_MIosK6AhGAV4IQsL3Tv05VSEKhKW4fvW';

async function generateIntegrityHash(reference, amountInCents) {
  const data = `${reference}${amountInCents}COP${WOMPI_INTEGRITY_SECRET}`;
  const encoded = new TextEncoder().encode(data);
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function checkoutWompi() {
  if (cart.length === 0) {
    alert('Tu carrito está vacío. Agrega productos primero.');
    return;
  }
  closeCart();
  showCustomerForm(async ({ nombre, email, tel, dir, ciudad, depto, cp }) => {
    const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
    const amountInCents = total * 100;
    const reference = 'CKR-' + Date.now();
    const integrityHash = await generateIntegrityHash(reference, amountInCents);

    if (typeof fbq !== 'undefined') {
      fbq('track', 'InitiateCheckout', {
        value: total, currency: 'COP',
        num_items: cart.reduce((sum, i) => sum + i.qty, 0),
        content_type: 'product'
      });
    }

    const params = new URLSearchParams({
      'public-key': WOMPI_PUBLIC_KEY,
      'currency': 'COP',
      'amount-in-cents': amountInCents,
      'reference': reference,
      'signature:integrity': integrityHash,
      'redirect-url': 'https://ckrnow.com/?pago=exitoso'
    });

    localStorage.setItem('ckr_pending_payment', JSON.stringify(cart.map(i => i.name)));
    localStorage.setItem('ckr_pending_total', total.toString());
    localStorage.setItem('ckr_pending_order', JSON.stringify({
      cliente: { nombre, email, tel, dir, ciudad, depto, cp },
      items: cart.map(itemParaPedido),
      total,
      metodo: 'wompi'
    }));

    // Usar form submit para evitar bloqueo de navegación async en Safari/móvil
    const form = document.createElement('form');
    form.method = 'GET';
    form.action = 'https://checkout.wompi.co/p/';
    params.forEach((value, key) => {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = key;
      input.value = value;
      form.appendChild(input);
    });
    document.body.appendChild(form);
    form.submit();
  });
}

function closeSuccessModal() {
  document.getElementById('wompiSuccessModal').style.display = 'none';
}

// Detectar retorno desde Wompi con ?pago=exitoso
window.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);

  if (params.get('pago') === 'exitoso') {
    const metodo = params.get('metodo') || 'wompi';
    const _purchaseTotal = parseFloat(localStorage.getItem('ckr_pending_total') || '0');
    localStorage.removeItem('ckr_pending_total');
    if (typeof fbq !== 'undefined') {
      fbq('track', 'Purchase', { value: _purchaseTotal, currency: 'COP', content_type: 'product', content_category: metodo });
    }
    const _pending = JSON.parse(localStorage.getItem('ckr_pending_payment') || '[]');
    if (_pending.length && CKR_STOCK_WEBHOOK) {
      fetch(CKR_STOCK_WEBHOOK, {
        method: 'POST', mode: 'no-cors',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ productos: _pending.join(',') }).toString()
      }).catch(function(){});
      localStorage.removeItem('ckr_pending_payment');
    }
    const _pendingOrder = JSON.parse(localStorage.getItem('ckr_pending_order') || 'null');
    if (_pendingOrder && CKR_STOCK_WEBHOOK) {
      fetch(CKR_STOCK_WEBHOOK, {
        method: 'POST', mode: 'no-cors',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ accion: 'crear_guia', pedido: JSON.stringify(_pendingOrder) }).toString()
      }).catch(function(){});
      localStorage.removeItem('ckr_pending_order');
    }
    cart = [];
    saveCart();
    updateCartBadge();
    const modal = document.getElementById('wompiSuccessModal');
    if (metodo === 'addi') {
      modal.querySelector('h2').textContent = '¡Pago con Addi aprobado!';
      modal.querySelector('p').textContent = 'Tu pedido está confirmado. Te escribiremos por WhatsApp con los detalles del envío.';
    }
    modal.style.display = 'flex';
    history.replaceState({}, '', '/');
  }

  // Link de Instagram/WhatsApp directo → dispara Lead y redirige a WhatsApp
  if (params.get('wa') === '1') {
    if (typeof fbq !== 'undefined') {
      fbq('track', 'Lead', { content_name: 'WhatsApp Instagram' });
    }
    const msg = '¡Hola CKR Boutique! 👗 Vi sus productos en Instagram y quiero más información.';
    window.location.replace('https://wa.me/573017604292?text=' + encodeURIComponent(msg));
  }
});


// ---- ENLACE DIRECTO A PRODUCTO (deep link para historias/redes) ----
// Uso: https://ckrnow.com/#prod-nombre-del-producto (ver id="prod-..." en cada tarjeta)
function scrollToProductFromHash() {
  const hash = window.location.hash;
  if (!hash || !hash.startsWith('#prod-')) return;
  const el = document.querySelector(hash);
  if (!el) return;

  const navbar = document.getElementById('navbar');
  const promoBar = document.querySelector('.promo-bar');
  const offset = (navbar ? navbar.offsetHeight : 0) + (promoBar ? promoBar.offsetHeight : 0) + 16;

  const top = el.getBoundingClientRect().top + window.pageYOffset - offset;
  // behavior:'smooth' combinado con "html{scroll-behavior:smooth}" del CSS
  // se queda pegado sin moverse en algunos navegadores (verificado) — se
  // fuerza el salto instantaneo apagando el scroll-behavior un instante.
  const htmlEl = document.documentElement;
  const prevBehavior = htmlEl.style.scrollBehavior;
  htmlEl.style.scrollBehavior = 'auto';
  window.scrollTo({ top, behavior: 'auto' });
  htmlEl.style.scrollBehavior = prevBehavior;

  el.classList.add('product-highlight');
  setTimeout(() => el.classList.remove('product-highlight'), 2600);
}

// ---- INICIALIZAR ----
document.addEventListener('DOMContentLoaded', () => {
  updateCartBadge();
  setTimeout(() => {
    initSizeButtons();
  }, 600);
  setTimeout(scrollToProductFromHash, 500);
});
// El sitio tiene cientos de imagenes — a los 500ms de DOMContentLoaded
// muchas todavia no han cargado, asi que la pagina no tiene su altura
// final y el calculo de scroll queda corto (se ve "a mitad de camino").
// Recalculamos otra vez cuando TODO (imagenes incluidas) ya cargo.
window.addEventListener('load', () => setTimeout(scrollToProductFromHash, 300));
window.addEventListener('hashchange', scrollToProductFromHash);

// ---- PEDIDO ESPECIAL: marca cada item del pedido que sea "pedido especial" ----
// (producto con el aviso "Pedido especial — llega en 15 a 20 días hábiles" en su
// tarjeta). El backend usa esta marca para NO crear la guia de envio sola, porque
// el producto aun no esta en manos de la propietaria.
function itemEsEspecial(item) {
  const base = String(item.name || '').replace(/\s*\(SALE\)\s*$/, '').trim();
  return Array.from(document.querySelectorAll('.product-card')).some(card => {
    const h3 = card.querySelector('h3');
    if (!h3 || !card.querySelector('.product-shipping-note')) return false;
    const t = h3.textContent.trim();
    return base === t || base.startsWith(t + ' - ');
  });
}
function itemParaPedido(i) {
  const it = { nombre: i.name, talla: i.size, qty: i.qty, precio: i.price };
  if (itemEsEspecial(i)) it.especial = true;
  return it;
}
