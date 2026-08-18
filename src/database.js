import Database from 'better-sqlite3';
import path from 'path';
import { DATA_DIR } from './config.js';

const dbPath = path.join(DATA_DIR, 'quicksign.db');
export const db = new Database(dbPath);

// Enable WAL mode for concurrent read/write performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS rooms (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    original_filename TEXT NOT NULL,
    file_path TEXT NOT NULL,
    target_page INTEGER,
    total_pages INTEGER NOT NULL DEFAULT 1,
    admin_key TEXT NOT NULL,
    is_finalized INTEGER NOT NULL DEFAULT 0,
    host_user_id TEXT,
    expires_at TEXT,
    is_sequential INTEGER NOT NULL DEFAULT 0,
    current_step INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS room_signers (
    id TEXT PRIMARY KEY,
    room_id TEXT NOT NULL,
    step_order INTEGER NOT NULL,
    signer_name TEXT,
    signer_email TEXT NOT NULL,
    target_page INTEGER,
    token TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'pending',
    signed_at TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY(room_id) REFERENCES rooms(id) ON DELETE CASCADE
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

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT,
    google_id TEXT UNIQUE,
    role TEXT DEFAULT 'user_b',
    is_email_verified INTEGER DEFAULT 0,
    otp_enabled INTEGER DEFAULT 0,
    saved_signature_url TEXT,
    subscription_tier TEXT DEFAULT 'free',
    lifetime_rooms_used INTEGER DEFAULT 0,
    expires_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS license_keys (
    key_code TEXT PRIMARY KEY,
    duration_days INTEGER NOT NULL,
    tier TEXT DEFAULT 'pro',
    is_redeemed INTEGER DEFAULT 0,
    redeemed_by_user_id TEXT,
    redeemed_at TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY(redeemed_by_user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS otp_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    email TEXT NOT NULL,
    otp_code TEXT NOT NULL,
    purpose TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    is_used INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_signatures_room_id ON signatures(room_id);
  CREATE INDEX IF NOT EXISTS idx_room_signers_token ON room_signers(token);
  CREATE INDEX IF NOT EXISTS idx_room_signers_room_step ON room_signers(room_id, step_order);
  CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
  CREATE INDEX IF NOT EXISTS idx_otp_email_code ON otp_tokens(email, otp_code);
`);

// Safe auto-migrations for existing SQLite databases
try {
  const tableInfo = db.pragma('table_info(rooms)');
  const targetPageCol = tableInfo.find(c => c.name === 'target_page');
  if (targetPageCol && targetPageCol.notnull === 1) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE IF NOT EXISTS rooms_temp_null (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        original_filename TEXT NOT NULL,
        file_path TEXT NOT NULL,
        target_page INTEGER,
        total_pages INTEGER NOT NULL DEFAULT 1,
        admin_key TEXT NOT NULL,
        is_finalized INTEGER NOT NULL DEFAULT 0,
        host_user_id TEXT,
        expires_at TEXT,
        is_sequential INTEGER NOT NULL DEFAULT 0,
        current_step INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );
      INSERT INTO rooms_temp_null (id, title, original_filename, file_path, target_page, total_pages, admin_key, is_finalized, host_user_id, expires_at, created_at)
        SELECT id, title, original_filename, file_path, target_page, total_pages, admin_key, is_finalized, host_user_id, expires_at, created_at FROM rooms;
      DROP TABLE rooms;
      ALTER TABLE rooms_temp_null RENAME TO rooms;
      CREATE INDEX IF NOT EXISTS idx_rooms_host_user_id ON rooms(host_user_id);
      PRAGMA foreign_keys = ON;
    `);
  }
} catch (e) {
  console.warn('[Database Migration] Rooms table nullable target_page migration:', e.message);
}

try {
  db.exec(`ALTER TABLE signatures ADD COLUMN show_name INTEGER NOT NULL DEFAULT 0;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE rooms ADD COLUMN host_user_id TEXT;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE rooms ADD COLUMN expires_at TEXT;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE rooms ADD COLUMN is_sequential INTEGER NOT NULL DEFAULT 0;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE rooms ADD COLUMN current_step INTEGER NOT NULL DEFAULT 1;`);
} catch (e) {}

try {
  db.exec(`ALTER TABLE users ADD COLUMN saved_signatures TEXT;`);
} catch (e) {}

try {
  db.exec(`CREATE INDEX IF NOT EXISTS idx_rooms_host_user_id ON rooms(host_user_id);`);
} catch (e) {}

try {
  db.exec(`CREATE INDEX IF NOT EXISTS idx_rooms_expires_at ON rooms(expires_at);`);
} catch (e) {}

try {
  db.exec(`CREATE INDEX IF NOT EXISTS idx_room_signers_token ON room_signers(token);`);
} catch (e) {}

try {
  db.exec(`CREATE INDEX IF NOT EXISTS idx_room_signers_room_step ON room_signers(room_id, step_order);`);
} catch (e) {}

export const RoomModel = {
  create(room) {
    const stmt = db.prepare(`
      INSERT INTO rooms (id, title, original_filename, file_path, target_page, total_pages, admin_key, is_finalized, host_user_id, expires_at, is_sequential, current_step, created_at)
      VALUES (@id, @title, @originalFilename, @filePath, @targetPage, @totalPages, @adminKey, 0, @hostUserId, @expiresAt, @isSequential, @currentStep, @createdAt)
    `);
    const cleanTargetPage = (room.targetPage === null || room.targetPage === undefined || room.targetPage === 0 || isNaN(Number(room.targetPage))) 
      ? null 
      : Number(room.targetPage);

    let expiresAt = room.expiresAt;
    if (!expiresAt) {
      const now = new Date(room.createdAt || Date.now());
      const retentionDays = room.isPro ? 14 : 3;
      expiresAt = new Date(now.getTime() + retentionDays * 24 * 60 * 60 * 1000).toISOString();
    }

    stmt.run({
      ...room,
      targetPage: cleanTargetPage,
      hostUserId: room.hostUserId || null,
      expiresAt,
      isSequential: room.isSequential ? 1 : 0,
      currentStep: room.currentStep || 1
    });
    return this.getById(room.id);
  },

  getById(id) {
    const stmt = db.prepare('SELECT * FROM rooms WHERE id = ?');
    return stmt.get(id);
  },

  getByHostUserId(userId) {
    const stmt = db.prepare(`
      SELECT r.*, 
        (SELECT COUNT(*) FROM signatures s WHERE s.room_id = r.id) as signature_count,
        (SELECT COUNT(*) FROM room_signers rs WHERE rs.room_id = r.id) as total_signers,
        (SELECT COUNT(*) FROM room_signers rs WHERE rs.room_id = r.id AND rs.status = 'signed') as signed_signers_count
      FROM rooms r 
      WHERE r.host_user_id = ? 
      ORDER BY r.created_at DESC
    `);
    return stmt.all(userId);
  },

  markFinalized(id) {
    const stmt = db.prepare('UPDATE rooms SET is_finalized = 1 WHERE id = ?');
    stmt.run(id);
    return this.getById(id);
  },

  delete(id) {
    const stmt = db.prepare('DELETE FROM rooms WHERE id = ?');
    return stmt.run(id);
  },

  getExpiredRooms() {
    const nowIso = new Date().toISOString();
    const stmt = db.prepare('SELECT * FROM rooms WHERE expires_at IS NOT NULL AND expires_at <= ?');
    return stmt.all(nowIso);
  },

  purgeExpiredRooms() {
    const expiredRooms = this.getExpiredRooms();
    if (expiredRooms.length === 0) return [];

    const deleteStmt = db.prepare('DELETE FROM rooms WHERE id = ?');
    const deleteMany = db.transaction((rooms) => {
      for (const room of rooms) {
        deleteStmt.run(room.id);
      }
    });

    deleteMany(expiredRooms);
    return expiredRooms;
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

export const RoomSignerModel = {
  createMany(signers) {
    const stmt = db.prepare(`
      INSERT INTO room_signers (id, room_id, step_order, signer_name, signer_email, target_page, token, status, signed_at, created_at)
      VALUES (@id, @roomId, @stepOrder, @signerName, @signerEmail, @targetPage, @token, @status, @signedAt, @createdAt)
    `);
    const insertMany = db.transaction((list) => {
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        const record = {
          id: s.id || `rsig_${Date.now()}_${Math.random().toString(36).substring(2, 9)}_${i}`,
          roomId: s.roomId,
          stepOrder: s.stepOrder !== undefined ? s.stepOrder : (i + 1),
          signerName: s.signerName || null,
          signerEmail: s.signerEmail,
          targetPage: s.targetPage || null,
          token: s.token || `stok_${Math.random().toString(36).substring(2, 10)}${Math.random().toString(36).substring(2, 10)}`,
          status: s.status || (i === 0 ? 'active' : 'pending'),
          signedAt: s.signedAt || null,
          createdAt: s.createdAt || new Date().toISOString()
        };
        stmt.run(record);
      }
    });
    insertMany(signers);
    return this.getByRoomId(signers[0].roomId);
  },

  getByRoomId(roomId) {
    const stmt = db.prepare('SELECT * FROM room_signers WHERE room_id = ? ORDER BY step_order ASC');
    return stmt.all(roomId);
  },

  getByToken(token) {
    const stmt = db.prepare('SELECT * FROM room_signers WHERE token = ?');
    return stmt.get(token);
  },

  getByRoomAndStep(roomId, stepOrder) {
    const stmt = db.prepare('SELECT * FROM room_signers WHERE room_id = ? AND step_order = ?');
    return stmt.get(roomId, stepOrder);
  },

  updateStatus(id, status, signedAt = null) {
    const stmt = db.prepare('UPDATE room_signers SET status = ?, signed_at = ? WHERE id = ?');
    stmt.run(status, signedAt, id);
    const getStmt = db.prepare('SELECT * FROM room_signers WHERE id = ?');
    return getStmt.get(id);
  },

  advanceStep(roomId, nextStep) {
    const updateRoom = db.prepare('UPDATE rooms SET current_step = ? WHERE id = ?');
    updateRoom.run(nextStep, roomId);
    const updateSigner = db.prepare("UPDATE room_signers SET status = 'active' WHERE room_id = ? AND step_order = ?");
    updateSigner.run(roomId, nextStep);
  }
};

export const UserModel = {
  create(user) {
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO users (id, email, password_hash, google_id, role, is_email_verified, otp_enabled, saved_signature_url, subscription_tier, lifetime_rooms_used, expires_at, created_at, updated_at)
      VALUES (@id, @email, @passwordHash, @googleId, @role, @isEmailVerified, @otpEnabled, @savedSignatureUrl, @subscriptionTier, @lifetimeRoomsUsed, @expiresAt, @createdAt, @updatedAt)
    `);
    stmt.run({
      id: user.id,
      email: user.email.toLowerCase().trim(),
      passwordHash: user.passwordHash || null,
      googleId: user.googleId || null,
      role: user.role || 'user_b',
      isEmailVerified: user.isEmailVerified ? 1 : 0,
      otpEnabled: user.otpEnabled ? 1 : 0,
      savedSignatureUrl: user.savedSignatureUrl || null,
      subscriptionTier: user.subscriptionTier || 'free',
      lifetimeRoomsUsed: user.lifetimeRoomsUsed || 0,
      expiresAt: user.expiresAt || null,
      createdAt: user.createdAt || now,
      updatedAt: user.updatedAt || now
    });
    return this.getById(user.id);
  },

  getById(id) {
    const stmt = db.prepare('SELECT * FROM users WHERE id = ?');
    return stmt.get(id);
  },

  getByEmail(email) {
    if (!email) return null;
    const stmt = db.prepare('SELECT * FROM users WHERE email = ?');
    return stmt.get(email.toLowerCase().trim());
  },

  getByGoogleId(googleId) {
    if (!googleId) return null;
    const stmt = db.prepare('SELECT * FROM users WHERE google_id = ?');
    return stmt.get(googleId);
  },

  saveSignature(id, signatureDataUrl) {
    return this.saveSignatureSlot(id, 1, signatureDataUrl);
  },

  getSavedSignatures(id) {
    const user = this.getById(id);
    if (!user) return [null, null, null];
    const slots = [null, null, null];
    if (user.saved_signatures) {
      try {
        const parsed = JSON.parse(user.saved_signatures);
        if (Array.isArray(parsed)) {
          slots[0] = parsed[0] || null;
          slots[1] = parsed[1] || null;
          slots[2] = parsed[2] || null;
        }
      } catch (e) {}
    } else if (user.saved_signature_url) {
      slots[0] = user.saved_signature_url;
    }
    return slots;
  },

  saveSignatureSlot(id, slotIndex, signatureDataUrl) {
    const user = this.getById(id);
    if (!user) return null;
    const now = new Date().toISOString();
    const slots = this.getSavedSignatures(id);
    const idx = Math.max(0, Math.min(2, (Number(slotIndex) || 1) - 1));
    slots[idx] = signatureDataUrl || null;

    const savedSignaturesJson = JSON.stringify(slots);
    const legacyUrl = slots[0] || null;

    const stmt = db.prepare('UPDATE users SET saved_signatures = ?, saved_signature_url = ?, updated_at = ? WHERE id = ?');
    stmt.run(savedSignaturesJson, legacyUrl, now, id);
    return this.getById(id);
  },

  deleteSignatureSlot(id, slotIndex) {
    return this.saveSignatureSlot(id, slotIndex, null);
  },

  incrementLifetimeRooms(id) {
    const now = new Date().toISOString();
    const stmt = db.prepare('UPDATE users SET lifetime_rooms_used = lifetime_rooms_used + 1, updated_at = ? WHERE id = ?');
    stmt.run(now, id);
    return this.getById(id);
  },

  markEmailVerified(id) {
    const now = new Date().toISOString();
    const stmt = db.prepare('UPDATE users SET is_email_verified = 1, updated_at = ? WHERE id = ?');
    stmt.run(now, id);
    return this.getById(id);
  },

  updateOtpSetting(id, enabled) {
    const now = new Date().toISOString();
    const stmt = db.prepare('UPDATE users SET otp_enabled = ?, updated_at = ? WHERE id = ?');
    stmt.run(enabled ? 1 : 0, now, id);
    return this.getById(id);
  },

  updatePassword(id, passwordHash) {
    const now = new Date().toISOString();
    const stmt = db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?');
    stmt.run(passwordHash, now, id);
    return this.getById(id);
  },

  extendSubscription(id, days, tier = 'pro') {
    const user = this.getById(id);
    if (!user) return null;
    const now = new Date();
    let currentExpiry = user.expires_at ? new Date(user.expires_at) : now;
    if (isNaN(currentExpiry.getTime()) || currentExpiry < now) {
      currentExpiry = now;
    }
    const newExpiry = new Date(currentExpiry.getTime() + days * 24 * 60 * 60 * 1000);
    const newExpiryIso = newExpiry.toISOString();

    const stmt = db.prepare(`
      UPDATE users 
      SET subscription_tier = ?, expires_at = ?, role = 'user_a', updated_at = ? 
      WHERE id = ?
    `);
    stmt.run(tier, newExpiryIso, new Date().toISOString(), id);
    return this.getById(id);
  }
};

export const LicenseModel = {
  create({ keyCode, durationDays, tier = 'pro' }) {
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT INTO license_keys (key_code, duration_days, tier, is_redeemed, created_at)
      VALUES (?, ?, ?, 0, ?)
    `);
    stmt.run(keyCode.toUpperCase().trim(), durationDays, tier, now);
    return this.getByKey(keyCode);
  },

  getByKey(keyCode) {
    if (!keyCode) return null;
    const stmt = db.prepare('SELECT * FROM license_keys WHERE key_code = ?');
    return stmt.get(keyCode.toUpperCase().trim());
  },

  redeem(keyCode, userId) {
    const key = this.getByKey(keyCode);
    if (!key || key.is_redeemed) return { success: false, message: 'Invalid or already redeemed key code' };

    const now = new Date().toISOString();
    const updateStmt = db.prepare(`
      UPDATE license_keys 
      SET is_redeemed = 1, redeemed_by_user_id = ?, redeemed_at = ? 
      WHERE key_code = ?
    `);
    updateStmt.run(userId, now, key.key_code);

    const updatedUser = UserModel.extendSubscription(userId, key.duration_days, key.tier);
    return { success: true, key, user: updatedUser };
  },

  listAll() {
    const stmt = db.prepare('SELECT * FROM license_keys ORDER BY created_at DESC');
    return stmt.all();
  }
};

export const OtpModel = {
  create({ id, userId, email, otpCode, purpose, expiresInMinutes = 10 }) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + expiresInMinutes * 60 * 1000).toISOString();
    
    // Invalidate prior unused tokens for this email & purpose
    const invalidateStmt = db.prepare(`
      UPDATE otp_tokens SET is_used = 1 WHERE email = ? AND purpose = ? AND is_used = 0
    `);
    invalidateStmt.run(email.toLowerCase().trim(), purpose);

    const stmt = db.prepare(`
      INSERT INTO otp_tokens (id, user_id, email, otp_code, purpose, expires_at, is_used, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?)
    `);
    stmt.run(id, userId || null, email.toLowerCase().trim(), otpCode.trim(), purpose, expiresAt, now.toISOString());
    return { id, email, otpCode, purpose, expiresAt };
  },

  verify(email, otpCode, purpose) {
    const now = new Date().toISOString();
    const stmt = db.prepare(`
      SELECT * FROM otp_tokens 
      WHERE email = ? AND otp_code = ? AND purpose = ? AND is_used = 0 AND expires_at > ?
      ORDER BY created_at DESC LIMIT 1
    `);
    const record = stmt.get(email.toLowerCase().trim(), otpCode.trim(), purpose, now);
    if (!record) return false;

    // Mark as used
    db.prepare('UPDATE otp_tokens SET is_used = 1 WHERE id = ?').run(record.id);
    return true;
  }
};

export default db;
