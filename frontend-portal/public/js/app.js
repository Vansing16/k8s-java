const RUNTIME_CONFIG = window.__APP_CONFIG__ || {};
const API_BASE_PATH = String(
  RUNTIME_CONFIG.apiBasePath !== undefined ? RUNTIME_CONFIG.apiBasePath : '/api/v1'
).trim().replace(/\/+$/, '');
const PRODUCTS_API = `${API_BASE_PATH}/products`;
const ORDERS_API = `${API_BASE_PATH}/orders`;

let cachedProducts = [];
let cachedOrders = [];
let pendingDeleteAction = null;

const ROUTES = {
  '/': 'page-dashboard',
  '/products': 'page-products',
  '/orders': 'page-orders',
  '/devops': 'page-devops'
};

document.addEventListener('DOMContentLoaded', async () => {
  applyRuntimeApiLabels();
  setupRouter();
  setupModals();
  setupFilters();
  setupForms();

  // Render initial route based on current URL pathname
  navigateTo(window.location.pathname, false);

  // Initial data load
  await Promise.all([checkSystemStatus(), loadProducts(), loadOrders()]);

  // Poll health every 15 seconds
  setInterval(checkSystemStatus, 15000);

  document.getElementById('refresh-status-btn').addEventListener('click', async () => {
    showToast('Refreshing health status & database records...', 'info');
    await Promise.all([checkSystemStatus(), loadProducts(), loadOrders()]);
  });

  document.getElementById('refresh-products-btn').addEventListener('click', () => {
    loadProducts();
    showToast('Reloaded products from PostgreSQL', 'info');
  });

  document.getElementById('refresh-orders-btn').addEventListener('click', () => {
    loadOrders();
    showToast('Reloaded orders from PostgreSQL', 'info');
  });
});

function applyRuntimeApiLabels() {
  const productLabelIds = ['product-api-path', 'guide-product-api-path'];
  const orderLabelIds = ['order-api-path', 'guide-order-api-path'];
  productLabelIds.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = PRODUCTS_API;
  });
  orderLabelIds.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.textContent = ORDERS_API;
  });
}

// Client-Side History API Router (/, /products, /orders, /devops)
function normalizeRoute(pathname) {
  if (!pathname || pathname === '/') return '/';
  const cleaned = pathname.replace(/\/+$/, '');
  return ROUTES[cleaned] ? cleaned : '/';
}

function navigateTo(pathname, pushHistory = true) {
  const route = normalizeRoute(pathname);
  if (pushHistory && window.location.pathname !== route) {
    window.history.pushState({ route }, '', route);
  }

  // Toggle active nav links
  document.querySelectorAll('.nav-tabs [data-route]').forEach((link) => {
    link.classList.toggle('active', link.getAttribute('data-route') === route);
  });

  // Toggle active page section
  const targetPageId = ROUTES[route];
  document.querySelectorAll('.page-view').forEach((section) => {
    section.classList.toggle('active', section.id === targetPageId);
  });
}

function setupRouter() {
  document.body.addEventListener('click', (e) => {
    const routeLink = e.target.closest('[data-route]');
    if (!routeLink) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

    e.preventDefault();
    const targetRoute = routeLink.getAttribute('data-route');
    closeAllModals();
    navigateTo(targetRoute, true);
  });

  window.addEventListener('popstate', () => {
    navigateTo(window.location.pathname, false);
  });
}

// Modals Management
function closeAllModals() {
  document.querySelectorAll('.modal.open').forEach((m) => m.classList.remove('open'));
}

function setupModals() {
  // Product modal triggers
  document.getElementById('open-product-modal-btn').addEventListener('click', () => openProductModal());
  document.getElementById('dash-add-product-btn').addEventListener('click', () => {
    navigateTo('/products');
    openProductModal();
  });
  document.getElementById('close-product-modal').addEventListener('click', closeAllModals);
  document.getElementById('cancel-product-modal').addEventListener('click', closeAllModals);

  // Order modal triggers
  document.getElementById('open-order-modal-btn').addEventListener('click', () => openOrderModal());
  document.getElementById('dash-add-order-btn').addEventListener('click', () => {
    navigateTo('/orders');
    openOrderModal();
  });
  document.getElementById('close-order-modal').addEventListener('click', closeAllModals);
  document.getElementById('cancel-order-modal').addEventListener('click', closeAllModals);

  // Confirm delete modal triggers
  document.getElementById('close-confirm-modal').addEventListener('click', closeAllModals);
  document.getElementById('cancel-confirm-btn').addEventListener('click', closeAllModals);
  document.getElementById('confirm-delete-btn').addEventListener('click', async () => {
    if (typeof pendingDeleteAction === 'function') {
      const btn = document.getElementById('confirm-delete-btn');
      btn.disabled = true;
      btn.textContent = 'Deleting...';
      try {
        await pendingDeleteAction();
        closeAllModals();
      } finally {
        btn.disabled = false;
        btn.textContent = 'Delete';
        pendingDeleteAction = null;
      }
    }
  });

  // Close modal when clicking backdrop
  document.querySelectorAll('.modal').forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeAllModals();
    });
  });
}

function openConfirmDeleteModal(title, message, onConfirm) {
  document.getElementById('confirm-modal-title').textContent = title;
  document.getElementById('confirm-modal-message').textContent = message;
  pendingDeleteAction = onConfirm;
  document.getElementById('confirm-modal').classList.add('open');
}

// Open Product Modal for Create or Edit
function openProductModal(product = null) {
  const form = document.getElementById('product-form');
  form.reset();

  const titleEl = document.getElementById('product-modal-title');
  const saveBtn = document.getElementById('save-product-btn');

  if (product) {
    titleEl.textContent = `Edit Product #${product.id}`;
    saveBtn.textContent = 'Update Product';
    document.getElementById('prod-id').value = product.id;
    document.getElementById('prod-name').value = product.name || '';
    document.getElementById('prod-desc').value = product.description || '';
    document.getElementById('prod-price').value = product.price;
    document.getElementById('prod-stock').value = product.stock;
    document.getElementById('prod-category').value = product.category || '';
  } else {
    titleEl.textContent = 'Add New Product';
    saveBtn.textContent = 'Create Product';
    document.getElementById('prod-id').value = '';
  }

  document.getElementById('product-modal').classList.add('open');
}

// Open Order Modal for Create, Pre-Selected Product Order, or Edit
function openOrderModal(order = null, preselectedProductId = null) {
  const form = document.getElementById('order-form');
  form.reset();

  const titleEl = document.getElementById('order-modal-title');
  const saveBtn = document.getElementById('save-order-btn');
  const itemsContainer = document.getElementById('order-items-container');
  itemsContainer.innerHTML = '';

  const hint = document.getElementById('no-products-hint');
  hint.style.display = cachedProducts.length === 0 ? 'block' : 'none';

  if (order) {
    titleEl.textContent = `Edit Order #${order.id}`;
    saveBtn.textContent = 'Update Order';
    document.getElementById('order-id').value = order.id;
    document.getElementById('order-customer-name').value = order.customerName || '';
    document.getElementById('order-customer-email').value = order.customerEmail || '';
    document.getElementById('order-status-select').value = order.status || 'CONFIRMED';

    const items = order.items && order.items.length > 0 ? order.items : [null];
    items.forEach((item) => addOrderItemRow(item));
  } else {
    titleEl.textContent = 'Place New Order';
    saveBtn.textContent = 'Submit Order';
    document.getElementById('order-id').value = '';
    document.getElementById('order-status-select').value = 'CONFIRMED';

    if (preselectedProductId) {
      const prod = cachedProducts.find((p) => p.id === Number(preselectedProductId));
      addOrderItemRow(prod ? { productId: prod.id, productName: prod.name, unitPrice: prod.price, quantity: 1 } : null);
    } else {
      addOrderItemRow(null);
    }
  }

  calculateOrderTotal();
  document.getElementById('order-modal').classList.add('open');
}

function addOrderItemRow(existingItem = null) {
  const container = document.getElementById('order-items-container');
  const row = document.createElement('div');
  row.className = 'order-item-row';

  const select = document.createElement('select');
  select.className = 'order-item-product';
  select.required = true;
  select.innerHTML = '<option value="">-- Choose a product --</option>';

  let matchedInCatalog = false;
  cachedProducts.forEach((p) => {
    const option = document.createElement('option');
    option.value = p.id;
    option.textContent = `#${p.id} ${p.name} ($${Number(p.price).toFixed(2)}) - ${p.stock} in stock`;
    option.dataset.price = p.price;
    option.dataset.name = p.name;
    if (existingItem && Number(existingItem.productId) === Number(p.id)) {
      option.selected = true;
      matchedInCatalog = true;
    }
    select.appendChild(option);
  });

  // Preserve historical item even if its product was deleted from catalog
  if (existingItem && existingItem.productId && !matchedInCatalog) {
    const fallback = document.createElement('option');
    fallback.value = existingItem.productId;
    fallback.textContent = `#${existingItem.productId} ${existingItem.productName || 'Archived Item'} ($${Number(existingItem.unitPrice).toFixed(2)})`;
    fallback.dataset.price = existingItem.unitPrice;
    fallback.dataset.name = existingItem.productName || 'Archived Item';
    fallback.selected = true;
    select.appendChild(fallback);
  }

  const qtyInput = document.createElement('input');
  qtyInput.type = 'number';
  qtyInput.className = 'order-item-qty';
  qtyInput.min = '1';
  qtyInput.required = true;
  qtyInput.value = existingItem && existingItem.quantity ? existingItem.quantity : 1;

  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.className = 'btn btn-danger remove-item-btn';
  removeBtn.title = 'Remove line item';
  removeBtn.innerHTML = '&times;';
  removeBtn.addEventListener('click', () => {
    if (container.querySelectorAll('.order-item-row').length <= 1) {
      showToast('An order must have at least one item.', 'error');
      return;
    }
    row.remove();
    calculateOrderTotal();
  });

  select.addEventListener('change', calculateOrderTotal);
  qtyInput.addEventListener('input', calculateOrderTotal);

  row.appendChild(select);
  row.appendChild(qtyInput);
  row.appendChild(removeBtn);
  container.appendChild(row);
}

function calculateOrderTotal() {
  const rows = document.querySelectorAll('#order-items-container .order-item-row');
  let sum = 0;
  rows.forEach((row) => {
    const select = row.querySelector('.order-item-product');
    const qtyInput = row.querySelector('.order-item-qty');
    const selectedOption = select.options[select.selectedIndex];
    if (selectedOption && selectedOption.dataset.price) {
      const price = parseFloat(selectedOption.dataset.price) || 0;
      const qty = parseInt(qtyInput.value, 10) || 0;
      sum += price * qty;
    }
  });
  document.getElementById('order-calc-total').textContent = `$${sum.toFixed(2)}`;
}

async function probeHealth(url) {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal
    });
    const latencyMs = Date.now() - start;
    const details = await res.json().catch(() => null);
    if (res.ok) {
      return {
        status: (details && details.status) || 'UP',
        latencyMs,
        details
      };
    }
    return {
      status: (details && details.status) || 'DEGRADED',
      latencyMs,
      details
    };
  } catch (err) {
    return {
      status: 'DOWN',
      latencyMs: null,
      details: { error: err.message }
    };
  } finally {
    clearTimeout(timer);
  }
}

// Health Status Checking directly through NGINX Ingress (including PostgreSQL DB component from Spring Actuator)
async function checkSystemStatus() {
  const [frontend, product, order] = await Promise.all([
    probeHealth('/health'),
    probeHealth(`${PRODUCTS_API}/actuator/health`),
    probeHealth(`${ORDERS_API}/actuator/health`)
  ]);

  updateStatusPill('frontend-status', frontend.status, pillClassFor(frontend.status));

  // Product Service
  updateStatusPill('product-status', product.status, pillClassFor(product.status));
  document.getElementById('product-latency').textContent = product.latencyMs !== null ? `Latency: ${product.latencyMs} ms` : 'Latency: Offline';
  document.getElementById('product-db-status').textContent = extractDbLabel(product.details);

  // Order Service
  updateStatusPill('order-status', order.status, pillClassFor(order.status));
  document.getElementById('order-latency').textContent = order.latencyMs !== null ? `Latency: ${order.latencyMs} ms` : 'Latency: Offline';
  document.getElementById('order-db-status').textContent = extractDbLabel(order.details);
}

function pillClassFor(status) {
  if (status === 'UP') return 'status-up';
  if (status === 'DEGRADED') return 'status-degraded';
  return 'status-down';
}

function extractDbLabel(details) {
  const dbComp = details && details.components && details.components.db;
  if (!dbComp) return 'Offline / Unknown';
  const dbName = (dbComp.details && dbComp.details.database) || 'Database';
  return `${dbName} (${dbComp.status})`;
}

function updateStatusPill(elementId, text, className) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.textContent = text;
  el.className = `status-pill ${className}`;
}

// Dashboard KPI Updater
function updateDashboardKpis() {
  document.getElementById('nav-products-count').textContent = cachedProducts.length;
  document.getElementById('nav-orders-count').textContent = cachedOrders.length;

  const totalStock = cachedProducts.reduce((acc, p) => acc + (Number(p.stock) || 0), 0);
  document.getElementById('kpi-total-products').textContent = cachedProducts.length;
  document.getElementById('kpi-total-stock').textContent = `${totalStock} total units in stock`;

  const activeOrders = cachedOrders.filter((o) => o.status === 'CONFIRMED' || o.status === 'PENDING').length;
  const totalRevenue = cachedOrders
    .filter((o) => o.status !== 'CANCELLED')
    .reduce((acc, o) => acc + (parseFloat(o.totalAmount) || 0), 0);

  document.getElementById('kpi-total-orders').textContent = cachedOrders.length;
  document.getElementById('kpi-active-orders').textContent = `${activeOrders} active (pending / confirmed)`;
  document.getElementById('kpi-total-revenue').textContent = `$${totalRevenue.toFixed(2)}`;
}

// Filters Setup
function setupFilters() {
  document.getElementById('product-search-input').addEventListener('input', renderProducts);
  document.getElementById('product-category-filter').addEventListener('change', renderProducts);
  document.getElementById('order-search-input').addEventListener('input', renderOrders);
  document.getElementById('order-status-filter').addEventListener('change', renderOrders);
}

function populateCategoryFilter() {
  const select = document.getElementById('product-category-filter');
  const currentVal = select.value;
  const categories = Array.from(new Set(cachedProducts.map((p) => (p.category || 'General').trim()).filter(Boolean))).sort();

  select.innerHTML = '<option value="ALL">All Categories</option>';
  categories.forEach((cat) => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    if (cat === currentVal) opt.selected = true;
    select.appendChild(opt);
  });
}

// Load & Render Products (READ)
async function loadProducts() {
  const container = document.getElementById('products-list');
  try {
    const res = await fetch(PRODUCTS_API);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const products = await res.json();
    cachedProducts = products.sort((a, b) => Number(a.id) - Number(b.id));
    populateCategoryFilter();
    updateDashboardKpis();
    renderProducts();
  } catch (err) {
    container.innerHTML = `
      <div class="loading-state" style="color: #f87171;">
        ⚠️ Failed to connect to Product Catalog Service.<br>
        <small>${escapeHtml(err.message)}</small>
      </div>`;
  }
}

function renderProducts() {
  const container = document.getElementById('products-list');
  const query = document.getElementById('product-search-input').value.trim().toLowerCase();
  const catFilter = document.getElementById('product-category-filter').value;

  const filtered = cachedProducts.filter((p) => {
    const cat = (p.category || 'General').trim();
    if (catFilter !== 'ALL' && cat !== catFilter) return false;
    if (!query) return true;
    return (
      String(p.id).includes(query) ||
      (p.name || '').toLowerCase().includes(query) ||
      (p.description || '').toLowerCase().includes(query) ||
      cat.toLowerCase().includes(query)
    );
  });

  if (cachedProducts.length === 0) {
    container.innerHTML = '<div class="loading-state">No products in database yet. Click "+ Add Product" above!</div>';
    return;
  }

  if (filtered.length === 0) {
    container.innerHTML = '<div class="loading-state">No products match your search/filter.</div>';
    return;
  }

  container.innerHTML = filtered.map((p) => {
    const stockClass = p.stock === 0 ? 'stock-out' : p.stock <= 5 ? 'stock-low' : '';
    return `
      <div class="product-card">
        <div>
          <div class="product-top-row">
            <span class="product-category">${escapeHtml(p.category || 'General')}</span>
            <span class="product-id-tag">#${p.id}</span>
          </div>
          <h4 class="product-title">${escapeHtml(p.name)}</h4>
          <p class="product-desc">${escapeHtml(p.description || 'No description provided.')}</p>
        </div>
        <div>
          <div class="product-footer">
            <div class="product-price">$${parseFloat(p.price).toFixed(2)}</div>
            <div class="product-stock ${stockClass}">Stock: <strong>${p.stock}</strong></div>
          </div>
          <div class="product-actions">
            <button type="button" class="btn btn-outline btn-sm" data-action="order-product" data-id="${p.id}">🛒 Order</button>
            <button type="button" class="btn btn-secondary btn-sm" data-action="edit-product" data-id="${p.id}">✏️ Edit</button>
            <button type="button" class="btn btn-danger btn-sm" data-action="delete-product" data-id="${p.id}">🗑️ Delete</button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// Load & Render Orders (READ)
async function loadOrders() {
  const tbody = document.getElementById('orders-tbody');
  try {
    const res = await fetch(ORDERS_API);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    cachedOrders = await res.json();
    updateDashboardKpis();
    renderOrders();
  } catch (err) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="loading-state" style="color: #f87171;">
          ⚠️ Failed to connect to Order Processing Service.<br>
          <small>${escapeHtml(err.message)}</small>
        </td>
      </tr>`;
  }
}

function renderOrders() {
  const tbody = document.getElementById('orders-tbody');
  const query = document.getElementById('order-search-input').value.trim().toLowerCase();
  const statusFilter = document.getElementById('order-status-filter').value;

  const filtered = cachedOrders.filter((o) => {
    if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
    if (!query) return true;
    const itemsText = (o.items || []).map((i) => i.productName || '').join(' ').toLowerCase();
    return (
      String(o.id).includes(query) ||
      (o.customerName || '').toLowerCase().includes(query) ||
      (o.customerEmail || '').toLowerCase().includes(query) ||
      itemsText.includes(query)
    );
  });

  if (cachedOrders.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="loading-state">No orders in database yet. Click "+ Place New Order" above!</td></tr>';
    return;
  }

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="loading-state">No orders match your search/filter.</td></tr>';
    return;
  }

  const statuses = ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'];

  tbody.innerHTML = filtered.map((o) => {
    const itemsHtml = (o.items || []).map((i) =>
      `<span>${escapeHtml(i.productName || `Product #${i.productId}`)} <code>x${i.quantity}</code> ($${parseFloat(i.unitPrice || 0).toFixed(2)})</span>`
    ).join('');

    const statusOptions = statuses.map((st) =>
      `<option value="${st}" ${o.status === st ? 'selected' : ''}>${st}</option>`
    ).join('');

    return `
      <tr>
        <td><code>#${o.id}</code></td>
        <td>
          <div class="customer-cell">
            <strong>${escapeHtml(o.customerName)}</strong>
            <span class="customer-email">${escapeHtml(o.customerEmail)}</span>
          </div>
        </td>
        <td><div class="items-list-cell">${itemsHtml || 'N/A'}</div></td>
        <td><strong>$${parseFloat(o.totalAmount || 0).toFixed(2)}</strong></td>
        <td>
          <select class="status-select-inline order-${o.status}" data-action="quick-status" data-id="${o.id}" aria-label="Order Status">
            ${statusOptions}
          </select>
        </td>
        <td style="color: var(--text-muted); font-size: 0.8rem;">${o.createdAt ? new Date(o.createdAt).toLocaleString() : '-'}</td>
        <td>
          <div class="table-actions">
            <button type="button" class="btn btn-secondary btn-sm" data-action="edit-order" data-id="${o.id}">✏️ Edit</button>
            <button type="button" class="btn btn-danger btn-sm" data-action="delete-order" data-id="${o.id}">🗑️ Delete</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// Setup CRUD Forms & Delegated Action Buttons
function setupForms() {
  // Delegated clicks for Product cards (Order / Edit / Delete)
  document.getElementById('products-list').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const product = cachedProducts.find((p) => Number(p.id) === id);
    if (!product) return;

    const action = btn.dataset.action;
    if (action === 'order-product') {
      navigateTo('/orders');
      openOrderModal(null, product.id);
    } else if (action === 'edit-product') {
      openProductModal(product);
    } else if (action === 'delete-product') {
      openConfirmDeleteModal(
        `Delete Product #${product.id}`,
        `Are you sure you want to permanently delete "${product.name}" from PostgreSQL?`,
        () => deleteProductById(product.id, product.name)
      );
    }
  });

  // Delegated clicks & status changes for Orders table
  const ordersTbody = document.getElementById('orders-tbody');
  ordersTbody.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const order = cachedOrders.find((o) => Number(o.id) === id);
    if (!order) return;

    if (btn.dataset.action === 'edit-order') {
      openOrderModal(order);
    } else if (btn.dataset.action === 'delete-order') {
      openConfirmDeleteModal(
        `Delete Order #${order.id}`,
        `Are you sure you want to permanently delete Order #${order.id} for "${order.customerName}"?`,
        () => deleteOrderById(order.id)
      );
    }
  });

  ordersTbody.addEventListener('change', async (e) => {
    const select = e.target.closest('select[data-action="quick-status"]');
    if (!select) return;
    const id = Number(select.dataset.id);
    const newStatus = select.value;
    await quickUpdateOrderStatus(id, newStatus);
  });

  // Add item row button in Order Modal
  document.getElementById('add-order-item-btn').addEventListener('click', () => {
    addOrderItemRow(null);
  });

  // Product Form Submit (CREATE POST / UPDATE PUT)
  const productForm = document.getElementById('product-form');
  productForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById('save-product-btn');
    const editingId = document.getElementById('prod-id').value.trim();
    const isEdit = Boolean(editingId);

    saveBtn.disabled = true;
    saveBtn.textContent = isEdit ? 'Updating...' : 'Creating...';

    const payload = {
      name: document.getElementById('prod-name').value.trim(),
      description: document.getElementById('prod-desc').value.trim(),
      price: parseFloat(document.getElementById('prod-price').value),
      stock: parseInt(document.getElementById('prod-stock').value, 10),
      category: document.getElementById('prod-category').value.trim() || 'General'
    };

    try {
      const url = isEdit ? `${PRODUCTS_API}/${editingId}` : PRODUCTS_API;
      const method = isEdit ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || errBody.message || `HTTP ${res.status}`);
      }

      const saved = await res.json();
      showToast(
        isEdit ? `Product #${saved.id} "${saved.name}" updated!` : `Product #${saved.id} "${saved.name}" created!`,
        'success'
      );
      closeAllModals();
      productForm.reset();
      await loadProducts();
    } catch (err) {
      showToast(`Failed to save product: ${err.message}`, 'error');
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = isEdit ? 'Update Product' : 'Create Product';
    }
  });

  // Order Form Submit (CREATE POST / UPDATE PUT)
  const orderForm = document.getElementById('order-form');
  orderForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById('save-order-btn');
    const editingId = document.getElementById('order-id').value.trim();
    const isEdit = Boolean(editingId);

    const rows = Array.from(document.querySelectorAll('#order-items-container .order-item-row'));
    const items = [];
    for (const row of rows) {
      const select = row.querySelector('.order-item-product');
      const qtyInput = row.querySelector('.order-item-qty');
      const opt = select.options[select.selectedIndex];
      if (!opt || !opt.value) {
        showToast('Please select a product for every line item.', 'error');
        return;
      }
      items.push({
        productId: parseInt(opt.value, 10),
        productName: opt.dataset.name,
        quantity: parseInt(qtyInput.value, 10),
        unitPrice: parseFloat(opt.dataset.price)
      });
    }

    const payload = {
      customerName: document.getElementById('order-customer-name').value.trim(),
      customerEmail: document.getElementById('order-customer-email').value.trim(),
      status: document.getElementById('order-status-select').value,
      items
    };

    saveBtn.disabled = true;
    saveBtn.textContent = isEdit ? 'Updating...' : 'Submitting...';

    try {
      const url = isEdit ? `${ORDERS_API}/${editingId}` : ORDERS_API;
      const method = isEdit ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || errBody.message || `HTTP ${res.status}`);
      }

      const saved = await res.json();
      showToast(
        isEdit ? `Order #${saved.id} updated successfully!` : `Order #${saved.id} placed successfully!`,
        'success'
      );
      closeAllModals();
      orderForm.reset();
      await loadOrders();
    } catch (err) {
      showToast(`Failed to save order: ${err.message}`, 'error');
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = isEdit ? 'Update Order' : 'Submit Order';
    }
  });
}

// DELETE Product
async function deleteProductById(id, name) {
  try {
    const res = await fetch(`${PRODUCTS_API}/${id}`, { method: 'DELETE' });
    if (!res.ok && res.status !== 204) {
      throw new Error(`HTTP ${res.status}`);
    }
    showToast(`Deleted Product #${id} ("${name}")`, 'success');
    await loadProducts();
  } catch (err) {
    showToast(`Failed to delete product #${id}: ${err.message}`, 'error');
  }
}

// PATCH Quick Order Status
async function quickUpdateOrderStatus(id, status) {
  try {
    const res = await fetch(`${ORDERS_API}/${id}/status?status=${encodeURIComponent(status)}`, {
      method: 'PATCH'
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    showToast(`Order #${id} status updated to ${status}`, 'success');
    await loadOrders();
  } catch (err) {
    showToast(`Failed to update status for Order #${id}: ${err.message}`, 'error');
    await loadOrders();
  }
}

// DELETE Order
async function deleteOrderById(id) {
  try {
    const res = await fetch(`${ORDERS_API}/${id}`, { method: 'DELETE' });
    if (!res.ok && res.status !== 204) {
      throw new Error(`HTTP ${res.status}`);
    }
    showToast(`Deleted Order #${id}`, 'success');
    await loadOrders();
  } catch (err) {
    showToast(`Failed to delete order #${id}: ${err.message}`, 'error');
  }
}

// Toast helper
function showToast(message, type = 'info') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast show toast-${type}`;
  setTimeout(() => {
    toast.className = 'toast';
  }, 4000);
}

// Escape HTML helper
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
