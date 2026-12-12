package com.devopslab.order.service;

import com.devopslab.order.model.Order;
import com.devopslab.order.model.OrderStatus;
import com.devopslab.order.repository.OrderRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
public class OrderService {

    private final OrderRepository orderRepository;

    public OrderService(OrderRepository orderRepository) {
        this.orderRepository = orderRepository;
    }

    @Transactional(readOnly = true)
    public List<Order> getAllOrders() {
        return orderRepository.findAll(Sort.by(Sort.Direction.DESC, "createdAt"));
    }

    @Transactional(readOnly = true)
    public Optional<Order> getOrderById(Long id) {
        return orderRepository.findById(id);
    }

    @Transactional
    public Order createOrder(Order order) {
        order.setId(null);
        if (order.getStatus() == null) {
            order.setStatus(OrderStatus.CONFIRMED);
        }
        order.calculateTotal();
        return orderRepository.save(order);
    }

    @Transactional
    public Optional<Order> updateOrder(Long id, Order updatedOrder) {
        return orderRepository.findById(id).map(existing -> {
            existing.setCustomerName(updatedOrder.getCustomerName());
            existing.setCustomerEmail(updatedOrder.getCustomerEmail());
            existing.setItems(updatedOrder.getItems());
            if (updatedOrder.getStatus() != null) {
                existing.setStatus(updatedOrder.getStatus());
            }
            existing.calculateTotal();
            return orderRepository.save(existing);
        });
    }

    @Transactional
    public Optional<Order> updateStatus(Long id, OrderStatus newStatus) {
        return orderRepository.findById(id).map(order -> {
            order.setStatus(newStatus);
            return orderRepository.save(order);
        });
    }

    @Transactional
    public boolean deleteOrder(Long id) {
        if (!orderRepository.existsById(id)) {
            return false;
        }
        orderRepository.deleteById(id);
        return true;
    }
}
