export type StreamCategory =
  | 'Waste Heat'
  | 'Fly Ash & Slag'
  | 'Treated ZLD Water'
  | 'Spent Steam'
  | 'Biomass Residue';

export type ClusterZone =
  | 'Pune-Chakan Auto Hub'
  | 'Ankleshwar GIDC'
  | 'Jamshedpur Steel Belt'
  | 'Sriperumbudur Corridor'
  | 'Ludhiana Textile Park'
  | 'Visakhapatnam Steel & Port Hub'
  | 'Ahmedabad-Vapi Chemical Corridor';

export const ALL_CLUSTERS: ClusterZone[] = [
  'Pune-Chakan Auto Hub',
  'Ankleshwar GIDC',
  'Jamshedpur Steel Belt',
  'Sriperumbudur Corridor',
  'Ludhiana Textile Park',
  'Visakhapatnam Steel & Port Hub',
  'Ahmedabad-Vapi Chemical Corridor',
];

export type UserRole =
  | 'Plant Manager'
  | 'Sustainability Head'
  | 'By-Product Buyer'
  | 'Energy Auditor';

export type LanguageCode = 'en' | 'hinglish' | 'hi';

export interface SymbiosisListing {
  id: string;
  title: string;
  producerPlant: string;
  cluster: ClusterZone;
  category: StreamCategory;
  quantityDisplay: string;
  quantityNumeric: number;
  unit: string;
  temperatureC?: number;
  priceInrPerUnit: number;
  distanceKm: number;
  annualCo2SavedTonnes: number;
  annualCostSavingLakhs: number;
  paybackMonths: number;
  recommendedTech: string;
  status: 'Available' | 'Matched' | 'In Transfer';
  imagePath: string;
  createdAt: string;
}

export interface ExchangeContract {
  id: string;
  listingId: string;
  listingTitle: string;
  sellerPlant: string;
  buyerPlant: string;
  cluster: ClusterZone;
  category: StreamCategory;
  annualCo2SavedTonnes: number;
  annualValueLakhs: number;
  status: 'Pending Transfer' | 'Active Flow' | 'Verified';
  initiatedBy: string;
  createdAt: string;
}

export interface ScheduleEvent {
  id: string;
  day: 'Dec 21' | 'Dec 22' | 'Dec 23' | 'Dec 24';
  timeRange: string;
  title: string;
  category: 'Thermal Flow' | 'ZLD Transfer' | 'CEA Audit' | 'Maintenance';
  location: string;
  cluster: ClusterZone;
  notes: string;
}

export interface UserProfile {
  id: string;
  phoneMasked: string;
  email?: string;
  name: string;
  plantName: string;
  cluster: ClusterZone;
  role: UserRole;
  verifiedChannels: Array<'whatsapp' | 'sms' | 'google'>;
  authProvider?: 'otp' | 'google';
  encryptionScheme: string;
  lastVerifiedAt: string;
}

export interface OtpChallengeResponse {
  challengeId: string;
  dispatchToken: string;
  maskedPhone: string;
  expiresAt: string;
  resendAvailableAt: string;
  channels: Array<'whatsapp' | 'sms'>;
  previewBlocked: true;
  deliveryMode: 'gateway' | 'handoff';
  gatewayDelivered: Array<'whatsapp' | 'sms'>;
  whatsappChatUrl: string;
  smsChatUrl: string;
  encryptionMethod: string;
  message: string;
}

export interface OptimizerResult {
  summary: string;
  recommendedInterventions: Array<{
    title: string;
    recommendedSystem: string;
    estimatedCapexLakhs: number;
    annualSavingLakhs: number;
    co2ReductionTonnes: number;
    paybackMonths: number;
    rationale: string;
  }>;
  brsrPrinciple6Summary: string;
  cctsReadinessNote: string;
}

export interface TwinSubComponent {
  id: string;
  label: string;
  spec: string;
  status: 'Optimal' | 'Recovering' | 'Standby';
  metric: string;
}

export interface TwinNodeSpec {
  id: string;
  name: string;
  sector: string;
  position: [number, number, number];
  streamType: StreamCategory;
  outputLabel: string;
  temperatureC: number;
  flowLabel: string;
  co2PotentialTonnes: number;
  recommendedPartner: string;
  colorHex: string;
  subComponents?: TwinSubComponent[];
}

export interface DashboardSummary {
  totalListings: number;
  activeContracts: number;
  totalCo2SavedTonnes: number;
  totalSavingsLakhs: number;
  verifiedNodes: number;
  ceaBaselineFactor: number;
  retiredCreditsTonnes?: number;
  ledgerIntegrityOk?: boolean;
}

export interface CarbonCreditEntry {
  id: string;
  serialCode: string;
  contractId?: string;
  sourcePlant: string;
  buyerPlant: string;
  cluster: ClusterZone;
  category: StreamCategory;
  tonnesCo2e: number;
  estimatedValueInr: number;
  standard: 'CCTS-India' | 'BEE-PAT ESCert' | 'BRSR-P6';
  status: 'Issued' | 'Verified' | 'Retired';
  prevHash: string;
  blockHash: string;
  timestamp: string;
  retiredAt?: string;
}

export interface TelemetryReading {
  nodeId: string;
  nodeName: string;
  deviceId: string;
  protocol: 'Modbus RTU · Read-Only';
  temperatureC: number;
  flowValue: number;
  flowUnit: string;
  pressureBar: number;
  powerKw: number;
  tdsPpm?: number;
  co2RateTonnesPerDay: number;
  efficiencyPct: number;
  status: 'Normal' | 'Warning' | 'Anomaly';
  timestamp: string;
}

export interface SensorAlert {
  id: string;
  nodeId: string;
  nodeName: string;
  severity: 'info' | 'warning' | 'critical';
  message: string;
  metric: string;
  timestamp: string;
}

export interface SecurityAuditEntry {
  id: string;
  eventType:
    | 'OTP_REQUESTED'
    | 'OTP_VERIFIED'
    | 'OTP_FAILED'
    | 'PROFILE_UPDATED'
    | 'CONTRACT_SIGNED'
    | 'CREDIT_RETIRED'
    | 'MODBUS_CHECK'
    | 'INQUIRY_SUBMITTED';
  actor: string;
  detail: string;
  severity: 'ok' | 'warn' | 'lock';
  timestamp: string;
}

export interface SiteInquiry {
  id: string;
  name: string;
  plantName: string;
  cluster: ClusterZone;
  nodeCount: number;
  estimatedHardwareInr: number;
  message: string;
  status: 'New' | 'Scheduled';
  createdAt: string;
}

export interface MatchScoreBreakdown {
  totalScore: number;
  proximityScore: number;
  thermalScore: number;
  paybackScore: number;
  carbonScore: number;
  tier: 'Prime Match' | 'Strong Match' | 'Viable';
}
