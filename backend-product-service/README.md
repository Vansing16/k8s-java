# Backend Product Service (Product Catalog Microservice)

A production-grade sample microservice built for **Junior DevOps Engineers** to learn and practice CI/CD pipelines, automated testing, containerization, and orchestration.

---

## 📋 Technical Requirements & Specifications

| Requirement | Specification |
|-------------|---------------|
| **Component** | Product Catalog & Inventory Microservice |
| **Language** | Java (JDK 21 LTS) |
| **Framework** | Spring Boot 3.3.5 |
| **Build Tool** | Apache Maven 3.9+ |
| **Build Wrapper** | Included (`mvnw`, `mvnw.cmd`, `.mvn/wrapper/`) |
| **Default Port** | `8081` (Configurable via `SERVER_PORT`) |
| **Health Check** | Spring Boot Actuator (`/actuator/health`) |
| **Metrics / Info**| `/actuator/info` |
| **Test Framework**| JUnit 5, Spring Boot Test, MockMvc |

---

## 🏗️ Architecture & Role

This service manages the product catalog and available inventory for the DevOps Lab platform.
- Provides RESTful APIs to query products, fetch specific items, and add new products.
- Exposes health endpoints (`/actuator/health`) used by CI/CD pipelines (smoke tests) and container orchestrators (Kubernetes liveness and readiness probes).
- Acts as an upstream dependency for the `frontend-portal` (Node.js).

---

## 🚀 Getting Started & Local Development

### 1. Prerequisites
- **JDK 21** installed and configured (`java -version`, `javac -version`).
- Ensure `JAVA_HOME` points to your JDK 21 installation directory.
- Maven 3.9+ (or use the included `./mvnw` wrapper).

### 2. Compile & Run Tests
Execute the unit and integration test suite:
```bash
# Using installed Maven
mvn test

# Or using the Maven wrapper
./mvnw test
```
> **CI/CD Note:** Test execution generates XML reports at `target/surefire-reports/TEST-*.xml`, which can be published as test results in Jenkins, GitLab CI, or GitHub Actions.

### 3. Package the Executable Artifact (JAR)
Build the production Fat JAR:
```bash
# Build JAR while running tests
mvn clean package

# Build JAR skipping tests (for faster docker/CI builds after test stage has passed)
mvn clean package -DskipTests
```
The resulting artifact is located at:
```
target/backend-product-service.jar
```

### 4. Run the Application
```bash
# Run using Java 21 directly
java -jar target/backend-product-service.jar

# Or run via Maven Spring Boot plugin
mvn spring-boot:run
```

---

## ⚙️ Configuration & Environment Variables

All settings can be overridden via environment variables or CLI arguments:

| Variable | Default Value | Description |
|----------|---------------|-------------|
| `SERVER_PORT` | `8081` | HTTP port the service listens on |
| `SPRING_PROFILES_ACTIVE` | `default` | Active Spring profile (e.g. `dev`, `prod`, `test`) |

Example running on a custom port:
```bash
SERVER_PORT=8090 java -jar target/backend-product-service.jar
```

---

## 📡 REST API Documentation & Swagger UI

### 📖 Interactive Swagger UI & OpenAPI 3 Specification
- **Swagger UI:** [`http://localhost:8081/swagger-ui.html`](http://localhost:8081/swagger-ui.html)
- **OpenAPI 3 JSON Spec:** [`http://localhost:8081/v3/api-docs`](http://localhost:8081/v3/api-docs)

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

### 2. Get All Products
- **URL:** `GET /` *(exposed externally as `GET /api/products` via NGINX Ingress / BFF)*
- **Response:** `200 OK`
```json
[
  {
    "id": 1,
    "name": "DevOps Starter Toolkit",
    "description": "Complete guide and boilerplate scripts for CI/CD",
    "price": 49.99,
    "stock": 25,
    "category": "Software"
  }
]
```

### 3. Get Product By ID
- **URL:** `GET /{id}` *(exposed externally as `GET /api/products/{id}`)*
- **Response:** `200 OK` or `404 Not Found`
```json
{
  "id": 1,
  "name": "DevOps Starter Toolkit",
  "description": "Complete guide and boilerplate scripts for CI/CD",
  "price": 49.99,
  "stock": 25,
  "category": "Software"
}
```

### 4. Create New Product
- **URL:** `POST /` *(exposed externally as `POST /api/products`)*
- **Headers:** `Content-Type: application/json`
- **Request Body:**
```json
{
  "name": "ArgoCD Enterprise Support",
  "description": "GitOps automated release cluster support",
  "price": 199.99,
  "stock": 10,
  "category": "GitOps"
}
```
- **Response:** `201 Created`

### 5. Update Product
- **URL:** `PUT /{id}` *(exposed externally as `PUT /api/products/{id}`)*
- **Headers:** `Content-Type: application/json`
- **Response:** `200 OK` or `404 Not Found`

### 6. Update Stock
- **URL:** `PUT /{id}/stock?quantity=2` *(exposed externally as `PUT /api/products/{id}/stock?quantity=2`)*
- **Response:** `200 OK`

### 7. Delete Product
- **URL:** `DELETE /{id}` *(exposed externally as `DELETE /api/products/{id}`)*
- **Response:** `204 No Content` or `404 Not Found`

---

## 🛠️ DevOps & CI/CD Pipeline Implementation Guide

As a junior DevOps engineer, your objective is to design a CI/CD pipeline and containerize this service. Here are the key technical requirements to consider:

### Recommended Pipeline Stages:
1. **Lint & Static Code Analysis:**
   - Verify code formatting and check for syntax issues.
2. **Automated Testing:**
   - Execute `mvn test`.
   - Collect and publish JUnit test report artifacts from `target/surefire-reports/`.
   - Gate the pipeline on test failures (fail build if any test fails).
3. **Artifact Packaging:**
   - Execute `mvn clean package -DskipTests`.
   - Store or cache `target/backend-product-service.jar`.
4. **Containerization (Your Task!):**
   - Write a multi-stage `Dockerfile`:
     - **Stage 1 (Builder):** Use `maven:3.9-eclipse-temurin-21` or download dependencies using `./mvnw`.
     - **Stage 2 (Runtime):** Use a lightweight JRE base image (e.g., `eclipse-temurin:21-jre-alpine`).
     - Copy only the compiled `target/backend-product-service.jar` into the runtime container.
     - Enforce security best practice: run as a **non-root user**.
     - Expose port `8081`.
     - Add container `HEALTHCHECK` pointing to `http://localhost:8081/actuator/health`.
5. **Vulnerability Scanning:**
   - Scan container image using Trivy, Grype, or Docker Scout.
6. **Deployment:**
   - Deploy to target environment and verify health probe responds `UP`.
