'use strict';

const client = require('prom-client');

const INSTANCE_ID = process.env.INSTANCE_ID || `instance-${process.pid}`;

// Create a dedicated Registry and attach default Node.js process metrics (CPU, memory, event loop)
const register = new client.Registry();
register.setDefaultLabels({
  service: 'aveora-backend',
  instance_id: INSTANCE_ID,
});

client.collectDefaultMetrics({
  register,
  prefix: 'aveora_backend_',
});

const httpRequestsTotal = new client.Counter({
  name: 'aveora_http_requests_total',
  help: 'Total HTTP requests processed by Express backend',
  labelNames: ['method', 'route', 'status_code', 'instance_id'],
  registers: [register],
});

const httpRequestDurationSeconds = new client.Histogram({
  name: 'aveora_http_request_duration_seconds',
  help: 'HTTP request latency in seconds',
  labelNames: ['method', 'route', 'status_code', 'instance_id'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [register],
});

const httpActiveConnections = new client.Gauge({
  name: 'aveora_http_active_connections',
  help: 'Current number of active in-flight HTTP requests',
  labelNames: ['instance_id'],
  registers: [register],
});

const httpErrorsTotal = new client.Counter({
  name: 'aveora_http_errors_total',
  help: 'Total HTTP 4xx and 5xx error responses',
  labelNames: ['method', 'route', 'status_class', 'instance_id'],
  registers: [register],
});

const backendHealthStatus = new client.Gauge({
  name: 'aveora_backend_health_status',
  help: 'Backend instance health status (1 = healthy, 0 = unhealthy/draining)',
  labelNames: ['instance_id'],
  registers: [register],
});

backendHealthStatus.set({ instance_id: INSTANCE_ID }, 1);

function normalizeRoute(req) {
  if (req.route && req.route.path) {
    return `${req.baseUrl || ''}${req.route.path}`;
  }
  const cleanUrl = (req.originalUrl || req.url || '/').split('?')[0];
  // Collapse numeric/UUID path segments to keep label cardinality bounded
  return cleanUrl
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:uuid')
    .replace(/\/\d+/g, '/:id');
}

function metricsMiddleware(req, res, next) {
  if (req.path === '/metrics') return next();

  const startNs = process.hrtime.bigint();
  httpActiveConnections.inc({ instance_id: INSTANCE_ID });

  let finished = false;
  const recordMetrics = () => {
    if (finished) return;
    finished = true;
    httpActiveConnections.dec({ instance_id: INSTANCE_ID });

    const elapsedSec = Number(process.hrtime.bigint() - startNs) / 1e9;
    const route = normalizeRoute(req);
    const statusCode = String(res.statusCode || 500);
    const method = req.method || 'GET';

    httpRequestsTotal.inc({ method, route, status_code: statusCode, instance_id: INSTANCE_ID });
    httpRequestDurationSeconds.observe({ method, route, status_code: statusCode, instance_id: INSTANCE_ID }, elapsedSec);

    if (res.statusCode >= 400) {
      const statusClass = res.statusCode >= 500 ? '5xx' : '4xx';
      httpErrorsTotal.inc({ method, route, status_class: statusClass, instance_id: INSTANCE_ID });
    }
  };

  res.on('finish', recordMetrics);
  res.on('close', recordMetrics);
  next();
}

function setHealthGauge(healthy) {
  backendHealthStatus.set({ instance_id: INSTANCE_ID }, healthy ? 1 : 0);
}

async function metricsEndpoint(req, res) {
  try {
    res.setHeader('Content-Type', register.contentType);
    res.setHeader('Cache-Control', 'no-store');
    res.end(await register.metrics());
  } catch (err) {
    res.status(500).end(err.message);
  }
}

module.exports = {
  register,
  metricsMiddleware,
  metricsEndpoint,
  setHealthGauge,
};
