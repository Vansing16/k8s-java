package com.devopslab.order.controller;

import com.devopslab.order.model.Order;
import com.devopslab.order.model.OrderStatus;
import com.devopslab.order.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/")
@CrossOrigin(origins = "*")
@Tag(name = "Order Processing API", description = "Endpoints for managing customer orders, items, and statuses")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @Operation(summary = "Get all orders", description = "Retrieves all placed customer orders sorted by creation time.")
    @ApiResponse(responseCode = "200", description = "Successfully retrieved orders")
    @GetMapping
    public ResponseEntity<List<Order>> getAllOrders() {
        return ResponseEntity.ok(orderService.getAllOrders());
    }

    @Operation(summary = "Get order by ID", description = "Retrieves order details including line items, subtotal, and status.")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Order found"),
        @ApiResponse(responseCode = "404", description = "Order not found")
    })
    @GetMapping("/{id:\\d+}")
    public ResponseEntity<?> getOrderById(@Parameter(description = "Order ID") @PathVariable Long id) {
        return orderService.getOrderById(id)
                .map(order -> ResponseEntity.ok((Object) order))
                .orElseGet(() -> {
                    Map<String, Object> error = new HashMap<>();
                    error.put("error", "Order not found");
                    error.put("orderId", id);
                    return ResponseEntity.status(HttpStatus.NOT_FOUND).body(error);
                });
    }

    @Operation(summary = "Create a new order", description = "Submits a new order with items and calculates the total amount automatically.")
    @ApiResponses({
        @ApiResponse(responseCode = "201", description = "Order created successfully"),
        @ApiResponse(responseCode = "400", description = "Invalid order data or empty items")
    })
    @PostMapping
    public ResponseEntity<Order> createOrder(@Valid @RequestBody Order order) {
        Order created = orderService.createOrder(order);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @Operation(summary = "Update an existing order", description = "Updates customer details, items, status, and recalculates order total.")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Order updated successfully"),
        @ApiResponse(responseCode = "400", description = "Invalid order payload"),
        @ApiResponse(responseCode = "404", description = "Order not found")
    })
    @PutMapping("/{id:\\d+}")
    public ResponseEntity<?> updateOrder(
            @Parameter(description = "Order ID") @PathVariable Long id,
            @Valid @RequestBody Order order) {
        return orderService.updateOrder(id, order)
                .map(updated -> ResponseEntity.ok((Object) updated))
                .orElseGet(() -> {
                    Map<String, Object> error = new HashMap<>();
                    error.put("error", "Order not found");
                    error.put("orderId", id);
                    return ResponseEntity.status(HttpStatus.NOT_FOUND).body(error);
                });
    }

    @Operation(summary = "Update order status", description = "Updates the current lifecycle status of an order (e.g. PENDING, CONFIRMED, COMPLETED, CANCELLED).")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Order status updated successfully"),
        @ApiResponse(responseCode = "404", description = "Order not found")
    })
    @PatchMapping("/{id:\\d+}/status")
    public ResponseEntity<?> updateStatus(
            @Parameter(description = "Order ID") @PathVariable Long id,
            @Parameter(description = "New Order Status") @RequestParam OrderStatus status) {
        return orderService.updateStatus(id, status)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).build());
    }

    @Operation(summary = "Delete an order", description = "Removes an order record from the system.")
    @ApiResponses({
        @ApiResponse(responseCode = "204", description = "Order deleted successfully"),
        @ApiResponse(responseCode = "404", description = "Order not found")
    })
    @DeleteMapping("/{id:\\d+}")
    public ResponseEntity<?> deleteOrder(@Parameter(description = "Order ID") @PathVariable Long id) {
        boolean deleted = orderService.deleteOrder(id);
        if (deleted) {
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
    }
}
