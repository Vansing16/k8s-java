module.exports = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  productServiceUrl: process.env.PRODUCT_SERVICE_URL || 'http://localhost:8081',
  orderServiceUrl: process.env.ORDER_SERVICE_URL || 'http://localhost:8082',
  version: '1.0.0'
};
