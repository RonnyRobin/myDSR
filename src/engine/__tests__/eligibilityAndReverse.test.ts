import { describe, expect, it } from 'vitest';
import { evaluateScenario } from '../eligibility';
import { cloneScenario, SYNTHETIC_DEMO_PRESETS } from '../presets';
import {
  calculateProductComparison,
  calculateRateScenarios,
  calculateReversePlan,
} from '../reverseAndCompare';

describe('final eligibility, reverse calculations, and scenario comparisons', () => {
  it('picks the minimum of DSR, LTV, regulatory cap, and bank cap and identifies binding constraint', () => {
    const scenario = cloneScenario(SYNTHETIC_DEMO_PRESETS[1]); // 18억 규제지역 4억 정책 상한
    const evaluation = evaluateScenario(scenario);

    expect(evaluation.afterRepayment.regulatoryCap).toBe(400_000_000);
    expect(evaluation.afterRepayment.dsrCapacity).toBeGreaterThan(400_000_000);
    expect(evaluation.afterRepayment.ltvCapacity).toBeGreaterThan(400_000_000);
    expect(evaluation.afterRepayment.finalLoanEstimate).toBe(400_000_000);
    expect(evaluation.afterRepayment.primaryBindingConstraint).toBe(
      'regulatory_cap',
    );

    // Bank-specific cap lower than regulatory cap overrides final estimate
    scenario.collateral.bankSpecificCap = 350_000_000;
    const bankCapped = evaluateScenario(scenario);
    expect(bankCapped.afterRepayment.finalLoanEstimate).toBe(350_000_000);
    expect(bankCapped.afterRepayment.primaryBindingConstraint).toBe('bank_cap');
  });

  it('explains impossibility when target exceeds LTV or regulatory cap', () => {
    const scenario = cloneScenario(SYNTHETIC_DEMO_PRESETS[1]); // target 6.5억, cap 4억
    const evaluation = evaluateScenario(scenario);
    const reverse = calculateReversePlan(scenario, evaluation);

    expect(reverse.solvableByDebtReductionOnly).toBe(false);
    expect(reverse.blockedByNonDsrCaps).toContain('regulatory_cap');
    expect(reverse.impossibilityReason).toContain('정책 규제 한도');
  });

  it('computes credit-line reduction, min collateral, and required income when DSR is the binding constraint', () => {
    const scenario = cloneScenario(SYNTHETIC_DEMO_PRESETS[0]);
    // Disable planned repayment recognition and raise target so DSR shortfall occurs
    scenario.existingLoans = scenario.existingLoans.map((l) => ({
      ...l,
      lenderRecognizesRepayment: false,
    }));
    scenario.newMortgage.targetAmount = 600_000_000;
    scenario.collateral.purchasePrice = 1_300_000_000;
    scenario.collateral.kbMarketPrice = 1_300_000_000;

    const evaluation = evaluateScenario(scenario);
    expect(evaluation.afterRepayment.primaryBindingConstraint).toBe('dsr');

    const reverse = calculateReversePlan(scenario, evaluation);
    expect(reverse.solvableByDebtReductionOnly).toBe(true);
    expect(reverse.requiredAnnualDsrReduction).toBeGreaterThan(0);
    expect(reverse.equivalentOverdraftLimitReduction).toBeGreaterThan(0);
    expect(reverse.recommendedActions.length).toBeGreaterThan(0);
    expect(reverse.recommendedActions[0].requiresLimitReduction).toBe(true);
    expect(reverse.minRequiredCollateralValue).toBeGreaterThan(0);
    expect(reverse.requiredAnnualIncome).toBeGreaterThan(
      evaluation.totalAnnualIncome,
    );
  });

  it('compares all 4 mortgage rate products and multiple rate sensitivity scenarios', () => {
    const scenario = cloneScenario(SYNTHETIC_DEMO_PRESETS[0]);
    const evaluation = evaluateScenario(scenario);

    const products = calculateProductComparison(scenario, evaluation);
    expect(products).toHaveLength(4);
    const byType = Object.fromEntries(products.map((p) => [p.rateType, p]));
    expect(byType.variable.productMultiplier).toBe(1.0);
    expect(byType.mixed.productMultiplier).toBe(0.8);
    expect(byType.periodic.productMultiplier).toBe(0.4);
    expect(byType.fixed.productMultiplier).toBe(0.0);
    expect(byType.fixed.dsrCapacity).toBeGreaterThan(byType.variable.dsrCapacity);

    const rateRows = calculateRateScenarios(scenario, evaluation);
    expect(rateRows).toHaveLength(7);
    expect(rateRows[0].dsrCapacity).toBeGreaterThanOrEqual(
      rateRows[rateRows.length - 1].dsrCapacity,
    );
  });

  it('reflects before-vs-after repayment improvement when lender confirms repayment', () => {
    const scenario = cloneScenario(SYNTHETIC_DEMO_PRESETS[0]);
    const evaluation = evaluateScenario(scenario);
    expect(evaluation.afterRepayment.portfolio.totalAnnualDsr).toBeLessThan(
      evaluation.beforeRepayment.portfolio.totalAnnualDsr,
    );
    expect(evaluation.afterRepayment.dsrCapacity).toBeGreaterThan(
      evaluation.beforeRepayment.dsrCapacity,
    );
  });
});
