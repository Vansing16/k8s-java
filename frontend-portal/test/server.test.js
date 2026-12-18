const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const app = require('../server');
const config = require('../config');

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

  await t.test('Proxies /api/products and /api/orders to root / paths on upstream services', async () => {
    const productRequests = [];
    const orderRequests = [];

    const createMockServer = (log) => http.createServer((req, res) => {
      log.push({ method: req.method, url: req.url });
      if (req.url === '/actuator/health') {
        res.writeHead(200, { 'Content-Type': 'application/json', Connection: 'close' });
        return res.end(JSON.stringify({ status: 'UP' }));
      }
      if (req.method === 'DELETE') {
        res.writeHead(204, { Connection: 'close' });
        return res.end();
      }
      res.writeHead(200, { 'Content-Type': 'application/json', Connection: 'close' });
      return res.end(JSON.stringify({ method: req.method, path: req.url }));
    });

    const mockProductServer = createMockServer(productRequests);
    const mockOrderServer = createMockServer(orderRequests);

    await new Promise((resolve) => mockProductServer.listen(0, '127.0.0.1', resolve));
    await new Promise((resolve) => mockOrderServer.listen(0, '127.0.0.1', resolve));

    const origProductUrl = config.productServiceUrl;
    const origOrderUrl = config.orderServiceUrl;
    config.productServiceUrl = `http://127.0.0.1:${mockProductServer.address().port}/`;
    config.orderServiceUrl = `http://127.0.0.1:${mockOrderServer.address().port}/`;

    try {
      const prodList = await fetch(`${baseUrl}/api/products`);
      assert.equal(prodList.status, 200);
      assert.deepEqual(await prodList.json(), { method: 'GET', path: '/' });

      const prodPut = await fetch(`${baseUrl}/api/products/1`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Test', price: 10, stock: 5 })
      });
      assert.equal(prodPut.status, 200);
      assert.deepEqual(await prodPut.json(), { method: 'PUT', path: '/1' });

      const prodDel = await fetch(`${baseUrl}/api/products/1`, { method: 'DELETE' });
      assert.equal(prodDel.status, 204);

      const orderList = await fetch(`${baseUrl}/api/orders`);
      assert.equal(orderList.status, 200);
      assert.deepEqual(await orderList.json(), { method: 'GET', path: '/' });

      const orderPatch = await fetch(`${baseUrl}/api/orders/501/status?status=COMPLETED`, {
        method: 'PATCH'
      });
      assert.equal(orderPatch.status, 200);
      assert.deepEqual(await orderPatch.json(), { method: 'PATCH', path: '/501/status?status=COMPLETED' });

      const statusRes = await fetch(`${baseUrl}/api/status`);
      assert.equal(statusRes.status, 200);
      const statusBody = await statusRes.json();
      assert.equal(statusBody.productService.status, 'UP');
      assert.equal(statusBody.orderService.status, 'UP');

      assert.deepEqual(productRequests, [
        { method: 'GET', url: '/' },
        { method: 'PUT', url: '/1' },
        { method: 'DELETE', url: '/1' },
        { method: 'GET', url: '/actuator/health' }
      ]);
      assert.deepEqual(orderRequests, [
        { method: 'GET', url: '/' },
        { method: 'PATCH', url: '/501/status?status=COMPLETED' },
        { method: 'GET', url: '/actuator/health' }
      ]);
    } finally {
      config.productServiceUrl = origProductUrl;
      config.orderServiceUrl = origOrderUrl;
      await new Promise((resolve) => mockProductServer.close(resolve));
      await new Promise((resolve) => mockOrderServer.close(resolve));
    }
  });
});
