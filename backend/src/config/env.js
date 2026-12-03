require('dotenv').config();

const env = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl:
    process.env.FRONTEND_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:5173'),
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || 'dev-fallback-secret-do-not-use-in-prod-32chars',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  maxUploadSizeMb: parseInt(process.env.MAX_UPLOAD_SIZE_MB || '100', 10),
  maxZipFiles: parseInt(process.env.MAX_ZIP_FILES || '2500', 10),
  maxZipUncompressedBytes: 250 * 1024 * 1024, // 250 MB zip bomb limit
  scanRequestTimeoutMs: parseInt(process.env.SCAN_REQUEST_TIMEOUT_MS || '10000', 10),
  scanMaxResponseBytes: parseInt(process.env.SCAN_MAX_RESPONSE_BYTES || '2097152', 10),
  gitleaksPath: process.env.GITLEAKS_PATH || 'gitleaks',
  osvScannerPath: process.env.OSV_SCANNER_PATH || 'osv-scanner',
  zapApiUrl: process.env.ZAP_API_URL || '',
  zapApiKey: process.env.ZAP_API_KEY || '',
  aiApiKey: process.env.AI_API_KEY || '',
  aiApiBaseUrl: process.env.AI_API_BASE_URL || 'https://api.openai.com/v1',
  aiModel: process.env.AI_MODEL || 'gpt-4o-mini',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  googleCallbackUrl:
    process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5000/api/auth/google/callback',
};

module.exports = env;
