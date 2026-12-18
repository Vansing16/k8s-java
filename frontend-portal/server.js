const express = require('express');
const path = require('path');
const config = require('./config');

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Request logging middleware for CI/CD observability
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} - ${duration}ms`);
    }
  });
  next();
});

// Liveness/Readiness Health Check for CI/CD and Orchestrators (K8s, ECS, Docker Swarm)
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'UP',
    service: 'frontend-portal',
    nodeVersion: process.version,
    environment: config.nodeEnv,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

function normalizeBaseUrl(url) {
  return String(url || '').replace(/\/+$/, '');
}

// Upstream Services Connectivity & Health Status Aggregator
app.get('/api/status', async (req, res) => {
  const productBaseUrl = normalizeBaseUrl(config.productServiceUrl);
  const orderBaseUrl = normalizeBaseUrl(config.orderServiceUrl);

  const results = {
    frontend: {
      status: 'UP',
      port: config.port,
      nodeVersion: process.version,
      timestamp: new Date().toISOString()
    },
    productService: {
      url: productBaseUrl,
      status: 'UNKNOWN',
      latencyMs: null,
      details: null
    },
    orderService: {
      url: orderBaseUrl,
      status: 'UNKNOWN',
      latencyMs: null,
      details: null
    }
  };

  // Check Product Service Health
  try {
    const start = Date.now();
    const response = await fetch(`${productBaseUrl}/actuator/health`, {
      signal: AbortSignal.timeout(3000)
    });
    results.productService.latencyMs = Date.now() - start;
    if (response.ok) {
      results.productService.status = 'UP';
      results.productService.details = await response.json();
    } else {
      results.productService.status = 'DEGRADED';
      results.productService.details = { httpStatus: response.status };
    }
  } catch (err) {
    results.productService.status = 'DOWN';
    results.productService.details = { error: err.message };
  }

  // Check Order Service Health
  try {
    const start = Date.now();
    const response = await fetch(`${orderBaseUrl}/actuator/health`, {
      signal: AbortSignal.timeout(3000)
    });
    results.orderService.latencyMs = Date.now() - start;
    if (response.ok) {
      results.orderService.status = 'UP';
      results.orderService.details = await response.json();
    } else {
      results.orderService.status = 'DEGRADED';
      results.orderService.details = { httpStatus: response.status };
    }
  } catch (err) {
    results.orderService.status = 'DOWN';
    results.orderService.details = { error: err.message };
  }

  res.json(results);
});

// Generic BFF Proxy helper supporting full CRUD (GET, POST, PUT, PATCH, DELETE)
async function proxyUpstream(req, res, targetBaseUrl, serviceLabel) {
  try {
    const fetchOptions = {
      method: req.method,
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(5000)
    };

    if (['POST', 'PUT', 'PATCH'].includes(req.method) && req.body && Object.keys(req.body).length > 0) {
      fetchOptions.headers['Content-Type'] = 'application/json';
      fetchOptions.body = JSON.stringify(req.body);
    }

    const baseUrl = normalizeBaseUrl(targetBaseUrl);
    const upstreamPath = req.url.startsWith('/') ? req.url : `/${req.url}`;
    const response = await fetch(`${baseUrl}${upstreamPath}`, fetchOptions);

    if (response.status === 204) {
      return res.status(204).end();
    }

    const text = await response.text();
    if (!text) {
      return res.status(response.status).end();
    }

    try {
      return res.status(response.status).json(JSON.parse(text));
    } catch {
      return res.status(response.status).send(text);
    }
  } catch (err) {
    return res.status(502).json({
      error: `${serviceLabel} unavailable`,
      message: err.message,
      targetUrl: targetBaseUrl
    });
  }
}

// Proxy all CRUD operations to Product Service (Maven, Java 21)
app.use('/api/products', (req, res) => proxyUpstream(req, res, config.productServiceUrl, 'Product Service'));

// Proxy all CRUD operations to Order Service (Gradle, Java 21)
app.use('/api/orders', (req, res) => proxyUpstream(req, res, config.orderServiceUrl, 'Order Service'));

// Fallback to SPA index.html for client-side routes (/products, /orders, /devops, /)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server if executed directly
if (require.main === module) {
  const server = app.listen(config.port, () => {
    console.log(`=================================================`);
    console.log(`Frontend Portal running on http://localhost:${config.port}`);
    console.log(`Environment: ${config.nodeEnv}`);
    console.log(`Product Service Target: ${config.productServiceUrl}`);
    console.log(`Order Service Target:   ${config.orderServiceUrl}`);
    console.log(`=================================================`);
  });

  // Graceful shutdown
  const shutdown = (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(() => {
      console.log('Frontend Portal HTTP server closed.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

module.exports = app;
