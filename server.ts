import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { GoogleGenAI } from '@google/genai';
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
} from './server/crypto.ts';
import {
  appendAuditLog,
  getDb,
  mintLedgerCredit,
  pruneExpiredChallenges,
  saveDb,
  verifyLedgerChain,
  type StoredUserRecord,
} from './server/db.ts';
import {
  CEA_GRID_FACTOR_V22,
  calculateDecarbonisationImpact,
  maskPhoneNumber,
  normalizePhoneNumber,
  type FuelType,
} from './src/lib/emissions.ts';
import { generateTelemetryBatch } from './src/lib/symbiosisEngine.ts';
import {
  COMPREHENSIVE_FAQS,
  INDUSTRIAL_HUBS,
  SOLUTIONS_MODULES,
  type GlobalSearchGroup,
  type GlobalSearchHit,
} from './src/lib/knowledgeBase.ts';
import { COMPLIANCE_STANDARDS, HARDWARE_BOM } from './src/lib/twinData.ts';
import {
  ALL_CLUSTERS,
  type ClusterZone,
  type OptimizerResult,
  type SiteInquiry,
  type StreamCategory,
  type UserProfile,
  type UserRole,
} from './src/lib/types.ts';
import { IMG_CEMENT, IMG_SOLAR_BIOMASS, IMG_TURBINE, IMG_ZLD } from './server/seedData.ts';

const PORT = Number(process.env.PORT || 3000);
const COOKIE_NAME = 'symbio_session';

// Audio transcription requires v1beta (SDK 3.0+ defaults to v1).
const audioAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const TRANSCRIBE_ALLOWED_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/aac',
]);
const TRANSCRIBE_MAX_BYTES = 4.5 * 1024 * 1024;
const DEVANAGARI_RE = /[\u0900-\u097F]/;
const transcribeRateBuckets = new Map<string, { count: number; resetAt: number }>();
const ttsRateBuckets = new Map<string, { count: number; resetAt: number }>();
const otpDispatchRateBuckets = new Map<string, { count: number; resetAt: number }>();

const globalApiRateBuckets = new Map<string, { count: number; resetAt: number }>();
const otpRequestRateBuckets = new Map<string, { count: number; resetAt: number }>();
const otpVerifyRateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkFixedRateLimit(
  buckets: Map<string, { count: number; resetAt: number }>,
  ip: string,
  maxPerMinute: number
): boolean {
  const now = Date.now();
  if (buckets.size > 2000) {
    for (const [key, entry] of buckets) {
      if (now >= entry.resetAt) buckets.delete(key);
    }
    if (buckets.size > 4000) buckets.clear();
  }
  const bucket = buckets.get(ip);
  if (!bucket || now >= bucket.resetAt) {
    buckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (bucket.count >= maxPerMinute) return false;
  bucket.count += 1;
  return true;
}

function checkTranscribeRateLimit(ip: string): boolean {
  return checkFixedRateLimit(transcribeRateBuckets, ip, 20);
}

function isSameOriginOrLocal(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (!host) return true;
  try {
    const parsed = new URL(origin);
    return parsed.host === host;
  } catch {
    return false;
  }
}

async function trySendViaServerGateways(
  e164: string,
  digitsOnly: string,
  otp: string
): Promise<Array<'whatsapp' | 'sms'>> {
  const delivered: Array<'whatsapp' | 'sms'> = [];
  const messageText = formatOtpMessage(otp);

  const waToken = process.env.WHATSAPP_CLOUD_TOKEN?.trim();
  const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (waToken && waPhoneId) {
    try {
      const resp = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(waPhoneId)}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${waToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: digitsOnly,
          type: 'text',
          text: { body: messageText },
        }),
      });
      if (resp.ok) delivered.push('whatsapp');
    } catch {
      // Gateway unreachable; fall back cleanly to single-use native handoff
    }
  }

  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFrom = process.env.TWILIO_FROM_NUMBER?.trim();
  if (twilioSid && twilioToken && twilioFrom) {
    try {
      const params = new URLSearchParams({
        To: e164,
        From: twilioFrom,
        Body: messageText,
      });
      const authHeader = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
      const resp = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
        }
      );
      if (resp.ok) delivered.push('sms');
    } catch {
      // Gateway unreachable; fall back cleanly to single-use native handoff
    }
  }

  return delivered;
}

function normalizeAudioMime(rawMime: string | undefined): string {
  const base = String(rawMime || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (base === 'audio/mp3') return 'audio/mpeg';
  if (base === 'audio/x-wav') return 'audio/wav';
  if (base === 'audio/x-m4a') return 'audio/mp4';
  return base;
}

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
    encryptionScheme: 'Phone verified',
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
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers compatible with embedded preview iframes, voice mic, and Google Sign-In popups.
  app.use((req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), geolocation=(), payment=(), usb=(), microphone=(self)'
    );
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (req.secure || req.get('x-forwarded-proto') === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use('/api', (req: Request, res: Response, next) => {
    if (req.path === '/health') {
      next();
      return;
    }
    const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').toString();
    if (!checkFixedRateLimit(globalApiRateBuckets, clientIp, 180)) {
      res.status(429).json({ error: 'Too many requests. Please slow down and try again.' });
      return;
    }
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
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
      'Visakhapatnam Steel & Port Hub',
      'Ahmedabad-Vapi Chemical Corridor',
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

    const allowedDays = ['Dec 21', 'Dec 22', 'Dec 23', 'Dec 24'] as const;
    const allowedCategories = ['Thermal Flow', 'ZLD Transfer', 'CEA Audit', 'Maintenance'] as const;
    const safeDay = allowedDays.includes(body.day as (typeof allowedDays)[number])
      ? (body.day as (typeof allowedDays)[number])
      : 'Dec 21';
    const safeCategory = allowedCategories.includes(
      body.category as (typeof allowedCategories)[number]
    )
      ? (body.category as (typeof allowedCategories)[number])
      : 'Thermal Flow';
    const safeCluster: ClusterZone = ALL_CLUSTERS.includes(body.cluster as ClusterZone)
      ? (body.cluster as ClusterZone)
      : 'Pune-Chakan Auto Hub';

    const db = getDb();
    const event = {
      id: `sch-${crypto.randomBytes(4).toString('hex')}`,
      day: safeDay,
      timeRange: String(body.timeRange || '10:00 – 11:30 IST').trim().slice(0, 60),
      title: title.slice(0, 140),
      category: safeCategory,
      location: location.slice(0, 120),
      cluster: safeCluster,
      notes: String(body.notes || 'Scheduled via SymbioGrid dispatch console.').trim().slice(0, 500),
    };
    db.schedule.unshift(event);
    saveDb(db);
    res.status(201).json({ event });
  });

  // ---------------------------------------------------------------------------
  // Encrypted Unified WhatsApp + SMS OTP Authentication
  // ---------------------------------------------------------------------------
  app.post('/api/auth/request-otp', async (req: Request, res: Response) => {
    const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').toString();
    if (!checkFixedRateLimit(otpRequestRateBuckets, clientIp, 10)) {
      res.status(429).json({ error: 'Too many OTP requests. Please wait a minute.' });
      return;
    }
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
    const clusterCandidate = body.cluster || existingUser?.cluster || 'Pune-Chakan Auto Hub';
    const cluster: ClusterZone = ALL_CLUSTERS.includes(clusterCandidate)
      ? clusterCandidate
      : 'Pune-Chakan Auto Hub';
    const role: UserRole = body.role || existingUser?.role || 'Plant Manager';

    const otp = generateSecureOtp();
    const { saltHex, hashHex } = hashOtp(otp);
    const gatewayDelivered = await trySendViaServerGateways(normalized.e164, normalized.digitsOnly, otp);
    const allDeliveredViaGateway =
      gatewayDelivered.includes('whatsapp') && gatewayDelivered.includes('sms');
    const otpEncrypted = allDeliveredViaGateway ? undefined : encryptAtRest(otp);
    const dispatchToken = crypto.randomBytes(24).toString('base64url');
    const dispatchTokenHash = hashDispatchToken(dispatchToken);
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
      otpEncrypted,
      dispatchTokenHash,
      launchedChannels: [],
      launchCounts: { whatsapp: 0, sms: 0 },
      gatewayDelivered,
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
      gatewayDelivered.length > 0
        ? `Verification code dispatched via ${gatewayDelivered.join(' & ').toUpperCase()}.`
        : 'Verification code challenge created for WhatsApp & SMS sign-in.',
      'lock'
    );
    saveDb(db);

    const { whatsappChatUrl, smsChatUrl } = buildCleanChatLinks(normalized.digitsOnly, normalized.e164);

    // Strictly do NOT include plaintext `otp` or OTP-bearing URLs in the JSON response.
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.json({
      challengeId,
      dispatchToken,
      maskedPhone: maskPhoneNumber(normalized.e164),
      expiresAt: new Date(expiresAt).toISOString(),
      resendAvailableAt: new Date(resendAvailableAt).toISOString(),
      channels: ['whatsapp', 'sms'],
      previewBlocked: true,
      deliveryMode: gatewayDelivered.length > 0 ? 'gateway' : 'handoff',
      gatewayDelivered,
      whatsappChatUrl,
      smsChatUrl,
      encryptionMethod: 'End-to-end encrypted verification',
      message:
        gatewayDelivered.length > 0
          ? 'Verification code sent to your WhatsApp & SMS inbox.'
          : 'Verification code ready. Open WhatsApp or Messages to continue.',
    });
  });

  // Single-use server-side HTTP 302 handoff to native WhatsApp / SMS app.
  // Accepts native HTML form POST so OTP never touches React state, DOM, href previews, or clipboard.
  app.post('/api/auth/launch', express.urlencoded({ extended: false }), (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (!isSameOriginOrLocal(req)) {
      res.status(403).type('text/plain').send('Cross-origin app handoff blocked.');
      return;
    }

    const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').toString();
    if (!checkFixedRateLimit(otpDispatchRateBuckets, clientIp, 15)) {
      res.status(429).type('text/plain').send('Too many launch requests. Please wait a minute.');
      return;
    }

    const body = req.body as { challengeId?: string; dispatchToken?: string; channel?: string };
    const challengeId = String(body.challengeId || '').trim();
    const dispatchToken = String(body.dispatchToken || '').trim();
    const channel: 'whatsapp' | 'sms' = body.channel === 'sms' ? 'sms' : 'whatsapp';

    if (!challengeId || !dispatchToken) {
      res.status(400).type('text/plain').send('Invalid app handoff request.');
      return;
    }

    const db = getDb();
    const challenge = db.challenges.find((c) => c.challengeId === challengeId);
    if (!challenge || challenge.consumed || !challenge.dispatchTokenHash) {
      res.status(410).type('text/plain').send('OTP challenge expired or already used. Request a new code.');
      return;
    }

    if (Date.now() > challenge.expiresAt) {
      challenge.consumed = true;
      challenge.otpEncrypted = undefined;
      challenge.dispatchTokenHash = undefined;
      saveDb(db);
      res.status(410).type('text/plain').send('OTP expired after 5 minutes. Request a new code.');
      return;
    }

    if (!verifyDispatchTokenTimingSafe(dispatchToken, challenge.dispatchTokenHash)) {
      res.status(403).type('text/plain').send('Unauthorized app handoff token.');
      return;
    }

    try {
      const e164 = decryptAtRest(challenge.phoneEncrypted);
      const digitsOnly = e164.replace(/\D/g, '');
      const { whatsappChatUrl, smsChatUrl } = buildCleanChatLinks(digitsOnly, e164);

      // If this channel was already delivered directly by server gateway, jump to the clean chat URL.
      if (challenge.gatewayDelivered?.includes(channel)) {
        res.redirect(302, channel === 'whatsapp' ? whatsappChatUrl : smsChatUrl);
        return;
      }

      const MAX_LAUNCHES_PER_CHANNEL = 3;
      challenge.launchedChannels = challenge.launchedChannels || [];
      challenge.launchCounts = challenge.launchCounts || {
        whatsapp: challenge.launchedChannels.includes('whatsapp') ? 1 : 0,
        sms: challenge.launchedChannels.includes('sms') ? 1 : 0,
      };
      if (challenge.launchCounts[channel] >= MAX_LAUNCHES_PER_CHANNEL || !challenge.otpEncrypted) {
        res.status(410).type('text/plain').send('Launch limit reached for this code. Request a new OTP to try again.');
        return;
      }

      const otpPlain = decryptAtRest(challenge.otpEncrypted);
      const targetUrl = buildNativeLaunchUrl(
        channel,
        digitsOnly,
        e164,
        otpPlain,
        req.get('user-agent') || ''
      );
      challenge.launchCounts[channel] += 1;
      if (!challenge.launchedChannels.includes(channel)) {
        challenge.launchedChannels.push(channel);
      }

      // Wipe encrypted OTP envelope once both WhatsApp & SMS reach their launch cap.
      if (
        challenge.launchCounts.whatsapp >= MAX_LAUNCHES_PER_CHANNEL &&
        challenge.launchCounts.sms >= MAX_LAUNCHES_PER_CHANNEL
      ) {
        challenge.otpEncrypted = undefined;
      }

      appendAuditLog(
        db,
        'OTP_REQUESTED',
        challenge.phoneMasked,
        `Opened ${channel.toUpperCase()} app for verification.`,
        'ok'
      );
      saveDb(db);
      res.redirect(302, targetUrl);
    } catch {
      res.status(500).type('text/plain').send('Could not launch app handoff. Request a new OTP.');
    }
  });

  // Token-protected native scheme resolver used strictly in-memory so mobile taps
  // fire whatsapp://send and sms: synchronously inside the user gesture (bypassing
  // ColorOS / Chrome / Safari POST->302 custom-scheme blocking without any web preview).
  app.post('/api/auth/launch-target', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (!isSameOriginOrLocal(req)) {
      res.status(403).json({ error: 'Cross-origin app handoff blocked.' });
      return;
    }

    const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').toString();
    if (!checkFixedRateLimit(otpDispatchRateBuckets, clientIp, 30)) {
      res.status(429).json({ error: 'Too many requests. Please wait a minute.' });
      return;
    }

    const body = req.body as { challengeId?: string; dispatchToken?: string };
    const challengeId = String(body.challengeId || '').trim();
    const dispatchToken = String(body.dispatchToken || '').trim();
    if (!challengeId || !dispatchToken) {
      res.status(400).json({ error: 'Missing verification challenge.' });
      return;
    }

    const db = getDb();
    const challenge = db.challenges.find((c) => c.challengeId === challengeId);
    if (!challenge || challenge.consumed || !challenge.dispatchTokenHash) {
      res.status(410).json({ error: 'OTP challenge expired or already used.' });
      return;
    }
    if (Date.now() > challenge.expiresAt) {
      challenge.consumed = true;
      challenge.otpEncrypted = undefined;
      challenge.dispatchTokenHash = undefined;
      saveDb(db);
      res.status(410).json({ error: 'OTP expired. Request a new code.' });
      return;
    }
    if (!verifyDispatchTokenTimingSafe(dispatchToken, challenge.dispatchTokenHash)) {
      res.status(403).json({ error: 'Unauthorized handoff token.' });
      return;
    }

    try {
      const e164 = decryptAtRest(challenge.phoneEncrypted);
      const digitsOnly = e164.replace(/\D/g, '');
      const { whatsappChatUrl, smsChatUrl } = buildCleanChatLinks(digitsOnly, e164);
      const ua = req.get('user-agent') || '';

      let whatsappUrl = whatsappChatUrl;
      let smsUrl = smsChatUrl;
      if (challenge.otpEncrypted) {
        const otpPlain = decryptAtRest(challenge.otpEncrypted);
        if (!challenge.gatewayDelivered?.includes('whatsapp')) {
          whatsappUrl = buildNativeLaunchUrl('whatsapp', digitsOnly, e164, otpPlain, ua);
        }
        if (!challenge.gatewayDelivered?.includes('sms')) {
          smsUrl = buildNativeLaunchUrl('sms', digitsOnly, e164, otpPlain, ua);
        }
      }

      res.json({ whatsappUrl, smsUrl });
    } catch {
      res.status(500).json({ error: 'Could not prepare app link.' });
    }
  });

  app.post('/api/auth/verify-otp', (req: Request, res: Response) => {
    const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').toString();
    if (!checkFixedRateLimit(otpVerifyRateBuckets, clientIp, 20)) {
      res.status(429).json({ error: 'Too many verification attempts. Please wait a minute.' });
      return;
    }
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
      challenge.otpEncrypted = undefined;
      challenge.dispatchTokenHash = undefined;
      saveDb(db);
      res.status(400).json({ error: 'OTP expired after 5 minutes. Request a new encrypted code.' });
      return;
    }

    if (challenge.attempts >= 5) {
      challenge.consumed = true;
      challenge.otpEncrypted = undefined;
      challenge.dispatchTokenHash = undefined;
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
    challenge.otpEncrypted = undefined;
    challenge.dispatchTokenHash = undefined;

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
      `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=604800; ${
        isProd ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax'
      }`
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
    if (!isSameOriginOrLocal(req)) {
      res.status(403).json({ error: 'Cross-origin profile update blocked.' });
      return;
    }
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

    const allowedRoles: UserRole[] = [
      'Plant Manager',
      'Sustainability Head',
      'By-Product Buyer',
      'Energy Auditor',
    ];
    const db = getDb();
    const record = db.users.find((u) => u.id === user.id);
    if (!record) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (body.name && body.name.trim().length >= 2) {
      record.nameEncrypted = encryptAtRest(body.name.trim().slice(0, 120));
    }
    if (body.plantName && body.plantName.trim().length >= 2) {
      record.plantNameEncrypted = encryptAtRest(body.plantName.trim().slice(0, 160));
    }
    if (body.cluster && ALL_CLUSTERS.includes(body.cluster)) record.cluster = body.cluster;
    if (body.role && allowedRoles.includes(body.role)) record.role = body.role;
    appendAuditLog(db, 'PROFILE_UPDATED', record.phoneMasked, 'Plant profile updated.', 'ok');
    saveDb(db);
    res.json({ user: toPublicProfile(record) });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    if (!isSameOriginOrLocal(req)) {
      res.status(403).json({ error: 'Cross-origin logout blocked.' });
      return;
    }
    const isProd = process.env.NODE_ENV === 'production';
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=; HttpOnly; Path=/; Max-Age=0; ${
        isProd ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax'
      }`
    );
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // Global Multi-Entity Search (Hubs, Streams, Contracts, Schedule, Ledger, BOM, Solutions, FAQs)
  // ---------------------------------------------------------------------------
  app.get('/api/search', (req: Request, res: Response) => {
    const rawQ = String(req.query.q || '').trim().slice(0, 100);
    const q = rawQ.toLowerCase();
    const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
    const matches = (...fields: Array<string | number | undefined>) => {
      if (tokens.length === 0) return true;
      const haystack = fields.filter((f) => f !== undefined && f !== null).join(' ').toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    };

    const db = getDb();
    const groups: GlobalSearchGroup[] = [];
    const pushGroup = (key: string, label: string, items: GlobalSearchHit[]) => {
      if (items.length > 0) {
        groups.push({ key, label, items: items.slice(0, q ? 8 : 3) });
      }
    };

    pushGroup(
      'hubs',
      'Industrial Clusters & Hubs',
      INDUSTRIAL_HUBS.filter((h) =>
        matches(h.name, h.state, h.sectorFocus, h.highlight, h.primaryStreams.join(' '), h.tempRangeC)
      ).map((h) => ({
        id: h.id,
        title: h.name,
        subtitle: `${h.state} · ${h.sectorFocus}`,
        meta: `${h.tempRangeC} · ${h.co2PotentialTonnesYr.toLocaleString('en-IN')} t/yr potential`,
        badge: `${h.activePlants} plants`,
        tab: h.targetTab,
      }))
    );

    pushGroup(
      'streams',
      'Symbiosis Waste Streams',
      db.listings
        .filter((l) =>
          matches(l.title, l.producerPlant, l.cluster, l.category, l.recommendedTech, l.quantityDisplay, l.status)
        )
        .map((l) => ({
          id: l.id,
          title: l.title,
          subtitle: `${l.producerPlant} · ${l.cluster}`,
          meta: `${l.quantityDisplay} · ${l.annualCo2SavedTonnes.toLocaleString('en-IN')} tCO₂e/yr`,
          badge: l.category,
          tab: 'exchange',
        }))
    );

    pushGroup(
      'contracts',
      'Active Exchange Contracts',
      db.contracts
        .filter((c) => matches(c.id, c.listingTitle, c.sellerPlant, c.buyerPlant, c.cluster, c.category, c.status))
        .map((c) => ({
          id: c.id,
          title: c.listingTitle,
          subtitle: `${c.sellerPlant} → ${c.buyerPlant}`,
          meta: `${c.annualCo2SavedTonnes.toLocaleString('en-IN')} tCO₂e/yr · ₹${c.annualValueLakhs} L`,
          badge: c.status,
          tab: 'exchange',
        }))
    );

    pushGroup(
      'schedule',
      'Live Dispatch Schedule',
      db.schedule
        .filter((s) => matches(s.title, s.location, s.cluster, s.category, s.day, s.notes))
        .map((s) => ({
          id: s.id,
          title: s.title,
          subtitle: `${s.location} · ${s.cluster}`,
          meta: `${s.day} · ${s.timeRange}`,
          badge: s.category,
          tab: 'schedule',
        }))
    );

    pushGroup(
      'ledger',
      'Carbon Credit Ledger',
      db.carbonLedger
        .filter((c) => matches(c.serialCode, c.sourcePlant, c.buyerPlant, c.cluster, c.standard, c.status, c.category))
        .map((c) => ({
          id: c.id,
          title: c.serialCode,
          subtitle: `${c.sourcePlant} → ${c.buyerPlant}`,
          meta: `${c.tonnesCo2e.toLocaleString('en-IN')} tCO₂e · ${c.standard}`,
          badge: c.status,
          tab: 'ledger',
        }))
    );

    pushGroup(
      'hardware',
      'Edge Hardware Kit & BOM',
      HARDWARE_BOM.filter((b) => matches(b.item, b.qty, b.costInr, b.purpose)).map((b, idx) => ({
        id: `bom-${idx}`,
        title: b.item,
        subtitle: b.purpose,
        meta: `${b.qty} · ${b.costInr}`,
        badge: 'ESP32 Kit',
        tab: 'blueprint',
      }))
    );

    const capabilityHits: GlobalSearchHit[] = [
      ...SOLUTIONS_MODULES.filter((m) =>
        matches(m.num, m.title, m.shortTag, m.summary, m.engineering, m.platformTool)
      ).map((m) => ({
        id: `mod-${m.num}`,
        title: `${m.num} · ${m.title}`,
        subtitle: m.summary,
        meta: m.shortTag,
        badge: 'Module',
        tab: 'themes' as const,
      })),
      ...COMPLIANCE_STANDARDS.filter((s) => matches(s.name, s.tier, s.tag)).map((s, idx) => ({
        id: `std-${idx}`,
        title: s.name,
        subtitle: `${s.tier} · ${s.tag}`,
        meta: 'Verified Benchmark',
        badge: 'Standard',
        tab: 'themes' as const,
      })),
    ];
    pushGroup('solutions', 'Capabilities & Standards', capabilityHits);

    pushGroup(
      'faqs',
      'Operator FAQs & Guides',
      COMPREHENSIVE_FAQS.filter((f) => matches(f.q, f.a, f.category, f.tags.join(' '))).map((f) => ({
        id: f.id,
        title: f.q,
        subtitle: f.a,
        meta: f.category,
        badge: 'FAQ',
        tab: 'themes',
      }))
    );

    const totalHits = groups.reduce((acc, g) => acc + g.items.length, 0);
    res.json({ query: rawQ, totalHits, groups });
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

Return 3 concrete, actionable Indian industrial interventions (WHRB, Vapour Absorption Chiller, ORC, AFBC Biomass Co-firing, RO+MEE ZLD, Steam Economiser), realistic INR CAPEX/savings, a SEBI BRSR Core Principle 6 reporting paragraph, and a BEE PAT / CCTS readiness note.`;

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
                    recommendedSystem: { type: 'string' },
                    estimatedCapexLakhs: { type: 'number' },
                    annualSavingLakhs: { type: 'number' },
                    co2ReductionTonnes: { type: 'number' },
                    paybackMonths: { type: 'number' },
                    rationale: { type: 'string' },
                  },
                  required: [
                    'title',
                    'recommendedSystem',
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
            recommendedSystem: 'Modular Finned-Tube WHRB System',
            estimatedCapexLakhs: Math.round(calc.estimatedCapexLakhs * 0.56),
            annualSavingLakhs: Math.round(calc.annualCostSavingLakhs * 0.55),
            co2ReductionTonnes: Math.round(calc.annualCo2AvoidedTonnes * 0.58),
            paybackMonths: calc.paybackMonths,
            rationale: 'Captures continuous high-grade flue-gas enthalpy directly into process steam header without modifying core furnace PLC.',
          },
          {
            title: 'Vapour Absorption Chiller (VAM) Cluster Tie-In',
            recommendedSystem: 'Hot-Water / Exhaust-Fired VAM Chiller',
            estimatedCapexLakhs: Math.round(calc.estimatedCapexLakhs * 0.28),
            annualSavingLakhs: Math.round(calc.annualCostSavingLakhs * 0.29),
            co2ReductionTonnes: Math.round(calc.annualCo2AvoidedTonnes * 0.27),
            paybackMonths: Math.max(12, calc.paybackMonths - 2),
            rationale: 'Converts surplus mid-grade thermal output into chilled water for adjacent pharma or cold-storage units.',
          },
          {
            title: 'Read-Only ESP32-S3 Edge Telemetry & Automated BRSR',
            recommendedSystem: 'SymbioGrid Non-Invasive Retrofit Kit (₹29,000)',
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
    const { targetCluster, category, strictCluster = true, preferredTempC } = req.body as {
      targetCluster?: ClusterZone | 'All';
      category?: StreamCategory | 'All';
      strictCluster?: boolean;
      preferredTempC?: number;
    };
    const db = getDb();
    const clusterLabel = targetCluster && targetCluster !== 'All' ? targetCluster : 'All Indian Clusters';
    const temp = Number(preferredTempC) || 220;

    let candidates = db.listings;
    if (strictCluster && targetCluster && targetCluster !== 'All') {
      candidates = candidates.filter((l) => l.cluster === targetCluster);
    }
    if (category && category !== 'All') {
      candidates = candidates.filter((l) => l.category === category);
    }
    const topMatch = [...candidates].sort((a, b) => a.paybackMonths - b.paybackMonths)[0];
    const clusterFallback =
      targetCluster && targetCluster !== 'All'
        ? db.listings.find((l) => l.cluster === targetCluster)
        : undefined;

    res.json({
      headline: `AI Symbiosis Match Report — ${clusterLabel}${category && category !== 'All' ? ` · ${category}` : ''} (${temp} °C Target)`,
      recommendation: topMatch
        ? `Prioritize ${topMatch.title} (${topMatch.producerPlant}, ${topMatch.cluster}) for a ${topMatch.distanceKm} km insulated tie-in. Projected payback is ${topMatch.paybackMonths} months with ${topMatch.annualCo2SavedTonnes.toLocaleString('en-IN')} tCO₂e/yr abated.`
        : clusterFallback
          ? `No "${category}" listing is live in ${clusterLabel} yet. Closest in-cluster opportunity: ${clusterFallback.title} (${clusterFallback.category}, ${clusterFallback.paybackMonths} mo payback), or switch to Ranking All Clusters.`
          : 'No active listings match this filter yet — publish a stream or broaden your cluster selection.',
      horizon2031Note:
        'By 2031, autonomous valve balancing and rising CCTS credit pricing (~₹2,300/tCO₂e) lift net cluster IRR by an estimated +28% over 2026 baseline tariffs.',
      bestListingId: topMatch?.id || clusterFallback?.id || null,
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
        return 'SymbioGrid supports two sign-in options: (1) Mobile number verification through your WhatsApp or Messages app using a 6-digit code valid for 5 minutes. (2) Google Sign-In powered by Firebase Authentication.';
      }
      if (q.includes('bom') || q.includes('hardware') || q.includes('esp32') || q.includes('cost') || q.includes('kit') || q.includes('29')) {
        return 'Our non-invasive ESP32-S3 Edge Retrofit Kit costs ₹29,000 per plant node: ESP32-S3 LTE/RS-485 gateway (₹4,800), 2× PT1000 450 °C probes (₹3,600), clamp-on ultrasonic flowmeter (₹14,500), CT clamp power meter (₹2,900), and IP65 dust/heat enclosure (₹3,200). Read-only Modbus RTU eliminates PLC write-back risk.';
      }
      if (q.includes('cea') || q.includes('co2') || q.includes('pat') || q.includes('ccts') || q.includes('brsr') || q.includes('83')) {
        return 'SymbioGrid uses verified Indian baselines: CEA v22.0 grid factor of 0.675 kg CO₂/kWh, India’s 2030 WHR potential of 83 Mtoe/yr (Cement 20, Steel 18, Chemicals 15), and BEE PAT Cycle I benchmark of 8.67 Mtoe. Every signed match automatically mints a SHA-256 hash-chained carbon credit ready for BRSR Core Principle 6 & CCTS.';
      }
      if (q.includes('solution') || q.includes('module') || q.includes('capabilit') || q.includes('theme') || q.includes('compliance')) {
        return 'Open the SOLUTIONS tab to explore our 7 core industrial modules (OT Security, Energy Security, Decarbonisation, Circular Exchange, AI Forecasting, Smart Eco-Park Twin, and Operator Skill) plus 12 searchable operator FAQs and compliance standards.';
      }
      if (q.includes('search') || q.includes('cluster') || q.includes('hub') || q.includes('city') || q.includes('place') || q.includes('vizag') || q.includes('visakhapatnam') || q.includes('ahmedabad') || q.includes('vapi')) {
        return 'Press Ctrl+K (or click Search in the top header) to search across 7 Indian industrial hubs — Pune-Chakan, Ankleshwar GIDC, Jamshedpur, Sriperumbudur, Ludhiana, Visakhapatnam Steel/Port Hub, and Ahmedabad-Vapi — plus streams, contracts, schedules, carbon credits, hardware BOM, and FAQs!';
      }
      if (q.includes('ledger') || q.includes('credit') || q.includes('hash') || q.includes('sensor')) {
        return `Currently ${db.carbonLedger.length} hash-chained carbon credit blocks are recorded in the immutable ledger, and ${db.listings.length} live resource streams are listed across our active manufacturing hubs. Open LEDGER to verify the SHA-256 chain, retire a credit, or test thermal spike alerts!`;
      }
      return `Hey! I’m SYMBIO, your industrial operations guide. SymbioGrid tracks ${db.listings.length} active waste-heat/circularity streams and ${db.contracts.length} matched contracts across 7 regional hubs (Pune-Chakan, Ankleshwar, Jamshedpur, Sriperumbudur, Ludhiana, Visakhapatnam & Ahmedabad-Vapi). Press Ctrl+K for Global Search or ask me about CEA v22.0 math, our ₹29,000 ESP32-S3 kit, OTP, or the carbon ledger!`;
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
          `You are SYMBIO, a concise, authoritative plant operations guide for SymbioGrid, an industrial symbiosis and decarbonisation platform. Reply under 3 crisp sentences unless asked for step-by-step detail. Always write in the Roman/English alphabet (if the user writes in Hinglish, respond in clear Romanized Hinglish; if in English, respond in crisp English; never output Devanagari script unless explicitly requested). Ground answers in these verified facts: CEA v22.0 = 0.675 kg CO2/kWh, WHR potential = 83 Mtoe/yr, edge hardware kit = ₹29,000 ESP32-S3 read-only Modbus RTU, ${db.listings.length} exchange streams, ${db.contracts.length} contracts, ${db.carbonLedger.length} SHA-256 ledger blocks, WhatsApp/SMS phone verification, and Google Sign-In. Global Search (Ctrl+K or Search button in the top bar) queries 7 Indian industrial hubs (Pune-Chakan Auto Hub, Ankleshwar GIDC, Jamshedpur Steel Belt, Sriperumbudur Corridor, Ludhiana Textile Park, Visakhapatnam Steel & Port Hub, Ahmedabad-Vapi Chemical Corridor), streams, contracts, schedules, carbon credits, hardware BOM, 7 SOLUTIONS modules (incl. Operator Skill & Guided Ops), and 12 searchable operator FAQs.`,
        store: false,
      });
      const reply = interaction.output_text?.trim();
      res.json({ reply: reply || deterministicAnswer(), source: reply ? 'gemini' : 'knowledge-base' });
    } catch {
      res.json({ reply: deterministicAnswer(), source: 'knowledge-base' });
    }
  });

  // ---------------------------------------------------------------------------
  // Server-Side Voice Transcription (Gemini 3.5 Transcribe -> Romanized Hinglish / English)
  // ---------------------------------------------------------------------------
  app.post('/api/ai/transcribe', express.json({ limit: '6mb' }), async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkTranscribeRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many voice requests. Please wait a moment and try again.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Voice transcription is unavailable because GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const body = req.body as { audioBase64?: unknown; mimeType?: unknown };
    if (typeof body?.audioBase64 !== 'string' || !body.audioBase64.trim()) {
      res.status(400).json({ error: 'Audio recording payload is missing.' });
      return;
    }

    const cleanBase64 = body.audioBase64.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
      res.status(400).json({ error: 'Invalid audio encoding.' });
      return;
    }

    const approxBytes = Math.floor((cleanBase64.length * 3) / 4);
    if (approxBytes < 200) {
      res.status(400).json({ error: 'Recording is too short. Speak for at least a second and try again.' });
      return;
    }
    if (approxBytes > TRANSCRIBE_MAX_BYTES) {
      res.status(413).json({ error: 'Recording is too large. Please keep voice clips under 60 seconds.' });
      return;
    }

    const mimeType = normalizeAudioMime(typeof body.mimeType === 'string' ? body.mimeType : undefined);
    if (!TRANSCRIBE_ALLOWED_MIMES.has(mimeType)) {
      res.status(415).json({ error: `Unsupported audio format: ${mimeType}` });
      return;
    }

    try {
      const client =
        audioAi ||
        new GoogleGenAI({
          apiKey,
          apiVersion: 'v1beta',
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });

      const interaction = await client.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: cleanBase64,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text:
              'Transcribe the spoken words verbatim as a single clean text query. CRITICAL SCRIPT RULE: If the speaker speaks Hindi or Hinglish, write the EXACT spoken Hindi/Hinglish words using ONLY the English/Roman alphabet (Latin letters ONLY — for example: "Pune-Chakan mein kaunse waste heat streams hain", "edge kit kitne rupaye ka hai", "mujhe carbon ledger dikhao"). NEVER write Devanagari/Hindi script characters. If the speaker speaks English, write exact English. Keep technical terms accurate (CEA v22.0, ESP32-S3, ZLD, WHRB, BRSR, CCTS, OTP, SHA-256). Return ONLY the exact transcribed words with no quotes, prefix, or extra commentary.',
          },
        ],
        store: false,
      });

      let text = (interaction.output_text || '').trim().replace(/^["']|["']$/g, '').trim();

      // Safety guarantee: if any Devanagari characters appear, transliterate word-for-word to Romanized Hinglish.
      if (text && DEVANAGARI_RE.test(text)) {
        const aiText = new GoogleGenAI({
          apiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });
        const translit = await aiText.interactions.create({
          model: 'gemini-helium',
          input: text,
          system_instruction:
            'Convert the user text word-for-word into Romanized Hinglish using ONLY English Latin letters (A-Z, a-z, digits, basic punctuation). NEVER translate Hindi words to different English meanings—transliterate the exact spoken Hindi/Hinglish words in English spelling (e.g. "मेरा नाम क्या है" -> "Mera naam kya hai"). Preserve technical terms and numbers accurately. Output ONLY the converted text.',
          store: false,
        });
        const converted = translit.output_text?.trim().replace(/^["']|["']$/g, '').trim();
        if (converted) {
          text = converted;
        }
      }

      if (!text) {
        res.status(422).json({ error: 'Could not detect clear speech. Please speak closer to the mic and try again.' });
        return;
      }

      res.json({ text, script: 'latin', model: 'gemini-3.5-transcribe' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Transcription service failed.';
      console.error('Voice transcription error:', msg);
      res.status(502).json({
        error: 'Could not transcribe audio right now. Please try again or type your question.',
      });
    }
  });

  // ---------------------------------------------------------------------------
  // Server-Side Text-to-Speech (gemini-3.8-flash-lite-tts on v1beta)
  // Returns complete 24kHz mono 16-bit WAV audio for reliable Listen playback.
  // ---------------------------------------------------------------------------
  app.post('/api/ai/tts', async (req: Request, res: Response) => {
    const clientIp = (req.ip || req.socket.remoteAddress || 'unknown').toString();
    if (!checkFixedRateLimit(ttsRateBuckets, clientIp, 25)) {
      res.status(429).json({ error: 'Too many audio playback requests. Please wait a moment.' });
      return;
    }

    const body = req.body as { text?: string };
    const cleanText = String(body.text || '')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/[#*_~]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1500);

    if (!cleanText) {
      res.status(400).json({ error: 'No text provided to read aloud.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({ error: 'Voice playback service is unavailable right now.' });
      return;
    }

    try {
      const client =
        audioAi ||
        new GoogleGenAI({
          apiKey,
          apiVersion: 'v1beta',
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });

      const interaction = await client.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: cleanText,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Clear, calm, helpful industrial operations assistant',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'en-US',
              voice: 'Kore',
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'Audio synthesis returned empty output. Please try again.' });
        return;
      }

      const wavBuffer = Buffer.from(audio.data, 'base64');
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Length', String(wavBuffer.length));
      res.status(200).send(wavBuffer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'TTS failed.';
      console.error('Voice TTS error:', msg);
      res.status(502).json({ error: 'Could not synthesize audio right now. Please try again.' });
    }
  });

  // Safe error handler for malformed JSON or unexpected API exceptions (no stack leaks).
  app.use((err: Error & { status?: number; type?: string }, req: Request, res: Response, next: express.NextFunction) => {
    if (err.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON request payload.' });
      return;
    }
    if (req.path.startsWith('/api/')) {
      const status = typeof err.status === 'number' && err.status >= 400 && err.status < 600 ? err.status : 500;
      res.status(status).json({ error: status === 413 ? 'Payload too large.' : 'Request could not be completed.' });
      return;
    }
    next(err);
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
    const assetsDir = path.join(distDir, 'assets');
    const srcAssetsDir = path.resolve(process.cwd(), 'src', 'assets');
    if (fs.existsSync(assetsDir)) {
      app.use('/assets', express.static(assetsDir, { maxAge: '1y', immutable: true, etag: true }));
    }
    if (fs.existsSync(srcAssetsDir)) {
      app.use('/src/assets', express.static(srcAssetsDir, { maxAge: '7d', etag: true }));
    }
    app.use(
      express.static(distDir, {
        etag: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache');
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
