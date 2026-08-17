import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { UserModel } from './database.js';

// Secret key for HMAC token signing (can be overridden via environment)
const SESSION_SECRET = process.env.SESSION_SECRET || 'quicksign_session_secret_jwt_2026_super_secure_key';
const SESSION_COOKIE_NAME = 'qs_session';
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export const AuthService = {
  COOKIE_NAME: SESSION_COOKIE_NAME,
  MAX_AGE_MS: SESSION_MAX_AGE_MS,

  async hashPassword(password) {
    if (!password || typeof password !== 'string') {
      throw new Error('Password must be a non-empty string');
    }
    const salt = await bcrypt.genSalt(10);
    return bcrypt.hash(password, salt);
  },

  async comparePassword(password, hash) {
    if (!password || !hash) return false;
    return bcrypt.compare(password, hash);
  },

  /**
   * Generates a signed, stateless session token: base64(payload).signature
   */
  generateSessionToken(user) {
    const payload = {
      uid: user.id,
      email: user.email,
      role: user.role,
      tier: user.subscription_tier || 'free',
      iat: Date.now(),
      exp: Date.now() + SESSION_MAX_AGE_MS
    };

    const payloadBase64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(payloadBase64)
      .digest('base64url');

    return `${payloadBase64}.${signature}`;
  },

  /**
   * Verifies and decodes a signed session token
   */
  verifySessionToken(token) {
    if (!token || typeof token !== 'string' || !token.includes('.')) {
      return null;
    }

    const [payloadBase64, signature] = token.split('.');
    if (!payloadBase64 || !signature) return null;

    const expectedSignature = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(payloadBase64)
      .digest('base64url');

    // Constant-time comparison to prevent timing attacks
    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))) {
      return null;
    }

    try {
      const payloadJson = Buffer.from(payloadBase64, 'base64url').toString('utf8');
      const payload = JSON.parse(payloadJson);

      if (Date.now() > payload.exp) {
        return null; // Expired token
      }

      return payload;
    } catch (e) {
      return null;
    }
  },

  /**
   * Strips password hash and adds computed helper flags
   */
  sanitizeUser(user) {
    if (!user) return null;
    const now = new Date();
    const expiresAt = user.expires_at ? new Date(user.expires_at) : null;
    const isProActive = Boolean(expiresAt && expiresAt > now);

    let savedSignatures = [null, null, null];
    if (user.saved_signatures) {
      try {
        const parsed = JSON.parse(user.saved_signatures);
        if (Array.isArray(parsed)) {
          savedSignatures = [parsed[0] || null, parsed[1] || null, parsed[2] || null];
        }
      } catch (e) {}
    } else if (user.saved_signature_url) {
      savedSignatures[0] = user.saved_signature_url;
    }

    const hasSavedSignature = Boolean(savedSignatures[0] || savedSignatures[1] || savedSignatures[2]);

    return {
      id: user.id,
      email: user.email,
      googleId: user.google_id || null,
      role: user.role || 'user_b',
      isEmailVerified: Boolean(user.is_email_verified),
      otpEnabled: Boolean(user.otp_enabled),
      subscriptionTier: isProActive ? (user.subscription_tier || 'pro') : 'free',
      expiresAt: user.expires_at || null,
      isProActive,
      lifetimeRoomsUsed: user.lifetime_rooms_used || 0,
      hasSavedSignature,
      savedSignatureUrl: savedSignatures[0] || null,
      savedSignatures,
      createdAt: user.created_at
    };
  }
};
