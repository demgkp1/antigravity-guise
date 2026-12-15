import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { getDefaultConfigDir, stripBom } from './store.mjs';

export const WALLPAPER_FILE_NAME = 'wallpaper.json';
export const MAX_WALLPAPER_DATA_URL_BYTES = 3 * 1024 * 1024; // 3 MiB max encoded DataURL
export const ALLOWED_WALLPAPER_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const DATA_URL_RE = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=\r\n]+)$/;
const WALLPAPER_ID_RE = /^wp-[a-f0-9]{12}$/;

export function getWallpaperPath(configDir = getDefaultConfigDir()) {
  return path.join(configDir, WALLPAPER_FILE_NAME);
}

function matchesMagicBytes(mime, buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 4) return false;
  if (mime === 'image/png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/gif') {
    return (
      buf.length >= 6 &&
      buf[0] === 0x47 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x38 &&
      (buf[4] === 0x37 || buf[4] === 0x39) &&
      buf[5] === 0x61
    );
  }
  if (mime === 'image/webp') {
    return (
      buf.length >= 12 &&
      buf[0] === 0x52 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x46 &&
      buf[8] === 0x57 &&
      buf[9] === 0x45 &&
      buf[10] === 0x42 &&
      buf[11] === 0x50
    );
  }
  return false;
}

export function validateWallpaperDataUrl(raw) {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'WALLPAPER_INVALID_TYPE' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'WALLPAPER_EMPTY' };
  }
  if (Buffer.byteLength(trimmed, 'utf8') > MAX_WALLPAPER_DATA_URL_BYTES) {
    return { ok: false, error: 'WALLPAPER_TOO_LARGE' };
  }
  const match = DATA_URL_RE.exec(trimmed);
  if (!match) {
    return { ok: false, error: 'WALLPAPER_UNSUPPORTED_FORMAT' };
  }
  const mime = match[1];
  if (!ALLOWED_WALLPAPER_MIMES.has(mime)) {
    return { ok: false, error: 'WALLPAPER_UNSUPPORTED_MIME' };
  }
  const b64 = match[2].replace(/[\r\n]/g, '');
  if (!b64 || b64.length % 4 === 1) {
    return { ok: false, error: 'WALLPAPER_INVALID_BASE64' };
  }
  const headSlice = b64.slice(0, 32);
  let headBuf;
  try {
    headBuf = Buffer.from(headSlice, 'base64');
  } catch {
    return { ok: false, error: 'WALLPAPER_INVALID_BASE64' };
  }
  if (!matchesMagicBytes(mime, headBuf)) {
    return { ok: false, error: 'WALLPAPER_MAGIC_MISMATCH' };
  }
  const normalizedDataUrl = `data:${mime};base64,${b64}`;
  const byteLength = Math.floor((b64.replace(/=+$/, '').length * 3) / 4);
  if (byteLength < 16) {
    return { ok: false, error: 'WALLPAPER_TOO_SMALL' };
  }
  return {
    ok: true,
    mime,
    dataUrl: normalizedDataUrl,
    byteLength,
  };
}

export function computeWallpaperId(dataUrl) {
  const hash = crypto.createHash('sha256').update(dataUrl).digest('hex').slice(0, 12);
  return `wp-${hash}`;
}

export function readWallpaper(configDir = getDefaultConfigDir()) {
  const filePath = getWallpaperPath(configDir);
  try {
    if (!fs.existsSync(filePath)) return null;
    const rawText = stripBom(fs.readFileSync(filePath, 'utf8'));
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const checked = validateWallpaperDataUrl(parsed.dataUrl);
    if (!checked.ok) return null;
    const id =
      typeof parsed.id === 'string' && WALLPAPER_ID_RE.test(parsed.id)
        ? parsed.id
        : computeWallpaperId(checked.dataUrl);
    return {
      id,
      mime: checked.mime,
      dataUrl: checked.dataUrl,
      byteLength: checked.byteLength,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return null;
  }
}

export function writeWallpaper(dataUrl, configDir = getDefaultConfigDir()) {
  const checked = validateWallpaperDataUrl(dataUrl);
  if (!checked.ok) {
    const err = new Error(`Invalid wallpaper payload: ${checked.error}`);
    err.code = checked.error;
    throw err;
  }
  fs.mkdirSync(configDir, { recursive: true });
  const filePath = getWallpaperPath(configDir);
  const record = {
    id: computeWallpaperId(checked.dataUrl),
    mime: checked.mime,
    dataUrl: checked.dataUrl,
    byteLength: checked.byteLength,
    updatedAt: new Date().toISOString(),
  };
  const tmpPath = path.join(
    configDir,
    `.wallpaper.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`
  );
  try {
    fs.writeFileSync(tmpPath, `${JSON.stringify(record)}\n`, 'utf8');
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    try {
      fs.unlinkSync(tmpPath);
    } catch {
      // ignore cleanup failure
    }
    throw err;
  }
  return record;
}

export function clearWallpaper(configDir = getDefaultConfigDir()) {
  const filePath = getWallpaperPath(configDir);
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // ignore missing/unlink race
  }
  return { cleared: true };
}
