const dns = require('dns').promises;
const net = require('net');
const env = require('../config/env');

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  '169.254.169.254',
]);

/**
 * Checks if an IPv4 or IPv6 address belongs to a private, loopback, link-local,
 * or reserved range to prevent Server-Side Request Forgery (SSRF).
 */
function isPrivateOrReservedIp(ip) {
  if (!ip) return true;

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  const normalized = ip.startsWith('::ffff:') ? ip.slice(7) : ip;

  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    const [a, b] = parts;

    if (a === 0) return true; // 0.0.0.0/8 ("this" network)
    if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
    if (a === 127) return true; // 127.0.0.0/8 (loopback)
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & cloud metadata)
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
    if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
    if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
    if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (benchmarking)
    if (a >= 224) return true; // Multicast & reserved (224.0.0.0/4+)
    return false;
  }

  if (net.isIPv6(normalized)) {
    const lower = normalized.toLowerCase();
    if (lower === '::' || lower === '::1') return true; // Unspecified & loopback
    if (lower.startsWith('fe80:')) return true; // Link-local
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // Unique local (fc00::/7)
    if (lower.startsWith('ff')) return true; // Multicast
    return false;
  }

  return true;
}

/**
 * Validates a URL string and resolves its DNS to ensure it does not point
 * to localhost, private networks, or cloud metadata endpoints.
 */
async function validateTargetUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format. Please provide a valid http:// or https:// URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS protocols are permitted.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('URLs containing embedded credentials are not permitted.');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost')
  ) {
    throw new Error(`Target hostname "${hostname}" is blocked by SSRF protection.`);
  }

  // If hostname is already an IP literal
  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error(`Target IP "${hostname}" is in a private or reserved range and is blocked.`);
    }
    return { parsedUrl: parsed, resolvedIps: [hostname] };
  }

  // Resolve DNS and check every returned IP
  let records;
  try {
    records = await dns.lookup(hostname, { all: true });
  } catch {
    throw new Error(`DNS resolution failed for hostname "${hostname}".`);
  }

  if (!records || records.length === 0) {
    throw new Error(`No DNS records found for hostname "${hostname}".`);
  }

  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error(
        `Hostname "${hostname}" resolves to a private or reserved IP address (${rec.address}) and is blocked.`
      );
    }
  }

  return {
    parsedUrl: parsed,
    resolvedIps: records.map((r) => r.address),
  };
}

/**
 * Performs an HTTP(S) request with SSRF protection, manual redirect validation,
 * timeout enforcement, and maximum response body size limit.
 */
async function safeFetch(targetUrl, options = {}) {
  const maxRedirects = options.maxRedirects ?? 5;
  const timeoutMs = options.timeoutMs ?? env.scanRequestTimeoutMs;
  const maxBytes = options.maxBytes ?? env.scanMaxResponseBytes;

  let currentUrl = targetUrl;
  const redirectChain = [];

  for (let hop = 0; hop <= maxRedirects; hop++) {
    await validateTargetUrl(currentUrl);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let response;
    try {
      response = await fetch(currentUrl, {
        method: options.method || 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'OneClickSecurityScanner/1.0 (+PreDeploymentCheck)',
          Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
          ...(options.headers || {}),
        },
      });
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400 && response.headers.get('location')) {
      const nextUrl = new URL(response.headers.get('location'), currentUrl).toString();
      redirectChain.push({ from: currentUrl, to: nextUrl, status: response.status });
      currentUrl = nextUrl;
      continue;
    }

    // Read response body up to maxBytes
    let bodyText = '';
    if (response.body) {
      const reader = response.body.getReader();
      const chunks = [];
      let totalBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel();
          chunks.push(value.slice(0, maxBytes - (totalBytes - value.byteLength)));
          break;
        }
        chunks.push(value);
      }

      const combined = Buffer.concat(chunks.map((c) => Buffer.from(c)));
      bodyText = combined.toString('utf8');
    }

    return {
      finalUrl: currentUrl,
      status: response.status,
      statusText: response.statusText,
      headers: Object.fromEntries(response.headers.entries()),
      bodyText,
      redirectChain,
    };
  }

  throw new Error(`Exceeded maximum redirect limit (${maxRedirects}).`);
}

module.exports = {
  isPrivateOrReservedIp,
  validateTargetUrl,
  safeFetch,
};
