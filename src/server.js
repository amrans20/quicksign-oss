import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import { PORT, UPLOADS_DIR, getPublicBaseUrl } from './config.js';
import { RoomModel, SignatureModel } from './database.js';
import { PdfService } from './pdfService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, 'public');

const app = express();

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Static frontend assets
app.use(express.static(PUBLIC_DIR));

// Configure multer storage for uploaded PDFs
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const roomId = 'room_' + uuidv4().replace(/-/g, '').slice(0, 12);
    const roomDir = path.join(UPLOADS_DIR, roomId);
    fs.mkdirSync(roomDir, { recursive: true });
    req.roomId = roomId;
    cb(null, roomDir);
  },
  filename: (req, file, cb) => {
    cb(null, 'source.pdf');
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB max PDF
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are supported.'));
    }
  }
});

// API Routes

/**
 * Public config endpoint for client base URL discovery
 */
app.get('/api/config', (req, res) => {
  const baseUrl = getPublicBaseUrl(req);
  res.json({ baseUrl, port: PORT });
});

/**
 * Create a new signing room with uploaded PDF
 */
app.post('/api/rooms', upload.single('pdf'), async (req, res) => {
  const startTime = Date.now();
  console.log(`\n[${new Date().toISOString()}] [QuickSign API] 📥 Received POST /api/rooms request from ${req.ip}`);

  try {
    if (!req.file) {
      console.warn(`[QuickSign API] ⚠️ Room creation rejected: No PDF file attached`);
      return res.status(400).json({ error: 'PDF file is required' });
    }

    const roomId = req.roomId;
    const filePath = req.file.path;
    const fileSizeMB = (req.file.size / (1024 * 1024)).toFixed(2);
    console.log(`[QuickSign API] 📄 File uploaded: "${req.file.originalname}" (${fileSizeMB} MB) -> ${filePath}`);

    console.log(`[QuickSign API] 🔍 Parsing PDF vectors with pdf-lib to count pages...`);
    const fileBytes = fs.readFileSync(filePath);
    const totalPages = await PdfService.getPageCount(fileBytes);
    console.log(`[QuickSign API] 📑 Total pages detected: ${totalPages}`);

    const title = req.body.title || req.file.originalname.replace(/\.pdf$/i, '');
    let targetPage = parseInt(req.body.targetPage, 10);
    if (isNaN(targetPage) || targetPage < 1 || targetPage > totalPages) {
      console.log(`[QuickSign API] ℹ️ Target page input "${req.body.targetPage}" adjusted to ${totalPages}`);
      targetPage = totalPages;
    } else {
      console.log(`[QuickSign API] 🎯 Designated signature target page: Page ${targetPage}`);
    }

    const adminKey = 'adm_' + uuidv4().replace(/-/g, '').slice(0, 16);
    const createdAt = new Date().toISOString();

    const room = RoomModel.create({
      id: roomId,
      title,
      originalFilename: req.file.originalname,
      filePath,
      targetPage,
      totalPages,
      adminKey,
      createdAt
    });

    const baseUrl = getPublicBaseUrl(req);
    const elapsed = Date.now() - startTime;
    console.log(`[QuickSign API] ✅ Room created successfully: ID=${room.id}, Title="${room.title}" (${elapsed}ms)`);
    console.log(`[QuickSign API] 🔗 Share URL: ${baseUrl}/sign/${room.id}`);
    console.log(`[QuickSign API] 🔑 Manage URL: ${baseUrl}/manage/${room.id}?key=${room.admin_key}`);

    res.json({
      success: true,
      roomId: room.id,
      title: room.title,
      targetPage: room.target_page,
      totalPages: room.total_pages,
      adminKey: room.admin_key,
      shareUrl: `${baseUrl}/sign/${room.id}`,
      manageUrl: `${baseUrl}/manage/${room.id}?key=${room.admin_key}`
    });
  } catch (err) {
    console.error(`[QuickSign API] ❌ Room creation error:`, err);
    res.status(500).json({ error: err.message || 'Failed to create signing room' });
  }
});

/**
 * Get room metadata and submitted signatures
 */
app.get('/api/rooms/:id', (req, res) => {
  const room = RoomModel.getById(req.params.id);
  if (!room) {
    return res.status(404).json({ error: 'Signing room not found' });
  }

  const signatures = SignatureModel.getByRoomId(room.id);
  const baseUrl = getPublicBaseUrl(req);

  res.json({
    id: room.id,
    title: room.title,
    originalFilename: room.original_filename,
    targetPage: room.target_page,
    totalPages: room.total_pages,
    isFinalized: Boolean(room.is_finalized),
    createdAt: room.created_at,
    signatures: signatures.map(s => ({
      id: s.id,
      signerName: s.signer_name || 'Signer',
      signerTitle: s.signer_title || '',
      page: s.page,
      xRatio: s.x_ratio,
      yRatio: s.y_ratio,
      widthRatio: s.width_ratio,
      heightRatio: s.height_ratio,
      showName: Boolean(s.show_name),
      signatureData: s.signature_data,
      createdAt: s.created_at
    })),
    shareUrl: `${baseUrl}/sign/${room.id}`,
    downloadUrl: room.is_finalized ? `${baseUrl}/api/rooms/${room.id}/download` : null
  });
});

/**
 * Submit a signature for a room
 */
app.post('/api/rooms/:id/signatures', (req, res) => {
  const room = RoomModel.getById(req.params.id);
  if (!room) {
    console.warn(`[QuickSign API] ⚠️ Signature rejected: Room ${req.params.id} not found`);
    return res.status(404).json({ error: 'Signing room not found' });
  }

  if (room.is_finalized) {
    console.warn(`[QuickSign API] ⚠️ Signature rejected: Room ${room.id} is already finalized`);
    return res.status(400).json({ error: 'This document has already been finalized and sealed.' });
  }

  const { signerName, signerTitle, page, xRatio, yRatio, widthRatio, heightRatio, signatureData, showName } = req.body;

  if (!signatureData || page === undefined || xRatio === undefined || yRatio === undefined) {
    console.warn(`[QuickSign API] ⚠️ Signature rejected: Missing required fields`, { signatureData: Boolean(signatureData), page, xRatio, yRatio });
    return res.status(400).json({ error: 'Missing required signature fields' });
  }

  const effectiveSignerName = (signerName || 'Signer').trim();
  const sigId = 'sig_' + uuidv4().replace(/-/g, '').slice(0, 10);
  const createdAt = new Date().toISOString();

  const newSig = SignatureModel.create({
    id: sigId,
    roomId: room.id,
    signerName: effectiveSignerName,
    signerTitle: (signerTitle || '').trim(),
    page: parseInt(page, 10) || 1,
    xRatio: Math.max(0, Math.min(1, parseFloat(xRatio))),
    yRatio: Math.max(0, Math.min(1, parseFloat(yRatio))),
    widthRatio: Math.max(0.05, Math.min(0.8, parseFloat(widthRatio || 0.25))),
    heightRatio: Math.max(0.02, Math.min(0.5, parseFloat(heightRatio || 0.1))),
    signatureData,
    showName: Boolean(showName),
    createdAt
  });

  console.log(`[QuickSign API] ✍️ New signature recorded: "${newSig.signer_name}" on Room ${room.id} (Page ${newSig.page}, x=${(newSig.x_ratio*100).toFixed(1)}%, y=${(newSig.y_ratio*100).toFixed(1)}%, printText=${Boolean(newSig.show_name)})`);

  res.json({
    success: true,
    signature: {
      id: newSig.id,
      signerName: newSig.signer_name,
      signerTitle: newSig.signer_title,
      page: newSig.page,
      xRatio: newSig.x_ratio,
      yRatio: newSig.y_ratio,
      widthRatio: newSig.width_ratio,
      heightRatio: newSig.height_ratio,
      showName: Boolean(newSig.show_name),
      createdAt: newSig.created_at
    }
  });
});

/**
 * Serve raw source PDF for client-side PDF.js rendering
 */
app.get('/api/rooms/:id/pdf', (req, res) => {
  const room = RoomModel.getById(req.params.id);
  if (!room || !fs.existsSync(room.file_path)) {
    console.warn(`[QuickSign API] ⚠️ PDF stream request: Room ${req.params.id} or file not found`);
    return res.status(404).json({ error: 'PDF file not found' });
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.sendFile(path.resolve(room.file_path));
});

/**
 * Finalize and seal the document with all signatures
 */
app.post('/api/rooms/:id/finalize', async (req, res) => {
  const room = RoomModel.getById(req.params.id);
  if (!room) {
    return res.status(404).json({ error: 'Signing room not found' });
  }

  const key = req.query.key || req.body.key;
  if (!key || key !== room.admin_key) {
    console.warn(`[QuickSign API] ⛔ Unauthorized finalize attempt on Room ${room.id}`);
    return res.status(403).json({ error: 'Unauthorized: Invalid admin key' });
  }

  try {
    console.log(`[QuickSign API] 🔒 Finalizing and sealing Room ${room.id}...`);
    const signatures = SignatureModel.getByRoomId(room.id);
    console.log(`[QuickSign API] 🔢 Stamping ${signatures.length} signature(s) into PDF...`);
    const finalFilePath = await PdfService.stampAndFinalizePdf(room, signatures);
    RoomModel.markFinalized(room.id);

    const baseUrl = getPublicBaseUrl(req);
    console.log(`[QuickSign API] ✅ PDF sealed successfully: ${finalFilePath}`);
    res.json({
      success: true,
      downloadUrl: `${baseUrl}/api/rooms/${room.id}/download`
    });
  } catch (err) {
    console.error('[QuickSign API] ❌ Finalize error:', err);
    res.status(500).json({ error: 'Failed to seal PDF document' });
  }
});

/**
 * Download final sealed signed PDF
 */
app.get('/api/rooms/:id/download', (req, res) => {
  const room = RoomModel.getById(req.params.id);
  if (!room) {
    return res.status(404).json({ error: 'Signing room not found' });
  }

  const roomDir = path.dirname(room.file_path);
  const finalFilePath = path.join(roomDir, 'final_signed.pdf');

  if (!fs.existsSync(finalFilePath)) {
    return res.status(404).json({ error: 'Finalized PDF not yet generated. Please finalize the room first.' });
  }

  const downloadFilename = `Signed_${room.original_filename.replace(/\.pdf$/i, '')}_final.pdf`;
  res.download(finalFilePath, downloadFilename);
});

// Friendly Page Routing for Clean URLs
app.get('/sign/:id', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'sign.html'));
});

app.get('/manage/:id', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'manage.html'));
});

const isMain = process.argv[1] && (
  process.argv[1] === fileURLToPath(import.meta.url) ||
  process.argv[1].endsWith('src/server.js') ||
  process.argv[1].endsWith('src\\server.js')
);

if (isMain && process.env.NODE_ENV !== 'test') {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`=============================================`);
    console.log(`🚀 QuickSign Server running on port ${PORT}`);
    console.log(`Local URL: http://localhost:${PORT}`);
    console.log(`Public URL: ${getPublicBaseUrl()}`);
    console.log(`=============================================`);
  });
}

export default app;
