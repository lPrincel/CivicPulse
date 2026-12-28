const path = require('path');
const { z } = require('zod');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGO_URI: z.string().trim().min(1, 'MONGO_URI is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_EXPIRES_IN: z.string().trim().min(1).default('1d'),
  CORS_ORIGIN: z.string().trim().default(''),
  TRUST_PROXY: z.string().trim().default('false'),
  GEMINI_API_KEY: z.string().trim().optional().default(''),
  AI_TIMEOUT_MS: z.coerce.number().int().min(200).max(15000).default(4000),
  DUPLICATE_RADIUS_METERS: z.coerce.number().int().min(10).max(10000).default(250),
  STORAGE_PROVIDER: z.enum(['local', 'cloudinary', 's3']).default('local'),
  UPLOAD_DIR: z.string().trim().min(1).default('uploads'),
  MAX_UPLOAD_SIZE_BYTES: z.coerce.number().int().min(1024).max(10 * 1024 * 1024).default(5 * 1024 * 1024),
  CLOUDINARY_CLOUD_NAME: z.string().trim().optional().default(''),
  CLOUDINARY_API_KEY: z.string().trim().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().trim().optional().default(''),
  AWS_REGION: z.string().trim().optional().default(''),
  S3_BUCKET: z.string().trim().optional().default(''),
  S3_PUBLIC_BASE_URL: z.string().trim().optional().default(''),
  SSE_MAX_CONNECTIONS: z.coerce.number().int().min(1).max(5000).default(100),
  SSE_HEARTBEAT_MS: z.coerce.number().int().min(1000).max(120000).default(25000)
});

let cachedEnv = null;

const parseTrustProxy = (value) => {
  if (!value || value === 'false' || value === '0') return false;
  if (value === 'true') return 1;
  const asNum = Number(value);
  return Number.isInteger(asNum) && asNum >= 0 ? asNum : false;
};

const parseCorsOrigins = (value, nodeEnv) => {
  if (!value) {
    if (nodeEnv === 'production') {
      throw new Error('CORS_ORIGIN must be configured in production.');
    }
    return ['http://localhost:5173', 'http://127.0.0.1:5173'];
  }
  return value
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

const loadEnv = () => {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const messages = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${messages}`);
  }

  const raw = result.data;
  const uploadDirPath = path.isAbsolute(raw.UPLOAD_DIR)
    ? raw.UPLOAD_DIR
    : path.resolve(__dirname, '..', raw.UPLOAD_DIR);

  cachedEnv = {
    ...raw,
    corsOrigins: parseCorsOrigins(raw.CORS_ORIGIN, raw.NODE_ENV),
    trustProxy: parseTrustProxy(raw.TRUST_PROXY),
    uploadDirPath
  };

  return cachedEnv;
};

const getEnv = () => {
  if (!cachedEnv) {
    return loadEnv();
  }
  return cachedEnv;
};

const resetEnvCache = () => {
  cachedEnv = null;
};

module.exports = {
  loadEnv,
  getEnv,
  resetEnvCache
};
