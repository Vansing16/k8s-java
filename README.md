# DevOps CI/CD Lab: Full-Stack Microservices Architecture

Welcome to the **DevOps CI/CD Lab** repository! This codebase is engineered specifically for **Junior DevOps Engineers** to learn, design, and implement end-to-end CI/CD pipelines, containerization workflows, artifact management, and microservice orchestration.

---

## 🏛️ System Architecture

```
                             +-------------------------------+
                             |        Browser / Client       |
                             +---------------+---------------+
                                             |
                                             v (HTTP :3000)
                             +-------------------------------+
                             |        frontend-portal        |
                             |   (Node.js 22 LTS + Express)  |
                             |   Web Dashboard & BFF Proxy   |
                             +-------+---------------+-------+
                                     |               |
             +-----------------------+               +-----------------------+
             | (HTTP :8081)                                  | (HTTP :8082)
             v                                               v
+-----------------------------+                 +-----------------------------+
|   backend-product-service   |                 |    backend-order-service    |
|   (Java 21 + Spring Boot)   |                 |   (Java 21 + Spring Boot)   |
|   Compiler / Build: MAVEN   |                 |   Compiler / Build: GRADLE  |
+-----------------------------+                 +-----------------------------+
```

---

## 📦 Microservices Overview & Specifications

| Service | Directory | Language & Runtime | Build System | Port | Health Check | Swagger UI |
|---|---|---|---|---|---|---|
| **Product Service** | [`backend-product-service/`](./backend-product-service/) | Java (JDK 21 LTS) | **Apache Maven 3.9+** (with wrapper `./mvnw`) | `8081` | `GET /actuator/health` | [`/swagger-ui.html`](http://localhost:8081/swagger-ui.html) |
| **Order Service** | [`backend-order-service/`](./backend-order-service/) | Java (JDK 21 LTS) | **Gradle 8.10+** (with wrapper `./gradlew`) | `8082` | `GET /actuator/health` | [`/swagger-ui.html`](http://localhost:8082/swagger-ui.html) |
| **Frontend Portal** | [`frontend-portal/`](./frontend-portal/) | Node.js (v22 LTS) | **npm** | `3000` | `GET /health` | N/A (Web UI) |

Each application directory contains an in-depth `README.md` detailing its runtime specifications, dependencies, testing gates, and operational configuration:
- [Product Service Documentation](./backend-product-service/README.md)
- [Order Service Documentation](./backend-order-service/README.md)
- [Frontend Portal Documentation](./frontend-portal/README.md)

---

## ⚡ Quick Start: Running Locally

### Step 1: Start Product Service (Maven + Java 21)
```bash
cd backend-product-service
./mvnw clean package -DskipTests
java -jar target/backend-product-service.jar
```
*(Runs on port `8081`)*

### Step 2: Start Order Service (Gradle + Java 21)
```bash
cd backend-order-service
./gradlew bootJar -x test
java -jar build/libs/backend-order-service-1.0.0.jar
```
*(Runs on port `8082`)*

### Step 3: Start Frontend Portal (Node.js 22)
```bash
cd frontend-portal
npm install
npm start
```
*(Runs on port `3000`)*

### Step 4: Access the System
Open your web browser and navigate to:
**`http://localhost:3000`**

You will see:
1. Real-time health monitoring cards with live latency for each microservice.
2. An interactive product catalog where you can browse and add new products.
3. An order placement and tracking interface.
4. A built-in DevOps & CI/CD reference guide tab.

---

## 🧪 Automated Testing Across the Stack

Every service includes automated unit and integration tests ready for CI pipeline verification:

```bash
# 1. Test Product Service (Maven / JUnit 5)
cd backend-product-service && ./mvnw test

# 2. Test Order Service (Gradle / JUnit 5)
cd backend-order-service && ./gradlew test

# 3. Test Frontend Portal (Node.js 22 Test Runner)
cd frontend-portal && npm test
```

---

## 🎯 The DevOps Mission: Challenges for Junior DevOps Engineers

> **Notice:** By design, **no `Dockerfile` or `docker-compose.yml` is provided in this repository**. Your mission as a DevOps engineer is to design and implement them yourself following industry best practices!

### Exercise 1: Containerization (Dockerfiles)
Write an optimized, secure `Dockerfile` for each of the 3 services:
1. **Multi-Stage Builds:** Separate build dependencies (JDK, Maven, Gradle) from runtime (minimal JRE or Alpine).
2. **Layer Caching:** Copy dependency manifests (`pom.xml`, `build.gradle`, `package.json`) before copying source code.
3. **Security:** Run applications as a non-root user (e.g. `USER node` or dedicated unprivileged user).
4. **Health Checks:** Add `HEALTHCHECK` instructions targeting the respective `/health` or `/actuator/health` endpoints.

### Exercise 2: Multi-Container Orchestration (Docker Compose / Kubernetes)
1. Write a `docker-compose.yml` to spin up all 3 containers on a custom bridge network.
2. Configure environment variables so `frontend-portal` can reach `http://product-service:8081` and `http://order-service:8082`.
3. (Optional) Convert the compose services into Kubernetes `Deployment`, `Service`, and `Ingress` manifests.

### Exercise 3: CI/CD Pipeline Construction (GitHub Actions, GitLab CI, or Jenkins)
Design a CI/CD pipeline with the following stages:
1. **Lint & Code Quality:** Syntax validation.
2. **Automated Testing:** Run `mvn test`, `./gradlew test`, and `npm test`. Archive JUnit test results.
3. **Artifact Build:** Build JARs and package assets.
4. **Image Build & Tagging:** Build Docker images with git commit SHA tags.
5. **Security Scanning:** Scan images for CVEs using Trivy or Grype.
6. **Continuous Deployment:** Deploy to staging/production and perform automated smoke tests using `curl http://.../health`.

---

## 📂 Repository Directory Tree

```
devops-lab/
├── README.md                           # Main architecture & DevOps onboarding guide
├── .gitignore                          # Clean repository ignore rules
├── backend-product-service/             # Microservice 1: Java 21 + Maven
│   ├── pom.xml                         # Maven dependencies & build definitions
│   ├── mvnw / mvnw.cmd                 # Maven wrapper executable scripts
│   ├── .mvn/wrapper/                   # Maven wrapper properties & binaries
│   ├── README.md                       # Service specifications & CI/CD guide
│   └── src/
│       ├── main/java/com/devopslab/product/
│       │   ├── ProductServiceApplication.java
│       │   ├── controller/ProductController.java
│       │   ├── model/Product.java
│       │   ├── repository/ProductRepository.java
│       │   └── service/ProductService.java
│       ├── main/resources/
│       │   └── application.yml
│       └── test/java/com/devopslab/product/
│           ├── ProductServiceApplicationTests.java
│           └── controller/ProductControllerTest.java
├── backend-order-service/               # Microservice 2: Java 21 + Gradle
│   ├── build.gradle                    # Gradle build script & dependencies
│   ├── settings.gradle                 # Gradle settings
│   ├── gradlew / gradlew.bat           # Gradle wrapper executable scripts
│   ├── gradle/wrapper/                 # Gradle wrapper properties & jar
│   ├── README.md                       # Service specifications & CI/CD guide
│   └── src/
│       ├── main/java/com/devopslab/order/
│       │   ├── OrderServiceApplication.java
│       │   ├── controller/OrderController.java
│       │   ├── model/Order.java, OrderItem.java, OrderStatus.java
│       │   ├── repository/OrderRepository.java
│       │   └── service/OrderService.java
│       ├── main/resources/
│       │   └── application.yml
│       └── test/java/com/devopslab/order/
│           ├── OrderServiceApplicationTests.java
│           └── controller/OrderControllerTest.java
└── frontend-portal/                    # Web Frontend: Node.js 22 + Express
    ├── package.json                    # Node dependencies, scripts & engines
    ├── README.md                       # Frontend specifications & CI/CD guide
    ├── server.js                       # Express BFF server & signal handlers
    ├── config.js                       # Environment configuration
    ├── public/                         # Modern responsive UI
    │   ├── index.html                  # Dashboard & modal layouts
    │   ├── css/style.css               # Clean styling
    │   └── js/app.js                   # Health monitoring & REST integration
    └── test/
        └── server.test.js              # Native automated test suite
```
