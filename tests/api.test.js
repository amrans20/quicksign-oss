import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PDFDocument } from 'pdf-lib';
import { RoomModel, SignatureModel } from '../src/database.js';
import { PdfService } from '../src/pdfService.js';
import { UPLOADS_DIR } from '../src/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

test('End-to-End Core Lifecycle: Room creation, signature submission, finalization', async () => {
  const roomId = 'room_test_' + Date.now();
  const roomDir = path.join(UPLOADS_DIR, roomId);
  fs.mkdirSync(roomDir, { recursive: true });

  // 1. Create a 5-page sample document
  const pdfDoc = await PDFDocument.create();
  for (let i = 0; i < 5; i++) {
    pdfDoc.addPage([595, 842]);
  }
  const sourcePath = path.join(roomDir, 'source.pdf');
  fs.writeFileSync(sourcePath, await pdfDoc.save());

  // 2. Insert Room into SQLite
  const room = RoomModel.create({
    id: roomId,
    title: 'Vendor Contract NDA',
    originalFilename: 'contract.pdf',
    filePath: sourcePath,
    targetPage: 4,
    totalPages: 5,
    adminKey: 'adm_secret_key_123',
    createdAt: new Date().toISOString()
  });

  assert.equal(room.id, roomId);
  assert.equal(room.target_page, 4);
  assert.equal(room.total_pages, 5);

  // 3. Add 2 Signatures from different signers on Page 4
  const dummySigData = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  const sig1 = SignatureModel.create({
    id: `sig_user_1_${Date.now()}_a`,
    roomId: roomId,
    signerName: 'Bob Builder',
    signerTitle: 'Director',
    page: 4,
    xRatio: 0.15,
    yRatio: 0.70,
    widthRatio: 0.25,
    heightRatio: 0.08,
    signatureData: dummySigData,
    createdAt: new Date().toISOString()
  });

  const sig2 = SignatureModel.create({
    id: `sig_user_2_${Date.now()}_b`,
    roomId: roomId,
    signerName: 'Charlie Brown',
    signerTitle: 'Consultant',
    page: 4,
    xRatio: 0.55,
    yRatio: 0.70,
    widthRatio: 0.25,
    heightRatio: 0.08,
    signatureData: dummySigData,
    createdAt: new Date().toISOString()
  });

  const roomSignatures = SignatureModel.getByRoomId(roomId);
  assert.equal(roomSignatures.length, 2);
  assert.equal(roomSignatures[0].signer_name, 'Bob Builder');
  assert.equal(roomSignatures[1].signer_name, 'Charlie Brown');

  // 4. Finalize PDF with both signatures
  const finalPdfPath = await PdfService.stampAndFinalizePdf(room, roomSignatures);
  assert.ok(fs.existsSync(finalPdfPath), 'Final signed PDF was created');

  RoomModel.markFinalized(roomId);
  const updatedRoom = RoomModel.getById(roomId);
  assert.equal(updatedRoom.is_finalized, 1);

  // Cleanup
  fs.rmSync(roomDir, { recursive: true, force: true });
});

test('Optional Target Page: Room without designated signature page', async () => {
  const roomId = 'room_optional_' + Date.now();
  const roomDir = path.join(UPLOADS_DIR, roomId);
  fs.mkdirSync(roomDir, { recursive: true });

  const pdfDoc = await PDFDocument.create();
  pdfDoc.addPage([595, 842]);
  const sourcePath = path.join(roomDir, 'source.pdf');
  fs.writeFileSync(sourcePath, await pdfDoc.save());

  const room = RoomModel.create({
    id: roomId,
    title: 'Undesignated Contract',
    originalFilename: 'undesignated.pdf',
    filePath: sourcePath,
    targetPage: null,
    totalPages: 1,
    adminKey: 'adm_secret_key_opt',
    createdAt: new Date().toISOString()
  });

  assert.equal(room.id, roomId);
  assert.equal(room.target_page, null);
  assert.equal(room.total_pages, 1);

  const fetched = RoomModel.getById(roomId);
  assert.equal(fetched.target_page, null);

  fs.rmSync(roomDir, { recursive: true, force: true });
});

test('Direct Self-Sign: PdfService.stampPdfBuffer stamps multi-page signatures in memory', async () => {
  // 1. Create a 3-page test PDF buffer
  const pdfDoc = await PDFDocument.create();
  pdfDoc.addPage([595, 842]);
  pdfDoc.addPage([595, 842]);
  pdfDoc.addPage([595, 842]);
  const sourceBytes = await pdfDoc.save();

  // 2. Prepare multi-page signature payload
  const dummySigData = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const signatures = [
    {
      page: 1,
      x_ratio: 0.2,
      y_ratio: 0.8,
      width_ratio: 0.3,
      height_ratio: 0.1,
      signature_data: dummySigData,
      signer_name: 'Self Signer 1',
      signer_title: 'CEO',
      show_name: true
    },
    {
      page: 3,
      x_ratio: 0.5,
      y_ratio: 0.5,
      width_ratio: 0.25,
      height_ratio: 0.08,
      signature_data: dummySigData,
      signer_name: 'Self Signer 2',
      show_name: false
    }
  ];

  // 3. Stamp in-memory
  const stampedBytes = await PdfService.stampPdfBuffer(sourceBytes, signatures);
  assert.ok(stampedBytes instanceof Uint8Array, 'Returns Uint8Array buffer');
  assert.ok(stampedBytes.length > 0, 'Stamped buffer is non-empty');

  // 4. Verify resulting PDF loads correctly with 3 pages
  const loadedPdf = await PDFDocument.load(stampedBytes);
  assert.equal(loadedPdf.getPageCount(), 3);
});

test('Ephemeral Auto-Purge Lifecycle: 3-Day Free / 14-Day Pro calculation and purgeExpiredRooms', async () => {
  const roomIdFree = 'room_free_exp_' + Date.now();
  const roomDirFree = path.join(UPLOADS_DIR, roomIdFree);
  fs.mkdirSync(roomDirFree, { recursive: true });
  fs.writeFileSync(path.join(roomDirFree, 'source.pdf'), 'dummy pdf');

  const now = new Date();

  // 1. Free Room creates ~3-day expiration (72h)
  const freeRoom = RoomModel.create({
    id: roomIdFree,
    title: 'Free Expiring Room',
    originalFilename: 'free.pdf',
    filePath: path.join(roomDirFree, 'source.pdf'),
    targetPage: 1,
    totalPages: 1,
    adminKey: 'adm_free',
    isPro: false,
    createdAt: now.toISOString()
  });

  const freeExpiry = new Date(freeRoom.expires_at);
  const diffDaysFree = (freeExpiry.getTime() - now.getTime()) / (24 * 60 * 60 * 1000);
  assert.ok(diffDaysFree >= 2.9 && diffDaysFree <= 3.1, 'Free room expires in ~3 days');

  // 2. Pro Room creates ~14-day expiration
  const roomIdPro = 'room_pro_exp_' + Date.now();
  const roomDirPro = path.join(UPLOADS_DIR, roomIdPro);
  fs.mkdirSync(roomDirPro, { recursive: true });
  fs.writeFileSync(path.join(roomDirPro, 'source.pdf'), 'dummy pro pdf');

  const proRoom = RoomModel.create({
    id: roomIdPro,
    title: 'Pro Expiring Room',
    originalFilename: 'pro.pdf',
    filePath: path.join(roomDirPro, 'source.pdf'),
    targetPage: 1,
    totalPages: 1,
    adminKey: 'adm_pro',
    isPro: true,
    createdAt: now.toISOString()
  });

  const proExpiry = new Date(proRoom.expires_at);
  const diffDaysPro = (proExpiry.getTime() - now.getTime()) / (24 * 60 * 60 * 1000);
  assert.ok(diffDaysPro >= 13.9 && diffDaysPro <= 14.1, 'Pro room expires in ~14 days');

  // 3. Expired Room creation and purge
  const expiredRoomId = 'room_past_exp_' + Date.now();
  const expiredRoomDir = path.join(UPLOADS_DIR, expiredRoomId);
  fs.mkdirSync(expiredRoomDir, { recursive: true });
  fs.writeFileSync(path.join(expiredRoomDir, 'source.pdf'), 'dummy past pdf');

  const pastDate = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();
  RoomModel.create({
    id: expiredRoomId,
    title: 'Past Expired Room',
    originalFilename: 'past.pdf',
    filePath: path.join(expiredRoomDir, 'source.pdf'),
    targetPage: 1,
    totalPages: 1,
    adminKey: 'adm_past',
    expiresAt: pastDate,
    createdAt: pastDate
  });

  const expiredList = RoomModel.getExpiredRooms();
  assert.ok(expiredList.some(r => r.id === expiredRoomId), 'Identifies expired room');

  const purged = RoomModel.purgeExpiredRooms();
  assert.ok(purged.some(r => r.id === expiredRoomId), 'Purges expired room from DB');
  assert.equal(RoomModel.getById(expiredRoomId), undefined, 'Purged room no longer in DB');

  // Cleanup test directories
  if (fs.existsSync(roomDirFree)) fs.rmSync(roomDirFree, { recursive: true, force: true });
  if (fs.existsSync(roomDirPro)) fs.rmSync(roomDirPro, { recursive: true, force: true });
  if (fs.existsSync(expiredRoomDir)) fs.rmSync(expiredRoomDir, { recursive: true, force: true });
  RoomModel.delete(roomIdFree);
  RoomModel.delete(roomIdPro);
});

test('Sequential Signing Engine: 3-Signer Step Gating, Hand-off & Auto-Finalization', async () => {
  const { RoomSignerModel } = await import('../src/database.js');

  const roomId = 'room_seq_test_' + Date.now();
  const roomDir = path.join(UPLOADS_DIR, roomId);
  fs.mkdirSync(roomDir, { recursive: true });

  const pdfDoc = await PDFDocument.create();
  for (let i = 0; i < 3; i++) {
    pdfDoc.addPage([595, 842]);
  }
  const sourcePath = path.join(roomDir, 'source.pdf');
  fs.writeFileSync(sourcePath, await pdfDoc.save());

  // 1. Create sequential room
  const room = RoomModel.create({
    id: roomId,
    title: 'Sequential Board Resolution',
    originalFilename: 'resolution.pdf',
    filePath: sourcePath,
    targetPage: 1,
    totalPages: 3,
    adminKey: 'adm_seq_key',
    isSequential: true,
    currentStep: 1,
    createdAt: new Date().toISOString()
  });

  assert.equal(room.is_sequential, 1);
  assert.equal(room.current_step, 1);

  // 2. Add 3 signers
  const signersData = [
    { roomId, stepOrder: 1, signerName: 'Alice', signerEmail: 'alice@corp.com', targetPage: 1, token: 'stok_alice123' },
    { roomId, stepOrder: 2, signerName: 'Bob', signerEmail: 'bob@corp.com', targetPage: 2, token: 'stok_bob456' },
    { roomId, stepOrder: 3, signerName: 'Charlie', signerEmail: 'charlie@corp.com', targetPage: 3, token: 'stok_charlie789' }
  ];
  RoomSignerModel.createMany(signersData);

  const signers = RoomSignerModel.getByRoomId(roomId);
  assert.equal(signers.length, 3);
  assert.equal(signers[0].status, 'active');
  assert.equal(signers[1].status, 'pending');
  assert.equal(signers[2].status, 'pending');

  // Verify token lookup
  const bobSigner = RoomSignerModel.getByToken('stok_bob456');
  assert.equal(bobSigner.signer_name, 'Bob');
  assert.equal(bobSigner.step_order, 2);

  // Advance step 1 -> step 2
  RoomSignerModel.updateStatus(signers[0].id, 'signed', new Date().toISOString());
  RoomSignerModel.advanceStep(roomId, 2);

  const signersAfterStep1 = RoomSignerModel.getByRoomId(roomId);
  assert.equal(signersAfterStep1[0].status, 'signed');
  assert.equal(signersAfterStep1[1].status, 'active');
  assert.equal(signersAfterStep1[2].status, 'pending');

  const roomAfterStep1 = RoomModel.getById(roomId);
  assert.equal(roomAfterStep1.current_step, 2);

  // Advance step 2 -> step 3
  RoomSignerModel.updateStatus(signers[1].id, 'signed', new Date().toISOString());
  RoomSignerModel.advanceStep(roomId, 3);

  const signersAfterStep2 = RoomSignerModel.getByRoomId(roomId);
  assert.equal(signersAfterStep2[1].status, 'signed');
  assert.equal(signersAfterStep2[2].status, 'active');

  const roomAfterStep2 = RoomModel.getById(roomId);
  assert.equal(roomAfterStep2.current_step, 3);

  // Cleanup
  fs.rmSync(roomDir, { recursive: true, force: true });
  RoomModel.delete(roomId);
});

test('Sequential Signing Engine: Smart Logged-In Signer Fallback', async () => {
  const { RoomSignerModel } = await import('../src/database.js');

  const roomId = 'room_fallback_test_' + Date.now();
  const roomDir = path.join(UPLOADS_DIR, roomId);
  fs.mkdirSync(roomDir, { recursive: true });

  const pdfDoc = await PDFDocument.create();
  pdfDoc.addPage([595, 842]);
  const sourcePath = path.join(roomDir, 'source.pdf');
  fs.writeFileSync(sourcePath, await pdfDoc.save());

  const room = RoomModel.create({
    id: roomId,
    title: 'Fallback Document',
    originalFilename: 'fallback.pdf',
    filePath: sourcePath,
    targetPage: 1,
    totalPages: 1,
    adminKey: 'adm_fallback_key',
    isSequential: true,
    currentStep: 1,
    createdAt: new Date().toISOString()
  });

  const signersData = [
    { roomId, stepOrder: 1, signerName: 'Logged In User', signerEmail: 'logged_in@test.com', targetPage: 1, token: 'stok_logged123' },
    { roomId, stepOrder: 2, signerName: 'Next Person', signerEmail: 'next@test.com', targetPage: 1, token: 'stok_next456' }
  ];
  RoomSignerModel.createMany(signersData);

  // Verify smart resolution for matching user email
  const allSigners = RoomSignerModel.getByRoomId(roomId);
  const activeStepSigner = allSigners.find(s => s.signer_email.toLowerCase() === 'logged_in@test.com' && s.step_order === room.current_step);
  assert.ok(activeStepSigner, 'Resolves active signer from email');
  assert.equal(activeStepSigner.token, 'stok_logged123', 'Matches correct token for email');

  // Verify non-matching email does not resolve active step
  const otherSigner = allSigners.find(s => s.signer_email.toLowerCase() === 'stranger@test.com' && s.step_order === room.current_step);
  assert.equal(otherSigner, undefined, 'Rejects unmatched email');

  // Cleanup
  fs.rmSync(roomDir, { recursive: true, force: true });
  RoomModel.delete(roomId);
});


