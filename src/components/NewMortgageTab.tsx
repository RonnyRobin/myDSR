import { formatKrw, formatKrwCompact, formatPercent } from '../engine/format';
import { PRODUCT_LABELS } from '../engine/reverseAndCompare';
import type {
  MortgageRateType,
  PlannerScenario,
  RepaymentMethod,
  ScenarioEvaluation,
} from '../engine/types';
import { STRESS_RATE_PRESETS } from '../regulations/krBankingRegulations';
import type { StressRatePresetId } from '../regulations/types';
import { NullableNumberInput, NumberInput } from './NumberInput';

interface NewMortgageTabProps {
  scenario: PlannerScenario;
  evaluation: ScenarioEvaluation;
  onChange: (updater: (prev: PlannerScenario) => PlannerScenario) => void;
}

export function NewMortgageTab({
  scenario,
  evaluation,
  onChange,
}: NewMortgageTabProps) {
  const m = scenario.newMortgage;
  const metrics = evaluation.newMortgageMetrics;
  const after = evaluation.afterRepayment;
  const preset = STRESS_RATE_PRESETS[m.stressPresetId];

  const updateMortgage = (
    updater: (prev: PlannerScenario['newMortgage']) => PlannerScenario['newMortgage'],
  ) => {
    onChange((prev) => ({
      ...prev,
      newMortgage: updater(prev.newMortgage),
    }));
  };

  return (
    <div className="panel-grid">
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">신규 주담대 상품 및 스트레스 DSR 설정</h2>
            <p className="card-desc">
              금리유형·고정기간 비중·규제단계에 따라 스트레스 가산금리가 자동 계산됩니다.
            </p>
          </div>
        </div>

        <div className="form-grid">
          <label className="field full">
            <span className="field-label">스트레스 DSR 지역·단계 프리셋</span>
            <select
              className="select"
              value={m.stressPresetId}
              onChange={(e) =>
                updateMortgage((prev) => ({
                  ...prev,
                  stressPresetId: e.target.value as StressRatePresetId,
                }))
              }
            >
              {Object.values(STRESS_RATE_PRESETS).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            <span className="field-hint">
              {preset.description} (시행일 {preset.effectiveDate}
              {preset.expirationDate ? `, 만료예정 ${preset.expirationDate}` : ''})
            </span>
          </label>

          <label className="field">
            <span className="field-label">대출 금리 유형</span>
            <select
              className="select"
              value={m.rateType}
              onChange={(e) =>
                updateMortgage((prev) => ({
                  ...prev,
                  rateType: e.target.value as MortgageRateType,
                }))
              }
            >
              {Object.entries(PRODUCT_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="field-label">상환 방식</span>
            <select
              className="select"
              value={m.repaymentMethod}
              onChange={(e) =>
                updateMortgage((prev) => ({
                  ...prev,
                  repaymentMethod: e.target.value as RepaymentMethod,
                }))
              }
            >
              <option value="equal_principal_interest">원리금균등분할상환</option>
              <option value="equal_principal">원금균등분할상환</option>
              <option value="bullet">만기일시상환</option>
            </select>
          </label>

          <NumberInput
            label="실제 약정 금리 (%)"
            value={m.actualInterestRate}
            step={0.05}
            unit="pct"
            onChange={(val) =>
              updateMortgage((prev) => ({ ...prev, actualInterestRate: val }))
            }
          />

          <NumberInput
            label="초기 고정기간 또는 변동주기 (년)"
            value={m.fixedOrResetPeriodYears}
            step={0.5}
            unit="years"
            disabled={m.rateType === 'variable' || m.rateType === 'fixed'}
            hint={
              m.rateType === 'fixed'
                ? '순수 고정금리는 전 기간 고정(0% 적용)'
                : m.rateType === 'variable'
                  ? '변동금리는 항상 100% 적용'
                  : '5년 미만이면 100% 적용'
            }
            onChange={(val) =>
              updateMortgage((prev) => ({
                ...prev,
                fixedOrResetPeriodYears: val,
              }))
            }
          />

          <NumberInput
            label="약정 대출 만기 (년)"
            value={m.contractualMaturityYears}
            min={1}
            max={50}
            step={1}
            unit="years"
            onChange={(val) =>
              updateMortgage((prev) => ({
                ...prev,
                contractualMaturityYears: Math.max(1, val),
              }))
            }
          />

          <NumberInput
            label="DSR 산정 인정 만기 (년)"
            value={m.dsrRecognizedMaturityYears}
            min={1}
            max={50}
            step={1}
            unit="years"
            hint="은행별·대책별 DSR 인정 만기(수도권 최대 30년 등)"
            onChange={(val) =>
              updateMortgage((prev) => ({
                ...prev,
                dsrRecognizedMaturityYears: Math.max(1, val),
              }))
            }
          />

          <NullableNumberInput
            label="기본 스트레스 금리 수동 지정 (%p)"
            value={m.baseStressRateOverride}
            step={0.25}
            unit="pct"
            onChange={(val) =>
              updateMortgage((prev) => ({
                ...prev,
                baseStressRateOverride: val,
              }))
            }
          />

          <NullableNumberInput
            label="단계 적용비율 수동 지정 (배수)"
            value={m.phaseMultiplierOverride}
            step={0.1}
            unit="ratio"
            hint="예: 1.0 = 100%, 0.5 = 50%"
            onChange={(val) =>
              updateMortgage((prev) => ({
                ...prev,
                phaseMultiplierOverride: val,
              }))
            }
          />

          <NullableNumberInput
            label="상품유형 적용비율 수동 지정 (배수)"
            value={m.productMultiplierOverride}
            step={0.1}
            unit="ratio"
            hint="비우면 규정 표에 따라 자동 산정"
            onChange={(val) =>
              updateMortgage((prev) => ({
                ...prev,
                productMultiplierOverride: val,
              }))
            }
          />
        </div>

        {metrics.exceedsMaxContractualMaturity && (
          <div className="notice notice-warn mt-12">
            선택하신 프리셋 권장 최대 만기({metrics.maxRecommendedMaturityYears}년)를
            초과했습니다. 수도권·규제지역은 6·27 대책에 따라 주담대 최대 만기 30년 제한 대상일 수 있습니다.
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">스트레스 DSR 계산 및 실제 상환액 분리</h2>
            <p className="card-desc">
              실제 납부할 월 원리금과 한도 산정용 스트레스 연간 원리금을 구분 표시합니다.
            </p>
          </div>
        </div>

        <div className="stat-row">
          <span>기본 스트레스 금리 × 단계 비율</span>
          <span className="stat-val">
            {formatPercent(metrics.baseStressRatePct)} ×{' '}
            {(metrics.phaseMultiplier * 100).toFixed(0)}%
          </span>
        </div>
        <div className="stat-row">
          <span>상품유형 스트레스 적용비율</span>
          <span className="stat-val">
            {(metrics.productMultiplierResolution.multiplier * 100).toFixed(0)}% (
            {metrics.productMultiplierResolution.bracketLabel})
          </span>
        </div>
        <div className="stat-row">
          <span>최종 가산 스트레스 금리</span>
          <span className="stat-val">
            +{formatPercent(metrics.appliedStressRatePct)}p
          </span>
        </div>
        <div className="stat-row">
          <span>실제 약정 금리 vs DSR 심사 금리</span>
          <span className="stat-val">
            {formatPercent(metrics.actualInterestRatePct)} vs{' '}
            {formatPercent(metrics.stressedInterestRatePct)}
          </span>
        </div>
        <div className="stat-row">
          <span>DSR 소득 기준 최대 주담대 한도</span>
          <span className="stat-val">{formatKrwCompact(after.dsrCapacity)}</span>
        </div>

        <div className="panel-grid mt-16" style={{ gap: '12px' }}>
          <div className="notice">
            <div className="notice-title">실제 납부 예상 월 원리금 (실제 금리)</div>
            <div className="notice-figure">
              목표액 기준: {formatKrw(metrics.targetActualMonthlyPayment)}
            </div>
            <div className="field-hint tabular-nums">
              최종 한도 기준(신규 주담대만):{' '}
              {formatKrw(after.finalLoanEstimate * metrics.actualMonthlyFactor)}
            </div>
          </div>

          <div className="notice">
            <div className="notice-title">DSR 심사용 연간 원리금 (스트레스 금리)</div>
            <div className="notice-figure">
              목표액 기준: {formatKrw(metrics.targetStressedAnnualDsr)}
            </div>
            <div className="field-hint tabular-nums">
              최종 한도 기준(신규 주담대만):{' '}
              {formatKrw(after.stressedAnnualAtEstimate)}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
