import { DSR_RECOGNITION_RULES } from '../regulations/krBankingRegulations';
import { calculateBulletDsrFactor } from './amortization';
import { buildEligibilitySnapshot, CONSTRAINT_LABELS } from './eligibility';
import { calculateNewMortgageMetrics } from './stressDsr';
import type {
  BindingConstraintKey,
  CreditReductionAction,
  MortgageRateType,
  PlannerScenario,
  ProductComparisonRow,
  RateScenarioRow,
  ReverseCalculationResult,
  ScenarioEvaluation,
} from './types';

export const PRODUCT_LABELS: Record<MortgageRateType, string> = {
  variable: '변동금리형',
  mixed: '혼합형 (일정기간 고정 후 변동)',
  periodic: '주기형 (일정주기 금리 재산정)',
  fixed: '순수 고정금리형',
};

export function calculateReversePlan(
  scenario: PlannerScenario,
  evaluation: ScenarioEvaluation,
): ReverseCalculationResult {
  const after = evaluation.afterRepayment;
  const targetAmount = Math.max(0, scenario.newMortgage.targetAmount);
  const shortfallToTarget = Math.max(0, targetAmount - after.finalLoanEstimate);

  const blockedByNonDsrCaps: BindingConstraintKey[] = [];
  if (targetAmount > after.ltvCapacity) {
    blockedByNonDsrCaps.push('ltv');
  }
  if (after.regulatoryCap !== null && targetAmount > after.regulatoryCap) {
    blockedByNonDsrCaps.push('regulatory_cap');
  }
  if (after.bankCap !== null && targetAmount > after.bankCap) {
    blockedByNonDsrCaps.push('bank_cap');
  }

  const solvableByDebtReductionOnly = blockedByNonDsrCaps.length === 0;
  let impossibilityReason: string | null = null;
  if (!solvableByDebtReductionOnly) {
    const names = blockedByNonDsrCaps
      .map((key) => CONSTRAINT_LABELS[key])
      .join(', ');
    impossibilityReason = `목표 금액이 ${names} 제한을 초과하므로 기존 신용대출·한도 감액(DSR 개선)만으로는 목표 금액을 달성할 수 없습니다.`;
  }

  // DSR 관점 목표 달성에 필요한 연간 원리금 감소액
  const targetStressedAnnual =
    targetAmount * evaluation.newMortgageMetrics.annualStressedFactor;
  const requiredTotalAnnualDsrForTarget =
    after.portfolio.totalAnnualDsr + targetStressedAnnual;
  const requiredAnnualDsrReduction = Math.max(
    0,
    requiredTotalAnnualDsrForTarget - after.maxAnnualDsr,
  );

  // 일반 한도대출(5년 분할상환) 기준 환산 감액 필요액
  const avgOverdraftRate =
    after.portfolio.items
      .filter((item) => item.loan.type === 'overdraft' && item.maxReducibleAmount > 0)
      .map((item) => item.effectiveDsrRatePct)[0] ??
    after.portfolio.items
      .filter((item) => item.dsrReliefPerWon > 0 && item.maxReducibleAmount > 0)
      .map((item) => item.effectiveDsrRatePct)[0] ??
    5.0;
  const genericCreditLineFactor = calculateBulletDsrFactor(
    avgOverdraftRate,
    DSR_RECOGNITION_RULES.overdraftYears,
  );
  const equivalentOverdraftLimitReduction =
    genericCreditLineFactor > 0
      ? Math.ceil(requiredAnnualDsrReduction / genericCreditLineFactor)
      : 0;

  // 기존 대출별 우선순위 감액 제안 (마이너스통장·신용대출 우선, 1원당 DSR 절감효과가 큰 순)
  const priorityOrder = (type: string): number => {
    if (type === 'overdraft') return 0;
    if (type === 'unsecured') return 1;
    if (type === 'eligible_installment_unsecured') return 2;
    if (type === 'other_secured') return 3;
    if (type === 'mortgage') return 4;
    return 5;
  };

  const candidates = [...after.portfolio.items]
    .filter(
      (item) =>
        item.dsrReliefPerWon > 0 &&
        item.maxReducibleAmount > 0 &&
        item.loan.type !== 'dsr_exempt',
    )
    .sort((a, b) => {
      const pDiff = priorityOrder(a.loan.type) - priorityOrder(b.loan.type);
      if (pDiff !== 0) return pDiff;
      return b.dsrReliefPerWon - a.dsrReliefPerWon;
    });

  let remainingAnnualDsrDeficit = requiredAnnualDsrReduction;
  const recommendedActions: CreditReductionAction[] = [];

  for (const item of candidates) {
    if (remainingAnnualDsrDeficit <= 0) break;
    const neededPrincipal = Math.ceil(
      remainingAnnualDsrDeficit / item.dsrReliefPerWon,
    );
    const recommendedReduction = Math.min(
      item.maxReducibleAmount,
      neededPrincipal,
    );
    if (recommendedReduction <= 0) continue;

    const annualDsrSaved = recommendedReduction * item.dsrReliefPerWon;
    const newMortgageCapacityGain =
      evaluation.newMortgageMetrics.annualStressedFactor > 0
        ? Math.floor(
            annualDsrSaved / evaluation.newMortgageMetrics.annualStressedFactor,
          )
        : 0;

    recommendedActions.push({
      loanId: item.loan.id,
      loanName: item.loan.name,
      loanType: item.loan.type,
      recommendedReduction,
      annualDsrSaved,
      newMortgageCapacityGain,
      requiresLimitReduction: item.loan.type === 'overdraft',
    });

    remainingAnnualDsrDeficit = Math.max(
      0,
      remainingAnnualDsrDeficit - annualDsrSaved,
    );
  }

  // 최소 필요 담보 인정가액
  const ltvRate = evaluation.collateralResult.applicableLtvPct / 100;
  const minRequiredCollateralValue =
    ltvRate > 0
      ? Math.ceil(
          (targetAmount + evaluation.collateralResult.totalDeductions) / ltvRate,
        )
      : null;

  const collateralAdditionalNeeded =
    minRequiredCollateralValue !== null
      ? Math.max(
          0,
          minRequiredCollateralValue -
            evaluation.collateralResult.recognizedCollateralValue,
        )
      : null;

  let collateralCrossesPolicyTierWarning: string | null = null;
  if (
    minRequiredCollateralValue !== null &&
    scenario.collateral.regionType !== 'non_capital'
  ) {
    if (minRequiredCollateralValue > 2_500_000_000 && targetAmount > 200_000_000) {
      collateralCrossesPolicyTierWarning =
        '필요 담보가액이 25억 원을 초과하여 10·15 정책상 주담대 절대 한도가 2억 원으로 축소될 수 있습니다.';
    } else if (
      minRequiredCollateralValue > 1_500_000_000 &&
      targetAmount > 400_000_000
    ) {
      collateralCrossesPolicyTierWarning =
        '필요 담보가액이 15억 원을 초과하여 10·15 정책상 주담대 절대 한도가 4억 원으로 축소될 수 있습니다.';
    }
  }

  // 최소 필요 연소득
  const dsrFraction = evaluation.dsrCeilingPct / 100;
  const requiredAnnualIncome =
    dsrFraction > 0
      ? Math.ceil(requiredTotalAnnualDsrForTarget / dsrFraction)
      : 0;
  const additionalIncomeNeeded = Math.max(
    0,
    requiredAnnualIncome - evaluation.totalAnnualIncome,
  );

  const incomeBlockedByNonDsrWarning = !solvableByDebtReductionOnly
    ? 'LTV·정책규제·은행한도 제약이 먼저 걸려 있어 소득을 늘려도 목표 금액 대출이 불가합니다.'
    : null;

  return {
    targetAmount,
    currentEstimate: after.finalLoanEstimate,
    shortfallToTarget,
    solvableByDebtReductionOnly,
    blockedByNonDsrCaps,
    impossibilityReason,
    requiredAnnualDsrReduction,
    equivalentOverdraftLimitReduction,
    recommendedActions,
    unmetAnnualDsrAfterExistingLoans: remainingAnnualDsrDeficit,
    minRequiredCollateralValue,
    collateralAdditionalNeeded,
    collateralCrossesPolicyTierWarning,
    requiredAnnualIncome,
    additionalIncomeNeeded,
    incomeBlockedByNonDsrWarning,
  };
}

export function calculateRateScenarios(
  scenario: PlannerScenario,
  evaluation: ScenarioEvaluation,
  deltas: number[] = [-1.0, -0.5, 0, 0.5, 1.0, 1.5, 2.0],
): RateScenarioRow[] {
  return deltas.map((deltaPct) => {
    const adjustedRate = Math.max(
      0,
      scenario.newMortgage.actualInterestRate + deltaPct,
    );
    const adjustedMortgage = {
      ...scenario.newMortgage,
      actualInterestRate: adjustedRate,
    };
    const metrics = calculateNewMortgageMetrics(adjustedMortgage);
    const snapshot = buildEligibilitySnapshot({
      scenario: {
        ...scenario,
        newMortgage: adjustedMortgage,
      },
      totalAnnualIncome: evaluation.totalAnnualIncome,
      dsrCeilingPct: evaluation.dsrCeilingPct,
      applyPlannedRepayments: true,
      newMortgageMetrics: metrics,
      collateralResult: evaluation.collateralResult,
    });

    return {
      deltaPct,
      actualRatePct: adjustedRate,
      stressedRatePct: metrics.stressedInterestRatePct,
      dsrCapacity: snapshot.dsrCapacity,
      finalLoanEstimate: snapshot.finalLoanEstimate,
      bindingConstraint: snapshot.primaryBindingConstraint,
      actualMonthlyAtEstimate: snapshot.actualMonthlyAtEstimate,
      meetsTarget: snapshot.finalLoanEstimate >= scenario.newMortgage.targetAmount,
    };
  });
}

export function calculateProductComparison(
  scenario: PlannerScenario,
  evaluation: ScenarioEvaluation,
): ProductComparisonRow[] {
  const order: MortgageRateType[] = ['variable', 'mixed', 'periodic', 'fixed'];

  return order.map((rateType) => {
    const item = scenario.comparisonProducts[rateType];
    const adjustedMortgage = {
      ...scenario.newMortgage,
      rateType,
      actualInterestRate: item.actualInterestRate,
      contractualMaturityYears: item.contractualMaturityYears,
      dsrRecognizedMaturityYears: item.dsrRecognizedMaturityYears,
      fixedOrResetPeriodYears: item.fixedOrResetPeriodYears,
      // 각 상품 유형별 자동 규정보정 비율 비교를 위해 상품별 배수 오버라이드는 해제
      productMultiplierOverride: null,
    };

    const metrics = calculateNewMortgageMetrics(adjustedMortgage);
    const snapshot = buildEligibilitySnapshot({
      scenario: {
        ...scenario,
        newMortgage: adjustedMortgage,
      },
      totalAnnualIncome: evaluation.totalAnnualIncome,
      dsrCeilingPct: evaluation.dsrCeilingPct,
      applyPlannedRepayments: true,
      newMortgageMetrics: metrics,
      collateralResult: evaluation.collateralResult,
    });

    return {
      rateType,
      label: PRODUCT_LABELS[rateType],
      actualRatePct: metrics.actualInterestRatePct,
      contractualMaturityYears: item.contractualMaturityYears,
      dsrRecognizedMaturityYears: item.dsrRecognizedMaturityYears,
      fixedOrResetPeriodYears: item.fixedOrResetPeriodYears,
      productMultiplier: metrics.productMultiplierResolution.multiplier,
      appliedStressRatePct: metrics.appliedStressRatePct,
      stressedRatePct: metrics.stressedInterestRatePct,
      dsrCapacity: snapshot.dsrCapacity,
      finalLoanEstimate: snapshot.finalLoanEstimate,
      bindingConstraint: snapshot.primaryBindingConstraint,
      actualMonthlyAtEstimate: snapshot.actualMonthlyAtEstimate,
      stressedAnnualAtEstimate: snapshot.stressedAnnualAtEstimate,
    };
  });
}
