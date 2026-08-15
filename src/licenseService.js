import crypto from 'crypto';
import { LicenseModel, UserModel } from './database.js';

export const LicenseService = {
  /**
   * Generates a batch of cryptographically secure license activation keys
   */
  generateKey({ durationDays = 30, tier = 'pro', prefix = 'QS' } = {}) {
    const tierTag = tier.toUpperCase();
    const daysTag = `${durationDays}D`;
    
    // Generate 8 alphanumeric characters split into 2 blocks of 4
    const randBytes = crypto.randomBytes(4).toString('hex').toUpperCase();
    const part1 = randBytes.substring(0, 4);
    const part2 = randBytes.substring(4, 8);

    const keyCode = `${prefix}-${tierTag}-${daysTag}-${part1}-${part2}`;

    return LicenseModel.create({
      keyCode,
      durationDays: parseInt(durationDays, 10),
      tier
    });
  },

  /**
   * Redeems a license key code for a specific user ID
   */
  redeem(keyCode, userId) {
    if (!keyCode || !userId) {
      return { success: false, message: 'License key code and user ID are required' };
    }

    const cleanKey = keyCode.toUpperCase().trim();
    return LicenseModel.redeem(cleanKey, userId);
  },

  /**
   * Checks if user has an active Pro subscription
   */
  isUserPro(user) {
    if (!user) return false;
    if (user.role === 'admin') return true;
    if (!user.expires_at) return false;
    const expiry = new Date(user.expires_at);
    return !isNaN(expiry.getTime()) && expiry > new Date();
  }
};
