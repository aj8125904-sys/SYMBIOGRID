import type { TwinNodeSpec } from './types';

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
      { id: 'f-whrb', label: 'Thermax WHRB Core', spec: 'Finned-tube waste heat boiler', status: 'Optimal', metric: '86% eff' },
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

export const HARDWARE_BOM = [
  { item: 'Industrial Edge Gateway (ESP32-S3 + Wi-Fi/LTE + RS-485)', qty: '1 unit', costInr: '₹4,800', costNum: 4800, purpose: 'Read-only Modbus polling & TLS 1.3 MQTT telemetry' },
  { item: 'PT1000 Class-A RTD Exhaust Gas Probe (up to 450 °C)', qty: '2 probes', costInr: '₹3,600', costNum: 3600, purpose: 'Flue-gas inlet/outlet delta-T energy balance' },
  { item: 'Clamp-On Ultrasonic Flowmeter (Non-invasive)', qty: '1 unit', costInr: '₹14,500', costNum: 14500, purpose: 'ZLD permeate & steam condensate volume tracking' },
  { item: 'Current Transformer (CT) Clamp + DIN Power Meter', qty: '1 set', costInr: '₹2,900', costNum: 2900, purpose: 'Live kW demand & CEA v22.0 Scope 2 baseline' },
  { item: 'IP65 Weatherproof Enclosure + 24V SMPS + Surge Arrestor', qty: '1 kit', costInr: '₹3,200', costNum: 3200, purpose: 'Foundry/kiln dust, heat, and EMI shielding' },
];

export const DEPLOYMENT_PHASES = [
  {
    phase: 'PHASE 01 · DAYS 1–15',
    title: 'Site Thermal & Utility Audit',
    detail: 'Map exhaust stacks, steam headers, ZLD outflow, and neighboring buyer load curves inside a 5 km cluster radius.',
  },
  {
    phase: 'PHASE 02 · DAYS 16–35',
    title: 'Non-Invasive Edge Tap Install',
    detail: 'Mount clamp-on ultrasonic flowmeters, PT1000 probes, and read-only RS-485 ESP32-S3 gateways with zero PLC shutdown.',
  },
  {
    phase: 'PHASE 03 · DAYS 36–60',
    title: 'Calibration & Automated Matching',
    detail: 'Validate live enthalpy/flow baselines against CEA v22.0 factors and publish verified surplus streams onto the exchange.',
  },
  {
    phase: 'PHASE 04 · DAYS 61–90',
    title: 'Contract Cut-Over & BRSR Issuance',
    detail: 'Activate cross-plant tie-in valves, enable real-time thermal anomaly alerts, and issue hash-chained CCTS carbon credits.',
  },
];

export const COMPLIANCE_STANDARDS = [
  { name: 'CEA v22.0', tier: 'Grid Factor', tag: '0.675 kg CO₂/kWh' },
  { name: 'BEE PAT', tier: 'Energy Efficiency', tag: '8.67 Mtoe Cycle I' },
  { name: 'SEBI BRSR', tier: 'ESG Disclosure', tag: 'Core Principle 6' },
  { name: 'CCTS INDIA', tier: 'Carbon Market', tag: 'Serialized Credits' },
  { name: 'ISO 50001', tier: 'Energy Mgmt', tag: 'Continuous M&V' },
  { name: 'IEC 62443', tier: 'OT Security', tag: 'Read-Only Edge Tap' },
];
