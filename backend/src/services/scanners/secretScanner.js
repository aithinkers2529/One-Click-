const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const env = require('../../config/env');

const execFileAsync = promisify(execFile);
const SCANNER_NAME = 'SecretScanner';

const IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.next', 'coverage', '__pycache__', '.venv']);
const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.pdf', '.zip', '.tar', '.gz',
  '.exe', '.dll', '.so', '.dylib', '.woff', '.woff2', '.ttf', '.eot', '.mp4', '.mp3',
]);

const SECRET_RULES = [
  {
    id: 'aws-access-key',
    title: 'Hardcoded AWS Access Key ID Detected',
    severity: 'CRITICAL',
    category: 'Exposed Credentials',
    regex: /\b(AKIA|ASIA)[0-9A-Z]{16}\b/g,
    recommendation: 'Revoke the exposed AWS key in IAM immediately, rotate credentials, and use IAM roles or environment variables.',
  },
  {
    id: 'private-key',
    title: 'Exposed Private Cryptographic Key Detected',
    severity: 'CRITICAL',
    category: 'Exposed Credentials',
    regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/g,
    recommendation: 'Remove the private key from source control, revoke/reissue the key pair, and load keys from a secure secrets manager.',
  },
  {
    id: 'github-token',
    title: 'Exposed GitHub Personal Access Token Detected',
    severity: 'CRITICAL',
    category: 'Exposed Credentials',
    regex: /\b(ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,})\b/g,
    recommendation: 'Revoke the GitHub token in Developer Settings immediately and use GitHub Actions secrets or OIDC.',
  },
  {
    id: 'stripe-live-key',
    title: 'Exposed Stripe Live Secret Key Detected',
    severity: 'CRITICAL',
    category: 'Exposed Credentials',
    regex: /\b(sk_live_|rk_live_)[0-9a-zA-Z]{16,}\b/g,
    recommendation: 'Roll the Stripe API key in the Stripe Dashboard immediately and inject it only via runtime environment variables.',
  },
  {
    id: 'google-api-key',
    title: 'Exposed Google API Key Detected',
    severity: 'HIGH',
    category: 'Exposed Credentials',
    regex: /\bAIza[0-9A-Za-z\-_]{35}\b/g,
    recommendation: 'Restrict or regenerate the Google API key in Google Cloud Console and move it to server-side environment configuration.',
  },
  {
    id: 'db-connection-string',
    title: 'Database Connection String with Embedded Password',
    severity: 'CRITICAL',
    category: 'Database Credentials',
    regex: /\b(?:mysql|postgres(?:ql)?|mongodb(?:\+srv)?|redis):\/\/[^:\s"']+:(?!\$\{)[^@\s"']{4,}@[^\s"']+/gi,
    recommendation: 'Remove hardcoded database credentials from source files and configure DATABASE_URL via secure environment variables.',
  },
  {
    id: 'generic-secret-assignment',
    title: 'Potential Hardcoded Secret or API Key Assignment',
    severity: 'HIGH',
    category: 'Exposed Secrets',
    regex: /(?:api[_-]?key|secret[_-]?key|jwt[_-]?secret|db[_-]?password|auth[_-]?token|access[_-]?token|client[_-]?secret)\s*[:=]\s*["']([A-Za-z0-9_\-./+=]{12,})["']/gi,
    recommendation: 'Replace hardcoded secrets with environment variable lookups (e.g., process.env.SECRET_KEY) and rotate the exposed value.',
  },
  {
    id: 'slack-token',
    title: 'Exposed Slack Token or Webhook URL Detected',
    severity: 'HIGH',
    category: 'Exposed Credentials',
    regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b|https:\/\/hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]+/g,
    recommendation: 'Revoke the Slack token/webhook and store it in an encrypted secrets store.',
  },
];

function redactSecret(value) {
  if (!value || value.length <= 8) return '****';
  return `${value.slice(0, 4)}${'*'.repeat(Math.min(12, value.length - 8))}${value.slice(-4)}`;
}

function collectFiles(dir, rootDir, out = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath, rootDir, out);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (BINARY_EXTENSIONS.has(ext)) continue;
      const stat = fs.statSync(fullPath);
      if (stat.size <= 1024 * 1024) {
        out.push({ fullPath, relPath: path.relative(rootDir, fullPath).replace(/\\/g, '/') });
      }
    }
  }
  return out;
}

async function tryGitleaks(targetDir) {
  const reportPath = path.join(targetDir, '.gitleaks-report-tmp.json');
  try {
    await execFileAsync(
      env.gitleaksPath,
      ['detect', '--source', targetDir, '--no-git', '--report-format', 'json', '--report-path', reportPath, '--exit-code', '0'],
      { timeout: 30000 }
    );
    if (!fs.existsSync(reportPath)) return { available: true, findings: [] };
    const raw = fs.readFileSync(reportPath, 'utf8');
    fs.unlinkSync(reportPath);
    const parsed = JSON.parse(raw || '[]');
    const findings = (Array.isArray(parsed) ? parsed : []).map((item) => ({
      title: `Secret Detected by Gitleaks: ${item.Description || item.RuleID}`,
      description: `Gitleaks rule "${item.RuleID}" identified a potential exposed secret in source code.`,
      category: 'Exposed Secrets',
      severity: 'CRITICAL',
      affectedResource: `${item.File || 'unknown'}:${item.StartLine || 1}`,
      evidence: `Matched rule ${item.RuleID} at line ${item.StartLine || 1}: ${redactSecret(item.Secret || item.Match || '')}`,
      recommendation: 'Remove the secret from the codebase, rotate the credential immediately, and use environment variables.',
      scannerName: 'Gitleaks',
      timestamp: new Date().toISOString(),
    }));
    return { available: true, findings };
  } catch (err) {
    if (fs.existsSync(reportPath)) {
      try { fs.unlinkSync(reportPath); } catch {}
    }
    return { available: false, reason: err.code === 'ENOENT' ? 'Gitleaks binary not installed' : err.message };
  }
}

/**
 * Scans extracted source code for hardcoded secrets and credentials.
 * Uses Gitleaks when available, falling back to the built-in deterministic pattern engine.
 */
async function scanSecrets(targetDir) {
  const gitleaksResult = await tryGitleaks(targetDir);
  if (gitleaksResult.available) {
    return {
      scannerName: 'Gitleaks',
      status: 'COMPLETED',
      message: `Gitleaks scan completed (${gitleaksResult.findings.length} finding(s)).`,
      findings: gitleaksResult.findings,
    };
  }

  // Fallback: built-in deterministic pattern scanner
  const findings = [];
  const files = collectFiles(targetDir, targetDir);

  for (const file of files) {
    let content;
    try {
      content = fs.readFileSync(file.fullPath, 'utf8');
    } catch {
      continue;
    }

    // Skip obvious example/template env files from critical alerts unless they have real prefixes
    const isExampleFile = /\.(example|sample|template)$/i.test(file.relPath);
    const lines = content.split(/\r?\n/);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line || line.length > 2000) continue;

      for (const rule of SECRET_RULES) {
        rule.regex.lastIndex = 0;
        const match = rule.regex.exec(line);
        if (match) {
          const matchedText = match[1] || match[0];
          // Ignore placeholder values in generic rule
          if (
            rule.id === 'generic-secret-assignment' &&
            /^(your[_-]|replace[_-]|example|changeme|dummy|test|placeholder|xxxx)/i.test(matchedText)
          ) {
            continue;
          }

          findings.push({
            title: rule.title,
            description: `Detected a sensitive pattern (${rule.id}) in ${file.relPath}.`,
            category: rule.category,
            severity: isExampleFile ? 'LOW' : rule.severity,
            affectedResource: `${file.relPath}:${i + 1}`,
            evidence: `Line ${i + 1}: ${redactSecret(matchedText)}`,
            recommendation: rule.recommendation,
            scannerName: `${SCANNER_NAME} (Fallback Pattern Engine)`,
            timestamp: new Date().toISOString(),
          });
        }
      }
    }
  }

  return {
    scannerName: SCANNER_NAME,
    status: 'WARNING',
    message: `Gitleaks CLI unavailable (${gitleaksResult.reason}); completed with built-in deterministic secret scanner across ${files.length} files.`,
    findings,
  };
}

module.exports = { scanSecrets, redactSecret };
