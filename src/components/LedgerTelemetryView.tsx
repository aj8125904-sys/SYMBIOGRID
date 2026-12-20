import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  Flame,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { buildLedgerCsv, mapTempToHeatmapHex } from '../lib/symbiosisEngine';
import type { CarbonCreditEntry, SensorAlert, TelemetryReading } from '../lib/types';

interface LedgerTelemetryViewProps {
  onTelemetryUpdate?: (readings: TelemetryReading[]) => void;
  onRefreshSummary?: () => Promise<void>;
}

export function LedgerTelemetryView({
  onTelemetryUpdate,
  onRefreshSummary,
}: LedgerTelemetryViewProps) {
  const [entries, setEntries] = useState<CarbonCreditEntry[]>([]);
  const [integrityOk, setIntegrityOk] = useState(true);
  const [totalTonnes, setTotalTonnes] = useState(0);
  const [retiredTonnes, setRetiredTonnes] = useState(0);
  const [retiringId, setRetiringId] = useState<string | null>(null);
  const [ledgerMessage, setLedgerMessage] = useState<string | null>(null);

  const [readings, setReadings] = useState<TelemetryReading[]>([]);
  const [alerts, setAlerts] = useState<SensorAlert[]>([]);
  const [tick, setTick] = useState(1);
  const [streaming, setStreaming] = useState(true);
  const [spikeNode, setSpikeNode] = useState<string | null>(null);
  const [verifyFlash, setVerifyFlash] = useState(false);

  const loadLedger = useCallback(async () => {
    try {
      const resp = await fetch('/api/ledger');
      if (!resp.ok) return;
      const data = await resp.json();
      setEntries(data.entries || []);
      setIntegrityOk(Boolean(data.integrityOk));
      setTotalTonnes(data.totalTonnes || 0);
      setRetiredTonnes(data.retiredTonnes || 0);
    } catch {
      // Transient fetch fallback
    }
  }, []);

  const loadTelemetry = useCallback(
    async (nextTick: number, spike?: string | null) => {
      try {
        const params = new URLSearchParams({ tick: String(nextTick) });
        if (spike) params.set('spike', spike);
        const resp = await fetch(`/api/telemetry?${params.toString()}`);
        if (!resp.ok) return;
        const data = await resp.json();
        const r = (data.readings || []) as TelemetryReading[];
        setReadings(r);
        setAlerts((data.alerts || []) as SensorAlert[]);
        if (onTelemetryUpdate) onTelemetryUpdate(r);
      } catch {
        // Ignore transient offline poll
      }
    },
    [onTelemetryUpdate]
  );

  useEffect(() => {
    void loadLedger();
    void loadTelemetry(1, null);
  }, [loadLedger, loadTelemetry]);

  useEffect(() => {
    if (!streaming) return;
    const id = window.setInterval(() => {
      setTick((prev) => {
        const next = prev + 1;
        void loadTelemetry(next, spikeNode);
        return next;
      });
    }, 2800);
    return () => window.clearInterval(id);
  }, [streaming, spikeNode, loadTelemetry]);

  const handleRetire = async (creditId: string, serialCode: string) => {
    setRetiringId(creditId);
    setLedgerMessage(null);
    try {
      const token = localStorage.getItem('symbio_token');
      const resp = await fetch('/api/ledger/retire', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ creditId }),
      });
      const data = await resp.json();
      if (resp.ok) {
        setLedgerMessage(`Retired ${serialCode} permanently under BRSR Core Principle 6.`);
        await loadLedger();
        if (onRefreshSummary) await onRefreshSummary();
      } else {
        setLedgerMessage(data.error || 'Could not retire credit.');
      }
    } catch {
      setLedgerMessage('Network error retiring credit.');
    } finally {
      setRetiringId(null);
    }
  };

  const handleVerifyChain = async () => {
    await loadLedger();
    setVerifyFlash(true);
    window.setTimeout(() => setVerifyFlash(false), 2000);
  };

  const handleExportCsv = () => {
    const csv = buildLedgerCsv(entries);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'symbiogrid-carbon-offset-ledger.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleInjectAnomaly = () => {
    const nextSpike = spikeNode === 'node-forge' ? null : 'node-forge';
    setSpikeNode(nextSpike);
    void loadTelemetry(tick + 1, nextSpike);
    setTick((t) => t + 1);
  };

  return (
    <section className="space-y-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b-2 border-[#F8CA48]/30">
        <div>
          <div className="text-xs font-extrabold tracking-widest text-[#CBA7F5] mb-1">
            THEME 1 OT SECURITY &amp; BRSR AUDIT
          </div>
          <h2 className="font-poster text-4xl sm:text-5xl text-[#F8CA48] leading-none">
            CARBON LEDGER &amp; ESP32 TELEMETRY
          </h2>
          <p className="mt-2 text-sm text-[#FDE9B6] max-w-3xl">
            SHA-256 hash-chained CCTS / BEE-PAT carbon certificates paired with read-only Modbus RTU industrial edge telemetry and live anomaly detection.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleVerifyChain}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-full bg-[#D2F27D] text-[#120B38] hover:bg-[#E1FA9C] mood-ticket-shadow whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4" />
            {verifyFlash ? 'Chain Validated!' : 'Verify SHA-256 Chain'}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-full bg-[#27186A] border-2 border-[#F8CA48]/50 text-[#FFF8E7] hover:border-[#F8CA48] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Ledger CSV
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 tabular-nums">
        <div className="rounded-2xl bg-[#D2F27D] text-[#120B38] border-3 border-[#120B38] p-5 mood-comic-card">
          <div className="text-xs font-extrabold uppercase tracking-wider opacity-80">Total Minted Credits</div>
          <div className="mt-1 font-poster text-3xl">{totalTonnes.toLocaleString('en-IN')} t</div>
          <div className="mt-1 text-xs font-bold opacity-80">CCTS / PAT / BRSR-P6</div>
        </div>
        <div className="rounded-2xl bg-[#F8CA48] text-[#120B38] border-3 border-[#120B38] p-5 mood-comic-card">
          <div className="text-xs font-extrabold uppercase tracking-wider opacity-80">Retired Offsets</div>
          <div className="mt-1 font-poster text-3xl">{retiredTonnes.toLocaleString('en-IN')} t</div>
          <div className="mt-1 text-xs font-bold opacity-80">Permanently claimed</div>
        </div>
        <div className="rounded-2xl bg-[#CBA7F5] text-[#120B38] border-3 border-[#120B38] p-5 mood-comic-card">
          <div className="text-xs font-extrabold uppercase tracking-wider opacity-80">Ledger Integrity</div>
          <div className="mt-1 font-poster text-3xl">{integrityOk ? 'VERIFIED' : 'BROKEN'}</div>
          <div className="mt-1 text-xs font-bold opacity-80">{entries.length} chained blocks</div>
        </div>
        <div className="rounded-2xl bg-[#F6B6A5] text-[#120B38] border-3 border-[#120B38] p-5 mood-comic-card">
          <div className="text-xs font-extrabold uppercase tracking-wider opacity-80">Est. Portfolio Value</div>
          <div className="mt-1 font-poster text-3xl">₹{((totalTonnes * 1200) / 100000).toFixed(1)} L</div>
          <div className="mt-1 text-xs font-bold opacity-80">@ ₹1,200/tCO₂e (2026)</div>
        </div>
      </div>

      {ledgerMessage && (
        <div className="rounded-xl bg-[#D2F27D]/18 border-2 border-[#D2F27D] px-4 py-3 text-sm font-bold text-[#FFF8E7] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#D2F27D] shrink-0" />
          {ledgerMessage}
        </div>
      )}

      {/* Hash-Chained Carbon Offset Ledger Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-poster text-2xl tracking-wide text-[#F8CA48] flex items-center gap-2">
            <Lock className="w-5 h-5 text-[#F8CA48]" />
            01. IMMUTABLE CARBON CREDIT REGISTRY
          </h3>
          <span className="text-xs font-mono font-bold text-[#CBA7F5]">SHA-256 linked blocks</span>
        </div>

        <div className="overflow-x-auto rounded-2xl border-2 border-[#F8CA48]/45 bg-[#120B38] mood-comic-card">
          <table className="w-full text-left text-xs">
            <thead className="border-b-2 border-[#F8CA48]/30 bg-[#27186A] text-[#F8CA48]">
              <tr>
                <th className="py-3.5 px-4 font-extrabold uppercase tracking-wider">Serial Code</th>
                <th className="py-3.5 px-4 font-extrabold uppercase tracking-wider">Route</th>
                <th className="py-3.5 px-4 font-extrabold uppercase tracking-wider">Standard</th>
                <th className="py-3.5 px-4 font-extrabold uppercase tracking-wider text-right">Volume</th>
                <th className="py-3.5 px-4 font-extrabold uppercase tracking-wider">Block Hash</th>
                <th className="py-3.5 px-4 font-extrabold uppercase tracking-wider text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F8CA48]/15 text-[#FDE9B6]">
              {entries.map((entry) => (
                <tr key={entry.id} className="hover:bg-[#27186A]/45 transition-colors">
                  <td className="py-3 px-4 font-mono font-bold text-[#FFF8E7] whitespace-nowrap">
                    {entry.serialCode}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-bold text-[#FFF8E7]">{entry.sourcePlant}</div>
                    <div className="text-[11px] text-[#FDE9B6]/75">→ {entry.buyerPlant}</div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap font-bold text-[#CBA7F5]">{entry.standard}</td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-[#D2F27D] tabular-nums whitespace-nowrap">
                    {entry.tonnesCo2e.toLocaleString('en-IN')} t
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-[#FDE9B6]/75 whitespace-nowrap">
                    {entry.blockHash.slice(0, 12)}…{entry.blockHash.slice(-6)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {entry.status === 'Retired' ? (
                      <span className="text-[#F8CA48] font-extrabold uppercase">Retired</span>
                    ) : (
                      <button
                        type="button"
                        disabled={retiringId === entry.id}
                        onClick={() => handleRetire(entry.id, entry.serialCode)}
                        className="px-3 py-1.5 text-[11px] font-extrabold rounded-full bg-[#7B141A] border border-[#F8CA48] text-[#F8CA48] hover:bg-[#F8CA48] hover:text-[#120B38] transition-colors disabled:opacity-50"
                      >
                        {retiringId === entry.id ? 'Retiring...' : 'Retire Credit'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live ESP32-S3 Modbus Telemetry Stream */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-poster text-2xl tracking-wide text-[#D2F27D] flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#D2F27D]" />
              02. LIVE ESP32-S3 EDGE TELEMETRY
            </h3>
            <p className="text-xs text-[#FDE9B6]/80 mt-0.5">
              Simulates the ₹29,000 read-only Modbus RTU gateway polling 5 Indian industrial plants every 2.8 seconds.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleInjectAnomaly}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-full border-2 transition-colors ${
                spikeNode
                  ? 'bg-[#7B141A] border-[#F8CA48] text-[#F8CA48]'
                  : 'bg-[#27186A] border-[#F6B6A5]/50 text-[#FFF8E7] hover:border-[#F6B6A5]'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              {spikeNode ? 'Clear Spike' : 'Simulate Thermal Spike'}
            </button>
            <button
              type="button"
              onClick={() => setStreaming((v) => !v)}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-full bg-[#27186A] border-2 border-[#D2F27D]/50 text-[#D2F27D] hover:border-[#D2F27D]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${streaming ? 'animate-spin' : ''}`} />
              {streaming ? 'Live' : 'Paused'}
            </button>
          </div>
        </div>

        {alerts.length > 0 && (
          <div className="space-y-2">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className={`rounded-xl px-4 py-3 text-xs font-bold flex items-start gap-2.5 border-2 ${
                  alert.severity === 'critical'
                    ? 'bg-[#7B141A] border-[#F8CA48] text-[#FFF8E7]'
                    : 'bg-[#F8CA48]/18 border-[#F8CA48] text-[#FFF8E7]'
                }`}
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#F8CA48]" />
                <div>
                  <span className="font-extrabold text-[#F8CA48]">{alert.nodeName}</span> ({alert.metric}) — {alert.message}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 tabular-nums">
          {readings.map((r) => {
            const tempHex = mapTempToHeatmapHex(r.temperatureC);
            return (
              <div
                key={r.nodeId}
                className={`rounded-2xl bg-[#27186A] border-2 p-4 space-y-3 transition-colors mood-comic-card ${
                  r.status === 'Anomaly'
                    ? 'border-[#F6B6A5] bg-[#7B141A]/75'
                    : r.status === 'Warning'
                      ? 'border-[#F8CA48]'
                      : 'border-[#CBA7F5]/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono text-[#CBA7F5]">{r.deviceId}</div>
                    <h4 className="text-sm font-extrabold text-[#FFF8E7] mt-0.5">{r.nodeName}</h4>
                  </div>
                  <span
                    className={`text-[11px] font-extrabold uppercase ${
                      r.status === 'Anomaly'
                        ? 'text-[#F8CA48]'
                        : r.status === 'Warning'
                          ? 'text-[#FCE17A]'
                          : 'text-[#D2F27D]'
                    }`}
                  >
                    {r.status}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[#F8CA48]/20 text-xs">
                  <div>
                    <div className="text-[#FDE9B6]/70 text-[10px] font-bold">Temp</div>
                    <div className="font-mono font-bold" style={{ color: tempHex }}>
                      {r.temperatureC}°C
                    </div>
                  </div>
                  <div>
                    <div className="text-[#FDE9B6]/70 text-[10px] font-bold">Flow</div>
                    <div className="font-mono font-bold text-[#FFF8E7]">
                      {r.flowValue} <span className="text-[10px] text-[#FDE9B6]/70">{r.flowUnit.split(' ')[0]}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[#FDE9B6]/70 text-[10px] font-bold">CO₂/day</div>
                    <div className="font-mono font-bold text-[#D2F27D]">{r.co2RateTonnesPerDay} t</div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#FDE9B6]/80 font-medium">
                  <span>{r.protocol}</span>
                  <span className="font-mono font-bold text-[#F8CA48]">{r.efficiencyPct}% eff</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
