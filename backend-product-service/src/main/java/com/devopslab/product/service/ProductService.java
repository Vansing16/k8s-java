package com.devopslab.product.service;

import com.devopslab.product.model.Product;
import com.devopslab.product.repository.ProductRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class ProductService {

    private final ProductRepository productRepository;

    public ProductService(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    public List<Product> getAllProducts() {
        return productRepository.findAll();
    }

    public Optional<Product> getProductById(Long id) {
        return productRepository.findById(id);
    }

    public Product createProduct(Product product) {
        return productRepository.save(product);
    }

    public Optional<Product> updateStock(Long id, int quantityToDeduct) {
        return productRepository.findById(id).map(product -> {
            int currentStock = product.getStock();
            if (currentStock >= quantityToDeduct) {
                product.setStock(currentStock - quantityToDeduct);
                return productRepository.save(product);
            }
            throw new IllegalArgumentException("Insufficient stock for product ID: " + id);
        });
    }

    public boolean deleteProduct(Long id) {
        return productRepository.deleteById(id);
    }
}
