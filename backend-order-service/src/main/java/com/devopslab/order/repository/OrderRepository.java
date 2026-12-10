package com.devopslab.order.repository;

import com.devopslab.order.model.Order;
import com.devopslab.order.model.OrderItem;
import com.devopslab.order.model.OrderStatus;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

@Repository
public class OrderRepository {

    private final ConcurrentHashMap<Long, Order> store = new ConcurrentHashMap<>();
    private final AtomicLong idGenerator = new AtomicLong(500);

    public OrderRepository() {
        // Seed initial sample order
        List<OrderItem> items = new ArrayList<>();
        items.add(new OrderItem(1L, "DevOps Starter Toolkit", 1, new BigDecimal("49.99")));
        items.add(new OrderItem(3L, "Container Registry Storage", 2, new BigDecimal("15.50")));

        Order sampleOrder = new Order(501L, "Alex Developer", "alex@example.com", items, OrderStatus.CONFIRMED);
        store.put(sampleOrder.getId(), sampleOrder);
    }

    public List<Order> findAll() {
        List<Order> list = new ArrayList<>(store.values());
        list.sort((a, b) -> b.getCreatedAt().compareTo(a.getCreatedAt()));
        return list;
    }

    public Optional<Order> findById(Long id) {
        return Optional.ofNullable(store.get(id));
    }

    public Order save(Order order) {
        if (order.getId() == null) {
            order.setId(idGenerator.incrementAndGet());
        }
        order.calculateTotal();
        store.put(order.getId(), order);
        return order;
    }

    public boolean deleteById(Long id) {
        return store.remove(id) != null;
    }
}
