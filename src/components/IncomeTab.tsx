import { formatKrw, formatKrwCompact, formatPercent } from '../engine/format';
import type { PlannerScenario, ScenarioEvaluation } from '../engine/types';
import { NumberInput } from './NumberInput';

interface IncomeTabProps {
  scenario: PlannerScenario;
  evaluation: ScenarioEvaluation;
  onChange: (updater: (prev: PlannerScenario) => PlannerScenario) => void;
}

export function IncomeTab({ scenario, evaluation, onChange }: IncomeTabProps) {
  const after = evaluation.afterRepayment;

  return (
    <div className="panel-grid">
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">차주 소득 및 목표 대출 금액</h2>
            <p className="card-desc">
              은행권 증빙 연소득(근로·사업·연금소득 합산) 기준으로 DSR 분모가 결정됩니다.
            </p>
          </div>
        </div>

        <div className="form-grid">
          <NumberInput
            label="본인 연소득 (세전 증빙)"
            value={scenario.annualIncome}
            step={1_000_000}
            onChange={(val) =>
              onChange((prev) => ({ ...prev, annualIncome: val }))
            }
          />
          <NumberInput
            label="배우자 합산 연소득"
            value={scenario.spouseIncome}
            step={1_000_000}
            hint="합산 시 배우자 부채도 함께 심사될 수 있음"
            onChange={(val) =>
              onChange((prev) => ({ ...prev, spouseIncome: val }))
            }
          />
          <NumberInput
            label="목표 주담대 신청 금액"
            value={scenario.newMortgage.targetAmount}
            step={10_000_000}
            fullWidth
            onChange={(val) =>
              onChange((prev) => ({
                ...prev,
                newMortgage: { ...prev.newMortgage, targetAmount: val },
              }))
            }
          />
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">소득 기준 DSR 여력 요약</h2>
            <p className="card-desc">
              시중은행 DSR 규제 상한 {evaluation.dsrCeilingPct}% 적용 기준
            </p>
          </div>
        </div>

        <div className="stat-row">
          <span>합산 인정 연소득</span>
          <span className="stat-val">{formatKrw(evaluation.totalAnnualIncome)}</span>
        </div>
        <div className="stat-row">
          <span>연간 총 DSR 허용 원리금 ({evaluation.dsrCeilingPct}%)</span>
          <span className="stat-val">{formatKrw(after.maxAnnualDsr)}</span>
        </div>
        <div className="stat-row">
          <span>기존 대출 연간 DSR 차감분 (상환 반영 후)</span>
          <span className="stat-val">{formatKrw(after.portfolio.totalAnnualDsr)}</span>
        </div>
        <div className="stat-row">
          <span>신규 주담대 가용 연간 원리금</span>
          <span className="stat-val" style={{ color: 'var(--status-ok)' }}>
            {formatKrw(after.availableAnnualDsr)}
          </span>
        </div>
        <div className="stat-row">
          <span>목표 금액 신청 시 예상 DSR</span>
          <span className="stat-val">
            {formatPercent(after.projectedDsrPctAtTarget)}
          </span>
        </div>
        <div className="stat-row">
          <span>필요 자기자본 (매매가 − 최종 예상 한도)</span>
          <span className="stat-val">{formatKrwCompact(after.requiredOwnCash)}</span>
        </div>
      </section>
    </div>
  );
}
