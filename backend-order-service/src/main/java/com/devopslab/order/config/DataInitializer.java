package com.devopslab.order.config;

import com.devopslab.order.model.Order;
import com.devopslab.order.model.OrderItem;
import com.devopslab.order.model.OrderStatus;
import com.devopslab.order.repository.OrderRepository;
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
    CommandLineRunner seedOrders(OrderRepository orderRepository) {
        return args -> {
            if (orderRepository.count() == 0) {
                log.info("Seeding initial sample order into database...");
                List<OrderItem> items = List.of(
                        new OrderItem(1L, "DevOps Starter Toolkit", 1, new BigDecimal("49.99")),
                        new OrderItem(3L, "Container Registry Storage", 2, new BigDecimal("15.50"))
                );
                Order sampleOrder = new Order(null, "Alex Developer", "alex@example.com", items, OrderStatus.CONFIRMED);
                orderRepository.save(sampleOrder);
            }
        };
    }
}
