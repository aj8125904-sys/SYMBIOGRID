import { useMemo, useState } from 'react';
import { Download, Loader2, Printer, Sparkles } from 'lucide-react';
import {
  FUEL_SPECS,
  calculateDecarbonisationImpact,
  formatInrLakhs,
  type FuelType,
} from '../lib/emissions';
import { buildRoiProjectionCurve } from '../lib/symbiosisEngine';
import type {
  ClusterZone,
  ExchangeContract,
  OptimizerResult,
  SymbiosisListing,
  UserProfile,
} from '../lib/types';
import { ClusterSankeyDiagram, RoiPaybackChart } from './AnalyticsCharts';

interface OptimizerViewProps {
  user: UserProfile | null;
  listings?: SymbiosisListing[];
  contracts?: ExchangeContract[];
}

const CLUSTERS: ClusterZone[] = [
  'Pune-Chakan Auto Hub',
  'Ankleshwar GIDC',
  'Jamshedpur Steel Belt',
  'Sriperumbudur Corridor',
  'Ludhiana Textile Park',
  'Visakhapatnam Steel & Port Hub',
  'Ahmedabad-Vapi Chemical Corridor',
];

export function OptimizerView({ user, listings = [], contracts = [] }: OptimizerViewProps) {
  const [plantName, setPlantName] = useState(user?.plantName || 'Bharat Forge Line 4');
  const [cluster, setCluster] = useState<ClusterZone>(user?.cluster || 'Pune-Chakan Auto Hub');
  const [fuelType, setFuelType] = useState<FuelType>('coal');
  const [thermalLoadMW, setThermalLoadMW] = useState(4.2);
  const [operatingHoursPerYear, setOperatingHoursPerYear] = useState(6800);
  const [recoveryEfficiencyPct, setRecoveryEfficiencyPct] = useState(48);
  const [gridTariffInrPerKwh, setGridTariffInrPerKwh] = useState(7.8);
  const [renewableBlendPct, setRenewableBlendPct] = useState(15);
  const [notes, setNotes] = useState(
    'Flue gas exits furnace at 285 °C; neighboring food cold-storage needs year-round chilled water.'
  );

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<OptimizerResult | null>(null);
  const [usedFallback, setUsedFallback] = useState(false);

  const calc = useMemo(
    () =>
      calculateDecarbonisationImpact({
        fuelType,
        thermalLoadMW,
        operatingHoursPerYear,
        recoveryEfficiencyPct,
        gridTariffInrPerKwh,
        renewableBlendPct,
      }),
    [fuelType, thermalLoadMW, operatingHoursPerYear, recoveryEfficiencyPct, gridTariffInrPerKwh, renewableBlendPct]
  );

  const handleRunAiOptimizer = async () => {
    setAiLoading(true);
    setAiError(null);
    setUsedFallback(false);
    try {
      const resp = await fetch('/api/ai/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plantName,
          cluster,
          fuelType,
          thermalLoadMW,
          operatingHoursPerYear,
          recoveryEfficiencyPct,
          gridTariffInrPerKwh,
          renewableBlendPct,
          notes,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAiError(data.error || 'Optimization request failed.');
        return;
      }
      setAiResult(data.optimization as OptimizerResult);
      setUsedFallback(Boolean(data.fallbackMode));
    } catch {
      setAiError('Network error reaching optimization service.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleExportCsv = () => {
    const curve = buildRoiProjectionCurve(calc, 10);
    const lines = [
      'Year,Cumulative Energy Saving (INR Lakhs),Cumulative With CCTS (INR Lakhs),Net Energy Cashflow (INR Lakhs),Net With Carbon (INR Lakhs),Cumulative CO2e Avoided (t)',
      ...curve.map(
        (r) =>
          `${r.year},${r.cumulativeSavingsLakhs},${r.cumulativeWithCarbonLakhs},${r.netCashflowLakhs},${r.netWithCarbonLakhs},${r.cumulativeCo2Tonnes}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `symbiogrid-roi-${plantName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportReport = () => {
    const lines = [
      'SymbioGrid — SEBI BRSR Core Principle 6 Decarbonisation Snapshot',
      `Plant: ${plantName} (${cluster})`,
      `Primary Fuel: ${FUEL_SPECS[fuelType].label} (${FUEL_SPECS[fuelType].emissionNote})`,
      `Recoverable Energy: ${calc.annualRecoveredMWh} MWh/yr (${calc.annualRecoveredGJ} GJ/yr)`,
      `Avoided Emissions: ${calc.annualCo2AvoidedTonnes} tCO2e/yr`,
      `Estimated Annual Savings: ${formatInrLakhs(calc.annualCostSavingLakhs)}`,
      `Indicative CAPEX: ${formatInrLakhs(calc.estimatedCapexLakhs)} (Payback: ${calc.paybackMonths} months)`,
      `BEE PAT ESCert Equivalent: ${calc.escertMtoeEquivalent} Mtoe/yr`,
      '',
      aiResult ? `AI Executive Summary:\n${aiResult.summary}` : '',
      aiResult ? `BRSR Principle 6 Disclosure:\n${aiResult.brsrPrinciple6Summary}` : '',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `symbiogrid-brsr-${plantName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const avoidedRatioPct =
    calc.annualCo2BaselineTonnes > 0
      ? Math.min(100, Math.round((calc.annualCo2AvoidedTonnes / calc.annualCo2BaselineTonnes) * 100))
      : 0;

  return (
    <section className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b-2 border-[#F8CA48]/30">
        <div>
          <div className="text-xs font-extrabold tracking-widest text-[#D2F27D] mb-1">
            CEA v22.0 DECARBONISATION ENGINE
          </div>
          <h2 className="font-poster text-4xl sm:text-5xl text-[#F8CA48] leading-none">
            DECARBONISATION &amp; AI OPTIMIZER
          </h2>
          <p className="mt-2 text-sm text-[#FDE9B6] max-w-2xl">
            Real-time CEA Baseline v22.0 (0.675 kg CO₂/kWh) math, 10-year ROI projection, cluster energy Sankey flows, and print-ready BRSR Core Principle 6 exports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-full bg-[#27186A] border-2 border-[#F8CA48]/45 text-[#FFF8E7] hover:border-[#F8CA48] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            ROI CSV
          </button>
          <button
            type="button"
            onClick={handleExportReport}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-full bg-[#27186A] border-2 border-[#CBA7F5]/45 text-[#FFF8E7] hover:border-[#CBA7F5] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            BRSR TXT
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-full bg-[#F8CA48] text-[#120B38] hover:bg-[#FFD966] mood-ticket-shadow whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Print PDF Report
          </button>
        </div>
      </div>

      {/* Split Calculator & Live Output */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 rounded-2xl bg-[#27186A] border-2 border-[#F8CA48]/50 p-6 space-y-5 mood-comic-card">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-xs font-bold text-[#FDE9B6]">
              Plant Name
              <input
                value={plantName}
                onChange={(e) => setPlantName(e.target.value)}
                className="mt-1.5 w-full rounded-lg bg-[#120B38] border-2 border-[#F8CA48]/30 focus:border-[#F8CA48] px-3 py-2 text-sm text-[#FFF8E7] focus:outline-none"
              />
            </label>
            <label className="block text-xs font-bold text-[#FDE9B6]">
              Cluster Zone
              <select
                value={cluster}
                onChange={(e) => setCluster(e.target.value as ClusterZone)}
                className="mt-1.5 w-full rounded-lg bg-[#120B38] border-2 border-[#F8CA48]/30 focus:border-[#F8CA48] px-3 py-2 text-sm text-[#FFF8E7] focus:outline-none"
              >
                {CLUSTERS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block text-xs font-bold text-[#FDE9B6]">
            Baseline Fuel / Energy Source
            <select
              value={fuelType}
              onChange={(e) => setFuelType(e.target.value as FuelType)}
              className="mt-1.5 w-full rounded-lg bg-[#120B38] border-2 border-[#F8CA48]/30 focus:border-[#F8CA48] px-3 py-2 text-sm text-[#FFF8E7] focus:outline-none"
            >
              {(Object.keys(FUEL_SPECS) as FuelType[]).map((key) => (
                <option key={key} value={key}>
                  {FUEL_SPECS[key].label} — {FUEL_SPECS[key].emissionNote}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-4">
            <label className="block text-xs font-bold text-[#FDE9B6]">
              <span className="flex justify-between">
                <span>Continuous Waste Heat / Thermal Load</span>
                <span className="font-mono text-[#F8CA48] tabular-nums">{thermalLoadMW.toFixed(1)} MW</span>
              </span>
              <input
                type="range"
                min={0.5}
                max={25}
                step={0.1}
                value={thermalLoadMW}
                onChange={(e) => setThermalLoadMW(Number(e.target.value))}
                className="symbio-slider mt-2 w-full"
              />
            </label>

            <label className="block text-xs font-bold text-[#FDE9B6]">
              <span className="flex justify-between">
                <span>Target Heat Recovery Efficiency</span>
                <span className="font-mono text-[#D2F27D] tabular-nums">{recoveryEfficiencyPct}%</span>
              </span>
              <input
                type="range"
                min={15}
                max={80}
                step={1}
                value={recoveryEfficiencyPct}
                onChange={(e) => setRecoveryEfficiencyPct(Number(e.target.value))}
                className="symbio-slider mt-2 w-full"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="block text-xs font-bold text-[#FDE9B6]">
                Hours / Year
                <input
                  type="number"
                  min={500}
                  max={8760}
                  value={operatingHoursPerYear}
                  onChange={(e) => setOperatingHoursPerYear(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg bg-[#120B38] border-2 border-[#F8CA48]/30 px-3 py-2 text-sm font-mono text-[#FFF8E7] focus:border-[#F8CA48] focus:outline-none"
                />
              </label>
              <label className="block text-xs font-bold text-[#FDE9B6]">
                Tariff (₹/kWh)
                <input
                  type="number"
                  step="0.1"
                  min={1}
                  max={25}
                  value={gridTariffInrPerKwh}
                  onChange={(e) => setGridTariffInrPerKwh(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg bg-[#120B38] border-2 border-[#F8CA48]/30 px-3 py-2 text-sm font-mono text-[#FFF8E7] focus:border-[#F8CA48] focus:outline-none"
                />
              </label>
              <label className="block text-xs font-bold text-[#FDE9B6]">
                RE Blend (%)
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={renewableBlendPct}
                  onChange={(e) => setRenewableBlendPct(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg bg-[#120B38] border-2 border-[#F8CA48]/30 px-3 py-2 text-sm font-mono text-[#FFF8E7] focus:border-[#F8CA48] focus:outline-none"
                />
              </label>
            </div>
          </div>

          <label className="block text-xs font-bold text-[#FDE9B6]">
            Process Notes for AI Engineer
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1.5 w-full rounded-lg bg-[#120B38] border-2 border-[#F8CA48]/30 focus:border-[#F8CA48] px-3 py-2 text-sm text-[#FFF8E7] resize-none focus:outline-none"
            />
          </label>

          <button
            type="button"
            onClick={handleRunAiOptimizer}
            disabled={aiLoading}
            className="w-full flex items-center justify-center gap-2 py-3 text-sm font-extrabold rounded-xl bg-[#7B141A] hover:bg-[#9E1F27] border-2 border-[#F8CA48] text-[#F8CA48] disabled:opacity-50 transition-colors mood-ticket-clip print:hidden"
          >
            {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {aiLoading ? 'RUNNING AI ENGINEERING ANALYSIS...' : 'GENERATE AI RETROFIT PLAN'}
          </button>
        </div>

        {/* Live Quantitative Output Panel */}
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-2xl bg-[#120B38] border-2 border-[#D2F27D]/50 p-6 mood-comic-card">
            <h3 className="font-poster text-xl tracking-wide text-[#D2F27D] mb-4">
              VERIFIED ANNUAL IMPACT
            </h3>
            <div className="grid grid-cols-2 gap-5 tabular-nums">
              <div className="symbio-flash-card rounded-xl bg-[#27186A]/70 border border-[#D2F27D]/30 p-3.5">
                <div className="text-[11px] font-bold text-[#FDE9B6]/80">Avoided Emissions</div>
                <div className="mt-1 text-2xl md:text-3xl font-bold font-mono text-[#D2F27D]">
                  {calc.annualCo2AvoidedTonnes.toLocaleString('en-IN')} t
                </div>
                <div className="text-[11px] text-[#FDE9B6]/70 mt-0.5">CO₂e / year</div>
              </div>
              <div className="symbio-flash-card rounded-xl bg-[#27186A]/70 border border-[#F8CA48]/30 p-3.5">
                <div className="text-[11px] font-bold text-[#FDE9B6]/80">Energy Cost Saving</div>
                <div className="mt-1 text-2xl md:text-3xl font-bold font-mono text-[#F8CA48]">
                  {formatInrLakhs(calc.annualCostSavingLakhs)}
                </div>
                <div className="text-[11px] text-[#FDE9B6]/70 mt-0.5">per operating year</div>
              </div>
              <div className="symbio-flash-card rounded-xl bg-[#27186A]/70 border border-[#F6B6A5]/30 p-3.5">
                <div className="text-[11px] font-bold text-[#FDE9B6]/80">Indicative CAPEX / Payback</div>
                <div className="mt-1 text-lg font-bold font-mono text-[#FFF8E7]">
                  {formatInrLakhs(calc.estimatedCapexLakhs)} · {calc.paybackMonths} mo
                </div>
              </div>
              <div className="symbio-flash-card rounded-xl bg-[#27186A]/70 border border-[#CBA7F5]/30 p-3.5">
                <div className="text-[11px] font-bold text-[#FDE9B6]/80">BEE PAT ESCerts / CCTS</div>
                <div className="mt-1 text-lg font-bold font-mono text-[#CBA7F5]">
                  {calc.escertMtoeEquivalent} Mtoe · {formatInrLakhs(calc.carbonCreditValueLakhs)}
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[#F8CA48]/20">
              <div className="flex justify-between text-xs font-bold mb-2">
                <span className="text-[#FDE9B6]">Net emission reduction vs baseline</span>
                <span className="font-mono text-[#D2F27D] tabular-nums">{avoidedRatioPct}% captured</span>
              </div>
              <div className="h-3 w-full rounded-full bg-[#27186A] border border-[#F8CA48]/30 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#F8CA48] to-[#D2F27D] transition-all duration-200"
                  style={{ width: `${avoidedRatioPct}%` }}
                />
              </div>
            </div>
          </div>

          <RoiPaybackChart calc={calc} />
        </div>
      </div>

      {/* Full-width Interactive Sankey Diagram */}
      {listings.length > 0 && (
        <ClusterSankeyDiagram listings={listings} contracts={contracts} />
      )}

      {aiError && (
        <div className="rounded-2xl bg-[#7B141A]/80 border-2 border-[#F6B6A5] p-4 text-sm font-bold text-[#FFF8E7]">
          {aiError}
        </div>
      )}

      {aiResult && (
        <div className="rounded-2xl bg-[#120B38] border-3 border-[#F8CA48] p-6 space-y-5 mood-comic-card">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold tracking-widest text-[#F8CA48]">
                AI RETROFIT ASSESSMENT {usedFallback ? '· VERIFIED ENGINEERING MODEL' : '· LIVE GEMINI SYNTHESIS'}
              </span>
            </div>
            <p className="mt-1.5 text-sm text-[#FFF8E7] leading-relaxed">{aiResult.summary}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {aiResult.recommendedInterventions.map((rec, idx) => {
              const cardBorder = idx === 0 ? 'border-[#D2F27D]' : idx === 1 ? 'border-[#F8CA48]' : 'border-[#CBA7F5]';
              return (
                <div key={idx} className={`symbio-flash-card rounded-xl bg-[#27186A] border-2 ${cardBorder} p-4 flex flex-col`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="text-sm font-extrabold text-[#FFF8E7]">{rec.title}</h4>
                    <span className="text-xs font-mono font-bold text-[#D2F27D] tabular-nums">
                      {Math.round(rec.co2ReductionTonnes).toLocaleString('en-IN')} t/yr
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-bold text-[#F8CA48]">{rec.recommendedSystem}</p>
                  <p className="mt-2 text-xs text-[#FDE9B6] leading-relaxed flex-1">{rec.rationale}</p>
                  <div className="mt-3 pt-2 border-t border-[#F8CA48]/20 flex flex-wrap gap-2 text-[11px] font-mono text-[#CBA7F5] tabular-nums">
                    <span>CAPEX: {formatInrLakhs(rec.estimatedCapexLakhs)}</span>
                    <span>·</span>
                    <span>{rec.paybackMonths} mo</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[#F8CA48]/25 space-y-2 text-xs text-[#FDE9B6]">
            <p><strong className="text-[#F8CA48]">BRSR Core Principle 6:</strong> {aiResult.brsrPrinciple6Summary}</p>
            <p><strong className="text-[#D2F27D]">CCTS Readiness:</strong> {aiResult.cctsReadinessNote}</p>
          </div>
        </div>
      )}
    </section>
  );
}
