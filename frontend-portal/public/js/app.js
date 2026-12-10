let cachedProducts = [];

document.addEventListener('DOMContentLoaded', () => {
  setupTabs();
  setupModals();
  setupForms();

  // Initial Data Load
  checkSystemStatus();
  loadProducts();
  loadOrders();

  // Polling status every 15 seconds
  setInterval(checkSystemStatus, 15000);

  document.getElementById('refresh-status-btn').addEventListener('click', () => {
    checkSystemStatus();
    loadProducts();
    loadOrders();
    showToast('Refreshing services status & data...', 'info');
  });
});

// Tab Management
function setupTabs() {
  const tabs = document.querySelectorAll('.tab-btn');
  tabs.forEach(btn => {
    btn.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

      btn.classList.add('active');
      const targetId = `tab-${btn.dataset.tab}`;
      const targetEl = document.getElementById(targetId);
      if (targetEl) targetEl.classList.add('active');
    });
  });
}

// Modal Management
function setupModals() {
  // Product Modal
  const prodModal = document.getElementById('product-modal');
  document.getElementById('open-product-modal-btn').addEventListener('click', () => {
    prodModal.classList.add('open');
  });
  document.getElementById('close-product-modal').addEventListener('click', () => {
    prodModal.classList.remove('open');
  });
  document.getElementById('cancel-product-modal').addEventListener('click', () => {
    prodModal.classList.remove('open');
  });

  // Order Modal
  const orderModal = document.getElementById('order-modal');
  document.getElementById('open-order-modal-btn').addEventListener('click', () => {
    populateProductSelect();
    orderModal.classList.add('open');
  });
  document.getElementById('close-order-modal').addEventListener('click', () => {
    orderModal.classList.remove('open');
  });
  document.getElementById('cancel-order-modal').addEventListener('click', () => {
    orderModal.classList.remove('open');
  });
}

// Health Status Checking
async function checkSystemStatus() {
  try {
    const res = await fetch('/api/status');
    const data = await res.json();

    // Frontend status
    updateStatusPill('frontend-status', 'UP', 'status-up');

    // Product Service Status
    const prodStatus = data.productService.status;
    const prodLatency = data.productService.latencyMs;
    const prodPillClass = prodStatus === 'UP' ? 'status-up' : prodStatus === 'DEGRADED' ? 'status-degraded' : 'status-down';
    updateStatusPill('product-status', prodStatus, prodPillClass);
    document.getElementById('product-latency').textContent = prodLatency !== null ? `Latency: ${prodLatency} ms` : 'Latency: Offline';

    // Order Service Status
    const orderStatus = data.orderService.status;
    const orderLatency = data.orderService.latencyMs;
    const orderPillClass = orderStatus === 'UP' ? 'status-up' : orderStatus === 'DEGRADED' ? 'status-degraded' : 'status-down';
    updateStatusPill('order-status', orderStatus, orderPillClass);
    document.getElementById('order-latency').textContent = orderLatency !== null ? `Latency: ${orderLatency} ms` : 'Latency: Offline';
  } catch (err) {
    updateStatusPill('frontend-status', 'ERROR', 'status-down');
    updateStatusPill('product-status', 'UNKNOWN', 'status-down');
    updateStatusPill('order-status', 'UNKNOWN', 'status-down');
  }
}

function updateStatusPill(elementId, text, className) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.textContent = text;
  el.className = `status-pill ${className}`;
}

// Load Products
async function loadProducts() {
  const container = document.getElementById('products-list');
  try {
    const res = await fetch('/api/products');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const products = await res.json();
    cachedProducts = products;

    if (products.length === 0) {
      container.innerHTML = '<div class="loading-state">No products found. Add one above!</div>';
      return;
    }

    container.innerHTML = products.map(p => `
      <div class="product-card">
        <div>
          <div class="product-category">${escapeHtml(p.category || 'General')}</div>
          <h4 class="product-title">${escapeHtml(p.name)}</h4>
          <p class="product-desc">${escapeHtml(p.description || 'No description provided.')}</p>
        </div>
        <div class="product-footer">
          <div class="product-price">$${parseFloat(p.price).toFixed(2)}</div>
          <div class="product-stock">In Stock: <strong>${p.stock}</strong></div>
        </div>
      </div>
    `).join('');
  } catch (err) {
    container.innerHTML = `
      <div class="loading-state" style="color: #f87171;">
        ⚠️ Failed to connect to Product Catalog Service (Port 8081).<br>
        <small>${escapeHtml(err.message)}</small>
      </div>`;
  }
}

// Load Orders
async function loadOrders() {
  const tbody = document.getElementById('orders-tbody');
  try {
    const res = await fetch('/api/orders');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const orders = await res.json();

    if (orders.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="loading-state">No orders yet. Place an order above!</td></tr>';
      return;
    }

    tbody.innerHTML = orders.map(o => {
      const itemsSummary = (o.items || []).map(i => `${escapeHtml(i.productName)} (x${i.quantity})`).join(', ');
      return `
        <tr>
          <td><code>#${o.id}</code></td>
          <td>${escapeHtml(o.customerName)}</td>
          <td>${escapeHtml(o.customerEmail)}</td>
          <td>${itemsSummary || 'N/A'}</td>
          <td><strong>$${parseFloat(o.totalAmount || 0).toFixed(2)}</strong></td>
          <td><span class="order-badge order-${o.status}">${o.status}</span></td>
          <td style="color: var(--text-muted); font-size: 0.8rem;">${new Date(o.createdAt).toLocaleString()}</td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="loading-state" style="color: #f87171;">
          ⚠️ Failed to connect to Order Processing Service (Port 8082).<br>
          <small>${escapeHtml(err.message)}</small>
        </td>
      </tr>`;
  }
}

// Populate product select for Order Form
function populateProductSelect() {
  const select = document.getElementById('order-product-select');
  select.innerHTML = '<option value="">-- Choose a product --</option>';

  cachedProducts.forEach(p => {
    const option = document.createElement('option');
    option.value = p.id;
    option.textContent = `${p.name} ($${parseFloat(p.price).toFixed(2)}) - ${p.stock} in stock`;
    option.dataset.price = p.price;
    option.dataset.stock = p.stock;
    option.dataset.name = p.name;
    select.appendChild(option);
  });
}

// Setup Forms
function setupForms() {
  // Product Form
  const productForm = document.getElementById('product-form');
  productForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById('save-product-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';

    const payload = {
      name: document.getElementById('prod-name').value.trim(),
      description: document.getElementById('prod-desc').value.trim(),
      price: parseFloat(document.getElementById('prod-price').value),
      stock: parseInt(document.getElementById('prod-stock').value, 10),
      category: document.getElementById('prod-category').value.trim() || 'General'
    };

    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) throw new Error(`Server returned HTTP ${res.status}`);
      const created = await res.json();
      showToast(`Product "${created.name}" created successfully!`, 'success');
      document.getElementById('product-modal').classList.remove('open');
      productForm.reset();
      loadProducts();
    } catch (err) {
      showToast(`Error creating product: ${err.message}`, 'error');
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Product';
    }
  });

  // Order Calculation & Submission
  const productSelect = document.getElementById('order-product-select');
  const quantityInput = document.getElementById('order-quantity');
  const totalDisplay = document.getElementById('order-calc-total');

  function calculateOrderTotal() {
    const selectedOption = productSelect.options[productSelect.selectedIndex];
    if (!selectedOption || !selectedOption.dataset.price) {
      totalDisplay.textContent = '$0.00';
      return;
    }
    const price = parseFloat(selectedOption.dataset.price);
    const qty = parseInt(quantityInput.value, 10) || 0;
    const total = price * qty;
    totalDisplay.textContent = `$${total.toFixed(2)}`;
  }

  productSelect.addEventListener('change', calculateOrderTotal);
  quantityInput.addEventListener('input', calculateOrderTotal);

  const orderForm = document.getElementById('order-form');
  orderForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById('save-order-btn');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Submitting...';

    const selectedOption = productSelect.options[productSelect.selectedIndex];
    if (!selectedOption || !selectedOption.value) {
      showToast('Please select a valid product.', 'error');
      saveBtn.disabled = false;
      saveBtn.textContent = 'Submit Order';
      return;
    }

    const payload = {
      customerName: document.getElementById('order-customer-name').value.trim(),
      customerEmail: document.getElementById('order-customer-email').value.trim(),
      items: [
        {
          productId: parseInt(selectedOption.value, 10),
          productName: selectedOption.dataset.name,
          quantity: parseInt(quantityInput.value, 10),
          unitPrice: parseFloat(selectedOption.dataset.price)
        }
      ]
    };

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.message || `HTTP ${res.status}`);
      }

      const created = await res.json();
      showToast(`Order #${created.id} placed successfully!`, 'success');
      document.getElementById('order-modal').classList.remove('open');
      orderForm.reset();
      totalDisplay.textContent = '$0.00';
      loadOrders();
      loadProducts(); // Refresh stock
    } catch (err) {
      showToast(`Failed to place order: ${err.message}`, 'error');
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Submit Order';
    }
  });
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
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
