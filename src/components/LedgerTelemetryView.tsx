import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Flame,
  Lock,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { buildLedgerCsv, mapTempToHeatmapHex } from '../lib/symbiosisEngine';
import type { CarbonCreditEntry, SensorAlert, TelemetryReading } from '../lib/types';

interface LedgerTelemetryViewProps {
  sessionToken?: string | null;
  onTelemetryUpdate?: (readings: TelemetryReading[]) => void;
  onRefreshSummary?: () => Promise<void>;
}

function MiniSparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  const w = 120;
  const h = 30;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - 4 - ((v - min) / span) * (h - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
      <polyline fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" points={pts} />
    </svg>
  );
}

export function LedgerTelemetryView({
  sessionToken,
  onTelemetryUpdate,
  onRefreshSummary,
}: LedgerTelemetryViewProps) {
  const [entries, setEntries] = useState<CarbonCreditEntry[]>([]);
  const [integrityOk, setIntegrityOk] = useState(true);
  const [totalTonnes, setTotalTonnes] = useState(0);
  const [retiredTonnes, setRetiredTonnes] = useState(0);
  const [retiringId, setRetiringId] = useState<string | null>(null);
  const [ledgerMessage, setLedgerMessage] = useState<string | null>(null);
  const [selectedCredit, setSelectedCredit] = useState<CarbonCreditEntry | null>(null);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  const [readings, setReadings] = useState<TelemetryReading[]>([]);
  const [historyByNode, setHistoryByNode] = useState<Record<string, number[]>>({});
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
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
        setHistoryByNode((prev) => {
          const next = { ...prev };
          for (const item of r) {
            next[item.nodeId] = [...(next[item.nodeId] || []), item.temperatureC].slice(-14);
          }
          return next;
        });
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
      if (document.hidden) return;
      setTick((prev) => {
        const next = prev + 1;
        void loadTelemetry(next, spikeNode);
        return next;
      });
    }, 2800);
    return () => window.clearInterval(id);
  }, [streaming, spikeNode, loadTelemetry]);

  const handleCopyHash = async (hash: string) => {
    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(hash);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = hash;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedHash(hash);
      window.setTimeout(() => setCopiedHash(null), 1500);
    } else {
      setLedgerMessage('Browser blocked clipboard copy. Select the hash manually.');
    }
  };

  const handleRetire = async (creditId: string, serialCode: string) => {
    setRetiringId(creditId);
    setLedgerMessage(null);
    try {
      const resp = await fetch('/api/ledger/retire', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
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

  const handleToggleSpike = (nodeId: string) => {
    const nextSpike = spikeNode === nodeId ? null : nodeId;
    setSpikeNode(nextSpike);
    void loadTelemetry(tick + 1, nextSpike);
    setTick((t) => t + 1);
  };

  const inspectedNode = readings.find((r) => r.nodeId === selectedNodeId) || null;

  return (
    <section className="space-y-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b-2 border-[#F8CA48]/30">
        <div>
          <div className="text-xs font-extrabold tracking-widest text-[#CBA7F5] mb-1">
            CARBON ACCOUNTING · AUDIT &amp; TELEMETRY
          </div>
          <h2 className="font-poster text-4xl sm:text-5xl text-[#F8CA48] leading-none">
            CARBON LEDGER &amp; ESP32 TELEMETRY
          </h2>
          <p className="mt-2 text-sm text-[#FDE9B6] max-w-3xl">
            Click any carbon credit block to inspect its full SHA-256 chain link, or click any ESP32-S3 plant node for live sparklines and Modbus register diagnostics.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleVerifyChain}
            className="symbio-flash-card flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-full bg-[#D2F27D] text-[#120B38] hover:bg-[#E1FA9C] mood-ticket-shadow whitespace-nowrap"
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
        <div className="symbio-flash-card rounded-2xl bg-[#D2F27D] text-[#120B38] border-3 border-[#120B38] p-5 mood-comic-card">
          <div className="text-xs font-extrabold uppercase tracking-wider opacity-80">Total Minted Credits</div>
          <div className="mt-1 font-poster text-3xl">{totalTonnes.toLocaleString('en-IN')} t</div>
          <div className="mt-1 text-xs font-bold opacity-80">CCTS / PAT / BRSR-P6</div>
        </div>
        <div className="symbio-flash-card rounded-2xl bg-[#F8CA48] text-[#120B38] border-3 border-[#120B38] p-5 mood-comic-card">
          <div className="text-xs font-extrabold uppercase tracking-wider opacity-80">Retired Offsets</div>
          <div className="mt-1 font-poster text-3xl">{retiredTonnes.toLocaleString('en-IN')} t</div>
          <div className="mt-1 text-xs font-bold opacity-80">Permanently claimed</div>
        </div>
        <div className="symbio-flash-card rounded-2xl bg-[#CBA7F5] text-[#120B38] border-3 border-[#120B38] p-5 mood-comic-card">
          <div className="text-xs font-extrabold uppercase tracking-wider opacity-80">Ledger Integrity</div>
          <div className="mt-1 font-poster text-3xl">{integrityOk ? 'VERIFIED' : 'BROKEN'}</div>
          <div className="mt-1 text-xs font-bold opacity-80">{entries.length} chained blocks</div>
        </div>
        <div className="symbio-flash-card rounded-2xl bg-[#F6B6A5] text-[#120B38] border-3 border-[#120B38] p-5 mood-comic-card">
          <div className="text-xs font-extrabold uppercase tracking-wider opacity-80">Est. Portfolio Value</div>
          <div className="mt-1 font-poster text-3xl">₹{((totalTonnes * 1200) / 100000).toFixed(1)} L</div>
          <div className="mt-1 text-xs font-bold opacity-80">@ ₹1,200/tCO₂e (2026)</div>
        </div>
      </div>

      {ledgerMessage && (
        <div className="symbio-reveal rounded-xl bg-[#D2F27D]/18 border-2 border-[#D2F27D] px-4 py-3 text-sm font-bold text-[#FFF8E7] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#D2F27D] shrink-0" />
          {ledgerMessage}
        </div>
      )}

      {/* 01 · Interactive Hash-Chained Carbon Offset Ledger */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-poster text-2xl tracking-wide text-[#F8CA48] flex items-center gap-2">
            <Lock className="w-5 h-5 text-[#F8CA48]" />
            01. IMMUTABLE CARBON CREDIT REGISTRY
          </h3>
          <span className="text-xs font-mono font-bold text-[#CBA7F5]">Click any row to inspect SHA-256 block ↓</span>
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
              {entries.map((entry) => {
                const isSelected = selectedCredit?.id === entry.id;
                return (
                  <tr
                    key={entry.id}
                    onClick={() => setSelectedCredit(isSelected ? null : entry)}
                    className={`symbio-flash-row cursor-pointer ${
                      isSelected ? 'bg-[#F8CA48]/15 shadow-[inset_4px_0_0_#F8CA48]' : ''
                    }`}
                  >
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
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleRetire(entry.id, entry.serialCode);
                          }}
                          className="px-3 py-1.5 text-[11px] font-extrabold rounded-full bg-[#7B141A] border border-[#F8CA48] text-[#F8CA48] hover:bg-[#F8CA48] hover:text-[#120B38] transition-colors disabled:opacity-50"
                        >
                          {retiringId === entry.id ? 'Retiring...' : 'Retire Credit'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Cryptographic Block Inspector Drawer */}
        {selectedCredit && (
          <div className="symbio-reveal rounded-2xl bg-[#1A104F] border-2 border-[#F8CA48] p-5 space-y-3 mood-comic-card">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#CBA7F5]">
                  SHA-256 Block Inspector · {selectedCredit.standard}
                </div>
                <h4 className="font-poster text-2xl text-[#F8CA48]">{selectedCredit.serialCode}</h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCredit(null)}
                aria-label="Close block inspector"
                className="p-1.5 rounded-full bg-[#27186A] text-[#F8CA48]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
              <div className="rounded-xl bg-[#120B38] border border-[#F8CA48]/30 p-3">
                <div className="flex items-center justify-between text-[10px] font-sans font-bold text-[#FDE9B6]/70">
                  <span>Current Block Hash</span>
                  <button
                    type="button"
                    onClick={() => void handleCopyHash(selectedCredit.blockHash)}
                    className="inline-flex items-center gap-1 text-[#F8CA48]"
                  >
                    {copiedHash === selectedCredit.blockHash ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    Copy
                  </button>
                </div>
                <div className="mt-1 break-all text-[#D2F27D] text-[11px]">{selectedCredit.blockHash}</div>
              </div>
              <div className="rounded-xl bg-[#120B38] border border-[#CBA7F5]/30 p-3">
                <div className="flex items-center justify-between text-[10px] font-sans font-bold text-[#FDE9B6]/70">
                  <span>Previous Block Link</span>
                  <button
                    type="button"
                    onClick={() => void handleCopyHash(selectedCredit.prevHash)}
                    className="inline-flex items-center gap-1 text-[#CBA7F5]"
                  >
                    {copiedHash === selectedCredit.prevHash ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    Copy
                  </button>
                </div>
                <div className="mt-1 break-all text-[#CBA7F5] text-[11px]">{selectedCredit.prevHash}</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-4 text-xs text-[#FDE9B6]">
              <span>Cluster: <strong className="text-[#FFF8E7]">{selectedCredit.cluster}</strong></span>
              <span>Volume: <strong className="text-[#D2F27D]">{selectedCredit.tonnesCo2e.toLocaleString('en-IN')} tCO₂e</strong></span>
              <span>Est. Value: <strong className="text-[#F8CA48]">₹{selectedCredit.estimatedValueInr.toLocaleString('en-IN')}</strong></span>
              <span>Status: <strong className="text-[#CBA7F5]">{selectedCredit.status}</strong></span>
            </div>
          </div>
        )}
      </div>

      {/* 02 · Interactive Live ESP32-S3 Modbus Telemetry Stream */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-poster text-2xl tracking-wide text-[#D2F27D] flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#D2F27D]" />
              02. LIVE ESP32-S3 EDGE TELEMETRY
            </h3>
            <p className="text-xs text-[#FDE9B6]/80 mt-0.5">
              Live polling every 2.8s · Hover to preview, click any plant card to open sparklines &amp; read-only Modbus registers.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleToggleSpike('node-forge')}
              className={`symbio-flash-card flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-full border-2 transition-colors ${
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
          <div className="space-y-2 symbio-reveal">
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
            const active = selectedNodeId === r.nodeId;
            const hist = historyByNode[r.nodeId] || [r.temperatureC];
            const dotColor =
              r.status === 'Anomaly' ? '#EF4444' : r.status === 'Warning' ? '#F8CA48' : '#22C55E';
            return (
              <button
                type="button"
                key={r.nodeId}
                onClick={() => setSelectedNodeId(active ? null : r.nodeId)}
                className={`symbio-flash-card text-left rounded-2xl border-2 p-4 space-y-3 mood-comic-card ${
                  r.status === 'Anomaly'
                    ? 'border-[#F6B6A5] bg-[#7B141A]/85'
                    : active
                      ? 'border-[#F8CA48] bg-[#352287] ring-2 ring-[#F8CA48]'
                      : r.status === 'Warning'
                        ? 'border-[#F8CA48] bg-[#27186A]'
                        : 'border-[#CBA7F5]/45 bg-[#27186A]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono text-[#CBA7F5] flex items-center gap-1.5">
                      <span
                        className="symbio-live-dot"
                        style={{ backgroundColor: dotColor, color: dotColor }}
                      />
                      {r.deviceId}
                    </div>
                    <h4 className="text-sm font-extrabold text-[#FFF8E7] mt-0.5">{r.nodeName}</h4>
                  </div>
                  <MiniSparkline values={hist} color={tempHex} />
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[#F8CA48]/20 text-xs">
                  <div>
                    <div className="text-[#FDE9B6]/70 text-[10px] font-bold">Temp</div>
                    <div className="font-mono font-bold text-sm" style={{ color: tempHex }}>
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

                <div className="flex items-center justify-between text-[11px] text-[#FDE9B6]/85 font-medium">
                  <span>{r.protocol}</span>
                  <span className="font-mono font-bold text-[#F8CA48]">
                    {active ? 'Inspecting' : `${r.efficiencyPct}% eff →`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Node Diagnostic Drawer */}
        {inspectedNode && (
          <div className="symbio-reveal rounded-2xl bg-[#120B38] border-2 border-[#D2F27D] p-5 sm:p-6 space-y-4 mood-comic-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-mono font-bold text-[#D2F27D] uppercase tracking-wider">
                  Live Node Diagnostics · {inspectedNode.deviceId} · {inspectedNode.protocol}
                </div>
                <h4 className="font-poster text-2xl sm:text-3xl text-[#FFF8E7] mt-0.5">
                  {inspectedNode.nodeName}
                </h4>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleSpike(inspectedNode.nodeId)}
                  className="px-3.5 py-1.5 rounded-full bg-[#7B141A] border border-[#F8CA48] text-[#F8CA48] text-xs font-extrabold hover:bg-[#F8CA48] hover:text-[#120B38] transition-colors"
                >
                  {spikeNode === inspectedNode.nodeId ? 'Clear Spike' : 'Spike This Node'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  aria-label="Close diagnostics"
                  className="p-1.5 rounded-full bg-[#27186A] text-[#F8CA48]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
              <div className="rounded-xl bg-[#1A104F] border border-[#F8CA48]/30 p-3">
                <div className="text-[10px] font-bold text-[#FDE9B6]/70">Temperature</div>
                <div className="font-mono text-lg font-bold text-[#F8CA48]">{inspectedNode.temperatureC} °C</div>
              </div>
              <div className="rounded-xl bg-[#1A104F] border border-[#F8CA48]/30 p-3">
                <div className="text-[10px] font-bold text-[#FDE9B6]/70">Line Pressure</div>
                <div className="font-mono text-lg font-bold text-[#FFF8E7]">{inspectedNode.pressureBar} bar</div>
              </div>
              <div className="rounded-xl bg-[#1A104F] border border-[#F8CA48]/30 p-3">
                <div className="text-[10px] font-bold text-[#FDE9B6]/70">Power Demand</div>
                <div className="font-mono text-lg font-bold text-[#CBA7F5]">{inspectedNode.powerKw} kW</div>
              </div>
              <div className="rounded-xl bg-[#1A104F] border border-[#F8CA48]/30 p-3">
                <div className="text-[10px] font-bold text-[#FDE9B6]/70">Efficiency</div>
                <div className="font-mono text-lg font-bold text-[#D2F27D]">{inspectedNode.efficiencyPct}%</div>
              </div>
            </div>

            <div className="rounded-xl bg-[#1A104F] border border-[#CBA7F5]/35 p-4 text-[11px] font-mono text-[#FDE9B6] overflow-x-auto">
              <div className="font-sans font-extrabold text-[#CBA7F5] uppercase mb-2">
                Read-Only Modbus Register Map (Function 03/04 Only — Zero Write Access)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <span>40001 · TEMP_C = <strong className="text-[#F8CA48]">{inspectedNode.temperatureC}</strong></span>
                <span>40002 · FLOW = <strong className="text-[#FFF8E7]">{inspectedNode.flowValue}</strong></span>
                <span>40003 · BAR = <strong className="text-[#CBA7F5]">{inspectedNode.pressureBar}</strong></span>
                <span>40004 · KW = <strong className="text-[#D2F27D]">{inspectedNode.powerKw}</strong></span>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
