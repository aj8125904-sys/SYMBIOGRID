import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCleanChatLinks,
  buildNativeLaunchUrl,
  decryptAtRest,
  encryptAtRest,
  formatOtpMessage,
  generateSecureOtp,
  hashDispatchToken,
  hashOtp,
  hashPhoneIdentifier,
  signSessionToken,
  verifyDispatchTokenTimingSafe,
  verifyOtpTimingSafe,
  verifySessionToken,
} from './crypto.ts';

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

test('Clean chat link builder never leaks OTP digits or query params in browser URLs', () => {
  const links = buildCleanChatLinks('919820451230', '+919820451230');
  assert.equal(links.whatsappChatUrl, 'https://wa.me/919820451230');
  assert.equal(links.smsChatUrl, 'sms:+919820451230');
  assert.ok(!links.whatsappChatUrl.includes('?'));
  assert.ok(!links.smsChatUrl.includes('?'));
  assert.ok(formatOtpMessage('482910').includes('482910'));
});

test('Server-only native launch URL targets exact WhatsApp and SMS app schemes', () => {
  const wa = buildNativeLaunchUrl('whatsapp', '919820451230', '+919820451230', '482910');
  const smsAndroid = buildNativeLaunchUrl('sms', '919820451230', '+919820451230', '482910', 'Android');
  const smsIos = buildNativeLaunchUrl('sms', '919820451230', '+919820451230', '482910', 'iPhone');
  assert.ok(wa.startsWith('whatsapp://send?phone=919820451230&text='));
  assert.ok(!wa.includes('wa.me') && !wa.includes('api.whatsapp.com'));
  assert.ok(smsAndroid.startsWith('sms:+919820451230?body='));
  assert.ok(smsIos.startsWith('sms:+919820451230&body='));
  assert.ok(decodeURIComponent(wa).includes('482910'));
  assert.ok(decodeURIComponent(smsAndroid).includes('482910'));
  assert.ok(decodeURIComponent(smsIos).includes('482910'));
});

test('Dispatch token SHA-256 verification rejects wrong tokens', () => {
  const token = 'disp_secret_token_example';
  const hash = hashDispatchToken(token);
  assert.equal(verifyDispatchTokenTimingSafe(token, hash), true);
  assert.equal(verifyDispatchTokenTimingSafe('wrong_token', hash), false);
});
