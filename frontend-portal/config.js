function normalizeBasePath(value) {
  const trimmed = String(value !== undefined ? value : '/api/v1').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

module.exports = {
  port: parseInt(process.env.PORT || '8080', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  appEnv: process.env.APP_ENV || process.env.NODE_ENV || 'development',
  apiBasePath: normalizeBasePath(process.env.API_BASE_PATH),
  version: '1.0.0'
};
