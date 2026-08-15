import Database from 'better-sqlite3';
import path from 'path';
import { DATA_DIR } from './config.js';

const dbPath = path.join(DATA_DIR, 'quicksign.db');
const db = new Database(dbPath);

// Enable WAL mode for concurrent read/write performance
db.pragma('journal_mode = WAL');

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS rooms (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    original_filename TEXT NOT NULL,
    file_path TEXT NOT NULL,
    target_page INTEGER NOT NULL DEFAULT 1,
    total_pages INTEGER NOT NULL DEFAULT 1,
    admin_key TEXT NOT NULL,
    is_finalized INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS signatures (
    id TEXT PRIMARY KEY,
    room_id TEXT NOT NULL,
    signer_name TEXT,
    signer_title TEXT,
    page INTEGER NOT NULL,
    x_ratio REAL NOT NULL,
    y_ratio REAL NOT NULL,
    width_ratio REAL NOT NULL,
    height_ratio REAL NOT NULL,
    signature_data TEXT NOT NULL,
    show_name INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY(room_id) REFERENCES rooms(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_signatures_room_id ON signatures(room_id);
`);

// Safe auto-migration for existing SQLite database files
try {
  db.exec(`ALTER TABLE signatures ADD COLUMN show_name INTEGER NOT NULL DEFAULT 0;`);
} catch (e) {
  // Column already exists or table was just created
}

export const RoomModel = {
  create(room) {
    const stmt = db.prepare(`
      INSERT INTO rooms (id, title, original_filename, file_path, target_page, total_pages, admin_key, is_finalized, created_at)
      VALUES (@id, @title, @originalFilename, @filePath, @targetPage, @totalPages, @adminKey, 0, @createdAt)
    `);
    stmt.run(room);
    return this.getById(room.id);
  },

  getById(id) {
    const stmt = db.prepare('SELECT * FROM rooms WHERE id = ?');
    return stmt.get(id);
  },

  markFinalized(id) {
    const stmt = db.prepare('UPDATE rooms SET is_finalized = 1 WHERE id = ?');
    stmt.run(id);
    return this.getById(id);
  }
};

export const SignatureModel = {
  create(sig) {
    const stmt = db.prepare(`
      INSERT INTO signatures (id, room_id, signer_name, signer_title, page, x_ratio, y_ratio, width_ratio, height_ratio, signature_data, show_name, created_at)
      VALUES (@id, @roomId, @signerName, @signerTitle, @page, @xRatio, @yRatio, @widthRatio, @heightRatio, @signatureData, @showName, @createdAt)
    `);
    stmt.run({
      ...sig,
      signerName: (sig.signerName || '').trim(),
      signerTitle: (sig.signerTitle || '').trim(),
      showName: sig.showName ? 1 : 0
    });
    return this.getById(sig.id);
  },

  getById(id) {
    const stmt = db.prepare('SELECT * FROM signatures WHERE id = ?');
    return stmt.get(id);
  },

  getByRoomId(roomId) {
    const stmt = db.prepare('SELECT * FROM signatures WHERE room_id = ? ORDER BY created_at ASC');
    return stmt.all(roomId);
  },

  delete(id, roomId) {
    const stmt = db.prepare('DELETE FROM signatures WHERE id = ? AND room_id = ?');
    return stmt.run(id, roomId);
  }
};

export default db;
