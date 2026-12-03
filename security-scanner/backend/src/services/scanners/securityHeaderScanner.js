const { safeFetch } = require('../../utils/ssrfProtection');

const SCANNER_NAME = 'SecurityHeaderScanner';

function buildFinding(fields) {
  return {
    ...fields,
    scannerName: SCANNER_NAME,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Evaluates HTTP security headers on the target URL response.
 */
async function scanSecurityHeaders(targetUrl) {
  const findings = [];

  try {
    const response = await safeFetch(targetUrl);
    const headers = response.headers;
    const finalUrl = response.finalUrl;
    const isHttps = finalUrl.startsWith('https://');

    // 1. Strict-Transport-Security (HSTS)
    if (isHttps && !headers['strict-transport-security']) {
      findings.push(
        buildFinding({
          title: 'Missing Strict-Transport-Security (HSTS) Header',
          description:
            'The HSTS header is not present, allowing potential SSL-stripping downgrade attacks on initial HTTP visits.',
          category: 'HTTP Security Headers',
          severity: 'MEDIUM',
          affectedResource: finalUrl,
          evidence: 'Header "strict-transport-security" was absent from the HTTPS response.',
          recommendation:
            'Add "Strict-Transport-Security: max-age=31536000; includeSubDomains" to all HTTPS responses.',
        })
      );
    }

    // 2. Content-Security-Policy (CSP)
    const csp = headers['content-security-policy'];
    if (!csp) {
      findings.push(
        buildFinding({
          title: 'Missing Content-Security-Policy (CSP) Header',
          description:
            'No Content-Security-Policy header is configured, leaving the application with reduced defense-in-depth against Cross-Site Scripting (XSS) and data injection.',
          category: 'HTTP Security Headers',
          severity: 'HIGH',
          affectedResource: finalUrl,
          evidence: 'Header "content-security-policy" was absent from the HTTP response.',
          recommendation:
            "Define a restrictive Content-Security-Policy header (e.g., default-src 'self'; script-src 'self'; object-src 'none').",
        })
      );
    } else if (csp.includes("'unsafe-inline'") || csp.includes("'unsafe-eval'")) {
      findings.push(
        buildFinding({
          title: 'Permissive Content-Security-Policy Directives Detected',
          description:
            "The Content-Security-Policy allows 'unsafe-inline' or 'unsafe-eval', which significantly weakens XSS protection.",
          category: 'HTTP Security Headers',
          severity: 'LOW',
          affectedResource: finalUrl,
          evidence: `Content-Security-Policy: ${csp.slice(0, 300)}`,
          recommendation:
            "Replace 'unsafe-inline' and 'unsafe-eval' with cryptographic nonces or hashes where feasible.",
        })
      );
    }

    // 3. X-Frame-Options / frame-ancestors
    const xfo = headers['x-frame-options'];
    const hasFrameAncestors = csp && csp.toLowerCase().includes('frame-ancestors');
    if (!xfo && !hasFrameAncestors) {
      findings.push(
        buildFinding({
          title: 'Missing Clickjacking Protection (X-Frame-Options / frame-ancestors)',
          description:
            'Neither X-Frame-Options nor CSP frame-ancestors is set, allowing external sites to embed this application in an iframe (clickjacking risk).',
          category: 'HTTP Security Headers',
          severity: 'MEDIUM',
          affectedResource: finalUrl,
          evidence: 'Both "x-frame-options" and CSP "frame-ancestors" were absent.',
          recommendation:
            'Set "X-Frame-Options: DENY" (or SAMEORIGIN) and include "frame-ancestors \'none\'" in your CSP.',
        })
      );
    }

    // 4. X-Content-Type-Options
    const xcto = headers['x-content-type-options'];
    if (!xcto || xcto.toLowerCase() !== 'nosniff') {
      findings.push(
        buildFinding({
          title: 'Missing X-Content-Type-Options: nosniff Header',
          description:
            'Without X-Content-Type-Options: nosniff, browsers may MIME-sniff responses away from their declared Content-Type.',
          category: 'HTTP Security Headers',
          severity: 'LOW',
          affectedResource: finalUrl,
          evidence: `Header "x-content-type-options" was ${xcto ? `"${xcto}"` : 'absent'}.`,
          recommendation: 'Set "X-Content-Type-Options: nosniff" on all responses.',
        })
      );
    }

    // 5. Referrer-Policy
    if (!headers['referrer-policy']) {
      findings.push(
        buildFinding({
          title: 'Missing Referrer-Policy Header',
          description:
            'No Referrer-Policy is set, which may leak full URLs (including query parameters) to third-party origins when users follow external links.',
          category: 'HTTP Security Headers',
          severity: 'LOW',
          affectedResource: finalUrl,
          evidence: 'Header "referrer-policy" was absent.',
          recommendation: 'Set "Referrer-Policy: strict-origin-when-cross-origin" or "no-referrer".',
        })
      );
    }

    // 6. Permissions-Policy
    if (!headers['permissions-policy']) {
      findings.push(
        buildFinding({
          title: 'Missing Permissions-Policy Header',
          description:
            'Permissions-Policy is not configured to explicitly restrict browser features such as camera, microphone, or geolocation.',
          category: 'HTTP Security Headers',
          severity: 'INFORMATIONAL',
          affectedResource: finalUrl,
          evidence: 'Header "permissions-policy" was absent.',
          recommendation:
            'Add a Permissions-Policy header disabling unused browser APIs (e.g., camera=(), microphone=(), geolocation=()).',
        })
      );
    }

    // 7. Overly permissive CORS with credentials
    const acao = headers['access-control-allow-origin'];
    const acac = headers['access-control-allow-credentials'];
    if (acao === '*' && acac === 'true') {
      findings.push(
        buildFinding({
          title: 'Insecure CORS Configuration (Wildcard Origin with Credentials)',
          description:
            'The server sets Access-Control-Allow-Origin: * alongside Access-Control-Allow-Credentials: true, which is an unsafe cross-origin policy.',
          category: 'Access Control',
          severity: 'HIGH',
          affectedResource: finalUrl,
          evidence: `Access-Control-Allow-Origin: ${acao}, Access-Control-Allow-Credentials: ${acac}`,
          recommendation: 'Restrict Access-Control-Allow-Origin to an explicit allowlist of trusted origins.',
        })
      );
    }

    return {
      scannerName: SCANNER_NAME,
      status: 'COMPLETED',
      message: `Evaluated HTTP security headers on ${finalUrl}.`,
      findings,
    };
  } catch (err) {
    return {
      scannerName: SCANNER_NAME,
      status: 'FAILED',
      message: `Security header scan failed: ${err.message}`,
      findings,
    };
  }
}

module.exports = { scanSecurityHeaders };
