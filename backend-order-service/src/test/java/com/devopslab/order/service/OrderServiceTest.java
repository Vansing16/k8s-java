package com.devopslab.order.service;

import com.devopslab.order.model.Order;
import com.devopslab.order.model.OrderItem;
import com.devopslab.order.model.OrderStatus;
import com.devopslab.order.repository.OrderRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    @Mock
    private OrderRepository orderRepository;

    @InjectMocks
    private OrderService orderService;

    private Order testOrder;

    @BeforeEach
    void setUp() {
        OrderItem item = new OrderItem(1L, "Toolkit", 2, new BigDecimal("25.00"));
        testOrder = new Order(100L, "John Doe", "john@example.com", List.of(item), OrderStatus.PENDING);
    }

    @Test
    void shouldReturnAllOrders() {
        when(orderRepository.findAll()).thenReturn(List.of(testOrder));

        List<Order> orders = orderService.getAllOrders();

        assertEquals(1, orders.size());
        assertEquals("John Doe", orders.get(0).getCustomerName());
        verify(orderRepository, times(1)).findAll();
    }

    @Test
    void shouldFindOrderById() {
        when(orderRepository.findById(100L)).thenReturn(Optional.of(testOrder));

        Optional<Order> found = orderService.getOrderById(100L);

        assertTrue(found.isPresent());
        assertEquals(100L, found.get().getId());
    }

    @Test
    void shouldCreateOrderAndCalculateTotal() {
        testOrder.setStatus(null);
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Order created = orderService.createOrder(testOrder);

        assertNotNull(created);
        assertEquals(OrderStatus.CONFIRMED, created.getStatus());
        assertEquals(0, new BigDecimal("50.00").compareTo(created.getTotalAmount()));
        verify(orderRepository, times(1)).save(testOrder);
    }

    @Test
    void shouldUpdateOrderStatus() {
        when(orderRepository.findById(100L)).thenReturn(Optional.of(testOrder));
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Optional<Order> updated = orderService.updateStatus(100L, OrderStatus.COMPLETED);

        assertTrue(updated.isPresent());
        assertEquals(OrderStatus.COMPLETED, updated.get().getStatus());
    }

    @Test
    void shouldReturnEmptyWhenUpdatingNonExistentOrder() {
        when(orderRepository.findById(999L)).thenReturn(Optional.empty());

        Optional<Order> updated = orderService.updateStatus(999L, OrderStatus.CANCELLED);

        assertTrue(updated.isEmpty());
        verify(orderRepository, never()).save(any(Order.class));
    }
}
