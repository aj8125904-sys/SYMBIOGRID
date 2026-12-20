/**
 * Verified Indian Industrial Decarbonisation & Waste-Heat Recovery Math Engine.
 *
 * Reference Constants:
 * - CEA CO2 Baseline Database v22.0 (FY 2025-26): 0.675 kg CO2/kWh (tCO2/MWh)
 * - CEA CO2 Baseline Database v21.0 (FY 2024-25): 0.710 kg CO2/kWh
 * - IPCC AR6 stationary combustion factors (kg CO2 per GJ / kg fuel):
 *   - Indian Thermal Coal (GCV ~4,200 kcal/kg = 17.58 MJ/kg): 1.66 tCO2/t coal
 *   - Natural Gas: 0.0561 tCO2/GJ
 *   - Furnace Oil / Heavy Fuel Oil: 0.0774 tCO2/GJ
 *   - Industrial Diesel (HSD): 2.68 kg CO2/L
 *   - Biomass (Rice Husk / Bagasse): Biogenic CO2 net-zero accounting under GHG Protocol
 */

export const CEA_GRID_FACTOR_V22 = 0.675; // kg CO2 / kWh (FY 2025-26)
export const CEA_GRID_FACTOR_V21 = 0.710; // kg CO2 / kWh (FY 2024-25)

export type FuelType = 'coal' | 'natural_gas' | 'furnace_oil' | 'diesel' | 'grid_power' | 'biomass';

export const FUEL_SPECS: Record<
  FuelType,
  {
    label: string;
    co2KgPerGJ: number;
    defaultTariffInrPerKwh: number;
    emissionNote: string;
  }
> = {
  coal: {
    label: 'Indian Thermal Coal',
    co2KgPerGJ: 94.6,
    defaultTariffInrPerKwh: 3.9,
    emissionNote: 'IPCC AR6 Sub-bituminous coal',
  },
  furnace_oil: {
    label: 'Furnace Oil (HFO)',
    co2KgPerGJ: 77.4,
    defaultTariffInrPerKwh: 6.4,
    emissionNote: 'IPCC AR6 Residual Fuel Oil',
  },
  natural_gas: {
    label: 'Natural Gas (PNG/RLNG)',
    co2KgPerGJ: 56.1,
    defaultTariffInrPerKwh: 5.8,
    emissionNote: 'IPCC AR6 Natural Gas',
  },
  diesel: {
    label: 'Industrial Diesel (HSD)',
    co2KgPerGJ: 74.1,
    defaultTariffInrPerKwh: 9.2,
    emissionNote: 'IPCC AR6 Gas/Diesel Oil',
  },
  grid_power: {
    label: 'Grid Electricity (CEA v22)',
    co2KgPerGJ: (CEA_GRID_FACTOR_V22 / 3.6) * 1000, // 187.5 kg CO2 / GJ
    defaultTariffInrPerKwh: 8.5,
    emissionNote: 'CEA India Baseline v22.0 (0.675 kg CO2/kWh)',
  },
  biomass: {
    label: 'Biomass (Rice Husk / Bagasse)',
    co2KgPerGJ: 4.5, // supply-chain transport/aux only; biogenic combustion excluded
    defaultTariffInrPerKwh: 2.8,
    emissionNote: 'Biogenic Scope 1 excluded; transport factor included',
  },
};

export interface DecarbInput {
  fuelType: FuelType;
  thermalLoadMW: number; // Continuous waste heat or process energy load (MW)
  operatingHoursPerYear: number; // Typically 6,000 - 8,000 h/yr
  recoveryEfficiencyPct: number; // 10 - 85%
  gridTariffInrPerKwh: number;
  renewableBlendPct: number; // 0 - 100%
  capexLakhs?: number; // Optional override for CAPEX in INR Lakhs
}

export interface DecarbCalculation {
  annualBaselineMWh: number;
  annualRecoveredMWh: number;
  annualRecoveredGJ: number;
  annualCo2BaselineTonnes: number;
  annualCo2AvoidedTonnes: number;
  annualCostSavingLakhs: number;
  estimatedCapexLakhs: number;
  paybackMonths: number;
  escertMtoeEquivalent: number;
  carbonCreditValueLakhs: number; // Conservative CCTS/voluntary ₹1,200/tCO2e
}

export function calculateDecarbonisationImpact(input: DecarbInput): DecarbCalculation {
  const safeLoad = Math.max(0.1, Math.min(250, Number.isFinite(input.thermalLoadMW) ? input.thermalLoadMW : 0.1));
  const safeHours = Math.max(500, Math.min(8760, Number.isFinite(input.operatingHoursPerYear) ? input.operatingHoursPerYear : 6500));
  const safeEff = Math.max(5, Math.min(90, Number.isFinite(input.recoveryEfficiencyPct) ? input.recoveryEfficiencyPct : 45)) / 100;
  const safeTariff = Math.max(1, Math.min(25, Number.isFinite(input.gridTariffInrPerKwh) ? input.gridTariffInrPerKwh : 7.5));
  const safeReBlend = Math.max(0, Math.min(100, Number.isFinite(input.renewableBlendPct) ? input.renewableBlendPct : 0)) / 100;

  const spec = FUEL_SPECS[input.fuelType];
  const annualBaselineMWh = safeLoad * safeHours;
  const annualRecoveredMWh = annualBaselineMWh * safeEff;
  const annualRecoveredGJ = annualRecoveredMWh * 3.6;

  // Baseline emissions in tonnes CO2e
  const baselineGJ = annualBaselineMWh * 3.6;
  const effectiveFactorKgPerGJ = spec.co2KgPerGJ * (1 - safeReBlend * 0.85);
  const annualCo2BaselineTonnes = (baselineGJ * effectiveFactorKgPerGJ) / 1000;

  // Recovered energy displaces fossil/grid input at effective factor
  const annualCo2AvoidedTonnes = Math.max(0, (annualRecoveredGJ * effectiveFactorKgPerGJ) / 1000);

  // Cost savings in INR Lakhs (1 Lakh = 100,000 INR)
  // Thermal WHR displaces equivalent fuel/power at ~0.42-0.55x retail electricity tariff
  const displacementRatio = input.fuelType === 'grid_power' ? 0.72 : 0.44;
  const displacedInr = annualRecoveredMWh * 1000 * safeTariff * displacementRatio;
  const annualCostSavingLakhs = displacedInr / 100000;

  // Realistic Indian industrial WHR/WHRB turnkey CAPEX benchmark: ~₹2.4-2.8 Cr per MWth recovered
  const estimatedCapexLakhs =
    input.capexLakhs && input.capexLakhs > 0
      ? input.capexLakhs
      : Math.max(24, safeLoad * safeEff * 260);

  const paybackMonths =
    annualCostSavingLakhs > 0
      ? Math.max(6, Math.round((estimatedCapexLakhs / annualCostSavingLakhs) * 12))
      : 120;

  // 1 Mtoe = 11,630 MWh (used for BEE PAT ESCert calculation)
  const escertMtoeEquivalent = annualRecoveredMWh / 11630;

  // Conservative ₹1,200 / tCO2e shadow/CCTS credit value
  const carbonCreditValueLakhs = (annualCo2AvoidedTonnes * 1200) / 100000;

  return {
    annualBaselineMWh: round1(annualBaselineMWh),
    annualRecoveredMWh: round1(annualRecoveredMWh),
    annualRecoveredGJ: round1(annualRecoveredGJ),
    annualCo2BaselineTonnes: round1(annualCo2BaselineTonnes),
    annualCo2AvoidedTonnes: round1(annualCo2AvoidedTonnes),
    annualCostSavingLakhs: round1(annualCostSavingLakhs),
    estimatedCapexLakhs: round1(estimatedCapexLakhs),
    paybackMonths,
    escertMtoeEquivalent: Number(escertMtoeEquivalent.toFixed(3)),
    carbonCreditValueLakhs: round1(carbonCreditValueLakhs),
  };
}

export function normalizePhoneNumber(rawPhone: string, defaultCountryCode = '+91'): {
  e164: string;
  digitsOnly: string;
  isValid: boolean;
} {
  const trimmed = rawPhone.trim();
  const hasPlus = trimmed.startsWith('+');
  let digits = trimmed.replace(/\D/g, '');

  if (!hasPlus) {
    const ccDigits = defaultCountryCode.replace(/\D/g, '');
    if (digits.length === 10) {
      digits = `${ccDigits}${digits}`;
    } else if (digits.length === 11 && digits.startsWith('0')) {
      digits = `${ccDigits}${digits.slice(1)}`;
    }
  }

  const isValid = digits.length >= 10 && digits.length <= 15;
  return {
    e164: `+${digits}`,
    digitsOnly: digits,
    isValid,
  };
}

export function maskPhoneNumber(e164: string): string {
  const clean = e164.replace(/\s+/g, '');
  if (clean.length < 7) return '••••••';
  const digits = clean.replace(/^\+/, '');
  const ccDigitsLen = digits.length > 10 ? digits.length - 10 : Math.min(2, digits.length - 4);
  const cc = `+${digits.slice(0, ccDigitsLen)}`;
  const rest = digits.slice(ccDigitsLen);
  if (rest.length <= 4) return `${cc} ${rest}`;
  const last4 = rest.slice(-4);
  return `${cc} ${'•'.repeat(Math.max(4, rest.length - 4))} ${last4}`;
}

export function formatInrLakhs(valueLakhs: number): string {
  if (valueLakhs >= 100) {
    return `₹${(valueLakhs / 100).toFixed(2)} Cr`;
  }
  return `₹${valueLakhs.toFixed(1)} L`;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
