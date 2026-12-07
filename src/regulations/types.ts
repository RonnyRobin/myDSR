export type VerificationStatus =
  | 'verified'
  | 'temporary_extension'
  | 'unconfirmed_future'
  | 'bank_discretion';

export interface RegulationReference {
  id: string;
  title: string;
  authority: string;
  sourceUrl: string;
  effectiveDate: string;
  expirationDate: string | null;
  lastVerifiedDate: string;
  status: VerificationStatus;
  summary: string;
  caveats: string[];
}

export type RegionClassification =
  | 'regulated_capital'
  | 'non_regulated_capital'
  | 'non_capital';

export type BorrowerHousingStatus =
  | 'first_time'
  | 'homeless_or_disposal'
  | 'low_income_end_user'
  | 'multi_home';

export type SmallTenantRegion =
  | 'seoul'
  | 'overcrowded_metro'
  | 'metro_city'
  | 'other';

export type StressStage = 'stage3' | 'stage2';

export type StressRatePresetId =
  | 'capital_regulated_1015'
  | 'capital_stage3_base'
  | 'non_capital_stage2_deferral';

export interface StressPresetDefinition {
  id: StressRatePresetId;
  label: string;
  description: string;
  baseStressRatePct: number;
  phaseMultiplier: number;
  stage: StressStage;
  maxContractualMaturityYears: number;
  effectiveDate: string;
  expirationDate: string | null;
  status: VerificationStatus;
  sourceUrl: string;
}

export interface SmallTenantThreshold {
  region: SmallTenantRegion;
  label: string;
  depositCap: number;
  priorityAmount: number;
  effectiveDate: string;
}

export interface PolicyMortgageCapTier {
  maxPropertyPriceInclusive: number | null;
  capAmount: number;
  label: string;
}

export interface StressBracketRule {
  minRatioInclusive: number;
  maxRatioExclusive: number | null;
  mixedStage3: number;
  periodicStage3: number;
  mixedStage2: number;
  periodicStage2: number;
  label: string;
}
