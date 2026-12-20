import { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';
import { COMPLIANCE_STANDARDS } from '../lib/twinData';

interface CapabilityItem {
  num: string;
  title: string;
  shortTag: string;
  summary: string;
  engineering: string;
  platformTool: string;
  accentBg: string;
  targetTab: 'exchange' | 'optimizer' | 'twin' | 'ledger';
}

const CAPABILITIES: CapabilityItem[] = [
  {
    num: '01',
    title: 'OT SECURITY & READ-ONLY EDGE',
    shortTag: 'Cyber-Physical Safety',
    summary:
      'Safeguard industrial PLCs, boilers, and connected instrumentation with strictly read-only telemetry taps and encrypted operator access.',
    engineering:
      'Optical RS-485 isolation, zero write-back command paths, TLS 1.3 transport, AES-256-GCM at-rest profiles, and immutable access audit trails.',
    platformTool:
      'Protected by our read-only ESP32-S3 Modbus gateway, zero-preview WhatsApp/SMS OTP, Firebase Google Sign-In, and real-time Security Audit Log.',
    accentBg: 'bg-[#F8CA48]',
    targetTab: 'ledger',
  },
  {
    num: '02',
    title: 'ENERGY SECURITY & MICROGRIDS',
    shortTag: 'Resilient Power',
    summary:
      'Reduce single-source fossil dependence and tariff spikes through hybrid solar, biomass co-firing, and LFP peak-shaving dispatch.',
    engineering:
      'Flexible-fuel boiler scheduling, thermal buffering, renewable blend optimization, and time-of-day load coordination across cluster substations.',
    platformTool:
      'Track Solar-Biomass Microgrid D (3.4 MWp PV + 4 MWh LFP buffer) and schedule valve cut-overs in Live Ops hourly dispatch boards.',
    accentBg: 'bg-[#D2F27D]',
    targetTab: 'twin',
  },
  {
    num: '03',
    title: 'INDUSTRIAL DECARBONISATION',
    shortTag: 'Core Engine',
    summary:
      'Quantify Scope 1 & Scope 2 GHG reductions from waste-heat recovery, fuel switching, and efficiency upgrades with auditable payback math.',
    engineering:
      'WHRB steam integration, exhaust-driven Vapour Absorption Chillers (VAM), ORC power skids, and escalating 10-year CCTS carbon pricing.',
    platformTool:
      'Run live CEA Baseline v22.0 (0.675 kg CO₂/kWh) simulations, inspect 10-year break-even curves, and print SEBI BRSR Core Principle 6 reports.',
    accentBg: 'bg-[#F6B6A5]',
    targetTab: 'optimizer',
  },
  {
    num: '04',
    title: 'CIRCULAR RESOURCE EXCHANGE',
    shortTag: 'Core Engine',
    summary:
      'Turn surplus flue gas, spent steam, granulated slag, treated ZLD permeate, and biomass residue into revenue-generating neighbor feedstocks.',
    engineering:
      'Distance- and temperature-weighted pinch matching, insulated cross-plant piping specs, TDS/conductivity clearance, and escrow contract tracking.',
    platformTool:
      'Publish or match streams inside the Symbiosis Exchange; every signed transfer automatically mints a serialized SHA-256 carbon credit.',
    accentBg: 'bg-[#CBA7F5]',
    targetTab: 'exchange',
  },
  {
    num: '05',
    title: 'AI RETROFIT & FORECASTING',
    shortTag: 'Intelligent Ops',
    summary:
      'Move from static annual energy PDFs to continuous AI recommendations for boiler retrofits, anomaly triage, and cluster tie-in ranking.',
    engineering:
      'Automated 0–100 feasibility scoring, flue-gas temperature anomaly detection, emission forecasting, and natural-language operator guidance.',
    platformTool:
      'Use the Gemini AI Retrofit Planner, AI Match Advisor, and floating ASK SYMBIO operations assistant grounded in live plant records.',
    accentBg: 'bg-[#FCE17A]',
    targetTab: 'optimizer',
  },
  {
    num: '06',
    title: 'SMART ECO-PARK INFRASTRUCTURE',
    shortTag: 'Spatial Twin',
    summary:
      'Plan and monitor interconnected district steam rings, condensate return loops, and thermal zones across brownfield industrial parks.',
    engineering:
      'Real-time thermal band visualization, pipe-route load balancing, equipment sub-component diagnostics, and maintenance window scheduling.',
    platformTool:
      'Explore the interactive 3D Digital Twin Corridor with live thermal heatmap overlays, automated camera flythroughs, and hub inspection.',
    accentBg: 'bg-[#D2F27D]',
    targetTab: 'twin',
  },
];

const FAQS = [
  {
    q: 'Are the emissions and payback calculations grounded in Indian standards?',
    a: 'Yes. Every calculation uses CEA Baseline v22.0 (0.675 kg CO₂/kWh), IPCC AR6 fuel emission factors, India’s 2030 WHR potential (83 Mtoe/yr: Cement 20, Steel 18, Chemicals 15), and BEE PAT Cycle I benchmarks (8.67 Mtoe) with ₹260 L/MWth indicative CAPEX calibration.',
  },
  {
    q: 'How does SymbioGrid protect our plant PLC and control network?',
    a: 'The edge gateway uses a strictly read-only RS-485 Modbus RTU tap alongside external clamp-on ultrasonic and CT sensors. Zero write-back commands exist to your PLC, eliminating shutdown or tampering risks.',
  },
  {
    q: 'Why is the OTP never shown inside the browser?',
    a: 'To prevent screen-capture and shoulder-surfing exposure, OTP codes are never rendered in the UI or API JSON. Submitting a phone number generates native WhatsApp (wa.me) and SMS links targeting that exact number’s chat, and stores only a salted scrypt hash.',
  },
  {
    q: 'How does the carbon ledger prevent double counting?',
    a: 'Every signed symbiosis transfer mints a uniquely serialized credit block chained by SHA-256 to the preceding block. Once retired under BRSR Core Principle 6, the credit status permanently locks against reuse.',
  },
];

interface ThemesPortalViewProps {
  onJumpToTab: (tab: 'exchange' | 'optimizer' | 'twin' | 'ledger') => void;
}

export function ThemesPortalView({ onJumpToTab }: ThemesPortalViewProps) {
  const [selected, setSelected] = useState<CapabilityItem>(CAPABILITIES[2]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="mood-crimson-bg rounded-3xl border-4 border-[#F8CA48] p-6 sm:p-10 text-[#FFF8E7] space-y-12 mood-ticket-shadow">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b-2 border-[#F8CA48]/35 pb-8">
        <div className="max-w-3xl">
          <div className="inline-block px-3.5 py-1 bg-[#F8CA48] text-[#120B38] text-xs font-extrabold tracking-widest rounded-full mb-3">
            INDUSTRIAL CAPABILITIES &amp; ARCHITECTURE
          </div>
          <h2 className="font-poster text-4xl sm:text-5xl md:text-6xl leading-[0.98] text-[#F8CA48] drop-shadow-[0_4px_0_#120B38]">
            END-TO-END DECARBONISATION STACK
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#FDE9B6] leading-relaxed">
            Built for plant managers, sustainability heads, energy auditors, and industrial buyers — uniting waste-heat recovery, OT-safe edge monitoring, AI forecasting, and verifiable carbon accounting in one workspace.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onJumpToTab('optimizer')}
          className="self-start lg:self-auto px-6 py-3 bg-[#F8CA48] hover:bg-[#FFD966] text-[#120B38] font-poster text-lg tracking-wider mood-ticket-clip mood-comic-card whitespace-nowrap shrink-0"
        >
          LAUNCH OPTIMIZER →
        </button>
      </div>

      {/* Capabilities Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {CAPABILITIES.map((cap) => {
          const isSelected = selected.num === cap.num;
          return (
            <article
              key={cap.num}
              className={`rounded-2xl border-3 border-[#120B38] p-5 flex flex-col justify-between gap-4 transition-transform hover:-translate-y-1 mood-comic-card ${
                isSelected ? 'bg-[#FFF8E7] text-[#120B38]' : `${cap.accentBg} text-[#120B38]`
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-poster text-2xl text-[#7B141A]">{cap.num}</span>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#120B38] text-[#F8CA48]">
                    {cap.shortTag}
                  </span>
                </div>
                <h3 className="mt-2 font-poster text-2xl leading-tight text-[#120B38]">
                  {cap.title}
                </h3>
                <p className="mt-2 text-xs font-medium text-[#120B38]/85 leading-relaxed">
                  {cap.summary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(cap)}
                className="self-start inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#7B141A] hover:bg-[#120B38] text-[#F8CA48] text-xs font-extrabold tracking-wider transition-colors"
              >
                {isSelected ? 'VIEWING DETAILS' : 'EXPLORE MODULE'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </article>
          );
        })}
      </div>

      {/* Selected Capability Deep Dive */}
      <div className="rounded-2xl bg-[#120B38] border-2 border-[#F8CA48] p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-[#F8CA48] tracking-widest">
              MODULE {selected.num} · TECHNICAL SPECIFICATION
            </div>
            <h3 className="mt-1 font-poster text-3xl text-[#FFF8E7]">{selected.title}</h3>
          </div>
          <ShieldCheck className="w-8 h-8 text-[#D2F27D] shrink-0" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 text-sm">
          <div className="rounded-xl bg-[#1A104F] border border-[#F8CA48]/30 p-4">
            <div className="text-xs font-extrabold text-[#CBA7F5] uppercase tracking-wider mb-1.5">
              Industrial Engineering Basis
            </div>
            <p className="text-[#FDE9B6] text-xs sm:text-sm leading-relaxed">{selected.engineering}</p>
          </div>
          <div className="rounded-xl bg-[#1A104F] border border-[#D2F27D]/40 p-4">
            <div className="text-xs font-extrabold text-[#D2F27D] uppercase tracking-wider mb-1.5">
              Active Platform Workflow
            </div>
            <p className="text-[#FFF8E7] text-xs sm:text-sm leading-relaxed">{selected.platformTool}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => onJumpToTab(selected.targetTab)}
            className="px-5 py-2.5 rounded-full bg-[#F8CA48] text-[#120B38] text-xs font-extrabold hover:bg-[#FFD966]"
          >
            Open Live Module →
          </button>
          <button
            type="button"
            onClick={() => onJumpToTab('twin')}
            className="px-4 py-2.5 rounded-full bg-[#27186A] border border-[#F8CA48]/50 text-[#FFF8E7] text-xs font-bold hover:border-[#F8CA48]"
          >
            Inspect 3D Twin
          </button>
          <button
            type="button"
            onClick={() => onJumpToTab('ledger')}
            className="px-4 py-2.5 rounded-full bg-[#27186A] border border-[#D2F27D]/50 text-[#D2F27D] text-xs font-bold hover:border-[#D2F27D]"
          >
            View Carbon Ledger
          </button>
        </div>
      </div>

      {/* FAQ Accordion */}
      <div className="space-y-3">
        <h3 className="font-poster text-3xl text-[#F8CA48]">OPERATOR FAQ</h3>
        <div className="space-y-2.5">
          {FAQS.map((faq, idx) => {
            const open = openFaq === idx;
            return (
              <div key={faq.q} className="rounded-xl bg-[#5A0D12] border-2 border-[#F8CA48]/45 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? null : idx)}
                  aria-expanded={open}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-bold text-sm text-[#FFF8E7] hover:bg-[#6E1117]"
                >
                  <span>{faq.q}</span>
                  {open ? (
                    <ChevronUp className="w-4 h-4 text-[#F8CA48] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#F8CA48] shrink-0" />
                  )}
                </button>
                {open && (
                  <div className="px-5 pb-4 text-xs sm:text-sm text-[#FDE9B6] leading-relaxed border-t border-[#F8CA48]/20 pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Compliance Benchmarks */}
      <div className="space-y-4">
        <h3 className="font-poster text-3xl text-[#F8CA48]">COMPLIANCE &amp; ACCOUNTING STANDARDS</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {COMPLIANCE_STANDARDS.map((p) => (
            <div
              key={p.name}
              className="rounded-xl bg-[#FFF8E7] text-[#120B38] p-4 text-center border-2 border-[#120B38] mood-comic-card"
            >
              <div className="font-poster text-lg text-[#7B141A]">{p.name}</div>
              <div className="text-[11px] font-bold text-[#120B38]/75 mt-0.5">{p.tag}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
