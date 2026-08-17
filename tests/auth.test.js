import { test, before, after } from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import app from '../src/server.js';
import { UserModel } from '../src/database.js';

let server;
let baseUrl;

before(async () => {
  server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  await new Promise(resolve => server.close(resolve));
});

test('Auth API: Register, Login, Session Check (/api/auth/me), and Logout', async () => {
  const testEmail = `signer_${Date.now()}@example.com`;
  const testPassword = 'Password123!';

  // 1. Register
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testEmail, password: testPassword })
  });
  const regData = await regRes.json();
  assert.strictEqual(regRes.status, 200);
  assert.strictEqual(regData.success, true);
  assert.strictEqual(regData.user.email, testEmail);
  assert.strictEqual(regData.user.role, 'user_b');
  assert.strictEqual(regData.user.subscriptionTier, 'free');

  // Extract session cookie
  const cookieHeader = regRes.headers.get('set-cookie');
  assert.ok(cookieHeader && cookieHeader.includes('qs_session='));

  // 2. Session Check (/api/auth/me) with cookie
  const meRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Cookie: cookieHeader }
  });
  const meData = await meRes.json();
  assert.strictEqual(meRes.status, 200);
  assert.strictEqual(meData.user.email, testEmail);

  // 3. Save Signature to Slot 1, 2, and 3
  const sig1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const sig2 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

  const sigRes1 = await fetch(`${baseUrl}/api/auth/saved-signature`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookieHeader
    },
    body: JSON.stringify({ slot: 1, signatureData: sig1 })
  });
  const sigData1 = await sigRes1.json();
  assert.strictEqual(sigRes1.status, 200);
  assert.strictEqual(sigData1.user.hasSavedSignature, true);
  assert.strictEqual(sigData1.user.savedSignatures[0], sig1);

  const sigRes2 = await fetch(`${baseUrl}/api/auth/saved-signature`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookieHeader
    },
    body: JSON.stringify({ slot: 2, signatureData: sig2 })
  });
  const sigData2 = await sigRes2.json();
  assert.strictEqual(sigRes2.status, 200);
  assert.strictEqual(sigData2.user.savedSignatures[1], sig2);

  // Delete Slot 1
  const delRes = await fetch(`${baseUrl}/api/auth/saved-signature`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookieHeader
    },
    body: JSON.stringify({ action: 'delete', slot: 1 })
  });
  const delData = await delRes.json();
  assert.strictEqual(delRes.status, 200);
  assert.strictEqual(delData.user.savedSignatures[0], null);
  assert.strictEqual(delData.user.savedSignatures[1], sig2);
  assert.strictEqual(delData.user.hasSavedSignature, true);

  // 4. Logout
  const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Cookie: cookieHeader }
  });
  const logoutData = await logoutRes.json();
  assert.strictEqual(logoutData.success, true);

  // 5. Login again
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testEmail, password: testPassword })
  });
  const loginData = await loginRes.json();
  assert.strictEqual(loginRes.status, 200);
  assert.strictEqual(loginData.user.email, testEmail);
  assert.strictEqual(loginData.user.hasSavedSignature, true);
  assert.strictEqual(loginData.user.savedSignatures[1], sig2);
});

test('Security & IP Rate Limiting: 10 Failed Logins triggers 30-minute lockout (HTTP 429)', async () => {
  const victimIp = `198.51.100.${Math.floor(Math.random() * 200) + 10}`;
  const targetEmail = `victim_${Date.now()}@example.com`;

  // Send 9 failed attempts (HTTP 401)
  for (let i = 1; i <= 9; i++) {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'cf-connecting-ip': victimIp
      },
      body: JSON.stringify({ email: targetEmail, password: 'WrongPassword!' })
    });
    assert.strictEqual(res.status, 401);
  }

  // 10th failed attempt triggers 30-minute lockout (HTTP 429)
  const tenthRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'cf-connecting-ip': victimIp
    },
    body: JSON.stringify({ email: targetEmail, password: 'WrongPassword!' })
  });
  assert.strictEqual(tenthRes.status, 429);
  const tenthData = await tenthRes.json();
  assert.ok(tenthData.error.includes('Too many failed login attempts'));

  // 11th attempt is blocked immediately by IP rate limiter (HTTP 429)
  const eleventhRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'cf-connecting-ip': victimIp
    },
    body: JSON.stringify({ email: targetEmail, password: 'EvenRealPasswordWouldBeBlocked' })
  });
  assert.strictEqual(eleventhRes.status, 429);
});

test('Email OTP Gating: Request Room OTP endpoint (/api/auth/send-room-otp)', async () => {
  const hostEmail = `host_otp_${Date.now()}@example.com`;
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: hostEmail, password: 'Password123!' })
  });
  const cookieHeader = regRes.headers.get('set-cookie');

  const otpRes = await fetch(`${baseUrl}/api/auth/send-room-otp`, {
    method: 'POST',
    headers: { Cookie: cookieHeader }
  });
  assert.strictEqual(otpRes.status, 200);
  const otpData = await otpRes.json();
  assert.strictEqual(otpData.success, true);
});
