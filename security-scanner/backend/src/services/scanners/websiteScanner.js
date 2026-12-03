const { safeFetch, validateTargetUrl } = require('../../utils/ssrfProtection');

const SCANNER_NAME = 'WebsiteScanner';

function buildFinding(fields) {
  return {
    ...fields,
    scannerName: SCANNER_NAME,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Checks HTTPS availability, HTTP->HTTPS redirect behavior, cookie flags,
 * server header disclosure, and mixed-content references.
 */
async function scanWebsite(targetUrl) {
  const findings = [];
  const metadata = {
    finalUrl: targetUrl,
    statusCode: null,
    httpsAvailable: false,
    redirectsToHttps: null,
    responseTimeMs: null,
  };

  try {
    const { parsedUrl } = await validateTargetUrl(targetUrl);
    const startTime = Date.now();
    const response = await safeFetch(targetUrl);
    metadata.responseTimeMs = Date.now() - startTime;
    metadata.finalUrl = response.finalUrl;
    metadata.statusCode = response.status;

    const finalParsed = new URL(response.finalUrl);
    metadata.httpsAvailable = finalParsed.protocol === 'https:';

    // 1. Check if target uses plain HTTP without redirecting to HTTPS
    if (parsedUrl.protocol === 'http:') {
      if (finalParsed.protocol === 'https:') {
        metadata.redirectsToHttps = true;
      } else {
        metadata.redirectsToHttps = false;
        findings.push(
          buildFinding({
            title: 'Application Accessible Over Unencrypted HTTP',
            description:
              'The target URL responded over plain HTTP without redirecting to HTTPS. Traffic between clients and the server can be intercepted or tampered with.',
            category: 'Transport Security',
            severity: 'HIGH',
            affectedResource: response.finalUrl,
            evidence: `Requested ${targetUrl}; final URL remained ${response.finalUrl} (HTTP ${response.status}).`,
            recommendation:
              'Enforce HTTPS across the entire application by configuring a permanent (301/308) HTTP-to-HTTPS redirect and enabling HSTS.',
          })
        );
      }
    } else {
      // Target is https:// - also check if http:// redirects to https://
      try {
        const httpUrl = new URL(targetUrl);
        httpUrl.protocol = 'http:';
        const httpResp = await safeFetch(httpUrl.toString(), { timeoutMs: 5000 });
        const httpFinal = new URL(httpResp.finalUrl);
        metadata.redirectsToHttps = httpFinal.protocol === 'https:';
        if (!metadata.redirectsToHttps) {
          findings.push(
            buildFinding({
              title: 'HTTP Endpoint Does Not Redirect to HTTPS',
              description:
                'While HTTPS is available, requests to the plain HTTP version of the site are not automatically redirected to HTTPS.',
              category: 'Transport Security',
              severity: 'MEDIUM',
              affectedResource: httpUrl.toString(),
              evidence: `HTTP request to ${httpUrl.toString()} resolved to ${httpResp.finalUrl} with status ${httpResp.status}.`,
              recommendation:
                'Configure your web server or reverse proxy to redirect all port 80 HTTP traffic to HTTPS (301 Moved Permanently).',
            })
          );
        }
      } catch {
        // Port 80 closed or unreachable is acceptable when HTTPS is enforced
        metadata.redirectsToHttps = null;
      }
    }

    // 2. Server version / technology stack disclosure
    const serverHeader = response.headers['server'];
    const poweredBy = response.headers['x-powered-by'];
    if (poweredBy) {
      findings.push(
        buildFinding({
          title: 'Technology Stack Disclosed via X-Powered-By Header',
          description:
            'The server exposes the underlying framework or runtime in the X-Powered-By HTTP response header, aiding attackers in targeted fingerprinting.',
          category: 'Information Disclosure',
          severity: 'LOW',
          affectedResource: response.finalUrl,
          evidence: `X-Powered-By: ${poweredBy}`,
          recommendation:
            'Disable the X-Powered-By header (e.g., app.disable("x-powered-by") or helmet() in Express.js).',
        })
      );
    }

    if (serverHeader && /\d+\.\d+/.test(serverHeader)) {
      findings.push(
        buildFinding({
          title: 'Server Software Version Disclosed in Header',
          description:
            'The Server response header includes a specific version number, which makes it easier to identify known CVEs for the web server.',
          category: 'Information Disclosure',
          severity: 'LOW',
          affectedResource: response.finalUrl,
          evidence: `Server: ${serverHeader}`,
          recommendation:
            'Configure your web server or proxy (e.g., server_tokens off in Nginx) to omit version numbers from the Server header.',
        })
      );
    }

    // 3. Insecure cookie attributes
    const setCookie = response.headers['set-cookie'];
    if (setCookie) {
      const cookies = Array.isArray(setCookie) ? setCookie : [setCookie];
      for (const cookie of cookies) {
        const cookieName = cookie.split('=')[0].trim();
        const lower = cookie.toLowerCase();
        const missingFlags = [];
        if (metadata.httpsAvailable && !lower.includes('secure')) missingFlags.push('Secure');
        if (!lower.includes('httponly')) missingFlags.push('HttpOnly');
        if (!lower.includes('samesite')) missingFlags.push('SameSite');

        if (missingFlags.length > 0) {
          findings.push(
            buildFinding({
              title: `Cookie "${cookieName}" Missing Security Attributes`,
              description: `A cookie set by the server is missing recommended security flags (${missingFlags.join(', ')}), increasing exposure to XSS theft or CSRF.`,
              category: 'Session & Cookie Security',
              severity: missingFlags.includes('HttpOnly') || missingFlags.includes('Secure') ? 'MEDIUM' : 'LOW',
              affectedResource: response.finalUrl,
              evidence: `Set-Cookie for "${cookieName}" lacks: ${missingFlags.join(', ')}.`,
              recommendation:
                'Set Secure, HttpOnly, and SameSite=Lax (or Strict) attributes on all session and sensitive cookies.',
            })
          );
        }
      }
    }

    // 4. Mixed content check on HTTPS pages
    if (metadata.httpsAvailable && response.bodyText) {
      const mixedMatches = response.bodyText.match(/(?:src|href|action)=["']http:\/\/[^"']+["']/gi);
      if (mixedMatches && mixedMatches.length > 0) {
        findings.push(
          buildFinding({
            title: 'Mixed Content References Detected on HTTPS Page',
            description:
              'The HTTPS page references external resources or form actions over insecure HTTP, which browsers may block or attackers could intercept.',
            category: 'Transport Security',
            severity: 'MEDIUM',
            affectedResource: response.finalUrl,
            evidence: `Found ${mixedMatches.length} insecure HTTP reference(s), e.g. ${mixedMatches.slice(0, 3).join(', ')}`,
            recommendation:
              'Update all asset URLs, scripts, stylesheets, and form actions to use HTTPS or protocol-relative/relative paths.',
          })
        );
      }
    }

    return {
      scannerName: SCANNER_NAME,
      status: 'COMPLETED',
      message: `Completed HTTP/HTTPS check (HTTP ${response.status} in ${metadata.responseTimeMs}ms).`,
      metadata,
      findings,
    };
  } catch (err) {
    return {
      scannerName: SCANNER_NAME,
      status: 'FAILED',
      message: `Website scan failed: ${err.message}`,
      metadata,
      findings,
    };
  }
}

module.exports = { scanWebsite };
