const path = require('path');
const zlib = require('zlib');
require('dotenv').config({ path: path.resolve(__dirname, '.env') });
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { logger, httpLogger } = require('./config/logger');
const { sequelize } = require('./models');
const { initRedis, closeRedis, getRedisHealth } = require('./config/redis');
const { seedTransports } = require('./seeders/transportSeeder');
const { seedStations } = require('./seeders/stationSeeder');
const { seedFoodRecommendations } = require('./seeders/foodSeeder');
const { seedAdmin } = require('./seeders/adminSeeder');
const { seedTrains } = require('./seeders/trainSeeder');
const { seedFares } = require('./seeders/seed_fares');
const { seedChatbotKnowledge } = require('./seeders/chatbotSeeder');
const { seedAdminPanelData } = require('./seeders/adminPanelSeeder');
const { seedStories } = require('./seeders/storySeeder');
const { expirePendingBookings } = require('./services/bookingLifecycleService');
const { apiLimiter } = require('./middleware/rateLimiter');
const { antiScrapingShield, honeypotTrapHandler } = require('./middleware/antiScrapingMiddleware');
const { metricsMiddleware, metricsEndpoint, setHealthGauge } = require('./middleware/metricsMiddleware');

const authRoutes = require('./routes/authRoutes');
const bookingOtpRoutes = require('./routes/bookingOtpRoutes');
const travelRoutes = require('./routes/travelRoutes');
const transportRoutes = require('./routes/transportRoutes');
const profileRoutes = require('./routes/profileRoutes');
const deviceRoutes = require('./routes/deviceRoutes');
const adminRoutes = require('./routes/adminRoutes');
const {
    getPublicDestinations,
    getPublicDestinationById,
} = require('./controllers/adminDestinationController');
const foodRoutes = require('./routes/foodRoutes');
const carbonRoutes = require('./routes/carbonRoutes');
const securityRoutes = require('./routes/securityRoutes');
const chatbotRoutes = require('./routes/chatbotRoutes');
const userRoutes = require('./routes/userRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const { paymentsRouter, reservationsRouter } = require('./routes/mockPaymentRoutes');
const walletRoutes = require('./routes/walletRoutes');
const sosRoutes = require('./routes/sosRoutes');
const supportRoutes = require('./routes/supportRoutes');
const aiRoutes = require('./routes/aiRoutes');
const voiceRoutes = require('./routes/voiceRoutes');
const ragRoutes = require('./routes/ragRoutes');
const stationRoutes = require('./routes/stationRoutes');
const agentRoutes = require('./routes/agentRoutes');
const knowledgeGraphRoutes = require('./routes/knowledgeGraphRoutes');
const fraudRoutes = require('./routes/fraudRoutes');
const sessionRoutes = require('./routes/sessionRoutes');
const activityRoutes = require('./routes/activityRoutes');
const hotelRoutes = require('./routes/hotelRoutes');
const n8nRoutes = require('./routes/n8nRoutes');
const apiKeyRoutes = require('./routes/apiKeyRoutes');
const v1PublicRoutes = require('./routes/v1PublicRoutes');
const storyRoutes = require('./routes/storyRoutes');
const newsletterRoutes = require('./routes/newsletterRoutes');
const { loadHotelData } = require('./services/hotelService');



// ─── Mandatory Secret Validation (Fails startup if required secrets missing in production) ───
if (process.env.NODE_ENV === 'production') {
  const missingSecrets = [];
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) missingSecrets.push('JWT_SECRET (min 32 chars)');
  if (!process.env.DB_PASSWORD) missingSecrets.push('DB_PASSWORD');
  if (!process.env.INTERNAL_SERVICE_KEY) missingSecrets.push('INTERNAL_SERVICE_KEY');
  if (!process.env.RAZORPAY_KEY_ID) missingSecrets.push('RAZORPAY_KEY_ID');
  if (!process.env.RAZORPAY_KEY_SECRET) missingSecrets.push('RAZORPAY_KEY_SECRET');
  if (!process.env.RAZORPAY_WEBHOOK_SECRET) missingSecrets.push('RAZORPAY_WEBHOOK_SECRET');

  if (missingSecrets.length > 0) {
    console.error(`[FATAL] Startup aborted. Missing mandatory production secrets: ${missingSecrets.join(', ')}`);
    process.exit(1);
  }
}

const app = express();
const INSTANCE_ID = process.env.INSTANCE_ID || `instance-${process.pid}`;
let isShuttingDown = false;
let httpServer = null;
let pendingExpiryInterval = null;

// ─── Trust proxy for accurate IP detection (disabled by default to prevent header spoofing) ───
const trustProxyConfig = process.env.TRUST_PROXY === 'true' 
  ? 1 
  : (process.env.TRUST_PROXY && process.env.TRUST_PROXY !== 'false' ? process.env.TRUST_PROXY : false);
app.set('trust proxy', trustProxyConfig);

// ─── Security Headers ───
const cspReportOnly = process.env.CSP_REPORT_ONLY === 'true';

app.use(helmet({
  crossOriginResourcePolicy: false,
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
  },
  frameguard: {
    action: 'deny'
  },
  referrerPolicy: {
    policy: 'strict-origin-when-cross-origin'
  },
  contentSecurityPolicy: {
    reportOnly: cspReportOnly,
    directives: {
      defaultSrc: ["'self'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      objectSrc: ["'none'"],
      scriptSrc: [
        "'self'",
        "'unsafe-inline'",
        "https://challenges.cloudflare.com",
        "https://checkout.razorpay.com"
      ],
      styleSrc: [
        "'self'",
        "'unsafe-inline'",
        "https://fonts.googleapis.com",
        "https://unpkg.com"
      ],
      imgSrc: [
        "'self'",
        "data:",
        "blob:",
        "https://maps.gstatic.com",
        "https://maps.googleapis.com",
        "https://*.tile.openstreetmap.org",
        "https://unpkg.com"
      ],
      connectSrc: [
        "'self'",
        ...(process.env.NODE_ENV !== 'production'
          ? [
              "http://localhost:5000",
              "http://localhost:5173",
              "ws://localhost:5173",
              "http://localhost:8000"
            ]
          : []),
        "https://api.razorpay.com",
        "https://lumberjack.razorpay.com",
        "https://challenges.cloudflare.com"
      ],
      fontSrc: [
        "'self'",
        "data:",
        "https://fonts.gstatic.com"
      ],
      frameSrc: [
        "'self'",
        "https://challenges.cloudflare.com",
        "https://api.razorpay.com",
        "https://checkout.razorpay.com"
      ],
      upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
    },
  }
}));

app.use((req, res, next) => {
  res.setHeader('X-Served-By', INSTANCE_ID);
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// Prometheus metrics collection & scrape endpoint (protected from public access at NGINX edge)
app.use(metricsMiddleware);
app.get('/metrics', metricsEndpoint);

const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://musical-pithivier-5dac77.netlify.app'
];

if (process.env.FRONTEND_URL) {
  const feUrl = process.env.FRONTEND_URL.trim();
  if (feUrl && !allowedOrigins.includes(feUrl)) {
    allowedOrigins.push(feUrl);
  }
}

if (process.env.ALLOWED_ORIGINS) {
  process.env.ALLOWED_ORIGINS.split(',').forEach(o => {
    const trimmed = o.trim();
    if (trimmed && !allowedOrigins.includes(trimmed)) {
      allowedOrigins.push(trimmed);
    }
  });
}

app.use(cors({
  origin: (origin, callback) => {
    // Allow non-browser server-to-server requests without Origin header
    if (!origin) return callback(null, true);

    const isAllowed = allowedOrigins.some(allowed => {
      if (allowed === '*' || allowed === origin) return true;
      // Strictly match official production domain patterns instead of loose substring matching
      const AEVORA_DOMAIN_REGEX = /^https:\/\/(?:[a-z0-9-]+\.)*(?:aveora\.travel|aevora\.travel|traveliq\.com|traveliq\.in)$/i;
      const TRUSTED_DEPLOYMENT_REGEX = /^https:\/\/(?:[a-z0-9-]+--)?(?:aveora|aevora|traveliq)(?:-[a-z0-9-]+)?\.(?:netlify\.app|onrender\.com|vercel\.app)$/i;
      if (AEVORA_DOMAIN_REGEX.test(origin) || TRUSTED_DEPLOYMENT_REGEX.test(origin)) {
        return true;
      }
      if (process.env.NODE_ENV !== 'production') {
        if (origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) return true;
        if (/\.(?:devtunnels\.ms|ngrok-free\.app|ngrok-free\.dev|ngrok\.io|trycloudflare\.com|loca\.lt)(?::\d+)?$/i.test(origin)) return true;
        if (/^https?:\/\/(?:192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|[a-z0-9-]+\.local)(?::\d+)?$/i.test(origin)) {
          return true;
        }
      }
      return false;
    });

    if (isAllowed) {
      return callback(null, true);
    }

    // Reject origin cleanly by withholding CORS headers without throwing an HTTP 500 exception
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin', 'Idempotency-Key', 'X-Idempotency-Key', 'X-API-Key', 'X-API-Token', 'x-api-key', 'X-Client-Shield', 'x-client-shield', 'x-traveliq-secret', 'x-aevora-secret']
}));

// ─── Parsers (Restricted payload size to prevent memory exhaustion; preserve raw body for webhook HMAC) ───
app.use(express.json({
  limit: '1mb',
  verify: (req, res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(cookieParser());
app.use((req, res, next) => {
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!acceptEncoding.includes('gzip')) return next();
  const origJson = res.json.bind(res);
  res.json = (body) => {
    try {
      const jsonStr = JSON.stringify(body);
      if (jsonStr && jsonStr.length > 1024 && !res.headersSent) {
        zlib.gzip(Buffer.from(jsonStr, 'utf8'), (gzErr, gzBuf) => {
          if (gzErr || res.headersSent) {
            return origJson(body);
          }
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Vary', 'Accept-Encoding');
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          return res.status(res.statusCode || 200).send(gzBuf);
        });
        return res;
      }
    } catch {
      // Fallback to uncompressed response
    }
    return origJson(body);
  };
  next();
});
app.use(httpLogger);

// ─── Dynamic robots.txt to disallow scrapers and lay honeypot traps ───
app.get('/robots.txt', (req, res) => {
  res.type('text/plain');
  res.send(`User-agent: *
Disallow: /api/
Disallow: /api/scrapers/
Disallow: /api/v1/deals-export
Disallow: /api/travel/export-all
Allow: /api/health
Allow: /api/v1/public
Sitemap: https://traveliq.com/sitemap.xml
`);
});

// ─── Honeypot Traps for Automated Crawlers & Scraping Bots ───
app.all('/api/scrapers/crawler-trap', honeypotTrapHandler);
app.all('/api/v1/deals-export', honeypotTrapHandler);
app.all('/api/travel/export-all', honeypotTrapHandler);

// ─── Root & lightweight liveness probes (before /api rate-limit, auth, and 404 handlers) ───
const liveHealthHandler = (req, res) => {
  res.status(200).json({ status: 'alive', instance: INSTANCE_ID, uptime: process.uptime() });
};

app.get('/', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'aevora-backend' });
});

app.get('/healthz', liveHealthHandler);

// ─── Global API rate limiter & Anti-Scraping Bot Shield ───
app.use('/api', apiLimiter);
app.use('/api', antiScrapingShield);

// ─── Request performance timing & structured slow-request logger ───
app.use((req, res, next) => {
  const startNs = process.hrtime.bigint();
  const origEnd = res.end;
  res.end = function (...args) {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
    if (!res.headersSent) {
      res.setHeader('X-Response-Time', `${durationMs.toFixed(1)}ms`);
    }
    return origEnd.apply(this, args);
  };
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
    if (durationMs > 500 || process.env.PERF_LOGGING === 'true') {
      const mem = process.memoryUsage();
      logger.warn({
        category: 'PERF',
        method: req.method,
        url: req.originalUrl,
        status: res.statusCode,
        duration_ms: Number(durationMs.toFixed(1)),
        auth_ms: req._perf?.authMs ?? null,
        rss_mb: Math.round(mem.rss / (1024 * 1024)),
        heap_used_mb: Math.round(mem.heapUsed / (1024 * 1024)),
      }, `Slow/perf request ${req.method} ${req.originalUrl}`);
    }
  });
  next();
});

// ─── Serve public user avatars & story cover images statically ───
// Private files (support attachments, RAG documents, etc.) are strictly served through authenticated endpoints
app.use('/uploads/avatars', express.static(path.join(__dirname, 'uploads', 'avatars'), {
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
  }
}));
app.use('/uploads/stories', express.static(path.join(__dirname, 'uploads', 'stories'), {
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
  }
}));

// ─── Routes ───
app.use('/api/auth', authRoutes);
app.use('/api/booking', bookingOtpRoutes);
app.use('/api/travel', travelRoutes);
app.use('/api/transport', transportRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/devices', deviceRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/food', foodRoutes);
app.use('/api/carbon', carbonRoutes);
app.use('/api/security', securityRoutes);
app.use('/api/chatbot', chatbotRoutes);
app.use('/api/users', userRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/payments', paymentsRouter);
app.use('/api/reservations', reservationsRouter);
app.use('/api/wallet', walletRoutes);
app.use('/api/sos', sosRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/voice', voiceRoutes);
app.use('/api/rag', ragRoutes);
app.use('/api/station', stationRoutes);
app.use('/api/agents', agentRoutes);
app.use('/api/graph', knowledgeGraphRoutes);
app.use('/api/fraud', fraudRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/hotels', hotelRoutes);
app.use('/api/n8n', n8nRoutes);
app.get('/api/destinations', getPublicDestinations);
app.get('/api/destinations/:id', getPublicDestinationById);
app.use('/api/stories', storyRoutes.publicRouter);
app.use('/api/admin/stories', storyRoutes.adminRouter);
app.use('/api/newsletter', newsletterRoutes.publicRouter);
app.use('/api/admin/newsletter', newsletterRoutes.adminRouter);

// B2B & Developer Platform Routes
app.use('/api/developer', apiKeyRoutes);
app.use('/api/v1/public', v1PublicRoutes);

app.get('/api/health', async (req, res) => {
    if (isShuttingDown) {
        setHealthGauge(false);
        return res.status(503).json({
            status: 'draining',
            instance: INSTANCE_ID,
            service: 'Aveora Backend (PostgreSQL)',
            uptime: process.uptime(),
        });
    }
    let dbHealthy = false;
    try {
        await sequelize.authenticate();
        dbHealthy = true;
    } catch {
        dbHealthy = false;
    }
    const redis = await getRedisHealth().catch(() => ({ status: 'degraded', connected: false }));
    const healthy = dbHealthy;
    setHealthGauge(healthy);
    res.status(healthy ? 200 : 503).json({
        status: healthy ? 'ok' : 'unhealthy',
        instance: INSTANCE_ID,
        service: 'Aveora Backend (PostgreSQL)',
        uptime: process.uptime(),
        database: dbHealthy ? 'ok' : 'unavailable',
        redis
    });
});

app.get('/api/health/live', liveHealthHandler);

app.get('/api/health/ready', async (req, res) => {
    if (isShuttingDown) {
        setHealthGauge(false);
        return res.status(503).json({ status: 'draining', instance: INSTANCE_ID });
    }
    try {
        await sequelize.authenticate();
        setHealthGauge(true);
        return res.status(200).json({ status: 'ready', instance: INSTANCE_ID });
    } catch {
        setHealthGauge(false);
        return res.status(503).json({ status: 'not_ready', instance: INSTANCE_ID });
    }
});


// ─── 404 handler ───
app.use((req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// ─── Global error handler (Express v5 compatible) ───
app.use((err, req, res, _next) => {
  console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err.message);
  console.error(err.stack);
  
  const statusCode = err.statusCode || err.status || 500;
  res.status(statusCode).json({
    message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
  });
});

const PORT = process.env.PORT || 5000;

// ─── Sync database and start server ───
console.log('⏳ Starting PostgreSQL database synchronization...');
sequelize.authenticate()
  .then(() => {
    console.log('⏳ Syncing schema...');
    return sequelize.sync({ alter: false });
  })
  .then(async () => {
    console.log('✅ PostgreSQL Database synchronized successfully.');

    // Bind HTTP listener immediately after DB sync so Render/LB health checks pass without waiting for seeders
    httpServer = app.listen(PORT, () => {
      console.log(`🚀 Backend server [${INSTANCE_ID}] running on http://localhost:${PORT}`);
      console.log(`📋 Health check: http://localhost:${PORT}/api/health`);
    });
    httpServer.keepAliveTimeout = 65000;
    httpServer.headersTimeout = 66000;

    httpServer.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`\n❌ Error: Port ${PORT} is already occupied!`);
        console.error(`👉 Another process is running on this port. To fix this, you can:`);
        console.error(`   1. Run 'npx kill-port ${PORT}' to automatically free up the port.`);
        console.error(`   2. Or modify the PORT variable inside backend/.env to another port (e.g., PORT=5001).\n`);
        process.exit(1);
      } else {
        console.error('❌ Server listener error:', err.message);
      }
    });

    await initRedis();
    
    // Ensure users.role_version column exists for JWT/session role synchronization
    try {
      await sequelize.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS role_version INTEGER NOT NULL DEFAULT 1');
    } catch (roleVerErr) {
      const code = roleVerErr.original?.code || roleVerErr.parent?.code;
      const isExpected = code === '42701' || code === 'ER_DUP_FIELDNAME' ||
                         (roleVerErr.message && /duplicate column|already exists/i.test(roleVerErr.message));
      if (!isExpected) {
        console.error('⚠️ [DB Schema Error] Unexpected error adding role_version column:', roleVerErr.message);
      }
    }

    // Ensure distance_from_source column exists on train_schedules for existing databases
    try {
      await sequelize.query('ALTER TABLE train_schedules ADD COLUMN IF NOT EXISTS distance_from_source INTEGER NULL');
    } catch (colErr) {
      const code = colErr.original?.code || colErr.parent?.code;
      const isExpected = code === '42701' || code === 'ER_DUP_FIELDNAME' ||
                         (colErr.message && /duplicate column|already exists/i.test(colErr.message));
      if (!isExpected) {
        console.error('⚠️ [DB Schema Error] Unexpected error adding distance_from_source column:', colErr.message);
      }
    }

    // Ensure securityalerts.user_id allows NULL for guest passenger SOS dispatches
    try {
      await sequelize.query('ALTER TABLE securityalerts ALTER COLUMN user_id DROP NOT NULL');
    } catch (modErr) {
      const isExpected = (modErr.message && /already|not a not-null/i.test(modErr.message));
      if (!isExpected) {
        console.warn('[DB Init] securityalerts column modification notice:', modErr.message);
      }
    }

    // Ensure user_security.emergency_contacts column exists
    try {
      await sequelize.query('ALTER TABLE user_security ADD COLUMN IF NOT EXISTS emergency_contacts JSONB NULL');
    } catch (secColErr) {
      const code = secColErr.original?.code || secColErr.parent?.code;
      const isExpected = code === '42701' || code === 'ER_DUP_FIELDNAME' ||
                         (secColErr.message && /duplicate column|already exists/i.test(secColErr.message));
      if (!isExpected) {
        console.warn('[DB Init] user_security column notice:', secColErr.message);
      }
    }

    // Ensure train_stops view is created for deterministic routing
    try {
      await sequelize.query(`
        CREATE OR REPLACE VIEW train_stops AS
        SELECT id, train_number AS train_no, train_number, station_code, arrival_time, departure_time, day_count, stop_sequence
        FROM train_schedules
      `);
    } catch (vErr) {
      console.warn('[DB Init] train_stops view notice:', vErr.message);
    }
    
    // Run seeders after sync (can be skipped for scaled secondary instances)
    if (process.env.SKIP_SEEDERS !== 'true') {
      try {
        console.log('⏳ Running seeders...');
        await seedAdmin();
        await seedTransports();
        await seedStations();
        await seedTrains();
        await seedFares();
        await seedFoodRecommendations();
        await seedChatbotKnowledge();
        await loadHotelData();
        await seedAdminPanelData();
        await seedStories();
        console.log('✅ Seeders completed.');
      } catch (seedErr) {
        console.error('⚠️  Seeder warning (non-fatal):', seedErr.message);
      }
    } else {
      console.log('⏩ SKIP_SEEDERS=true: Skipping seeder execution on secondary instance.');
    }
    
    // ─── Scheduled Background Worker: Pending Booking Expiration (P1 requirement) ───
    pendingExpiryInterval = setInterval(async () => {
      try {
        const expResult = await expirePendingBookings({ maxAgeMinutes: 15 });
        if (expResult?.expiredCount > 0) {
          console.log(`[LifecycleScheduler] Expired ${expResult.expiredCount} stale pending bookings.`);
        }
      } catch (expErr) {
        console.warn('[LifecycleScheduler] Expiry worker notice:', expErr.message);
      }
    }, 60000); // Recurring check every 60 seconds
  })
  .catch((err) => {
    console.error('❌ Failed to sync PostgreSQL database:', err.message);
    console.error('   Make sure PostgreSQL (aveora-postgres) is running and the database exists.');
    console.error('   Connection config: host=%s port=%s user=%s db=%s',
      process.env.DB_HOST || 'localhost',
      process.env.DB_PORT || '5432',
      process.env.DB_USER || 'aveora_user',
      process.env.DB_NAME || 'aveora_db'
    );
    process.exit(1);
  });

// ─── Graceful shutdown ───
const shutdown = (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  setHealthGauge(false);
  console.log(`\n${signal} received on [${INSTANCE_ID}]. Draining connections and shutting down gracefully...`);

  if (pendingExpiryInterval) {
    clearInterval(pendingExpiryInterval);
    pendingExpiryInterval = null;
  }

  const closeResources = () => {
    Promise.allSettled([
      sequelize.close(),
      closeRedis()
    ]).then(() => {
      console.log('Database and Redis connections closed.');
      process.exit(0);
    });
  };

  if (httpServer) {
    const forceTimer = setTimeout(() => {
      console.warn('Graceful drain timeout reached; forcing resource close.');
      closeResources();
    }, 10000);
    forceTimer.unref();
    httpServer.close(() => {
      clearTimeout(forceTimer);
      closeResources();
    });
  } else {
    closeResources();
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', (err) => {
  logger.fatal({ err: { message: err.message, stack: err.stack } }, `Fatal Uncaught Exception: ${err.message}`);
  // Do not continue in potentially corrupted state; close DB & Redis and exit with non-zero status
  Promise.allSettled([sequelize.close(), closeRedis()]).finally(() => {
    process.exit(1);
  });
});
process.on('unhandledRejection', (reason) => {
  logger.error({ reason: reason instanceof Error ? reason.message : reason, stack: reason instanceof Error ? reason.stack : undefined }, 'Unhandled Promise Rejection');
});

module.exports = { app };
