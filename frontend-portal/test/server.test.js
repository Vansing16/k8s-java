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

  await t.test('config exposes only runtime frontend settings (no backend service URLs)', () => {
    assert.deepEqual(Object.keys(config).sort(), ['apiBasePath', 'appEnv', 'nodeEnv', 'port', 'version']);
    assert.equal(config.productServiceUrl, undefined);
    assert.equal(config.orderServiceUrl, undefined);
    assert.equal(config.apiBasePath, '/api/v1');
  });

  await t.test('GET /health returns HTTP 200 and healthy status with runtime config', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);

    const body = await res.json();
    assert.equal(body.status, 'UP');
    assert.equal(body.service, 'frontend-portal');
    assert.equal(body.environment, config.appEnv);
    assert.equal(body.apiBasePath, config.apiBasePath);
    assert.ok(body.nodeVersion);
    assert.ok(typeof body.uptimeSeconds === 'number');
  });

  await t.test('GET /runtime-config.js serves dynamic browser config with no-store caching', async () => {
    const origApiBasePath = config.apiBasePath;
    const origAppEnv = config.appEnv;
    config.apiBasePath = '/api/v2';
    config.appEnv = 'production';

    try {
      const res = await fetch(`${baseUrl}/runtime-config.js`);
      assert.equal(res.status, 200);
      assert.ok(res.headers.get('content-type').includes('application/javascript'));
      assert.equal(res.headers.get('cache-control'), 'no-store');

      const js = await res.text();
      assert.ok(js.startsWith('window.__APP_CONFIG__ = '));
      const jsonStr = js.replace(/^window\.__APP_CONFIG__\s*=\s*/, '').replace(/;\s*$/, '');
      assert.deepEqual(JSON.parse(jsonStr), {
        apiBasePath: '/api/v2',
        appEnv: 'production',
        version: config.version
      });
    } finally {
      config.apiBasePath = origApiBasePath;
      config.appEnv = origAppEnv;
    }
  });

  await t.test('GET / serves HTML index page loading runtime-config.js before app.js', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('DevOps Microservices Lab'));
    assert.ok(html.includes('Microservices Health Monitor'));

    const runtimeScriptIdx = html.indexOf('<script src="/runtime-config.js"></script>');
    const appScriptIdx = html.indexOf('<script src="/js/app.js"></script>');
    assert.ok(runtimeScriptIdx > -1, 'runtime-config.js script tag missing');
    assert.ok(appScriptIdx > runtimeScriptIdx, 'runtime-config.js must load before app.js');
  });

  await t.test('GET /orders, GET /products, and GET /devops serve SPA HTML routes', async () => {
    for (const route of ['/products', '/orders', '/devops']) {
      const page = await fetch(`${baseUrl}${route}`);
      assert.equal(page.status, 200);
      const html = await page.text();
      assert.ok(html.includes('DevOps Microservices Lab'));
    }
  });

  await t.test('Unmatched /api/* routes return 404 JSON instead of SPA index.html', async () => {
    for (const reqPath of ['/api/produdscts/', '/api/status', '/api/products', '/api/orders', '/api/v1/products']) {
      const res = await fetch(`${baseUrl}${reqPath}`);
      assert.equal(res.status, 404);
      const body = await res.json();
      assert.deepEqual(body, { error: 'Not Found', path: reqPath });
    }
  });

  await t.test('Non-GET unmatched /api/* requests return 404 JSON', async () => {
    const putRes = await fetch(`${baseUrl}/api/v1/products/1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test', price: 10, stock: 5 })
    });
    assert.equal(putRes.status, 404);
    assert.deepEqual(await putRes.json(), { error: 'Not Found', path: '/api/v1/products/1' });

    const delRes = await fetch(`${baseUrl}/api/v1/orders/501`, { method: 'DELETE' });
    assert.equal(delRes.status, 404);
    assert.deepEqual(await delRes.json(), { error: 'Not Found', path: '/api/v1/orders/501' });
  });
});
