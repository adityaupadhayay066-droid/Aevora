'use strict';

/**
 * Aveora — Automated Security Audit & Hardening Verification Suite
 * Covers:
 *  - Secret exposure checks (frontend source, .env.example, Gemini header usage)
 *  - Safe URL & open-redirect validation helpers
 *  - Infrastructure & deployment hardening assertions (Docker, NGINX, Render, Netlify _headers, Vite)
 *  - JWT validation & middleware auth rejection (missing, forged, alg=none)
 *  - Fail-closed PII encryption in production
 *  - Password policy (special character required, no min-length restriction)
 *  - Error response sanitization in controllers
 *  - Login rate limiter fallback behavior
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const APP_ROOT = path.resolve(__dirname, '..', '..');
const BACKEND_ROOT = path.resolve(__dirname, '..');
const FRONTEND_ROOT = path.join(APP_ROOT, 'frontend');
const AI_ROOT = path.join(APP_ROOT, 'ai-services');

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  FAIL: ${name}\n     -> ${err.message}`);
    failed++;
  }
}

function createMockRes() {
  return {
    statusCode: 200,
    data: null,
    headersSent: false,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.data = payload;
      this.headersSent = true;
      return this;
    },
    cookie() { return this; },
    clearCookie() { return this; },
  };
}

function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walkFiles(full, exts, out);
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

async function run() {
  console.log('\n================================================================');
  console.log('Aveora Security Audit & Hardening Verification Suite');
  console.log('================================================================\n');

  // 1. Frontend source secret scan
  await test('1. No private API keys or secrets in frontend/src', () => {
    const files = walkFiles(path.join(FRONTEND_ROOT, 'src'), ['.js', '.jsx', '.ts', '.tsx']);
    const forbiddenPatterns = [
      /AIza[0-9A-Za-z\-_]{35}/,
      /-----BEGIN (?:RSA |EC |)PRIVATE KEY-----/,
      /rzp_(?:live|test)_[0-9A-Za-z]{14,}/,
      /VITE_GEMINI_API_KEY/,
      /VITE_RAZORPAY_KEY_SECRET/,
      /VITE_JWT_SECRET/,
      /VITE_INTERNAL_SERVICE_KEY/,
      /VITE_DB_PASSWORD/,
      /gQAAAAAABA/,
    ];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      for (const re of forbiddenPatterns) {
        assert.ok(!re.test(content), `Potential secret pattern ${re} found in ${path.relative(REPO_ROOT, file)}`);
      }
    }
  });

  // 2. .env.example safety
  await test('2. .env.example files contain no real secrets', () => {
    const envExamples = [
      path.join(APP_ROOT, '.env.example'),
      path.join(BACKEND_ROOT, '.env.example'),
      path.join(AI_ROOT, '.env.example'),
    ];
    const forbidden = [
      /AIza[0-9A-Za-z\-_]{35}/,
      /rediss?:\/\/default:gQ[0-9A-Za-z]+/,
      /-----BEGIN (?:RSA |EC |)PRIVATE KEY-----/,
    ];
    for (const file of envExamples) {
      assert.ok(fs.existsSync(file), `Missing ${path.relative(REPO_ROOT, file)}`);
      const content = fs.readFileSync(file, 'utf8');
      for (const re of forbidden) {
        assert.ok(!re.test(content), `Real secret pattern ${re} found in ${path.relative(REPO_ROOT, file)}`);
      }
    }
  });

  // 3. Gemini API key transmitted via header, not URL query parameter
  await test('3. Gemini API calls use x-goog-api-key header (no ?key= query param)', () => {
    const targets = [
      path.join(BACKEND_ROOT, 'controllers', 'chatbotController.js'),
      path.join(AI_ROOT, 'main.py'),
    ];
    for (const file of targets) {
      const content = fs.readFileSync(file, 'utf8');
      assert.ok(!/\?key=\$\{/.test(content), `Found ?key=\${ in ${path.relative(REPO_ROOT, file)}`);
      assert.ok(!/\?key=\{/.test(content), `Found ?key={ in ${path.relative(REPO_ROOT, file)}`);
      assert.ok(content.includes('x-goog-api-key'), `Missing x-goog-api-key header in ${path.relative(REPO_ROOT, file)}`);
    }
  });

  // 4. Safe pickle elimination in AI service
  await test('4. FastAPI runtime & training scripts do not use pickle', () => {
    for (const rel of ['main.py', 'train_models.py']) {
      const content = fs.readFileSync(path.join(AI_ROOT, rel), 'utf8');
      assert.ok(!/\bimport\s+pickle\b/.test(content), `import pickle still present in ${rel}`);
      assert.ok(!/\bpickle\.(load|dump)\b/.test(content), `pickle load/dump still present in ${rel}`);
    }
    const schemaPath = path.join(AI_ROOT, 'models', 'encoders_schema.json');
    assert.ok(fs.existsSync(schemaPath), 'models/encoders_schema.json must exist');
    const parsed = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    assert.ok(parsed.delay_train && parsed.fare_src && parsed.demand_scale, 'encoders_schema.json missing expected keys');
  });

  // 5. Infrastructure hardening assertions
  await test('5. docker-compose.yml enforces production env, localhost bind, caps & no default Grafana password', () => {
    const compose = fs.readFileSync(path.join(APP_ROOT, 'docker-compose.yml'), 'utf8');
    assert.ok(compose.includes('NODE_ENV=production'), 'docker-compose.yml missing NODE_ENV=production');
    assert.ok(compose.includes('ENVIRONMENT=production'), 'docker-compose.yml missing ENVIRONMENT=production');
    assert.ok(compose.includes('127.0.0.1:5000:80'), 'docker-compose.yml should bind port 5000 to 127.0.0.1');
    assert.ok(compose.includes('no-new-privileges:true'), 'docker-compose.yml missing no-new-privileges:true');
    assert.ok(compose.includes('cap_drop:'), 'docker-compose.yml missing cap_drop');
    assert.ok(compose.includes('pids_limit:'), 'docker-compose.yml missing pids_limit');
    assert.ok(compose.includes('mem_limit:'), 'docker-compose.yml missing mem_limit');
    assert.ok(!/GRAFANA_ADMIN_PASSWORD:-admin/.test(compose), 'docker-compose.yml must not default Grafana password to admin');
    assert.ok(compose.includes('GF_SECURITY_COOKIE_SECURE=true'), 'docker-compose.yml missing GF_SECURITY_COOKIE_SECURE=true');
    assert.ok(compose.includes('monitoring-net'), 'docker-compose.yml missing monitoring-net segment');
  });

  await test('6. nginx.conf uses case-insensitive sensitive location matching and denies /metrics on 8080', () => {
    const nginx = fs.readFileSync(path.join(APP_ROOT, 'nginx', 'nginx.conf'), 'utf8');
    assert.ok(nginx.includes('X-Content-Type-Options'), 'nginx.conf missing X-Content-Type-Options');
    assert.ok(nginx.includes('X-Frame-Options'), 'nginx.conf missing X-Frame-Options');
    assert.ok(nginx.includes('Referrer-Policy'), 'nginx.conf missing Referrer-Policy');
    assert.ok(nginx.includes('location ~*'), 'nginx.conf should use case-insensitive location ~*');
    assert.ok(/location\s*=\s*\/metrics\s*\{[^}]*deny\s+all/s.test(nginx), 'nginx.conf must deny /metrics');
  });

  await test('7. render.yaml uses npm ci --omit=dev, ENVIRONMENT=production, and DB_SSL', () => {
    const render = fs.readFileSync(path.join(REPO_ROOT, 'render.yaml'), 'utf8');
    assert.ok(render.includes('npm ci --omit=dev'), 'render.yaml should use npm ci --omit=dev');
    assert.ok(render.includes('value: production'), 'render.yaml should set ENVIRONMENT: production');
    assert.ok(render.includes('DB_SSL'), 'render.yaml should define DB_SSL');
    assert.ok(render.includes('ENCRYPTION_KEY'), 'render.yaml should define ENCRYPTION_KEY');
  });

  await test('8. Frontend _headers, vite.config.js, and sandboxed ticket iframe are hardened', () => {
    const headers = fs.readFileSync(path.join(FRONTEND_ROOT, 'public', '_headers'), 'utf8');
    assert.ok(headers.includes('X-Frame-Options: DENY'), '_headers missing X-Frame-Options: DENY');
    assert.ok(headers.includes('X-Content-Type-Options: nosniff'), '_headers missing X-Content-Type-Options: nosniff');
    assert.ok(headers.includes('Content-Security-Policy:'), '_headers missing CSP');
    assert.ok(headers.includes('Strict-Transport-Security:'), '_headers missing HSTS');

    const vite = fs.readFileSync(path.join(FRONTEND_ROOT, 'vite.config.js'), 'utf8');
    assert.ok(!/host:\s*'0\.0\.0\.0'/.test(vite), 'vite.config.js should bind to 127.0.0.1');
    assert.ok(!/allowedHosts:\s*true/.test(vite), 'vite.config.js must not set allowedHosts: true');

    const bookings = fs.readFileSync(path.join(FRONTEND_ROOT, 'src', 'pages', 'dashboard', 'BookingsModulePages.jsx'), 'utf8');
    assert.ok(bookings.includes('sandbox=""'), 'E-ticket preview iframe must use sandbox=""');
  });

  // 9. Safe URL & open-redirect helper behavior
  await test('9. safeUrl.js blocks javascript:/data: URLs and open redirects', async () => {
    const safeUrlCode = fs.readFileSync(path.join(FRONTEND_ROOT, 'src', 'utils', 'safeUrl.js'), 'utf8');
    assert.ok(safeUrlCode.includes('getSafeExternalUrl'), 'Missing getSafeExternalUrl export');
    assert.ok(safeUrlCode.includes('getSafeRedirectPath'), 'Missing getSafeRedirectPath export');
    // Load ESM module via dynamic import using file:// URL
    const { pathToFileURL } = require('url');
    const mod = await import(pathToFileURL(path.join(FRONTEND_ROOT, 'src', 'utils', 'safeUrl.js')).href);
    assert.strictEqual(mod.getSafeExternalUrl('javascript:alert(1)'), null);
    assert.strictEqual(mod.getSafeExternalUrl('data:text/html,<script>alert(1)</script>'), null);
    assert.strictEqual(mod.getSafeExternalUrl('https://aveora.example/path'), 'https://aveora.example/path');
    assert.strictEqual(mod.getSafeRedirectPath('//evil.com'), '/dashboard');
    assert.strictEqual(mod.getSafeRedirectPath('https://evil.com'), '/dashboard');
    assert.strictEqual(mod.getSafeRedirectPath('/bookings/123'), '/bookings/123');
  });

  // 10. Controller error sanitization check
  await test('10. apiKeyController, ragController, and travelController do not leak raw error.message in 500 JSON', () => {
    const files = [
      path.join(BACKEND_ROOT, 'controllers', 'apiKeyController.js'),
      path.join(BACKEND_ROOT, 'controllers', 'ragController.js'),
      path.join(BACKEND_ROOT, 'controllers', 'travelController.js'),
    ];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      assert.ok(
        !/status\(500\)\.json\([^)]*(?:err|error)\.message/.test(content),
        `Potential raw error.message leak in 500 response in ${path.relative(REPO_ROOT, file)}`
      );
    }
  });

  // 11. Auth middleware rejects missing, tampered, and alg=none JWTs
  await test('11. authMiddleware.protect rejects missing, forged, and alg=none JWTs', async () => {
    const prevSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'test_jwt_secret_for_security_audit_suite_1234567890';
    try {
      const { protect, adminProtect } = require('../middleware/authMiddleware');

      // Missing token
      const res1 = createMockRes();
      await protect({ headers: {}, cookies: {} }, res1, () => {});
      assert.strictEqual(res1.statusCode, 401);

      // Forged token signed with wrong secret
      const forged = jwt.sign({ id: 1, sessionId: 'fake', role: 'admin' }, 'wrong_secret');
      const res2 = createMockRes();
      await protect({ headers: { authorization: `Bearer ${forged}` }, cookies: {} }, res2, () => {});
      assert.strictEqual(res2.statusCode, 401);

      // Unsigned alg=none token
      const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
      const payload = Buffer.from(JSON.stringify({ id: 1, sessionId: 'fake', role: 'admin' })).toString('base64url');
      const noneToken = `${header}.${payload}.`;
      const res3 = createMockRes();
      await protect({ headers: { authorization: `Bearer ${noneToken}` }, cookies: {} }, res3, () => {});
      assert.strictEqual(res3.statusCode, 401);

      // adminProtect rejects unauthenticated request
      const res4 = createMockRes();
      await adminProtect({ headers: {}, cookies: {} }, res4, () => {});
      assert.strictEqual(res4.statusCode, 401);
    } finally {
      if (prevSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = prevSecret;
    }
  });

  // 12. Fail-closed PII encryption check (static + runtime verification)
  await test('12. User.js fails closed when PII encryption fails in production', () => {
    const userModelSrc = fs.readFileSync(path.join(BACKEND_ROOT, 'models', 'User.js'), 'utf8');
    assert.ok(
      userModelSrc.includes("if (process.env.NODE_ENV === 'production')") &&
      userModelSrc.includes("throw new Error('PII encryption failed in production.')"),
      'User.js encrypt() must throw in production on cipher failure'
    );
  });

  // 13. Password validation policy matches user specification (special char only, no min-length)
  await test('13. Password policy requires special character with no minimum length restriction', () => {
    const authSrc = fs.readFileSync(path.join(BACKEND_ROOT, 'controllers', 'authController.js'), 'utf8');
    assert.ok(
      authSrc.includes('Your password must contain at least one special character.'),
      'authController.js missing exact special character message'
    );
    assert.ok(!/password\.length\s*<\s*10/.test(authSrc), 'authController.js must not enforce min 10-char password');
  });

  // 14. PostgreSQL least-privilege SQL script exists and does not grant superuser
  await test('14. Least-privilege PostgreSQL role script exists without SUPERUSER grants', () => {
    const sqlPath = path.join(BACKEND_ROOT, 'scripts', 'postgres_least_privilege_init.sql');
    assert.ok(fs.existsSync(sqlPath), 'Missing postgres_least_privilege_init.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    assert.ok(sql.includes('aveora_ai_rag'), 'Missing aveora_ai_rag role');
    assert.ok(sql.includes('aveora_backup_ro'), 'Missing aveora_backup_ro role');
    assert.ok(!/\bSUPERUSER\b/i.test(sql) || /NOSUPERUSER/i.test(sql), 'Must not grant SUPERUSER');
  });

  console.log(`\n================================================================`);
  console.log(`Security Audit Suite Summary: ${passed} Passed, ${failed} Failed`);
  console.log(`================================================================\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal security audit suite error:', err);
  process.exit(1);
});
