import { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, MapPin, Search, ShieldCheck, X } from 'lucide-react';
import {
  COMPREHENSIVE_FAQS,
  INDUSTRIAL_HUBS,
  SOLUTIONS_MODULES,
  type FaqCategory,
  type IndustrialHub,
  type SearchTargetTab,
  type SolutionModule,
} from '../lib/knowledgeBase';
import { COMPLIANCE_STANDARDS } from '../lib/twinData';

const FAQ_CATEGORIES: Array<'All' | FaqCategory> = [
  'All',
  'Engineering',
  'Compliance',
  'OT Security',
  'Auth & Privacy',
  'Hardware & Rollout',
  'Platform',
];

interface ThemesPortalViewProps {
  onJumpToTab: (tab: SearchTargetTab) => void;
}

export function ThemesPortalView({ onJumpToTab }: ThemesPortalViewProps) {
  const [selected, setSelected] = useState<SolutionModule>(SOLUTIONS_MODULES[2]);
  const [selectedHub, setSelectedHub] = useState<IndustrialHub | null>(null);
  const [faqCategory, setFaqCategory] = useState<'All' | FaqCategory>('All');
  const [faqQuery, setFaqQuery] = useState('');
  const [openFaqId, setOpenFaqId] = useState<string | null>(COMPREHENSIVE_FAQS[0].id);

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    return COMPREHENSIVE_FAQS.filter((faq) => {
      if (faqCategory !== 'All' && faq.category !== faqCategory) return false;
      if (!q) return true;
      return `${faq.q} ${faq.a} ${faq.category} ${faq.tags.join(' ')}`.toLowerCase().includes(q);
    });
  }, [faqCategory, faqQuery]);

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
            Built for plant managers, sustainability heads, energy auditors, and industrial buyers — uniting 7 core operational modules, regional cluster benchmarks, OT-safe edge monitoring, and searchable operator FAQs.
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

      {/* 7 Capabilities Grid (3×2 + Full-Width Module 07 Showcase) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {SOLUTIONS_MODULES.map((cap, idx) => {
          const isSelected = selected.num === cap.num;
          const isWide = idx === SOLUTIONS_MODULES.length - 1;
          return (
            <article
              key={cap.num}
              onClick={() => setSelected(cap)}
              className={`symbio-flash-card cursor-pointer rounded-2xl border-3 border-[#120B38] p-5 flex ${
                isWide
                  ? 'md:col-span-2 lg:col-span-3 flex-col sm:flex-row sm:items-center justify-between gap-6'
                  : 'flex-col justify-between gap-4'
              } mood-comic-card ${
                isSelected ? 'bg-[#FFF8E7] text-[#120B38]' : `${cap.accentBg} text-[#120B38]`
              }`}
            >
              <div className={isWide ? 'max-w-3xl' : ''}>
                <div className="flex items-center justify-between sm:justify-start gap-3">
                  <span className="font-poster text-2xl text-[#7B141A]">{cap.num}</span>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#120B38] text-[#F8CA48]">
                    {cap.shortTag}
                  </span>
                </div>
                <h3 className="mt-2 font-poster text-2xl leading-tight text-[#120B38]">
                  {cap.title}
                </h3>
                <p className="mt-2 text-xs sm:text-sm font-medium text-[#120B38]/85 leading-relaxed">
                  {cap.summary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(cap)}
                className={`${
                  isWide ? 'self-start sm:self-center' : 'self-start'
                } inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#7B141A] hover:bg-[#120B38] text-[#F8CA48] text-xs font-extrabold tracking-wider transition-colors whitespace-nowrap shrink-0`}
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

      {/* 7 Regional Industrial Hubs */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="font-poster text-3xl text-[#F8CA48]">SUPPORTED INDUSTRIAL CLUSTERS</h3>
            <p className="text-xs sm:text-sm text-[#FDE9B6]/85 mt-1">
              Regional profiles spanning 7 manufacturing corridors across India (use Ctrl+K to search instantly).
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-[#D2F27D]">{INDUSTRIAL_HUBS.length} active corridors</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {INDUSTRIAL_HUBS.map((hub) => {
            const active = selectedHub?.id === hub.id;
            return (
              <button
                key={hub.id}
                type="button"
                onClick={() => setSelectedHub(active ? null : hub)}
                className={`symbio-flash-card text-left rounded-2xl border-2 p-4 space-y-2 ${
                  active
                    ? 'bg-[#27186A] border-[#F8CA48] ring-2 ring-[#F8CA48]'
                    : 'bg-[#120B38] border-[#F8CA48]/40 hover:border-[#F8CA48]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#CBA7F5]">
                      <MapPin className="w-3.5 h-3.5 text-[#F8CA48]" />
                      {hub.state} · {hub.activePlants} plants
                    </div>
                    <h4 className="font-poster text-xl text-[#FFF8E7] mt-0.5">{hub.name}</h4>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-[#D2F27D] whitespace-nowrap">
                    {hub.tempRangeC}
                  </span>
                </div>
                <p className="text-xs text-[#FDE9B6]/85 leading-relaxed">{hub.highlight}</p>
                <div className="pt-2 border-t border-[#F8CA48]/20 flex items-center justify-between text-[11px] font-mono text-[#F8CA48]">
                  <span>{hub.co2PotentialTonnesYr.toLocaleString('en-IN')} tCO₂e/yr potential</span>
                  <span>{active ? 'Inspecting' : 'Details →'}</span>
                </div>
              </button>
            );
          })}
        </div>

        {selectedHub && (
          <div className="symbio-reveal rounded-2xl bg-[#120B38] border-2 border-[#D2F27D] p-5 sm:p-6 space-y-4 mood-comic-card">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#CBA7F5]">
                  {selectedHub.state} · {selectedHub.activePlants} Active Plants
                </div>
                <h4 className="font-poster text-3xl text-[#F8CA48] mt-0.5">{selectedHub.name}</h4>
                <p className="text-xs sm:text-sm text-[#FFF8E7] mt-1">{selectedHub.sectorFocus}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHub(null)}
                aria-label="Close hub inspector"
                className="p-1.5 rounded-full bg-[#27186A] text-[#F8CA48]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl bg-[#1A104F] border border-[#F8CA48]/30 p-3">
                <div className="text-[10px] font-bold text-[#FDE9B6]/70">Thermal Band</div>
                <div className="font-mono text-base font-bold text-[#F8CA48] mt-0.5">{selectedHub.tempRangeC}</div>
              </div>
              <div className="rounded-xl bg-[#1A104F] border border-[#D2F27D]/30 p-3">
                <div className="text-[10px] font-bold text-[#FDE9B6]/70">Annual CO₂e Potential</div>
                <div className="font-mono text-base font-bold text-[#D2F27D] mt-0.5">
                  {selectedHub.co2PotentialTonnesYr.toLocaleString('en-IN')} t/yr
                </div>
              </div>
              <div className="rounded-xl bg-[#1A104F] border border-[#CBA7F5]/30 p-3">
                <div className="text-[10px] font-bold text-[#FDE9B6]/70">Primary Streams</div>
                <div className="font-semibold text-[#FFF8E7] mt-0.5">{selectedHub.primaryStreams.join(' · ')}</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onJumpToTab('exchange')}
                className="px-4 py-2 rounded-full bg-[#F8CA48] text-[#120B38] text-xs font-extrabold hover:bg-[#FFD966]"
              >
                Browse Cluster Streams →
              </button>
              <button
                type="button"
                onClick={() => onJumpToTab('optimizer')}
                className="px-4 py-2 rounded-full bg-[#27186A] border border-[#D2F27D] text-[#D2F27D] text-xs font-bold hover:bg-[#D2F27D] hover:text-[#120B38]"
              >
                Run ROI Optimizer
              </button>
              <button
                type="button"
                onClick={() => onJumpToTab('twin')}
                className="px-4 py-2 rounded-full bg-[#27186A] border border-[#CBA7F5] text-[#CBA7F5] text-xs font-bold hover:bg-[#CBA7F5] hover:text-[#120B38]"
              >
                Inspect 3D Twin
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Searchable & Categorized FAQ Accordion */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h3 className="font-poster text-3xl text-[#F8CA48]">OPERATOR FAQ</h3>
            <p className="text-xs sm:text-sm text-[#FDE9B6]/85 mt-0.5">
              {filteredFaqs.length} of {COMPREHENSIVE_FAQS.length} verified engineering, security, and compliance answers
            </p>
          </div>
          <label className="relative flex items-center w-full sm:w-72">
            <Search className="w-4 h-4 text-[#F8CA48] absolute left-3.5 pointer-events-none" />
            <input
              type="search"
              value={faqQuery}
              onChange={(e) => setFaqQuery(e.target.value)}
              placeholder="Filter FAQs (e.g. OTP, ZLD, CEA)..."
              className="w-full pl-10 pr-4 py-2 text-xs font-medium rounded-full bg-[#120B38] border-2 border-[#F8CA48]/50 text-[#FFF8E7] placeholder:text-[#FDE9B6]/50 focus:border-[#F8CA48] focus:outline-none"
            />
          </label>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {FAQ_CATEGORIES.map((cat) => {
            const active = faqCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFaqCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#F8CA48] text-[#120B38] border-[#120B38]'
                    : 'bg-[#5A0D12] text-[#FDE9B6] border-[#F8CA48]/35 hover:border-[#F8CA48]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {filteredFaqs.length === 0 ? (
          <div className="rounded-xl bg-[#5A0D12] border-2 border-[#F8CA48]/40 p-6 text-center space-y-2">
            <p className="text-sm text-[#FDE9B6]">No FAQs match &ldquo;{faqQuery}&rdquo; in {faqCategory}.</p>
            <button
              type="button"
              onClick={() => {
                setFaqQuery('');
                setFaqCategory('All');
              }}
              className="px-4 py-1.5 rounded-full bg-[#F8CA48] text-[#120B38] text-xs font-extrabold"
            >
              Reset FAQ Filters
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredFaqs.map((faq) => {
              const open = openFaqId === faq.id;
              return (
                <div key={faq.id} className="rounded-xl bg-[#5A0D12] border-2 border-[#F8CA48]/45 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(open ? null : faq.id)}
                    aria-expanded={open}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-bold text-sm text-[#FFF8E7] hover:bg-[#6E1117]"
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="px-2 py-0.5 rounded-full bg-[#120B38] text-[#F8CA48] text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                        {faq.category}
                      </span>
                      <span>{faq.q}</span>
                    </div>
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
        )}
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
