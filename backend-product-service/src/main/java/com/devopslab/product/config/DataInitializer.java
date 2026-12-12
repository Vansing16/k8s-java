package com.devopslab.product.config;

import com.devopslab.product.model.Product;
import com.devopslab.product.repository.ProductRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.math.BigDecimal;
import java.util.List;

@Configuration
public class DataInitializer {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    @Bean
    CommandLineRunner seedProducts(ProductRepository productRepository) {
        return args -> {
            if (productRepository.count() == 0) {
                log.info("Seeding initial product catalog into database...");
                productRepository.saveAll(List.of(
                        new Product(null, "DevOps Starter Toolkit", "Complete guide and boilerplate scripts for CI/CD", new BigDecimal("49.99"), 25, "Software"),
                        new Product(null, "Kubernetes Node Subscription", "Managed cluster node with 4 vCPU and 16GB RAM", new BigDecimal("120.00"), 10, "Infrastructure"),
                        new Product(null, "Container Registry Storage", "Secure artifact storage with image vulnerability scanning", new BigDecimal("15.50"), 100, "Cloud Services"),
                        new Product(null, "CI/CD Build Runner", "Dedicated high-performance CI/CD runner instance", new BigDecimal("85.00"), 15, "Automation")
                ));
            }
        };
    }
}
