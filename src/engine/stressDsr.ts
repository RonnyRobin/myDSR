import {
  STRESS_DENOMINATOR_CAP_YEARS,
  STRESS_MIN_FIXED_YEARS_FOR_DISCOUNT,
  STRESS_PRODUCT_BRACKETS,
  STRESS_RATE_PRESETS,
} from '../regulations/krBankingRegulations';
import type { StressStage } from '../regulations/types';
import { calculateBulletDsrFactor, calculateDebtServiceFactors } from './amortization';
import type {
  MortgageRateType,
  NewMortgageInput,
  NewMortgageMetrics,
  StressMultiplierResolution,
} from './types';

export function resolveStressProductMultiplier(params: {
  rateType: MortgageRateType;
  contractualMaturityYears: number;
  fixedOrResetPeriodYears: number;
  stage: StressStage;
  productMultiplierOverride: number | null;
}): StressMultiplierResolution {
  const {
    rateType,
    contractualMaturityYears,
    fixedOrResetPeriodYears,
    stage,
    productMultiplierOverride,
  } = params;

  const denominator = Math.max(
    1,
    Math.min(contractualMaturityYears, STRESS_DENOMINATOR_CAP_YEARS),
  );
  const safeFixed = Math.max(0, fixedOrResetPeriodYears);
  const ratio = safeFixed / denominator;

  if (productMultiplierOverride !== null) {
    return {
      multiplier: Math.max(0, productMultiplierOverride),
      ratio,
      bracketLabel: '수동 지정 비율',
      isOverridden: true,
    };
  }

  if (rateType === 'fixed') {
    return {
      multiplier: 0,
      ratio: 1,
      bracketLabel: '순수 고정금리 (전 기간 고정, 미적용)',
      isOverridden: false,
    };
  }

  if (rateType === 'variable') {
    return {
      multiplier: 1,
      ratio: 0,
      bracketLabel: '변동금리 (100% 적용)',
      isOverridden: false,
    };
  }

  if (safeFixed >= Math.max(1, contractualMaturityYears)) {
    return {
      multiplier: 0,
      ratio: 1,
      bracketLabel: '만기 전 기간 고정 (미적용)',
      isOverridden: false,
    };
  }

  if (safeFixed < STRESS_MIN_FIXED_YEARS_FOR_DISCOUNT) {
    return {
      multiplier: 1,
      ratio,
      bracketLabel: `고정·변동주기 ${STRESS_MIN_FIXED_YEARS_FOR_DISCOUNT}년 미만 (100% 적용)`,
      isOverridden: false,
    };
  }

  const matched =
    STRESS_PRODUCT_BRACKETS.find(
      (b) =>
        ratio >= b.minRatioInclusive &&
        (b.maxRatioExclusive === null || ratio < b.maxRatioExclusive),
    ) ?? STRESS_PRODUCT_BRACKETS[STRESS_PRODUCT_BRACKETS.length - 1];

  const multiplier =
    rateType === 'mixed'
      ? stage === 'stage3'
        ? matched.mixedStage3
        : matched.mixedStage2
      : stage === 'stage3'
        ? matched.periodicStage3
        : matched.periodicStage2;

  return {
    multiplier,
    ratio,
    bracketLabel: matched.label,
    isOverridden: false,
  };
}

export function calculateNewMortgageMetrics(
  input: NewMortgageInput,
): NewMortgageMetrics {
  const preset = STRESS_RATE_PRESETS[input.stressPresetId];
  const baseStressRatePct = Math.max(
    0,
    input.baseStressRateOverride ?? preset.baseStressRatePct,
  );
  const phaseMultiplier = Math.max(
    0,
    input.phaseMultiplierOverride ?? preset.phaseMultiplier,
  );

  const productMultiplierResolution = resolveStressProductMultiplier({
    rateType: input.rateType,
    contractualMaturityYears: input.contractualMaturityYears,
    fixedOrResetPeriodYears: input.fixedOrResetPeriodYears,
    stage: preset.stage,
    productMultiplierOverride: input.productMultiplierOverride,
  });

  const appliedStressRatePct =
    baseStressRatePct * phaseMultiplier * productMultiplierResolution.multiplier;
  const actualInterestRatePct = Math.max(0, input.actualInterestRate);
  const stressedInterestRatePct = actualInterestRatePct + appliedStressRatePct;

  const contractualMonths = Math.max(
    1,
    Math.round(input.contractualMaturityYears * 12),
  );
  const dsrYears = Math.max(1, input.dsrRecognizedMaturityYears);
  const dsrMonths = Math.max(1, Math.round(dsrYears * 12));

  const actualFactors = calculateDebtServiceFactors(
    actualInterestRatePct,
    contractualMonths,
    input.repaymentMethod,
  );

  const annualStressedFactor =
    input.repaymentMethod === 'bullet'
      ? calculateBulletDsrFactor(stressedInterestRatePct, dsrYears)
      : calculateDebtServiceFactors(
          stressedInterestRatePct,
          dsrMonths,
          input.repaymentMethod,
        ).firstYearAnnualFactor;

  const targetPrincipal = Math.max(0, input.targetAmount);

  return {
    presetId: input.stressPresetId,
    stage: preset.stage,
    baseStressRatePct,
    phaseMultiplier,
    productMultiplierResolution,
    appliedStressRatePct,
    stressedInterestRatePct,
    actualInterestRatePct,
    annualStressedFactor,
    actualMonthlyFactor: actualFactors.firstMonthFactor,
    targetActualMonthlyPayment: targetPrincipal * actualFactors.firstMonthFactor,
    targetStressedAnnualDsr: targetPrincipal * annualStressedFactor,
    exceedsMaxContractualMaturity:
      input.contractualMaturityYears > preset.maxContractualMaturityYears,
    maxRecommendedMaturityYears: preset.maxContractualMaturityYears,
  };
}
