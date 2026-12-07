import { describe, expect, it } from 'vitest';
import {
  calculateNewMortgageMetrics,
  resolveStressProductMultiplier,
} from '../stressDsr';
import { createDefaultScenario } from '../presets';

describe('stress DSR multiplier boundaries and presets', () => {
  it('applies 100% below 5 years and 80/60/40/0% boundaries on 30-year mixed stage 3', () => {
    expect(
      resolveStressProductMultiplier({
        rateType: 'mixed',
        contractualMaturityYears: 30,
        fixedOrResetPeriodYears: 4.99,
        stage: 'stage3',
        productMultiplierOverride: null,
      }).multiplier,
    ).toBe(1.0);

    expect(
      resolveStressProductMultiplier({
        rateType: 'mixed',
        contractualMaturityYears: 30,
        fixedOrResetPeriodYears: 5,
        stage: 'stage3',
        productMultiplierOverride: null,
      }).multiplier,
    ).toBe(0.8);

    expect(
      resolveStressProductMultiplier({
        rateType: 'mixed',
        contractualMaturityYears: 30,
        fixedOrResetPeriodYears: 8.99,
        stage: 'stage3',
        productMultiplierOverride: null,
      }).multiplier,
    ).toBe(0.8);

    expect(
      resolveStressProductMultiplier({
        rateType: 'mixed',
        contractualMaturityYears: 30,
        fixedOrResetPeriodYears: 9,
        stage: 'stage3',
        productMultiplierOverride: null,
      }).multiplier,
    ).toBe(0.6);

    expect(
      resolveStressProductMultiplier({
        rateType: 'mixed',
        contractualMaturityYears: 30,
        fixedOrResetPeriodYears: 14.99,
        stage: 'stage3',
        productMultiplierOverride: null,
      }).multiplier,
    ).toBe(0.6);

    expect(
      resolveStressProductMultiplier({
        rateType: 'mixed',
        contractualMaturityYears: 30,
        fixedOrResetPeriodYears: 15,
        stage: 'stage3',
        productMultiplierOverride: null,
      }).multiplier,
    ).toBe(0.4);

    expect(
      resolveStressProductMultiplier({
        rateType: 'mixed',
        contractualMaturityYears: 30,
        fixedOrResetPeriodYears: 20.99,
        stage: 'stage3',
        productMultiplierOverride: null,
      }).multiplier,
    ).toBe(0.4);

    expect(
      resolveStressProductMultiplier({
        rateType: 'mixed',
        contractualMaturityYears: 30,
        fixedOrResetPeriodYears: 21,
        stage: 'stage3',
        productMultiplierOverride: null,
      }).multiplier,
    ).toBe(0.0);
  });

  it('applies proportional 30%/50%/70% thresholds for 20-year periodic stage 3', () => {
    // 20y: 30% = 6y, 50% = 10y, 70% = 14y
    expect(
      resolveStressProductMultiplier({
        rateType: 'periodic',
        contractualMaturityYears: 20,
        fixedOrResetPeriodYears: 5,
        stage: 'stage3',
        productMultiplierOverride: null,
      }).multiplier,
    ).toBe(0.4);

    expect(
      resolveStressProductMultiplier({
        rateType: 'periodic',
        contractualMaturityYears: 20,
        fixedOrResetPeriodYears: 6,
        stage: 'stage3',
        productMultiplierOverride: null,
      }).multiplier,
    ).toBe(0.3);

    expect(
      resolveStressProductMultiplier({
        rateType: 'periodic',
        contractualMaturityYears: 20,
        fixedOrResetPeriodYears: 10,
        stage: 'stage3',
        productMultiplierOverride: null,
      }).multiplier,
    ).toBe(0.2);

    expect(
      resolveStressProductMultiplier({
        rateType: 'periodic',
        contractualMaturityYears: 20,
        fixedOrResetPeriodYears: 14,
        stage: 'stage3',
        productMultiplierOverride: null,
      }).multiplier,
    ).toBe(0.0);
  });

  it('applies stage 2 deferral (1.5% * 50% * 30% = 0.225%p) for 5y periodic non-capital', () => {
    const base = createDefaultScenario().newMortgage;
    const metrics = calculateNewMortgageMetrics({
      ...base,
      stressPresetId: 'non_capital_stage2_deferral',
      rateType: 'periodic',
      actualInterestRate: 4.0,
      contractualMaturityYears: 30,
      fixedOrResetPeriodYears: 5,
    });
    expect(metrics.baseStressRatePct).toBe(1.5);
    expect(metrics.phaseMultiplier).toBe(0.5);
    expect(metrics.productMultiplierResolution.multiplier).toBe(0.3);
    expect(metrics.appliedStressRatePct).toBeCloseTo(0.225, 4);
    expect(metrics.stressedInterestRatePct).toBeCloseTo(4.225, 4);
  });

  it('separates actual monthly payment from stressed annual obligation under 10.15 3.0% preset', () => {
    const base = createDefaultScenario().newMortgage;
    const metrics = calculateNewMortgageMetrics({
      ...base,
      targetAmount: 400_000_000,
      stressPresetId: 'capital_regulated_1015',
      rateType: 'variable',
      actualInterestRate: 4.0,
      contractualMaturityYears: 30,
      dsrRecognizedMaturityYears: 30,
    });
    expect(metrics.appliedStressRatePct).toBe(3.0);
    expect(metrics.stressedInterestRatePct).toBe(7.0);
    // Actual monthly payment uses 4.0%, NOT 7.0%
    expect(metrics.targetActualMonthlyPayment).toBeLessThan(2_000_000);
    // Stressed annual obligation uses 7.0%
    expect(metrics.targetStressedAnnualDsr).toBeGreaterThan(31_000_000);
  });
});
