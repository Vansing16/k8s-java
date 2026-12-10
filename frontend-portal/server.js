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

// Upstream Services Connectivity & Health Status Aggregator
app.get('/api/status', async (req, res) => {
  const results = {
    frontend: {
      status: 'UP',
      port: config.port,
      nodeVersion: process.version,
      timestamp: new Date().toISOString()
    },
    productService: {
      url: config.productServiceUrl,
      status: 'UNKNOWN',
      latencyMs: null,
      details: null
    },
    orderService: {
      url: config.orderServiceUrl,
      status: 'UNKNOWN',
      latencyMs: null,
      details: null
    }
  };

  // Check Product Service Health
  try {
    const start = Date.now();
    const response = await fetch(`${config.productServiceUrl}/actuator/health`, {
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
    const response = await fetch(`${config.orderServiceUrl}/actuator/health`, {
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

// Proxy to Product Service (Maven, Java 21)
app.get('/api/products', async (req, res) => {
  try {
    const response = await fetch(`${config.productServiceUrl}/api/products`, {
      signal: AbortSignal.timeout(5000)
    });
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (err) {
    res.status(502).json({
      error: 'Product Service unavailable',
      message: err.message,
      targetUrl: config.productServiceUrl
    });
  }
});

app.post('/api/products', async (req, res) => {
  try {
    const response = await fetch(`${config.productServiceUrl}/api/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body),
      signal: AbortSignal.timeout(5000)
    });
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (err) {
    res.status(502).json({
      error: 'Product Service unavailable',
      message: err.message,
      targetUrl: config.productServiceUrl
    });
  }
});

// Proxy to Order Service (Gradle, Java 21)
app.get('/api/orders', async (req, res) => {
  try {
    const response = await fetch(`${config.orderServiceUrl}/api/orders`, {
      signal: AbortSignal.timeout(5000)
    });
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (err) {
    res.status(502).json({
      error: 'Order Service unavailable',
      message: err.message,
      targetUrl: config.orderServiceUrl
    });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const response = await fetch(`${config.orderServiceUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body),
      signal: AbortSignal.timeout(5000)
    });
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (err) {
    res.status(502).json({
      error: 'Order Service unavailable',
      message: err.message,
      targetUrl: config.orderServiceUrl
    });
  }
});

// Fallback to SPA index.html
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
