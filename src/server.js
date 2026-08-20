import express from 'express';
import compression from 'compression';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import { PORT, UPLOADS_DIR, getPublicBaseUrl } from './config.js';
import { RoomModel, RoomSignerModel, SignatureModel, UserModel } from './database.js';
import { PdfService } from './pdfService.js';
import { AuthService } from './authService.js';
import { EmailService } from './emailService.js';
import { LicenseService } from './licenseService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');

const app = express();
app.set('trust proxy', 1);

// Cloudflare-aware Client IP resolver
export function getClientIp(req) {
  return (
    req.headers['cf-connecting-ip'] ||
    req.headers['x-forwarded-for']?.split(',')[0].trim() ||
    req.ip ||
    req.socket?.remoteAddress ||
    '127.0.0.1'
  );
}

export const EXPIRED_ROOM_ERROR = 'This signing room has reached its retention limit and all associated documents were permanently deleted.';

export function isRoomExpired(room) {
  if (!room) return false;
  if (room.expires_at && new Date(room.expires_at) <= new Date()) {
    return true;
  }
  return false;
}

export function renderExpiredRoomHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Room Expired • QuickSignPDF</title>
  <link rel="stylesheet" href="/css/style.css">
  <style>
    body { display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 1.5rem; background: var(--bg-muted); margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .expired-card { max-width: 480px; width: 100%; background: #ffffff; border-radius: var(--radius-lg); border: 1px solid var(--border); padding: 2.5rem 2rem; text-align: center; box-shadow: var(--shadow-md); }
    .expired-icon { font-size: 3rem; margin-bottom: 1rem; }
    .expired-title { font-size: 1.35rem; font-weight: 800; color: var(--text-primary); margin-bottom: 0.75rem; }
    .expired-desc { font-size: 0.95rem; color: var(--text-secondary); line-height: 1.6; margin-bottom: 1.75rem; }
  </style>
</head>
<body>
  <div class="expired-card">
    <div class="expired-icon">🔒</div>
    <div class="expired-title">Room Expired</div>
    <div class="expired-desc">This signing room has reached its retention limit and all associated documents were permanently deleted.</div>
    <a href="/" class="btn btn-primary btn-block" style="text-decoration: none; justify-content: center; font-weight: 700;">🏠 Back to QuickSign Home</a>
  </div>
</body>
</html>`;
}

export function runJanitorCleanup() {
  try {
    const expiredRooms = RoomModel.purgeExpiredRooms();
    if (expiredRooms && expiredRooms.length > 0) {
      for (const room of expiredRooms) {
        if (room.file_path) {
          const roomDir = path.dirname(room.file_path);
          if (fs.existsSync(roomDir)) {
            fs.rmSync(roomDir, { recursive: true, force: true });
          }
        }
      }
      console.log(`[QuickSign Janitor] 🧹 Auto-purged ${expiredRooms.length} expired signing room(s) from disk and database.`);
    }
  } catch (err) {
    console.error('[QuickSign Janitor] ⚠️ Auto-purge error:', err);
  }
}

// Start auto-purge janitor on server startup and schedule periodic 30-min cleanup
runJanitorCleanup();
const JANITOR_INTERVAL_MS = 30 * 60 * 1000;
const janitorTimer = setInterval(runJanitorCleanup, JANITOR_INTERVAL_MS);
if (janitorTimer.unref) janitorTimer.unref();

// In-Memory IP Rate Limiter for Failed Logins
export const ipLoginAttempts = new Map(); // ip -> { failedCount: number, lockedUntil: number }
export const MAX_LOGIN_ATTEMPTS = 10;
export const LOCKOUT_DURATION_MS = 30 * 60 * 1000; // 30 minutes

export function checkIpLockout(ip) {
  const record = ipLoginAttempts.get(ip);
  if (!record) return { isLocked: false };
  if (record.lockedUntil && record.lockedUntil > Date.now()) {
    const remainingMinutes = Math.ceil((record.lockedUntil - Date.now()) / (60 * 1000));
    return { isLocked: true, remainingMinutes };
  }
  if (record.lockedUntil && record.lockedUntil <= Date.now()) {
    ipLoginAttempts.delete(ip);
  }
  return { isLocked: false };
}

export function recordFailedLogin(ip) {
  let record = ipLoginAttempts.get(ip);
  if (!record) {
    record = { failedCount: 0, lockedUntil: 0 };
    ipLoginAttempts.set(ip, record);
  }
  record.failedCount += 1;
  if (record.failedCount >= MAX_LOGIN_ATTEMPTS) {
    record.lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
    const remainingMinutes = Math.ceil(LOCKOUT_DURATION_MS / (60 * 1000));
    return { isLocked: true, remainingMinutes };
  }
  return { isLocked: false, remainingAttempts: MAX_LOGIN_ATTEMPTS - record.failedCount };
}

export function resetFailedLogin(ip) {
  ipLoginAttempts.delete(ip);
}

app.use(compression());
app.use(cors({ origin: true, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Auth context extraction middleware
app.use((req, res, next) => {
  const token = req.cookies[AuthService.COOKIE_NAME] || req.headers.authorization?.replace('Bearer ', '');
  if (token) {
    const payload = AuthService.verifySessionToken(token);
    if (payload && payload.uid) {
      const user = UserModel.getById(payload.uid);
      if (user) {
        req.user = user;
      }
    }
  }
  next();
});

// Dynamic API endpoints: Ensure no stale caching across signers/hosts
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  next();
});

// Static frontend assets with Cloudflare Edge Caching headers
app.use(express.static(PUBLIC_DIR, {
  maxAge: '1d',
  setHeaders: (res, filePath) => {
    // Immutable/heavy JS, CSS, fonts, and images cached for 1 day
    if (
      filePath.endsWith('.js') || 
      filePath.endsWith('.css') || 
      filePath.endsWith('.png') || 
      filePath.endsWith('.svg') || 
      filePath.endsWith('.ico') ||
      filePath.endsWith('.woff2')
    ) {
      res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=3600');
    } else if (filePath.endsWith('.html')) {
      // HTML entrypoints revalidate immediately to ensure instant UI and script tag updates
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  }
}));

// Configure multer storage for uploaded PDFs
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const roomId = 'room_' + uuidv4().replace(/-/g, '').slice(0, 12);
    const roomDir = path.join(UPLOADS_DIR, roomId);
    fs.mkdirSync(roomDir, { recursive: true });
    req.roomId = roomId;
    cb(null, roomDir);
  },
  filename: (req, file, cb) => {
    cb(null, 'source.pdf');
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB max PDF
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are supported.'));
    }
  }
});

// ==========================================
// Authentication & User REST API
// ==========================================

/**
 * Register a new user (Instant registration for User B without OTP)
 */
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password || password.length < 6) {
      return res.status(400).json({ error: 'Email and password (min 6 characters) are required.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const existing = UserModel.getByEmail(cleanEmail);
    if (existing) {
      return res.status(400).json({ error: 'An account with this email already exists. Please log in.' });
    }

    const passwordHash = await AuthService.hashPassword(password);
    const userId = 'usr_' + uuidv4().replace(/-/g, '').slice(0, 12);

    const user = UserModel.create({
      id: userId,
      email: cleanEmail,
      passwordHash,
      role: 'user_b',
      isEmailVerified: 0,
      otpEnabled: 0,
      subscriptionTier: 'free',
      lifetimeRoomsUsed: 0
    });

    const token = AuthService.generateSessionToken(user);
    res.cookie(AuthService.COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: AuthService.MAX_AGE_MS
    });

    res.json({
      success: true,
      user: AuthService.sanitizeUser(user)
    });
  } catch (err) {
    console.error('[Auth API] ❌ Register error:', err);
    res.status(500).json({ error: err.message || 'Registration failed' });
  }
});

/**
 * Log in existing user
 */
app.post('/api/auth/login', async (req, res) => {
  try {
    const clientIp = getClientIp(req);
    const lockout = checkIpLockout(clientIp);
    if (lockout.isLocked) {
      return res.status(429).json({
        error: `Too many failed login attempts from this network. Access is locked for ${lockout.remainingMinutes} more minute(s).`
      });
    }

    const { email, password, otpCode } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const user = UserModel.getByEmail(cleanEmail);
    if (!user || !user.password_hash) {
      const fail = recordFailedLogin(clientIp);
      if (fail.isLocked) {
        return res.status(429).json({
          error: `Too many failed login attempts from this network. Access is locked for ${fail.remainingMinutes} minute(s).`
        });
      }
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isValid = await AuthService.comparePassword(password, user.password_hash);
    if (!isValid) {
      const fail = recordFailedLogin(clientIp);
      if (fail.isLocked) {
        return res.status(429).json({
          error: `Too many failed login attempts from this network. Access is locked for ${fail.remainingMinutes} minute(s).`
        });
      }
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Reset failed counter on successful password match
    resetFailedLogin(clientIp);

    // Check if user has 2FA / OTP login security enabled
    if (user.otp_enabled) {
      if (!otpCode) {
        // Trigger OTP send and prompt client for code
        try {
          const otp = EmailService.createOtp(cleanEmail, 'login_2fa', user.id);
          await EmailService.sendOtpEmail(cleanEmail, otp.otpCode, 'login_2fa');
        } catch (e) {}
        return res.status(200).json({
          requiresOtp: true,
          message: 'A 6-digit verification code was sent to your email.'
        });
      }

      const verified = EmailService.verifyOtp(cleanEmail, otpCode, 'login_2fa');
      if (!verified) {
        return res.status(400).json({ error: 'Invalid or expired 6-digit OTP code.' });
      }
    }

    const token = AuthService.generateSessionToken(user);
    res.cookie(AuthService.COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: AuthService.MAX_AGE_MS
    });

    res.json({
      success: true,
      user: AuthService.sanitizeUser(user)
    });
  } catch (err) {
    console.error('[Auth API] ❌ Login error:', err);
    res.status(500).json({ error: err.message || 'Login failed' });
  }
});

/**
 * 1-Click Google Sign-In / Registration
 */
app.post('/api/auth/google', async (req, res) => {
  try {
    const { email, googleId } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Google email is required.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    let user = UserModel.getByEmail(cleanEmail);

    if (!user) {
      const userId = 'usr_' + uuidv4().replace(/-/g, '').slice(0, 12);
      user = UserModel.create({
        id: userId,
        email: cleanEmail,
        googleId: googleId || `g_${Date.now()}`,
        role: 'user_b',
        isEmailVerified: 1, // Pre-verified by Google
        otpEnabled: 0,
        subscriptionTier: 'free',
        lifetimeRoomsUsed: 0
      });
    }

    const token = AuthService.generateSessionToken(user);
    res.cookie(AuthService.COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: AuthService.MAX_AGE_MS
    });

    res.json({
      success: true,
      user: AuthService.sanitizeUser(user)
    });
  } catch (err) {
    console.error('[Auth API] ❌ Google auth error:', err);
    res.status(500).json({ error: 'Google authentication failed' });
  }
});

/**
 * Get current logged in user profile
 */
app.get('/api/auth/me', (req, res) => {
  if (!req.user) {
    return res.json({ user: null });
  }
  res.json({ user: AuthService.sanitizeUser(req.user) });
});

/**
 * Log out user
 */
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie(AuthService.COOKIE_NAME);
  res.json({ success: true });
});

/**
 * Send OTP Code (e.g. for optional 2FA setup or password reset)
 */
app.post('/api/auth/send-otp', async (req, res) => {
  try {
    const email = req.body.email || req.user?.email;
    const purpose = req.body.purpose || 'verify_email';

    if (!email) {
      return res.status(400).json({ error: 'Email address is required.' });
    }

    const otp = EmailService.createOtp(email, purpose, req.user?.id);
    await EmailService.sendOtpEmail(email, otp.otpCode, purpose);

    res.json({
      success: true,
      message: `A 6-digit code has been sent to ${email}`
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to send OTP code' });
  }
});

/**
 * Verify OTP Code
 */
app.post('/api/auth/verify-otp', (req, res) => {
  try {
    const email = req.body.email || req.user?.email;
    const { otpCode, purpose = 'verify_email' } = req.body;

    if (!email || !otpCode) {
      return res.status(400).json({ error: 'Email and 6-digit OTP code are required.' });
    }

    const isValid = EmailService.verifyOtp(email, otpCode, purpose);
    if (!isValid) {
      return res.status(400).json({ error: 'Invalid or expired OTP code.' });
    }

    if (req.user) {
      // Mark verified
      UserModel.updateOtpSetting(req.user.id, purpose === 'enable_2fa' ? 1 : req.user.otp_enabled);
    }

    res.json({ success: true, message: 'OTP verified successfully' });
  } catch (err) {
    res.status(500).json({ error: 'OTP verification failed' });
  }
});

/**
 * Forgot Password - Send 6-Digit Reset Code
 */
app.post('/api/auth/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const user = UserModel.getByEmail(cleanEmail);

    if (user) {
      const otp = EmailService.createOtp(cleanEmail, 'reset_password', user.id);
      await EmailService.sendOtpEmail(cleanEmail, otp.otpCode, 'reset_password');
    } else {
      // Log dev info if user not found, but return generic success to protect user privacy
      console.log(`[Auth API] ℹ️ Password reset requested for non-existent email: ${cleanEmail}`);
    }

    res.json({
      success: true,
      message: 'If an account exists with this email, a 6-digit verification code has been sent.'
    });
  } catch (err) {
    console.error('[Auth API] ❌ Forgot password error:', err.message);
    const isCooldown = err.message.includes('Please wait');
    res.status(isCooldown ? 429 : 400).json({ error: err.message || 'Failed to process password reset request.' });
  }
});

/**
 * Reset Password & Instant Auto-Login
 */
app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const { email, otpCode, newPassword } = req.body;

    if (!email || !otpCode || !newPassword) {
      return res.status(400).json({ error: 'Email, 6-digit verification code, and new password are required.' });
    }

    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const cleanOtp = String(otpCode).trim();

    const isOtpValid = EmailService.verifyOtp(cleanEmail, cleanOtp, 'reset_password');
    if (!isOtpValid) {
      return res.status(400).json({ error: 'Invalid or expired 6-digit verification code. Please request a new code.' });
    }

    const user = UserModel.getByEmail(cleanEmail);
    if (!user) {
      return res.status(400).json({ error: 'No account found associated with this email.' });
    }

    // Hash new password and update in database
    const passwordHash = await AuthService.hashPassword(newPassword);
    UserModel.updatePassword(user.id, passwordHash);

    // Auto-login: Issue session token cookie immediately
    const updatedUser = UserModel.getById(user.id);
    const token = AuthService.generateSessionToken(updatedUser);
    res.cookie(AuthService.COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: AuthService.MAX_AGE_MS
    });

    console.log(`[Auth API] 🔑 Password reset successfully for ${cleanEmail} (ID: ${user.id})`);

    res.json({
      success: true,
      message: 'Password reset successfully!',
      user: AuthService.sanitizeUser(updatedUser)
    });
  } catch (err) {
    console.error('[Auth API] ❌ Reset password error:', err);
    res.status(500).json({ error: err.message || 'Failed to reset password.' });
  }
});

/**
 * Update security / 2FA settings
 */
app.post('/api/auth/settings', (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Login required' });
  }

  const { otpEnabled } = req.body;
  const updatedUser = UserModel.updateOtpSetting(req.user.id, Boolean(otpEnabled));

  res.json({
    success: true,
    user: AuthService.sanitizeUser(updatedUser)
  });
});

/**
 * Save / Update reusable signer signature
 */
app.post('/api/auth/saved-signature', (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Please log in to save your signature.' });
  }

  const { signatureData, slot, action } = req.body;
  const slotNum = Math.max(1, Math.min(3, parseInt(slot, 10) || 1));

  let updatedUser;
  if (action === 'delete') {
    updatedUser = UserModel.deleteSignatureSlot(req.user.id, slotNum);
  } else {
    if (!signatureData) {
      return res.status(400).json({ error: 'Signature data is required.' });
    }
    updatedUser = UserModel.saveSignatureSlot(req.user.id, slotNum, signatureData);
  }

  res.json({
    success: true,
    user: AuthService.sanitizeUser(updatedUser),
    savedSignatures: UserModel.getSavedSignatures(req.user.id)
  });
});

// ==========================================
// License & Monetization REST API
// ==========================================

/**
 * Redeem an activation / voucher code
 */
app.post('/api/license/redeem', (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Please log in or register to redeem a license key.' });
  }

  const keyCode = (req.body.keyCode || req.body.key || '').trim();
  if (!keyCode) {
    return res.status(400).json({ error: 'License key code is required.' });
  }

  const result = LicenseService.redeem(keyCode, req.user.id);
  if (!result.success) {
    return res.status(400).json({ error: result.message });
  }

  res.json({
    success: true,
    message: `Successfully activated ${result.key.duration_days} days of Pro access!`,
    user: AuthService.sanitizeUser(result.user)
  });
});

// ==========================================
// Room Creation & Signing REST API
// ==========================================

/**
 * Public config endpoint for client base URL discovery
 */
app.get('/api/config', (req, res) => {
  const baseUrl = getPublicBaseUrl(req);
  res.json({ baseUrl, port: PORT });
});

/**
 * Send / Resend OTP code for Free starter room email verification
 */
app.post('/api/auth/send-room-otp', async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Please log in or register first.' });
    }
    const otp = EmailService.createOtp(req.user.email, 'verify_email', req.user.id);
    await EmailService.sendOtpEmail(req.user.email, otp.otpCode, 'verify_email');
    res.json({
      success: true,
      message: `A 6-digit verification code was sent to ${req.user.email}`
    });
  } catch (err) {
    res.status(400).json({ error: err.message || 'Failed to send verification code.' });
  }
});

/**
 * Create a new signing room with uploaded PDF
 */
app.post('/api/rooms', upload.single('pdf'), async (req, res) => {
  const startTime = Date.now();
  console.log(`\n[${new Date().toISOString()}] [QuickSign API] 📥 Received POST /api/rooms request from ${req.ip}`);

  try {
    // Quota & Auth Check
    if (!req.user) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(401).json({
        error: 'LOGIN_REQUIRED',
        message: 'Please log in or create a free account to host document rooms.'
      });
    }

    const isPro = LicenseService.isUserPro(req.user);
    if (!isPro && req.user.lifetime_rooms_used >= 1) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(403).json({
        error: 'QUOTA_EXCEEDED',
        message: 'You have used your 1 free lifetime document room. Please enter an activation code to upgrade.'
      });
    }

    // Free Tier Email Verification Gate
    if (!isPro && !req.user.is_email_verified) {
      const roomOtpCode = req.body.otpCode;
      if (!roomOtpCode) {
        if (req.file && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
        try {
          const otp = EmailService.createOtp(req.user.email, 'verify_email', req.user.id);
          await EmailService.sendOtpEmail(req.user.email, otp.otpCode, 'verify_email');
        } catch (e) {}
        return res.status(403).json({
          requiresOtp: true,
          email: req.user.email,
          message: 'Please verify your email address to activate your 1 free document room.'
        });
      }

      const isOtpValid = EmailService.verifyOtp(req.user.email, roomOtpCode, 'verify_email');
      if (!isOtpValid) {
        if (req.file && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(400).json({ error: 'Invalid or expired 6-digit OTP verification code.' });
      }

      // Mark email verified in database
      UserModel.markEmailVerified(req.user.id);
      req.user.is_email_verified = 1;
    }

    if (!req.file) {
      console.warn(`[QuickSign API] ⚠️ Room creation rejected: No PDF file attached`);
      return res.status(400).json({ error: 'PDF file is required' });
    }

    const roomId = req.roomId;
    const filePath = req.file.path;
    const fileSizeMB = (req.file.size / (1024 * 1024)).toFixed(2);
    console.log(`[QuickSign API] 📄 File uploaded: "${req.file.originalname}" (${fileSizeMB} MB) -> ${filePath}`);

    console.log(`[QuickSign API] 🔍 Parsing PDF vectors with pdf-lib to count pages...`);
    const fileBytes = fs.readFileSync(filePath);
    const totalPages = await PdfService.getPageCount(fileBytes);
    console.log(`[QuickSign API] 📑 Total pages detected: ${totalPages}`);

    const title = req.body.title || req.file.originalname.replace(/\.pdf$/i, '');
    let targetPage = null;
    if (req.body.targetPage !== undefined && req.body.targetPage !== null && String(req.body.targetPage).trim() !== '') {
      const parsedPage = parseInt(req.body.targetPage, 10);
      if (!isNaN(parsedPage) && parsedPage >= 1 && parsedPage <= totalPages) {
        targetPage = parsedPage;
        console.log(`[QuickSign API] 🎯 Designated signature target page: Page ${targetPage}`);
      } else {
        console.log(`[QuickSign API] ℹ️ Target page input "${req.body.targetPage}" adjusted to ${totalPages}`);
        targetPage = totalPages;
      }
    } else {
      console.log(`[QuickSign API] ℹ️ No designated target page specified; document will start at Page 1`);
    }

    const isSequential = req.body.isSequential === 'true' || req.body.isSequential === true || req.body.isSequential === '1';
    let signersList = [];
    if (isSequential) {
      try {
        signersList = typeof req.body.signers === 'string' ? JSON.parse(req.body.signers) : (req.body.signers || []);
      } catch (e) {
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'Invalid signers JSON data' });
      }

      if (!Array.isArray(signersList) || signersList.length < 1) {
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return res.status(400).json({ error: 'At least one signer is required for sequential signing.' });
      }

      const maxSigners = isPro ? 20 : 10;
      if (signersList.length > maxSigners) {
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        return res.status(400).json({
          error: `Limit exceeded: ${isPro ? 'Pro accounts allow up to 20 signers' : 'Free tier allows up to 10 signers'}`
        });
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      for (let i = 0; i < signersList.length; i++) {
        const s = signersList[i];
        const sEmail = (s.email || s.signerEmail || '').trim();
        if (!sEmail || !emailRegex.test(sEmail)) {
          if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
          return res.status(400).json({ error: `Valid email is required for Signer #${i + 1}.` });
        }
      }
    }

    const adminKey = 'adm_' + uuidv4().replace(/-/g, '').slice(0, 16);
    const createdAt = new Date().toISOString();

    const room = RoomModel.create({
      id: roomId,
      title,
      originalFilename: req.file.originalname,
      filePath,
      targetPage,
      totalPages,
      adminKey,
      hostUserId: req.user.id,
      isPro,
      isSequential: isSequential ? 1 : 0,
      currentStep: 1,
      createdAt
    });

    let createdSigners = [];
    if (isSequential && signersList.length > 0) {
      const dbSigners = signersList.map((s, idx) => {
        const stepOrder = idx + 1;
        let sPage = null;
        if (s.targetPage !== undefined && s.targetPage !== null && String(s.targetPage).trim() !== '') {
          const p = parseInt(s.targetPage, 10);
          if (!isNaN(p) && p >= 1 && p <= totalPages) sPage = p;
        }
        return {
          id: 'rsig_' + uuidv4().replace(/-/g, '').slice(0, 10),
          roomId: room.id,
          stepOrder,
          signerName: (s.name || s.signerName || '').trim(),
          signerEmail: (s.email || s.signerEmail || '').toLowerCase().trim(),
          targetPage: sPage,
          token: 'stok_' + uuidv4().replace(/-/g, '').slice(0, 16),
          status: stepOrder === 1 ? 'active' : 'pending',
          signedAt: null,
          createdAt
        };
      });

      createdSigners = RoomSignerModel.createMany(dbSigners);
    }

    // Increment lifetime quota counter
    UserModel.incrementLifetimeRooms(req.user.id);

    const baseUrl = getPublicBaseUrl(req);
    const elapsed = Date.now() - startTime;
    console.log(`[QuickSign API] ✅ Room created successfully: ID=${room.id}, Title="${room.title}", Sequential=${Boolean(room.is_sequential)} (${elapsed}ms)`);
    console.log(`[QuickSign API] 🔗 Share URL: ${baseUrl}/sign/${room.id}`);
    console.log(`[QuickSign API] 🔑 Manage URL: ${baseUrl}/manage/${room.id}?key=${room.admin_key}`);

    // Trigger Step 1 email asynchronously if sequential
    if (isSequential && createdSigners.length > 0) {
      const step1 = createdSigners[0];
      EmailService.sendStep1SignerEmail({
        recipientEmail: step1.signer_email,
        hostEmail: req.user.email,
        hostName: null,
        docTitle: room.title,
        signUrl: `${baseUrl}/sign/${room.id}?token=${step1.token}`,
        targetPage: step1.target_page || room.target_page
      }).catch(e => console.error('[EmailService] ❌ Step 1 email dispatch error:', e.message));
    }

    res.json({
      success: true,
      roomId: room.id,
      title: room.title,
      targetPage: room.target_page,
      totalPages: room.total_pages,
      adminKey: room.admin_key,
      expiresAt: room.expires_at,
      isSequential: Boolean(room.is_sequential),
      currentStep: room.current_step,
      signers: createdSigners.map(s => ({
        stepOrder: s.step_order,
        signerName: s.signer_name,
        signerEmail: s.signer_email,
        targetPage: s.target_page,
        token: s.token,
        status: s.status,
        signUrl: `${baseUrl}/sign/${room.id}?token=${s.token}`
      })),
      shareUrl: `${baseUrl}/sign/${room.id}`,
      manageUrl: `${baseUrl}/manage/${room.id}?key=${room.admin_key}`
    });
  } catch (err) {
    console.error(`[QuickSign API] ❌ Room creation error:`, err);
    res.status(500).json({ error: err.message || 'Failed to create signing room' });
  }
});

/**
 * List all rooms created by the logged-in host
 */
app.get('/api/rooms/my-rooms', (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Login required' });
  }

  const rooms = RoomModel.getByHostUserId(req.user.id);
  const baseUrl = getPublicBaseUrl(req);

  res.json({
    success: true,
    rooms: rooms.map(r => ({
      id: r.id,
      title: r.title,
      originalFilename: r.original_filename,
      targetPage: r.target_page,
      totalPages: r.total_pages,
      isFinalized: Boolean(r.is_finalized),
      signatureCount: r.signature_count || 0,
      isSequential: Boolean(r.is_sequential),
      currentStep: r.current_step || 1,
      totalSigners: r.total_signers || 0,
      signedSignersCount: r.signed_signers_count || 0,
      createdAt: r.created_at,
      expiresAt: r.expires_at,
      shareUrl: `${baseUrl}/sign/${r.id}`,
      manageUrl: `${baseUrl}/manage/${r.id}?key=${r.admin_key}`,
      downloadUrl: r.is_finalized ? `${baseUrl}/api/rooms/${r.id}/download` : null
    }))
  });
});

/**
 * Delete a room and permanently scrub physical files from disk
 */
app.delete('/api/rooms/:id', (req, res) => {
  const room = RoomModel.getById(req.params.id);
  if (!room) {
    return res.status(404).json({ error: 'Signing room not found' });
  }

  // Security check: Must be room host OR provide valid admin key
  const adminKey = req.query.key || req.headers['x-admin-key'];
  const isOwner = req.user && req.user.id === room.host_user_id;
  const hasKey = adminKey && adminKey === room.admin_key;

  if (!isOwner && !hasKey) {
    return res.status(403).json({ error: 'Unauthorized to delete this room' });
  }

  try {
    // Delete files from disk
    const roomDir = path.dirname(room.file_path);
    if (fs.existsSync(roomDir)) {
      fs.rmSync(roomDir, { recursive: true, force: true });
      console.log(`[QuickSign API] 🗑️ Cleaned up disk files for Room ${room.id} at ${roomDir}`);
    }

    // Delete database records
    RoomModel.delete(room.id);

    res.json({ success: true, message: 'Document room and server files permanently deleted' });
  } catch (err) {
    console.error('[QuickSign API] ❌ Delete room error:', err);
    res.status(500).json({ error: 'Failed to delete room' });
  }
});

/**
 * Get room metadata and submitted signatures
 */
app.get('/api/rooms/:id', (req, res) => {
  const room = RoomModel.getById(req.params.id);
  if (!room) {
    return res.status(404).json({ error: 'Signing room not found' });
  }
  if (isRoomExpired(room)) {
    runJanitorCleanup();
    return res.status(410).json({ error: EXPIRED_ROOM_ERROR });
  }

  const signatures = SignatureModel.getByRoomId(room.id);
  const baseUrl = getPublicBaseUrl(req);

  const adminKey = req.query.key || req.headers['x-admin-key'];
  const isOwner = req.user && req.user.id === room.host_user_id;
  const hasKey = adminKey && adminKey === room.admin_key;

  let signersData = undefined;
  if (room.is_sequential && (isOwner || hasKey)) {
    const allSigners = RoomSignerModel.getByRoomId(room.id);
    signersData = allSigners.map(s => ({
      id: s.id,
      stepOrder: s.step_order,
      signerName: s.signer_name,
      signerEmail: s.signer_email,
      targetPage: s.target_page,
      token: s.token,
      status: s.status,
      signedAt: s.signed_at,
      signUrl: `${baseUrl}/sign/${room.id}?token=${s.token}`
    }));
  }

  res.json({
    id: room.id,
    title: room.title,
    originalFilename: room.original_filename,
    targetPage: room.target_page,
    totalPages: room.total_pages,
    isFinalized: Boolean(room.is_finalized),
    isSequential: Boolean(room.is_sequential),
    currentStep: room.current_step || 1,
    signers: signersData,
    createdAt: room.created_at,
    expiresAt: room.expires_at,
    signatures: signatures.map(s => ({
      id: s.id,
      signerName: s.signer_name || 'Signer',
      signerTitle: s.signer_title || '',
      page: s.page,
      xRatio: s.x_ratio,
      yRatio: s.y_ratio,
      widthRatio: s.width_ratio,
      heightRatio: s.height_ratio,
      showName: Boolean(s.show_name),
      signatureData: s.signature_data,
      createdAt: s.created_at
    })),
    shareUrl: `${baseUrl}/sign/${room.id}`,
    downloadUrl: room.is_finalized ? `${baseUrl}/api/rooms/${room.id}/download` : null
  });
});

/**
 * Get signer session state for sequential gating
 */
app.get('/api/rooms/:id/signer-session', (req, res) => {
  const room = RoomModel.getById(req.params.id);
  if (!room) {
    return res.status(404).json({ error: 'Signing room not found' });
  }
  if (isRoomExpired(room)) {
    runJanitorCleanup();
    return res.status(410).json({ error: EXPIRED_ROOM_ERROR });
  }

  if (!room.is_sequential) {
    return res.json({
      isSequential: false,
      canSign: !room.is_finalized,
      isFinalized: Boolean(room.is_finalized)
    });
  }

  let token = req.query.token;
  if (!token && req.user && req.user.email) {
    const allSigners = RoomSignerModel.getByRoomId(room.id);
    const mySigner = allSigners.find(s => s.signer_email.toLowerCase() === req.user.email.toLowerCase());
    if (mySigner) {
      token = mySigner.token;
    }
  }

  if (!token) {
    return res.status(403).json({
      isSequential: true,
      canSign: false,
      error: 'TOKEN_REQUIRED',
      message: 'A personal signing link with access token is required to view this document.'
    });
  }

  const signer = RoomSignerModel.getByToken(token);
  if (!signer || signer.room_id !== room.id) {
    return res.status(403).json({
      isSequential: true,
      canSign: false,
      error: 'INVALID_TOKEN',
      message: 'The access token is invalid or expired.'
    });
  }

  const allSigners = RoomSignerModel.getByRoomId(room.id);
  const totalSteps = allSigners.length;
  const activeSigner = allSigners.find(s => s.step_order === room.current_step);
  const prevSigner = signer.step_order > 1 ? allSigners.find(s => s.step_order === signer.step_order - 1) : null;

  if (room.is_finalized || signer.status === 'signed') {
    return res.json({
      isSequential: true,
      canSign: false,
      status: 'signed',
      myStep: signer.step_order,
      currentStep: room.current_step,
      totalSteps,
      signerName: signer.signer_name,
      signerEmail: signer.signer_email,
      targetPage: signer.target_page || room.target_page,
      isFinalized: Boolean(room.is_finalized)
    });
  }

  if (signer.step_order > room.current_step) {
    return res.json({
      isSequential: true,
      canSign: false,
      status: 'waiting_previous',
      myStep: signer.step_order,
      currentStep: room.current_step,
      totalSteps,
      signerName: signer.signer_name,
      signerEmail: signer.signer_email,
      activeSignerEmail: activeSigner ? activeSigner.signer_email : null,
      targetPage: signer.target_page || room.target_page
    });
  }

  // Active step
  return res.json({
    isSequential: true,
    canSign: true,
    status: 'active',
    myStep: signer.step_order,
    currentStep: room.current_step,
    totalSteps,
    signerName: signer.signer_name,
    signerEmail: signer.signer_email,
    previousSignerEmail: prevSigner ? prevSigner.signer_email : null,
    targetPage: signer.target_page || room.target_page
  });
});

/**
 * Submit a signature for a room (Frictionless for signers)
 */
app.post('/api/rooms/:id/signatures', (req, res) => {
  const room = RoomModel.getById(req.params.id);
  if (!room) {
    console.warn(`[QuickSign API] ⚠️ Signature rejected: Room ${req.params.id} not found`);
    return res.status(404).json({ error: 'Signing room not found' });
  }
  if (isRoomExpired(room)) {
    runJanitorCleanup();
    console.warn(`[QuickSign API] ⚠️ Signature rejected: Room ${req.params.id} has expired`);
    return res.status(410).json({ error: EXPIRED_ROOM_ERROR });
  }

  if (room.is_finalized) {
    console.warn(`[QuickSign API] ⚠️ Signature rejected: Room ${room.id} is already finalized`);
    return res.status(400).json({ error: 'This document has already been finalized and sealed.' });
  }

  let effectiveSignerName = (req.body.signerName || 'Signer').trim();
  if (room.is_sequential) {
    let token = req.body.token || req.query.token;
    if (!token && req.user && req.user.email) {
      const allSigners = RoomSignerModel.getByRoomId(room.id);
      const mySigner = allSigners.find(s => s.signer_email.toLowerCase() === req.user.email.toLowerCase() && s.step_order === room.current_step);
      if (mySigner) {
        token = mySigner.token;
      }
    }

    if (!token) {
      return res.status(403).json({ error: 'TOKEN_REQUIRED', message: 'A valid signer access token is required for this sequential document.' });
    }
    const signer = RoomSignerModel.getByToken(token);
    if (!signer || signer.room_id !== room.id) {
      return res.status(403).json({ error: 'INVALID_TOKEN', message: 'Invalid signer access token.' });
    }
    if (signer.status === 'signed') {
      return res.status(403).json({ error: 'ALREADY_SIGNED', message: 'You have already completed your signature for this document.' });
    }
    if (signer.step_order !== room.current_step) {
      return res.status(403).json({ error: 'NOT_YOUR_TURN', message: 'It is not your turn to sign this document yet.' });
    }
    if (signer.signer_name) {
      effectiveSignerName = signer.signer_name;
    }
  }

  const { signerTitle, page, xRatio, yRatio, widthRatio, heightRatio, signatureData, showName } = req.body;

  if (!signatureData || page === undefined || xRatio === undefined || yRatio === undefined) {
    console.warn(`[QuickSign API] ⚠️ Signature rejected: Missing required fields`, { signatureData: Boolean(signatureData), page, xRatio, yRatio });
    return res.status(400).json({ error: 'Missing required signature fields' });
  }

  const sigId = 'sig_' + uuidv4().replace(/-/g, '').slice(0, 10);
  const createdAt = new Date().toISOString();

  const newSig = SignatureModel.create({
    id: sigId,
    roomId: room.id,
    signerName: effectiveSignerName,
    signerTitle: (signerTitle || '').trim(),
    page: parseInt(page, 10) || 1,
    xRatio: Math.max(0, Math.min(1, parseFloat(xRatio))),
    yRatio: Math.max(0, Math.min(1, parseFloat(yRatio))),
    widthRatio: Math.max(0.05, Math.min(0.8, parseFloat(widthRatio || 0.25))),
    heightRatio: Math.max(0.02, Math.min(0.5, parseFloat(heightRatio || 0.1))),
    signatureData,
    showName: Boolean(showName),
    createdAt
  });

  console.log(`[QuickSign API] ✍️ New signature recorded: "${newSig.signer_name}" on Room ${room.id} (Page ${newSig.page}, x=${(newSig.x_ratio*100).toFixed(1)}%, y=${(newSig.y_ratio*100).toFixed(1)}%, printText=${Boolean(newSig.show_name)})`);

  res.json({
    success: true,
    signature: {
      id: newSig.id,
      signerName: newSig.signer_name,
      signerTitle: newSig.signer_title,
      page: newSig.page,
      xRatio: newSig.x_ratio,
      yRatio: newSig.y_ratio,
      widthRatio: newSig.width_ratio,
      heightRatio: newSig.height_ratio,
      showName: Boolean(newSig.show_name),
      createdAt: newSig.created_at
    }
  });
});

/**
 * Serve raw source PDF for client-side PDF.js rendering
 */
app.get('/api/rooms/:id/pdf', (req, res) => {
  const room = RoomModel.getById(req.params.id);
  if (!room || !fs.existsSync(room.file_path)) {
    console.warn(`[QuickSign API] ⚠️ PDF stream request: Room ${req.params.id} or file not found`);
    return res.status(404).json({ error: 'PDF file not found' });
  }
  if (isRoomExpired(room)) {
    runJanitorCleanup();
    console.warn(`[QuickSign API] ⚠️ PDF stream request: Room ${req.params.id} has expired`);
    return res.status(410).json({ error: EXPIRED_ROOM_ERROR });
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.sendFile(path.resolve(room.file_path));
});

/**
 * Finalize and seal the document with all signatures
 */
app.post('/api/rooms/:id/finalize', async (req, res) => {
  const room = RoomModel.getById(req.params.id);
  if (!room) {
    return res.status(404).json({ error: 'Signing room not found' });
  }
  if (isRoomExpired(room)) {
    runJanitorCleanup();
    return res.status(410).json({ error: EXPIRED_ROOM_ERROR });
  }

  const key = req.query.key || req.body.key;
  const isOwner = req.user && req.user.id === room.host_user_id;
  const hasKey = key && key === room.admin_key;

  if (!isOwner && !hasKey) {
    console.warn(`[QuickSign API] ⛔ Unauthorized finalize attempt on Room ${room.id}`);
    return res.status(403).json({ error: 'Unauthorized: Invalid admin key or login session' });
  }

  try {
    console.log(`[QuickSign API] 🔒 Finalizing and sealing Room ${room.id}...`);
    const signatures = SignatureModel.getByRoomId(room.id);
    console.log(`[QuickSign API] 🔢 Stamping ${signatures.length} signature(s) into PDF...`);
    const finalFilePath = await PdfService.stampAndFinalizePdf(room, signatures);
    RoomModel.markFinalized(room.id);

    const baseUrl = getPublicBaseUrl(req);
    console.log(`[QuickSign API] ✅ PDF sealed successfully: ${finalFilePath}`);
    res.json({
      success: true,
      downloadUrl: `${baseUrl}/api/rooms/${room.id}/download`
    });
  } catch (err) {
    console.error('[QuickSign API] ❌ Finalize error:', err);
    res.status(500).json({ error: 'Failed to seal PDF document' });
  }
});

/**
 * Download final sealed signed PDF
 */
app.get('/api/rooms/:id/download', (req, res) => {
  const room = RoomModel.getById(req.params.id);
  if (!room) {
    return res.status(404).json({ error: 'Signing room not found' });
  }
  if (isRoomExpired(room)) {
    runJanitorCleanup();
    return res.status(410).json({ error: EXPIRED_ROOM_ERROR });
  }

  const roomDir = path.dirname(room.file_path);
  const finalFilePath = path.join(roomDir, 'final_signed.pdf');

  if (!fs.existsSync(finalFilePath)) {
    return res.status(404).json({ error: 'Finalized PDF not yet generated. Please finalize the room first.' });
  }

  const downloadFilename = `Signed_${room.original_filename.replace(/\.pdf$/i, '')}_final.pdf`;
  res.download(finalFilePath, downloadFilename);
});

/**
 * Complete step and cascade to next signer or auto-finalize if last step
 */
app.post('/api/rooms/:id/complete-step', async (req, res) => {
  const room = RoomModel.getById(req.params.id);
  if (!room) {
    return res.status(404).json({ error: 'Signing room not found' });
  }
  if (isRoomExpired(room)) {
    runJanitorCleanup();
    return res.status(410).json({ error: EXPIRED_ROOM_ERROR });
  }
  if (!room.is_sequential) {
    return res.status(400).json({ error: 'This room is not in sequential signing mode.' });
  }
  if (room.is_finalized) {
    return res.status(400).json({ error: 'This document has already been finalized and sealed.' });
  }

  let token = req.body.token || req.query.token;
  if (!token && req.user && req.user.email) {
    const allSigners = RoomSignerModel.getByRoomId(room.id);
    const mySigner = allSigners.find(s => s.signer_email.toLowerCase() === req.user.email.toLowerCase() && s.step_order === room.current_step);
    if (mySigner) {
      token = mySigner.token;
    }
  }

  if (!token) {
    return res.status(403).json({ error: 'Token is required' });
  }

  const signer = RoomSignerModel.getByToken(token);
  if (!signer || signer.room_id !== room.id) {
    return res.status(403).json({ error: 'Invalid signer access token.' });
  }

  if (signer.step_order !== room.current_step) {
    return res.status(400).json({ error: 'It is not your turn to complete this step.' });
  }

  const signatures = SignatureModel.getByRoomId(room.id);
  if (signatures.length === 0) {
    return res.status(400).json({ error: 'Please place at least one signature on the document before completing your turn.' });
  }

  const nowIso = new Date().toISOString();
  RoomSignerModel.updateStatus(signer.id, 'signed', nowIso);

  const allSigners = RoomSignerModel.getByRoomId(room.id);
  const totalSteps = allSigners.length;
  const baseUrl = getPublicBaseUrl(req);

  if (signer.step_order < totalSteps) {
    // Advance to next step
    const nextStepOrder = signer.step_order + 1;
    RoomSignerModel.advanceStep(room.id, nextStepOrder);
    const nextSigner = allSigners.find(s => s.step_order === nextStepOrder);

    if (nextSigner) {
      EmailService.sendNextSignerEmail({
        recipientEmail: nextSigner.signer_email,
        previousSignerEmail: signer.signer_email,
        docTitle: room.title,
        signUrl: `${baseUrl}/sign/${room.id}?token=${nextSigner.token}`,
        targetPage: nextSigner.target_page || room.target_page
      }).catch(e => console.error('[EmailService] ❌ Step N email dispatch error:', e.message));
    }

    return res.json({
      success: true,
      allCompleted: false,
      nextStep: nextStepOrder,
      message: `Your signature was recorded and step ${nextStepOrder} has been notified.`
    });
  } else {
    // All signers have completed! Auto-seal the PDF
    try {
      console.log(`[QuickSign API] 🔒 All ${totalSteps} sequential signers completed! Auto-sealing Room ${room.id}...`);
      const allSigs = SignatureModel.getByRoomId(room.id);
      await PdfService.stampAndFinalizePdf(room, allSigs);
      RoomModel.markFinalized(room.id);

      const hostUser = room.host_user_id ? UserModel.getById(room.host_user_id) : null;
      const creatorEmail = hostUser ? hostUser.email : null;

      if (creatorEmail) {
        EmailService.sendCreatorCompletionEmail({
          creatorEmail,
          docTitle: room.title,
          downloadUrl: `${baseUrl}/api/rooms/${room.id}/download`,
          manageUrl: `${baseUrl}/manage/${room.id}?key=${room.admin_key}`
        }).catch(e => console.error('[EmailService] ❌ Creator completion email dispatch error:', e.message));
      }

      return res.json({
        success: true,
        allCompleted: true,
        downloadUrl: `${baseUrl}/api/rooms/${room.id}/download`,
        message: 'All signers have finished! The document has been sealed and the creator notified.'
      });
    } catch (err) {
      console.error('[QuickSign API] ❌ Auto-finalize error:', err);
      return res.status(500).json({ error: 'Failed to auto-finalize document.' });
    }
  }
});

/**
 * Resend step notification email (Admin only)
 */
app.post('/api/rooms/:id/resend-step-email', async (req, res) => {
  const room = RoomModel.getById(req.params.id);
  if (!room) {
    return res.status(404).json({ error: 'Signing room not found' });
  }

  const key = req.query.key || req.body.key;
  const isOwner = req.user && req.user.id === room.host_user_id;
  const hasKey = key && key === room.admin_key;

  if (!isOwner && !hasKey) {
    return res.status(403).json({ error: 'Unauthorized: Invalid admin key or login session' });
  }

  if (!room.is_sequential) {
    return res.status(400).json({ error: 'This room is not sequential.' });
  }

  const allSigners = RoomSignerModel.getByRoomId(room.id);
  const activeSigner = allSigners.find(s => s.step_order === room.current_step);
  if (!activeSigner) {
    return res.status(400).json({ error: 'No active signer found for current step.' });
  }

  const baseUrl = getPublicBaseUrl(req);
  if (room.current_step === 1) {
    const hostUser = room.host_user_id ? UserModel.getById(room.host_user_id) : null;
    await EmailService.sendStep1SignerEmail({
      recipientEmail: activeSigner.signer_email,
      hostEmail: hostUser ? hostUser.email : 'QuickSignPDF Host',
      hostName: null,
      docTitle: room.title,
      signUrl: `${baseUrl}/sign/${room.id}?token=${activeSigner.token}`,
      targetPage: activeSigner.target_page || room.target_page
    });
  } else {
    const prevSigner = allSigners.find(s => s.step_order === room.current_step - 1);
    await EmailService.sendNextSignerEmail({
      recipientEmail: activeSigner.signer_email,
      previousSignerEmail: prevSigner ? prevSigner.signer_email : null,
      docTitle: room.title,
      signUrl: `${baseUrl}/sign/${room.id}?token=${activeSigner.token}`,
      targetPage: activeSigner.target_page || room.target_page
    });
  }

  res.json({
    success: true,
    message: `Invitation email resent to ${activeSigner.signer_email}`
  });
});

// Configure multer memory storage for ephemeral self-signing
const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }
});

/**
 * Direct Self-Sign & Instant Download (Ephemeral, 0 Disk Footprint)
 */
app.post('/api/self-sign/stamp', memoryUpload.single('sourcePdf'), async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ error: 'PDF file is required' });
    }

    let signatures = [];
    if (req.body.signatures) {
      try {
        signatures = typeof req.body.signatures === 'string'
          ? JSON.parse(req.body.signatures)
          : req.body.signatures;
      } catch (e) {
        return res.status(400).json({ error: 'Invalid signatures format' });
      }
    }

    if (!Array.isArray(signatures) || signatures.length === 0) {
      return res.status(400).json({ error: 'At least one signature is required' });
    }

    console.log(`[QuickSign Self-Sign] ✍️ Stamping ${signatures.length} signature(s) on ephemeral PDF...`);
    const stampedPdfBytes = await PdfService.stampPdfBuffer(req.file.buffer, signatures);

    const originalName = req.file.originalname || 'document.pdf';
    const cleanName = originalName.replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9_-]/g, '_');
    const downloadFilename = `Signed_${cleanName}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${downloadFilename}"`);
    res.setHeader('Content-Length', stampedPdfBytes.length);
    res.send(Buffer.from(stampedPdfBytes));
    console.log(`[QuickSign Self-Sign] ✅ Ephemeral PDF streamed successfully (${(stampedPdfBytes.length / 1024).toFixed(1)} KB) - 0 bytes retained on disk.`);
  } catch (err) {
    console.error('[QuickSign Self-Sign] ❌ Stamping error:', err);
    res.status(500).json({ error: 'Failed to stamp PDF document: ' + err.message });
  }
});

// Friendly Page Routing for Clean URLs
app.get('/self-sign', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'self-sign.html'));
});

app.get('/sign/:id', (req, res) => {
  const room = RoomModel.getById(req.params.id);
  if (!room || isRoomExpired(room)) {
    if (room && isRoomExpired(room)) runJanitorCleanup();
    return res.status(410).send(renderExpiredRoomHtml());
  }
  res.sendFile(path.join(PUBLIC_DIR, 'sign.html'));
});

app.get('/manage/:id', (req, res) => {
  const room = RoomModel.getById(req.params.id);
  if (!room || isRoomExpired(room)) {
    if (room && isRoomExpired(room)) runJanitorCleanup();
    return res.status(410).send(renderExpiredRoomHtml());
  }
  res.sendFile(path.join(PUBLIC_DIR, 'manage.html'));
});

const isMain = process.argv[1] && (
  process.argv[1] === fileURLToPath(import.meta.url) ||
  process.argv[1].endsWith('src/server.js') ||
  process.argv[1].endsWith('src\\server.js')
);

if (isMain && process.env.NODE_ENV !== 'test') {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`=============================================`);
    console.log(`🚀 QuickSign Server running on port ${PORT}`);
    console.log(`Local URL: http://localhost:${PORT}`);
    console.log(`Public URL: ${getPublicBaseUrl()}`);
    console.log(`=============================================`);
  });
}

export default app;
