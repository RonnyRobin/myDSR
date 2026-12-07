import { CONSTRAINT_LABELS } from '../engine/eligibility';
import { buildCsvDocument, formatKrw } from '../engine/format';
import { createDefaultScenario } from '../engine/presets';
import {
  calculateProductComparison,
  calculateReversePlan,
} from '../engine/reverseAndCompare';
import type { PlannerScenario, ScenarioEvaluation } from '../engine/types';

export const SCENARIOS_STORAGE_KEY = 'kr_mortgage_planner_scenarios_v1';
export const THEME_STORAGE_KEY = 'kr_mortgage_planner_theme_v1';

export interface ImportScenarioResult {
  ok: true;
  scenario: PlannerScenario;
}

export interface ImportScenarioError {
  ok: false;
  error: string;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function validateScenarioPayload(
  raw: unknown,
): ImportScenarioResult | ImportScenarioError {
  if (!isObject(raw)) {
    return { ok: false, error: '유효한 JSON 객체 형식이 아닙니다.' };
  }
  if (typeof raw.name !== 'string' || raw.name.trim().length === 0) {
    return { ok: false, error: '시나리오 이름(name)이 누락되었습니다.' };
  }
  if (!isFiniteNumber(raw.annualIncome) || !isFiniteNumber(raw.spouseIncome)) {
    return {
      ok: false,
      error: '연소득(annualIncome, spouseIncome) 값이 숫자가 아닙니다.',
    };
  }
  if (!Array.isArray(raw.existingLoans)) {
    return { ok: false, error: '기존 대출 목록(existingLoans)이 배열이 아닙니다.' };
  }
  if (!isObject(raw.newMortgage) || !isFiniteNumber(raw.newMortgage.targetAmount)) {
    return { ok: false, error: '신규 주담대 설정(newMortgage)이 올바르지 않습니다.' };
  }
  if (!isObject(raw.collateral) || !isFiniteNumber(raw.collateral.purchasePrice)) {
    return { ok: false, error: '담보·LTV 설정(collateral)이 올바르지 않습니다.' };
  }

  const defaults = createDefaultScenario();
  const normalized: PlannerScenario = {
    ...defaults,
    ...(raw as Partial<PlannerScenario>),
    id:
      typeof raw.id === 'string' && raw.id.trim().length > 0
        ? raw.id
        : `imported-${Date.now()}`,
    name: raw.name.trim(),
    updatedAt: new Date().toISOString(),
    newMortgage: {
      ...defaults.newMortgage,
      ...(raw.newMortgage as Partial<PlannerScenario['newMortgage']>),
    },
    collateral: {
      ...defaults.collateral,
      ...(raw.collateral as Partial<PlannerScenario['collateral']>),
    },
    comparisonProducts: isObject(raw.comparisonProducts)
      ? {
          ...defaults.comparisonProducts,
          ...(raw.comparisonProducts as Partial<PlannerScenario['comparisonProducts']>),
        }
      : defaults.comparisonProducts,
  };

  return { ok: true, scenario: normalized };
}

export function loadSavedScenarios(storage: Storage | undefined = globalThis.localStorage): PlannerScenario[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(SCENARIOS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: PlannerScenario[] = [];
    for (const item of parsed) {
      const checked = validateScenarioPayload(item);
      if (checked.ok) {
        valid.push(checked.scenario);
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function persistScenarios(
  scenarios: PlannerScenario[],
  storage: Storage | undefined = globalThis.localStorage,
): void {
  if (!storage) return;
  storage.setItem(SCENARIOS_STORAGE_KEY, JSON.stringify(scenarios));
}

export function saveScenarioToStorage(
  scenario: PlannerScenario,
  storage: Storage | undefined = globalThis.localStorage,
): PlannerScenario[] {
  const existing = loadSavedScenarios(storage);
  const stamped: PlannerScenario = {
    ...scenario,
    updatedAt: new Date().toISOString(),
  };
  const next = [
    stamped,
    ...existing.filter((item) => item.id !== stamped.id),
  ];
  persistScenarios(next, storage);
  return next;
}

export function deleteScenarioFromStorage(
  scenarioId: string,
  storage: Storage | undefined = globalThis.localStorage,
): PlannerScenario[] {
  const next = loadSavedScenarios(storage).filter(
    (item) => item.id !== scenarioId,
  );
  persistScenarios(next, storage);
  return next;
}

export function serializeScenarioToJson(scenario: PlannerScenario): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      privacyNote: '본 파일은 사용자 브라우저 내 시뮬레이션 시나리오입니다.',
      scenario,
    },
    null,
    2,
  );
}

export function importScenarioFromJson(
  jsonText: string,
): ImportScenarioResult | ImportScenarioError {
  try {
    const parsed = JSON.parse(jsonText) as unknown;
    if (isObject(parsed) && 'scenario' in parsed) {
      return validateScenarioPayload(parsed.scenario);
    }
    return validateScenarioPayload(parsed);
  } catch {
    return {
      ok: false,
      error: 'JSON 파싱에 실패했습니다. 파일 형식을 확인해 주세요.',
    };
  }
}

export function buildEvaluationCsv(
  scenario: PlannerScenario,
  evaluation: ScenarioEvaluation,
): string {
  const after = evaluation.afterRepayment;
  const before = evaluation.beforeRepayment;
  const reverse = calculateReversePlan(scenario, evaluation);
  const products = calculateProductComparison(scenario, evaluation);

  const rows: Array<Array<string | number | boolean | null>> = [
    ['항목', '값', '비고'],
    ['시나리오 이름', scenario.name, scenario.updatedAt],
    ['합산 연소득(원)', evaluation.totalAnnualIncome, formatKrw(evaluation.totalAnnualIncome)],
    ['DSR 규제 한도(%)', evaluation.dsrCeilingPct, '은행업감독규정 기준'],
    ['목표 주담대 금액(원)', scenario.newMortgage.targetAmount, formatKrw(scenario.newMortgage.targetAmount)],
    ['최종 예상 대출 한도(상환후, 원)', after.finalLoanEstimate, formatKrw(after.finalLoanEstimate)],
    ['최종 결정 제약', CONSTRAINT_LABELS[after.primaryBindingConstraint], after.bindingConstraints.map((k) => CONSTRAINT_LABELS[k]).join(' / ')],
    ['목표 대비 자금 여유/부족(원)', after.fundingSurplusOrDeficit, formatKrw(after.fundingSurplusOrDeficit)],
    ['필요 자기자본(매매가-한도, 원)', after.requiredOwnCash, formatKrw(after.requiredOwnCash)],
    ['DSR 기반 한도(원)', after.dsrCapacity, formatKrw(after.dsrCapacity)],
    ['LTV 기반 한도(원)', after.ltvCapacity, formatKrw(after.ltvCapacity)],
    ['정책 규제 한도(원)', after.regulatoryCap ?? '미적용', evaluation.collateralResult.regulatoryCapLabel],
    ['은행 자체 한도(원)', after.bankCap ?? '미설정', ''],
    ['현재 기존대출 DSR(상환전, %)', before.currentDsrPct.toFixed(2), ''],
    ['현재 기존대출 DSR(상환후, %)', after.currentDsrPct.toFixed(2), ''],
    ['목표액 기준 예상 DSR(%)', after.projectedDsrPctAtTarget.toFixed(2), ''],
    ['한도액 기준 실제 월 상환액(원)', Math.round(after.actualMonthlyAtEstimate), formatKrw(after.actualMonthlyAtEstimate)],
    ['신규 주담대 적용 금리(%)', evaluation.newMortgageMetrics.actualInterestRatePct.toFixed(2), '실제 이자'],
    ['신규 주담대 가산 스트레스금리(%p)', evaluation.newMortgageMetrics.appliedStressRatePct.toFixed(2), evaluation.newMortgageMetrics.productMultiplierResolution.bracketLabel],
    ['신규 주담대 스트레스 금리(%)', evaluation.newMortgageMetrics.stressedInterestRatePct.toFixed(2), 'DSR 심사 금리'],
    ['역산: 최소 필요 연소득(원)', reverse.requiredAnnualIncome, formatKrw(reverse.requiredAnnualIncome)],
    ['역산: 최소 필요 담보가액(원)', reverse.minRequiredCollateralValue ?? '산정불가', reverse.collateralCrossesPolicyTierWarning ?? ''],
    [],
    ['기존 대출 내역', '유형', '유효 잔액(원)', '유효 약정한도(원)', '금리(%)', '스트레스(%p)', '연간 DSR 원리금(원)', '실제 월상환액(원)', '상환조건 반영'],
  ];

  for (const item of after.portfolio.items) {
    rows.push([
      item.loan.name,
      item.loan.type,
      item.effectiveBalance,
      item.loan.type === 'overdraft' ? item.effectiveApprovedLimit : '-',
      item.loan.interestRate,
      item.loan.existingStressRate,
      Math.round(item.annualDsrObligation),
      Math.round(item.actualMonthlyPayment),
      item.appliedPlannedRepayment ? '반영됨' : '미반영',
    ]);
  }

  rows.push([]);
  rows.push(['금리유형별 상품 비교', '실제금리(%)', '만기(년)', '적용비율', '스트레스금리(%)', 'DSR 한도(원)', '최종 한도(원)', '결정 제약', '예상 월상환(원)']);
  for (const p of products) {
    rows.push([
      p.label,
      p.actualRatePct,
      p.contractualMaturityYears,
      `${(p.productMultiplier * 100).toFixed(0)}%`,
      p.stressedRatePct.toFixed(2),
      p.dsrCapacity,
      p.finalLoanEstimate,
      CONSTRAINT_LABELS[p.bindingConstraint],
      Math.round(p.actualMonthlyAtEstimate),
    ]);
  }

  return buildCsvDocument(rows);
}

export function triggerDownload(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
