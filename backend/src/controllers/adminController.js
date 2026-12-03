const { execFile } = require('child_process');
const { promisify } = require('util');
const prisma = require('../config/prisma');
const env = require('../config/env');
const { AppError } = require('../middleware/errorHandler');

const execFileAsync = promisify(execFile);

async function checkBinary(binPath, args = ['--version']) {
  try {
    const { stdout } = await execFileAsync(binPath, args, { timeout: 3000 });
    return { available: true, version: stdout.trim().split('\n')[0] };
  } catch {
    return { available: false, version: null };
  }
}

async function getUsers(req, res, next) {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        _count: { select: { projects: true } },
      },
    });
    res.json({ success: true, data: users });
  } catch (err) {
    next(err);
  }
}

async function updateUserRole(req, res, next) {
  try {
    const { role } = req.body;
    if (!['USER', 'ADMIN'].includes(role)) {
      throw new AppError('Role must be USER or ADMIN.', 400, 'INVALID_ROLE');
    }
    if (req.params.id === req.user.id && role !== 'ADMIN') {
      throw new AppError('Administrators cannot demote themselves.', 400, 'SELF_DEMOTION_BLOCKED');
    }
    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data: { role },
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

async function getScans(req, res, next) {
  try {
    const scans = await prisma.scan.findMany({
      orderBy: { startedAt: 'desc' },
      take: 100,
      include: {
        project: {
          select: {
            id: true,
            projectName: true,
            targetUrl: true,
            user: { select: { id: true, name: true, email: true } },
          },
        },
        _count: { select: { vulnerabilities: true } },
      },
    });
    res.json({ success: true, data: scans });
  } catch (err) {
    next(err);
  }
}

async function getSystemStatus(req, res, next) {
  try {
    const start = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const dbLatencyMs = Date.now() - start;

    const [
      totalUsers,
      totalProjects,
      totalScans,
      failedScans,
      runningScans,
      gitleaks,
      osvScanner,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.project.count(),
      prisma.scan.count(),
      prisma.scan.count({ where: { status: 'FAILED' } }),
      prisma.scan.count({ where: { status: { in: ['PENDING', 'RUNNING'] } } }),
      checkBinary(env.gitleaksPath, ['version']),
      checkBinary(env.osvScannerPath, ['--version']),
    ]);

    res.json({
      success: true,
      data: {
        database: { status: 'healthy', latencyMs: dbLatencyMs },
        counts: { totalUsers, totalProjects, totalScans, failedScans, runningScans },
        scanners: {
          websiteScanner: { available: true, mode: 'native-node' },
          sslScanner: { available: true, mode: 'native-tls' },
          securityHeaderScanner: { available: true, mode: 'native-http' },
          gitleaks: {
            available: gitleaks.available,
            version: gitleaks.version,
            fallback: 'Built-in deterministic secret pattern engine',
          },
          osvScanner: {
            available: osvScanner.available,
            version: osvScanner.version,
            fallback: 'OSV.dev REST API + deterministic lockfile parser',
          },
          owaspZap: {
            available: Boolean(env.zapApiUrl),
            configured: Boolean(env.zapApiUrl),
          },
          aiExplanation: {
            available: Boolean(env.aiApiKey),
            fallback: 'Deterministic remediation guidance',
          },
        },
        uptimeSeconds: Math.round(process.uptime()),
        nodeVersion: process.version,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getUsers, updateUserRole, getScans, getSystemStatus };
