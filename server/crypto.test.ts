import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeepLinks,
  decryptAtRest,
  encryptAtRest,
  generateSecureOtp,
  hashOtp,
  hashPhoneIdentifier,
  signSessionToken,
  verifyOtpTimingSafe,
  verifySessionToken,
} from './crypto';

test('AES-256-GCM round-trip encryption preserves plaintext', () => {
  const secret = '+919820451230|Pune-Chakan';
  const encrypted = encryptAtRest(secret);
  assert.notEqual(encrypted.ciphertext, secret);
  assert.equal(encrypted.alg, 'aes-256-gcm');
  assert.equal(decryptAtRest(encrypted), secret);
});

test('OTP generation and salted scrypt timing-safe verification', () => {
  const otp = generateSecureOtp();
  assert.match(otp, /^\d{6}$/);
  const { saltHex, hashHex } = hashOtp(otp);
  assert.equal(verifyOtpTimingSafe(otp, saltHex, hashHex), true);
  assert.equal(verifyOtpTimingSafe('000000', saltHex, hashHex), false);
  assert.equal(verifyOtpTimingSafe('abcdef', saltHex, hashHex), false);
});

test('Phone HMAC hash is deterministic for unified WhatsApp/SMS identity', () => {
  const h1 = hashPhoneIdentifier('+919820451230');
  const h2 = hashPhoneIdentifier('+919820451230');
  const h3 = hashPhoneIdentifier('+919820451231');
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
});

test('Session HMAC token signs and detects tampering', () => {
  const token = signSessionToken('usr_test_1', 60_000);
  const verified = verifySessionToken(token);
  assert.equal(verified?.userId, 'usr_test_1');
  assert.equal(verifySessionToken(`${token}x`), null);
});

test('Deep-link builder generates valid WhatsApp and SMS URLs targeting same phone', () => {
  const links = buildDeepLinks('919820451230', '+919820451230', '482910');
  assert.ok(links.whatsappUrl.startsWith('https://wa.me/919820451230?text='));
  assert.ok(links.smsUrl.startsWith('sms:+919820451230?body='));
  assert.ok(decodeURIComponent(links.whatsappUrl).includes('482910'));
  assert.ok(decodeURIComponent(links.smsUrl).includes('482910'));
});
