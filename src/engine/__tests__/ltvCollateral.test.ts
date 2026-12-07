import { describe, expect, it } from 'vitest';
import { calculateCollateralLtv } from '../ltvCollateral';
import { createDefaultScenario } from '../presets';
import { SMALL_TENANT_TABLE } from '../../regulations/krBankingRegulations';

describe('LTV, collateral deductions, MCI/MCG, and policy cap boundaries', () => {
  it('prevents double-counting between tenant deposits and occupied rooms', () => {
    const base = createDefaultScenario().collateral;
    const res = calculateCollateralLtv({
      ...base,
      purchasePrice: 1_000_000_000,
      kbMarketPrice: 1_000_000_000,
      regionType: 'non_regulated_capital',
      borrowerType: 'homeless_or_disposal', // 70% LTV => 700M
      existingSeniorClaims: 0,
      tenantDeposits: 100_000_000,
      roomsSubjectToDeduction: 3,
      occupiedTenantRooms: 1,
      smallTenantRegion: 'seoul', // 55M per room
      mciMcgType: 'none',
      mciMcgEligible: false,
    });

    expect(res.effectiveOccupiedRooms).toBe(1);
    expect(res.vacantDeductibleRooms).toBe(2);
    expect(res.doubleCountPreventedAmount).toBe(55_000_000);
    expect(res.rawRoomDeduction).toBe(110_000_000);
    // 700M - 100M (tenant deposit) - 110M (2 vacant rooms) = 490M
    expect(res.ltvCapacity).toBe(490_000_000);
  });

  it('applies all 4 Enforcement Decree Art. 10 small-tenant regions and MCI/MCG coverage clamping', () => {
    expect(SMALL_TENANT_TABLE.seoul.priorityAmount).toBe(55_000_000);
    expect(SMALL_TENANT_TABLE.overcrowded_metro.priorityAmount).toBe(48_000_000);
    expect(SMALL_TENANT_TABLE.metro_city.priorityAmount).toBe(28_000_000);
    expect(SMALL_TENANT_TABLE.other.priorityAmount).toBe(25_000_000);

    const base = createDefaultScenario().collateral;
    const partialCoverage = calculateCollateralLtv({
      ...base,
      purchasePrice: 1_000_000_000,
      kbMarketPrice: 1_000_000_000,
      regionType: 'non_regulated_capital',
      borrowerType: 'homeless_or_disposal',
      tenantDeposits: 0,
      roomsSubjectToDeduction: 2,
      occupiedTenantRooms: 0,
      smallTenantRegion: 'seoul', // raw room deduction = 110M
      mciMcgType: 'mcg',
      mciMcgEligible: true,
      mciMcgConfirmedCoverage: 55_000_000,
    });
    expect(partialCoverage.mciMcgCoverage).toBe(55_000_000);
    expect(partialCoverage.netRoomDeduction).toBe(55_000_000);
    expect(partialCoverage.ltvCapacity).toBe(645_000_000);
  });

  it('enforces exact 10.15 property-price policy cap boundaries (15억 / 25억) and multi-home 0', () => {
    const base = createDefaultScenario().collateral;

    const at15 = calculateCollateralLtv({
      ...base,
      purchasePrice: 1_500_000_000,
      kbMarketPrice: 1_500_000_000,
      regionType: 'regulated_capital',
      borrowerType: 'homeless_or_disposal',
    });
    expect(at15.regulatoryCap).toBe(600_000_000);

    const over15 = calculateCollateralLtv({
      ...base,
      purchasePrice: 1_500_000_001,
      kbMarketPrice: 1_500_000_001,
      regionType: 'regulated_capital',
      borrowerType: 'homeless_or_disposal',
    });
    expect(over15.regulatoryCap).toBe(400_000_000);

    const at25 = calculateCollateralLtv({
      ...base,
      purchasePrice: 2_500_000_000,
      kbMarketPrice: 2_500_000_000,
      regionType: 'regulated_capital',
      borrowerType: 'homeless_or_disposal',
    });
    expect(at25.regulatoryCap).toBe(400_000_000);

    const over25 = calculateCollateralLtv({
      ...base,
      purchasePrice: 2_500_000_001,
      kbMarketPrice: 2_500_000_001,
      regionType: 'regulated_capital',
      borrowerType: 'homeless_or_disposal',
    });
    expect(over25.regulatoryCap).toBe(200_000_000);

    const multiHome = calculateCollateralLtv({
      ...base,
      purchasePrice: 1_000_000_000,
      kbMarketPrice: 1_000_000_000,
      regionType: 'non_regulated_capital',
      borrowerType: 'multi_home',
    });
    expect(multiHome.applicableLtvPct).toBe(0);
    expect(multiHome.regulatoryCap).toBe(0);

    const nonCapital = calculateCollateralLtv({
      ...base,
      purchasePrice: 1_800_000_000,
      kbMarketPrice: 1_800_000_000,
      regionType: 'non_capital',
      borrowerType: 'homeless_or_disposal',
    });
    expect(nonCapital.regulatoryCap).toBeNull();
  });
});
