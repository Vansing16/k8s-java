package com.devopslab.product.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI productServiceOpenAPI() {
        return new OpenAPI()
                .info(new Info()
                        .title("Product Catalog Microservice API")
                        .description("REST API documentation for the Product Catalog Service (Maven + Java 21) in the DevOps CI/CD Lab.")
                        .version("1.0.0")
                        .contact(new Contact()
                                .name("DevOps Lab Team")
                                .email("devops@devopslab.local"))
                        .license(new License()
                                .name("Apache 2.0")
                                .url("https://www.apache.org/licenses/LICENSE-2.0")));
    }
}
