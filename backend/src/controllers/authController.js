const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const prisma = require('../config/prisma');
const env = require('../config/env');
const { AppError } = require('../middleware/errorHandler');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Valid email is required').max(255).toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'New password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'New password must contain at least one number'),
});

function signToken(user) {
  return jwt.sign({ userId: user.id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

async function register(req, res, next) {
  try {
    const data = registerSchema.parse(req.body);

    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(data.password, 12);

    // First registered user can optionally be promoted if no admin exists, otherwise USER
    const userCount = await prisma.user.count();
    const role = userCount === 0 ? 'ADMIN' : 'USER';

    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash,
        role,
      },
      select: { id: true, name: true, email: true, role: true, plan: true, createdAt: true },
    });

    const token = signToken(user);

    res.status(201).json({
      success: true,
      data: { user, token },
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const data = loginSchema.parse(req.body);

    const userRecord = await prisma.user.findUnique({ where: { email: data.email } });
    if (!userRecord) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const valid = await bcrypt.compare(data.password, userRecord.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const user = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email,
      role: userRecord.role,
      plan: userRecord.plan,
      createdAt: userRecord.createdAt,
    };
    const token = signToken(user);

    res.json({
      success: true,
      data: { user, token },
    });
  } catch (err) {
    next(err);
  }
}

async function getProfile(req, res, next) {
  try {
    const projectCount = await prisma.project.count({ where: { userId: req.user.id } });
    const scanCount = await prisma.scan.count({ where: { project: { userId: req.user.id } } });

    res.json({
      success: true,
      data: {
        user: req.user,
        stats: { projectCount, scanCount },
      },
    });
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const data = updateProfileSchema.parse(req.body);
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: { name: data.name },
      select: { id: true, name: true, email: true, role: true, plan: true, createdAt: true },
    });
    res.json({ success: true, data: { user: updated } });
  } catch (err) {
    next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const data = changePasswordSchema.parse(req.body);
    const userRecord = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!userRecord) {
      throw new AppError('User not found.', 404, 'NOT_FOUND');
    }

    if (data.currentPassword) {
      const valid = await bcrypt.compare(data.currentPassword, userRecord.passwordHash);
      if (!valid) {
        throw new AppError('Current password is incorrect.', 400, 'INVALID_PASSWORD');
      }
    }

    const passwordHash = await bcrypt.hash(data.newPassword, 12);
    await prisma.user.update({
      where: { id: req.user.id },
      data: { passwordHash },
    });

    res.json({ success: true, data: { message: 'Password updated successfully.' } });
  } catch (err) {
    next(err);
  }
}

function getGoogleStatus(_req, res) {
  res.json({
    success: true,
    data: {
      configured: Boolean(env.googleClientId && env.googleClientSecret),
    },
  });
}

function googleAuthRedirect(_req, res) {
  if (!env.googleClientId || !env.googleClientSecret) {
    const msg =
      'Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to backend/.env.';
    return res.redirect(`${env.frontendUrl}/login?oauth_error=${encodeURIComponent(msg)}`);
  }

  const state = jwt.sign({ nonce: crypto.randomBytes(16).toString('hex') }, env.jwtSecret, {
    expiresIn: '10m',
  });

  const params = new URLSearchParams({
    client_id: env.googleClientId,
    redirect_uri: env.googleCallbackUrl,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });

  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}

async function googleAuthCallback(req, res) {
  const { code, state, error: oauthErr } = req.query;

  if (oauthErr) {
    return res.redirect(
      `${env.frontendUrl}/login?oauth_error=${encodeURIComponent(`Google sign-in cancelled: ${oauthErr}`)}`
    );
  }

  if (!code || !state) {
    return res.redirect(
      `${env.frontendUrl}/login?oauth_error=${encodeURIComponent('Missing Google OAuth authorization code.')}`
    );
  }

  try {
    jwt.verify(String(state), env.jwtSecret);
  } catch {
    return res.redirect(
      `${env.frontendUrl}/login?oauth_error=${encodeURIComponent('Invalid or expired OAuth state. Please try again.')}`
    );
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: env.googleClientId,
        client_secret: env.googleClientSecret,
        redirect_uri: env.googleCallbackUrl,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      throw new Error('Failed to exchange Google authorization code.');
    }

    const tokenData = await tokenRes.json();
    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!userInfoRes.ok) {
      throw new Error('Failed to retrieve Google user profile.');
    }

    const profile = await userInfoRes.json();
    if (!profile.email || !profile.email_verified) {
      throw new Error('Google account email is not verified.');
    }

    const email = profile.email.toLowerCase();
    let user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, role: true, plan: true, createdAt: true },
    });

    if (!user) {
      const userCount = await prisma.user.count();
      const role = userCount === 0 ? 'ADMIN' : 'USER';
      const randomSecret = crypto.randomBytes(32).toString('hex');
      const passwordHash = await bcrypt.hash(randomSecret, 12);

      user = await prisma.user.create({
        data: {
          name: (profile.name || email.split('@')[0]).slice(0, 120),
          email,
          passwordHash,
          role,
        },
        select: { id: true, name: true, email: true, role: true, createdAt: true },
      });
    }

    const token = signToken(user);
    return res.redirect(`${env.frontendUrl}/auth/callback?token=${encodeURIComponent(token)}`);
  } catch (err) {
    const isDbError =
      err?.name === 'PrismaClientInitializationError' ||
      err?.code === 'P1001' ||
      (err?.message && err.message.includes("Can't reach database server"));
    const safeMsg = isDbError
      ? 'Database connection unavailable. Please use the IPv4 Session Pooler URL from Supabase Dashboard in backend/.env.'
      : err.message || 'Google sign-in failed.';
    return res.redirect(`${env.frontendUrl}/login?oauth_error=${encodeURIComponent(safeMsg)}`);
  }
}

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  changePassword,
  getGoogleStatus,
  googleAuthRedirect,
  googleAuthCallback,
};
