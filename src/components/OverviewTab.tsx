import { formatKrwCompact, formatPercent } from '../engine/format';
import { calculateReversePlan } from '../engine/reverseAndCompare';
import type {
  BindingConstraintKey,
  PlannerScenario,
  ScenarioEvaluation,
} from '../engine/types';

interface OverviewTabProps {
  scenario: PlannerScenario;
  evaluation: ScenarioEvaluation;
  onNavigateTab: (tabId: string) => void;
}

export function OverviewTab({
  scenario,
  evaluation,
  onNavigateTab,
}: OverviewTabProps) {
  const before = evaluation.beforeRepayment;
  const after = evaluation.afterRepayment;
  const reverse = calculateReversePlan(scenario, evaluation);

  const capRows: Array<{
    key: BindingConstraintKey;
    label: string;
    value: number | null;
    desc: string;
  }> = [
    {
      key: 'dsr',
      label: 'DSR 소득 기반 한도',
      value: after.dsrCapacity,
      desc: `가용 연간 원리금 ${formatKrwCompact(after.availableAnnualDsr)} ÷ 스트레스 연리계수 ${(
        evaluation.newMortgageMetrics.annualStressedFactor * 100
      ).toFixed(2)}%`,
    },
    {
      key: 'ltv',
      label: 'LTV 담보 기반 한도',
      value: after.ltvCapacity,
      desc: `담보인정가 ${formatKrwCompact(evaluation.collateralResult.recognizedCollateralValue)} × ${
        evaluation.collateralResult.applicableLtvPct
      }% − 차감 ${formatKrwCompact(evaluation.collateralResult.totalDeductions)}`,
    },
    {
      key: 'regulatory_cap',
      label: '정책 규제 한도',
      value: after.regulatoryCap,
      desc: evaluation.collateralResult.regulatoryCapLabel,
    },
    {
      key: 'bank_cap',
      label: '은행 자체 한도',
      value: after.bankCap,
      desc:
        after.bankCap === null
          ? '별도 은행 내부 한도 미입력'
          : '사용자 입력 은행별 여신 한도',
    },
  ];

  const maxCap = Math.max(
    scenario.newMortgage.targetAmount,
    ...capRows.map((c) => c.value ?? 0),
    1,
  );
  const limitPct = Math.min(100, (after.finalLoanEstimate / maxCap) * 100);

  return (
    <div className="panel-stack">
      <div className="panel-grid">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">한도 결정 구조 (최소값 원칙)</h2>
              <p className="card-desc">
                DSR·LTV·정책규제·은행한도 중 가장 작은 값이 최종 예상 한도가 됩니다.
              </p>
            </div>
          </div>

          <div className="bar-list">
            {capRows.map((row) => {
              const isBinding = after.bindingConstraints.includes(row.key);
              const pct =
                row.value === null
                  ? 100
                  : Math.min(100, Math.round((row.value / maxCap) * 100));
              return (
                <div key={row.key}>
                  <div className="bar-item-head">
                    <span className="row-wrap">
                      <strong>{row.label}</strong>
                      {isBinding && <span className="stamp">결정</span>}
                    </span>
                    <span className="tabular-nums">
                      <strong>
                        {row.value === null
                          ? '미적용'
                          : formatKrwCompact(row.value)}
                      </strong>
                    </span>
                  </div>
                  <div className="bar-track">
                    <div
                      className={`bar-fill${isBinding ? ' binding' : ''}`}
                      style={{ transform: `scaleX(${row.value === null ? 0 : pct / 100})` }}
                    />
                    <div
                      className="bar-limit-line"
                      style={{ left: `${limitPct}%` }}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="field-hint mt-4">
                    {row.desc}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="bar-legend">
            <span className="bar-legend-line" aria-hidden="true" />
            <span>최종 예상 한도 {formatKrwCompact(after.finalLoanEstimate)}</span>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">기존 대출 상환 계획 전·후 비교</h2>
              <p className="card-desc">
                은행 상환조건 인정 확인 체크된 항목만 상환 후 한도에 반영됩니다.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onNavigateTab('debts')}
            >
              기존 대출 수정
            </button>
          </div>

          <div className="stat-row">
            <span>기존 대출 연간 DSR 원리금</span>
            <span className="stat-val">
              {formatKrwCompact(before.portfolio.totalAnnualDsr)} →{' '}
              {formatKrwCompact(after.portfolio.totalAnnualDsr)}
            </span>
          </div>
          <div className="stat-row">
            <span>현재 기존대출 DSR 비율</span>
            <span className="stat-val">
              {formatPercent(before.currentDsrPct)} →{' '}
              {formatPercent(after.currentDsrPct)}
            </span>
          </div>
          <div className="stat-row">
            <span>DSR 소득 기반 주담대 한도</span>
            <span className="stat-val">
              {formatKrwCompact(before.dsrCapacity)} →{' '}
              {formatKrwCompact(after.dsrCapacity)}
            </span>
          </div>
          <div className="stat-row">
            <span>최종 예상 주담대 한도</span>
            <span className="stat-val key">
              {formatKrwCompact(before.finalLoanEstimate)} →{' '}
              {formatKrwCompact(after.finalLoanEstimate)}
            </span>
          </div>
          <div className="stat-row">
            <span>예상 실제 월 상환 합계 (한도 실행 시)</span>
            <span className="stat-val">
              {formatKrwCompact(after.actualMonthlyAtEstimate)}
            </span>
          </div>

          {after.portfolio.unrecognizedPlannedRepaymentCount > 0 && (
            <div className="notice notice-warn mt-12">
              상환예정 금액이 입력되었으나{' '}
              <strong>&ldquo;은행 상환조건 인정&rdquo; 미확인 대출이{' '}
              {after.portfolio.unrecognizedPlannedRepaymentCount}건</strong> 있어
              최종 한도 계산에서 제외되었습니다.
            </div>
          )}
        </section>
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">목표 달성을 위한 핵심 역산 요약</h2>
            <p className="card-desc">
              목표 주담대 {formatKrwCompact(reverse.targetAmount)} 기준 부족분{' '}
              {formatKrwCompact(reverse.shortfallToTarget)} 해결 조건
            </p>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onNavigateTab('compare')}
          >
            상품비교·역산 상세 보기
          </button>
        </div>

        {reverse.impossibilityReason ? (
          <div className="notice notice-danger">{reverse.impossibilityReason}</div>
        ) : reverse.shortfallToTarget === 0 ? (
          <div className="notice notice-ok">
            현재 조건으로 목표 주담대 금액({formatKrwCompact(reverse.targetAmount)})을 충족합니다.
          </div>
        ) : (
          <div className="notice notice-warn">
            신용한도·기존대출 연 원리금{' '}
            <strong>{formatKrwCompact(reverse.requiredAnnualDsrReduction)}</strong> 감축
            (5년 만기 마이너스통장 기준 약{' '}
            <strong>{formatKrwCompact(reverse.equivalentOverdraftLimitReduction)}</strong> 한도 축소) 또는
            연소득 <strong>{formatKrwCompact(reverse.additionalIncomeNeeded)}</strong> 추가 필요
          </div>
        )}
      </section>
    </div>
  );
}
