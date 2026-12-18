# Backend Order Service (Order Processing Microservice)

A production-grade sample microservice built for **Junior DevOps Engineers** to learn and practice CI/CD pipelines, Gradle-based automation, containerization, and orchestration.

---

## 📋 Technical Requirements & Specifications

| Requirement | Specification |
|-------------|---------------|
| **Component** | Order Management & Processing Microservice |
| **Language** | Java (JDK 21 LTS) |
| **Framework** | Spring Boot 3.3.5 |
| **Build Tool** | Gradle 8.10+ (Groovy DSL) |
| **Build Wrapper** | Included (`gradlew`, `gradlew.bat`, `gradle/wrapper/`) |
| **Default Port** | `8082` (Configurable via `SERVER_PORT`) |
| **Health Check** | Spring Boot Actuator (`/actuator/health`) |
| **Metrics / Info**| `/actuator/info` |
| **Test Framework**| JUnit 5, Spring Boot Test, MockMvc |

---

## 🏗️ Architecture & Role

This service manages customer orders, order items, status tracking, and subtotal/total calculations.
- Provides RESTful APIs to view orders, fetch order details, and place new orders.
- Exposes Spring Boot Actuator health checks (`/actuator/health`) for pipeline validation and Kubernetes liveness/readiness probes.
- Connects logically to the product service ecosystem and serves requests routed via the `frontend-portal` (Node.js).

---

## 🚀 Getting Started & Local Development

### 1. Prerequisites
- **JDK 21** installed and configured (`java -version`, `javac -version`).
- Ensure `JAVA_HOME` points to your JDK 21 installation directory.
- Gradle 8+ (or use the included `./gradlew` wrapper, which downloads and runs the exact pinned Gradle version automatically).

### 2. Compile & Run Tests
Execute the unit and integration test suite:
```bash
# Using installed Gradle
gradle test

# Or using the Gradle wrapper
./gradlew test
```
> **CI/CD Note:** Test execution generates HTML and XML test reports at `build/reports/tests/test/index.html` and `build/test-results/test/TEST-*.xml`, which can be published as test results in CI pipelines.

### 3. Package the Executable Artifact (JAR)
Build the production Fat JAR:
```bash
# Build bootable JAR with tests
./gradlew bootJar

# Build bootable JAR skipping tests (for faster docker/CI builds after test stage has passed)
./gradlew bootJar -x test
```
The resulting artifact is located at:
```
build/libs/backend-order-service-1.0.0.jar
```

### 4. Run the Application
```bash
# Run using Java 21 directly
java -jar build/libs/backend-order-service-1.0.0.jar

# Or run via Gradle Spring Boot task
./gradlew bootRun
```

---

## ⚙️ Configuration & Environment Variables

All settings can be overridden via environment variables or CLI arguments:

| Variable | Default Value | Description |
|----------|---------------|-------------|
| `SERVER_PORT` | `8082` | HTTP port the service listens on |
| `PRODUCT_SERVICE_URL` | `http://localhost:8081` | Upstream Product Service endpoint |
| `SPRING_PROFILES_ACTIVE` | `default` | Active Spring profile (e.g. `dev`, `prod`, `test`) |

Example running on a custom port:
```bash
SERVER_PORT=8092 java -jar build/libs/backend-order-service-1.0.0.jar
```

---

## 📡 REST API Documentation & Swagger UI

### 📖 Interactive Swagger UI & OpenAPI 3 Specification
- **Swagger UI:** [`http://localhost:8082/swagger-ui.html`](http://localhost:8082/swagger-ui.html)
- **OpenAPI 3 JSON Spec:** [`http://localhost:8082/v3/api-docs`](http://localhost:8082/v3/api-docs)

---

### 1. Health Probe (Liveness & Readiness)
- **URL:** `GET /actuator/health`
- **Response:** `200 OK`
```json
{
  "status": "UP",
  "components": {
    "diskSpace": {
      "status": "UP"
    },
    "ping": {
      "status": "UP"
    }
  }
}
```

### 2. Get All Orders
- **URL:** `GET /` *(exposed externally as `GET /api/orders` via NGINX Ingress / BFF)*
- **Response:** `200 OK`
```json
[
  {
    "id": 501,
    "customerName": "Alex Developer",
    "customerEmail": "alex@example.com",
    "items": [
      {
        "productId": 1,
        "productName": "DevOps Starter Toolkit",
        "quantity": 1,
        "unitPrice": 49.99,
        "subtotal": 49.99
      }
    ],
    "totalAmount": 49.99,
    "status": "CONFIRMED",
    "createdAt": "2026-11-06T01:29:13.123Z"
  }
]
```

### 3. Get Order By ID
- **URL:** `GET /{id}` *(exposed externally as `GET /api/orders/{id}`)*
- **Response:** `200 OK` or `404 Not Found`

### 4. Create New Order
- **URL:** `POST /` *(exposed externally as `POST /api/orders`)*
- **Headers:** `Content-Type: application/json`
- **Request Body:**
```json
{
  "customerName": "Sarah Connor",
  "customerEmail": "sarah@devopslab.local",
  "items": [
    {
      "productId": 1,
      "productName": "DevOps Starter Toolkit",
      "quantity": 2,
      "unitPrice": 49.99
    }
  ]
}
```
- **Response:** `201 Created`
```json
{
  "id": 502,
  "customerName": "Sarah Connor",
  "customerEmail": "sarah@devopslab.local",
  "items": [
    {
      "productId": 1,
      "productName": "DevOps Starter Toolkit",
      "quantity": 2,
      "unitPrice": 49.99,
      "subtotal": 99.98
    }
  ],
  "totalAmount": 99.98,
  "status": "CONFIRMED",
  "createdAt": "2026-11-06T08:30:00.000Z"
}
```

### 5. Update Order
- **URL:** `PUT /{id}` *(exposed externally as `PUT /api/orders/{id}`)*
- **Headers:** `Content-Type: application/json`
- **Response:** `200 OK` or `404 Not Found`

### 6. Update Order Status
- **URL:** `PATCH /{id}/status?status=COMPLETED` *(exposed externally as `PATCH /api/orders/{id}/status?status=COMPLETED`)*
- **Response:** `200 OK`

### 7. Delete Order
- **URL:** `DELETE /{id}` *(exposed externally as `DELETE /api/orders/{id}`)*
- **Response:** `204 No Content` or `404 Not Found`

---

## 🛠️ DevOps & CI/CD Pipeline Implementation Guide

As a junior DevOps engineer, your objective is to design a CI/CD pipeline and containerize this service. Here are the key technical requirements to consider:

### Recommended Pipeline Stages:
1. **Lint & Static Code Analysis:**
   - Run Gradle check tasks (`./gradlew check`).
2. **Automated Testing:**
   - Execute `./gradlew test`.
   - Publish JUnit XML test results from `build/test-results/test/`.
   - Fail pipeline if tests fail.
3. **Artifact Packaging:**
   - Execute `./gradlew bootJar -x test`.
   - The output is `build/libs/backend-order-service-1.0.0.jar`.
4. **Containerization (Your Task!):**
   - Write a multi-stage `Dockerfile`:
     - **Stage 1 (Builder):** Use Gradle / JDK 21 image, copy Gradle wrapper (`gradlew`, `gradle/`), leverage layer caching for dependencies.
     - **Stage 2 (Runtime):** Use minimal `eclipse-temurin:21-jre-alpine` runtime.
     - Copy `backend-order-service-1.0.0.jar` into the container.
     - Enforce **non-root user** execution.
     - Expose port `8082`.
     - Configure `HEALTHCHECK` with `/actuator/health`.
5. **Vulnerability Scanning:**
   - Scan container image with Trivy or Grype.
6. **Deployment:**
   - Deploy container and verify `/actuator/health` returns `{"status":"UP"}`.
