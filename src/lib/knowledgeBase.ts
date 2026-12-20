export type SearchTargetTab =
  | 'overview'
  | 'schedule'
  | 'exchange'
  | 'themes'
  | 'twin'
  | 'optimizer'
  | 'ledger'
  | 'blueprint'
  | 'contact';

export interface IndustrialHub {
  id: string;
  name: string;
  state: string;
  sectorFocus: string;
  primaryStreams: string[];
  tempRangeC: string;
  co2PotentialTonnesYr: number;
  activePlants: number;
  highlight: string;
  targetTab: SearchTargetTab;
}

export interface SolutionModule {
  num: string;
  title: string;
  shortTag: string;
  summary: string;
  engineering: string;
  platformTool: string;
  accentBg: string;
  targetTab: 'exchange' | 'optimizer' | 'twin' | 'ledger' | 'blueprint';
}

export type FaqCategory =
  | 'Engineering'
  | 'Compliance'
  | 'OT Security'
  | 'Auth & Privacy'
  | 'Hardware & Rollout'
  | 'Platform';

export interface OperatorFaq {
  id: string;
  category: FaqCategory;
  q: string;
  a: string;
  tags: string[];
}

export interface GlobalSearchHit {
  id: string;
  title: string;
  subtitle: string;
  meta: string;
  badge: string;
  tab: SearchTargetTab;
  queryHint?: string;
}

export interface GlobalSearchGroup {
  key: string;
  label: string;
  items: GlobalSearchHit[];
}

export interface GlobalSearchResponse {
  query: string;
  totalHits: number;
  groups: GlobalSearchGroup[];
}

export const INDUSTRIAL_HUBS: IndustrialHub[] = [
  {
    id: 'hub-pune-chakan',
    name: 'Pune-Chakan Auto Hub',
    state: 'Maharashtra',
    sectorFocus: 'Automotive Forging, Tier-1 Stamping & Cold-Chain',
    primaryStreams: ['Waste Heat (285 °C)', 'Clinker Cooler Air (195 °C)'],
    tempRangeC: '195–285 °C',
    co2PotentialTonnesYr: 10710,
    activePlants: 18,
    highlight: 'Forging furnace exhaust tied into nearby cold-storage VAM chillers and modular ORC skids.',
    targetTab: 'exchange',
  },
  {
    id: 'hub-ankleshwar',
    name: 'Ankleshwar GIDC',
    state: 'Gujarat',
    sectorFocus: 'Fine Chemicals, APIs & Pharma Formulations',
    primaryStreams: ['Treated ZLD Water', 'Low-Grade Vapor'],
    tempRangeC: '34–95 °C',
    co2PotentialTonnesYr: 4280,
    activePlants: 26,
    highlight: 'RO + MEE reclaimed permeate (TDS < 120 ppm) routed directly into cooling-tower makeup loops.',
    targetTab: 'exchange',
  },
  {
    id: 'hub-jamshedpur',
    name: 'Jamshedpur Steel Belt',
    state: 'Jharkhand',
    sectorFocus: 'Integrated Steel, Ferro-Alloys & Blended Cement',
    primaryStreams: ['Granulated Blast Furnace Slag (GBFS)', 'Sinter Waste Heat'],
    tempRangeC: '180–420 °C',
    co2PotentialTonnesYr: 14250,
    activePlants: 12,
    highlight: 'High-volume GBFS rail conveyor substitution displacing Portland clinker at 11-month payback.',
    targetTab: 'exchange',
  },
  {
    id: 'hub-sriperumbudur',
    name: 'Sriperumbudur Corridor',
    state: 'Tamil Nadu',
    sectorFocus: 'Pharma Parks, Electronics & Textile Dyeing',
    primaryStreams: ['Spent Steam (3.5 bar)', 'Condensate Return'],
    tempRangeC: '110–155 °C',
    co2PotentialTonnesYr: 3840,
    activePlants: 15,
    highlight: 'Insulated cross-plant saturated steam ring connecting pharma turbines to dyeing vats.',
    targetTab: 'twin',
  },
  {
    id: 'hub-ludhiana',
    name: 'Ludhiana Textile Park',
    state: 'Punjab',
    sectorFocus: 'Textile Dyeing, Knitwear & Agro-Processing',
    primaryStreams: ['Rice Husk Biomass Residue', 'Boiler Flue Gas'],
    tempRangeC: '160–240 °C',
    co2PotentialTonnesYr: 8910,
    activePlants: 21,
    highlight: 'High-GCV rice-husk briquette co-firing cutting coal burn by 30% in AFBC utility boilers.',
    targetTab: 'exchange',
  },
  {
    id: 'hub-visakhapatnam',
    name: 'Visakhapatnam Steel & Port Hub',
    state: 'Andhra Pradesh',
    sectorFocus: 'Coastal Steel, Fertilizers, Petrochemicals & Port Cold-Chain',
    primaryStreams: ['Coke-Oven Waste Heat', 'Fly Ash', 'Desalinated Brine Heat'],
    tempRangeC: '220–460 °C',
    co2PotentialTonnesYr: 19400,
    activePlants: 14,
    highlight: 'Coastal industrial corridor ideal for flue-gas WHRB + ammonia VAM refrigeration and fly-ash export.',
    targetTab: 'optimizer',
  },
  {
    id: 'hub-ahmedabad-vapi',
    name: 'Ahmedabad-Vapi Chemical Corridor',
    state: 'Gujarat',
    sectorFocus: 'Dyes, Intermediates, Paper Mills & Specialty Polymers',
    primaryStreams: ['Treated ZLD Permeate', 'Exhaust Steam', 'Process Condensate'],
    tempRangeC: '65–210 °C',
    co2PotentialTonnesYr: 11200,
    activePlants: 29,
    highlight: 'Dense CETP/ZLD cluster ready for shared condensate economisers and digital BRSR P6 compliance.',
    targetTab: 'ledger',
  },
];

export const SOLUTIONS_MODULES: SolutionModule[] = [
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
      'Use the AI Retrofit Planner, AI Match Advisor, and floating ASK SYMBIO operations assistant grounded in live plant records.',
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
      'Explore the interactive 3D Digital Twin Corridor with live thermal heatmap overlays, automated flythroughs, and hub inspection.',
    accentBg: 'bg-[#D2F27D]',
    targetTab: 'twin',
  },
  {
    num: '07',
    title: 'OPERATOR SKILL & GUIDED OPS',
    shortTag: 'Workforce Ready',
    summary:
      'Make cross-plant thermal recovery faster to learn, safer to supervise, and easier to run for floor engineers and shift operators.',
    engineering:
      'Interactive 3D equipment walk-throughs, step-by-step anomaly response cues, role-tailored views, and vernacular field-ready messaging.',
    platformTool:
      'Built-in English / Hinglish / हिंदी mode, Ctrl+K global search, Quick Tips, Interactive Product Guide, and context-aware ASK SYMBIO chat.',
    accentBg: 'bg-[#F6B6A5]',
    targetTab: 'blueprint',
  },
];

export const COMPREHENSIVE_FAQS: OperatorFaq[] = [
  {
    id: 'faq-cea-baseline',
    category: 'Compliance',
    q: 'Are the emissions and payback calculations grounded in Indian standards?',
    a: 'Yes. Every calculation uses CEA Baseline v22.0 (0.675 kg CO₂/kWh), IPCC AR6 fuel emission factors, India’s 2030 WHR potential (83 Mtoe/yr: Cement 20, Steel 18, Chemicals 15), and BEE PAT Cycle I benchmarks (8.67 Mtoe) with ₹260 L/MWth indicative CAPEX calibration.',
    tags: ['cea', 'co2', 'pat', 'capex', 'ipcc', 'baseline'],
  },
  {
    id: 'faq-ot-security',
    category: 'OT Security',
    q: 'How does SymbioGrid protect our plant PLC and control network?',
    a: 'The edge gateway uses a strictly read-only RS-485 Modbus RTU tap alongside external clamp-on ultrasonic and CT sensors. Zero write-back commands exist to your PLC, eliminating shutdown, command injection, or control tampering risks (IEC 62443 aligned).',
    tags: ['plc', 'modbus', 'ot', 'security', 'iec', 'read-only'],
  },
  {
    id: 'faq-otp-preview',
    category: 'Auth & Privacy',
    q: 'Why is the OTP never shown inside the browser?',
    a: 'To prevent screen-capture and shoulder-surfing exposure, OTP codes are never rendered in the UI or returned in API JSON. Submitting a phone number generates native WhatsApp (wa.me) and SMS links targeting that exact number’s chat, and stores only a salted scrypt hash in memory/database.',
    tags: ['otp', 'whatsapp', 'sms', 'login', 'scrypt', 'security'],
  },
  {
    id: 'faq-google-auth-dpdp',
    category: 'Auth & Privacy',
    q: 'How is personal and plant data encrypted under DPDP Act 2023?',
    a: 'Operator names, plant names, and phone records are encrypted at rest with AES-256-GCM while lookups use salted SHA-256 identifiers. Sessions use signed HttpOnly cookies and optional live Google Sign-In powered by Firebase Authentication.',
    tags: ['dpdp', 'encryption', 'aes', 'google', 'firebase', 'privacy'],
  },
  {
    id: 'faq-double-counting',
    category: 'Compliance',
    q: 'How does the carbon ledger prevent double counting of credits?',
    a: 'Every signed symbiosis transfer mints a uniquely serialized credit block chained by SHA-256 to the preceding block. Once retired under BRSR Core Principle 6, the credit status permanently locks against resale or reuse.',
    tags: ['carbon', 'ledger', 'sha256', 'brsr', 'ccts', 'retire'],
  },
  {
    id: 'faq-cbam-export',
    category: 'Compliance',
    q: 'Can exporters use SymbioGrid reports for EU CBAM and SEBI BRSR disclosures?',
    a: 'Yes. The Optimizer exports both a 10-year ROI CSV and a print-ready BRSR Core Principle 6 PDF report containing verified recovered GJ, avoided tCO₂e/yr, and emission-intensity methodology aligned for third-party auditor review.',
    tags: ['cbam', 'brsr', 'pdf', 'csv', 'export', 'sebi'],
  },
  {
    id: 'faq-delta-t',
    category: 'Engineering',
    q: 'What waste-heat temperatures are viable for WHRB, ORC, or VAM recovery?',
    a: 'Above 240 °C, modular finned-tube WHRBs generate high-value process steam. Between 120–240 °C, Organic Rankine Cycle (ORC) skids and hot-water/exhaust-fired Vapour Absorption Chillers (VAM) deliver strong payback. Below 120 °C, heat pumps or boiler feedwater economisers work best.',
    tags: ['temperature', 'whrb', 'orc', 'vam', 'steam', 'heat'],
  },
  {
    id: 'faq-zld-specs',
    category: 'Engineering',
    q: 'What water quality checks are required before cross-plant ZLD permeate sharing?',
    a: 'Permeate streams typically require conductivity/TDS monitoring (< 120 ppm for cooling-tower makeup), near-zero COD clearance, and batch release logging before opening the manifold valve between chemical and utility units.',
    tags: ['zld', 'water', 'tds', 'ro', 'mee', 'ankleshwar'],
  },
  {
    id: 'faq-hardware-bom',
    category: 'Hardware & Rollout',
    q: 'What is included in the ₹29,000 non-invasive edge retrofit kit?',
    a: 'One ESP32-S3 LTE/Wi-Fi + RS-485 gateway (₹4,800), two PT1000 Class-A exhaust probes up to 450 °C (₹3,600), one clamp-on ultrasonic flowmeter (₹14,500), a CT clamp DIN power meter (₹2,900), and an IP65 dust/heat enclosure with surge protection (₹3,200).',
    tags: ['bom', 'esp32', 'cost', '29000', 'hardware', 'pt1000', 'ultrasonic'],
  },
  {
    id: 'faq-install-downtime',
    category: 'Hardware & Rollout',
    q: 'Does installation require shutting down our boiler or production line?',
    a: 'No. Because the ultrasonic flowmeter, CT clamp, and IP65 gateway mount externally and RS-485 polls read-only registers, Phase 2 installation completes with zero PLC or line shutdown over Days 16–35 of the 90-day rollout.',
    tags: ['downtime', 'install', 'rollout', '90-day', 'clamp'],
  },
  {
    id: 'faq-global-search',
    category: 'Platform',
    q: 'How do I quickly find a specific industrial cluster, plant stream, or standard?',
    a: 'Press Ctrl+K (or Cmd+K on Mac), or click the Search button in the top bar. Global Search queries 7 Indian industrial hubs, live waste-heat streams, signed contracts, dispatch schedules, carbon credits, hardware BOM items, capabilities, and FAQs at once.',
    tags: ['search', 'ctrl+k', 'shortcut', 'hub', 'cluster', 'find'],
  },
  {
    id: 'faq-telemetry-honesty',
    category: 'Platform',
    q: 'How is live edge telemetry shown before physical ESP32 kits are commissioned?',
    a: 'Until your plant’s physical gateway registers via MQTT/TLS 1.3, the Ledger & Telemetry view runs a deterministic real-time sensor stream mirroring our 5 reference hubs so operators can test thermal spike alerts and verify SHA-256 minting safely.',
    tags: ['telemetry', 'sensor', 'simulation', 'live', 'alert', 'spike'],
  },
];
