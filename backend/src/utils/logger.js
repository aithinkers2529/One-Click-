const REDACT_KEYS = ['password', 'passwordHash', 'token', 'jwt', 'secret', 'apiKey', 'authorization', 'cookie'];

function sanitize(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitize);

  const out = {};
  for (const [key, val] of Object.entries(obj)) {
    const lower = key.toLowerCase();
    if (REDACT_KEYS.some((rk) => lower.includes(rk.toLowerCase()))) {
      out[key] = '[REDACTED]';
    } else if (typeof val === 'object' && val !== null) {
      out[key] = sanitize(val);
    } else {
      out[key] = val;
    }
  }
  return out;
}

const logger = {
  info(message, meta = {}) {
    console.log(JSON.stringify({ level: 'INFO', timestamp: new Date().toISOString(), message, ...sanitize(meta) }));
  },
  warn(message, meta = {}) {
    console.warn(JSON.stringify({ level: 'WARN', timestamp: new Date().toISOString(), message, ...sanitize(meta) }));
  },
  error(message, meta = {}) {
    console.error(JSON.stringify({ level: 'ERROR', timestamp: new Date().toISOString(), message, ...sanitize(meta) }));
  },
};

module.exports = logger;
