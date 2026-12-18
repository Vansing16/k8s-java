# Frontend Portal (Node.js 22 Web Dashboard & BFF)

A responsive, modern web dashboard and Backend-For-Frontend (BFF) built with **Node.js 22**, designed specifically for **Junior DevOps Engineers** to practice CI/CD pipelines, containerization, and microservice integration.

---

## 📋 Technical Requirements & Specifications

| Requirement | Specification |
|-------------|---------------|
| **Component** | Web UI Portal & Backend-For-Frontend (BFF) |
| **Runtime** | Node.js 22 LTS (`>=22.0.0`) |
| **Package Manager** | npm (v9+ / v10+) |
| **Framework** | Express.js 4.21+ |
| **Default Port** | `3000` (Configurable via `PORT`) |
| **Health Check** | `GET /health` |
| **Aggregator Status** | `GET /api/status` (Polls both Java microservices) |
| **Testing** | Node.js native test runner (`node --test`) & `npm test` |

---

## 🏗️ Architecture & Role

The Frontend Portal serves two essential functions:
1. **Interactive Web Dashboard:** Serves a responsive HTML5/CSS3/Vanilla JS interface showing real-time health badges for the Java microservices, an interactive product catalog, and an order management interface.
2. **Backend-For-Frontend (BFF):** Provides REST proxy endpoints and an aggregated status endpoint (`/api/status`) that queries both Java microservices:
   - Product Catalog Service (`http://localhost:8081`)
   - Order Processing Service (`http://localhost:8082`)

---

## 🚀 Getting Started & Local Development

### 1. Prerequisites
- **Node.js 22 LTS** (`node -v` should show `v22.x.x`).
- **npm** (`npm -v`).

### 2. Install Dependencies
Always use `npm ci` in CI/CD pipelines for clean, deterministic builds from `package-lock.json`:
```bash
# In CI/CD pipelines (clean install based on lockfile):
npm ci

# For local development:
npm install
```

### 3. Run Automated Tests
Execute the automated test suite:
```bash
npm test
```
> **CI/CD Note:** Tests run via Node's native test runner (`node --test test/*.test.js`), testing endpoints, health probes, and error resilience when downstream microservices are offline.

### 4. Start the Application
```bash
# Start in production mode
npm start

# Or start in watch/development mode
npm run dev
```
Open your browser and navigate to:
```
http://localhost:3000
```

---

## ⚙️ Configuration & Environment Variables

All settings are configured via environment variables:

| Variable | Default Value | Description |
|----------|---------------|-------------|
| `PORT` | `3000` | Port on which the frontend server listens |
| `NODE_ENV` | `development` | Environment mode (`production` or `development`) |
| `PRODUCT_SERVICE_URL` | `http://localhost:8081` | URL of the Java Maven Product Service |
| `ORDER_SERVICE_URL` | `http://localhost:8082` | URL of the Java Gradle Order Service |

Example running in production connected to containerized or remote backend services:
```bash
PORT=80 \
NODE_ENV=production \
PRODUCT_SERVICE_URL=http://product-service:8081 \
ORDER_SERVICE_URL=http://order-service:8082 \
node server.js
```

---

## 📡 Endpoints Specification

### 1. Health Probe (Liveness & Readiness)
- **URL:** `GET /health`
- **Response:** `200 OK`
```json
{
  "status": "UP",
  "service": "frontend-portal",
  "nodeVersion": "v22.x.x",
  "environment": "production",
  "uptimeSeconds": 120,
  "timestamp": "2026-11-06T08:30:00.000Z"
}
```

### 2. Microservices Aggregated Status Check
- **URL:** `GET /api/status`
- **Response:** `200 OK`
```json
{
  "frontend": {
    "status": "UP",
    "port": 3000,
    "nodeVersion": "v22.x.x",
    "timestamp": "2026-11-06T08:30:00.000Z"
  },
  "productService": {
    "url": "http://localhost:8081",
    "status": "UP",
    "latencyMs": 12,
    "details": { "status": "UP" }
  },
  "orderService": {
    "url": "http://localhost:8082",
    "status": "UP",
    "latencyMs": 8,
    "details": { "status": "UP" }
  }
}
```

### 3. Products Proxy
- `GET /api/products` &rarr; Forwards to `${PRODUCT_SERVICE_URL}/`
- `POST /api/products` &rarr; Forwards to `${PRODUCT_SERVICE_URL}/`
- `GET / PUT / DELETE /api/products/{id}` &rarr; Forwards to `${PRODUCT_SERVICE_URL}/{id}`

### 4. Orders Proxy
- `GET /api/orders` &rarr; Forwards to `${ORDER_SERVICE_URL}/`
- `POST /api/orders` &rarr; Forwards to `${ORDER_SERVICE_URL}/`
- `GET / PUT / DELETE /api/orders/{id}` &rarr; Forwards to `${ORDER_SERVICE_URL}/{id}`
- `PATCH /api/orders/{id}/status` &rarr; Forwards to `${ORDER_SERVICE_URL}/{id}/status`

---

## 🛠️ DevOps & CI/CD Pipeline Implementation Guide

As a junior DevOps engineer, your objective is to design a CI/CD pipeline and containerize this service. Here are the key technical requirements to consider:

### Recommended Pipeline Stages:
1. **Security Audit & Linting:**
   - Run `npm audit --audit-level=high`.
2. **Automated Testing:**
   - Run `npm test`.
   - Gate the pipeline on test failures.
3. **Containerization (Your Task!):**
   - Write a multi-stage `Dockerfile`:
     - Base image: `node:22-alpine` (minimal, secure attack surface).
     - Install dependencies with `npm ci --omit=dev`.
     - Run as the built-in non-root user `USER node`.
     - Handle Linux process signals properly (`SIGTERM` and `SIGINT` graceful shutdown are already built into `server.js`).
     - Expose port `3000`.
     - Configure container `HEALTHCHECK` with `http://localhost:3000/health`.
4. **Vulnerability Scanning:**
   - Scan container image with Trivy or Grype.
5. **Deployment:**
   - Deploy container and verify `/health` returns `{"status":"UP"}`.
