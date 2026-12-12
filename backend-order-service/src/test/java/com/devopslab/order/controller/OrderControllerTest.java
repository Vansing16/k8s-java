package com.devopslab.order.controller;

import com.devopslab.order.model.Order;
import com.devopslab.order.model.OrderItem;
import com.devopslab.order.model.OrderStatus;
import com.devopslab.order.service.OrderService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(OrderController.class)
class OrderControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private OrderService orderService;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void shouldReturnAllOrders() throws Exception {
        OrderItem item = new OrderItem(1L, "DevOps Starter Toolkit", 1, new BigDecimal("49.99"));
        Order order = new Order(501L, "Alex Developer", "alex@example.com", List.of(item), OrderStatus.CONFIRMED);

        when(orderService.getAllOrders()).thenReturn(Collections.singletonList(order));

        mockMvc.perform(get("/api/orders"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].customerName").value("Alex Developer"))
                .andExpect(jsonPath("$[0].totalAmount").value(49.99));
    }

    @Test
    void shouldReturnOrderByIdWhenFound() throws Exception {
        OrderItem item = new OrderItem(1L, "DevOps Starter Toolkit", 2, new BigDecimal("49.99"));
        Order order = new Order(501L, "Alex Developer", "alex@example.com", List.of(item), OrderStatus.CONFIRMED);

        when(orderService.getOrderById(501L)).thenReturn(Optional.of(order));

        mockMvc.perform(get("/api/orders/501"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(501))
                .andExpect(jsonPath("$.customerName").value("Alex Developer"))
                .andExpect(jsonPath("$.totalAmount").value(99.98));
    }

    @Test
    void shouldReturnNotFoundWhenOrderMissing() throws Exception {
        when(orderService.getOrderById(999L)).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/orders/999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("Order not found"));
    }

    @Test
    void shouldCreateOrderSuccessfully() throws Exception {
        OrderItem item = new OrderItem(1L, "DevOps Starter Toolkit", 1, new BigDecimal("49.99"));
        Order newOrder = new Order(null, "Sarah Connor", "sarah@devopslab.local", List.of(item), OrderStatus.PENDING);
        Order savedOrder = new Order(502L, "Sarah Connor", "sarah@devopslab.local", List.of(item), OrderStatus.CONFIRMED);

        when(orderService.createOrder(any(Order.class))).thenReturn(savedOrder);

        mockMvc.perform(post("/api/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(newOrder)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(502))
                .andExpect(jsonPath("$.customerName").value("Sarah Connor"));
    }

    @Test
    void shouldUpdateOrderSuccessfully() throws Exception {
        OrderItem item = new OrderItem(1L, "DevOps Starter Toolkit", 3, new BigDecimal("50.00"));
        Order updateReq = new Order(null, "Sarah Connor", "sarah@devopslab.local", List.of(item), OrderStatus.COMPLETED);
        Order updatedOrder = new Order(502L, "Sarah Connor", "sarah@devopslab.local", List.of(item), OrderStatus.COMPLETED);

        when(orderService.updateOrder(eq(502L), any(Order.class))).thenReturn(Optional.of(updatedOrder));

        mockMvc.perform(put("/api/orders/502")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(502))
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.totalAmount").value(150.00));
    }

    @Test
    void shouldDeleteOrderSuccessfully() throws Exception {
        when(orderService.deleteOrder(502L)).thenReturn(true);

        mockMvc.perform(delete("/api/orders/502"))
                .andExpect(status().isNoContent());
    }
}
