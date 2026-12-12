const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../server');

test('Frontend Portal Test Suite', async (t) => {
  let server;
  let baseUrl;

  t.before(async () => {
    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        const port = server.address().port;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  t.after(async () => {
    await new Promise((resolve) => {
      if (server) {
        server.close(resolve);
      } else {
        resolve();
      }
    });
  });

  await t.test('GET /health returns HTTP 200 and healthy status', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);

    const body = await res.json();
    assert.equal(body.status, 'UP');
    assert.equal(body.service, 'frontend-portal');
    assert.ok(body.nodeVersion);
    assert.ok(typeof body.uptimeSeconds === 'number');
  });

  await t.test('GET /api/status returns aggregated structure for all services', async () => {
    const res = await fetch(`${baseUrl}/api/status`);
    assert.equal(res.status, 200);

    const body = await res.json();
    assert.ok(body.frontend);
    assert.equal(body.frontend.status, 'UP');
    assert.ok(body.productService);
    assert.ok(body.orderService);
  });

  await t.test('GET / serves HTML index page', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('DevOps Microservices Lab'));
    assert.ok(html.includes('Microservices Health Monitor'));
  });

  await t.test('GET /orders and GET /products serve SPA HTML routes', async () => {
    const prodPage = await fetch(`${baseUrl}/products`);
    assert.equal(prodPage.status, 200);
    const prodHtml = await prodPage.text();
    assert.ok(prodHtml.includes('DevOps Microservices Lab'));

    const orderPage = await fetch(`${baseUrl}/orders`);
    assert.equal(orderPage.status, 200);
    const orderHtml = await orderPage.text();
    assert.ok(orderHtml.includes('DevOps Microservices Lab'));
  });

  await t.test('GET /api/products returns 502 gracefully when product service is offline', async () => {
    const res = await fetch(`${baseUrl}/api/products`);
    assert.equal(res.status, 502);
    const body = await res.json();
    assert.ok(body.error.includes('Product Service unavailable'));
  });

  await t.test('PUT and DELETE /api/products/:id proxy and return 502 when product service is offline', async () => {
    const putRes = await fetch(`${baseUrl}/api/products/1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test', price: 10, stock: 5 })
    });
    assert.equal(putRes.status, 502);

    const delRes = await fetch(`${baseUrl}/api/products/1`, { method: 'DELETE' });
    assert.equal(delRes.status, 502);
  });

  await t.test('GET /api/orders returns 502 gracefully when order service is offline', async () => {
    const res = await fetch(`${baseUrl}/api/orders`);
    assert.equal(res.status, 502);
    const body = await res.json();
    assert.ok(body.error.includes('Order Service unavailable'));
  });

  await t.test('PUT and DELETE /api/orders/:id proxy and return 502 when order service is offline', async () => {
    const putRes = await fetch(`${baseUrl}/api/orders/501`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ customerName: 'Test', customerEmail: 't@example.com', items: [] })
    });
    assert.equal(putRes.status, 502);

    const delRes = await fetch(`${baseUrl}/api/orders/501`, { method: 'DELETE' });
    assert.equal(delRes.status, 502);
  });
});
