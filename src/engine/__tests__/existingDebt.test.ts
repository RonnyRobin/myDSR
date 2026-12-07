import { describe, expect, it } from 'vitest';
import { evaluateExistingDebtPortfolio, evaluateExistingLoan } from '../existingDebt';
import type { ExistingLoan } from '../types';

function baseLoan(overrides: Partial<ExistingLoan>): ExistingLoan {
  return {
    id: 'l1',
    name: '테스트 대출',
    type: 'unsecured',
    balance: 20_000_000,
    approvedLimit: 20_000_000,
    interestRate: 5.0,
    remainingMaturityMonths: 60,
    dsrRecognizedMaturityYears: null,
    repaymentMethod: 'bullet',
    existingStressRate: 0,
    plannedCashRepayment: 0,
    plannedLimitReduction: 0,
    lenderRecognizesRepayment: false,
    manualAnnualDsrOverride: null,
    ...overrides,
  };
}

describe('existing debt DSR engine', () => {
  it('calculates overdraft DSR on approvedLimit rather than drawn balance', () => {
    const loan = baseLoan({
      type: 'overdraft',
      balance: 5_000_000,
      approvedLimit: 50_000_000,
      interestRate: 5.0,
      existingStressRate: 0,
    });
    const result = evaluateExistingLoan(loan, true);
    // 50,000,000 / 5 + 50,000,000 * 0.05 = 12,500,000
    expect(result.dsrPrincipalBase).toBe(50_000_000);
    expect(result.annualDsrObligation).toBeCloseTo(12_500_000, 2);
    // Actual monthly interest is only on drawn balance (5,000,000 * 0.05 / 12)
    expect(result.actualMonthlyPayment).toBeCloseTo((5_000_000 * 0.05) / 12, 2);
  });

  it('distinguishes cash repayment from overdraft limit reduction and checks lender confirmation', () => {
    const cashOnly = baseLoan({
      type: 'overdraft',
      balance: 20_000_000,
      approvedLimit: 50_000_000,
      plannedCashRepayment: 20_000_000,
      plannedLimitReduction: 0,
      lenderRecognizesRepayment: true,
    });
    const cashRes = evaluateExistingLoan(cashOnly, true);
    expect(cashRes.effectiveBalance).toBe(0);
    expect(cashRes.effectiveApprovedLimit).toBe(50_000_000);
    expect(cashRes.overdraftCashWithoutLimitReduction).toBe(true);
    expect(cashRes.annualDsrObligation).toBeCloseTo(12_500_000, 2);

    const limitReduced = baseLoan({
      type: 'overdraft',
      balance: 20_000_000,
      approvedLimit: 50_000_000,
      plannedCashRepayment: 10_000_000,
      plannedLimitReduction: 30_000_000,
      lenderRecognizesRepayment: false,
    });
    // Unrecognized -> not reduced in after-repayment evaluation
    const unrec = evaluateExistingLoan(limitReduced, true);
    expect(unrec.effectiveApprovedLimit).toBe(50_000_000);
    expect(unrec.annualDsrObligation).toBeCloseTo(12_500_000, 2);

    // Recognized -> approved limit drops to 20,000,000
    const rec = evaluateExistingLoan(
      { ...limitReduced, lenderRecognizesRepayment: true },
      true,
    );
    expect(rec.effectiveApprovedLimit).toBe(20_000_000);
    expect(rec.annualDsrObligation).toBeCloseTo(5_000_000, 2);
  });

  it('handles full and partial repayments, eligible 10y installment, deposit-backed, other secured, dsr-exempt, and manual override', () => {
    const loans: ExistingLoan[] = [
      baseLoan({
        id: 'partial',
        type: 'unsecured',
        balance: 30_000_000,
        plannedCashRepayment: 10_000_000,
        lenderRecognizesRepayment: true,
        existingStressRate: 1.0,
      }),
      baseLoan({
        id: 'full',
        type: 'unsecured',
        balance: 10_000_000,
        plannedCashRepayment: 10_000_000,
        lenderRecognizesRepayment: true,
      }),
      baseLoan({
        id: 'inst10',
        type: 'eligible_installment_unsecured',
        balance: 50_000_000,
        remainingMaturityMonths: 120,
        repaymentMethod: 'equal_principal_interest',
      }),
      baseLoan({
        id: 'dep',
        type: 'deposit_backed',
        balance: 40_000_000,
        interestRate: 4.0,
        depositBackedCountsInterest: true,
      }),
      baseLoan({
        id: 'other',
        type: 'other_secured',
        balance: 80_000_000,
        interestRate: 4.0,
        repaymentMethod: 'bullet',
      }),
      baseLoan({
        id: 'exempt',
        type: 'dsr_exempt',
        balance: 200_000_000,
        interestRate: 3.6,
      }),
      baseLoan({
        id: 'manual',
        type: 'mortgage',
        balance: 100_000_000,
        manualAnnualDsrOverride: 7_777_000,
      }),
    ];

    const portfolio = evaluateExistingDebtPortfolio(loans, true);
    const byId = Object.fromEntries(
      portfolio.items.map((item) => [item.loan.id, item]),
    );

    // Partial: 20M remaining, 5% + 1% stress = 6%, 5y => 20M/5 + 20M*0.06 = 5.2M
    expect(byId.partial.annualDsrObligation).toBeCloseTo(5_200_000, 1);
    // Full repayment -> 0
    expect(byId.full.annualDsrObligation).toBe(0);
    // Eligible 10y installment < bullet 5y for same balance
    expect(byId.inst10.recognizedYears).toBe(10);
    // Deposit-backed: principal 0, interest 40M * 4% = 1.6M
    expect(byId.dep.annualDsrObligation).toBeCloseTo(1_600_000, 1);
    // Other secured bullet: 80M/8 + 80M*0.04 = 13.2M
    expect(byId.other.annualDsrObligation).toBeCloseTo(13_200_000, 1);
    // DSR exempt: 0 DSR, but actual monthly cash flow > 0
    expect(byId.exempt.annualDsrObligation).toBe(0);
    expect(byId.exempt.actualMonthlyPayment).toBeCloseTo(600_000, 1);
    // Manual override
    expect(byId.manual.annualDsrObligation).toBe(7_777_000);
    expect(byId.manual.isManualOverride).toBe(true);
  });

  it('scales a manual annual DSR override by the recognized repayment', () => {
    const manualLoan = (overrides: Partial<ExistingLoan>) =>
      baseLoan({
        type: 'mortgage',
        balance: 100_000_000,
        repaymentMethod: 'equal_principal_interest',
        manualAnnualDsrOverride: 8_000_000,
        ...overrides,
      });

    const fullyRepaid = evaluateExistingLoan(
      manualLoan({ plannedCashRepayment: 100_000_000, lenderRecognizesRepayment: true }),
      true,
    );
    expect(fullyRepaid.annualDsrObligation).toBe(0);

    const halfRepaid = evaluateExistingLoan(
      manualLoan({ plannedCashRepayment: 50_000_000, lenderRecognizesRepayment: true }),
      true,
    );
    expect(halfRepaid.annualDsrObligation).toBeCloseTo(4_000_000, 2);

    const unrecognized = evaluateExistingLoan(
      manualLoan({ plannedCashRepayment: 100_000_000, lenderRecognizesRepayment: false }),
      true,
    );
    expect(unrecognized.annualDsrObligation).toBe(8_000_000);

    const beforeRepayment = evaluateExistingLoan(
      manualLoan({ plannedCashRepayment: 100_000_000, lenderRecognizesRepayment: true }),
      false,
    );
    expect(beforeRepayment.annualDsrObligation).toBe(8_000_000);
  });

  it('scales an overdraft manual override by the remaining approved limit', () => {
    const result = evaluateExistingLoan(
      baseLoan({
        type: 'overdraft',
        balance: 10_000_000,
        approvedLimit: 40_000_000,
        plannedLimitReduction: 30_000_000,
        lenderRecognizesRepayment: true,
        manualAnnualDsrOverride: 10_000_000,
      }),
      true,
    );
    expect(result.annualDsrObligation).toBeCloseTo(2_500_000, 2);
  });
});
