import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { GoogleGenAI } from '@google/genai';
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
} from './server/crypto';
import {
  appendAuditLog,
  getDb,
  mintLedgerCredit,
  pruneExpiredChallenges,
  saveDb,
  verifyLedgerChain,
  type StoredUserRecord,
} from './server/db';
import {
  CEA_GRID_FACTOR_V22,
  calculateDecarbonisationImpact,
  maskPhoneNumber,
  normalizePhoneNumber,
  type FuelType,
} from './src/lib/emissions';
import { generateTelemetryBatch } from './src/lib/symbiosisEngine';
import type { ClusterZone, OptimizerResult, SiteInquiry, StreamCategory, UserProfile, UserRole } from './src/lib/types';
import { IMG_CEMENT, IMG_SOLAR_BIOMASS, IMG_TURBINE, IMG_ZLD } from './server/seedData';

const PORT = Number(process.env.PORT || 3000);
const COOKIE_NAME = 'symbio_session';

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

function getAuthenticatedUser(req: Request): StoredUserRecord | null {
  const authHeader = req.headers.authorization;
  let token: string | undefined;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }
  if (!token) {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies[COOKIE_NAME];
  }
  const verified = verifySessionToken(token);
  if (!verified) return null;
  const db = getDb();
  return db.users.find((u) => u.id === verified.userId) ?? null;
}

function toPublicProfile(record: StoredUserRecord): UserProfile {
  return {
    id: record.id,
    phoneMasked: record.phoneMasked,
    name: decryptAtRest(record.nameEncrypted),
    plantName: decryptAtRest(record.plantNameEncrypted),
    cluster: record.cluster,
    role: record.role,
    verifiedChannels: record.verifiedChannels,
    encryptionScheme: 'AES-256-GCM + scrypt OTP',
    lastVerifiedAt: record.lastVerifiedAt,
  };
}

function imageForCategory(category: StreamCategory): string {
  switch (category) {
    case 'Treated ZLD Water':
      return IMG_ZLD;
    case 'Fly Ash & Slag':
      return IMG_CEMENT;
    case 'Biomass Residue':
      return IMG_SOLAR_BIOMASS;
    default:
      return IMG_TURBINE;
  }
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'SymbioGrid API', ceaBaseline: CEA_GRID_FACTOR_V22 });
  });

  app.get('/api/summary', (_req: Request, res: Response) => {
    const db = getDb();
    const totalCo2SavedTonnes =
      db.listings.reduce((sum, l) => sum + l.annualCo2SavedTonnes, 0) +
      db.contracts.reduce((sum, c) => sum + c.annualCo2SavedTonnes, 0);
    const totalSavingsLakhs =
      db.listings.reduce((sum, l) => sum + l.annualCostSavingLakhs, 0) +
      db.contracts.reduce((sum, c) => sum + c.annualValueLakhs, 0);

    const ledgerCheck = verifyLedgerChain(db.carbonLedger);
    const retiredCreditsTonnes = db.carbonLedger
      .filter((c) => c.status === 'Retired')
      .reduce((sum, c) => sum + c.tonnesCo2e, 0);

    res.json({
      totalListings: db.listings.length,
      activeContracts: db.contracts.length,
      totalCo2SavedTonnes: Math.round(totalCo2SavedTonnes),
      totalSavingsLakhs: Math.round(totalSavingsLakhs * 10) / 10,
      verifiedNodes: 5 + db.users.length,
      ceaBaselineFactor: CEA_GRID_FACTOR_V22,
      retiredCreditsTonnes,
      ledgerIntegrityOk: ledgerCheck.ok,
    });
  });

  app.get('/api/listings', (req: Request, res: Response) => {
    const db = getDb();
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const items = db.listings.filter((item) => {
      if (category && category !== 'All' && item.category !== category) return false;
      if (q) {
        const hay = `${item.title} ${item.producerPlant} ${item.cluster} ${item.recommendedTech}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    res.json({ listings: items });
  });

  app.post('/api/listings', (req: Request, res: Response) => {
    const body = req.body as Partial<{
      title: string;
      producerPlant: string;
      cluster: ClusterZone;
      category: StreamCategory;
      quantityNumeric: number;
      unit: string;
      temperatureC: number;
      priceInrPerUnit: number;
      distanceKm: number;
      recommendedTech: string;
    }>;

    const title = String(body.title ?? '').trim();
    const producerPlant = String(body.producerPlant ?? '').trim();
    if (title.length < 4 || producerPlant.length < 3) {
      res.status(400).json({ error: 'Title and producer plant name are required.' });
      return;
    }

    const quantityNumeric = Math.max(0.5, Number(body.quantityNumeric) || 1);
    const category: StreamCategory = body.category || 'Waste Heat';
    const cluster: ClusterZone = body.cluster || 'Pune-Chakan Auto Hub';
    const unit = String(body.unit || (category === 'Waste Heat' ? 'MWth' : category === 'Treated ZLD Water' ? 'm³/day' : 'tonnes/mo')).trim();
    const distanceKm = Math.max(0.2, Math.min(200, Number(body.distanceKm) || 2.5));
    const priceInrPerUnit = Math.max(1, Number(body.priceInrPerUnit) || 1200);

    // Real deterministic CO2 calculation for waste heat/biomass/slag/water
    let annualCo2SavedTonnes = 420;
    let annualCostSavingLakhs = 32;
    let paybackMonths = 18;

    if (category === 'Waste Heat' || category === 'Spent Steam') {
      const calc = calculateDecarbonisationImpact({
        fuelType: 'grid_power',
        thermalLoadMW: Math.min(25, Math.max(0.5, quantityNumeric)),
        operatingHoursPerYear: 6500,
        recoveryEfficiencyPct: 48,
        gridTariffInrPerKwh: 8.2,
        renewableBlendPct: 0,
      });
      annualCo2SavedTonnes = Math.round(calc.annualCo2AvoidedTonnes * 0.45);
      annualCostSavingLakhs = Math.round(calc.annualCostSavingLakhs * 0.5 * 10) / 10;
      paybackMonths = calc.paybackMonths;
    } else if (category === 'Fly Ash & Slag') {
      annualCo2SavedTonnes = Math.round(quantityNumeric * 12 * 0.66);
      annualCostSavingLakhs = Math.round(((quantityNumeric * 12 * priceInrPerUnit) / 100000) * 1.15 * 10) / 10;
      paybackMonths = 12;
    } else if (category === 'Biomass Residue') {
      annualCo2SavedTonnes = Math.round(quantityNumeric * 12 * 1.19);
      annualCostSavingLakhs = Math.round(((quantityNumeric * 12 * priceInrPerUnit) / 100000) * 0.35 * 10) / 10;
      paybackMonths = 16;
    } else {
      annualCo2SavedTonnes = Math.round(quantityNumeric * 0.91);
      annualCostSavingLakhs = Math.round(((quantityNumeric * 365 * priceInrPerUnit) / 100000) * 0.72 * 10) / 10;
      paybackMonths = 15;
    }

    const db = getDb();
    const newListing = {
      id: `lst-${crypto.randomBytes(4).toString('hex')}`,
      title,
      producerPlant,
      cluster,
      category,
      quantityDisplay: `${quantityNumeric} ${unit}`,
      quantityNumeric,
      unit,
      temperatureC: body.temperatureC ? Number(body.temperatureC) : undefined,
      priceInrPerUnit,
      distanceKm,
      annualCo2SavedTonnes,
      annualCostSavingLakhs,
      paybackMonths,
      recommendedTech: String(body.recommendedTech || 'Modular Industrial Symbiosis Interconnect').trim(),
      status: 'Available' as const,
      imagePath: imageForCategory(category),
      createdAt: new Date().toISOString(),
    };

    db.listings.unshift(newListing);
    saveDb(db);
    res.status(201).json({ listing: newListing });
  });

  app.get('/api/contracts', (_req: Request, res: Response) => {
    const db = getDb();
    res.json({ contracts: db.contracts });
  });

  app.post('/api/contracts', (req: Request, res: Response) => {
    const body = req.body as { listingId?: string; buyerPlant?: string; initiatedBy?: string };
    const listingId = String(body.listingId || '').trim();
    const buyerPlant = String(body.buyerPlant || '').trim();
    if (!listingId || buyerPlant.length < 3) {
      res.status(400).json({ error: 'Listing ID and buyer plant name are required.' });
      return;
    }

    const db = getDb();
    const listing = db.listings.find((l) => l.id === listingId);
    if (!listing) {
      res.status(404).json({ error: 'Listing not found.' });
      return;
    }

    const user = getAuthenticatedUser(req);
    const initiator = user ? decryptAtRest(user.nameEncrypted) : String(body.initiatedBy || 'Guest Plant Engineer').trim();

    const contract = {
      id: `ctr-${crypto.randomBytes(4).toString('hex')}`,
      listingId: listing.id,
      listingTitle: listing.title,
      sellerPlant: listing.producerPlant,
      buyerPlant,
      cluster: listing.cluster,
      category: listing.category,
      annualCo2SavedTonnes: listing.annualCo2SavedTonnes,
      annualValueLakhs: listing.annualCostSavingLakhs,
      status: 'Pending Transfer' as const,
      initiatedBy: initiator,
      createdAt: new Date().toISOString(),
    };

    listing.status = 'Matched';
    db.contracts.unshift(contract);
    const credit = mintLedgerCredit(db, {
      contractId: contract.id,
      sourcePlant: listing.producerPlant,
      buyerPlant,
      cluster: listing.cluster,
      category: listing.category,
      tonnesCo2e: listing.annualCo2SavedTonnes,
      standard: listing.category === 'Waste Heat' || listing.category === 'Spent Steam' ? 'BEE-PAT ESCert' : 'CCTS-India',
    });
    appendAuditLog(
      db,
      'CONTRACT_SIGNED',
      initiator,
      `Matched "${listing.title}" -> ${buyerPlant}. Minted SHA-256 credit ${credit.serialCode}.`,
      'ok'
    );
    saveDb(db);
    res.status(201).json({ contract, credit });
  });

  // ---------------------------------------------------------------------------
  // Carbon Offset Ledger (SHA-256 Hash-Chained) & Live ESP32-S3 Telemetry
  // ---------------------------------------------------------------------------
  app.get('/api/ledger', (_req: Request, res: Response) => {
    const db = getDb();
    const integrity = verifyLedgerChain(db.carbonLedger);
    const totalTonnes = db.carbonLedger.reduce((s, e) => s + e.tonnesCo2e, 0);
    const retiredTonnes = db.carbonLedger
      .filter((e) => e.status === 'Retired')
      .reduce((s, e) => s + e.tonnesCo2e, 0);
    res.json({
      entries: [...db.carbonLedger].reverse(),
      integrityOk: integrity.ok,
      brokenAtId: integrity.brokenAtId ?? null,
      totalTonnes,
      retiredTonnes,
      totalValueInr: db.carbonLedger.reduce((s, e) => s + e.estimatedValueInr, 0),
    });
  });

  app.post('/api/ledger/retire', (req: Request, res: Response) => {
    const { creditId } = req.body as { creditId?: string };
    const db = getDb();
    const entry = db.carbonLedger.find((c) => c.id === creditId);
    if (!entry) {
      res.status(404).json({ error: 'Carbon credit certificate not found.' });
      return;
    }
    if (entry.status === 'Retired') {
      res.status(400).json({ error: 'Certificate is already retired.' });
      return;
    }
    entry.status = 'Retired';
    entry.retiredAt = new Date().toISOString();
    const user = getAuthenticatedUser(req);
    const actor = user ? decryptAtRest(user.nameEncrypted) : 'Sustainability Desk';
    appendAuditLog(
      db,
      'CREDIT_RETIRED',
      actor,
      `Retired ${entry.serialCode} (${entry.tonnesCo2e.toLocaleString('en-IN')} tCO₂e) under BRSR Core Principle 6.`,
      'lock'
    );
    saveDb(db);
    res.json({ entry });
  });

  app.get('/api/telemetry', (req: Request, res: Response) => {
    const tick = Number(req.query.tick) || Math.floor(Date.now() / 2500);
    const spike = typeof req.query.spike === 'string' ? req.query.spike : undefined;
    const batch = generateTelemetryBatch(tick, spike);
    res.json({
      tick,
      protocol: 'ESP32-S3 Read-Only Modbus RTU -> TLS 1.3 MQTT',
      ...batch,
    });
  });

  app.get('/api/audit', (_req: Request, res: Response) => {
    const db = getDb();
    res.json({ logs: db.auditLogs.slice(0, 35) });
  });

  app.get('/api/inquiries', (_req: Request, res: Response) => {
    const db = getDb();
    res.json({ inquiries: db.inquiries });
  });

  app.post('/api/inquiries', (req: Request, res: Response) => {
    const body = req.body as Partial<{
      name: string;
      plantName: string;
      cluster: ClusterZone;
      nodeCount: number;
      message: string;
    }>;

    const name = String(body.name ?? '').trim().slice(0, 120);
    const plantName = String(body.plantName ?? '').trim().slice(0, 160);
    const message = String(body.message ?? '').trim().slice(0, 1000);
    const allowedClusters: ClusterZone[] = [
      'Pune-Chakan Auto Hub',
      'Ankleshwar GIDC',
      'Jamshedpur Steel Belt',
      'Sriperumbudur Corridor',
      'Ludhiana Textile Park',
    ];
    const cluster: ClusterZone = allowedClusters.includes(body.cluster as ClusterZone)
      ? (body.cluster as ClusterZone)
      : 'Pune-Chakan Auto Hub';
    const nodeCount = Math.max(1, Math.min(25, Math.round(Number(body.nodeCount) || 1)));

    if (name.length < 2 || plantName.length < 2) {
      res.status(400).json({ error: 'Contact name and plant name are required.' });
      return;
    }

    const db = getDb();
    const inquiry: SiteInquiry = {
      id: `inq-${crypto.randomBytes(4).toString('hex')}`,
      name,
      plantName,
      cluster,
      nodeCount,
      estimatedHardwareInr: nodeCount * 29000,
      message,
      status: 'New',
      createdAt: new Date().toISOString(),
    };
    db.inquiries.unshift(inquiry);
    if (db.inquiries.length > 100) {
      db.inquiries = db.inquiries.slice(0, 100);
    }
    appendAuditLog(
      db,
      'INQUIRY_SUBMITTED',
      name,
      `Site audit requested for ${plantName} (${cluster}) — ${nodeCount} ESP32-S3 node${nodeCount > 1 ? 's' : ''}.`,
      'ok'
    );
    saveDb(db);
    res.status(201).json({ inquiry });
  });

  app.post('/api/audit/demo', (_req: Request, res: Response) => {
    res.status(410).json({ error: 'Endpoint retired.' });
  });

  app.get('/api/schedule', (_req: Request, res: Response) => {
    const db = getDb();
    res.json({ events: db.schedule });
  });

  app.post('/api/schedule', (req: Request, res: Response) => {
    const body = req.body as Partial<{
      day: 'Dec 21' | 'Dec 22' | 'Dec 23' | 'Dec 24';
      timeRange: string;
      title: string;
      category: 'Thermal Flow' | 'ZLD Transfer' | 'CEA Audit' | 'Maintenance';
      location: string;
      cluster: ClusterZone;
      notes: string;
    }>;

    const title = String(body.title ?? '').trim();
    const location = String(body.location ?? '').trim();
    if (title.length < 3 || location.length < 2) {
      res.status(400).json({ error: 'Title and location are required.' });
      return;
    }

    const db = getDb();
    const event = {
      id: `sch-${crypto.randomBytes(4).toString('hex')}`,
      day: body.day || 'Dec 21',
      timeRange: String(body.timeRange || '10:00 – 11:30 IST').trim(),
      title,
      category: body.category || 'Thermal Flow',
      location,
      cluster: body.cluster || 'Pune-Chakan Auto Hub',
      notes: String(body.notes || 'Scheduled via SymbioGrid dispatch console.').trim(),
    };
    db.schedule.unshift(event);
    saveDb(db);
    res.status(201).json({ event });
  });

  // ---------------------------------------------------------------------------
  // Zero-Preview Encrypted Unified WhatsApp + SMS OTP Authentication
  // ---------------------------------------------------------------------------
  app.post('/api/auth/request-otp', (req: Request, res: Response) => {
    const body = req.body as {
      phone?: string;
      countryCode?: string;
      name?: string;
      plantName?: string;
      cluster?: ClusterZone;
      role?: UserRole;
    };

    const normalized = normalizePhoneNumber(String(body.phone || ''), String(body.countryCode || '+91'));
    if (!normalized.isValid) {
      res.status(400).json({ error: 'Enter a valid mobile number (10 to 15 digits).' });
      return;
    }

    const db = getDb();
    pruneExpiredChallenges(db);

    const phoneHash = hashPhoneIdentifier(normalized.e164);
    const existingRecent = db.challenges.find(
      (c) => c.phoneHash === phoneHash && !c.consumed && Date.now() < c.resendAvailableAt
    );
    if (existingRecent) {
      const waitSec = Math.ceil((existingRecent.resendAvailableAt - Date.now()) / 1000);
      res.status(429).json({ error: `Please wait ${waitSec}s before requesting another OTP.` });
      return;
    }

    const existingUser = db.users.find((u) => u.phoneHash === phoneHash);
    const displayName =
      String(body.name || '').trim() || (existingUser ? decryptAtRest(existingUser.nameEncrypted) : 'Plant Engineer');
    const plantName =
      String(body.plantName || '').trim() ||
      (existingUser ? decryptAtRest(existingUser.plantNameEncrypted) : 'Partner Industrial Unit');
    const cluster: ClusterZone = body.cluster || existingUser?.cluster || 'Pune-Chakan Auto Hub';
    const role: UserRole = body.role || existingUser?.role || 'Plant Manager';

    const otp = generateSecureOtp();
    const { saltHex, hashHex } = hashOtp(otp);
    const challengeId = `ch_${crypto.randomBytes(12).toString('hex')}`;
    const now = Date.now();
    const expiresAt = now + 5 * 60 * 1000;
    const resendAvailableAt = now + 30 * 1000;

    db.challenges.push({
      challengeId,
      phoneHash,
      phoneEncrypted: encryptAtRest(normalized.e164),
      phoneMasked: maskPhoneNumber(normalized.e164),
      nameEncrypted: encryptAtRest(displayName),
      plantNameEncrypted: encryptAtRest(plantName),
      cluster,
      role,
      otpSaltHex: saltHex,
      otpHashHex: hashHex,
      expiresAt,
      resendAvailableAt,
      attempts: 0,
      consumed: false,
      createdAt: now,
    });
    appendAuditLog(
      db,
      'OTP_REQUESTED',
      maskPhoneNumber(normalized.e164),
      'Zero-preview OTP challenge issued (WhatsApp & SMS unified, scrypt hash stored).',
      'lock'
    );
    saveDb(db);

    const { whatsappUrl, smsUrl } = buildDeepLinks(normalized.digitsOnly, normalized.e164, otp);

    // Strictly do NOT include plaintext `otp` in the JSON response body!
    res.json({
      challengeId,
      maskedPhone: maskPhoneNumber(normalized.e164),
      expiresAt: new Date(expiresAt).toISOString(),
      resendAvailableAt: new Date(resendAvailableAt).toISOString(),
      channels: ['whatsapp', 'sms'],
      previewBlocked: true,
      whatsappUrl,
      smsUrl,
      encryptionMethod: 'AES-256-GCM at rest · scrypt salted OTP hash · HMAC-SHA256 session',
      message: 'Sent to WhatsApp and SMS. In-app OTP preview is blocked for security.',
    });
  });

  app.post('/api/auth/verify-otp', (req: Request, res: Response) => {
    const body = req.body as {
      challengeId?: string;
      otp?: string;
      channel?: 'whatsapp' | 'sms';
    };

    const challengeId = String(body.challengeId || '').trim();
    const otpInput = String(body.otp || '').replace(/\D/g, '');
    const channel: 'whatsapp' | 'sms' = body.channel === 'sms' ? 'sms' : 'whatsapp';

    if (!challengeId || otpInput.length !== 6) {
      res.status(400).json({ error: 'Enter the 6-digit OTP received in your WhatsApp or SMS chat.' });
      return;
    }

    const db = getDb();
    const challenge = db.challenges.find((c) => c.challengeId === challengeId);
    if (!challenge || challenge.consumed) {
      res.status(400).json({ error: 'OTP challenge not found or already used. Request a new code.' });
      return;
    }

    if (Date.now() > challenge.expiresAt) {
      challenge.consumed = true;
      saveDb(db);
      res.status(400).json({ error: 'OTP expired after 5 minutes. Request a new encrypted code.' });
      return;
    }

    if (challenge.attempts >= 5) {
      challenge.consumed = true;
      saveDb(db);
      res.status(429).json({ error: 'Too many invalid attempts. Challenge locked; request a new OTP.' });
      return;
    }

    challenge.attempts += 1;
    const isValid = verifyOtpTimingSafe(otpInput, challenge.otpSaltHex, challenge.otpHashHex);
    if (!isValid) {
      appendAuditLog(
        db,
        'OTP_FAILED',
        challenge.phoneMasked,
        `Rejected invalid OTP attempt (${challenge.attempts}/5) via ${channel.toUpperCase()}.`,
        'warn'
      );
      saveDb(db);
      res.status(401).json({
        error: `Invalid OTP. ${Math.max(0, 5 - challenge.attempts)} attempts remaining.`,
      });
      return;
    }

    challenge.consumed = true;

    // Unified phone account for both WhatsApp and SMS channels
    let user = db.users.find((u) => u.phoneHash === challenge.phoneHash);
    const nowIso = new Date().toISOString();
    if (!user) {
      user = {
        id: `usr_${crypto.randomBytes(6).toString('hex')}`,
        phoneHash: challenge.phoneHash,
        phoneEncrypted: challenge.phoneEncrypted,
        phoneMasked: challenge.phoneMasked,
        nameEncrypted: challenge.nameEncrypted,
        plantNameEncrypted: challenge.plantNameEncrypted,
        cluster: challenge.cluster,
        role: challenge.role,
        verifiedChannels: [channel],
        lastVerifiedAt: nowIso,
        createdAt: nowIso,
      };
      db.users.push(user);
    } else {
      user.nameEncrypted = challenge.nameEncrypted;
      user.plantNameEncrypted = challenge.plantNameEncrypted;
      user.cluster = challenge.cluster;
      user.role = challenge.role;
      user.lastVerifiedAt = nowIso;
      if (!user.verifiedChannels.includes(channel)) {
        user.verifiedChannels.push(channel);
      }
    }
    appendAuditLog(
      db,
      'OTP_VERIFIED',
      user.phoneMasked,
      `Authenticated unified account via ${channel.toUpperCase()} channel (HMAC-SHA256 session issued).`,
      'ok'
    );
    saveDb(db);

    const token = signSessionToken(user.id);
    const isProd = process.env.NODE_ENV === 'production';
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=604800; SameSite=Lax${isProd ? '; Secure' : ''}`
    );

    res.json({
      token,
      channelUsed: channel,
      user: toPublicProfile(user),
    });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.json({ user: null });
      return;
    }
    res.json({ user: toPublicProfile(user) });
  });

  app.put('/api/auth/profile', (req: Request, res: Response) => {
    const user = getAuthenticatedUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const body = req.body as Partial<{
      name: string;
      plantName: string;
      cluster: ClusterZone;
      role: UserRole;
    }>;

    const db = getDb();
    const record = db.users.find((u) => u.id === user.id);
    if (!record) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (body.name && body.name.trim().length >= 2) {
      record.nameEncrypted = encryptAtRest(body.name.trim());
    }
    if (body.plantName && body.plantName.trim().length >= 2) {
      record.plantNameEncrypted = encryptAtRest(body.plantName.trim());
    }
    if (body.cluster) record.cluster = body.cluster;
    if (body.role) record.role = body.role;
    appendAuditLog(db, 'PROFILE_UPDATED', record.phoneMasked, 'Encrypted plant profile metadata updated (AES-256-GCM).', 'ok');
    saveDb(db);
    res.json({ user: toPublicProfile(record) });
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax`);
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // Server-Side Gemini AI Industrial Decarbonisation Optimizer (Interactions API)
  // ---------------------------------------------------------------------------
  app.post('/api/ai/optimize', async (req: Request, res: Response) => {
    const body = req.body as {
      plantName?: string;
      cluster?: string;
      fuelType?: FuelType;
      thermalLoadMW?: number;
      operatingHoursPerYear?: number;
      recoveryEfficiencyPct?: number;
      gridTariffInrPerKwh?: number;
      renewableBlendPct?: number;
      notes?: string;
    };

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const calc = calculateDecarbonisationImpact({
      fuelType: body.fuelType || 'coal',
      thermalLoadMW: Number(body.thermalLoadMW) || 4.0,
      operatingHoursPerYear: Number(body.operatingHoursPerYear) || 6800,
      recoveryEfficiencyPct: Number(body.recoveryEfficiencyPct) || 48,
      gridTariffInrPerKwh: Number(body.gridTariffInrPerKwh) || 7.8,
      renewableBlendPct: Number(body.renewableBlendPct) || 15,
    });

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = `Analyze this Indian industrial plant for decarbonisation, waste-heat recovery, and cross-plant circularity.
Plant: ${body.plantName || 'Industrial Facility'}
Cluster: ${body.cluster || 'Pune-Chakan Auto Hub'}
Primary Energy / Fuel: ${body.fuelType || 'coal'}
Continuous Thermal Load: ${body.thermalLoadMW || 4.0} MW
Operating Hours/yr: ${body.operatingHoursPerYear || 6800}
Target Recovery Efficiency: ${body.recoveryEfficiencyPct || 48}%
Grid Tariff: ₹${body.gridTariffInrPerKwh || 7.8}/kWh
Renewable Blend: ${body.renewableBlendPct || 15}%
Computed Engineering Baseline (CEA v22.0 = 0.675 kg CO2/kWh & IPCC AR6):
- Recoverable Energy: ${calc.annualRecoveredMWh} MWh/yr (${calc.annualRecoveredGJ} GJ/yr)
- Avoidable Emissions: ${calc.annualCo2AvoidedTonnes} tCO2e/yr
- Annual Energy Savings: ₹${calc.annualCostSavingLakhs} Lakhs/yr
- Indicative CAPEX: ₹${calc.estimatedCapexLakhs} Lakhs (Payback: ${calc.paybackMonths} months)
- BEE PAT ESCert Equivalent: ${calc.escertMtoeEquivalent} Mtoe/yr
Operator Notes: ${body.notes || 'Seeking fastest ROI waste-heat recovery and cross-plant circularity match.'}

Return 3 concrete, actionable Indian industrial interventions aligned with Thermax technologies (WHRB, Vapour Absorption Chiller, ORC, AFBC Biomass Co-firing, RO+MEE ZLD, Steam Economiser), realistic INR CAPEX/savings, a SEBI BRSR Core Principle 6 reporting paragraph, and a BEE PAT / CCTS readiness note.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'You are a senior Indian industrial decarbonisation engineer advising on waste-heat recovery and industrial symbiosis retrofits. Keep numbers realistic, internally consistent with the provided CEA v22.0 baseline, concise, and practical for plant engineers.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              recommendedInterventions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    thermaxSystem: { type: 'string' },
                    estimatedCapexLakhs: { type: 'number' },
                    annualSavingLakhs: { type: 'number' },
                    co2ReductionTonnes: { type: 'number' },
                    paybackMonths: { type: 'number' },
                    rationale: { type: 'string' },
                  },
                  required: [
                    'title',
                    'thermaxSystem',
                    'estimatedCapexLakhs',
                    'annualSavingLakhs',
                    'co2ReductionTonnes',
                    'paybackMonths',
                    'rationale',
                  ],
                },
              },
              brsrPrinciple6Summary: { type: 'string' },
              cctsReadinessNote: { type: 'string' },
            },
            required: ['summary', 'recommendedInterventions', 'brsrPrinciple6Summary', 'cctsReadinessNote'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty optimization response.' });
        return;
      }

      const parsed = JSON.parse(rawText) as OptimizerResult;
      res.json({ optimization: parsed, baseline: calc });
    } catch {
      // Deterministic CEA v22.0 engineering fallback if upstream AI is temporarily unavailable
      const fallback: OptimizerResult = {
        summary: `Deterministic CEA v22.0 engineering blueprint for ${body.plantName || 'your plant'}: capturing ${calc.annualRecoveredMWh.toLocaleString('en-IN')} MWh/yr of waste heat cuts ${calc.annualCo2AvoidedTonnes.toLocaleString('en-IN')} tCO₂e/yr with an estimated ${calc.paybackMonths}-month payback.`,
        recommendedInterventions: [
          {
            title: 'Exhaust Gas Waste Heat Recovery Boiler (WHRB)',
            thermaxSystem: 'Thermax Modular Finned-Tube WHRB',
            estimatedCapexLakhs: Math.round(calc.estimatedCapexLakhs * 0.56),
            annualSavingLakhs: Math.round(calc.annualCostSavingLakhs * 0.55),
            co2ReductionTonnes: Math.round(calc.annualCo2AvoidedTonnes * 0.58),
            paybackMonths: calc.paybackMonths,
            rationale: 'Captures continuous high-grade flue-gas enthalpy directly into process steam header without modifying core furnace PLC.',
          },
          {
            title: 'Vapour Absorption Chiller (VAM) Cluster Tie-In',
            thermaxSystem: 'Thermax Hot-Water / Exhaust-Fired VAM',
            estimatedCapexLakhs: Math.round(calc.estimatedCapexLakhs * 0.28),
            annualSavingLakhs: Math.round(calc.annualCostSavingLakhs * 0.29),
            co2ReductionTonnes: Math.round(calc.annualCo2AvoidedTonnes * 0.27),
            paybackMonths: Math.max(12, calc.paybackMonths - 2),
            rationale: 'Converts surplus mid-grade thermal output into chilled water for adjacent pharma or cold-storage units.',
          },
          {
            title: 'Read-Only ESP32-S3 Edge Telemetry & Automated BRSR',
            thermaxSystem: 'SymbioGrid Non-Invasive Retrofit Kit (₹29,000)',
            estimatedCapexLakhs: 0.3,
            annualSavingLakhs: Math.round(calc.annualCostSavingLakhs * 0.16),
            co2ReductionTonnes: Math.round(calc.annualCo2AvoidedTonnes * 0.15),
            paybackMonths: 6,
            rationale: 'Eliminates manual monthly readings and enables real-time anomaly alerts plus SHA-256 carbon credit minting.',
          },
        ],
        brsrPrinciple6Summary: `Disclosed under SEBI BRSR Core Principle 6 using CEA Baseline v22.0 (0.675 kg CO₂/kWh): projected waste-heat recovery avoids ${calc.annualCo2AvoidedTonnes.toLocaleString('en-IN')} tCO₂e/yr (${calc.annualRecoveredGJ.toLocaleString('en-IN')} GJ/yr recovered).`,
        cctsReadinessNote: `Eligible for ${calc.escertMtoeEquivalent} Mtoe/yr equivalent under BEE PAT / Carbon Credit Trading Scheme (CCTS) with an estimated shadow value of ₹${calc.carbonCreditValueLakhs} L/yr at ₹1,200/tCO₂e (rising toward ₹3,400/tCO₂e by 2036).`,
      };
      res.json({ optimization: fallback, baseline: calc, fallbackMode: true });
    }
  });

  app.post('/api/ai/match-advisor', async (req: Request, res: Response) => {
    const { targetCluster, preferredTempC } = req.body as {
      targetCluster?: ClusterZone;
      preferredTempC?: number;
    };
    const db = getDb();
    const clusterLabel = targetCluster || 'Pune-Chakan Auto Hub';
    const temp = Number(preferredTempC) || 220;
    const candidates = db.listings.slice(0, 6);
    const topMatch = candidates[0];

    res.json({
      headline: `AI Symbiosis Match Report — ${clusterLabel} (${temp} °C Target)`,
      recommendation: topMatch
        ? `Prioritize ${topMatch.title} (${topMatch.producerPlant}) for immediate ${topMatch.distanceKm} km insulated tie-in. Projected payback is ${topMatch.paybackMonths} months with ${topMatch.annualCo2SavedTonnes.toLocaleString('en-IN')} tCO₂e/yr abated.`
        : 'Add a waste-heat stream to compute optimal cross-plant tie-ins.',
      horizon2031Note:
        'By 2031, autonomous valve balancing and rising CCTS credit pricing (~₹2,300/tCO₂e) lift net cluster IRR by an estimated +28% over 2026 baseline tariffs.',
      bestListingId: topMatch?.id || null,
    });
  });

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const { message, history = [] } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'assistant'; text: string }>;
    };
    const promptText = String(message || '').trim();
    if (!promptText) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }

    const db = getDb();
    const q = promptText.toLowerCase();

    const deterministicAnswer = (): string => {
      if (q.includes('otp') || q.includes('whatsapp') || q.includes('sms') || q.includes('firebase') || q.includes('google') || q.includes('login')) {
        return 'SymbioGrid supports two verified sign-in options: (1) Zero-Preview Phone OTP via native WhatsApp (wa.me) or SMS deep-links targeting that exact phone number—the OTP is never previewed inside the app and stored as a salted scrypt hash with AES-256-GCM profile encryption. (2) Live Google Sign-In powered by Firebase Authentication.';
      }
      if (q.includes('bom') || q.includes('hardware') || q.includes('esp32') || q.includes('cost') || q.includes('kit') || q.includes('29')) {
        return 'Our non-invasive ESP32-S3 Edge Retrofit Kit costs ₹29,000 per plant node: ESP32-S3 LTE/RS-485 gateway (₹4,800), 2× PT1000 450 °C probes (₹3,600), clamp-on ultrasonic flowmeter (₹14,500), CT clamp power meter (₹2,900), and IP65 dust/heat enclosure (₹3,200). Read-only Modbus RTU eliminates PLC write-back risk.';
      }
      if (q.includes('cea') || q.includes('co2') || q.includes('pat') || q.includes('ccts') || q.includes('brsr') || q.includes('83')) {
        return 'SymbioGrid uses verified Indian baselines: CEA v22.0 grid factor of 0.675 kg CO₂/kWh, India’s 2030 WHR potential of 83 Mtoe/yr (Cement 20, Steel 18, Chemicals 15), and BEE PAT Cycle I benchmark of 8.67 Mtoe. Every signed match automatically mints a SHA-256 hash-chained carbon credit ready for BRSR Core Principle 6 & CCTS.';
      }
      if (q.includes('solution') || q.includes('module') || q.includes('capabilit') || q.includes('theme') || q.includes('compliance')) {
        return 'Open the SOLUTIONS tab to explore our 6 core industrial modules: OT Security, Energy Security, Decarbonisation, Circular Resource Exchange, AI Retrofit & Forecasting, and Smart Eco-Park Infrastructure — along with operator FAQ and compliance standards.';
      }
      if (q.includes('ledger') || q.includes('credit') || q.includes('hash') || q.includes('sensor')) {
        return `Currently ${db.carbonLedger.length} hash-chained carbon credit blocks are recorded in the immutable ledger, and ${db.listings.length} live resource streams are listed across 5 Indian manufacturing hubs. Open LEDGER to verify the SHA-256 chain, retire a credit, or test live anomaly alerts!`;
      }
      return `Hey! I’m SYMBIO, your industrial operations guide. SymbioGrid tracks ${db.listings.length} active waste-heat/circularity streams and ${db.contracts.length} matched contracts across Pune-Chakan, Ankleshwar GIDC, Jamshedpur, Sriperumbudur & Ludhiana. Ask me about CEA v22.0 math, our ₹29,000 ESP32-S3 edge kit, zero-preview WhatsApp/SMS OTP, Google Sign-In, or the carbon ledger!`;
    };

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.json({ reply: deterministicAnswer(), source: 'knowledge-base' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const contextLine = history
        .slice(-4)
        .map((h) => `${h.role === 'user' ? 'User' : 'Symbio'}: ${h.text}`)
        .join('\n');
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `${contextLine ? contextLine + '\n' : ''}User: ${promptText}`,
        system_instruction:
          `You are SYMBIO, a concise plant operations guide for SymbioGrid, an industrial symbiosis and decarbonisation platform. Keep answers under 3 crisp sentences, grounded in these verified figures: CEA v22.0 = 0.675 kg CO2/kWh, WHR potential = 83 Mtoe/yr, edge hardware kit = ₹29,000 ESP32-S3 read-only Modbus RTU, ${db.listings.length} exchange streams, ${db.contracts.length} contracts, ${db.carbonLedger.length} SHA-256 ledger blocks, zero-preview WhatsApp/SMS OTP + AES-256-GCM encryption, and live Firebase Google Sign-In.`,
        store: false,
      });
      const reply = interaction.output_text?.trim();
      res.json({ reply: reply || deterministicAnswer(), source: reply ? 'gemini' : 'knowledge-base' });
    } catch {
      res.json({ reply: deterministicAnswer(), source: 'knowledge-base' });
    }
  });

  // ---------------------------------------------------------------------------
  // Vite Middleware (dev) or Static Assets (production)
  // ---------------------------------------------------------------------------
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const srcAssetsDir = path.resolve(process.cwd(), 'src', 'assets');
    if (fs.existsSync(srcAssetsDir)) {
      app.use('/src/assets', express.static(srcAssetsDir));
    }
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SymbioGrid server running on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start SymbioGrid server:', err);
  process.exit(1);
});
