package com.devopslab.product.service;

import com.devopslab.product.model.Product;
import com.devopslab.product.repository.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
public class ProductService {

    private final ProductRepository productRepository;

    public ProductService(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    @Transactional(readOnly = true)
    public List<Product> getAllProducts() {
        return productRepository.findAll();
    }

    @Transactional(readOnly = true)
    public Optional<Product> getProductById(Long id) {
        return productRepository.findById(id);
    }

    @Transactional
    public Product createProduct(Product product) {
        product.setId(null);
        return productRepository.save(product);
    }

    @Transactional
    public Optional<Product> updateProduct(Long id, Product updatedProduct) {
        return productRepository.findById(id).map(existing -> {
            existing.setName(updatedProduct.getName());
            existing.setDescription(updatedProduct.getDescription());
            existing.setPrice(updatedProduct.getPrice());
            existing.setStock(updatedProduct.getStock());
            existing.setCategory(updatedProduct.getCategory());
            return productRepository.save(existing);
        });
    }

    @Transactional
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

    @Transactional
    public boolean deleteProduct(Long id) {
        if (!productRepository.existsById(id)) {
            return false;
        }
        productRepository.deleteById(id);
        return true;
    }
}
