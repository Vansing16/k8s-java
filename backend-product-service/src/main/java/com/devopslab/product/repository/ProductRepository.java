package com.devopslab.product.repository;

import com.devopslab.product.model.Product;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

@Repository
public class ProductRepository {

    private final ConcurrentHashMap<Long, Product> store = new ConcurrentHashMap<>();
    private final AtomicLong idGenerator = new AtomicLong(100);

    public ProductRepository() {
        // Seed initial DevOps-themed sample data
        save(new Product(1L, "DevOps Starter Toolkit", "Complete guide and boilerplate scripts for CI/CD", new BigDecimal("49.99"), 25, "Software"));
        save(new Product(2L, "Kubernetes Node Subscription", "Managed cluster node with 4 vCPU and 16GB RAM", new BigDecimal("120.00"), 10, "Infrastructure"));
        save(new Product(3L, "Container Registry Storage", "Secure artifact storage with image vulnerability scanning", new BigDecimal("15.50"), 100, "Cloud Services"));
        save(new Product(4L, "CI/CD Build Runner", "Dedicated high-performance CI/CD runner instance", new BigDecimal("85.00"), 15, "Automation"));
    }

    public List<Product> findAll() {
        return new ArrayList<>(store.values());
    }

    public Optional<Product> findById(Long id) {
        return Optional.ofNullable(store.get(id));
    }

    public Product save(Product product) {
        if (product.getId() == null) {
            product.setId(idGenerator.incrementAndGet());
        }
        store.put(product.getId(), product);
        return product;
    }

    public boolean deleteById(Long id) {
        return store.remove(id) != null;
    }

    public boolean existsById(Long id) {
        return store.containsKey(id);
    }
}
