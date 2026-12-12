package com.devopslab.product.controller;

import com.devopslab.product.model.Product;
import com.devopslab.product.service.ProductService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.Arrays;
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

@WebMvcTest(ProductController.class)
class ProductControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private ProductService productService;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void shouldReturnAllProducts() throws Exception {
        Product p1 = new Product(1L, "DevOps Starter Toolkit", "Sample", new BigDecimal("49.99"), 10, "Software");
        Product p2 = new Product(2L, "Kubernetes Node Subscription", "Sample", new BigDecimal("120.00"), 5, "Cloud");

        when(productService.getAllProducts()).thenReturn(Arrays.asList(p1, p2));

        mockMvc.perform(get("/api/products"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].name").value("DevOps Starter Toolkit"))
                .andExpect(jsonPath("$[1].name").value("Kubernetes Node Subscription"));
    }

    @Test
    void shouldReturnProductByIdWhenFound() throws Exception {
        Product p = new Product(1L, "DevOps Starter Toolkit", "Sample", new BigDecimal("49.99"), 10, "Software");
        when(productService.getProductById(1L)).thenReturn(Optional.of(p));

        mockMvc.perform(get("/api/products/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.name").value("DevOps Starter Toolkit"))
                .andExpect(jsonPath("$.price").value(49.99));
    }

    @Test
    void shouldReturnNotFoundWhenProductDoesNotExist() throws Exception {
        when(productService.getProductById(999L)).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/products/999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("Product not found"));
    }

    @Test
    void shouldCreateProductSuccessfully() throws Exception {
        Product newProduct = new Product(null, "Monitoring Agent", "Agent for Prometheus", new BigDecimal("29.99"), 50, "Observability");
        Product savedProduct = new Product(101L, "Monitoring Agent", "Agent for Prometheus", new BigDecimal("29.99"), 50, "Observability");

        when(productService.createProduct(any(Product.class))).thenReturn(savedProduct);

        mockMvc.perform(post("/api/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(newProduct)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(101))
                .andExpect(jsonPath("$.name").value("Monitoring Agent"));
    }

    @Test
    void shouldUpdateProductSuccessfully() throws Exception {
        Product updateReq = new Product(null, "Monitoring Agent Pro", "Enterprise agent", new BigDecimal("59.99"), 25, "Observability");
        Product updated = new Product(101L, "Monitoring Agent Pro", "Enterprise agent", new BigDecimal("59.99"), 25, "Observability");

        when(productService.updateProduct(eq(101L), any(Product.class))).thenReturn(Optional.of(updated));

        mockMvc.perform(put("/api/products/101")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(101))
                .andExpect(jsonPath("$.name").value("Monitoring Agent Pro"))
                .andExpect(jsonPath("$.price").value(59.99));
    }

    @Test
    void shouldDeleteProductSuccessfully() throws Exception {
        when(productService.deleteProduct(101L)).thenReturn(true);

        mockMvc.perform(delete("/api/products/101"))
                .andExpect(status().isNoContent());
    }
}
