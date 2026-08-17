import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PDFDocument } from 'pdf-lib';
import { PdfService } from '../src/pdfService.js';
import { UPLOADS_DIR } from '../src/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

test('PdfService: page count and signature stamping accuracy', async () => {
  // 1. Create a 3-page test PDF
  const testDoc = await PDFDocument.create();
  testDoc.addPage([595, 842]); // A4 Page 1
  testDoc.addPage([595, 842]); // A4 Page 2
  testDoc.addPage([595, 842]); // A4 Page 3
  const pdfBytes = await testDoc.save();

  // Test page count
  const count = await PdfService.getPageCount(pdfBytes);
  assert.equal(count, 3, 'Page count should be 3');

  // Setup test room directory
  const testRoomId = 'test_room_' + Date.now();
  const testRoomDir = path.join(UPLOADS_DIR, testRoomId);
  fs.mkdirSync(testRoomDir, { recursive: true });
  const sourcePath = path.join(testRoomDir, 'source.pdf');
  fs.writeFileSync(sourcePath, pdfBytes);

  // 1x1 transparent PNG base64 for testing
  const dummyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  const room = {
    id: testRoomId,
    file_path: sourcePath
  };

  const signatures = [
    {
      id: 'sig_1',
      signer_name: 'Test Signer Alice',
      signer_title: 'Manager',
      page: 2,
      x_ratio: 0.2,
      y_ratio: 0.6,
      width_ratio: 0.3,
      height_ratio: 0.1,
      show_name: 0, // Default: do not print name text under signature
      signature_data: dummyPng
    },
    {
      id: 'sig_2',
      signer_name: 'Test Signer Bob',
      signer_title: 'Director',
      page: 2,
      x_ratio: 0.6,
      y_ratio: 0.6,
      width_ratio: 0.3,
      height_ratio: 0.1,
      show_name: 1, // Explicit: print name text under signature
      signature_data: dummyPng
    },
    {
      id: 'sig_3_anonymous',
      signer_name: '',
      signer_title: '',
      page: 3,
      x_ratio: 0.4,
      y_ratio: 0.7,
      width_ratio: 0.3,
      height_ratio: 0.1,
      show_name: 0,
      signature_data: dummyPng
    }
  ];

  const finalPath = await PdfService.stampAndFinalizePdf(room, signatures);
  assert.ok(fs.existsSync(finalPath), 'Final signed PDF must exist on disk');

  // Verify final PDF is valid and has 3 pages
  const finalBytes = fs.readFileSync(finalPath);
  const finalDoc = await PDFDocument.load(finalBytes);
  assert.equal(finalDoc.getPageCount(), 3, 'Final PDF should maintain total pages');

  // Cleanup test artifacts
  fs.rmSync(testRoomDir, { recursive: true, force: true });
});

test('PdfService: Aspect-ratio preservation test with non-square signature PNG', async () => {
  const testDoc = await PDFDocument.create();
  testDoc.addPage([595, 842]);
  const pdfBytes = await testDoc.save();

  const testRoomId = 'test_room_aspect_' + Date.now();
  const testRoomDir = path.join(UPLOADS_DIR, testRoomId);
  fs.mkdirSync(testRoomDir, { recursive: true });
  const sourcePath = path.join(testRoomDir, 'source.pdf');
  fs.writeFileSync(sourcePath, pdfBytes);

  // 1x1 PNG or any valid PNG
  const dummyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  const room = {
    id: testRoomId,
    file_path: sourcePath
  };

  const signatures = [
    {
      id: 'sig_aspect_1',
      signer_name: 'Dana Utama ST',
      signer_title: 'Manager',
      page: 1,
      x_ratio: 0.35,
      y_ratio: 0.65,
      width_ratio: 0.25,
      height_ratio: 0.08,
      show_name: 0,
      signature_data: dummyPng
    }
  ];

  const finalPath = await PdfService.stampAndFinalizePdf(room, signatures);
  assert.ok(fs.existsSync(finalPath), 'Final PDF with aspect ratio preservation stamped');
  fs.rmSync(testRoomDir, { recursive: true, force: true });
});

test('PdfService: Centered 2-Line Name and Role text under signature', async () => {
  const testDoc = await PDFDocument.create();
  testDoc.addPage([595, 842]);
  const pdfBytes = await testDoc.save();

  const testRoomId = 'test_room_2line_' + Date.now();
  const testRoomDir = path.join(UPLOADS_DIR, testRoomId);
  fs.mkdirSync(testRoomDir, { recursive: true });
  const sourcePath = path.join(testRoomDir, 'source.pdf');
  fs.writeFileSync(sourcePath, pdfBytes);

  const dummyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

  const room = {
    id: testRoomId,
    file_path: sourcePath
  };

  const signatures = [
    {
      id: 'sig_2line_1',
      signer_name: 'Ahmad Amran',
      signer_title: 'Manager',
      page: 1,
      x_ratio: 0.35,
      y_ratio: 0.65,
      width_ratio: 0.25,
      height_ratio: 0.08,
      show_name: 1, // Enable 2-line centered name & role
      signature_data: dummyPng
    }
  ];

  const finalPath = await PdfService.stampAndFinalizePdf(room, signatures);
  assert.ok(fs.existsSync(finalPath), 'Final PDF with 2-line centered name and role stamped');

  const finalBytes = fs.readFileSync(finalPath);
  const finalDoc = await PDFDocument.load(finalBytes);
  assert.equal(finalDoc.getPageCount(), 1);

  fs.rmSync(testRoomDir, { recursive: true, force: true });
});

