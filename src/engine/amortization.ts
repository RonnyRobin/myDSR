import type { RepaymentMethod } from './types';

export interface DebtServiceFactorResult {
  firstMonthFactor: number;
  firstYearAnnualFactor: number;
  firstYearPrincipalFactor: number;
  firstYearInterestFactor: number;
}

export interface PaymentSummary {
  firstMonthPayment: number;
  firstYearAnnualPayment: number;
  firstYearPrincipal: number;
  firstYearInterest: number;
}

/**
 * 대출 1원당 첫 달 상환액 및 최초 1년차(12개월 또는 잔여개월) 원리금 계수를 계산합니다.
 * - 원리금균등: 0% 금리 포함, 월 상환액 * min(n, 12)
 * - 원금균등: 시행세칙 별표 18 기준 최초 1년차 실제 원금+이자 합계
 * - 만기일시: 실제 현금흐름은 이자만 발생(DSR 원금산정은 calculateBulletDsrFactor 사용)
 */
export function calculateDebtServiceFactors(
  annualRatePct: number,
  termMonths: number,
  method: RepaymentMethod,
): DebtServiceFactorResult {
  const n = Math.max(1, Math.round(termMonths));
  const k = Math.min(n, 12);
  const annualRate = Math.max(0, annualRatePct) / 100;
  const r = annualRate / 12;

  if (method === 'bullet') {
    return {
      firstMonthFactor: r,
      firstYearAnnualFactor: r * k,
      firstYearPrincipalFactor: 0,
      firstYearInterestFactor: r * k,
    };
  }

  if (method === 'equal_principal') {
    const monthlyPrincipalFactor = 1 / n;
    const firstMonthInterestFactor = r;
    // sum_{t=0}^{k-1} (1 - t/n) = k - k(k-1)/(2n)
    const sumRemainingBalanceFactor = k - (k * (k - 1)) / (2 * n);
    const firstYearPrincipalFactor = k / n;
    const firstYearInterestFactor = r * sumRemainingBalanceFactor;
    return {
      firstMonthFactor: monthlyPrincipalFactor + firstMonthInterestFactor,
      firstYearAnnualFactor: firstYearPrincipalFactor + firstYearInterestFactor,
      firstYearPrincipalFactor,
      firstYearInterestFactor,
    };
  }

  // equal_principal_interest
  if (r === 0) {
    const monthlyFactor = 1 / n;
    return {
      firstMonthFactor: monthlyFactor,
      firstYearAnnualFactor: monthlyFactor * k,
      firstYearPrincipalFactor: monthlyFactor * k,
      firstYearInterestFactor: 0,
    };
  }

  const compound = Math.pow(1 + r, n);
  const monthlyFactor = (r * compound) / (compound - 1);

  // Compute exact 1st-year principal vs interest split
  let remaining = 1;
  let firstYearInterestFactor = 0;
  let firstYearPrincipalFactor = 0;
  for (let m = 0; m < k; m += 1) {
    const interest = remaining * r;
    const principal = monthlyFactor - interest;
    firstYearInterestFactor += interest;
    firstYearPrincipalFactor += principal;
    remaining = Math.max(0, remaining - principal);
  }

  return {
    firstMonthFactor: monthlyFactor,
    firstYearAnnualFactor: monthlyFactor * k,
    firstYearPrincipalFactor,
    firstYearInterestFactor,
  };
}

/**
 * 만기일시상환 / 한도대출 등의 DSR 산정용 연간 원리금 계수:
 * (1 / 인정만기년수) + 연이자율
 */
export function calculateBulletDsrFactor(
  annualRatePct: number,
  dsrRecognizedYears: number,
): number {
  const years = Math.max(1, dsrRecognizedYears);
  const rate = Math.max(0, annualRatePct) / 100;
  return 1 / years + rate;
}

export function calculatePaymentSummary(
  principal: number,
  annualRatePct: number,
  termMonths: number,
  method: RepaymentMethod,
): PaymentSummary {
  const safePrincipal = Math.max(0, principal);
  if (safePrincipal === 0) {
    return {
      firstMonthPayment: 0,
      firstYearAnnualPayment: 0,
      firstYearPrincipal: 0,
      firstYearInterest: 0,
    };
  }
  const factors = calculateDebtServiceFactors(annualRatePct, termMonths, method);
  return {
    firstMonthPayment: safePrincipal * factors.firstMonthFactor,
    firstYearAnnualPayment: safePrincipal * factors.firstYearAnnualFactor,
    firstYearPrincipal: safePrincipal * factors.firstYearPrincipalFactor,
    firstYearInterest: safePrincipal * factors.firstYearInterestFactor,
  };
}
