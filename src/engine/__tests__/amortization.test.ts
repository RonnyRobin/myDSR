import { describe, expect, it } from 'vitest';
import {
  calculateBulletDsrFactor,
  calculateDebtServiceFactors,
  calculatePaymentSummary,
} from '../amortization';

describe('amortization & DSR annualization', () => {
  it('handles 0% interest equal principal & interest without NaN', () => {
    const summary = calculatePaymentSummary(
      120_000_000,
      0,
      120,
      'equal_principal_interest',
    );
    expect(summary.firstMonthPayment).toBeCloseTo(1_000_000, 4);
    expect(summary.firstYearAnnualPayment).toBeCloseTo(12_000_000, 4);
    expect(summary.firstYearInterest).toBe(0);
    expect(summary.firstYearPrincipal).toBeCloseTo(12_000_000, 4);
  });

  it('handles 0% interest equal principal accurately', () => {
    const summary = calculatePaymentSummary(
      60_000_000,
      0,
      60,
      'equal_principal',
    );
    expect(summary.firstMonthPayment).toBeCloseTo(1_000_000, 4);
    expect(summary.firstYearAnnualPayment).toBeCloseTo(12_000_000, 4);
  });

  it('computes equal principal 1st-year sum strictly higher than equal P&I at positive rate', () => {
    const epi = calculatePaymentSummary(
      300_000_000,
      4.5,
      360,
      'equal_principal_interest',
    );
    const ep = calculatePaymentSummary(300_000_000, 4.5, 360, 'equal_principal');
    expect(ep.firstYearPrincipal).toBeCloseTo(10_000_000, 2);
    expect(ep.firstYearAnnualPayment).toBeGreaterThan(epi.firstYearAnnualPayment);
  });

  it('caps annual payment to remaining months when term < 12 months', () => {
    const factor = calculateDebtServiceFactors(6, 6, 'equal_principal_interest');
    expect(factor.firstYearPrincipalFactor).toBeCloseTo(1, 5);
    expect(factor.firstYearAnnualFactor).toBeCloseTo(
      factor.firstMonthFactor * 6,
      5,
    );
  });

  it('computes bullet DSR factor as 1/years + annualRate', () => {
    const factor = calculateBulletDsrFactor(5.0, 5);
    expect(factor).toBeCloseTo(0.25, 6);
  });
});
