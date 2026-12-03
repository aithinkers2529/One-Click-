const fs = require('fs');
const { z } = require('zod');
const prisma = require('../config/prisma');
const { AppError } = require('../middleware/errorHandler');
const { validateTargetUrl } = require('../utils/ssrfProtection');
const { cleanupPath } = require('../utils/zipSecurity');
const { runUrlScanJob, runZipScanJob } = require('../services/scanOrchestrator');
const { generateScanPdfReport } = require('../services/pdfReportService');
const { SCORING_LIMITATIONS } = require('../services/scanners/riskAnalysisEngine');

const urlScanSchema = z.object({
  projectName: z.string().trim().min(2, 'Project name is required').max(150),
  targetUrl: z.string().trim().url('A valid URL is required').max(2048),
  authorized: z
    .boolean()
    .refine((val) => val === true, 'You must confirm authorization to scan the target URL.'),
});

const FREE_SCAN_LIMIT = 2;

async function enforceScanQuota(user) {
  if (user.role === 'ADMIN' || user.plan === 'PRO') {
    return;
  }
  const usedScans = await prisma.scan.count({
    where: { project: { userId: user.id } },
  });
  if (usedScans >= FREE_SCAN_LIMIT) {
    throw new AppError(
      `Free plan limit reached (${usedScans}/${FREE_SCAN_LIMIT} scans used). Please upgrade to Pro to continue scanning.`,
      402,
      'FREE_LIMIT_REACHED'
    );
  }
}

async function startUrlScan(req, res, next) {
  try {
    await enforceScanQuota(req.user);
    const data = urlScanSchema.parse(req.body);

    // Validate SSRF & DNS before creating the scan
    try {
      await validateTargetUrl(data.targetUrl);
    } catch (ssrfErr) {
      throw new AppError(ssrfErr.message, 400, 'URL_VALIDATION_FAILED');
    }

    const project = await prisma.project.create({
      data: {
        userId: req.user.id,
        projectName: data.projectName,
        targetUrl: data.targetUrl,
      },
    });

    const scan = await prisma.scan.create({
      data: {
        projectId: project.id,
        scanType: 'URL',
        status: 'PENDING',
      },
    });

    if (process.env.VERCEL) {
      await runUrlScanJob(scan.id, data.targetUrl);
      const completedScan = await prisma.scan.findUnique({ where: { id: scan.id } });
      return res.status(201).json({
        success: true,
        data: { scan: completedScan || scan, project },
      });
    }

    // Launch scan asynchronously locally so frontend can track live progress
    setImmediate(() => {
      runUrlScanJob(scan.id, data.targetUrl);
    });

    res.status(202).json({
      success: true,
      data: { scan, project },
    });
  } catch (err) {
    next(err);
  }
}

async function startZipScan(req, res, next) {
  try {
    try {
      await enforceScanQuota(req.user);
    } catch (quotaErr) {
      if (req.file?.path) cleanupPath(req.file.path);
      throw quotaErr;
    }

    if (!req.file) {
      throw new AppError('A .zip source code archive is required.', 400, 'FILE_REQUIRED');
    }

    const projectName = (req.body.projectName || '').trim();
    const authorized = req.body.authorized === 'true' || req.body.authorized === true;

    if (projectName.length < 2) {
      cleanupPath(req.file.path);
      throw new AppError('Project name must be at least 2 characters.', 400, 'VALIDATION_ERROR');
    }

    if (!authorized) {
      cleanupPath(req.file.path);
      throw new AppError('Authorization confirmation is required before scanning.', 400, 'AUTHORIZATION_REQUIRED');
    }

    const project = await prisma.project.create({
      data: {
        userId: req.user.id,
        projectName: projectName.slice(0, 150),
        targetUrl: null,
      },
    });

    const scan = await prisma.scan.create({
      data: {
        projectId: project.id,
        scanType: 'ZIP',
        status: 'PENDING',
      },
    });

    const uploadedPath = req.file.path;
    if (process.env.VERCEL) {
      await runZipScanJob(scan.id, uploadedPath);
      const completedScan = await prisma.scan.findUnique({ where: { id: scan.id } });
      return res.status(201).json({
        success: true,
        data: { scan: completedScan || scan, project },
      });
    }

    setImmediate(() => {
      runZipScanJob(scan.id, uploadedPath);
    });

    res.status(202).json({
      success: true,
      data: { scan, project },
    });
  } catch (err) {
    if (req.file?.path) cleanupPath(req.file.path);
    next(err);
  }
}

async function getScans(req, res, next) {
  try {
    const scans = await prisma.scan.findMany({
      where: { project: { userId: req.user.id } },
      orderBy: { startedAt: 'desc' },
      include: {
        project: { select: { id: true, projectName: true, targetUrl: true } },
        _count: { select: { vulnerabilities: true } },
        reports: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    res.json({ success: true, data: scans });
  } catch (err) {
    next(err);
  }
}

async function getScanById(req, res, next) {
  try {
    const scan = await prisma.scan.findUnique({
      where: { id: req.params.id },
      include: {
        project: { select: { id: true, userId: true, projectName: true, targetUrl: true } },
        vulnerabilities: { orderBy: { severity: 'asc' } },
        logs: { orderBy: { createdAt: 'asc' } },
        reports: { orderBy: { createdAt: 'desc' } },
      },
    });

    if (!scan) {
      throw new AppError('Scan not found.', 404, 'NOT_FOUND');
    }

    if (scan.project.userId !== req.user.id && req.user.role !== 'ADMIN') {
      throw new AppError('Access denied to this scan.', 403, 'FORBIDDEN');
    }

    const severityCounts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFORMATIONAL: 0 };
    for (const v of scan.vulnerabilities) {
      if (severityCounts[v.severity] !== undefined) severityCounts[v.severity] += 1;
    }

    res.json({
      success: true,
      data: {
        ...scan,
        severityCounts,
        scoringLimitations: SCORING_LIMITATIONS,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getScanStatus(req, res, next) {
  try {
    const scan = await prisma.scan.findUnique({
      where: { id: req.params.id },
      include: {
        project: { select: { userId: true, projectName: true, targetUrl: true } },
        logs: { orderBy: { createdAt: 'asc' } },
        _count: { select: { vulnerabilities: true } },
      },
    });

    if (!scan) {
      throw new AppError('Scan not found.', 404, 'NOT_FOUND');
    }

    if (scan.project.userId !== req.user.id && req.user.role !== 'ADMIN') {
      throw new AppError('Access denied to this scan.', 403, 'FORBIDDEN');
    }

    res.json({ success: true, data: scan });
  } catch (err) {
    next(err);
  }
}

async function downloadScanReport(req, res, next) {
  try {
    const scan = await prisma.scan.findUnique({
      where: { id: req.params.id },
      include: {
        project: true,
        vulnerabilities: true,
        reports: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });

    if (!scan) {
      throw new AppError('Scan not found.', 404, 'NOT_FOUND');
    }

    if (scan.project.userId !== req.user.id && req.user.role !== 'ADMIN') {
      throw new AppError('Access denied to this report.', 403, 'FORBIDDEN');
    }

    let reportPath = scan.reports[0]?.reportPath;
    if (!reportPath || !fs.existsSync(reportPath)) {
      const generated = await generateScanPdfReport(scan);
      reportPath = generated.filePath;
      await prisma.scanReport.create({
        data: { scanId: scan.id, reportPath },
      });
    }

    res.download(reportPath, `security-assessment-${scan.id}.pdf`);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  startUrlScan,
  startZipScan,
  getScans,
  getScanById,
  getScanStatus,
  downloadScanReport,
};
