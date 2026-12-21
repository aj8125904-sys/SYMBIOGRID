import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  CarbonCreditEntry,
  ClusterZone,
  ExchangeContract,
  ScheduleEvent,
  SecurityAuditEntry,
  SiteInquiry,
  SymbiosisListing,
  UserRole,
} from '../src/lib/types.ts';
import type { EncryptedPayload } from './crypto.ts';
import { INITIAL_CONTRACTS, INITIAL_LISTINGS, INITIAL_SCHEDULE } from './seedData.ts';

export interface StoredUserRecord {
  id: string;
  phoneHash: string;
  phoneEncrypted: EncryptedPayload;
  phoneMasked: string;
  nameEncrypted: EncryptedPayload;
  plantNameEncrypted: EncryptedPayload;
  cluster: ClusterZone;
  role: UserRole;
  verifiedChannels: Array<'whatsapp' | 'sms'>;
  lastVerifiedAt: string;
  createdAt: string;
}

export interface StoredOtpChallenge {
  challengeId: string;
  phoneHash: string;
  phoneEncrypted: EncryptedPayload;
  phoneMasked: string;
  nameEncrypted: EncryptedPayload;
  plantNameEncrypted: EncryptedPayload;
  cluster: ClusterZone;
  role: UserRole;
  otpSaltHex: string;
  otpHashHex: string;
  otpEncrypted?: EncryptedPayload;
  dispatchTokenHash?: string;
  launchedChannels?: Array<'whatsapp' | 'sms'>;
  launchCounts?: { whatsapp: number; sms: number };
  gatewayDelivered?: Array<'whatsapp' | 'sms'>;
  expiresAt: number;
  resendAvailableAt: number;
  attempts: number;
  consumed: boolean;
  createdAt: number;
}

export interface DatabaseState {
  users: StoredUserRecord[];
  challenges: StoredOtpChallenge[];
  listings: SymbiosisListing[];
  contracts: ExchangeContract[];
  schedule: ScheduleEvent[];
  carbonLedger: CarbonCreditEntry[];
  auditLogs: SecurityAuditEntry[];
  inquiries: SiteInquiry[];
}

export function computeBlockHash(prevHash: string, payload: {
  serialCode: string;
  sourcePlant: string;
  buyerPlant: string;
  tonnesCo2e: number;
  standard: string;
  timestamp: string;
}): string {
  const canonical = `${prevHash}|${payload.serialCode}|${payload.sourcePlant}|${payload.buyerPlant}|${payload.tonnesCo2e}|${payload.standard}|${payload.timestamp}`;
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export function verifyLedgerChain(entries: CarbonCreditEntry[]): { ok: boolean; brokenAtId?: string } {
  // Entries are stored oldest-first for clean hash chaining verification
  let prev = 'GENESIS-SYMBIOGRID-2026';
  for (const e of entries) {
    if (e.prevHash !== prev) {
      return { ok: false, brokenAtId: e.id };
    }
    const expected = computeBlockHash(e.prevHash, {
      serialCode: e.serialCode,
      sourcePlant: e.sourcePlant,
      buyerPlant: e.buyerPlant,
      tonnesCo2e: e.tonnesCo2e,
      standard: e.standard,
      timestamp: e.timestamp,
    });
    if (expected !== e.blockHash) {
      return { ok: false, brokenAtId: e.id };
    }
    prev = e.blockHash;
  }
  return { ok: true };
}

function buildInitialLedger(): CarbonCreditEntry[] {
  const seeds: Array<{
    id: string;
    serialCode: string;
    contractId?: string;
    sourcePlant: string;
    buyerPlant: string;
    cluster: ClusterZone;
    category: SymbiosisListing['category'];
    tonnesCo2e: number;
    standard: CarbonCreditEntry['standard'];
    status: CarbonCreditEntry['status'];
    timestamp: string;
  }> = [
    {
      id: 'crd-2026-01',
      serialCode: 'IN-CCTS-2026-JSR-001',
      contractId: 'ctr-2026-01',
      sourcePlant: 'Subarnarekha Alloys & Steel',
      buyerPlant: 'Kalinga Blended Cements Ltd.',
      cluster: 'Jamshedpur Steel Belt',
      category: 'Fly Ash & Slag',
      tonnesCo2e: 14250,
      standard: 'CCTS-India',
      status: 'Verified',
      timestamp: '2026-12-13T12:15:00Z',
    },
    {
      id: 'crd-2026-02',
      serialCode: 'IN-PAT-2026-SRP-002',
      contractId: 'ctr-2026-02',
      sourcePlant: 'Coromandel Pharma Park — Block B',
      buyerPlant: 'Kanchipuram Textile Dyeing Co-op',
      cluster: 'Sriperumbudur Corridor',
      category: 'Spent Steam',
      tonnesCo2e: 3840,
      standard: 'BEE-PAT ESCert',
      status: 'Verified',
      timestamp: '2026-12-15T16:00:00Z',
    },
    {
      id: 'crd-2026-03',
      serialCode: 'IN-BRSR-2026-CHK-003',
      sourcePlant: 'Bharat Forge Line 4 — Chakan',
      buyerPlant: 'Sahyadri Cold Chain VAM Hub',
      cluster: 'Pune-Chakan Auto Hub',
      category: 'Waste Heat',
      tonnesCo2e: 2140,
      standard: 'BRSR-P6',
      status: 'Issued',
      timestamp: '2026-12-17T09:30:00Z',
    },
  ];

  let prevHash = 'GENESIS-SYMBIOGRID-2026';
  return seeds.map((s) => {
    const blockHash = computeBlockHash(prevHash, s);
    const entry: CarbonCreditEntry = {
      ...s,
      estimatedValueInr: s.tonnesCo2e * 1200,
      prevHash,
      blockHash,
    };
    prevHash = blockHash;
    return entry;
  });
}

function buildInitialAuditLogs(): SecurityAuditEntry[] {
  return [
    {
      id: 'aud-init-01',
      eventType: 'MODBUS_CHECK',
      actor: 'OT Edge Guard',
      detail: 'Verified read-only Modbus RTU isolation on 5 plant ESP32-S3 gateways (PLC write commands blocked).',
      severity: 'ok',
      timestamp: '2026-12-20T06:00:00Z',
    },
    {
      id: 'aud-init-02',
      eventType: 'CONTRACT_SIGNED',
      actor: 'S. Iyer',
      detail: 'SHA-256 carbon credit IN-PAT-2026-SRP-002 chained for 3,840 tCO₂e/yr spent steam recovery.',
      severity: 'ok',
      timestamp: '2026-12-15T16:00:00Z',
    },
  ];
}

const DB_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DB_DIR, 'symbiogrid_db.json');

function defaultState(): DatabaseState {
  return {
    users: [],
    challenges: [],
    listings: [...INITIAL_LISTINGS],
    contracts: [...INITIAL_CONTRACTS],
    schedule: [...INITIAL_SCHEDULE],
    carbonLedger: buildInitialLedger(),
    auditLogs: buildInitialAuditLogs(),
    inquiries: [],
  };
}

let cachedState: DatabaseState | null = null;

export function getDb(): DatabaseState {
  if (cachedState) return cachedState;
  try {
    fs.mkdirSync(DB_DIR, { recursive: true });
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      cachedState = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        challenges: Array.isArray(parsed.challenges) ? parsed.challenges : [],
        listings: Array.isArray(parsed.listings) && parsed.listings.length > 0 ? parsed.listings : [...INITIAL_LISTINGS],
        contracts: Array.isArray(parsed.contracts) ? parsed.contracts : [...INITIAL_CONTRACTS],
        schedule: Array.isArray(parsed.schedule) && parsed.schedule.length > 0 ? parsed.schedule : [...INITIAL_SCHEDULE],
        carbonLedger:
          Array.isArray(parsed.carbonLedger) && parsed.carbonLedger.length > 0
            ? parsed.carbonLedger
            : buildInitialLedger(),
        auditLogs:
          Array.isArray(parsed.auditLogs) && parsed.auditLogs.length > 0
            ? parsed.auditLogs
            : buildInitialAuditLogs(),
        inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
      };
      return cachedState;
    }
  } catch {
    // Fallback to clean seeded state
  }
  cachedState = defaultState();
  saveDb(cachedState);
  return cachedState;
}

export function saveDb(state: DatabaseState): void {
  cachedState = state;
  try {
    fs.mkdirSync(DB_DIR, { recursive: true });
    const tmp = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, DB_PATH);
  } catch {
    // Non-fatal in read-only environments
  }
}

export function appendAuditLog(
  state: DatabaseState,
  eventType: SecurityAuditEntry['eventType'],
  actor: string,
  detail: string,
  severity: SecurityAuditEntry['severity'] = 'ok'
): SecurityAuditEntry {
  const entry: SecurityAuditEntry = {
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    eventType,
    actor,
    detail,
    severity,
    timestamp: new Date().toISOString(),
  };
  state.auditLogs.unshift(entry);
  if (state.auditLogs.length > 60) {
    state.auditLogs = state.auditLogs.slice(0, 60);
  }
  return entry;
}

export function mintLedgerCredit(
  state: DatabaseState,
  input: {
    contractId?: string;
    sourcePlant: string;
    buyerPlant: string;
    cluster: ClusterZone;
    category: SymbiosisListing['category'];
    tonnesCo2e: number;
    standard: CarbonCreditEntry['standard'];
  }
): CarbonCreditEntry {
  const prevHash =
    state.carbonLedger.length > 0
      ? state.carbonLedger[state.carbonLedger.length - 1].blockHash
      : 'GENESIS-SYMBIOGRID-2026';
  const seq = String(state.carbonLedger.length + 1).padStart(3, '0');
  const serialCode = `IN-CCTS-2026-${input.cluster.slice(0, 3).toUpperCase()}-${seq}`;
  const timestamp = new Date().toISOString();
  const blockHash = computeBlockHash(prevHash, {
    serialCode,
    sourcePlant: input.sourcePlant,
    buyerPlant: input.buyerPlant,
    tonnesCo2e: Math.round(input.tonnesCo2e),
    standard: input.standard,
    timestamp,
  });
  const entry: CarbonCreditEntry = {
    id: `crd-${crypto.randomBytes(4).toString('hex')}`,
    serialCode,
    contractId: input.contractId,
    sourcePlant: input.sourcePlant,
    buyerPlant: input.buyerPlant,
    cluster: input.cluster,
    category: input.category,
    tonnesCo2e: Math.round(input.tonnesCo2e),
    estimatedValueInr: Math.round(input.tonnesCo2e) * 1200,
    standard: input.standard,
    status: 'Issued',
    prevHash,
    blockHash,
    timestamp,
  };
  state.carbonLedger.push(entry);
  return entry;
}

export function pruneExpiredChallenges(state: DatabaseState): void {
  const cutoff = Date.now() - 60 * 60 * 1000;
  state.challenges = state.challenges.filter((c) => c.createdAt > cutoff && !c.consumed);
}
