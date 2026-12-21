import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const KEY_FILE = path.resolve(process.cwd(), 'data', '.symbiogrid.key');

function loadOrCreateMasterKey(): Buffer {
  const envKey = process.env.SYMBIOGRID_ENCRYPTION_KEY?.trim();
  if (envKey && /^[0-9a-fA-F]{64}$/.test(envKey)) {
    return Buffer.from(envKey, 'hex');
  }
  try {
    fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true });
    if (fs.existsSync(KEY_FILE)) {
      const existing = fs.readFileSync(KEY_FILE, 'utf8').trim();
      if (/^[0-9a-fA-F]{64}$/.test(existing)) {
        return Buffer.from(existing, 'hex');
      }
    }
    const generated = crypto.randomBytes(32);
    fs.writeFileSync(KEY_FILE, generated.toString('hex'), { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32);
  }
}

const MASTER_KEY = loadOrCreateMasterKey();
const SESSION_SECRET =
  process.env.SYMBIOGRID_SESSION_SECRET?.trim() ||
  crypto.createHash('sha256').update(MASTER_KEY).update('session-key-v1').digest('hex');

export interface EncryptedPayload {
  iv: string;
  tag: string;
  ciphertext: string;
  alg: 'aes-256-gcm';
}

export function encryptAtRest(plaintext: string): EncryptedPayload {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', MASTER_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
    alg: 'aes-256-gcm',
  };
}

export function decryptAtRest(payload: EncryptedPayload): string {
  const iv = Buffer.from(payload.iv, 'base64');
  const tag = Buffer.from(payload.tag, 'base64');
  const ciphertext = Buffer.from(payload.ciphertext, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', MASTER_KEY, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

export function hashPhoneIdentifier(e164: string): string {
  return crypto.createHmac('sha256', MASTER_KEY).update(`phone:${e164}`).digest('hex');
}

export function generateSecureOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashOtp(otp: string, saltHex?: string): { saltHex: string; hashHex: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(otp, Buffer.from(salt, 'hex'), 32);
  return {
    saltHex: salt,
    hashHex: derived.toString('hex'),
  };
}

export function verifyOtpTimingSafe(otp: string, saltHex: string, expectedHashHex: string): boolean {
  if (!/^\d{6}$/.test(otp)) return false;
  const candidate = hashOtp(otp, saltHex).hashHex;
  const a = Buffer.from(candidate, 'hex');
  const b = Buffer.from(expectedHashHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function signSessionToken(userId: string, expiresInMs = 7 * 24 * 60 * 60 * 1000): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      iat: Date.now(),
      exp: Date.now() + expiresInMs,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): { userId: string } | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    if (!parsed.sub || !parsed.exp || Date.now() > parsed.exp) return null;
    return { userId: parsed.sub };
  } catch {
    return null;
  }
}

export function hashDispatchToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function verifyDispatchTokenTimingSafe(token: string, expectedHashHex: string): boolean {
  if (!token || !expectedHashHex) return false;
  const candidateHex = hashDispatchToken(token);
  const a = Buffer.from(candidateHex, 'hex');
  const b = Buffer.from(expectedHashHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Generates clean WhatsApp and SMS chat URLs containing ZERO OTP digits or
 * query parameters so browser hover previews, history, and URL logs never leak the code.
 */
export function buildCleanChatLinks(digitsOnly: string, e164: string): {
  whatsappChatUrl: string;
  smsChatUrl: string;
} {
  const safeDigits = digitsOnly.replace(/\D/g, '');
  const safeE164 = e164.replace(/[^\d+]/g, '');
  return {
    whatsappChatUrl: `https://wa.me/${safeDigits}`,
    smsChatUrl: `sms:${safeE164}`,
  };
}

export function formatOtpMessage(otp: string): string {
  return `SymbioGrid verification code: ${otp}. Valid for 5 minutes. Do not share this code with anyone.`;
}

/**
 * Used strictly on the server inside the one-shot 302 app handoff endpoint
 * (never returned in JSON or placed inside browser href attributes).
 * Uses the native `whatsapp://` app scheme so mobile browsers open the app
 * directly instead of rendering the api.whatsapp.com web interstitial preview.
 */
export function buildNativeLaunchUrl(
  channel: 'whatsapp' | 'sms',
  digitsOnly: string,
  e164: string,
  otp: string,
  userAgent = ''
): string {
  const safeDigits = digitsOnly.replace(/\D/g, '');
  const safeE164 = e164.replace(/[^\d+]/g, '');
  const encoded = encodeURIComponent(formatOtpMessage(otp));
  if (channel === 'whatsapp') {
    return `whatsapp://send?phone=${safeDigits}&text=${encoded}`;
  }
  const isIos = /iPhone|iPad|iPod/i.test(userAgent);
  const sep = isIos ? '&' : '?';
  return `sms:${safeE164}${sep}body=${encoded}`;
}

