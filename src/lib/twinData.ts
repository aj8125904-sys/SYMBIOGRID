import type { TwinNodeSpec } from './types.ts';

export const IMG_ASSETS = {
  hero: '/src/assets/images/hero_industrial_symbiosis_1797783340138.jpg',
  turbine: '/src/assets/images/cluster_waste_heat_turbine_1797783340247.jpg',
  zld: '/src/assets/images/cluster_water_zld_plant_1797783339565.jpg',
  solarBiomass: '/src/assets/images/cluster_solar_biomass_hub_1797783339284.jpg',
  cement: '/src/assets/images/cluster_cement_circular_kiln_1797783340351.jpg',
};

export const TWIN_NODES: TwinNodeSpec[] = [
  {
    id: 'node-forge',
    name: 'Forge & Boiler Plant A',
    sector: 'Automotive Forging',
    position: [-9.5, 0, -3.8],
    streamType: 'Waste Heat',
    outputLabel: '4.2 MWth Exhaust Gas',
    temperatureC: 285,
    flowLabel: '18,400 Nm³/hr',
    co2PotentialTonnes: 6420,
    recommendedPartner: 'Chakan Cold-Chain VAM Chiller',
    colorHex: '#e89b2d',
    subComponents: [
      { id: 'f-furnace', label: 'Reheat Furnace Exhaust', spec: '285 °C flue gas manifold', status: 'Recovering', metric: '4.2 MWth' },
      { id: 'f-whrb', label: 'Modular WHRB Core', spec: 'Finned-tube waste heat boiler', status: 'Optimal', metric: '86% eff' },
      { id: 'f-sensor', label: 'ESP32-CHK-01 Edge Tap', spec: 'Read-only PT1000 + RS-485', status: 'Optimal', metric: 'TLS 1.3' },
    ],
  },
  {
    id: 'node-cement',
    name: 'Clinker & Slag Silo B',
    sector: 'Cement & Alloys',
    position: [9.4, 0, -4.6],
    streamType: 'Fly Ash & Slag',
    outputLabel: '1,800 t/mo GBFS',
    temperatureC: 195,
    flowLabel: '2.5 t/hr conveyor',
    co2PotentialTonnes: 14250,
    recommendedPartner: 'Kalinga Blended Cement Mill',
    colorHex: '#f59e0b',
    subComponents: [
      { id: 'c-silo', label: 'GBFS Granulation Silo', spec: 'Low-moisture slag buffer', status: 'Optimal', metric: '1,800 t/mo' },
      { id: 'c-orc', label: 'ORC Power Skid', spec: '195 °C cooler air recovery', status: 'Recovering', metric: '3.1 MWth' },
      { id: 'c-sensor', label: 'ESP32-JSR-02 Edge Tap', spec: 'Belt scale + stack delta-T', status: 'Optimal', metric: 'Live' },
    ],
  },
  {
    id: 'node-zld',
    name: 'Pharma ZLD Membrane Hub C',
    sector: 'Chemicals & Pharma',
    position: [-8.4, 0, 7.2],
    streamType: 'Treated ZLD Water',
    outputLabel: '450 m³/day Permeate',
    temperatureC: 34,
    flowLabel: '18.7 m³/hr @ 112 ppm',
    co2PotentialTonnes: 410,
    recommendedPartner: 'Cooling Tower Makeup Loop',
    colorHex: '#1ea878',
    subComponents: [
      { id: 'z-ro', label: 'RO Membrane Skid', spec: 'High-recovery permeate bank', status: 'Optimal', metric: '112 ppm TDS' },
      { id: 'z-mee', label: 'MEE Evaporator Stage', spec: 'Low-pressure steam driven', status: 'Recovering', metric: '450 m³/d' },
      { id: 'z-flow', label: 'Ultrasonic Clamp Meter', spec: 'Non-invasive external tap', status: 'Optimal', metric: '18.7 m³/hr' },
    ],
  },
  {
    id: 'node-solar',
    name: 'Solar-Biomass Microgrid D',
    sector: 'Renewable Utility',
    position: [8.8, 0, 6.8],
    streamType: 'Biomass Residue',
    outputLabel: '620 t/mo Rice Husk + 3.4 MWp',
    temperatureC: 42,
    flowLabel: '88% dispatch availability',
    co2PotentialTonnes: 8910,
    recommendedPartner: 'Textile Park AFBC Boiler',
    colorHex: '#38bdf8',
    subComponents: [
      { id: 's-pv', label: 'Bifacial PV Canopy', spec: '3.4 MWp industrial carport', status: 'Optimal', metric: '2.9 MW live' },
      { id: 's-afbc', label: 'AFBC Biomass Hopper', spec: '3,650 kcal/kg rice husk', status: 'Recovering', metric: '620 t/mo' },
      { id: 's-bess', label: 'LFP Dispatch Buffer', spec: '4 MWh peak-shaving battery', status: 'Standby', metric: '88% SoC' },
    ],
  },
  {
    id: 'node-hub',
    name: 'SymbioGrid Exchange Core',
    sector: 'Thermal Routing & OT Hub',
    position: [0, 0, 1.0],
    streamType: 'Spent Steam',
    outputLabel: '6.8 TPH Steam Header',
    temperatureC: 148,
    flowLabel: '3.5 bar saturated',
    co2PotentialTonnes: 3840,
    recommendedPartner: 'Cluster-Wide Steam Ring',
    colorHex: '#f4f1ea',
    subComponents: [
      { id: 'h-ring', label: '3.5 bar Steam Ring', spec: 'Insulated cross-plant loop', status: 'Optimal', metric: '6.8 TPH' },
      { id: 'h-econ', label: 'Condensate Economiser', spec: 'Flash-steam heat recovery', status: 'Recovering', metric: '94% return' },
      { id: 'h-sec', label: 'Zero-Trust OT Relay', spec: 'AES-256-GCM + SHA-256 log', status: 'Optimal', metric: 'Air-gapped' },
    ],
  },
];

export interface BomComponentSpec {
  id: string;
  item: string;
  qty: string;
  costInr: string;
  costNum: number;
  purpose: string;
  specRange: string;
  accuracy: string;
  protocol: string;
  rating: string;
  leadTime: string;
  calibration: string;
}

export interface DeploymentPhaseSpec {
  phase: string;
  title: string;
  detail: string;
  owner: string;
  downtime: string;
  checklist: string[];
  deliverable: string;
}

export interface ComplianceStandardSpec {
  name: string;
  tier: string;
  tag: string;
  authority: string;
  verifiedMetric: string;
  summary: string;
  symbioAutomation: string;
  formulaNote: string;
}

export const HARDWARE_BOM: BomComponentSpec[] = [
  {
    id: 'bom-gateway',
    item: 'Industrial Edge Gateway (ESP32-S3 + Wi-Fi/LTE + RS-485)',
    qty: '1 unit',
    costInr: '₹4,800',
    costNum: 4800,
    purpose: 'Read-only Modbus polling & TLS 1.3 MQTT telemetry',
    specRange: 'Dual-core 240 MHz · 8 MB PSRAM · 4G Cat-1 fallback',
    accuracy: 'CRC-16 frame validation · < 1.2s publish latency',
    protocol: 'RS-485 Modbus RTU (Function 03/04 only) → MQTT TLS 1.3',
    rating: 'Optical isolation 2.5 kV · -20 °C to +75 °C',
    leadTime: '3–5 days (ex-stock Pune / Bengaluru)',
    calibration: 'OTA signed firmware · 12-month watchdog check',
  },
  {
    id: 'bom-pt1000',
    item: 'PT1000 Class-A RTD Exhaust Gas Probe (up to 450 °C)',
    qty: '2 probes',
    costInr: '₹3,600',
    costNum: 3600,
    purpose: 'Flue-gas inlet/outlet delta-T energy balance',
    specRange: '-50 °C to +450 °C · SS316L thermowell sheath',
    accuracy: '±(0.15 + 0.002|T|) °C (IEC 60751 Class-A)',
    protocol: '3-wire compensated analog → MAX31865 15-bit ADC',
    rating: 'Vibration-resistant · Corrosive flue-gas rated',
    leadTime: '4–6 days (custom thermowell length)',
    calibration: 'NABL traceable · Annual ice-point/dry-block check',
  },
  {
    id: 'bom-flow',
    item: 'Clamp-On Ultrasonic Flowmeter (Non-invasive)',
    qty: '1 unit',
    costInr: '₹14,500',
    costNum: 14500,
    purpose: 'ZLD permeate & steam condensate volume tracking',
    specRange: 'DN25–DN300 pipe OD · 0.03–32 m/s transit-time',
    accuracy: '±1.0% of reading · Repeatability ±0.2%',
    protocol: '4–20 mA + RS-485 Modbus · Zero pipe cutting',
    rating: 'IP68 transducer heads · -30 °C to +160 °C pipe wall',
    leadTime: '7–10 days (couplant gel & SS straps included)',
    calibration: 'Zero-flow field calibration · Bi-annual check',
  },
  {
    id: 'bom-ct',
    item: 'Current Transformer (CT) Clamp + DIN Power Meter',
    qty: '1 set',
    costInr: '₹2,900',
    costNum: 2900,
    purpose: 'Live kW demand & CEA v22.0 Scope 2 baseline',
    specRange: 'Split-core 100A/400A · 3-phase True-RMS kW/PF/kWh',
    accuracy: 'IEC 62053-21 Class 1.0 active energy',
    protocol: 'RS-485 Modbus registers (V, I, PF, kW, kWh)',
    rating: 'CAT III 600V insulated split-core clip-on',
    leadTime: '2–4 days (zero cable disconnection)',
    calibration: 'Factory certified · 24-month verification',
  },
  {
    id: 'bom-ip65',
    item: 'IP65 Weatherproof Enclosure + 24V SMPS + Surge Arrestor',
    qty: '1 kit',
    costInr: '₹3,200',
    costNum: 3200,
    purpose: 'Foundry/kiln dust, heat, and EMI shielding',
    specRange: 'Polycarbonate UV-stabilized · 24V/2A DIN SMPS + SPD',
    accuracy: '4 kV surge protection · EMI/RFI shielded gland',
    protocol: 'PG11 sealed glands · Tamper-evident door latch',
    rating: 'IP65 dust/water jet · UL94 V-0 flame retardant',
    leadTime: '2–3 days (pre-wired DIN rail panel)',
    calibration: 'Visual gasket & surge indicator check every 6 mo',
  },
];

export const DEPLOYMENT_PHASES: DeploymentPhaseSpec[] = [
  {
    phase: 'PHASE 01 · DAYS 1–15',
    title: 'Site Thermal & Utility Audit',
    detail: 'Map exhaust stacks, steam headers, ZLD outflow, and neighboring buyer load curves inside a 5 km cluster radius.',
    owner: 'Thermal Process Engineer + Plant Utility Lead',
    downtime: '0 hrs (Walkdown only)',
    checklist: [
      'Stack gas temperature, Nm³/hr flow, and fuel log baseline capture',
      'Identify neighboring buyers within 5 km (cold-storage, dyeing, cement)',
      'Confirm RS-485 read-only register availability & firewall rules',
      'Size WHRB, VAM chiller, ORC, or ZLD exchange manifold CAPEX',
    ],
    deliverable: 'Signed Thermal Pinch Map & Indicative Payback Report',
  },
  {
    phase: 'PHASE 02 · DAYS 16–35',
    title: 'Non-Invasive Edge Tap Install',
    detail: 'Mount clamp-on ultrasonic flowmeters, PT1000 probes, and read-only RS-485 ESP32-S3 gateways with zero PLC shutdown.',
    owner: 'Field Instrumentation Team + OT Security Officer',
    downtime: '0 hrs (External clamp-on)',
    checklist: [
      'Mount split-core CT clamps & IP65 DIN enclosure outside heat zone',
      'Strap ultrasonic transducers onto ZLD permeate / condensate headers',
      'Verify optical RS-485 isolator blocks any Modbus write command',
      'Confirm live TLS 1.3 MQTT heartbeat into SymbioGrid dashboard',
    ],
    deliverable: 'Commissioned Edge Node Certificate & Live Sensor Feed',
  },
  {
    phase: 'PHASE 03 · DAYS 36–60',
    title: 'Calibration & Automated Matching',
    detail: 'Validate live enthalpy/flow baselines against CEA v22.0 factors and publish verified surplus streams onto the exchange.',
    owner: 'Sustainability Head + Data QA Engineer',
    downtime: '0 hrs (Shadow validation)',
    checklist: [
      'Run 14-day cross-check vs utility electricity/fuel invoices',
      'Calibrate ΔT anomaly alert thresholds (e.g. > +35 °C flue spike)',
      'Publish verified surplus listings with live 0–100 match scoring',
      'Shortlist top 2 neighboring plant tie-in partners & escrow terms',
    ],
    deliverable: 'Audited M&V Baseline & Matched Exchange Term Sheet',
  },
  {
    phase: 'PHASE 04 · DAYS 61–90',
    title: 'Contract Cut-Over & BRSR Issuance',
    detail: 'Activate cross-plant tie-in valves, enable real-time thermal anomaly alerts, and issue hash-chained CCTS carbon credits.',
    owner: 'Plant Manager + Third-Party Verifier',
    downtime: 'Planned window (2–4 hrs)',
    checklist: [
      'Execute valve cut-over checklist inside Live Ops hourly dispatch board',
      'Sign digital symbiosis contract & lock buyer/seller meter readings',
      'Mint first SHA-256 hash-chained CCTS / BRSR-P6 carbon credit block',
      'Hand over operator training via 3D Twin & ASK SYMBIO guide',
    ],
    deliverable: 'Active Symbiosis Transfer & Exportable BRSR Core P6 PDF',
  },
];

export const COMPLIANCE_STANDARDS: ComplianceStandardSpec[] = [
  {
    name: 'CEA v22.0',
    tier: 'Grid Factor',
    tag: '0.675 kg CO₂/kWh',
    authority: 'Central Electricity Authority (Ministry of Power, India)',
    verifiedMetric: '0.675 kg CO₂/kWh (Weighted Average FY 2025–26)',
    summary: 'Official Indian national grid emission baseline used to quantify avoided Scope 2 greenhouse gas emissions from electricity saved or displaced by waste-heat recovery.',
    symbioAutomation: 'Hard-coded into every Optimizer calculation, live KPI card, and exported BRSR PDF/CSV report.',
    formulaNote: 'Avoided tCO₂e = (Recovered MWh × 0.675) + Direct Fuel Displacement (IPCC AR6)',
  },
  {
    name: 'BEE PAT',
    tier: 'Energy Efficiency',
    tag: '8.67 Mtoe Cycle I',
    authority: 'Bureau of Energy Efficiency (Perform, Achieve & Trade)',
    verifiedMetric: '1 Mtoe ≈ 11,630 MWh · 1 ESCert = 1 toe saved',
    summary: 'Mandatory energy-intensity trading mechanism for Designated Consumers across cement, steel, aluminium, textiles, pharma, and chemicals.',
    symbioAutomation: 'Converts continuous recovered thermal GJ/yr directly into equivalent Mtoe and projected ESCert credit yields.',
    formulaNote: 'ESCert Eq. (Mtoe) = Recovered Thermal Energy (GJ) ÷ 41.868',
  },
  {
    name: 'SEBI BRSR',
    tier: 'ESG Disclosure',
    tag: 'Core Principle 6',
    authority: 'Securities and Exchange Board of India (Top 1,000 Listed Entities)',
    verifiedMetric: 'Scope 1, Scope 2, Energy Intensity & Water Reuse',
    summary: 'Mandates quantitative environmental disclosures covering waste-heat recovery, ZLD reclaimed water percentage, and verifiable GHG abatement.',
    symbioAutomation: 'Generates print-ready BRSR Core Principle 6 executive narratives and CSV audit trails straight from Optimizer & Ledger.',
    formulaNote: 'Backed by timestamped meter snapshots & signed AES-256-GCM plant profiles',
  },
  {
    name: 'CCTS INDIA',
    tier: 'Carbon Market',
    tag: 'Serialized Credits',
    authority: 'Indian Carbon Credit Trading Scheme (MoEFCC / BEE)',
    verifiedMetric: '₹1,200/tCO₂e (2026 baseline → ₹3,400/tCO₂e by 2036)',
    summary: 'India’s national compliance & offset carbon market enabling verified industrial decarbonisation projects to issue tradable Carbon Credit Certificates (CCCs).',
    symbioAutomation: 'Every signed symbiosis transfer mints a uniquely serialized credit block chained by SHA-256 to prevent double counting.',
    formulaNote: 'Block Hash = SHA-256(prevHash | serialCode | tonnesCo2e | timestamp)',
  },
  {
    name: 'ISO 50001',
    tier: 'Energy Mgmt',
    tag: 'Continuous M&V',
    authority: 'International Organization for Standardization',
    verifiedMetric: '24×7 EnPI tracking & automated thermal anomaly triage',
    summary: 'Establishes continuous Measurement & Verification (M&V) Energy Performance Indicators (EnPIs) rather than static annual PDF audits.',
    symbioAutomation: 'Streaming ESP32-S3 telemetry continuously tracks ΔT, kW, flow, and recovery efficiency % with real-time spike alerts.',
    formulaNote: 'EnPI = (Recovered MWth ÷ Baseline Thermal Load MWth) × 100%',
  },
  {
    name: 'IEC 62443',
    tier: 'OT Security',
    tag: 'Read-Only Edge Tap',
    authority: 'Industrial Automation & Control Systems Cybersecurity',
    verifiedMetric: 'Zero PLC write-back · TLS 1.3 · AES-256-GCM',
    summary: 'Defense-in-depth framework protecting brownfield factory PLCs, SCADA buses, and boilers from unauthorized remote commands or cyber tampering.',
    symbioAutomation: 'Hardware optical isolation + Modbus Function 03/04 read-only polling + verified phone/Google sign-in + immutable Security Audit Log.',
    formulaNote: 'Control Path = Unidirectional (Plant → Cloud ONLY; zero write registers exposed)',
  },
];

