const tls = require('tls');
const { validateTargetUrl } = require('../../utils/ssrfProtection');

const SCANNER_NAME = 'SSLScanner';

function buildFinding(fields) {
  return {
    ...fields,
    scannerName: SCANNER_NAME,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Inspects TLS/SSL certificate validity, expiration, issuer, and protocol version.
 */
async function scanSSL(targetUrl) {
  const findings = [];
  let parsedUrl;

  try {
    ({ parsedUrl } = await validateTargetUrl(targetUrl));
  } catch (err) {
    return {
      scannerName: SCANNER_NAME,
      status: 'FAILED',
      message: `SSL check aborted: ${err.message}`,
      findings,
    };
  }

  if (parsedUrl.protocol !== 'https:') {
    findings.push(
      buildFinding({
        title: 'TLS/SSL Not Enabled on Target URL',
        description:
          'The provided URL uses plain HTTP instead of HTTPS, so no TLS certificate or encrypted transport is active on this endpoint.',
        category: 'SSL/TLS Security',
        severity: 'HIGH',
        affectedResource: targetUrl,
        evidence: `Protocol is ${parsedUrl.protocol} (expected https:).`,
        recommendation:
          'Provision a valid TLS certificate (e.g., via Let’s Encrypt or your hosting provider) and serve the application over HTTPS.',
      })
    );
    return {
      scannerName: SCANNER_NAME,
      status: 'COMPLETED',
      message: 'Target uses HTTP; TLS certificate check skipped.',
      findings,
    };
  }

  const host = parsedUrl.hostname;
  const port = parsedUrl.port ? parseInt(parsedUrl.port, 10) : 443;

  return new Promise((resolve) => {
    const socket = tls.connect(
      {
        host,
        port,
        servername: host,
        rejectUnauthorized: false,
        timeout: 8000,
      },
      () => {
        try {
          const cert = socket.getPeerCertificate();
          const protocol = socket.getProtocol();
          const authorized = socket.authorized;
          const authError = socket.authorizationError;

          if (!cert || Object.keys(cert).length === 0) {
            findings.push(
              buildFinding({
                title: 'No TLS Certificate Presented by Server',
                description: 'The server completed a connection without presenting an X.509 certificate.',
                category: 'SSL/TLS Security',
                severity: 'CRITICAL',
                affectedResource: `${host}:${port}`,
                evidence: 'Peer certificate object was empty.',
                recommendation: 'Configure a valid X.509 TLS certificate chain on the web server.',
              })
            );
          } else {
            if (!authorized) {
              findings.push(
                buildFinding({
                  title: 'Untrusted or Invalid TLS Certificate',
                  description:
                    'The server TLS certificate failed standard chain/hostname verification, which causes browser security warnings.',
                  category: 'SSL/TLS Security',
                  severity: 'CRITICAL',
                  affectedResource: `${host}:${port}`,
                  evidence: `TLS authorization error: ${authError || 'Unknown certificate error'}. Subject: ${cert.subject?.CN || 'N/A'}, Issuer: ${cert.issuer?.O || cert.issuer?.CN || 'N/A'}.`,
                  recommendation:
                    'Install a valid certificate issued by a trusted Certificate Authority matching the domain name and include all intermediate certificates.',
                })
              );
            }

            if (cert.valid_to) {
              const expiryDate = new Date(cert.valid_to);
              const daysRemaining = Math.floor((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));

              if (daysRemaining < 0) {
                findings.push(
                  buildFinding({
                    title: 'TLS Certificate Has Expired',
                    description: 'The server TLS certificate is past its expiration date.',
                    category: 'SSL/TLS Security',
                    severity: 'CRITICAL',
                    affectedResource: `${host}:${port}`,
                    evidence: `Certificate expired on ${expiryDate.toISOString()} (${Math.abs(daysRemaining)} days ago).`,
                    recommendation: 'Renew and deploy a new TLS certificate immediately and enable automated renewal.',
                  })
                );
              } else if (daysRemaining <= 14) {
                findings.push(
                  buildFinding({
                    title: 'TLS Certificate Expiring Soon (<= 14 Days)',
                    description: 'The TLS certificate will expire within 14 days, risking an outage and security warnings.',
                    category: 'SSL/TLS Security',
                    severity: 'HIGH',
                    affectedResource: `${host}:${port}`,
                    evidence: `Certificate expires on ${expiryDate.toISOString()} (${daysRemaining} days remaining).`,
                    recommendation: 'Renew the TLS certificate before expiration and verify auto-renewal jobs.',
                  })
                );
              } else if (daysRemaining <= 30) {
                findings.push(
                  buildFinding({
                    title: 'TLS Certificate Expiring Within 30 Days',
                    description: 'The TLS certificate is approaching its expiration window.',
                    category: 'SSL/TLS Security',
                    severity: 'LOW',
                    affectedResource: `${host}:${port}`,
                    evidence: `Certificate expires on ${expiryDate.toISOString()} (${daysRemaining} days remaining).`,
                    recommendation: 'Schedule certificate renewal or verify automated ACME/Let’s Encrypt renewal.',
                  })
                );
              }
            }
          }

          if (protocol === 'TLSv1' || protocol === 'TLSv1.1' || protocol === 'SSLv3') {
            findings.push(
              buildFinding({
                title: `Deprecated TLS Protocol Negotiated (${protocol})`,
                description:
                  'The server negotiated an outdated cryptographic protocol that has known weaknesses and is deprecated by modern standards.',
                category: 'SSL/TLS Security',
                severity: 'HIGH',
                affectedResource: `${host}:${port}`,
                evidence: `Negotiated protocol: ${protocol}.`,
                recommendation: 'Disable TLS 1.0 and TLS 1.1; configure the server to support only TLS 1.2 and TLS 1.3.',
              })
            );
          }

          socket.end();
          resolve({
            scannerName: SCANNER_NAME,
            status: 'COMPLETED',
            message: `TLS handshake completed (${protocol || 'unknown protocol'}).`,
            metadata: {
              protocol,
              authorized,
              validTo: cert?.valid_to || null,
              issuer: cert?.issuer?.O || cert?.issuer?.CN || null,
            },
            findings,
          });
        } catch (err) {
          socket.destroy();
          resolve({
            scannerName: SCANNER_NAME,
            status: 'FAILED',
            message: `SSL inspection error: ${err.message}`,
            findings,
          });
        }
      }
    );

    socket.on('timeout', () => {
      socket.destroy();
      resolve({
        scannerName: SCANNER_NAME,
        status: 'FAILED',
        message: 'TLS connection timed out.',
        findings,
      });
    });

    socket.on('error', (err) => {
      resolve({
        scannerName: SCANNER_NAME,
        status: 'FAILED',
        message: `TLS connection error: ${err.message}`,
        findings,
      });
    });
  });
}

module.exports = { scanSSL };
