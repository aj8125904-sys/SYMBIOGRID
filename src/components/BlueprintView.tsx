import { useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Cpu,
  Loader2,
  Mail,
  MessageCircle,
  Send,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { COMPLIANCE_STANDARDS, DEPLOYMENT_PHASES, HARDWARE_BOM } from '../lib/twinData';
import type { ClusterZone } from '../lib/types';

const CONTACT_DEPTS = ['Operations', 'Edge Hardware', 'Carbon & Audit', 'Cluster Pilots'] as const;
type Dept = (typeof CONTACT_DEPTS)[number];

const TEAM_CARDS: Array<{
  dept: Dept;
  name: string;
  role: string;
  focus: string;
  email: string;
  phone: string;
  clusterPreset: ClusterZone;
  accent: string;
}> = [
  {
    dept: 'Operations',
    name: 'Pune-Chakan Desk',
    role: 'Auto & Forging Cluster Ops',
    focus: 'Exhaust heat tie-ins, VAM chillers & valve cut-overs',
    email: 'chakan@symbiogrid.in',
    phone: '919820451230',
    clusterPreset: 'Pune-Chakan Auto Hub',
    accent: 'bg-[#F8CA48]',
  },
  {
    dept: 'Edge Hardware',
    name: 'Field Commissioning',
    role: 'ESP32-S3 & Instrumentation',
    focus: 'Read-only Modbus RTU taps, PT1000 & clamp-on meters',
    email: 'hardware@symbiogrid.in',
    phone: '919820451230',
    clusterPreset: 'Pune-Chakan Auto Hub',
    accent: 'bg-[#D2F27D]',
  },
  {
    dept: 'Carbon & Audit',
    name: 'BRSR & CCTS Desk',
    role: 'MRV & Compliance Engineering',
    focus: 'CEA v22.0 baselines, ESCerts & SHA-256 ledger audits',
    email: 'carbon@symbiogrid.in',
    phone: '919820451230',
    clusterPreset: 'Jamshedpur Steel Belt',
    accent: 'bg-[#CBA7F5]',
  },
  {
    dept: 'Cluster Pilots',
    name: 'Ankleshwar & Jamshedpur',
    role: 'ZLD, Slag & Steam Networks',
    focus: 'Chemical/steel by-product recovery & multi-plant onboarding',
    email: 'pilots@symbiogrid.in',
    phone: '919820451230',
    clusterPreset: 'Ankleshwar GIDC',
    accent: 'bg-[#F6B6A5]',
  },
];

const CLUSTERS: ClusterZone[] = [
  'Pune-Chakan Auto Hub',
  'Ankleshwar GIDC',
  'Jamshedpur Steel Belt',
  'Sriperumbudur Corridor',
  'Ludhiana Textile Park',
  'Visakhapatnam Steel & Port Hub',
  'Ahmedabad-Vapi Chemical Corridor',
];

interface BlueprintViewProps {
  focusSection?: 'kit' | 'contact';
  onNotify?: (text: string, tone?: 'success' | 'info' | 'error') => void;
}

export function BlueprintView({ focusSection = 'kit', onNotify }: BlueprintViewProps) {
  const [selectedDept, setSelectedDept] = useState<'All' | Dept>(
    focusSection === 'contact' ? 'Operations' : 'All'
  );
  const [selectedBomId, setSelectedBomId] = useState<string>(HARDWARE_BOM[0].id);
  const [selectedStdName, setSelectedStdName] = useState<string>(COMPLIANCE_STANDARDS[0].name);
  const [selectedPhaseIdx, setSelectedPhaseIdx] = useState<number>(0);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);

  const [nodeCount, setNodeCount] = useState(3);
  const [inqName, setInqName] = useState('');
  const [inqPlant, setInqPlant] = useState('');
  const [inqCluster, setInqCluster] = useState<ClusterZone>('Pune-Chakan Auto Hub');
  const [inqMessage, setInqMessage] = useState('');
  const [inqLoading, setInqLoading] = useState(false);
  const [lastInquiryId, setLastInquiryId] = useState<string | null>(null);

  const visibleTeam =
    selectedDept === 'All' ? TEAM_CARDS : TEAM_CARDS.filter((m) => m.dept === selectedDept);

  const unitTotal = HARDWARE_BOM.reduce((s, r) => s + r.costNum, 0);
  const estimatedBatchInr = unitTotal * nodeCount;

  const activeBom = HARDWARE_BOM.find((b) => b.id === selectedBomId) || HARDWARE_BOM[0];
  const activeStd =
    COMPLIANCE_STANDARDS.find((s) => s.name === selectedStdName) || COMPLIANCE_STANDARDS[0];
  const activePhase = DEPLOYMENT_PHASES[selectedPhaseIdx] || DEPLOYMENT_PHASES[0];

  const handleCopyEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(email);
      onNotify?.(`Copied ${email}`, 'info');
      window.setTimeout(() => setCopiedEmail(null), 1600);
    } catch {
      onNotify?.(`Email: ${email}`, 'info');
    }
  };

  const handleSubmitInquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (!inqName.trim() || !inqPlant.trim()) return;
    setInqLoading(true);
    try {
      const resp = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: inqName.trim(),
          plantName: inqPlant.trim(),
          cluster: inqCluster,
          nodeCount,
          message: inqMessage.trim(),
        }),
      });
      if (resp.ok) {
        const data = await resp.json().catch(() => ({}));
        setLastInquiryId(data.inquiry?.id || `REQ-${Date.now().toString().slice(-6)}`);
        setInqName('');
        setInqPlant('');
        setInqMessage('');
        onNotify?.('Commissioning inquiry logged — our cluster ops team will follow up.', 'success');
      } else {
        onNotify?.('Could not submit inquiry right now. Please try again.', 'error');
      }
    } catch {
      onNotify?.('Network error submitting inquiry.', 'error');
    } finally {
      setInqLoading(false);
    }
  };

  return (
    <section className="space-y-12">
      {/* Header */}
      <div className="pb-6 border-b-2 border-[#F8CA48]/30">
        <div className="text-xs font-extrabold tracking-widest text-[#F6B6A5] mb-1">
          {focusSection === 'contact' ? 'CLUSTER OPERATIONS & SUPPORT' : 'EDGE HARDWARE & ROLLOUT'}
        </div>
        <h2 className="font-poster text-4xl sm:text-5xl text-[#F8CA48] leading-none">
          {focusSection === 'contact' ? 'CONTACT & PILOT REQUEST' : 'ESP32-S3 EDGE KIT & DEPLOYMENT'}
        </h2>
        <p className="mt-2 text-sm text-[#FDE9B6] max-w-3xl">
          Click any hardware component, compliance standard, rollout phase, or operations desk to inspect full engineering specifications and live deployment details.
        </p>
      </div>

      {/* Hardware Kit Showcase + Live Cost Estimator */}
      <div className="symbio-flash-card rounded-3xl bg-gradient-to-br from-[#352287] via-[#27186A] to-[#7B141A] border-4 border-[#F8CA48] p-6 sm:p-8 flex flex-col lg:flex-row items-center gap-8 mood-comic-card">
        <div className="w-full lg:w-64 h-56 rounded-2xl bg-[#120B38] border-3 border-[#F8CA48] flex flex-col items-center justify-center p-4 text-center shrink-0">
          <Cpu className="w-16 h-16 text-[#F8CA48] mb-2 animate-float-gentle" />
          <div className="font-poster text-2xl text-[#D2F27D]">SYMBIO EDGE KIT</div>
          <div className="font-mono text-xl font-bold text-[#FFF8E7] mt-1">
            ₹{unitTotal.toLocaleString('en-IN')} / Node
          </div>
          <div className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-bold text-[#D2F27D]">
            <span className="symbio-live-dot text-[#22C55E] bg-[#22C55E]" />
            IP65 · Read-Only RTU
          </div>
        </div>
        <div className="space-y-4 flex-1 w-full">
          <span className="inline-block px-3 py-1 rounded-full bg-[#F8CA48] text-[#120B38] text-xs font-extrabold tracking-widest">
            READ-ONLY · ZERO PLC DOWNTIME
          </span>
          <h3 className="font-poster text-3xl sm:text-4xl text-[#FFF8E7]">
            NON-INVASIVE INDUSTRIAL SENSOR NODE
          </h3>
          <p className="text-sm text-[#FDE9B6] leading-relaxed max-w-2xl">
            Clamps onto existing exhaust ducts, steam headers, and ZLD lines with PT1000 RTD probes, ultrasonic flowmeters, CT power clamps, and IP65 shielding — zero write-back path to your plant PLC.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-4 max-w-xl">
            <label className="flex-1 text-xs font-bold text-[#FDE9B6]">
              <span className="flex justify-between mb-1.5">
                <span>Estimate Cluster Rollout Size</span>
                <span className="font-mono text-[#F8CA48]">{nodeCount} {nodeCount === 1 ? 'plant' : 'plants'}</span>
              </span>
              <input
                type="range"
                min={1}
                max={25}
                step={1}
                value={nodeCount}
                onChange={(e) => setNodeCount(Number(e.target.value))}
                className="symbio-slider w-full"
              />
            </label>
            <div className="rounded-xl bg-[#120B38] border-2 border-[#D2F27D] px-4 py-2.5 text-center shrink-0">
              <div className="text-[10px] font-bold text-[#FDE9B6]/75 uppercase">Est. Hardware Total</div>
              <div className="font-mono text-lg font-bold text-[#D2F27D] tabular-nums">
                ₹{(estimatedBatchInr / 100000).toFixed(2)} L
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 01 · Interactive Hardware Field BOM */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h3 className="font-poster text-2xl sm:text-3xl text-[#F8CA48]">
            01. NODE BILL OF MATERIALS
          </h3>
          <span className="text-xs font-bold text-[#D2F27D]">Click any row to inspect specs ↓</span>
        </div>

        {/* Mobile Interactive Cards */}
        <div className="sm:hidden space-y-3">
          {HARDWARE_BOM.map((row) => {
            const active = row.id === selectedBomId;
            return (
              <button
                type="button"
                key={row.id}
                onClick={() => setSelectedBomId(row.id)}
                className={`symbio-flash-card w-full text-left rounded-2xl border-2 p-4 space-y-1.5 mood-comic-card ${
                  active ? 'border-[#F8CA48] bg-[#27186A]' : 'border-[#F8CA48]/40 bg-[#120B38]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="text-xs font-extrabold text-[#FFF8E7] leading-snug">{row.item}</div>
                  <div className="font-mono text-xs font-bold text-[#D2F27D] shrink-0 tabular-nums">
                    {row.costInr}
                  </div>
                </div>
                <div className="text-[11px] font-bold text-[#F8CA48]">Qty: {row.qty}</div>
                <div className="text-[11px] text-[#FDE9B6]/85 leading-relaxed">{row.purpose}</div>
              </button>
            );
          })}
        </div>

        {/* Desktop Interactive Table */}
        <div className="hidden sm:block overflow-x-auto rounded-2xl border-2 border-[#F8CA48]/50 bg-[#120B38] mood-comic-card">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead className="border-b border-[#F8CA48]/25 bg-[#27186A] text-[#F8CA48]">
              <tr>
                <th className="py-3 px-4 font-bold">Component</th>
                <th className="py-3 px-4 font-bold">Qty</th>
                <th className="py-3 px-4 font-bold text-right">Unit Cost</th>
                <th className="py-3 px-4 font-bold">Field Purpose</th>
                <th className="py-3 px-4 font-bold text-right">Specs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F8CA48]/12 text-[#FDE9B6]">
              {HARDWARE_BOM.map((row) => {
                const active = row.id === selectedBomId;
                return (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedBomId(row.id)}
                    className={`symbio-flash-row cursor-pointer ${
                      active ? 'bg-[#F8CA48]/15 shadow-[inset_4px_0_0_#F8CA48]' : ''
                    }`}
                  >
                    <td className="py-3.5 px-4 font-bold text-[#FFF8E7]">{row.item}</td>
                    <td className="py-3.5 px-4 whitespace-nowrap">{row.qty}</td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-[#D2F27D] tabular-nums whitespace-nowrap">
                      {row.costInr}
                    </td>
                    <td className="py-3.5 px-4">{row.purpose}</td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                          active ? 'bg-[#F8CA48] text-[#120B38]' : 'bg-[#27186A] text-[#F8CA48]'
                        }`}
                      >
                        {active ? 'Inspecting' : 'View'}
                        <ChevronRight className="w-3 h-3" />
                      </span>
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-[#27186A]/70 font-extrabold text-[#FFF8E7]">
                <td className="py-3 px-4">Total per Industrial Plant Node</td>
                <td className="py-3 px-4">1 kit</td>
                <td className="py-3 px-4 text-right font-mono text-[#F8CA48] tabular-nums">
                  ₹{unitTotal.toLocaleString('en-IN')}
                </td>
                <td colSpan={2} className="py-3 px-4 text-[#FDE9B6]/80">
                  Batch estimate ({nodeCount} {nodeCount === 1 ? 'plant' : 'plants'}):{' '}
                  <span className="text-[#D2F27D] font-mono">₹{estimatedBatchInr.toLocaleString('en-IN')}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Selected Component Engineering Spec Sheet */}
        <div
          key={activeBom.id}
          className="symbio-reveal rounded-2xl bg-[#1A104F] border-2 border-[#D2F27D]/60 p-5 sm:p-6 space-y-4 mood-comic-card"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#D2F27D] text-[#120B38] flex items-center justify-center shrink-0">
                <Wrench className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#D2F27D]">
                  Selected Component Specification
                </div>
                <h4 className="font-poster text-2xl text-[#FFF8E7] leading-tight mt-0.5">
                  {activeBom.item}
                </h4>
              </div>
            </div>
            <div className="text-right font-mono">
              <div className="text-lg font-bold text-[#F8CA48]">{activeBom.costInr}</div>
              <div className="text-[11px] text-[#FDE9B6]/75">{activeBom.qty} per node</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-[#120B38] border border-[#F8CA48]/25 p-3.5">
              <div className="text-[10px] font-bold uppercase text-[#CBA7F5]">Operating Range</div>
              <div className="mt-1 font-semibold text-[#FFF8E7]">{activeBom.specRange}</div>
            </div>
            <div className="rounded-xl bg-[#120B38] border border-[#F8CA48]/25 p-3.5">
              <div className="text-[10px] font-bold uppercase text-[#D2F27D]">Accuracy &amp; Class</div>
              <div className="mt-1 font-semibold text-[#FFF8E7]">{activeBom.accuracy}</div>
            </div>
            <div className="rounded-xl bg-[#120B38] border border-[#F8CA48]/25 p-3.5">
              <div className="text-[10px] font-bold uppercase text-[#F8CA48]">Signal / Protocol</div>
              <div className="mt-1 font-semibold text-[#FFF8E7]">{activeBom.protocol}</div>
            </div>
            <div className="rounded-xl bg-[#120B38] border border-[#F8CA48]/25 p-3.5">
              <div className="text-[10px] font-bold uppercase text-[#F6B6A5]">Environmental Rating</div>
              <div className="mt-1 font-semibold text-[#FFF8E7]">{activeBom.rating}</div>
            </div>
            <div className="rounded-xl bg-[#120B38] border border-[#F8CA48]/25 p-3.5">
              <div className="text-[10px] font-bold uppercase text-[#38BDF8]">India Lead Time</div>
              <div className="mt-1 font-semibold text-[#FFF8E7]">{activeBom.leadTime}</div>
            </div>
            <div className="rounded-xl bg-[#120B38] border border-[#F8CA48]/25 p-3.5">
              <div className="text-[10px] font-bold uppercase text-[#FCE17A]">Calibration &amp; Maintenance</div>
              <div className="mt-1 font-semibold text-[#FFF8E7]">{activeBom.calibration}</div>
            </div>
          </div>
        </div>
      </div>

      {/* 02 · Interactive Compliance & Security Standards */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h3 className="font-poster text-2xl sm:text-3xl text-[#F8CA48]">
            02. ACCOUNTING &amp; SECURITY STANDARDS
          </h3>
          <span className="text-xs font-bold text-[#CBA7F5]">Click any card for verified mandate &amp; formula ↓</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {COMPLIANCE_STANDARDS.map((s) => {
            const active = s.name === selectedStdName;
            return (
              <button
                type="button"
                key={s.name}
                onClick={() => setSelectedStdName(s.name)}
                className={`symbio-flash-card rounded-2xl p-4 border-3 text-center transition-all ${
                  active
                    ? 'bg-[#F8CA48] text-[#120B38] border-[#FFF8E7] shadow-[0_0_28px_rgba(248,202,72,0.5)] scale-[1.03]'
                    : 'bg-[#FFF8E7] text-[#120B38] border-[#120B38] shadow-[0_0_18px_rgba(248,202,72,0.18)]'
                }`}
              >
                <div className="font-poster text-xl text-[#7B141A]">{s.name}</div>
                <div className="text-[11px] font-bold mt-1">{s.tier}</div>
                <div className="text-[10px] font-mono font-bold text-[#1A104F] mt-0.5">{s.tag}</div>
              </button>
            );
          })}
        </div>

        <div
          key={activeStd.name}
          className="symbio-reveal rounded-2xl bg-[#120B38] border-2 border-[#F8CA48] p-5 sm:p-6 space-y-4 mood-comic-card"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-7 h-7 text-[#F8CA48] shrink-0 mt-0.5" />
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#CBA7F5]">
                  {activeStd.authority}
                </div>
                <h4 className="font-poster text-2xl sm:text-3xl text-[#FFF8E7] mt-0.5">
                  {activeStd.name} — {activeStd.tier}
                </h4>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#D2F27D] text-[#120B38] font-mono text-xs font-extrabold">
              {activeStd.verifiedMetric}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#FDE9B6] leading-relaxed">{activeStd.summary}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="rounded-xl bg-[#1A104F] border border-[#D2F27D]/35 p-4">
              <div className="text-[10px] font-extrabold uppercase text-[#D2F27D] mb-1">
                How SymbioGrid Automates It
              </div>
              <p className="text-[#FFF8E7] leading-relaxed">{activeStd.symbioAutomation}</p>
            </div>
            <div className="rounded-xl bg-[#1A104F] border border-[#F8CA48]/35 p-4">
              <div className="text-[10px] font-extrabold uppercase text-[#F8CA48] mb-1">
                Verified Formula / Architecture
              </div>
              <p className="font-mono text-[#FCE17A] leading-relaxed">{activeStd.formulaNote}</p>
            </div>
          </div>
        </div>
      </div>

      {/* 03 · Interactive 90-Day Field Deployment Phases */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h3 className="font-poster text-2xl sm:text-3xl text-[#F8CA48]">
            03. 90-DAY PLANT COMMISSIONING WORKFLOW
          </h3>
          <span className="text-xs font-bold text-[#F6B6A5]">Click any phase for weekly checklist ↓</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {DEPLOYMENT_PHASES.map((p, idx) => {
            const active = idx === selectedPhaseIdx;
            return (
              <button
                type="button"
                key={p.phase}
                onClick={() => setSelectedPhaseIdx(idx)}
                className={`symbio-flash-card text-left rounded-2xl p-5 border-2 mood-comic-card flex flex-col gap-2 ${
                  active
                    ? 'bg-[#7B141A] border-[#F8CA48] ring-2 ring-[#F8CA48]'
                    : 'bg-[#27186A] border-[#F8CA48]/40 hover:border-[#F8CA48]'
                }`}
              >
                <div className="font-mono text-xs font-bold text-[#D2F27D]">{p.phase}</div>
                <h4 className="font-display text-lg font-bold text-[#FFF8E7]">{p.title}</h4>
                <p className="text-xs text-[#FDE9B6]/85 leading-relaxed flex-1">{p.detail}</p>
                <div className="pt-2 border-t border-[#F8CA48]/20 text-[11px] font-bold text-[#F8CA48] flex items-center justify-between">
                  <span>{p.downtime}</span>
                  <span>{active ? 'Open' : 'Checklist →'}</span>
                </div>
              </button>
            );
          })}
        </div>

        <div
          key={activePhase.phase}
          className="symbio-reveal rounded-2xl bg-[#120B38] border-2 border-[#D2F27D]/55 p-5 sm:p-6 space-y-4 mood-comic-card"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="font-mono text-xs font-bold text-[#D2F27D]">{activePhase.phase}</div>
              <h4 className="font-poster text-2xl text-[#F8CA48] mt-0.5">{activePhase.title}</h4>
            </div>
            <div className="text-xs text-right">
              <div className="text-[#CBA7F5] font-bold">Owner: {activePhase.owner}</div>
              <div className="text-[#D2F27D] font-mono mt-0.5">Downtime: {activePhase.downtime}</div>
            </div>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs text-[#FFF8E7]">
            {activePhase.checklist.map((step) => (
              <li
                key={step}
                className="flex items-start gap-2.5 rounded-xl bg-[#1A104F] border border-[#F8CA48]/25 px-3.5 py-2.5"
              >
                <CheckCircle2 className="w-4 h-4 text-[#D2F27D] shrink-0 mt-0.5" />
                <span>{step}</span>
              </li>
            ))}
          </ul>
          <div className="text-xs font-bold text-[#FDE9B6]">
            Sign-Off Deliverable:{' '}
            <span className="text-[#F8CA48]">{activePhase.deliverable}</span>
          </div>
        </div>
      </div>

      {/* 04 · Regional Operations Desks + Working Inquiry Form */}
      <div id="contact-section" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h3 className="font-poster text-2xl sm:text-3xl text-[#F8CA48]">
              04. REGIONAL OPERATIONS DESKS
            </h3>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedDept('All')}
                className={`px-3 py-1.5 rounded-full text-xs font-extrabold border-2 transition-colors ${
                  selectedDept === 'All'
                    ? 'bg-[#F8CA48] text-[#120B38] border-[#120B38]'
                    : 'bg-[#27186A] text-[#FDE9B6] border-[#F8CA48]/30 hover:border-[#F8CA48]'
                }`}
              >
                All
              </button>
              {CONTACT_DEPTS.map((dept) => (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setSelectedDept(dept)}
                  className={`px-3 py-1.5 rounded-full text-xs font-extrabold border-2 transition-colors ${
                    selectedDept === dept
                      ? 'bg-[#F8CA48] text-[#120B38] border-[#120B38]'
                      : 'bg-[#27186A] text-[#FDE9B6] border-[#F8CA48]/30 hover:border-[#F8CA48]'
                  }`}
                >
                  {dept}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {visibleTeam.map((desk) => (
              <article
                key={desk.name}
                onClick={() => {
                  setInqCluster(desk.clusterPreset);
                  onNotify?.(`Selected ${desk.clusterPreset} in the audit request form.`, 'info');
                }}
                className={`symbio-flash-card cursor-pointer rounded-2xl ${desk.accent} text-[#120B38] border-3 border-[#120B38] p-5 flex flex-col justify-between gap-4 mood-comic-card`}
              >
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#7B141A]">
                    {desk.dept}
                  </div>
                  <h4 className="font-poster text-2xl mt-1">{desk.name}</h4>
                  <div className="text-xs font-bold mt-0.5">{desk.role}</div>
                  <p className="text-xs text-[#120B38]/80 mt-2">{desk.focus}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t-2 border-[#120B38]/15">
                  <a
                    href={`https://wa.me/${desk.phone}?text=${encodeURIComponent(`Hi SymbioGrid ${desk.name}, requesting a site audit for ${nodeCount} plant node(s).`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#120B38] text-[#F8CA48] text-[11px] font-bold hover:bg-[#7B141A]"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp
                  </a>
                  <a
                    href={`mailto:${desk.email}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white text-[#120B38] border border-[#120B38] text-[11px] font-bold hover:bg-[#FFF8E7]"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Email
                  </a>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleCopyEmail(desk.email);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#120B38]/12 hover:bg-[#120B38]/25 text-[#120B38] text-[10px] font-extrabold"
                  >
                    {copiedEmail === desk.email ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedEmail === desk.email ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Real Server-Backed Pilot / Commissioning Inquiry Form */}
        <form
          onSubmit={handleSubmitInquiry}
          className="lg:col-span-5 rounded-3xl bg-[#120B38] border-3 border-[#F8CA48] p-6 space-y-4 mood-comic-card"
        >
          <h3 className="font-poster text-2xl text-[#F8CA48]">REQUEST A SITE AUDIT</h3>
          <p className="text-xs text-[#FDE9B6]/85">
            Schedule a non-invasive edge kit audit for your plant or industrial cluster. Saved directly to our operations database.
          </p>

          {lastInquiryId && (
            <div className="symbio-reveal rounded-xl bg-[#D2F27D]/18 border-2 border-[#D2F27D] px-3.5 py-2.5 text-xs font-bold text-[#FFF8E7] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#D2F27D] shrink-0" />
              <span>
                Request saved! Ref: <span className="font-mono text-[#D2F27D]">{lastInquiryId}</span>
              </span>
            </div>
          )}

          <label className="block text-xs font-bold text-[#FDE9B6]">
            Your Name
            <input
              type="text"
              required
              value={inqName}
              onChange={(e) => setInqName(e.target.value)}
              placeholder="Vikram Kulkarni"
              className="mt-1.5 w-full rounded-lg bg-[#1A104F] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7] placeholder:text-[#FDE9B6]/40 focus:border-[#F8CA48] focus:outline-none"
            />
          </label>
          <label className="block text-xs font-bold text-[#FDE9B6]">
            Plant / Company Name
            <input
              type="text"
              required
              value={inqPlant}
              onChange={(e) => setInqPlant(e.target.value)}
              placeholder="Apex Forgings Unit 2"
              className="mt-1.5 w-full rounded-lg bg-[#1A104F] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7] placeholder:text-[#FDE9B6]/40 focus:border-[#F8CA48] focus:outline-none"
            />
          </label>
          <label className="block text-xs font-bold text-[#FDE9B6]">
            Industrial Cluster
            <select
              value={inqCluster}
              onChange={(e) => setInqCluster(e.target.value as ClusterZone)}
              className="mt-1.5 w-full rounded-lg bg-[#1A104F] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7] focus:border-[#F8CA48] focus:outline-none"
            >
              {CLUSTERS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-bold text-[#FDE9B6]">
            Exhaust / Resource Notes
            <textarea
              rows={3}
              value={inqMessage}
              onChange={(e) => setInqMessage(e.target.value)}
              placeholder="e.g., 3.5 MWth furnace exhaust @ 260 °C, looking for VAM chiller or steam tie-in."
              className="mt-1.5 w-full rounded-lg bg-[#1A104F] border border-[#F8CA48]/40 px-3 py-2 text-sm text-[#FFF8E7] resize-none placeholder:text-[#FDE9B6]/40 focus:border-[#F8CA48] focus:outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={inqLoading}
            className="symbio-flash-card w-full flex items-center justify-center gap-2 py-3 rounded-full bg-[#F8CA48] hover:bg-[#FFD966] text-[#120B38] font-extrabold text-xs tracking-wider mood-ticket-shadow disabled:opacity-60"
          >
            {inqLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {inqLoading ? 'Submitting...' : `Submit Request (${nodeCount} ${nodeCount === 1 ? 'node' : 'nodes'})`}
          </button>
        </form>
      </div>
    </section>
  );
}
