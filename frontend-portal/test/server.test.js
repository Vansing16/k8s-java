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

  await t.test('GET /api/products returns 502 gracefully when product service is offline', async () => {
    const res = await fetch(`${baseUrl}/api/products`);
    assert.equal(res.status, 502);
    const body = await res.json();
    assert.ok(body.error.includes('Product Service unavailable'));
  });

  await t.test('GET /api/orders returns 502 gracefully when order service is offline', async () => {
    const res = await fetch(`${baseUrl}/api/orders`);
    assert.equal(res.status, 502);
    const body = await res.json();
    assert.ok(body.error.includes('Order Service unavailable'));
  });
});
