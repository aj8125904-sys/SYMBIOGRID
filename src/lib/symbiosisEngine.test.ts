import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClusterSankeyData,
  buildLedgerCsv,
  buildListingsCsv,
  buildRoiProjectionCurve,
  generateTelemetryBatch,
  mapTempToHeatmapHex,
  scoreListingMatch,
} from './symbiosisEngine';
import { calculateDecarbonisationImpact } from './emissions';
import type { SymbiosisListing } from './types';

const SAMPLE_LISTINGS: SymbiosisListing[] = [
  {
    id: 'lst-1',
    title: 'Exhaust Flue Gas (285 C)',
    producerPlant: 'Forge Line A',
    cluster: 'Pune-Chakan Auto Hub',
    category: 'Waste Heat',
    quantityDisplay: '4.2 MWth',
    quantityNumeric: 4.2,
    unit: 'MWth',
    temperatureC: 285,
    priceInrPerUnit: 1850,
    distanceKm: 1.2,
    annualCo2SavedTonnes: 6420,
    annualCostSavingLakhs: 148.5,
    paybackMonths: 14,
    recommendedTech: 'WHRB',
    status: 'Available',
    imagePath: '/x.jpg',
    createdAt: '2026-12-10T00:00:00Z',
  },
  {
    id: 'lst-2',
    title: 'Far Slag Stream',
    producerPlant: 'Steel Works B',
    cluster: 'Jamshedpur Steel Belt',
    category: 'Fly Ash & Slag',
    quantityDisplay: '1800 t/mo',
    quantityNumeric: 1800,
    unit: 't/mo',
    priceInrPerUnit: 640,
    distanceKm: 18,
    annualCo2SavedTonnes: 14250,
    annualCostSavingLakhs: 216,
    paybackMonths: 28,
    recommendedTech: 'PSC Mill',
    status: 'Matched',
    imagePath: '/y.jpg',
    createdAt: '2026-12-10T00:00:00Z',
  },
];

test('scoreListingMatch favors closer same-cluster low-payback stream', () => {
  const close = scoreListingMatch(SAMPLE_LISTINGS[0], 'Pune-Chakan Auto Hub', 260);
  const far = scoreListingMatch(SAMPLE_LISTINGS[1], 'Pune-Chakan Auto Hub', 260);
  assert.ok(close.totalScore > far.totalScore);
  assert.ok(close.totalScore >= 80 && close.totalScore <= 99);
});

test('buildRoiProjectionCurve crosses break-even and grows with carbon credit upside', () => {
  const calc = calculateDecarbonisationImpact({
    fuelType: 'coal',
    thermalLoadMW: 4.2,
    operatingHoursPerYear: 6800,
    recoveryEfficiencyPct: 48,
    gridTariffInrPerKwh: 7.8,
    renewableBlendPct: 15,
  });
  const curve = buildRoiProjectionCurve(calc, 10);
  assert.equal(curve.length, 11);
  assert.equal(curve[0].cumulativeSavingsLakhs, 0);
  assert.ok(curve[10].netWithCarbonLakhs > curve[10].netCashflowLakhs);
  assert.ok(curve[3].netCashflowLakhs > 0);
});

test('buildClusterSankeyData balances source, tech, and end-outcome nodes', () => {
  const sankey = buildClusterSankeyData(SAMPLE_LISTINGS, []);
  const srcSum = sankey.nodes.filter((n) => n.column === 0).reduce((s, n) => s + n.value, 0);
  const outSum = sankey.nodes.filter((n) => n.column === 2).reduce((s, n) => s + n.value, 0);
  assert.equal(srcSum, outSum);
  assert.ok(sankey.links.length >= 4);
});

test('generateTelemetryBatch triggers critical anomaly alert when spiked', () => {
  const normal = generateTelemetryBatch(1);
  assert.equal(normal.readings.length, 5);
  const spiked = generateTelemetryBatch(2, 'node-forge');
  const forge = spiked.readings.find((r) => r.nodeId === 'node-forge');
  assert.equal(forge?.status, 'Anomaly');
  assert.ok(spiked.alerts.some((a) => a.nodeId === 'node-forge' && a.severity === 'critical'));
});

test('mapTempToHeatmapHex and CSV exporters behave safely', () => {
  assert.equal(mapTempToHeatmapHex(30), '#38bdf8');
  assert.equal(mapTempToHeatmapHex(290), '#ef4444');
  const csv = buildListingsCsv(SAMPLE_LISTINGS);
  assert.ok(csv.includes('Exhaust Flue Gas (285 C)'));
  const ledgerCsv = buildLedgerCsv([
    {
      id: 'c1',
      serialCode: 'SG-CCTS-001',
      sourcePlant: 'A, B',
      buyerPlant: 'C',
      cluster: 'Pune-Chakan Auto Hub',
      category: 'Waste Heat',
      tonnesCo2e: 500,
      estimatedValueInr: 600000,
      standard: 'CCTS-India',
      status: 'Verified',
      prevHash: 'GENESIS',
      blockHash: 'abc123',
      timestamp: '2026-12-20T00:00:00Z',
    },
  ]);
  assert.ok(ledgerCsv.includes('"A, B"'));
});
