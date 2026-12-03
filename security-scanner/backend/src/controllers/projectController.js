const { z } = require('zod');
const prisma = require('../config/prisma');
const { AppError } = require('../middleware/errorHandler');

const createProjectSchema = z.object({
  projectName: z.string().trim().min(2, 'Project name must be at least 2 characters').max(150),
  targetUrl: z
    .string()
    .trim()
    .url('Invalid URL format')
    .max(2048)
    .optional()
    .nullable()
    .or(z.literal('')),
});

async function createProject(req, res, next) {
  try {
    const data = createProjectSchema.parse(req.body);
    const project = await prisma.project.create({
      data: {
        userId: req.user.id,
        projectName: data.projectName,
        targetUrl: data.targetUrl || null,
      },
    });

    res.status(201).json({ success: true, data: project });
  } catch (err) {
    next(err);
  }
}

async function getProjects(req, res, next) {
  try {
    const projects = await prisma.project.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { scans: true } },
        scans: {
          orderBy: { startedAt: 'desc' },
          take: 1,
          select: {
            id: true,
            scanType: true,
            status: true,
            securityScore: true,
            overallRisk: true,
            startedAt: true,
            completedAt: true,
          },
        },
      },
    });

    res.json({ success: true, data: projects });
  } catch (err) {
    next(err);
  }
}

async function getProjectById(req, res, next) {
  try {
    const project = await prisma.project.findUnique({
      where: { id: req.params.id },
      include: {
        scans: {
          orderBy: { startedAt: 'desc' },
          include: {
            _count: { select: { vulnerabilities: true } },
          },
        },
      },
    });

    if (!project) {
      throw new AppError('Project not found.', 404, 'NOT_FOUND');
    }

    if (project.userId !== req.user.id && req.user.role !== 'ADMIN') {
      throw new AppError('Access denied to this project.', 403, 'FORBIDDEN');
    }

    res.json({ success: true, data: project });
  } catch (err) {
    next(err);
  }
}

module.exports = { createProject, getProjects, getProjectById };
