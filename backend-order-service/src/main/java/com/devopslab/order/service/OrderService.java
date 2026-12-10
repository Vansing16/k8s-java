package com.devopslab.order.service;

import com.devopslab.order.model.Order;
import com.devopslab.order.model.OrderStatus;
import com.devopslab.order.repository.OrderRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class OrderService {

    private final OrderRepository orderRepository;

    public OrderService(OrderRepository orderRepository) {
        this.orderRepository = orderRepository;
    }

    public List<Order> getAllOrders() {
        return orderRepository.findAll();
    }

    public Optional<Order> getOrderById(Long id) {
        return orderRepository.findById(id);
    }

    public Order createOrder(Order order) {
        if (order.getStatus() == null) {
            order.setStatus(OrderStatus.CONFIRMED);
        }
        order.calculateTotal();
        return orderRepository.save(order);
    }

    public Optional<Order> updateStatus(Long id, OrderStatus newStatus) {
        return orderRepository.findById(id).map(order -> {
            order.setStatus(newStatus);
            return orderRepository.save(order);
        });
    }

    public boolean deleteOrder(Long id) {
        return orderRepository.deleteById(id);
    }
}
