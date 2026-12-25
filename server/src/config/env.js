import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load server/.env first, then fallback to root .env
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const parseIntEnv = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  port: parseIntEnv(process.env.PORT, 5000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/leadscout',
  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'production'
      ? ''
      : 'leadscout-dev-only-secret-change-before-production-32chars'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  osmUserAgent:
    process.env.OSM_USER_AGENT || 'LeadScout/1.0 (B2B Lead Research; contact@leadscout.local)',
  nominatimBaseUrl:
    process.env.NOMINATIM_BASE_URL || 'https://nominatim.openstreetmap.org',
  overpassBaseUrl:
    process.env.OVERPASS_BASE_URL || 'https://overpass-api.de/api/interpreter',
  providerRateLimitMs: parseIntEnv(process.env.PROVIDER_RATE_LIMIT_MS, 1100),
  enrichmentConcurrency: parseIntEnv(process.env.ENRICHMENT_CONCURRENCY, 4),
  enrichmentTimeoutMs: parseIntEnv(process.env.ENRICHMENT_TIMEOUT_MS, 8000),
  enrichmentMaxPages: parseIntEnv(process.env.ENRICHMENT_MAX_PAGES, 3),
  enrichmentMaxBytes: parseIntEnv(process.env.ENRICHMENT_MAX_BYTES, 1572864),
  enablePlaywrightFallback: process.env.ENABLE_PLAYWRIGHT_FALLBACK === 'true',
  enableScheduledRefresh: process.env.ENABLE_SCHEDULED_REFRESH === 'true',
  refreshCronSchedule: process.env.REFRESH_CRON_SCHEDULE || '0 2 * * 0',
  refreshStaleDays: parseIntEnv(process.env.REFRESH_STALE_DAYS, 30)
};

if (env.isProd && (!env.jwtSecret || env.jwtSecret.length < 32)) {
  throw new Error('JWT_SECRET must be set to at least 32 characters in production');
}

export default env;

