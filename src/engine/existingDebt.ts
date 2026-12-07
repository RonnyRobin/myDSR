import { DSR_RECOGNITION_RULES } from '../regulations/krBankingRegulations';
import { calculateBulletDsrFactor, calculateDebtServiceFactors } from './amortization';
import type {
  EvaluatedExistingLoan,
  ExistingDebtPortfolioResult,
  ExistingLoan,
} from './types';

function computeRecognizedYears(loan: ExistingLoan): number {
  if (
    loan.dsrRecognizedMaturityYears !== null &&
    loan.dsrRecognizedMaturityYears > 0
  ) {
    return loan.dsrRecognizedMaturityYears;
  }

  const remainingYears = Math.max(1, loan.remainingMaturityMonths / 12);

  switch (loan.type) {
    case 'overdraft':
      return DSR_RECOGNITION_RULES.overdraftYears;
    case 'unsecured':
      return DSR_RECOGNITION_RULES.unsecuredBulletOrShortTermYears;
    case 'eligible_installment_unsecured':
      return Math.min(
        DSR_RECOGNITION_RULES.eligibleInstallmentMaxYears,
        remainingYears,
      );
    case 'other_secured':
      return loan.repaymentMethod === 'bullet'
        ? DSR_RECOGNITION_RULES.otherSecuredDefaultYears
        : remainingYears;
    case 'mortgage':
      return remainingYears;
    case 'deposit_backed':
    case 'dsr_exempt':
      return remainingYears;
  }
}

export function evaluateExistingLoan(
  loan: ExistingLoan,
  applyPlannedRepayments: boolean,
): EvaluatedExistingLoan {
  const recognized = applyPlannedRepayments && loan.lenderRecognizesRepayment;
  const cashRepay = recognized ? Math.max(0, loan.plannedCashRepayment) : 0;
  const limitReduce = recognized ? Math.max(0, loan.plannedLimitReduction) : 0;

  const rawBalance = Math.max(0, loan.balance);
  const rawLimit = Math.max(rawBalance, loan.approvedLimit);

  let effectiveBalance = Math.max(0, rawBalance - cashRepay);
  let effectiveApprovedLimit = 0;

  if (loan.type === 'overdraft') {
    effectiveApprovedLimit = Math.max(0, rawLimit - limitReduce);
    // 약정 한도 감액 시 사용 잔액도 감액된 한도 이내로 줄어드는 것으로 반영
    effectiveBalance = Math.min(effectiveBalance, effectiveApprovedLimit);
  }

  const dsrPrincipalBase =
    loan.type === 'overdraft' ? effectiveApprovedLimit : effectiveBalance;

  const actualRatePct = Math.max(0, loan.interestRate);
  const effectiveDsrRatePct = actualRatePct + Math.max(0, loan.existingStressRate);
  const recognizedYears = computeRecognizedYears(loan);
  const remainingMonths = Math.max(1, Math.round(loan.remainingMaturityMonths));

  const actualFactors = calculateDebtServiceFactors(
    actualRatePct,
    remainingMonths,
    loan.type === 'overdraft' ? 'bullet' : loan.repaymentMethod,
  );
  const actualMonthlyPayment =
    effectiveBalance * actualFactors.firstMonthFactor;

  let annualFactorForDsr = 0;
  let note = '';

  if (loan.type === 'dsr_exempt') {
    annualFactorForDsr = 0;
    note = 'DSR 제외 확인 대출 (원리금 미산입, 실제 월 이자/상환액만 현금흐름 반영)';
  } else if (loan.type === 'deposit_backed') {
    const countsInterest =
      loan.depositBackedCountsInterest ??
      DSR_RECOGNITION_RULES.depositBackedInterestCountedDefault;
    annualFactorForDsr = countsInterest ? effectiveDsrRatePct / 100 : 0;
    note = countsInterest
      ? '시행세칙 별표 18 기준 원금 제외·연간 이자만 반영'
      : '이자 포함 미적용 설정 (은행별 전액 제외 확인 시)';
  } else if (loan.type === 'overdraft') {
    annualFactorForDsr = calculateBulletDsrFactor(
      effectiveDsrRatePct,
      recognizedYears,
    );
    note = `사용잔액이 아닌 약정 한도 기준 ${recognizedYears}년 분할상환 환산`;
  } else if (loan.type === 'unsecured') {
    if (loan.repaymentMethod === 'bullet') {
      annualFactorForDsr = calculateBulletDsrFactor(
        effectiveDsrRatePct,
        recognizedYears,
      );
      note = `일반 신용대출 ${recognizedYears}년 분할상환 환산`;
    } else {
      const termMonthsForDsr =
        loan.dsrRecognizedMaturityYears !== null
          ? Math.round(recognizedYears * 12)
          : Math.max(
              remainingMonths,
              DSR_RECOGNITION_RULES.unsecuredBulletOrShortTermYears * 12,
            );
      annualFactorForDsr = calculateDebtServiceFactors(
        effectiveDsrRatePct,
        termMonthsForDsr,
        loan.repaymentMethod,
      ).firstYearAnnualFactor;
      note = `신용대출(${(termMonthsForDsr / 12).toFixed(1)}년 기준) 분할상환`;
    }
  } else if (loan.type === 'eligible_installment_unsecured') {
    const recognizedMonths = Math.max(1, Math.round(recognizedYears * 12));
    annualFactorForDsr = calculateDebtServiceFactors(
      effectiveDsrRatePct,
      recognizedMonths,
      loan.repaymentMethod === 'bullet'
        ? 'equal_principal_interest'
        : loan.repaymentMethod,
    ).firstYearAnnualFactor;
    note = `분할상환 신용대출 요건 충족 (${recognizedYears.toFixed(1)}년, 최장 10년)`;
  } else if (loan.type === 'other_secured') {
    if (loan.repaymentMethod === 'bullet') {
      annualFactorForDsr = calculateBulletDsrFactor(
        effectiveDsrRatePct,
        recognizedYears,
      );
      note = `기타담보대출 일시상환 ${recognizedYears}년 환산`;
    } else {
      annualFactorForDsr = calculateDebtServiceFactors(
        effectiveDsrRatePct,
        Math.max(1, Math.round(recognizedYears * 12)),
        loan.repaymentMethod,
      ).firstYearAnnualFactor;
      note = `기타담보대출 분할상환 (${recognizedYears.toFixed(1)}년)`;
    }
  } else {
    // mortgage
    if (loan.repaymentMethod === 'bullet') {
      annualFactorForDsr = calculateBulletDsrFactor(
        effectiveDsrRatePct,
        recognizedYears,
      );
      note = `기존 주담대 일시상환 (${recognizedYears.toFixed(1)}년)`;
    } else {
      annualFactorForDsr = calculateDebtServiceFactors(
        effectiveDsrRatePct,
        Math.max(1, Math.round(recognizedYears * 12)),
        loan.repaymentMethod,
      ).firstYearAnnualFactor;
      note = `기존 주담대 분할상환 (${recognizedYears.toFixed(1)}년)`;
    }
  }

  const isManualOverride =
    loan.manualAnnualDsrOverride !== null && loan.manualAnnualDsrOverride >= 0;
  // 수동 입력값은 상환 전 원금 기준이므로, 인정된 상환이 있으면 남은 원금 비율만큼 줄인다
  const originalPrincipalBase = loan.type === 'overdraft' ? rawLimit : rawBalance;
  const manualFactorPerWon =
    isManualOverride && originalPrincipalBase > 0
      ? (loan.manualAnnualDsrOverride as number) / originalPrincipalBase
      : null;
  const manualScaledByRepayment =
    manualFactorPerWon !== null && dsrPrincipalBase < originalPrincipalBase;
  const computedAnnualDsr = dsrPrincipalBase * annualFactorForDsr;
  const annualDsrObligation = !isManualOverride
    ? computedAnnualDsr
    : manualScaledByRepayment
      ? ((loan.manualAnnualDsrOverride as number) * dsrPrincipalBase) /
        originalPrincipalBase
      : (loan.manualAnnualDsrOverride as number);

  const maxReducibleAmount =
    loan.type === 'overdraft' ? effectiveApprovedLimit : effectiveBalance;

  const dsrReliefPerWon = manualFactorPerWon ?? annualFactorForDsr;

  const overdraftCashWithoutLimitReduction =
    loan.type === 'overdraft' &&
    loan.plannedCashRepayment > 0 &&
    loan.plannedLimitReduction === 0;

  return {
    loan,
    effectiveBalance,
    effectiveApprovedLimit,
    dsrPrincipalBase,
    effectiveDsrRatePct,
    recognizedYears,
    annualDsrObligation,
    actualMonthlyPayment,
    dsrReliefPerWon,
    maxReducibleAmount,
    isManualOverride,
    appliedPlannedRepayment:
      recognized && (cashRepay > 0 || limitReduce > 0),
    overdraftCashWithoutLimitReduction,
    note: manualScaledByRepayment
      ? '수동 입력 연간 원리금을 상환 후 남은 원금 비율로 환산'
      : isManualOverride
        ? '수동 확인 연간 원리금 직접 입력값 적용'
        : note,
  };
}

export function evaluateExistingDebtPortfolio(
  loans: ExistingLoan[],
  applyPlannedRepayments: boolean,
): ExistingDebtPortfolioResult {
  const items = loans.map((loan) =>
    evaluateExistingLoan(loan, applyPlannedRepayments),
  );

  let totalBalance = 0;
  let totalApprovedOverdraftLimit = 0;
  let totalAnnualDsr = 0;
  let totalActualMonthlyPayment = 0;
  let unrecognizedPlannedRepaymentCount = 0;

  for (const item of items) {
    totalBalance += item.effectiveBalance;
    if (item.loan.type === 'overdraft') {
      totalApprovedOverdraftLimit += item.effectiveApprovedLimit;
    }
    totalAnnualDsr += item.annualDsrObligation;
    totalActualMonthlyPayment += item.actualMonthlyPayment;
    if (
      !item.loan.lenderRecognizesRepayment &&
      (item.loan.plannedCashRepayment > 0 || item.loan.plannedLimitReduction > 0)
    ) {
      unrecognizedPlannedRepaymentCount += 1;
    }
  }

  return {
    items,
    totalBalance,
    totalApprovedOverdraftLimit,
    totalAnnualDsr,
    totalActualMonthlyPayment,
    unrecognizedPlannedRepaymentCount,
  };
}
