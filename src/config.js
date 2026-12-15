import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ENV_FILE = path.join(ROOT_DIR, '.env');

// Auto-load .env file if present
if (fs.existsSync(ENV_FILE)) {
  try {
    const envLines = fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/);
    for (const line of envLines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx > 0) {
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  } catch (e) {
    console.error('Failed to parse .env file:', e.message);
  }
}

export const PORT = process.env.PORT || 3000;
export const DATA_DIR = path.join(ROOT_DIR, 'data');
export const UPLOADS_DIR = path.join(ROOT_DIR, 'uploads');
export const URL_FILE = path.join(ROOT_DIR, 'web_app_url.txt');

export const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || 'support@example.com';
export const PRICE_MONTHLY = 5;
export const PRICE_ANNUAL = 20;

export const CONFIG = {
  PORT,
  DATA_DIR,
  UPLOADS_DIR,
  URL_FILE,
  SUPPORT_EMAIL,
  PRICE_MONTHLY,
  PRICE_ANNUAL
};

// Ensure storage directories exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

/**
 * Resolves the active public base URL.
 * Checks web_app_url.txt first (Cloudflare tunnel), then BASE_URL env, or request fallback.
 */
export function getPublicBaseUrl(req = null) {
  if (fs.existsSync(URL_FILE)) {
    try {
      const content = fs.readFileSync(URL_FILE, 'utf8').trim();
      if (content.startsWith('http://') || content.startsWith('https://')) {
        return content.replace(/\/+$/, '');
      }
    } catch (e) {
      console.error('Error reading web_app_url.txt:', e.message);
    }
  }

  if (process.env.BASE_URL) {
    return process.env.BASE_URL.replace(/\/+$/, '');
  }

  if (req) {
    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
    return `${protocol}://${host}`;
  }

  return `http://localhost:${PORT}`;
}
