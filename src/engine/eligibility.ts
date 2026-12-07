import { BANKING_DSR_CEILING_PCT } from '../regulations/krBankingRegulations';
import { evaluateExistingDebtPortfolio } from './existingDebt';
import { calculateCollateralLtv } from './ltvCollateral';
import { calculateNewMortgageMetrics } from './stressDsr';
import type {
  BindingConstraintKey,
  CollateralLtvResult,
  EligibilitySnapshot,
  NewMortgageMetrics,
  PlannerScenario,
  ScenarioEvaluation,
} from './types';

export const CONSTRAINT_LABELS: Record<BindingConstraintKey, string> = {
  dsr: 'DSR 소득 한도',
  ltv: 'LTV 담보 한도',
  regulatory_cap: '정책 규제 한도',
  bank_cap: '은행 자체 한도',
};

export function buildEligibilitySnapshot(params: {
  scenario: PlannerScenario;
  totalAnnualIncome: number;
  dsrCeilingPct: number;
  applyPlannedRepayments: boolean;
  newMortgageMetrics: NewMortgageMetrics;
  collateralResult: CollateralLtvResult;
}): EligibilitySnapshot {
  const {
    scenario,
    totalAnnualIncome,
    dsrCeilingPct,
    applyPlannedRepayments,
    newMortgageMetrics,
    collateralResult,
  } = params;

  const portfolio = evaluateExistingDebtPortfolio(
    scenario.existingLoans,
    applyPlannedRepayments,
  );

  const maxAnnualDsr = totalAnnualIncome * (dsrCeilingPct / 100);
  const availableAnnualDsr = Math.max(0, maxAnnualDsr - portfolio.totalAnnualDsr);
  const dsrCapacity =
    newMortgageMetrics.annualStressedFactor > 0
      ? Math.floor(availableAnnualDsr / newMortgageMetrics.annualStressedFactor)
      : 0;

  const capEntries: Array<{ key: BindingConstraintKey; value: number }> = [
    { key: 'dsr', value: dsrCapacity },
    { key: 'ltv', value: collateralResult.ltvCapacity },
  ];
  if (collateralResult.regulatoryCap !== null) {
    capEntries.push({
      key: 'regulatory_cap',
      value: collateralResult.regulatoryCap,
    });
  }
  if (collateralResult.bankCap !== null) {
    capEntries.push({ key: 'bank_cap', value: collateralResult.bankCap });
  }

  const finalLoanEstimate = Math.max(
    0,
    Math.min(...capEntries.map((entry) => entry.value)),
  );
  const bindingConstraints = capEntries
    .filter((entry) => entry.value === finalLoanEstimate)
    .map((entry) => entry.key);

  // 우선순위: 정책한도(0원 등) -> 은행한도 -> LTV -> DSR
  const tieOrder: BindingConstraintKey[] = [
    'regulatory_cap',
    'bank_cap',
    'ltv',
    'dsr',
  ];
  const primaryBindingConstraint =
    tieOrder.find((key) => bindingConstraints.includes(key)) ?? 'dsr';

  const targetAmount = Math.max(0, scenario.newMortgage.targetAmount);
  const stressedAnnualAtEstimate =
    finalLoanEstimate * newMortgageMetrics.annualStressedFactor;
  const stressedAnnualAtTarget =
    targetAmount * newMortgageMetrics.annualStressedFactor;

  const currentDsrPct =
    totalAnnualIncome > 0
      ? (portfolio.totalAnnualDsr / totalAnnualIncome) * 100
      : 0;
  const projectedDsrPctAtTarget =
    totalAnnualIncome > 0
      ? ((portfolio.totalAnnualDsr + stressedAnnualAtTarget) /
          totalAnnualIncome) *
        100
      : 0;
  const projectedDsrPctAtEstimate =
    totalAnnualIncome > 0
      ? ((portfolio.totalAnnualDsr + stressedAnnualAtEstimate) /
          totalAnnualIncome) *
        100
      : 0;

  const actualMonthlyAtEstimate =
    portfolio.totalActualMonthlyPayment +
    finalLoanEstimate * newMortgageMetrics.actualMonthlyFactor;
  const actualMonthlyAtTarget =
    portfolio.totalActualMonthlyPayment +
    targetAmount * newMortgageMetrics.actualMonthlyFactor;

  return {
    portfolio,
    maxAnnualDsr,
    availableAnnualDsr,
    dsrCapacity,
    ltvCapacity: collateralResult.ltvCapacity,
    regulatoryCap: collateralResult.regulatoryCap,
    bankCap: collateralResult.bankCap,
    finalLoanEstimate,
    bindingConstraints,
    primaryBindingConstraint,
    currentDsrPct,
    projectedDsrPctAtTarget,
    projectedDsrPctAtEstimate,
    fundingSurplusOrDeficit: finalLoanEstimate - targetAmount,
    requiredOwnCash: Math.max(
      0,
      scenario.collateral.purchasePrice - finalLoanEstimate,
    ),
    actualMonthlyAtEstimate,
    actualMonthlyAtTarget,
    stressedAnnualAtEstimate,
    stressedAnnualAtTarget,
  };
}

export function evaluateScenario(scenario: PlannerScenario): ScenarioEvaluation {
  const totalAnnualIncome =
    Math.max(0, scenario.annualIncome) + Math.max(0, scenario.spouseIncome);
  const dsrCeilingPct = Math.max(
    0,
    scenario.dsrCeilingOverride ?? BANKING_DSR_CEILING_PCT,
  );
  const newMortgageMetrics = calculateNewMortgageMetrics(scenario.newMortgage);
  const collateralResult = calculateCollateralLtv(scenario.collateral);

  const beforeRepayment = buildEligibilitySnapshot({
    scenario,
    totalAnnualIncome,
    dsrCeilingPct,
    applyPlannedRepayments: false,
    newMortgageMetrics,
    collateralResult,
  });

  const afterRepayment = buildEligibilitySnapshot({
    scenario,
    totalAnnualIncome,
    dsrCeilingPct,
    applyPlannedRepayments: true,
    newMortgageMetrics,
    collateralResult,
  });

  return {
    totalAnnualIncome,
    dsrCeilingPct,
    newMortgageMetrics,
    collateralResult,
    beforeRepayment,
    afterRepayment,
  };
}
