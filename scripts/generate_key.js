#!/usr/bin/env node

/**
 * QuickSign License Key Generator CLI Tool
 * Usage:
 *   node scripts/generate_key.js --days 30 --count 5 --tier pro
 *   node scripts/generate_key.js --days 365 --count 1 --tier pro
 */

import { LicenseService } from '../src/licenseService.js';
import { LicenseModel } from '../src/database.js';

// Parse command line arguments
const args = process.argv.slice(2);
let durationDays = 30;
let count = 1;
let tier = 'pro';

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--days' && args[i + 1]) {
    durationDays = parseInt(args[++i], 10) || 30;
  } else if (args[i] === '--count' && args[i + 1]) {
    count = parseInt(args[++i], 10) || 1;
  } else if (args[i] === '--tier' && args[i + 1]) {
    tier = args[++i].toLowerCase();
  }
}

console.log(`\n======================================================`);
console.log(`🔑 QuickSign License Key Generator`);
console.log(`Duration: ${durationDays} days | Tier: ${tier.toUpperCase()} | Quantity: ${count}`);
console.log(`======================================================\n`);

const generatedKeys = [];

for (let n = 1; n <= count; n++) {
  const record = LicenseService.generateKey({ durationDays, tier });
  generatedKeys.push(record.key_code);
  console.log(`  ${n.toString().padStart(2, ' ')}. ${record.key_code}`);
}

console.log(`\n✅ ${count} activation key(s) generated and saved to database.`);
console.log(`Distribute these keys to customers upon payment (Bank Transfer / PayPal / QRIS).\n`);
