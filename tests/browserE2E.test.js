import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PDFDocument } from 'pdf-lib';
import app from '../src/server.js';
import { UPLOADS_DIR } from '../src/config.js';
import { db, RoomModel } from '../src/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let server;
let port;
let baseUrl;

test.before(async () => {
  // Start server on dynamic available port
  server = http.createServer(app);
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Browser Test 1: Host Landing Page Loads with Assets & Meta', async () => {
  const res = await fetch(`${baseUrl}/`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.ok(html.includes('QuickSign'), 'Must contain QuickSign branding');
  assert.ok(!html.includes('Self-Hosted'), 'Self-Hosted badge must be removed');
  assert.ok(html.includes('id="dropzone"'), 'Must have drag-and-drop file upload zone');
  assert.ok(html.includes('id="targetPage"'), 'Must have target page input');
  assert.ok(html.includes('novalidate'), 'Form must have novalidate to allow client-side handling');
  assert.ok(html.includes('id="uploadProgressContainer"'), 'Must have live upload progress container');
  assert.ok(html.includes('id="uploadErrorBox"'), 'Must have error banner');
  assert.ok(html.includes('id="roomOtpModal"'), 'Must have Room OTP verification modal');
  assert.ok(html.includes('support@example.com'), 'Must contain founder support email');
  assert.ok(html.includes('headerSupportBadge'), 'Must have header support badge');
  assert.ok(html.includes('id="btnHeaderPricing"'), 'Must have header Pricing button');
  assert.ok(html.includes('pricingTierSelector'), 'Must have Pro pricing tier selector');
  assert.ok(html.includes('id="pricingCurrencySelector"'), 'Must have dual-currency selector');
  assert.ok(html.includes('id="tierMonthly"') && html.includes('id="tierAnnual"'), 'Must have Monthly and Annual tier buttons');
  assert.ok(html.includes('Annual Pro') && html.includes('Monthly Pass'), 'Must display Annual Pro and Monthly Pass labels');
  assert.ok(html.includes('$20') && html.includes('$25'), 'Must display $20 discounted and $25 strikethrough');
  assert.ok(!html.includes('Founder Concierge'), 'Must remove Founder Concierge');
  assert.ok(!html.includes('3-Slot Permanent Cloud Sync'), 'Must remove 3-Slot Permanent Cloud Sync');
  assert.ok(!html.includes('Zero OTP Gate on Rooms'), 'Must remove Zero OTP Gate on Rooms');
  assert.ok(html.includes('btnBuyProMailto'), 'Must have smart mailto button');
  assert.ok(html.includes('/css/style.css?v=1.2.0'), 'Must include versioned style.css query parameter');
  assert.ok(html.includes('/js/host.js?v=1.2.0'), 'Must include versioned host.js query parameter');

  // Verify v1.1.1 layout and DOM components
  assert.ok(html.includes('id="roomsSearchInput"'), 'Must have rooms real-time search input');
  assert.ok(html.includes('id="btnRefreshRooms"'), 'Must have refresh rooms button');
  assert.ok(html.includes('rooms-dashboard-card'), 'Must have modern rooms dashboard card');
  assert.ok(html.includes('rooms-icon-squircle'), 'Must have squircle folder icon in dashboard');
  assert.ok(html.includes('footer-copyright'), 'Must have footer copyright notice');
  assert.ok(html.indexOf('rooms-dashboard-card') < html.indexOf('trust-bar-section'), 'Rooms dashboard must be above trust bar');
  assert.ok(html.indexOf('trust-bar-section') < html.indexOf('site-footer'), 'Trust bar must be directly above site footer');

  // Verify CSS stylesheet link loads 200 OK
  const cssRes = await fetch(`${baseUrl}/css/style.css`);
  assert.equal(cssRes.status, 200);
  const css = await cssRes.text();
  assert.ok(css.includes('--primary'), 'Design system CSS variables loaded');
  assert.ok(css.includes('.rooms-dashboard-card'), 'Rooms dashboard card styles loaded');
  assert.ok(css.includes('.more-dropdown-menu'), 'More dropdown menu styles loaded');
  assert.ok(css.includes('.pdf-doc-badge'), 'PDF doc badge styles loaded');
  assert.ok(css.includes('.site-footer'), 'Site footer styles loaded');
});

test('Browser Test 2: Host Uploads 15-Page PDF & Sets Target Page 12', async () => {
  const hostEmail = `browser_host_${Date.now()}@example.com`;
  // 0. Register and authenticate host
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: hostEmail, password: 'Password123!' })
  });
  const cookieHeader = regRes.headers.get('set-cookie');

  // 1. Create a mock 15-page document
  const pdfDoc = await PDFDocument.create();
  for (let i = 1; i <= 15; i++) {
    const page = pdfDoc.addPage([595, 842]);
  }
  const pdfBytes = await pdfDoc.save();

  // Test Free User OTP Gate: First attempt without OTP
  const formData1 = new FormData();
  formData1.append('pdf', new Blob([pdfBytes], { type: 'application/pdf' }), 'Service_Agreement_15_Pages.pdf');
  formData1.append('title', 'Annual Service Agreement');
  formData1.append('targetPage', '12');

  const initialUploadRes = await fetch(`${baseUrl}/api/rooms`, {
    method: 'POST',
    headers: { Cookie: cookieHeader },
    body: formData1
  });
  assert.equal(initialUploadRes.status, 403);
  const challengeData = await initialUploadRes.json();
  assert.equal(challengeData.requiresOtp, true);

  // Retrieve the generated OTP code from database
  const otpRecord = db.prepare('SELECT * FROM otp_tokens WHERE email = ? ORDER BY created_at DESC LIMIT 1').get(hostEmail);
  assert.ok(otpRecord && otpRecord.otp_code);

  // Submit with valid OTP code
  const formData2 = new FormData();
  formData2.append('pdf', new Blob([pdfBytes], { type: 'application/pdf' }), 'Service_Agreement_15_Pages.pdf');
  formData2.append('title', 'Annual Service Agreement');
  formData2.append('targetPage', '12');
  formData2.append('otpCode', otpRecord.otp_code);

  const uploadRes = await fetch(`${baseUrl}/api/rooms`, {
    method: 'POST',
    headers: { Cookie: cookieHeader },
    body: formData2
  });

  assert.equal(uploadRes.status, 200);
  const roomData = await uploadRes.json();
  assert.equal(roomData.success, true);
  assert.equal(roomData.targetPage, 12);
  assert.equal(roomData.totalPages, 15);
  assert.ok(roomData.roomId.startsWith('room_'));
  assert.ok(roomData.adminKey.startsWith('adm_'));

  // Test Admin Management Page
  const managePageRes = await fetch(`${baseUrl}/manage/${roomData.roomId}?key=${roomData.adminKey}`);
  assert.equal(managePageRes.status, 200);
  const manageHtml = await managePageRes.text();
  assert.ok(manageHtml.includes('Signatures Collected'));
  assert.ok(manageHtml.includes('support@example.com'), 'Manage page includes founder support email');
  assert.ok(manageHtml.includes('id="btnManagePricing"'), 'Manage page includes Pricing button');
  assert.ok(manageHtml.includes('roster-table'), 'Manage page has styled roster table');
  assert.ok(manageHtml.includes('doc-meta-bar'), 'Manage page has document metadata chips');

  // Test Signer Page
  const signPageRes = await fetch(`${baseUrl}/sign/${roomData.roomId}`);
  assert.equal(signPageRes.status, 200);
  const signHtml = await signPageRes.text();
  assert.ok(signHtml.includes('support@example.com'), 'Sign page includes founder support email');
  assert.ok(!signHtml.includes('id="btnSignerPricing"'), 'Sign page header has Pricing button removed for focus');
  assert.ok(signHtml.includes('View Pro Plans ($20/yr)'), 'Signer completion dialog offers $20/yr Pro upsell');
  assert.ok(signHtml.includes('user-scalable=yes'), 'Signer page viewport allows mobile zoom');
  assert.ok(signHtml.includes('id="zoomHud"'), 'Signer page contains floating Mobile Zoom HUD');
  assert.ok(signHtml.includes('id="btnZoomIn"') && signHtml.includes('id="btnZoomOut"'), 'Zoom HUD has Zoom +/- controls');
  assert.ok(signHtml.includes('id="btnZoomFit"') && signHtml.includes('id="btnZoomFitWidth"'), 'Zoom HUD has Fit & Width buttons');
  assert.ok(signHtml.includes('Signature Page:'), 'Sign page contains shortened Signature Page badge');
  assert.ok(signHtml.includes('Your Name (Optional)'), 'Modal has optional name input');
  assert.ok(signHtml.includes('chkShowNamePdf'), 'Modal has show name toggle');
  assert.ok(signHtml.includes('scaleControls'), 'Action bar has scale controls');
  assert.ok(signHtml.includes('btnScaleDown') && signHtml.includes('btnScaleUp'), 'Action bar has scale up/down buttons');
  assert.ok(signHtml.includes('id="tabUpload"'), 'Modal has Upload Image tab');
  assert.ok(signHtml.includes('id="uploadSection"'), 'Modal has Upload Section');
  assert.ok(signHtml.includes('id="uploadDropzone"'), 'Modal has Upload dropzone');
  assert.ok(signHtml.includes('id="signFileInput"'), 'Modal has file input for PNG/JPG');
  assert.ok(signHtml.includes('id="chkRemoveWhiteBg"'), 'Modal has remove white background toggle');

  assert.ok(signHtml.includes('id="btnCancelPlacement"'), 'Modal action bar includes Cancel Placement button');

  // Verify Viewer CSS includes clean borderless signature styling and zoom hud
  const viewerCssRes = await fetch(`${baseUrl}/css/viewer.css`);
  assert.equal(viewerCssRes.status, 200);
  const viewerCss = await viewerCssRes.text();
  assert.ok(viewerCss.includes('.viewer-zoom-hud'), 'viewer.css includes zoom HUD styling');
  assert.ok(viewerCss.includes('overflow-x: auto'), 'viewer.css includes horizontal pan support');

  // Verify Viewer JS includes High-DPI double-buffered rasterization logic and resolution floor
  const viewerJsRes = await fetch(`${baseUrl}/js/viewer.js`);
  assert.equal(viewerJsRes.status, 200);
  const viewerJs = await viewerJsRes.text();
  assert.ok(viewerJs.includes('devicePixelRatio'), 'viewer.js includes devicePixelRatio detection');
  assert.ok(viewerJs.includes('renderViewport'), 'viewer.js includes decoupled renderViewport for crisp rasterization');
  assert.ok(viewerJs.includes('minRenderScale'), 'viewer.js includes minimum resolution floor');

  // Verify Raw PDF Stream Endpoint for PDF.js
  const pdfStreamRes = await fetch(`${baseUrl}/api/rooms/${roomData.roomId}/pdf`);
  assert.equal(pdfStreamRes.status, 200);
  const receivedBuffer = await pdfStreamRes.arrayBuffer();
  assert.ok(receivedBuffer.byteLength > 0);
  assert.equal(receivedBuffer.byteLength, pdfBytes.byteLength);

  // Test Simultaneous Parallel Signatures on Page 12
  const dummySignaturePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  // Signer 1: Alice Johnson (with optional name text stamping = false, default)
  const sig1Res = await fetch(`${baseUrl}/api/rooms/${roomData.roomId}/signatures`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      signerName: 'Alice Johnson',
      signerTitle: 'Lead Architect',
      page: 12,
      xRatio: 0.20,
      yRatio: 0.70,
      widthRatio: 0.25,
      heightRatio: 0.08,
      showName: false,
      signatureData: dummySignaturePng
    })
  });
  assert.equal(sig1Res.status, 200);
  const sig1Data = await sig1Res.json();
  assert.equal(sig1Data.success, true);
  assert.equal(sig1Data.signature.signerName, 'Alice Johnson');
  assert.equal(sig1Data.signature.showName, false);

  // Signer 2: Anonymous Signer (no name provided)
  const sig2Res = await fetch(`${baseUrl}/api/rooms/${roomData.roomId}/signatures`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      signerName: '',
      signerTitle: '',
      page: 12,
      xRatio: 0.60,
      yRatio: 0.70,
      widthRatio: 0.25,
      heightRatio: 0.08,
      signatureData: dummySignaturePng
    })
  });
  assert.equal(sig2Res.status, 200);
  const sig2Data = await sig2Res.json();
  assert.equal(sig2Data.success, true);
  assert.equal(sig2Data.signature.signerName, 'Signer');

  // Verify Live Roster Data
  const roomStateRes = await fetch(`${baseUrl}/api/rooms/${roomData.roomId}`);
  const roomState = await roomStateRes.json();
  assert.equal(roomState.signatures.length, 2);

  // Host Finalizes Document
  const finalizeRes = await fetch(`${baseUrl}/api/rooms/${roomData.roomId}/finalize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: roomData.adminKey })
  });
  assert.equal(finalizeRes.status, 200);
  const finalizeData = await finalizeRes.json();
  assert.equal(finalizeData.success, true);
  assert.ok(finalizeData.downloadUrl.includes('/download'));

  // Download and verify finalized PDF
  const downloadRes = await fetch(`${baseUrl}/api/rooms/${roomData.roomId}/download`);
  assert.equal(downloadRes.status, 200);
  const downloadedBytes = await downloadRes.arrayBuffer();
  const finalizedDoc = await PDFDocument.load(downloadedBytes);
  assert.equal(finalizedDoc.getPageCount(), 15, 'Final PDF must preserve all 15 pages');

  // Cleanup test room directory
  const testRoomDir = path.join(UPLOADS_DIR, roomData.roomId);
  fs.rmSync(testRoomDir, { recursive: true, force: true });
});

test('Browser Test 3: Direct Self-Signing Studio & Ephemeral API Stamping', async () => {
  // 1. Verify /self-sign HTML page loads 200 OK
  const selfSignPageRes = await fetch(`${baseUrl}/self-sign`);
  assert.equal(selfSignPageRes.status, 200);
  const selfSignHtml = await selfSignPageRes.text();
  assert.ok(selfSignHtml.includes('Self-Sign Studio'), 'Contains Self-Sign Studio title');
  assert.ok(selfSignHtml.includes('btnDownloadPdf'), 'Contains Download Signed PDF button');
  assert.ok(selfSignHtml.includes('downloadSuccessModal'), 'Contains Download Success Modal');
  assert.ok(selfSignHtml.includes('You can close this page'), 'Success dialog mentions You can close this page');
  assert.ok(selfSignHtml.includes('Sessions expire after 30 minutes of inactivity. Please select your document again to continue.'), 'Contains simplified timeout copy');
  assert.ok(selfSignHtml.includes('id="tabSaved"'), 'Contains Saved signatures tab');
  assert.ok(selfSignHtml.includes('id="slotCard1"'), 'Contains 3-slot preset manager');
  assert.ok(selfSignHtml.includes('id="zoomHud"'), 'Contains floating zoom HUD');

  // 2. Generate a 2-page sample PDF
  const pdfDoc = await PDFDocument.create();
  pdfDoc.addPage([595, 842]);
  pdfDoc.addPage([595, 842]);
  const pdfBytes = await pdfDoc.save();

  // 3. Post to /api/self-sign/stamp via FormData
  const dummySignaturePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const signaturesPayload = [
    {
      page: 1,
      xRatio: 0.25,
      yRatio: 0.75,
      widthRatio: 0.20,
      heightRatio: 0.08,
      signatureDataUrl: dummySignaturePng,
      signerName: 'Jane DirectSigner',
      signerTitle: 'Principal',
      showName: true
    },
    {
      page: 2,
      xRatio: 0.50,
      yRatio: 0.80,
      widthRatio: 0.20,
      heightRatio: 0.08,
      signatureDataUrl: dummySignaturePng,
      signerName: '',
      showName: false
    }
  ];

  const formData = new FormData();
  formData.append('sourcePdf', new Blob([pdfBytes], { type: 'application/pdf' }), 'Contract_SelfSign.pdf');
  formData.append('signatures', JSON.stringify(signaturesPayload));

  const stampRes = await fetch(`${baseUrl}/api/self-sign/stamp`, {
    method: 'POST',
    body: formData
  });

  assert.equal(stampRes.status, 200);
  assert.equal(stampRes.headers.get('content-type'), 'application/pdf');
  assert.ok(stampRes.headers.get('content-disposition')?.includes('Signed_Contract_SelfSign.pdf'));

  const stampedBytes = await stampRes.arrayBuffer();
  assert.ok(stampedBytes.byteLength > 0, 'Stamped PDF response is non-empty');

  const verifiedDoc = await PDFDocument.load(stampedBytes);
  assert.equal(verifiedDoc.getPageCount(), 2, 'Stamped PDF maintains all 2 pages');
});

test('Browser Test 4: Pricing Modal & Expired Room HTTP 410 Handling', async () => {
  // 1. Check Pricing Modal does NOT contain "Permanent Document Room Storage"
  const homeRes = await fetch(`${baseUrl}/`);
  const homeHtml = await homeRes.text();
  assert.ok(!homeHtml.includes('Permanent Document Room Storage'), 'Home pricing modal removes permanent storage wording');

  // 2. Create an expired room directly in DB
  const expiredRoomId = 'room_e2e_exp_' + Date.now();
  const expiredRoomDir = path.join(UPLOADS_DIR, expiredRoomId);
  fs.mkdirSync(expiredRoomDir, { recursive: true });
  fs.writeFileSync(path.join(expiredRoomDir, 'source.pdf'), 'expired pdf content');

  const pastDate = new Date(Date.now() - 3600 * 1000).toISOString(); // 1 hour ago
  RoomModel.create({
    id: expiredRoomId,
    title: 'E2E Expired Contract',
    originalFilename: 'expired.pdf',
    filePath: path.join(expiredRoomDir, 'source.pdf'),
    targetPage: 1,
    totalPages: 1,
    adminKey: 'adm_e2e_exp',
    expiresAt: pastDate,
    createdAt: pastDate
  });

  // 3. Verify API endpoint GET /api/rooms/:id returns HTTP 410 with the exact message
  const apiRes = await fetch(`${baseUrl}/api/rooms/${expiredRoomId}`);
  assert.equal(apiRes.status, 410);
  const apiData = await apiRes.json();
  assert.equal(apiData.error, 'This signing room has reached its retention limit and all associated documents were permanently deleted.');

  // 4. Verify Browser URL /sign/:id returns HTTP 410 with the clean expired card
  const signRes = await fetch(`${baseUrl}/sign/${expiredRoomId}`);
  assert.equal(signRes.status, 410);
  const signHtml = await signRes.text();
  assert.ok(signHtml.includes('Room Expired'));
  assert.ok(signHtml.includes('This signing room has reached its retention limit and all associated documents were permanently deleted.'));
  assert.ok(signHtml.includes('Back to QuickSign Home'));

  // 5. Verify Browser URL /manage/:id returns HTTP 410 with the clean expired card
  const manageRes = await fetch(`${baseUrl}/manage/${expiredRoomId}`);
  assert.equal(manageRes.status, 410);
  const manageHtml = await manageRes.text();
  assert.ok(manageHtml.includes('Room Expired'));
  assert.ok(manageHtml.includes('This signing room has reached its retention limit and all associated documents were permanently deleted.'));

  // Cleanup
  if (fs.existsSync(expiredRoomDir)) fs.rmSync(expiredRoomDir, { recursive: true, force: true });
  RoomModel.delete(expiredRoomId);
});

test('Browser Test 5: WhatsApp FAB Presence on Home/Manage & Distraction-Free Signing Isolation', async () => {
  // 1. Check Landing Page contains WhatsApp FAB with accurate link
  const homeRes = await fetch(`${baseUrl}/`);
  assert.equal(homeRes.status, 200);
  const homeHtml = await homeRes.text();
  assert.ok(homeHtml.includes('id="qsWhatsappFab"'), 'Home page must have WhatsApp FAB');
  assert.ok(homeHtml.includes('https://example.com?text='), 'Home WhatsApp FAB must link to 0000000000');
  assert.ok(homeHtml.includes('Hi%20QuickSign%2C%20I%20have%20a%20question%20about%20the%20platform'), 'WhatsApp link has pre-filled message');
  assert.ok(homeHtml.includes('qs-whatsapp-tooltip'), 'Home FAB includes tooltip');

  // 2. Check Manage Page contains WhatsApp FAB
  const manageRes = await fetch(`${baseUrl}/manage.html`);
  assert.equal(manageRes.status, 200);
  const manageHtml = await manageRes.text();
  assert.ok(manageHtml.includes('id="qsWhatsappFab"'), 'Manage page must have WhatsApp FAB');
  assert.ok(manageHtml.includes('https://example.com'), 'Manage WhatsApp FAB links to 0000000000');

  // 3. Strict Scope Check: Sign and Self-Sign pages must NOT contain the WhatsApp FAB
  const signRes = await fetch(`${baseUrl}/sign.html`);
  assert.equal(signRes.status, 200);
  const signHtml = await signRes.text();
  assert.ok(!signHtml.includes('qsWhatsappFab'), 'Sign viewer must NOT have WhatsApp FAB');
  assert.ok(!signHtml.includes('qs-whatsapp-fab'), 'Sign viewer must be 100% distraction-free');

  const selfSignRes = await fetch(`${baseUrl}/self-sign.html`);
  assert.equal(selfSignRes.status, 200);
  const selfSignHtml = await selfSignRes.text();
  assert.ok(!selfSignHtml.includes('qsWhatsappFab'), 'Self-Sign viewer must NOT have WhatsApp FAB');
  assert.ok(!selfSignHtml.includes('qs-whatsapp-fab'), 'Self-Sign studio must be 100% distraction-free');
});

test('Browser Test 6: High Concurrency Engine - Gzip Compression & Edge Caching Headers', async () => {
  // 1. Test Static JS/CSS Asset Cache-Control header
  const cssRes = await fetch(`${baseUrl}/css/style.css`);
  assert.equal(cssRes.status, 200);
  const cssCacheControl = cssRes.headers.get('cache-control') || '';
  assert.ok(cssCacheControl.includes('public'), 'Static asset Cache-Control must be public');
  assert.ok(cssCacheControl.includes('max-age=86400'), 'Static asset max-age must be 86400 (1 day)');

  // 2. Test Dynamic API Route No-Cache header
  const apiMeRes = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(apiMeRes.status, 200);
  const apiCacheControl = apiMeRes.headers.get('cache-control') || '';
  assert.ok(apiCacheControl.includes('no-cache'), 'API Cache-Control must include no-cache');
  assert.ok(apiCacheControl.includes('no-store'), 'API Cache-Control must include no-store');

  // 3. Test Gzip Response Compression on large static asset
  const gzipRes = await fetch(`${baseUrl}/css/style.css`, {
    headers: { 'Accept-Encoding': 'gzip' }
  });
  assert.equal(gzipRes.status, 200);
  const contentEncoding = gzipRes.headers.get('content-encoding') || '';
  assert.equal(contentEncoding, 'gzip', 'Server must return gzip compressed stream when requested');
});

test('Browser Test 7: Sequential 3-Signer Gating, Hand-off Cascade & Auto-Sealing Workflow', async () => {
  const hostEmail = `seq_host_${Date.now()}@example.com`;
  // 1. Register Host
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: hostEmail, password: 'Password123!' })
  });
  const cookieHeader = regRes.headers.get('set-cookie');

  // Upgrade host to Pro
  const { LicenseModel } = await import('../src/database.js');
  const testKeyCode = 'QS-SEQ-PRO-' + Date.now();
  const proKey = LicenseModel.create({
    keyCode: testKeyCode,
    durationDays: 365,
    tier: 'pro'
  });
  await fetch(`${baseUrl}/api/license/redeem`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Cookie': cookieHeader },
    body: JSON.stringify({ keyCode: proKey.key_code })
  });

  // 2. Create 3-page PDF
  const pdfDoc = await PDFDocument.create();
  for (let i = 1; i <= 3; i++) {
    pdfDoc.addPage([595, 842]);
  }
  const pdfBytes = await pdfDoc.save();

  // 3. Create Sequential Room with 3 Signers
  const signers = [
    { name: 'Alice Executive', email: 'alice@seqtest.com', targetPage: 1 },
    { name: 'Bob Legal', email: 'bob@seqtest.com', targetPage: 2 },
    { name: 'Charlie Finance', email: 'charlie@seqtest.com', targetPage: 3 }
  ];

  const formData = new FormData();
  formData.append('pdf', new Blob([pdfBytes], { type: 'application/pdf' }), 'TriParty_Agreement.pdf');
  formData.append('title', 'Tri-Party Service Agreement');
  formData.append('isSequential', 'true');
  formData.append('signers', JSON.stringify(signers));

  const createRoomRes = await fetch(`${baseUrl}/api/rooms`, {
    method: 'POST',
    headers: { 'Cookie': cookieHeader },
    body: formData
  });

  assert.equal(createRoomRes.status, 200);
  const createRoomData = await createRoomRes.json();
  assert.equal(createRoomData.success, true);
  const roomId = createRoomData.roomId;
  const adminKey = createRoomData.adminKey;

  // 4. Query Room metadata as admin
  const roomRes = await fetch(`${baseUrl}/api/rooms/${roomId}?key=${adminKey}`);
  assert.equal(roomRes.status, 200);
  const roomInfo = await roomRes.json();
  assert.equal(roomInfo.isSequential, true);
  assert.equal(roomInfo.currentStep, 1);
  assert.equal(roomInfo.signers.length, 3);

  const aliceToken = roomInfo.signers[0].token;
  const bobToken = roomInfo.signers[1].token;
  const charlieToken = roomInfo.signers[2].token;

  assert.ok(aliceToken && aliceToken.startsWith('stok_'));
  assert.ok(bobToken && bobToken.startsWith('stok_'));
  assert.ok(charlieToken && charlieToken.startsWith('stok_'));

  // 5. Test Out-of-Order Gating: Charlie (Step 3) checks session during Step 1
  const charlieSessionRes = await fetch(`${baseUrl}/api/rooms/${roomId}/signer-session?token=${charlieToken}`);
  const charlieSession = await charlieSessionRes.json();
  assert.equal(charlieSession.canSign, false);
  assert.equal(charlieSession.status, 'waiting_previous');
  assert.equal(charlieSession.currentStep, 1);

  // Bob (Step 2) attempts to submit signature early -> Must be rejected
  const dummySigData = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const earlySigRes = await fetch(`${baseUrl}/api/rooms/${roomId}/signatures`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      signerName: 'Bob Legal',
      page: 2,
      xRatio: 0.2,
      yRatio: 0.8,
      widthRatio: 0.25,
      heightRatio: 0.08,
      signatureData: dummySigData,
      token: bobToken
    })
  });
  assert.equal(earlySigRes.status, 403);

  // 6. STEP 1: Alice (Active Turn) signs and hands off
  const aliceSessionRes = await fetch(`${baseUrl}/api/rooms/${roomId}/signer-session?token=${aliceToken}`);
  const aliceSession = await aliceSessionRes.json();
  assert.equal(aliceSession.canSign, true);
  assert.equal(aliceSession.myStep, 1);
  assert.equal(aliceSession.totalSteps, 3);

  const aliceSigRes = await fetch(`${baseUrl}/api/rooms/${roomId}/signatures`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      signerName: 'Alice Executive',
      signerTitle: 'CEO',
      page: 1,
      xRatio: 0.2,
      yRatio: 0.8,
      widthRatio: 0.25,
      heightRatio: 0.08,
      signatureData: dummySigData,
      token: aliceToken
    })
  });
  assert.equal(aliceSigRes.status, 200);

  // Alice completes step 1
  const aliceCompleteRes = await fetch(`${baseUrl}/api/rooms/${roomId}/complete-step`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: aliceToken })
  });
  assert.equal(aliceCompleteRes.status, 200);
  const aliceCompleteData = await aliceCompleteRes.json();
  assert.equal(aliceCompleteData.allCompleted, false);
  assert.equal(aliceCompleteData.nextStep, 2);

  // 7. STEP 2: Bob (Active Turn) signs and hands off
  const aliceRecheckSession = await (await fetch(`${baseUrl}/api/rooms/${roomId}/signer-session?token=${aliceToken}`)).json();
  assert.equal(aliceRecheckSession.canSign, false);
  assert.equal(aliceRecheckSession.status, 'signed');

  const bobSession = await (await fetch(`${baseUrl}/api/rooms/${roomId}/signer-session?token=${bobToken}`)).json();
  assert.equal(bobSession.canSign, true);
  assert.equal(bobSession.myStep, 2);

  const bobSigRes = await fetch(`${baseUrl}/api/rooms/${roomId}/signatures`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      signerName: 'Bob Legal',
      signerTitle: 'General Counsel',
      page: 2,
      xRatio: 0.2,
      yRatio: 0.8,
      widthRatio: 0.25,
      heightRatio: 0.08,
      signatureData: dummySigData,
      token: bobToken
    })
  });
  assert.equal(bobSigRes.status, 200);

  // Bob completes step 2
  const bobCompleteRes = await fetch(`${baseUrl}/api/rooms/${roomId}/complete-step`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: bobToken })
  });
  assert.equal(bobCompleteRes.status, 200);
  const bobCompleteData = await bobCompleteRes.json();
  assert.equal(bobCompleteData.allCompleted, false);
  assert.equal(bobCompleteData.nextStep, 3);

  // 8. STEP 3: Charlie (Final Signer) signs and completes -> Auto-Seals!
  const charlieSessionFinal = await (await fetch(`${baseUrl}/api/rooms/${roomId}/signer-session?token=${charlieToken}`)).json();
  assert.equal(charlieSessionFinal.canSign, true);
  assert.equal(charlieSessionFinal.myStep, 3);

  const charlieSigRes = await fetch(`${baseUrl}/api/rooms/${roomId}/signatures`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      signerName: 'Charlie Finance',
      signerTitle: 'CFO',
      page: 3,
      xRatio: 0.2,
      yRatio: 0.8,
      widthRatio: 0.25,
      heightRatio: 0.08,
      signatureData: dummySigData,
      token: charlieToken
    })
  });
  assert.equal(charlieSigRes.status, 200);

  // Charlie completes final step -> triggers auto-finalize and seals document!
  const charlieCompleteRes = await fetch(`${baseUrl}/api/rooms/${roomId}/complete-step`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: charlieToken })
  });
  assert.equal(charlieCompleteRes.status, 200);
  const charlieCompleteData = await charlieCompleteRes.json();
  assert.equal(charlieCompleteData.allCompleted, true);
  assert.ok(charlieCompleteData.downloadUrl);

  // Verify room is sealed and downloadable
  const finalizedRoomRes = await fetch(`${baseUrl}/api/rooms/${roomId}?key=${adminKey}`);
  const finalizedRoomData = await finalizedRoomRes.json();
  assert.equal(finalizedRoomData.isFinalized, true);

  const downloadRes = await fetch(`${baseUrl}/api/rooms/${roomId}/download`);
  assert.equal(downloadRes.status, 200);
  assert.equal(downloadRes.headers.get('content-type'), 'application/pdf');

  // Cleanup room directory
  const roomDir = path.join(UPLOADS_DIR, roomId);
  if (fs.existsSync(roomDir)) fs.rmSync(roomDir, { recursive: true, force: true });
  RoomModel.delete(roomId);
});

test('Browser Test 8: Mobile Viewport Placement Action Bar & Option A Streamlined Toolbar (v1.1.6)', async () => {
  // 1. Check Direct Self-Sign HTML & responsive structure
  const selfSignRes = await fetch(`${baseUrl}/self-sign`);
  assert.equal(selfSignRes.status, 200);
  const selfSignHtml = await selfSignRes.text();

  assert.ok(selfSignHtml.includes('id="signerActionBar"'), 'Self-Sign must have signerActionBar');
  assert.ok(selfSignHtml.includes('id="btnConfirmPlacement"'), 'Self-Sign must have btnConfirmPlacement');
  assert.ok(selfSignHtml.includes('id="btnCancelPlacement"'), 'Self-Sign must have btnCancelPlacement');
  assert.ok(selfSignHtml.includes('id="scaleControls"'), 'Self-Sign must have scaleControls');
  assert.ok(selfSignHtml.includes('id="placementGuideText"'), 'Self-Sign must have placementGuideText');
  assert.ok(selfSignHtml.includes('desktop-text-inline') && selfSignHtml.includes('mobile-text-inline'), 'Self-Sign must contain responsive inline text spans');
  assert.ok(selfSignHtml.includes('/css/viewer.css?v=1.2.0'), 'Self-Sign must include versioned viewer.css query parameter');
  assert.ok(selfSignHtml.includes('/js/selfSign.js?v=1.2.0'), 'Self-Sign must include versioned selfSign.js query parameter');

  // 2. Check Signer View HTML & responsive structure
  // Create a dummy room to fetch /sign/:id
  const testRoomId = `test_room_mob_${Date.now()}`;
  const roomDir = path.join(UPLOADS_DIR, testRoomId);
  if (!fs.existsSync(roomDir)) fs.mkdirSync(roomDir, { recursive: true });
  const dummyPdf = await (await PDFDocument.create()).save();
  const sourcePath = path.join(roomDir, 'source.pdf');
  fs.writeFileSync(sourcePath, dummyPdf);

  const room = RoomModel.create({
    id: testRoomId,
    title: 'Mobile Toolbar Test Room',
    originalFilename: 'mobile_test.pdf',
    filePath: sourcePath,
    targetPage: 1,
    totalPages: 2,
    adminKey: 'adm_mobile_key_123',
    createdAt: new Date().toISOString()
  });

  const signRes = await fetch(`${baseUrl}/sign/${room.id}`);
  assert.equal(signRes.status, 200);
  const signHtml = await signRes.text();

  assert.ok(signHtml.includes('id="signerActionBar"'), 'Signer view must have signerActionBar');
  assert.ok(signHtml.includes('id="btnConfirmPlacement"'), 'Signer view must have btnConfirmPlacement');
  assert.ok(signHtml.includes('id="btnCancelPlacement"'), 'Signer view must have btnCancelPlacement');
  assert.ok(signHtml.includes('id="scaleControls"'), 'Signer view must have scaleControls');
  assert.ok(signHtml.includes('id="placementGuideText"'), 'Signer view must have placementGuideText');
  assert.ok(signHtml.includes('✓ Lock Signature'), 'Signer view must contain concise mobile lock label');
  assert.ok(signHtml.includes('/css/viewer.css?v=1.2.0'), 'Signer view must include versioned viewer.css query parameter');
  assert.ok(signHtml.includes('/js/viewer.js?v=1.2.0'), 'Signer view must include versioned viewer.js query parameter');

  // Clean up test room
  if (fs.existsSync(roomDir)) fs.rmSync(roomDir, { recursive: true, force: true });
  RoomModel.delete(room.id);

  // 3. Verify CSS Mobile Viewport Rules in viewer.css
  const viewerCssRes = await fetch(`${baseUrl}/css/viewer.css`);
  assert.equal(viewerCssRes.status, 200);
  const viewerCss = await viewerCssRes.text();

  assert.ok(viewerCss.includes('#placementGuideText'), 'viewer.css must have #placementGuideText selector');
  assert.ok(viewerCss.includes('display: none !important'), 'viewer.css must hide guide text on mobile to reclaim horizontal space');
  assert.ok(viewerCss.includes('.signer-action-bar'), 'viewer.css must style signer-action-bar');
  assert.ok(viewerCss.includes('max-width: calc(100vw - 0.75rem)'), 'viewer.css must constrain action bar within mobile viewport bounds');
  assert.ok(viewerCss.includes('.viewer-zoom-hud'), 'viewer.css must style viewer-zoom-hud');
  assert.ok(viewerCss.includes('bottom: 4.6rem'), 'viewer.css must reposition mobile Zoom HUD above the action bar');
});

test('Browser Test 9: Direct Self-Sign Locked Placement Hardening & Option A Clean Ink Verification', async () => {
  // 1. Check viewer.css universal image containment
  const viewerCssRes = await fetch(`${baseUrl}/css/viewer.css`);
  assert.equal(viewerCssRes.status, 200);
  const viewerCss = await viewerCssRes.text();

  assert.ok(viewerCss.includes('.active-signature-img'), 'viewer.css must include .active-signature-img containment');
  assert.ok(viewerCss.includes('.existing-signature-img'), 'viewer.css must include .existing-signature-img containment');
  assert.ok(viewerCss.includes('.existing-signature-chip img'), 'viewer.css must contain .existing-signature-chip img selector');
  assert.ok(viewerCss.includes('.active-placement-chip img'), 'viewer.css must contain .active-placement-chip img selector');

  // 2. Check selfSign.js implementation details
  const selfSignJsRes = await fetch(`${baseUrl}/js/selfSign.js`);
  assert.equal(selfSignJsRes.status, 200);
  const selfSignJs = await selfSignJsRes.text();

  assert.ok(selfSignJs.includes('function renderPlacedSignatures()'), 'selfSign.js must define renderPlacedSignatures');
  assert.ok(selfSignJs.includes('existing-signature-chip'), 'selfSign.js must render .existing-signature-chip');
  assert.ok(selfSignJs.includes('existing-signature-img'), 'selfSign.js must assign .existing-signature-img class');
  assert.ok(selfSignJs.includes('existing-signature-label'), 'selfSign.js must support .existing-signature-label');
  assert.ok(!selfSignJs.includes('removeBtn.className = \'chip-cancel-btn\''), 'selfSign.js must not attach chip-cancel-btn to locked signatures');
});

test('Browser Test 10: In-Modal 3-Step Password Recovery Wizard & Accessibility Verification (v1.2.0)', async () => {
  // 1. Check index.html DOM structure & accessibility attributes
  const indexHtmlRes = await fetch(`${baseUrl}/index.html`);
  assert.equal(indexHtmlRes.status, 200);
  const indexHtml = await indexHtmlRes.text();

  assert.ok(indexHtml.includes('id="btnOpenForgot"'), 'index.html must include #btnOpenForgot trigger link');
  assert.ok(indexHtml.includes('Forgot password?'), 'index.html must display "Forgot password?" text');
  assert.ok(indexHtml.includes('id="authModalMainView"'), 'index.html must containerize #authModalMainView');
  assert.ok(indexHtml.includes('id="forgotStep1"'), 'index.html must include #forgotStep1');
  assert.ok(indexHtml.includes('id="forgotStep2"'), 'index.html must include #forgotStep2');
  assert.ok(indexHtml.includes('id="forgotStep3"'), 'index.html must include #forgotStep3');
  assert.ok(indexHtml.includes('id="forgotEmail"'), 'index.html must include #forgotEmail');
  assert.ok(indexHtml.includes('id="forgotOtpCode"'), 'index.html must include #forgotOtpCode');
  assert.ok(indexHtml.includes('inputmode="numeric"'), 'index.html must enforce numeric inputmode on OTP');
  assert.ok(indexHtml.includes('autocomplete="one-time-code"'), 'index.html must support one-time-code autocomplete');
  assert.ok(indexHtml.includes('id="forgotNewPassword"'), 'index.html must include #forgotNewPassword');
  assert.ok(indexHtml.includes('id="forgotConfirmPassword"'), 'index.html must include #forgotConfirmPassword');
  assert.ok(indexHtml.includes('id="forgotPasswordMatchText"'), 'index.html must include #forgotPasswordMatchText');
  assert.ok(indexHtml.includes('id="forgotResendCountdown"'), 'index.html must include #forgotResendCountdown');
  assert.ok(indexHtml.includes('role="alert" aria-live="polite"'), 'index.html error banners must be accessible (WCAG 2.1 AA)');

  // 2. Check style.css wizard & responsive styles
  const styleCssRes = await fetch(`${baseUrl}/css/style.css`);
  assert.equal(styleCssRes.status, 200);
  const styleCss = await styleCssRes.text();

  assert.ok(styleCss.includes('.auth-link-btn'), 'style.css must style .auth-link-btn');
  assert.ok(styleCss.includes('.otp-input-large'), 'style.css must style .otp-input-large');
  assert.ok(styleCss.includes('.countdown-container'), 'style.css must style .countdown-container');
  assert.ok(styleCss.includes('.password-match-hint'), 'style.css must style .password-match-hint');
  assert.ok(styleCss.includes('.input-eye-btn'), 'style.css must style .input-eye-btn');
  assert.ok(styleCss.includes('.btn-link-action'), 'style.css must style .btn-link-action');

  // 3. Check host.js state machine & auto-login logic
  const hostJsRes = await fetch(`${baseUrl}/js/host.js`);
  assert.equal(hostJsRes.status, 200);
  const hostJs = await hostJsRes.text();

  assert.ok(hostJs.includes('function setAuthModalState('), 'host.js must define setAuthModalState');
  assert.ok(hostJs.includes('function startForgotCooldownTimer('), 'host.js must define startForgotCooldownTimer');
  assert.ok(hostJs.includes('function updatePasswordMatchFeedback('), 'host.js must define updatePasswordMatchFeedback');
  assert.ok(hostJs.includes('POST /api/auth/forgot-password') || hostJs.includes("'/api/auth/forgot-password'"), 'host.js must call forgot-password endpoint');
  assert.ok(hostJs.includes('POST /api/auth/reset-password') || hostJs.includes("'/api/auth/reset-password'"), 'host.js must call reset-password endpoint');
  assert.ok(hostJs.includes('Password reset successfully! Welcome back'), 'host.js must display auto-login welcome toast');
});





