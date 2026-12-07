import type {
  BorrowerHousingStatus,
  PolicyMortgageCapTier,
  RegionClassification,
  RegulationReference,
  SmallTenantRegion,
  SmallTenantThreshold,
  StressBracketRule,
  StressPresetDefinition,
  StressRatePresetId,
} from './types';

export const REGULATIONS_LAST_VERIFIED_DATE = '2026-12-07';

/**
 * 시중은행 가계대출 차주별 DSR 규제 한도 (은행업감독규정 별표 6)
 * 주의: 보험업권(보험업감독규정, 50%)과 달리 시중은행은 40%가 기준입니다.
 */
export const BANKING_DSR_CEILING_PCT = 40;

/**
 * 은행업감독업무시행세칙 별표 18 가계대출 종류별 기본 산정만기(년) 및 원칙
 */
export const DSR_RECOGNITION_RULES = {
  unsecuredBulletOrShortTermYears: 5,
  overdraftYears: 5,
  eligibleInstallmentMaxYears: 10,
  otherSecuredDefaultYears: 8,
  depositBackedPrincipalCounted: false,
  depositBackedInterestCountedDefault: true,
} as const;

export const STRESS_DENOMINATOR_CAP_YEARS = 30;
export const STRESS_MIN_FIXED_YEARS_FOR_DISCOUNT = 5;

export const STRESS_RATE_PRESETS: Record<StressRatePresetId, StressPresetDefinition> = {
  capital_regulated_1015: {
    id: 'capital_regulated_1015',
    label: '수도권·규제지역 (10·15 대책 3.0% 하한)',
    description:
      '2025-10-16 시행 주택시장 안정화 대책에 따른 수도권·규제지역 주담대 스트레스 금리 3.0% 하한 및 3단계 비율 적용',
    baseStressRatePct: 3.0,
    phaseMultiplier: 1.0,
    stage: 'stage3',
    maxContractualMaturityYears: 30,
    effectiveDate: '2025-10-16',
    expirationDate: null,
    status: 'verified',
    sourceUrl: 'https://www.fsc.go.kr',
  },
  capital_stage3_base: {
    id: 'capital_stage3_base',
    label: '수도권 3단계 기본 (1.5% 기준)',
    description:
      '2025-07-01 시행 3단계 스트레스 DSR 기본 금리(1.50%) 및 100% 단계 비율 적용(비교·시뮬레이션용)',
    baseStressRatePct: 1.5,
    phaseMultiplier: 1.0,
    stage: 'stage3',
    maxContractualMaturityYears: 30,
    effectiveDate: '2025-07-01',
    expirationDate: null,
    status: 'verified',
    sourceUrl: 'https://www.fsc.go.kr',
  },
  non_capital_stage2_deferral: {
    id: 'non_capital_stage2_deferral',
    label: '비수도권(지방) 2단계 유예 (실효 0.75%)',
    description:
      '지방 주담대 3단계 적용 유예 조치로 기본 1.50% × 2단계 비율 50%(실효 0.75%) 적용 (2026-12-31까지 연장)',
    baseStressRatePct: 1.5,
    phaseMultiplier: 0.5,
    stage: 'stage2',
    maxContractualMaturityYears: 40,
    effectiveDate: '2025-07-01',
    expirationDate: '2026-12-31',
    status: 'temporary_extension',
    sourceUrl: 'https://www.fsc.go.kr',
  },
};

/**
 * 3단계·2단계 스트레스 DSR 혼합형·주기형 적용비율 표
 * 고정기간/금리변동주기 5년 미만이면 100% 적용. 5년 이상이면 min(대출만기, 30년) 대비 비중으로 구간 결정.
 */
export const STRESS_PRODUCT_BRACKETS: StressBracketRule[] = [
  {
    minRatioInclusive: 0,
    maxRatioExclusive: 0.3,
    mixedStage3: 0.8,
    periodicStage3: 0.4,
    mixedStage2: 0.6,
    periodicStage2: 0.3,
    label: '5년 이상 ~ 만기의 30% 미만 (30년 기준 5~9년)',
  },
  {
    minRatioInclusive: 0.3,
    maxRatioExclusive: 0.5,
    mixedStage3: 0.6,
    periodicStage3: 0.3,
    mixedStage2: 0.4,
    periodicStage2: 0.2,
    label: '만기의 30% 이상 ~ 50% 미만 (30년 기준 9~15년)',
  },
  {
    minRatioInclusive: 0.5,
    maxRatioExclusive: 0.7,
    mixedStage3: 0.4,
    periodicStage3: 0.2,
    mixedStage2: 0.2,
    periodicStage2: 0.1,
    label: '만기의 50% 이상 ~ 70% 미만 (30년 기준 15~21년)',
  },
  {
    minRatioInclusive: 0.7,
    maxRatioExclusive: null,
    mixedStage3: 0.0,
    periodicStage3: 0.0,
    mixedStage2: 0.0,
    periodicStage2: 0.0,
    label: '만기의 70% 이상 (30년 기준 21년 이상, 미적용)',
  },
];

/**
 * 주택임대차보호법 시행령 제10조 소액임차인 최우선변제금 (2023-02-21 시행 기준)
 */
export const SMALL_TENANT_TABLE: Record<SmallTenantRegion, SmallTenantThreshold> = {
  seoul: {
    region: 'seoul',
    label: '서울특별시',
    depositCap: 165_000_000,
    priorityAmount: 55_000_000,
    effectiveDate: '2023-02-21',
  },
  overcrowded_metro: {
    region: 'overcrowded_metro',
    label: '과밀억제권역(서울 제외)·세종·용인·화성·김포',
    depositCap: 145_000_000,
    priorityAmount: 48_000_000,
    effectiveDate: '2023-02-21',
  },
  metro_city: {
    region: 'metro_city',
    label: '광역시(군·과밀 제외)·안산·광주(경기)·파주·이천·평택',
    depositCap: 85_000_000,
    priorityAmount: 28_000_000,
    effectiveDate: '2023-02-21',
  },
  other: {
    region: 'other',
    label: '그 밖의 지역',
    depositCap: 75_000_000,
    priorityAmount: 25_000_000,
    effectiveDate: '2023-02-21',
  },
};

/**
 * 지역 및 차주 유형별 기본 LTV 상한(%)
 */
export const LTV_MATRIX: Record<
  RegionClassification,
  Record<BorrowerHousingStatus, number>
> = {
  regulated_capital: {
    first_time: 70,
    homeless_or_disposal: 40,
    low_income_end_user: 60,
    multi_home: 0,
  },
  non_regulated_capital: {
    first_time: 70,
    homeless_or_disposal: 70,
    low_income_end_user: 70,
    multi_home: 0,
  },
  non_capital: {
    first_time: 80,
    homeless_or_disposal: 70,
    low_income_end_user: 70,
    multi_home: 60,
  },
};

/**
 * 수도권·규제지역 주택가격(시가) 구간별 주택구입목적 주담대 절대 한도 (10·15 대책, 2025-10-16 시행)
 */
export const CAPITAL_POLICY_MORTGAGE_CAP_TIERS: PolicyMortgageCapTier[] = [
  {
    maxPropertyPriceInclusive: 1_500_000_000,
    capAmount: 600_000_000,
    label: '시가 15억 원 이하 (최대 6억 원)',
  },
  {
    maxPropertyPriceInclusive: 2_500_000_000,
    capAmount: 400_000_000,
    label: '시가 15억 원 초과 ~ 25억 원 이하 (최대 4억 원)',
  },
  {
    maxPropertyPriceInclusive: null,
    capAmount: 200_000_000,
    label: '시가 25억 원 초과 (최대 2억 원)',
  },
];

export const REGION_LABELS: Record<RegionClassification, string> = {
  regulated_capital: '수도권 규제지역 (투기과열·조정대상)',
  non_regulated_capital: '수도권 비규제지역',
  non_capital: '비수도권(지방) 비규제지역',
};

export const BORROWER_STATUS_LABELS: Record<BorrowerHousingStatus, string> = {
  first_time: '생애최초 주택구입자',
  homeless_or_disposal: '무주택자·1주택 처분조건부',
  low_income_end_user: '서민·실수요자 (요건 충족 시)',
  multi_home: '다주택자 (2주택 이상)',
};

export const REGULATION_REFERENCES: RegulationReference[] = [
  {
    id: 'banking-dsr-cap',
    title: '은행업감독규정 별표 6 (시중은행 차주별 DSR 40% 한도)',
    authority: '금융위원회',
    sourceUrl: 'https://www.law.go.kr/행정규칙/은행업감독규정',
    effectiveDate: '2021-07-01',
    expirationDate: null,
    lastVerifiedDate: REGULATIONS_LAST_VERIFIED_DATE,
    status: 'verified',
    summary:
      '은행권 가계대출 차주 단위 DSR 규제한도는 40%입니다(보험·제2금융권 50%와 다름). 본 시뮬레이터는 보험업권 기준이 아닌 시중은행 기준(40%)을 기본값으로 사용합니다.',
    caveats: [
      '요청 컨텍스트에 언급된 첨부 보험업권 규제 PDF는 작업폴더에 존재하지 않았으며, 은행권 산정에는 보험업권 50% 기준을 사용하지 않고 은행업감독규정 40%를 적용합니다.',
      '총대출액 1억 원 이하 등 일부 차주·정책대출은 은행권 DSR 예외가 적용될 수 있습니다.',
    ],
  },
  {
    id: 'banking-dsr-schedule18',
    title: '은행업감독업무시행세칙 별표 18 (대출유형별 DSR 원리금 산정방식)',
    authority: '금융감독원',
    sourceUrl: 'https://www.law.go.kr/행정규칙/은행업감독업무시행세칙',
    effectiveDate: '2022-01-01',
    expirationDate: null,
    lastVerifiedDate: REGULATIONS_LAST_VERIFIED_DATE,
    status: 'verified',
    summary:
      '마이너스통장(한도대출)은 사용잔액이 아닌 약정 한도금액 기준 5년 분할상환(원금/5 + 한도×금리), 일시상환 일반 신용대출은 잔액 기준 5년, 요건 충족 분할상환 신용대출은 최장 10년 실제 약정만기, 기타 담보대출은 8년 안분, 원금균등 분할상환 주담대는 최초 1년차 실제 원금+이자 합계를 반영합니다.',
    caveats: [
      '예·적금담보대출은 별표 18 표3상 원금은 불포함이며 연간 이자만 반영하도록 기본 설정했으나, 규정 별표 6 및 은행별 심사에서 전액 제외 처리하는 경우가 있어 토글 및 수동 덮어쓰기를 제공합니다.',
      '신용대출 분할상환 10년 인정은 거치기간 없음·정기분할상환 요건 충족 시에만 은행이 인정합니다.',
    ],
  },
  {
    id: 'stress-dsr-stage3',
    title: '금융위원회 3단계 스트레스 DSR 시행방안 및 지방 2단계 유예 연장',
    authority: '금융위원회',
    sourceUrl: 'https://www.fsc.go.kr',
    effectiveDate: '2025-07-01',
    expirationDate: '2026-12-31',
    lastVerifiedDate: REGULATIONS_LAST_VERIFIED_DATE,
    status: 'temporary_extension',
    summary:
      '2025-07-01 전 금융권 3단계 스트레스 DSR이 시행되었으며, 변동형 100%, 혼합형 80/60/40/0%, 주기형 40/30/20/0% 적용비율을 사용합니다. 비수도권(지방) 주담대는 2단계 유예(기본 1.5% × 50% = 0.75%, 혼합 60/40/20/0%, 주기 30/20/10/0%)가 2026-12-31까지 연장되어 있습니다.',
    caveats: [
      '비수도권 지방 주담대 2단계 유예의 2027-01-01 이후 추가 연장 또는 3단계 전환 여부는 2026-12-07 기준 미확정(unconfirmed_future)입니다.',
      '대출만기 30년 초과 시 고정기간 비중 분모를 30년으로 상한 설정하는 관행은 은행별·세부 지침에 따라 차이가 있을 수 있어 수동 덮어쓰기를 지원합니다.',
    ],
  },
  {
    id: 'household-debt-measures-2025',
    title: '6·27 가계부채 관리 강화 방안 및 10·15 주택시장 안정화 대책',
    authority: '금융위원회·관계부처 합동',
    sourceUrl: 'https://www.fsc.go.kr',
    effectiveDate: '2025-10-16',
    expirationDate: null,
    lastVerifiedDate: REGULATIONS_LAST_VERIFIED_DATE,
    status: 'verified',
    summary:
      '수도권·규제지역 주담대 최대 만기 30년 제한(6·27), 다주택자 수도권 주택구입 주담대 금지(LTV 0%), 수도권·규제지역 시가 구간별 주담대 한도(15억 이하 6억 / 15~25억 이하 4억 / 25억 초과 2억) 및 스트레스 금리 3.0% 하한(10·15)을 반영합니다.',
    caveats: [
      '1주택자의 수도권·규제지역 전세대출 이자상환분 DSR 반영 예외, 규제지역 6개월 이내 전입 의무, 처분조건부 기한, 서민·실수요자 소득·주택가격 요건은 본 수치 엔진 외 추가 심사 대상입니다.',
      '중도금 대출은 가격별 한도 예외이나 잔금대출 전환 시 정책 한도가 적용됩니다.',
    ],
  },
  {
    id: 'small-tenant-priority-2023',
    title: '주택임대차보호법 시행령 제10조 (소액임차인 최우선변제금)',
    authority: '법무부',
    sourceUrl: 'https://www.law.go.kr/법령/주택임대차보호법시행령',
    effectiveDate: '2023-02-21',
    expirationDate: null,
    lastVerifiedDate: REGULATIONS_LAST_VERIFIED_DATE,
    status: 'verified',
    summary:
      '서울 5,500만 원(보증금 1.65억 이하), 과밀억제권역 등 4,800만 원(1.45억 이하), 광역시 등 2,800만 원(8,500만 이하), 기타 지역 2,500만 원(7,500만 이하) 기준을 방공제 기본값으로 사용합니다.',
    caveats: [
      '실제 등기부상 선순위 근저당권 설정일이 2023-02-21 이전인 경우 과거 시행령 금액이 적용될 수 있으며, 수동 단가 덮어쓰기로 조정 가능합니다.',
      'MCI(서울보증보험)/MCG(주택금융공사) 보증 가입 여부·보증 한도는 은행 내부 심사 및 차주 신용·주택유형에 따라 거절될 수 있습니다.',
    ],
  },
  {
    id: 'bank-discretion-items',
    title: '은행별 내규·MCI/MCG 및 심사 재량 항목',
    authority: '취급 시중은행',
    sourceUrl: 'https://www.fss.or.kr',
    effectiveDate: '2025-10-16',
    expirationDate: null,
    lastVerifiedDate: REGULATIONS_LAST_VERIFIED_DATE,
    status: 'bank_discretion',
    summary:
      '은행 인정 담보가액(KB시세 하한/일반평균가 vs 매매가), 은행 자체 여신한도, 기존 대출 스트레스 금리 가산 수준, 상환예정 조건부 DSR 차감 인정 여부는 취급 은행 확인이 필요합니다.',
    caveats: [
      '상환예정 금액은 사용자가 "은행 상환조건 인정 확인"을 체크한 경우에만 최종 한도에 반영됩니다.',
      '본 계산 결과는 사전 자금 시뮬레이션이며 어떠한 대출 승인을 보장하지 않습니다.',
    ],
  },
];
