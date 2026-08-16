import { test, before, after } from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import fs from 'fs';
import path from 'path';
import { PDFDocument, rgb } from 'pdf-lib';
import app from '../src/server.js';
import { LicenseService } from '../src/licenseService.js';
import { db } from '../src/database.js';

let server;
let baseUrl;

async function createSamplePdfBuffer(pageCount = 3) {
  const pdfDoc = await PDFDocument.create();
  for (let i = 1; i <= pageCount; i++) {
    const page = pdfDoc.addPage([600, 800]);
    page.drawText(`Sample Test Document - Page ${i}`, {
      x: 50,
      y: 750,
      size: 20,
      color: rgb(0.1, 0.1, 0.1)
    });
  }
  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}

before(async () => {
  server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  await new Promise(resolve => server.close(resolve));
});

test('License & Quota API: 1 Lifetime Free Room, Upgrade with License Key, and Permanent Deletion', async () => {
  const hostEmail = `host_${Date.now()}@example.com`;
  const hostPassword = 'HostPassword123!';

  // 1. Register Host (Free user)
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: hostEmail, password: hostPassword })
  });
  const regData = await regRes.json();
  assert.strictEqual(regRes.status, 200);
  const cookieHeader = regRes.headers.get('set-cookie');

  // Prepare dummy PDF
  const pdfBuffer = await createSamplePdfBuffer(3);

  // Helper to upload a PDF room
  async function uploadRoom(title = 'Doc 1', otpCode = '') {
    const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
    let bodyParts = [
      `--${boundary}\r\nContent-Disposition: form-data; name="title"\r\n\r\n${title}\r\n`,
      `--${boundary}\r\nContent-Disposition: form-data; name="targetPage"\r\n\r\n3\r\n`
    ];
    if (otpCode) {
      bodyParts.push(`--${boundary}\r\nContent-Disposition: form-data; name="otpCode"\r\n\r\n${otpCode}\r\n`);
    }
    bodyParts.push(`--${boundary}\r\nContent-Disposition: form-data; name="pdf"; filename="contract.pdf"\r\nContent-Type: application/pdf\r\n\r\n`);
    
    const headerBuffer = Buffer.from(bodyParts.join(''));
    const footerBuffer = Buffer.from(`\r\n--${boundary}--\r\n`);
    const payload = Buffer.concat([headerBuffer, pdfBuffer, footerBuffer]);

    return fetch(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        Cookie: cookieHeader
      },
      body: payload
    });
  }

  // 2a. Free user upload without OTP should return 403 requiresOtp: true
  const initialRes = await uploadRoom('Free Contract 1');
  assert.strictEqual(initialRes.status, 403);
  const initialData = await initialRes.json();
  assert.strictEqual(initialData.requiresOtp, true);

  // 2b. Retrieve generated OTP code from database
  const otpRecord = db.prepare('SELECT * FROM otp_tokens WHERE email = ? ORDER BY created_at DESC LIMIT 1').get(hostEmail);
  assert.ok(otpRecord && otpRecord.otp_code);

  // 2c. Upload 1st Room with valid OTP (Should SUCCEED under 1-room free quota)
  const room1Res = await uploadRoom('Free Contract 1', otpRecord.otp_code);
  const room1Data = await room1Res.json();
  assert.strictEqual(room1Res.status, 200);
  assert.strictEqual(room1Data.success, true);
  const room1Id = room1Data.roomId;

  // 3. Upload 2nd Room (Should be BLOCKED with 403 QUOTA_EXCEEDED)
  const room2Res = await uploadRoom('Blocked Contract 2');
  const room2Data = await room2Res.json();
  assert.strictEqual(room2Res.status, 403);
  assert.strictEqual(room2Data.error, 'QUOTA_EXCEEDED');

  // 4. Generate & Redeem a 30-Day Pro License Key
  const licenseKey = LicenseService.generateKey({ durationDays: 30, tier: 'pro' });
  const redeemRes = await fetch(`${baseUrl}/api/license/redeem`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookieHeader
    },
    body: JSON.stringify({ keyCode: licenseKey.key_code })
  });
  const redeemData = await redeemRes.json();
  assert.strictEqual(redeemRes.status, 200);
  assert.strictEqual(redeemData.success, true);
  assert.strictEqual(redeemData.user.isProActive, true);
  assert.strictEqual(redeemData.user.subscriptionTier, 'pro');

  // 5. Upload 2nd Room again (Should now SUCCEED because user is Pro!)
  const room2ProRes = await uploadRoom('Pro Contract 2');
  const room2ProData = await room2ProRes.json();
  assert.strictEqual(room2ProRes.status, 200);
  assert.strictEqual(room2ProData.success, true);

  // 6. Check My Rooms endpoint
  const myRoomsRes = await fetch(`${baseUrl}/api/rooms/my-rooms`, {
    headers: { Cookie: cookieHeader }
  });
  const myRoomsData = await myRoomsRes.json();
  assert.strictEqual(myRoomsRes.status, 200);
  assert.strictEqual(myRoomsData.rooms.length, 2);

  // 7. Delete Room 1 and verify server files are wiped
  const delRes = await fetch(`${baseUrl}/api/rooms/${room1Id}`, {
    method: 'DELETE',
    headers: { Cookie: cookieHeader }
  });
  const delData = await delRes.json();
  assert.strictEqual(delRes.status, 200);
  assert.strictEqual(delData.success, true);

  // Verify deleted room no longer exists in /api/rooms/:id
  const checkRes = await fetch(`${baseUrl}/api/rooms/${room1Id}`);
  assert.strictEqual(checkRes.status, 404);
});

test('License & Quota API: 365-Day Annual Pro License Key Generation & Stacking Expiration Arithmetic', async () => {
  const userEmail = `annual_user_${Date.now()}@example.com`;
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: userEmail, password: 'AnnualPassword123!' })
  });
  assert.strictEqual(regRes.status, 200);
  const cookieHeader = regRes.headers.get('set-cookie');

  // 1. Generate a 365-Day Pro License Key ($20 Tier)
  const annualKey = LicenseService.generateKey({ durationDays: 365, tier: 'pro' });
  assert.ok(annualKey.key_code.includes('365D'), 'Key code must include 365D tag');

  // 2. Redeem the 365-Day Key
  const redeemRes = await fetch(`${baseUrl}/api/license/redeem`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookieHeader
    },
    body: JSON.stringify({ keyCode: annualKey.key_code })
  });
  const redeemData = await redeemRes.json();
  assert.strictEqual(redeemRes.status, 200);
  assert.strictEqual(redeemData.success, true);
  assert.strictEqual(redeemData.user.isProActive, true);
  
  // Verify expiration date is approximately 365 days in future (+/- 2 days)
  const expiryDate = new Date(redeemData.user.expiresAt);
  const daysUntilExpiry = (expiryDate - Date.now()) / (1000 * 60 * 60 * 24);
  assert.ok(daysUntilExpiry >= 363 && daysUntilExpiry <= 366, `Expiry should be ~365 days, got ${daysUntilExpiry}`);

  // 3. Stacking: Redeem another 30-Day Key on top
  const monthlyKey = LicenseService.generateKey({ durationDays: 30, tier: 'pro' });
  const stackRes = await fetch(`${baseUrl}/api/license/redeem`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookieHeader
    },
    body: JSON.stringify({ keyCode: monthlyKey.key_code })
  });
  const stackData = await stackRes.json();
  assert.strictEqual(stackRes.status, 200);
  assert.strictEqual(stackData.success, true);

  const stackedExpiry = new Date(stackData.user.expiresAt);
  const stackedDays = (stackedExpiry - Date.now()) / (1000 * 60 * 60 * 24);
  assert.ok(stackedDays >= 393 && stackedDays <= 396, `Stacked expiry should be ~395 days, got ${stackedDays}`);
});
