const prisma = require('../config/prisma');

async function getSummary(req, res, next) {
  try {
    const userId = req.user.id;

    const [totalProjects, totalScans, latestCompletedScan, severityGroups] = await Promise.all([
      prisma.project.count({ where: { userId } }),
      prisma.scan.count({ where: { project: { userId } } }),
      prisma.scan.findFirst({
        where: {
          project: { userId },
          status: { in: ['COMPLETED', 'COMPLETED_WITH_WARNINGS'] },
        },
        orderBy: { completedAt: 'desc' },
        include: {
          project: { select: { projectName: true, targetUrl: true } },
        },
      }),
      prisma.vulnerability.groupBy({
        by: ['severity'],
        where: { scan: { project: { userId } } },
        _count: { severity: true },
      }),
    ]);

    const severityCounts = {
      CRITICAL: 0,
      HIGH: 0,
      MEDIUM: 0,
      LOW: 0,
      INFORMATIONAL: 0,
    };

    for (const row of severityGroups) {
      severityCounts[row.severity] = row._count.severity;
    }

    const freeScanLimit = 2;
    const isUnlimited = req.user.plan === 'PRO' || req.user.role === 'ADMIN';

    res.json({
      success: true,
      data: {
        totalProjects,
        totalScans,
        plan: req.user.plan || 'FREE',
        freeScanLimit,
        scansRemaining: isUnlimited ? null : Math.max(0, freeScanLimit - totalScans),
        latestSecurityScore: latestCompletedScan ? latestCompletedScan.securityScore : null,
        latestScan: latestCompletedScan,
        severityCounts,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getActivity(req, res, next) {
  try {
    const userId = req.user.id;

    const recentScans = await prisma.scan.findMany({
      where: { project: { userId } },
      orderBy: { startedAt: 'desc' },
      take: 10,
      include: {
        project: { select: { id: true, projectName: true, targetUrl: true } },
        _count: { select: { vulnerabilities: true } },
      },
    });

    const scoreHistory = await prisma.scan.findMany({
      where: {
        project: { userId },
        status: { in: ['COMPLETED', 'COMPLETED_WITH_WARNINGS'] },
        securityScore: { not: null },
      },
      orderBy: { startedAt: 'asc' },
      take: 12,
      select: {
        id: true,
        securityScore: true,
        overallRisk: true,
        startedAt: true,
        scanType: true,
        project: { select: { projectName: true } },
      },
    });

    res.json({
      success: true,
      data: {
        recentScans,
        scoreHistory,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getSummary, getActivity };
