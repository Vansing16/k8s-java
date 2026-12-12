module.exports = {
  port: parseInt(process.env.PORT || '8080', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  productServiceUrl: process.env.PRODUCT_SERVICE_URL || 'http://localhost:8080',
  orderServiceUrl: process.env.ORDER_SERVICE_URL || 'http://localhost:8080',
  version: '1.0.0'
};
