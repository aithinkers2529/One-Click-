const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const AdmZip = require('adm-zip');

const { isPrivateOrReservedIp, validateTargetUrl } = require('../src/utils/ssrfProtection');
const { safeExtractZip, cleanupPath } = require('../src/utils/zipSecurity');
const { scanSecrets } = require('../src/services/scanners/secretScanner');
const { parseDependencies } = require('../src/services/scanners/dependencyScanner');
const { analyzeRisk } = require('../src/services/scanners/riskAnalysisEngine');
const { generateScanPdfReport } = require('../src/services/pdfReportService');
const { explainVulnerability } = require('../src/services/aiExplanationService');

test('SSRF Protection blocks private IPs, localhost, and cloud metadata', async () => {
  assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('10.0.0.5'), true);
  assert.equal(isPrivateOrReservedIp('172.16.0.1'), true);
  assert.equal(isPrivateOrReservedIp('192.168.1.10'), true);
  assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
  assert.equal(isPrivateOrReservedIp('::1'), true);
  assert.equal(isPrivateOrReservedIp('8.8.8.8'), false);

  await assert.rejects(() => validateTargetUrl('http://localhost:3000'), /blocked/i);
  await assert.rejects(() => validateTargetUrl('http://169.254.169.254/latest/meta-data'), /blocked/i);
  await assert.rejects(() => validateTargetUrl('file:///etc/passwd'), /HTTP and HTTPS/i);
  await assert.rejects(() => validateTargetUrl('https://user:pass@example.com'), /credentials/i);
});

test('ZIP Security blocks path traversal and non-ZIP files, and extracts valid ZIPs safely', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'secscan-zip-test-'));
  try {
    // 1. Non-ZIP file
    const fakeZip = path.join(tmpDir, 'fake.zip');
    fs.writeFileSync(fakeZip, 'not a zip archive');
    assert.throws(() => safeExtractZip(fakeZip, path.join(tmpDir, 'out1')), /Invalid file signature/i);

    // 2. Zip Slip traversal attempt (bypass AdmZip.addFile sanitization by setting raw entryName)
    const evilZip = new AdmZip();
    evilZip.addFile('evil.txt', Buffer.from('malicious'));
    evilZip.getEntries()[0].entryName = '../../evil.txt';
    const evilPath = path.join(tmpDir, 'evil.zip');
    evilZip.writeZip(evilPath);
    assert.throws(() => safeExtractZip(evilPath, path.join(tmpDir, 'out2')), /traversal/i);

    // 3. Valid ZIP extraction
    const goodZip = new AdmZip();
    goodZip.addFile('src/index.js', Buffer.from('console.log("ok");'));
    const goodPath = path.join(tmpDir, 'good.zip');
    goodZip.writeZip(goodPath);
    const outDir = path.join(tmpDir, 'out3');
    const result = safeExtractZip(goodPath, outDir);
    assert.equal(result.fileCount, 1);
    assert.equal(fs.existsSync(path.join(outDir, 'src/index.js')), true);
  } finally {
    cleanupPath(tmpDir);
  }
});

test('SecretScanner detects hardcoded secret patterns and redacts evidence', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'secscan-secret-test-'));
  try {
    const sampleFile = path.join(tmpDir, 'config.js');
    // Synthetic sample secret clearly marked for testing
    const fakeAwsKey = 'AKIA' + 'IOSFODNN7EXAMPLE';
    fs.writeFileSync(sampleFile, `const awsKey = "${fakeAwsKey}";\n`);

    const result = await scanSecrets(tmpDir);
    assert.ok(result.findings.length >= 1);
    const finding = result.findings[0];
    assert.equal(finding.severity, 'CRITICAL');
    assert.ok(!finding.evidence.includes(fakeAwsKey), 'Raw secret must be redacted in evidence');
  } finally {
    cleanupPath(tmpDir);
  }
});

test('DependencyScanner parses package.json and requirements.txt', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'secscan-dep-test-'));
  try {
    const pkgPath = path.join(tmpDir, 'package.json');
    const reqPath = path.join(tmpDir, 'requirements.txt');
    fs.writeFileSync(pkgPath, JSON.stringify({ dependencies: { express: '^4.18.2' } }));
    fs.writeFileSync(reqPath, 'flask==2.0.1\n# comment\nrequests==2.31.0\n');

    const deps = parseDependencies([
      { name: 'package.json', fullPath: pkgPath, relPath: 'package.json' },
      { name: 'requirements.txt', fullPath: reqPath, relPath: 'requirements.txt' },
    ]);

    assert.equal(deps.length, 3);
    assert.deepEqual(deps[0], { ecosystem: 'npm', name: 'express', version: '4.18.2', sourceFile: 'package.json' });
    assert.deepEqual(deps[1], { ecosystem: 'PyPI', name: 'flask', version: '2.0.1', sourceFile: 'requirements.txt' });
  } finally {
    cleanupPath(tmpDir);
  }
});

test('RiskAnalysisEngine deduplicates findings, scores out of 100, and floors at 0', () => {
  const findings = [
    { title: 'Missing CSP', affectedResource: 'https://example.com', category: 'Headers', severity: 'HIGH' },
    { title: 'Missing CSP', affectedResource: 'https://example.com', category: 'Headers', severity: 'HIGH' }, // duplicate
    { title: 'Missing HSTS', affectedResource: 'https://example.com', category: 'Headers', severity: 'MEDIUM' },
    { title: 'Exposed Key', affectedResource: 'config.js:1', category: 'Secrets', severity: 'CRITICAL' },
  ];

  const analysis = analyzeRisk(findings);
  assert.equal(analysis.totalFindings, 3);
  // 100 - (15 + 8 + 25) = 52
  assert.equal(analysis.securityScore, 52);
  assert.equal(analysis.overallRisk, 'CRITICAL');
  assert.ok(analysis.scoringLimitations.length > 0);

  // Floor at 0 test
  const manyCritical = Array.from({ length: 6 }, (_, i) => ({
    title: `Crit ${i}`,
    affectedResource: `f${i}`,
    category: 'Secrets',
    severity: 'CRITICAL',
  }));
  assert.equal(analyzeRisk(manyCritical).securityScore, 0);
});

test('AIExplanationService provides deterministic 5-part guidance without API key', async () => {
  const explanation = await explainVulnerability({
    title: 'Missing Content-Security-Policy (CSP) Header',
    category: 'HTTP Security Headers',
    severity: 'HIGH',
    affectedResource: 'https://example.com',
    scannerName: 'SecurityHeaderScanner',
    description: 'CSP header absent.',
    evidence: 'Header content-security-policy was absent.',
    recommendation: "Define default-src 'self'.",
  });

  assert.equal(explanation.source, 'deterministic');
  assert.ok(explanation.whatIsTheIssue.includes('CSP'));
  assert.ok(explanation.whyItMatters.length > 10);
  assert.ok(explanation.possibleImpact.length > 10);
  assert.ok(explanation.howToFix.includes("default-src 'self'"));
  assert.ok(explanation.howToVerify.length > 10);
});

test('PDFReportService generates a valid PDF file', async () => {
  const mockScan = {
    id: 'test-scan-001',
    scanType: 'URL',
    status: 'COMPLETED',
    securityScore: 85,
    overallRisk: 'MEDIUM',
    startedAt: new Date(),
    project: { projectName: 'Sample Project', targetUrl: 'https://example.com' },
    vulnerabilities: [
      {
        title: 'Missing HSTS Header',
        severity: 'MEDIUM',
        category: 'HTTP Security Headers',
        scannerName: 'SecurityHeaderScanner',
        affectedResource: 'https://example.com',
        description: 'HSTS header missing.',
        evidence: 'Header absent.',
        recommendation: 'Add Strict-Transport-Security header.',
      },
    ],
  };

  const { filePath } = await generateScanPdfReport(mockScan);
  try {
    assert.equal(fs.existsSync(filePath), true);
    const header = fs.readFileSync(filePath).subarray(0, 5).toString('utf8');
    assert.equal(header, '%PDF-');
  } finally {
    cleanupPath(filePath);
  }
});
