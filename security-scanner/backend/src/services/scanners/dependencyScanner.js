const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const env = require('../../config/env');

const execFileAsync = promisify(execFile);
const SCANNER_NAME = 'DependencyScanner';

function findManifestFiles(dir, rootDir, out = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      findManifestFiles(fullPath, rootDir, out);
    } else if (
      ['package.json', 'package-lock.json', 'requirements.txt', 'yarn.lock'].includes(entry.name)
    ) {
      out.push({
        name: entry.name,
        fullPath,
        relPath: path.relative(rootDir, fullPath).replace(/\\/g, '/'),
      });
    }
  }
  return out;
}

function cleanSemver(versionSpec) {
  if (!versionSpec || typeof versionSpec !== 'string') return null;
  const cleaned = versionSpec.trim().replace(/^[~^>=<]+/, '');
  const match = cleaned.match(/^(\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?)/);
  return match ? match[1] : null;
}

function parseDependencies(manifests) {
  const queries = [];
  const seen = new Set();

  for (const manifest of manifests) {
    try {
      const content = fs.readFileSync(manifest.fullPath, 'utf8');

      if (manifest.name === 'package-lock.json') {
        const lock = JSON.parse(content);
        const packages = lock.packages || lock.dependencies || {};
        for (const [pkgKey, meta] of Object.entries(packages)) {
          const pkgName = pkgKey.replace(/^node_modules\//, '').split('node_modules/').pop();
          const version = meta?.version;
          if (!pkgName || !version) continue;
          const id = `npm:${pkgName}@${version}`;
          if (!seen.has(id)) {
            seen.add(id);
            queries.push({
              ecosystem: 'npm',
              name: pkgName,
              version,
              sourceFile: manifest.relPath,
            });
          }
        }
      } else if (manifest.name === 'package.json') {
        const pkg = JSON.parse(content);
        const allDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
        for (const [pkgName, spec] of Object.entries(allDeps)) {
          const version = cleanSemver(spec);
          if (!version) continue;
          const id = `npm:${pkgName}@${version}`;
          if (!seen.has(id)) {
            seen.add(id);
            queries.push({
              ecosystem: 'npm',
              name: pkgName,
              version,
              sourceFile: manifest.relPath,
            });
          }
        }
      } else if (manifest.name === 'requirements.txt') {
        const lines = content.split(/\r?\n/);
        for (const line of lines) {
          const trimmed = line.split('#')[0].trim();
          if (!trimmed) continue;
          const match = trimmed.match(/^([A-Za-z0-9_.-]+)\s*==\s*([A-Za-z0-9_.-]+)/);
          if (match) {
            const [, pkgName, version] = match;
            const id = `PyPI:${pkgName}@${version}`;
            if (!seen.has(id)) {
              seen.add(id);
              queries.push({
                ecosystem: 'PyPI',
                name: pkgName,
                version,
                sourceFile: manifest.relPath,
              });
            }
          }
        }
      }
    } catch {
      // Skip malformed manifest files gracefully
    }
  }

  return queries;
}

function mapOsvSeverity(vuln) {
  const dbSeverity = vuln?.database_specific?.severity;
  if (dbSeverity && ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].includes(dbSeverity.toUpperCase())) {
    return dbSeverity.toUpperCase();
  }
  const cvss = vuln?.severity?.[0]?.score;
  if (typeof cvss === 'string' && cvss.includes('CVSS:')) {
    return 'HIGH';
  }
  return 'MEDIUM';
}

async function tryOsvCli(targetDir) {
  try {
    const { stdout } = await execFileAsync(
      env.osvScannerPath,
      ['--format', 'json', '--recursive', targetDir],
      { timeout: 45000 }
    );
    const parsed = JSON.parse(stdout || '{}');
    const findings = [];
    for (const res of parsed.results || []) {
      for (const pkg of res.packages || []) {
        for (const vuln of pkg.vulnerabilities || []) {
          findings.push({
            title: `Vulnerable Dependency: ${pkg.package.name}@${pkg.package.version} (${vuln.id})`,
            description: vuln.summary || vuln.details || 'Known security vulnerability in dependency.',
            category: 'Vulnerable Dependencies',
            severity: mapOsvSeverity(vuln),
            affectedResource: `${pkg.package.name}@${pkg.package.version} (${res.source?.path || 'manifest'})`,
            evidence: `Advisory ${vuln.id}: ${vuln.summary || 'See OSV database for details.'}`,
            recommendation: `Upgrade ${pkg.package.name} to a patched version that resolves ${vuln.id}.`,
            scannerName: 'OSV-Scanner',
            timestamp: new Date().toISOString(),
          });
        }
      }
    }
    return { available: true, findings };
  } catch (err) {
    // osv-scanner exits with code 1 when vulnerabilities ARE found; check stdout
    if (err.stdout && err.stdout.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(err.stdout);
        const findings = [];
        for (const res of parsed.results || []) {
          for (const pkg of res.packages || []) {
            for (const vuln of pkg.vulnerabilities || []) {
              findings.push({
                title: `Vulnerable Dependency: ${pkg.package.name}@${pkg.package.version} (${vuln.id})`,
                description: vuln.summary || vuln.details || 'Known security vulnerability in dependency.',
                category: 'Vulnerable Dependencies',
                severity: mapOsvSeverity(vuln),
                affectedResource: `${pkg.package.name}@${pkg.package.version}`,
                evidence: `Advisory ${vuln.id}: ${vuln.summary || 'Known advisory'}`,
                recommendation: `Upgrade ${pkg.package.name} to a patched release.`,
                scannerName: 'OSV-Scanner',
                timestamp: new Date().toISOString(),
              });
            }
          }
        }
        return { available: true, findings };
      } catch {}
    }
    return { available: false, reason: err.code === 'ENOENT' ? 'osv-scanner binary not installed' : err.message };
  }
}

/**
 * Scans dependency manifests for known CVEs using OSV-Scanner CLI or OSV.dev API fallback.
 */
async function scanDependencies(targetDir) {
  const manifests = findManifestFiles(targetDir, targetDir);
  if (manifests.length === 0) {
    return {
      scannerName: SCANNER_NAME,
      status: 'COMPLETED',
      message: 'No supported dependency manifests (package.json, package-lock.json, requirements.txt) found.',
      findings: [],
    };
  }

  const cliResult = await tryOsvCli(targetDir);
  if (cliResult.available) {
    return {
      scannerName: 'OSV-Scanner',
      status: 'COMPLETED',
      message: `OSV-Scanner completed (${cliResult.findings.length} vulnerable package(s) found).`,
      findings: cliResult.findings,
    };
  }

  // Fallback: Parse manifests and query OSV.dev batch API
  const deps = parseDependencies(manifests).slice(0, 200);
  if (deps.length === 0) {
    return {
      scannerName: SCANNER_NAME,
      status: 'COMPLETED',
      message: `Found ${manifests.length} manifest(s), but no pinned dependency versions to query.`,
      findings: [],
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    const apiResponse = await fetch('https://api.osv.dev/v1/querybatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        queries: deps.map((d) => ({
          package: { name: d.name, ecosystem: d.ecosystem },
          version: d.version,
        })),
      }),
    });
    clearTimeout(timer);

    if (!apiResponse.ok) {
      throw new Error(`OSV.dev API returned HTTP ${apiResponse.status}`);
    }

    const batchData = await apiResponse.json();
    const findings = [];

    (batchData.results || []).forEach((result, idx) => {
      const dep = deps[idx];
      for (const vuln of result.vulns || []) {
        findings.push({
          title: `Vulnerable Dependency: ${dep.name}@${dep.version} (${vuln.id})`,
          description: `Package ${dep.name} version ${dep.version} (${dep.ecosystem}) has known advisory ${vuln.id}.`,
          category: 'Vulnerable Dependencies',
          severity: mapOsvSeverity(vuln),
          affectedResource: `${dep.sourceFile} (${dep.name}@${dep.version})`,
          evidence: `OSV Advisory ID: ${vuln.id}${vuln.modified ? ` (modified ${vuln.modified})` : ''}`,
          recommendation: `Update ${dep.name} in ${dep.sourceFile} to a non-vulnerable version and regenerate lockfiles.`,
          scannerName: `${SCANNER_NAME} (OSV.dev API Fallback)`,
          timestamp: new Date().toISOString(),
        });
      }
    });

    return {
      scannerName: SCANNER_NAME,
      status: 'WARNING',
      message: `osv-scanner CLI unavailable (${cliResult.reason}); checked ${deps.length} dependencies via OSV.dev API (${findings.length} advisory match(es)).`,
      findings,
    };
  } catch (err) {
    return {
      scannerName: SCANNER_NAME,
      status: 'FAILED',
      message: `Dependency vulnerability check incomplete: osv-scanner CLI unavailable and OSV.dev API lookup failed (${err.message}).`,
      findings: [],
    };
  }
}

module.exports = { scanDependencies, parseDependencies };
