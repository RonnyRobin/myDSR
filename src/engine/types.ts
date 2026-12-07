import type {
  BorrowerHousingStatus,
  RegionClassification,
  SmallTenantRegion,
  StressRatePresetId,
  StressStage,
} from '../regulations/types';

export type RepaymentMethod =
  | 'equal_principal_interest'
  | 'equal_principal'
  | 'bullet';

export type MortgageRateType = 'variable' | 'mixed' | 'periodic' | 'fixed';

export type ExistingLoanType =
  | 'mortgage'
  | 'unsecured'
  | 'overdraft'
  | 'eligible_installment_unsecured'
  | 'deposit_backed'
  | 'other_secured'
  | 'dsr_exempt';

export interface ExistingLoan {
  id: string;
  name: string;
  type: ExistingLoanType;
  balance: number;
  approvedLimit: number;
  interestRate: number;
  remainingMaturityMonths: number;
  dsrRecognizedMaturityYears: number | null;
  repaymentMethod: RepaymentMethod;
  existingStressRate: number;
  plannedCashRepayment: number;
  plannedLimitReduction: number;
  lenderRecognizesRepayment: boolean;
  manualAnnualDsrOverride: number | null;
  depositBackedCountsInterest?: boolean;
}

export interface NewMortgageInput {
  targetAmount: number;
  rateType: MortgageRateType;
  actualInterestRate: number;
  contractualMaturityYears: number;
  dsrRecognizedMaturityYears: number;
  repaymentMethod: RepaymentMethod;
  stressPresetId: StressRatePresetId;
  baseStressRateOverride: number | null;
  phaseMultiplierOverride: number | null;
  productMultiplierOverride: number | null;
  fixedOrResetPeriodYears: number;
}

export type MciMcgType = 'none' | 'mci' | 'mcg';

export interface CollateralLtvInput {
  purchasePrice: number;
  kbMarketPrice: number;
  kbValuationDate: string;
  bankCollateralValueOverride: number | null;
  policyPropertyPriceOverride: number | null;
  regionType: RegionClassification;
  borrowerType: BorrowerHousingStatus;
  ltvRatioOverride: number | null;
  existingSeniorClaims: number;
  tenantDeposits: number;
  roomsSubjectToDeduction: number;
  occupiedTenantRooms: number;
  smallTenantRegion: SmallTenantRegion;
  smallTenantAmountOverride: number | null;
  mciMcgType: MciMcgType;
  mciMcgEligible: boolean;
  mciMcgConfirmedCoverage: number | null;
  regulatoryCapOverride: number | null;
  bankSpecificCap: number | null;
}

export interface ProductComparisonItem {
  rateType: MortgageRateType;
  actualInterestRate: number;
  contractualMaturityYears: number;
  dsrRecognizedMaturityYears: number;
  fixedOrResetPeriodYears: number;
}

export interface PlannerScenario {
  id: string;
  name: string;
  updatedAt: string;
  annualIncome: number;
  spouseIncome: number;
  existingLoans: ExistingLoan[];
  newMortgage: NewMortgageInput;
  collateral: CollateralLtvInput;
  comparisonProducts: Record<MortgageRateType, ProductComparisonItem>;
  dsrCeilingOverride: number | null;
}

export interface EvaluatedExistingLoan {
  loan: ExistingLoan;
  effectiveBalance: number;
  effectiveApprovedLimit: number;
  dsrPrincipalBase: number;
  effectiveDsrRatePct: number;
  recognizedYears: number;
  annualDsrObligation: number;
  actualMonthlyPayment: number;
  dsrReliefPerWon: number;
  maxReducibleAmount: number;
  isManualOverride: boolean;
  appliedPlannedRepayment: boolean;
  overdraftCashWithoutLimitReduction: boolean;
  note: string;
}

export interface ExistingDebtPortfolioResult {
  items: EvaluatedExistingLoan[];
  totalBalance: number;
  totalApprovedOverdraftLimit: number;
  totalAnnualDsr: number;
  totalActualMonthlyPayment: number;
  unrecognizedPlannedRepaymentCount: number;
}

export interface StressMultiplierResolution {
  multiplier: number;
  ratio: number;
  bracketLabel: string;
  isOverridden: boolean;
}

export interface NewMortgageMetrics {
  presetId: StressRatePresetId;
  stage: StressStage;
  baseStressRatePct: number;
  phaseMultiplier: number;
  productMultiplierResolution: StressMultiplierResolution;
  appliedStressRatePct: number;
  stressedInterestRatePct: number;
  actualInterestRatePct: number;
  annualStressedFactor: number;
  actualMonthlyFactor: number;
  targetActualMonthlyPayment: number;
  targetStressedAnnualDsr: number;
  exceedsMaxContractualMaturity: boolean;
  maxRecommendedMaturityYears: number;
}

export interface CollateralLtvResult {
  recognizedCollateralValue: number;
  policyPropertyPrice: number;
  applicableLtvPct: number;
  grossLtvLimit: number;
  effectiveOccupiedRooms: number;
  vacantDeductibleRooms: number;
  smallTenantUnitAmount: number;
  rawRoomDeduction: number;
  mciMcgCoverage: number;
  netRoomDeduction: number;
  doubleCountPreventedAmount: number;
  totalDeductions: number;
  ltvCapacity: number;
  regulatoryCap: number | null;
  regulatoryCapLabel: string;
  bankCap: number | null;
}

export type BindingConstraintKey =
  | 'dsr'
  | 'ltv'
  | 'regulatory_cap'
  | 'bank_cap';

export interface EligibilitySnapshot {
  portfolio: ExistingDebtPortfolioResult;
  maxAnnualDsr: number;
  availableAnnualDsr: number;
  dsrCapacity: number;
  ltvCapacity: number;
  regulatoryCap: number | null;
  bankCap: number | null;
  finalLoanEstimate: number;
  bindingConstraints: BindingConstraintKey[];
  primaryBindingConstraint: BindingConstraintKey;
  currentDsrPct: number;
  projectedDsrPctAtTarget: number;
  projectedDsrPctAtEstimate: number;
  fundingSurplusOrDeficit: number;
  requiredOwnCash: number;
  actualMonthlyAtEstimate: number;
  actualMonthlyAtTarget: number;
  stressedAnnualAtEstimate: number;
  stressedAnnualAtTarget: number;
}

export interface ScenarioEvaluation {
  totalAnnualIncome: number;
  dsrCeilingPct: number;
  newMortgageMetrics: NewMortgageMetrics;
  collateralResult: CollateralLtvResult;
  beforeRepayment: EligibilitySnapshot;
  afterRepayment: EligibilitySnapshot;
}

export interface CreditReductionAction {
  loanId: string;
  loanName: string;
  loanType: ExistingLoanType;
  recommendedReduction: number;
  annualDsrSaved: number;
  newMortgageCapacityGain: number;
  requiresLimitReduction: boolean;
}

export interface ReverseCalculationResult {
  targetAmount: number;
  currentEstimate: number;
  shortfallToTarget: number;
  solvableByDebtReductionOnly: boolean;
  blockedByNonDsrCaps: BindingConstraintKey[];
  impossibilityReason: string | null;
  requiredAnnualDsrReduction: number;
  equivalentOverdraftLimitReduction: number;
  recommendedActions: CreditReductionAction[];
  unmetAnnualDsrAfterExistingLoans: number;
  minRequiredCollateralValue: number | null;
  collateralAdditionalNeeded: number | null;
  collateralCrossesPolicyTierWarning: string | null;
  requiredAnnualIncome: number;
  additionalIncomeNeeded: number;
  incomeBlockedByNonDsrWarning: string | null;
}

export interface RateScenarioRow {
  deltaPct: number;
  actualRatePct: number;
  stressedRatePct: number;
  dsrCapacity: number;
  finalLoanEstimate: number;
  bindingConstraint: BindingConstraintKey;
  actualMonthlyAtEstimate: number;
  meetsTarget: boolean;
}

export interface ProductComparisonRow {
  rateType: MortgageRateType;
  label: string;
  actualRatePct: number;
  contractualMaturityYears: number;
  dsrRecognizedMaturityYears: number;
  fixedOrResetPeriodYears: number;
  productMultiplier: number;
  appliedStressRatePct: number;
  stressedRatePct: number;
  dsrCapacity: number;
  finalLoanEstimate: number;
  bindingConstraint: BindingConstraintKey;
  actualMonthlyAtEstimate: number;
  stressedAnnualAtEstimate: number;
}
