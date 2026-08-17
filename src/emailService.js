import nodemailer from 'nodemailer';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { OtpModel } from './database.js';

const GMAIL_USER = process.env.GMAIL_USER || '';
const GMAIL_APP_PASSWORD = process.env.GMAIL_APP_PASSWORD || '';

// In-memory cooldown tracker: email -> timestamp
const cooldowns = new Map();
const COOLDOWN_MS = 60 * 1000; // 60 seconds

let transporter = null;
if (GMAIL_USER && GMAIL_APP_PASSWORD) {
  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: GMAIL_USER,
      pass: GMAIL_APP_PASSWORD
    }
  });
}

export const EmailService = {
  /**
   * Generates a 6-digit numeric OTP code and stores it in database
   */
  createOtp(email, purpose = 'verify_email', userId = null) {
    const cleanEmail = email.toLowerCase().trim();
    
    // Check 60s cooldown
    const lastSent = cooldowns.get(cleanEmail);
    if (lastSent && Date.now() - lastSent < COOLDOWN_MS) {
      const remainingSec = Math.ceil((COOLDOWN_MS - (Date.now() - lastSent)) / 1000);
      throw new Error(`Please wait ${remainingSec} seconds before requesting another code.`);
    }

    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const tokenRecord = OtpModel.create({
      id: `otp_${uuidv4().replace(/-/g, '')}`,
      userId,
      email: cleanEmail,
      otpCode,
      purpose,
      expiresInMinutes: 10
    });

    cooldowns.set(cleanEmail, Date.now());
    return tokenRecord;
  },

  /**
   * Sends the OTP code via email (or logs to console if SMTP not configured)
   */
  async sendOtpEmail(email, otpCode, purpose = 'verify_email') {
    const cleanEmail = email.toLowerCase().trim();
    const subject = purpose === 'reset_password' 
      ? 'QuickSignPDF — Password Reset Code' 
      : 'QuickSignPDF — Your 6-Digit Verification Code';

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h2 style="color: #0f172a; margin: 0; font-size: 24px;">QuickSignPDF</h2>
          <p style="color: #64748b; font-size: 14px; margin-top: 4px;">Multi-Party Parallel PDF Document Signer</p>
        </div>
        <div style="background: #f8fafc; border-radius: 8px; padding: 20px; text-align: center; margin-bottom: 20px;">
          <p style="color: #334155; font-size: 15px; margin: 0 0 12px 0;">Use the 6-digit verification code below:</p>
          <div style="font-size: 32px; font-weight: 700; letter-spacing: 6px; color: #2563eb; padding: 12px; background: #ffffff; border: 1px dashed #cbd5e1; border-radius: 6px; display: inline-block;">
            ${otpCode}
          </div>
          <p style="color: #94a3b8; font-size: 12px; margin-top: 12px; margin-bottom: 0;">This code expires in 10 minutes.</p>
        </div>
        <p style="color: #64748b; font-size: 13px; line-height: 1.5; margin: 0;">
          If you didn't request this code, you can safely ignore this email.
        </p>
      </div>
    `;

    if (transporter) {
      try {
        await transporter.sendMail({
          from: `"QuickSignPDF" <${GMAIL_USER}>`,
          to: cleanEmail,
          subject,
          html
        });
        console.log(`[EmailService] ✉️ OTP sent to ${cleanEmail}`);
        return { success: true, method: 'smtp' };
      } catch (err) {
        console.error(`[EmailService] ❌ Failed to send SMTP email to ${cleanEmail}:`, err.message);
        // Fallback to console log so testing is never blocked
        console.log(`[EmailService FALLBACK] 🔑 OTP for ${cleanEmail}: [${otpCode}]`);
        return { success: true, method: 'fallback_logged' };
      }
    } else {
      console.log(`[EmailService DEV] 🔑 Mock OTP for ${cleanEmail}: [${otpCode}] (Gmail SMTP not configured in .env)`);
      return { success: true, method: 'dev_mock' };
    }
  },

  verifyOtp(email, otpCode, purpose = 'verify_email') {
    return OtpModel.verify(email, otpCode, purpose);
  }
};
