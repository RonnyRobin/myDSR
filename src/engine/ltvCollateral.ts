import {
  CAPITAL_POLICY_MORTGAGE_CAP_TIERS,
  LTV_MATRIX,
  SMALL_TENANT_TABLE,
} from '../regulations/krBankingRegulations';
import type { CollateralLtvInput, CollateralLtvResult } from './types';

export function resolvePolicyMortgageCap(params: {
  regionType: CollateralLtvInput['regionType'];
  borrowerType: CollateralLtvInput['borrowerType'];
  policyPropertyPrice: number;
  regulatoryCapOverride: number | null;
}): { cap: number | null; label: string } {
  const {
    regionType,
    borrowerType,
    policyPropertyPrice,
    regulatoryCapOverride,
  } = params;

  if (regulatoryCapOverride !== null) {
    return {
      cap: Math.max(0, regulatoryCapOverride),
      label: '수동 지정 정책 한도',
    };
  }

  if (regionType === 'non_capital') {
    return {
      cap: null,
      label: '비수도권 비규제 (10·15 가격구간 절대 한도 미적용)',
    };
  }

  if (borrowerType === 'multi_home') {
    return {
      cap: 0,
      label: '수도권·규제지역 다주택자 주택구입 주담대 금지 (0원)',
    };
  }

  const matchedTier =
    CAPITAL_POLICY_MORTGAGE_CAP_TIERS.find(
      (tier) =>
        tier.maxPropertyPriceInclusive === null ||
        policyPropertyPrice <= tier.maxPropertyPriceInclusive,
    ) ??
    CAPITAL_POLICY_MORTGAGE_CAP_TIERS[
      CAPITAL_POLICY_MORTGAGE_CAP_TIERS.length - 1
    ];

  return {
    cap: matchedTier.capAmount,
    label: matchedTier.label,
  };
}

export function calculateCollateralLtv(
  input: CollateralLtvInput,
): CollateralLtvResult {
  const purchasePrice = Math.max(0, input.purchasePrice);
  const kbMarketPrice = Math.max(0, input.kbMarketPrice);

  let recognizedCollateralValue = 0;
  if (input.bankCollateralValueOverride !== null) {
    recognizedCollateralValue = Math.max(0, input.bankCollateralValueOverride);
  } else if (purchasePrice > 0 && kbMarketPrice > 0) {
    recognizedCollateralValue = Math.min(purchasePrice, kbMarketPrice);
  } else {
    recognizedCollateralValue = Math.max(purchasePrice, kbMarketPrice);
  }

  const policyPropertyPrice =
    input.policyPropertyPriceOverride !== null
      ? Math.max(0, input.policyPropertyPriceOverride)
      : kbMarketPrice > 0
        ? kbMarketPrice
        : purchasePrice;

  const defaultLtvPct = LTV_MATRIX[input.regionType][input.borrowerType];
  const applicableLtvPct = Math.max(
    0,
    Math.min(100, input.ltvRatioOverride ?? defaultLtvPct),
  );

  const grossLtvLimit = Math.floor(
    recognizedCollateralValue * (applicableLtvPct / 100),
  );

  const roomsSubjectToDeduction = Math.max(
    0,
    Math.floor(input.roomsSubjectToDeduction),
  );
  const tenantDeposits = Math.max(0, input.tenantDeposits);
  const rawOccupiedRooms = Math.max(0, Math.floor(input.occupiedTenantRooms));

  // 기존 임차보증금이 차감되는 유임차 방 수는 방공제 중복 차감을 방지
  const effectiveOccupiedRooms =
    tenantDeposits > 0
      ? Math.min(roomsSubjectToDeduction, rawOccupiedRooms)
      : 0;
  const vacantDeductibleRooms = Math.max(
    0,
    roomsSubjectToDeduction - effectiveOccupiedRooms,
  );

  const smallTenantUnitAmount = Math.max(
    0,
    input.smallTenantAmountOverride ??
      SMALL_TENANT_TABLE[input.smallTenantRegion].priorityAmount,
  );

  const rawRoomDeduction = vacantDeductibleRooms * smallTenantUnitAmount;
  const doubleCountPreventedAmount =
    effectiveOccupiedRooms * smallTenantUnitAmount;

  let mciMcgCoverage = 0;
  if (input.mciMcgEligible && input.mciMcgType !== 'none') {
    const requestedCoverage =
      input.mciMcgConfirmedCoverage !== null
        ? Math.max(0, input.mciMcgConfirmedCoverage)
        : rawRoomDeduction;
    mciMcgCoverage = Math.min(rawRoomDeduction, requestedCoverage);
  }

  const netRoomDeduction = Math.max(0, rawRoomDeduction - mciMcgCoverage);
  const existingSeniorClaims = Math.max(0, input.existingSeniorClaims);
  const totalDeductions =
    existingSeniorClaims + tenantDeposits + netRoomDeduction;

  const ltvCapacity = Math.max(0, grossLtvLimit - totalDeductions);

  const policyCap = resolvePolicyMortgageCap({
    regionType: input.regionType,
    borrowerType: input.borrowerType,
    policyPropertyPrice,
    regulatoryCapOverride: input.regulatoryCapOverride,
  });

  const bankCap =
    input.bankSpecificCap !== null ? Math.max(0, input.bankSpecificCap) : null;

  return {
    recognizedCollateralValue,
    policyPropertyPrice,
    applicableLtvPct,
    grossLtvLimit,
    effectiveOccupiedRooms,
    vacantDeductibleRooms,
    smallTenantUnitAmount,
    rawRoomDeduction,
    mciMcgCoverage,
    netRoomDeduction,
    doubleCountPreventedAmount,
    totalDeductions,
    ltvCapacity,
    regulatoryCap: policyCap.cap,
    regulatoryCapLabel: policyCap.label,
    bankCap,
  };
}
