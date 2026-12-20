import type { DecarbCalculation } from './emissions.ts';
import type {
  CarbonCreditEntry,
  ClusterZone,
  ExchangeContract,
  MatchScoreBreakdown,
  SensorAlert,
  StreamCategory,
  SymbiosisListing,
  TelemetryReading,
} from './types.ts';

/**
 * Computes a deterministic 0–100 industrial symbiosis match score based on
 * physical proximity, thermal grade compatibility, CAPEX payback speed, and CO2 impact.
 */
export function scoreListingMatch(
  listing: SymbiosisListing,
  targetCluster: ClusterZone | 'All',
  preferredTempC = 220
): MatchScoreBreakdown {
  const clusterBonus = targetCluster === 'All' || listing.cluster === targetCluster ? 10 : 0;

  // Shorter pipeline/haul distance scores higher (0.5 km -> 30, 15+ km -> 6)
  const proximityScore = Math.max(
    6,
    Math.min(30, Math.round(30 - Math.max(0, listing.distanceKm - 0.5) * 1.9 + clusterBonus * 0.4))
  );

  // Thermal grade closeness for heat/steam, neutral high score for non-thermal material streams
  let thermalScore = 20;
  if (listing.temperatureC && (listing.category === 'Waste Heat' || listing.category === 'Spent Steam')) {
    const diff = Math.abs(listing.temperatureC - preferredTempC);
    thermalScore = Math.max(8, Math.min(25, Math.round(25 - diff * 0.08)));
  } else if (listing.category === 'Fly Ash & Slag' || listing.category === 'Biomass Residue') {
    thermalScore = 22;
  }

  // Faster payback scores higher (<=12 mo -> 25, 36 mo -> 5)
  const paybackScore = Math.max(5, Math.min(25, Math.round(31 - listing.paybackMonths * 0.65)));

  // Annual CO2e abatement magnitude
  const carbonScore = Math.max(
    5,
    Math.min(20, Math.round(6 + Math.log10(Math.max(10, listing.annualCo2SavedTonnes)) * 3.4))
  );

  const totalScore = Math.max(35, Math.min(99, proximityScore + thermalScore + paybackScore + carbonScore));
  const tier: MatchScoreBreakdown['tier'] =
    totalScore >= 84 ? 'Prime Match' : totalScore >= 70 ? 'Strong Match' : 'Viable';

  return { totalScore, proximityScore, thermalScore, paybackScore, carbonScore, tier };
}

export interface RoiYearPoint {
  year: number;
  label: string;
  cumulativeSavingsLakhs: number;
  cumulativeWithCarbonLakhs: number;
  netCashflowLakhs: number;
  netWithCarbonLakhs: number;
  capexLakhs: number;
  cumulativeCo2Tonnes: number;
}

/**
 * Generates a 10-year techno-economic payback curve comparing energy savings alone
 * versus future-2031 escalating CCTS carbon pricing (₹1,200 -> ₹3,400/tCO2e).
 */
export function buildRoiProjectionCurve(calc: DecarbCalculation, years = 10): RoiYearPoint[] {
  const startYear = 2026;
  const points: RoiYearPoint[] = [];
  let cumSavings = 0;
  let cumCarbonBonus = 0;
  let cumCo2 = 0;

  for (let i = 0; i <= years; i++) {
    if (i > 0) {
      // Conservative 4.5% annual industrial energy tariff escalation
      const tariffEscalation = Math.pow(1.045, i - 1);
      // Future carbon credit price ramping from ₹1,200 (2026) toward ₹3,400/tCO2e (2036)
      const carbonPricePerTonne = 1200 + (i - 1) * 220;
      cumSavings += calc.annualCostSavingLakhs * tariffEscalation;
      cumCarbonBonus += (calc.annualCo2AvoidedTonnes * carbonPricePerTonne) / 100000;
      cumCo2 += calc.annualCo2AvoidedTonnes;
    }

    const cumWithCarbon = cumSavings + cumCarbonBonus;
    points.push({
      year: startYear + i,
      label: `${startYear + i}`,
      cumulativeSavingsLakhs: round1(cumSavings),
      cumulativeWithCarbonLakhs: round1(cumWithCarbon),
      netCashflowLakhs: round1(cumSavings - calc.estimatedCapexLakhs),
      netWithCarbonLakhs: round1(cumWithCarbon - calc.estimatedCapexLakhs),
      capexLakhs: round1(calc.estimatedCapexLakhs),
      cumulativeCo2Tonnes: Math.round(cumCo2),
    });
  }

  return points;
}

export interface SankeyNode {
  id: string;
  label: string;
  column: 0 | 1 | 2;
  value: number;
  color: string;
}

export interface SankeyLink {
  id: string;
  sourceId: string;
  targetId: string;
  value: number;
  color: string;
  label: string;
}

export function buildClusterSankeyData(
  listings: SymbiosisListing[],
  contracts: ExchangeContract[]
): { nodes: SankeyNode[]; links: SankeyLink[]; totalCo2: number } {
  const categoryColors: Record<StreamCategory, string> = {
    'Waste Heat': '#e89b2d',
    'Fly Ash & Slag': '#f59e0b',
    'Treated ZLD Water': '#1ea878',
    'Spent Steam': '#38bdf8',
    'Biomass Residue': '#a78bfa',
  };

  const catTotals = new Map<StreamCategory, number>();
  for (const l of listings) {
    catTotals.set(l.category, (catTotals.get(l.category) || 0) + l.annualCo2SavedTonnes);
  }
  for (const c of contracts) {
    catTotals.set(c.category, (catTotals.get(c.category) || 0) + c.annualCo2SavedTonnes * 0.4);
  }

  const techTargets: Record<StreamCategory, { id: string; label: string; color: string }> = {
    'Waste Heat': { id: 'tech-whrb', label: 'WHRB & VAM Chiller', color: '#e89b2d' },
    'Spent Steam': { id: 'tech-whrb', label: 'WHRB & VAM Chiller', color: '#38bdf8' },
    'Fly Ash & Slag': { id: 'tech-cement', label: 'Clinker Substitution', color: '#f59e0b' },
    'Biomass Residue': { id: 'tech-afbc', label: 'AFBC Co-Firing', color: '#a78bfa' },
    'Treated ZLD Water': { id: 'tech-zld', label: 'ZLD Membrane Loop', color: '#1ea878' },
  };

  const endOutputs = [
    { id: 'out-decarb', label: 'Verified Scope 1/2 Cut', color: '#1ea878' },
    { id: 'out-ccts', label: 'CCTS & PAT ESCerts', color: '#38bdf8' },
  ];

  const sourceNodes: SankeyNode[] = [];
  const techMap = new Map<string, SankeyNode>();
  const links: SankeyLink[] = [];
  let totalCo2 = 0;

  (Array.from(catTotals.entries()) as Array<[StreamCategory, number]>).forEach(([cat, val]) => {
    const rounded = Math.max(100, Math.round(val));
    totalCo2 += rounded;
    const srcId = `src-${cat.toLowerCase().replace(/[^a-z]+/g, '-')}`;
    const col = categoryColors[cat];
    sourceNodes.push({ id: srcId, label: cat, column: 0, value: rounded, color: col });

    const tech = techTargets[cat];
    const existingTech = techMap.get(tech.id);
    if (existingTech) {
      existingTech.value += rounded;
    } else {
      techMap.set(tech.id, { id: tech.id, label: tech.label, column: 1, value: rounded, color: tech.color });
    }

    links.push({
      id: `${srcId}->${tech.id}`,
      sourceId: srcId,
      targetId: tech.id,
      value: rounded,
      color: col,
      label: `${cat} → ${tech.label}`,
    });
  });

  const middleNodes = Array.from(techMap.values());
  let decarbSum = 0;
  let cctsSum = 0;

  middleNodes.forEach((m) => {
    const toDecarb = Math.round(m.value * 0.68);
    const toCcts = Math.max(50, m.value - toDecarb);
    decarbSum += toDecarb;
    cctsSum += toCcts;
    links.push({
      id: `${m.id}->out-decarb`,
      sourceId: m.id,
      targetId: 'out-decarb',
      value: toDecarb,
      color: '#1ea878',
      label: `${m.label} → Scope 1/2 Reduction`,
    });
    links.push({
      id: `${m.id}->out-ccts`,
      sourceId: m.id,
      targetId: 'out-ccts',
      value: toCcts,
      color: '#38bdf8',
      label: `${m.label} → CCTS Credit Pool`,
    });
  });

  const targetNodes: SankeyNode[] = [
    { ...endOutputs[0], column: 2, value: decarbSum },
    { ...endOutputs[1], column: 2, value: cctsSum },
  ];

  return {
    nodes: [...sourceNodes, ...middleNodes, ...targetNodes],
    links,
    totalCo2,
  };
}

/**
 * Deterministic physics-grounded ESP32-S3 Modbus RTU sensor telemetry generator
 * used both on the backend API and for unit-tested anomaly detection.
 */
export function generateTelemetryBatch(tick: number, injectSpikeNodeId?: string): {
  readings: TelemetryReading[];
  alerts: SensorAlert[];
} {
  const nowIso = new Date().toISOString();
  const baseNodes: Array<{
    nodeId: string;
    nodeName: string;
    deviceId: string;
    baseTemp: number;
    baseFlow: number;
    flowUnit: string;
    basePressure: number;
    basePower: number;
    tdsPpm?: number;
    baseCo2Day: number;
    baseEff: number;
  }> = [
    {
      nodeId: 'node-forge',
      nodeName: 'Forge & Boiler Plant A',
      deviceId: 'ESP32-CHK-01',
      baseTemp: 285,
      baseFlow: 18400,
      flowUnit: 'Nm³/hr',
      basePressure: 4.8,
      basePower: 420,
      baseCo2Day: 17.6,
      baseEff: 49,
    },
    {
      nodeId: 'node-cement',
      nodeName: 'Clinker & Slag Silo B',
      deviceId: 'ESP32-JSR-02',
      baseTemp: 195,
      baseFlow: 2.5,
      flowUnit: 't/hr',
      basePressure: 1.9,
      basePower: 610,
      baseCo2Day: 39.0,
      baseEff: 62,
    },
    {
      nodeId: 'node-zld',
      nodeName: 'Pharma ZLD Membrane Hub C',
      deviceId: 'ESP32-ANK-03',
      baseTemp: 34,
      baseFlow: 18.7,
      flowUnit: 'm³/hr',
      basePressure: 14.2,
      basePower: 185,
      tdsPpm: 112,
      baseCo2Day: 1.1,
      baseEff: 91,
    },
    {
      nodeId: 'node-solar',
      nodeName: 'Solar-Biomass Microgrid D',
      deviceId: 'ESP32-LDH-04',
      baseTemp: 42,
      baseFlow: 88,
      flowUnit: '% avail',
      basePressure: 1.1,
      basePower: 3400,
      baseCo2Day: 24.4,
      baseEff: 78,
    },
    {
      nodeId: 'node-hub',
      nodeName: 'SymbioGrid Exchange Core',
      deviceId: 'ESP32-HUB-00',
      baseTemp: 148,
      baseFlow: 6.8,
      flowUnit: 'TPH',
      basePressure: 3.5,
      basePower: 140,
      baseCo2Day: 10.5,
      baseEff: 84,
    },
  ];

  const readings: TelemetryReading[] = [];
  const alerts: SensorAlert[] = [];

  baseNodes.forEach((n, idx) => {
    const wave = Math.sin(tick * 0.65 + idx * 1.37);
    const wave2 = Math.cos(tick * 0.41 + idx * 0.91);
    const isSpiked = injectSpikeNodeId === n.nodeId;

    const temperatureC = round1(n.baseTemp + wave * (n.baseTemp > 100 ? 6.5 : 1.4) + (isSpiked ? 46 : 0));
    const flowValue = round1(n.baseFlow + wave2 * n.baseFlow * 0.035);
    const pressureBar = round1(n.basePressure + wave * 0.14 + (isSpiked ? 1.4 : 0));
    const powerKw = Math.round(n.basePower + wave2 * n.basePower * 0.04);
    const tdsPpm = n.tdsPpm ? Math.round(n.tdsPpm + wave * 6 + (isSpiked ? 42 : 0)) : undefined;
    const efficiencyPct = Math.max(30, Math.min(98, Math.round(n.baseEff + wave * 2.2 - (isSpiked ? 11 : 0))));
    const co2RateTonnesPerDay = round1(n.baseCo2Day * (efficiencyPct / n.baseEff));

    let status: TelemetryReading['status'] = 'Normal';
    if (isSpiked) {
      status = 'Anomaly';
      alerts.push({
        id: `alt-${n.nodeId}-${tick}`,
        nodeId: n.nodeId,
        nodeName: n.nodeName,
        severity: 'critical',
        message: tdsPpm
          ? `Permeate conductivity spike detected (${tdsPpm} ppm > 140 ppm limit). Bypass valve advised.`
          : `Flue-gas delta-T surge (${temperatureC} °C). Economiser bypass primed for safe WHRB loading.`,
        metric: tdsPpm ? `${tdsPpm} ppm` : `${temperatureC} °C`,
        timestamp: nowIso,
      });
    } else if (temperatureC > 290 || (tdsPpm && tdsPpm > 117)) {
      status = 'Warning';
      alerts.push({
        id: `alt-${n.nodeId}-${tick}`,
        nodeId: n.nodeId,
        nodeName: n.nodeName,
        severity: 'warning',
        message: tdsPpm
          ? `ZLD TDS approaching upper threshold (${tdsPpm} ppm). Schedule membrane backwash.`
          : `Peak thermal availability (${temperatureC} °C). Excess heat ready for VAM chiller dispatch.`,
        metric: tdsPpm ? `${tdsPpm} ppm` : `${temperatureC} °C`,
        timestamp: nowIso,
      });
    }

    readings.push({
      nodeId: n.nodeId,
      nodeName: n.nodeName,
      deviceId: n.deviceId,
      protocol: 'Modbus RTU · Read-Only',
      temperatureC,
      flowValue,
      flowUnit: n.flowUnit,
      pressureBar,
      powerKw,
      tdsPpm,
      co2RateTonnesPerDay,
      efficiencyPct,
      status,
      timestamp: nowIso,
    });
  });

  return { readings, alerts };
}

export function mapTempToHeatmapHex(tempC: number): string {
  // Smooth industrial thermal scale: cool cyan -> emerald -> amber -> molten orange-red
  if (tempC < 50) return '#38bdf8';
  if (tempC < 110) return '#1ea878';
  if (tempC < 180) return '#eab308';
  if (tempC < 250) return '#f97316';
  return '#ef4444';
}

export function toCsvEscape(value: string | number | undefined): string {
  const s = String(value ?? '');
  if (/[",\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildListingsCsv(listings: SymbiosisListing[]): string {
  const headers = [
    'ID',
    'Title',
    'Producer Plant',
    'Cluster',
    'Category',
    'Quantity',
    'Distance (km)',
    'Annual CO2e Saved (t)',
    'Annual Value (INR Lakhs)',
    'Payback (months)',
    'Status',
    'Recommended Tech',
  ];
  const rows = listings.map((l) =>
    [
      l.id,
      l.title,
      l.producerPlant,
      l.cluster,
      l.category,
      l.quantityDisplay,
      l.distanceKm,
      l.annualCo2SavedTonnes,
      l.annualCostSavingLakhs,
      l.paybackMonths,
      l.status,
      l.recommendedTech,
    ]
      .map(toCsvEscape)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export function buildLedgerCsv(entries: CarbonCreditEntry[]): string {
  const headers = [
    'Serial Code',
    'Standard',
    'Source Plant',
    'Buyer Plant',
    'Cluster',
    'Category',
    'CO2e (tonnes)',
    'Est. Value (INR)',
    'Status',
    'Block Hash',
    'Timestamp',
  ];
  const rows = entries.map((e) =>
    [
      e.serialCode,
      e.standard,
      e.sourcePlant,
      e.buyerPlant,
      e.cluster,
      e.category,
      e.tonnesCo2e,
      e.estimatedValueInr,
      e.status,
      e.blockHash,
      e.timestamp,
    ]
      .map(toCsvEscape)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
