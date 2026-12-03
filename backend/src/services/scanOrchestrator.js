const path = require('path');
const prisma = require('../config/prisma');
const logger = require('../utils/logger');
const { safeExtractZip, cleanupPath } = require('../utils/zipSecurity');
const { scanWebsite } = require('./scanners/websiteScanner');
const { scanSSL } = require('./scanners/sslScanner');
const { scanSecurityHeaders } = require('./scanners/securityHeaderScanner');
const { scanSecrets } = require('./scanners/secretScanner');
const { scanDependencies } = require('./scanners/dependencyScanner');
const { analyzeRisk } = require('./scanners/riskAnalysisEngine');

async function addLog(scanId, message, status = 'INFO') {
  await prisma.scanLog.create({
    data: { scanId, message, status },
  });
}

async function runUrlScanJob(scanId, targetUrl) {
  try {
    await prisma.scan.update({
      where: { id: scanId },
      data: { status: 'RUNNING' },
    });

    await addLog(scanId, `Starting URL security scan for ${targetUrl}`, 'RUNNING');

    await addLog(scanId, 'Running WebsiteScanner (HTTPS availability & redirect checks)...', 'RUNNING');
    const websiteResult = await scanWebsite(targetUrl);
    await addLog(scanId, websiteResult.message, websiteResult.status);

    await addLog(scanId, 'Running SSLScanner (TLS certificate & protocol checks)...', 'RUNNING');
    const sslResult = await scanSSL(targetUrl);
    await addLog(scanId, sslResult.message, sslResult.status);

    await addLog(scanId, 'Running SecurityHeaderScanner (HTTP security headers)...', 'RUNNING');
    const headerResult = await scanSecurityHeaders(targetUrl);
    await addLog(scanId, headerResult.message, headerResult.status);

    const results = [websiteResult, sslResult, headerResult];
    const allFailed = results.every((r) => r.status === 'FAILED');
    const anyWarningOrFail = results.some((r) => r.status === 'FAILED' || r.status === 'WARNING');

    if (allFailed) {
      await prisma.scan.update({
        where: { id: scanId },
        data: { status: 'FAILED', completedAt: new Date() },
      });
      await addLog(scanId, 'All URL scanners failed. Scan marked as FAILED.', 'FAILED');
      return;
    }

    const rawFindings = results.flatMap((r) => r.findings || []);
    const analysis = analyzeRisk(rawFindings);

    if (analysis.findings.length > 0) {
      await prisma.vulnerability.createMany({
        data: analysis.findings.map((f) => ({
          scanId,
          title: f.title.slice(0, 255),
          description: f.description,
          category: f.category.slice(0, 100),
          severity: f.severity,
          evidence: f.evidence,
          affectedResource: f.affectedResource.slice(0, 1024),
          recommendation: f.recommendation,
          scannerName: f.scannerName.slice(0, 100),
        })),
      });
    }

    const finalStatus = anyWarningOrFail ? 'COMPLETED_WITH_WARNINGS' : 'COMPLETED';
    await prisma.scan.update({
      where: { id: scanId },
      data: {
        status: finalStatus,
        securityScore: analysis.securityScore,
        overallRisk: analysis.overallRisk,
        completedAt: new Date(),
      },
    });

    await addLog(
      scanId,
      `Scan finished (${finalStatus}). Score: ${analysis.securityScore}/100, Risk: ${analysis.overallRisk}, Findings: ${analysis.totalFindings}.`,
      finalStatus
    );
  } catch (err) {
    logger.error('URL scan job crashed', { scanId, error: err.message });
    await prisma.scan.update({
      where: { id: scanId },
      data: { status: 'FAILED', completedAt: new Date() },
    });
    await addLog(scanId, `Scan aborted due to error: ${err.message}`, 'FAILED');
  }
}

async function runZipScanJob(scanId, uploadedZipPath) {
  const extractDir = path.resolve(path.dirname(uploadedZipPath), `extract-${scanId}`);

  try {
    await prisma.scan.update({
      where: { id: scanId },
      data: { status: 'RUNNING' },
    });

    await addLog(scanId, 'Validating and safely extracting ZIP archive...', 'RUNNING');
    const extraction = safeExtractZip(uploadedZipPath, extractDir);
    await addLog(
      scanId,
      `Extracted ${extraction.fileCount} files (${Math.round(extraction.totalBytes / 1024)} KB) safely.`,
      'INFO'
    );

    await addLog(scanId, 'Running SecretScanner (Gitleaks / pattern engine)...', 'RUNNING');
    const secretResult = await scanSecrets(extraction.extractedRoot);
    await addLog(scanId, secretResult.message, secretResult.status);

    await addLog(scanId, 'Running DependencyScanner (OSV-Scanner / OSV.dev)...', 'RUNNING');
    const depResult = await scanDependencies(extraction.extractedRoot);
    await addLog(scanId, depResult.message, depResult.status);

    const results = [secretResult, depResult];
    const allFailed = results.every((r) => r.status === 'FAILED');
    const anyWarningOrFail = results.some((r) => r.status === 'FAILED' || r.status === 'WARNING');

    if (allFailed) {
      await prisma.scan.update({
        where: { id: scanId },
        data: { status: 'FAILED', completedAt: new Date() },
      });
      await addLog(scanId, 'All source-code scanners failed. Scan marked as FAILED.', 'FAILED');
      return;
    }

    const rawFindings = results.flatMap((r) => r.findings || []);
    const analysis = analyzeRisk(rawFindings);

    if (analysis.findings.length > 0) {
      await prisma.vulnerability.createMany({
        data: analysis.findings.map((f) => ({
          scanId,
          title: f.title.slice(0, 255),
          description: f.description,
          category: f.category.slice(0, 100),
          severity: f.severity,
          evidence: f.evidence,
          affectedResource: f.affectedResource.slice(0, 1024),
          recommendation: f.recommendation,
          scannerName: f.scannerName.slice(0, 100),
        })),
      });
    }

    const finalStatus = anyWarningOrFail ? 'COMPLETED_WITH_WARNINGS' : 'COMPLETED';
    await prisma.scan.update({
      where: { id: scanId },
      data: {
        status: finalStatus,
        securityScore: analysis.securityScore,
        overallRisk: analysis.overallRisk,
        completedAt: new Date(),
      },
    });

    await addLog(
      scanId,
      `Source-code scan finished (${finalStatus}). Score: ${analysis.securityScore}/100, Risk: ${analysis.overallRisk}, Findings: ${analysis.totalFindings}.`,
      finalStatus
    );
  } catch (err) {
    logger.error('ZIP scan job failed', { scanId, error: err.message });
    await prisma.scan.update({
      where: { id: scanId },
      data: { status: 'FAILED', completedAt: new Date() },
    });
    await addLog(scanId, `ZIP scan failed: ${err.message}`, 'FAILED');
  } finally {
    cleanupPath(extractDir);
    cleanupPath(uploadedZipPath);
  }
}

module.exports = { runUrlScanJob, runZipScanJob };
