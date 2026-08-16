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

  // 3. Save Signature
  const sigRes = await fetch(`${baseUrl}/api/auth/saved-signature`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookieHeader
    },
    body: JSON.stringify({ signatureData: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' })
  });
  const sigData = await sigRes.json();
  assert.strictEqual(sigRes.status, 200);
  assert.strictEqual(sigData.user.hasSavedSignature, true);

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
});
