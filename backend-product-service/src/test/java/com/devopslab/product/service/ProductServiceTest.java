package com.devopslab.product.service;

import com.devopslab.product.model.Product;
import com.devopslab.product.repository.ProductRepository;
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
class ProductServiceTest {

    @Mock
    private ProductRepository productRepository;

    @InjectMocks
    private ProductService productService;

    private Product testProduct;

    @BeforeEach
    void setUp() {
        testProduct = new Product(10L, "Sample Product", "Description", new BigDecimal("19.99"), 50, "Tools");
    }

    @Test
    void shouldReturnAllProducts() {
        when(productRepository.findAll()).thenReturn(List.of(testProduct));

        List<Product> products = productService.getAllProducts();

        assertEquals(1, products.size());
        assertEquals("Sample Product", products.get(0).getName());
        verify(productRepository, times(1)).findAll();
    }

    @Test
    void shouldFindProductById() {
        when(productRepository.findById(10L)).thenReturn(Optional.of(testProduct));

        Optional<Product> found = productService.getProductById(10L);

        assertTrue(found.isPresent());
        assertEquals(10L, found.get().getId());
    }

    @Test
    void shouldCreateProduct() {
        when(productRepository.save(testProduct)).thenReturn(testProduct);

        Product created = productService.createProduct(testProduct);

        assertNotNull(created);
        assertEquals(testProduct.getName(), created.getName());
        verify(productRepository, times(1)).save(testProduct);
    }

    @Test
    void shouldUpdateExistingProduct() {
        Product payload = new Product(null, "Updated Product", "Updated Desc", new BigDecimal("99.99"), 15, "Cloud");
        when(productRepository.findById(10L)).thenReturn(Optional.of(testProduct));
        when(productRepository.save(any(Product.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Optional<Product> updated = productService.updateProduct(10L, payload);

        assertTrue(updated.isPresent());
        assertEquals("Updated Product", updated.get().getName());
        assertEquals(new BigDecimal("99.99"), updated.get().getPrice());
        assertEquals(15, updated.get().getStock());
    }

    @Test
    void shouldDeductStockSuccessfullyWhenSufficient() {
        when(productRepository.findById(10L)).thenReturn(Optional.of(testProduct));
        when(productRepository.save(any(Product.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Optional<Product> updated = productService.updateStock(10L, 10);

        assertTrue(updated.isPresent());
        assertEquals(40, updated.get().getStock());
    }

    @Test
    void shouldThrowExceptionWhenDeductingStockBeyondAvailable() {
        when(productRepository.findById(10L)).thenReturn(Optional.of(testProduct));

        assertThrows(IllegalArgumentException.class, () -> {
            productService.updateStock(10L, 100);
        });
        verify(productRepository, never()).save(any(Product.class));
    }

    @Test
    void shouldDeleteProductWhenExists() {
        when(productRepository.existsById(10L)).thenReturn(true);

        boolean deleted = productService.deleteProduct(10L);

        assertTrue(deleted);
        verify(productRepository, times(1)).deleteById(10L);
    }

    @Test
    void shouldReturnFalseWhenDeletingNonExistentProduct() {
        when(productRepository.existsById(999L)).thenReturn(false);

        boolean deleted = productService.deleteProduct(999L);

        assertFalse(deleted);
        verify(productRepository, never()).deleteById(anyLong());
    }
}
