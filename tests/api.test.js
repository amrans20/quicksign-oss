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

