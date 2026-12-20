import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CEA_GRID_FACTOR_V22,
  calculateDecarbonisationImpact,
  maskPhoneNumber,
  normalizePhoneNumber,
  formatInrLakhs,
} from './emissions';

test('CEA baseline v22 constant matches FY 2025-26 value', () => {
  assert.equal(CEA_GRID_FACTOR_V22, 0.675);
});

test('calculateDecarbonisationImpact computes grid power CO2 accurately', () => {
  const result = calculateDecarbonisationImpact({
    fuelType: 'grid_power',
    thermalLoadMW: 2,
    operatingHoursPerYear: 5000,
    recoveryEfficiencyPct: 50,
    gridTariffInrPerKwh: 8,
    renewableBlendPct: 0,
  });

  // 2 MW * 5000 h = 10,000 MWh baseline, 5,000 MWh recovered
  assert.equal(result.annualBaselineMWh, 10000);
  assert.equal(result.annualRecoveredMWh, 5000);
  // 5000 MWh * 0.675 tCO2/MWh = 3375 tCO2
  assert.equal(result.annualCo2AvoidedTonnes, 3375);
  assert.ok(result.paybackMonths > 0 && result.paybackMonths < 120);
  assert.ok(result.escertMtoeEquivalent > 0.4);
});

test('renewable blend lowers net CO2 avoided relative to 100% fossil', () => {
  const fossil = calculateDecarbonisationImpact({
    fuelType: 'coal',
    thermalLoadMW: 5,
    operatingHoursPerYear: 7000,
    recoveryEfficiencyPct: 40,
    gridTariffInrPerKwh: 5,
    renewableBlendPct: 0,
  });
  const blended = calculateDecarbonisationImpact({
    fuelType: 'coal',
    thermalLoadMW: 5,
    operatingHoursPerYear: 7000,
    recoveryEfficiencyPct: 40,
    gridTariffInrPerKwh: 5,
    renewableBlendPct: 50,
  });
  assert.ok(blended.annualCo2AvoidedTonnes < fossil.annualCo2AvoidedTonnes);
});

test('normalizePhoneNumber handles Indian 10-digit and +91 formats', () => {
  const local = normalizePhoneNumber('98204 51230');
  assert.equal(local.isValid, true);
  assert.equal(local.e164, '+919820451230');
  assert.equal(local.digitsOnly, '919820451230');

  const leadingZero = normalizePhoneNumber('09820451230');
  assert.equal(leadingZero.e164, '+919820451230');

  const invalid = normalizePhoneNumber('12345');
  assert.equal(invalid.isValid, false);
});

test('maskPhoneNumber hides middle digits safely', () => {
  assert.equal(maskPhoneNumber('+919820451230'), '+91 •••••• 1230');
});

test('formatInrLakhs promotes >= 100 Lakhs to Crores', () => {
  assert.equal(formatInrLakhs(42.56), '₹42.6 L');
  assert.equal(formatInrLakhs(185), '₹1.85 Cr');
});
