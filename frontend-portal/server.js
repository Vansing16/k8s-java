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
    environment: config.appEnv,
    apiBasePath: config.apiBasePath,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString()
  });
});

// Runtime browser configuration injected from container environment (e.g. Kubernetes ConfigMap)
app.get('/runtime-config.js', (req, res) => {
  const runtimeConfig = {
    apiBasePath: config.apiBasePath,
    appEnv: config.appEnv,
    version: config.version
  };
  const payload = JSON.stringify(runtimeConfig).replace(/</g, '\\u003c');
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.send(`window.__APP_CONFIG__ = ${payload};\n`);
});

// Return 404 JSON for unmatched /api/* paths
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not Found', path: req.originalUrl });
});

// Fallback to SPA index.html for client-side routes (/products, /orders, /devops, /)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server if executed directly
if (require.main === module) {
  const server = app.listen(config.port, () => {
    console.log(`=================================================`);
    console.log(`Frontend Portal running on http://localhost:${config.port}`);
    console.log(`Environment: ${config.appEnv} (NODE_ENV=${config.nodeEnv})`);
    console.log(`API Base Path: ${config.apiBasePath}`);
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
