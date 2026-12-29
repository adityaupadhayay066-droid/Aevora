import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

const servedByCounts = new Counter('served_by_instance');

export const options = {
  stages: [
    { duration: '10s', target: 15 },
    { duration: '20s', target: 30 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<1500'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://nginx:80';

export default function () {
  const healthRes = http.get(`${BASE_URL}/api/health`);
  check(healthRes, {
    'health status is 200': (r) => r.status === 200,
    'has X-Served-By header': (r) => Boolean(r.headers['X-Served-By']),
  });

  if (healthRes.headers['X-Served-By']) {
    servedByCounts.add(1, { instance: healthRes.headers['X-Served-By'] });
  }

  const destRes = http.get(`${BASE_URL}/api/destinations`);
  check(destRes, {
    'destinations status is 200': (r) => r.status === 200,
  });

  sleep(0.1);
}
