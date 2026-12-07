import { CONSTRAINT_LABELS } from '../engine/eligibility';
import { formatKrw, formatKrwCompact, formatPercent } from '../engine/format';
import {
  calculateProductComparison,
  calculateRateScenarios,
  calculateReversePlan,
  PRODUCT_LABELS,
} from '../engine/reverseAndCompare';
import type {
  MortgageRateType,
  PlannerScenario,
  ScenarioEvaluation,
} from '../engine/types';

interface CompareReverseTabProps {
  scenario: PlannerScenario;
  evaluation: ScenarioEvaluation;
  onChange: (updater: (prev: PlannerScenario) => PlannerScenario) => void;
}

export function CompareReverseTab({
  scenario,
  evaluation,
  onChange,
}: CompareReverseTabProps) {
  const reverse = calculateReversePlan(scenario, evaluation);
  const rateRows = calculateRateScenarios(scenario, evaluation);
  const productRows = calculateProductComparison(scenario, evaluation);
  const before = evaluation.beforeRepayment;
  const after = evaluation.afterRepayment;

  const updateProduct = (
    rateType: MortgageRateType,
    field:
      | 'actualInterestRate'
      | 'contractualMaturityYears'
      | 'dsrRecognizedMaturityYears'
      | 'fixedOrResetPeriodYears',
    value: number,
  ) => {
    onChange((prev) => ({
      ...prev,
      comparisonProducts: {
        ...prev.comparisonProducts,
        [rateType]: {
          ...prev.comparisonProducts[rateType],
          [field]: value,
        },
      },
    }));
  };

  return (
    <div className="panel-stack">
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">목표 금액 역산 분석</h2>
            <p className="card-desc">
              목표 주담대 {formatKrwCompact(reverse.targetAmount)} 달성을 위한 한도감액·담보가액·필요소득을 산출합니다.
            </p>
          </div>
          <span
            className={`badge ${
              reverse.shortfallToTarget === 0
                ? 'badge-ok'
                : reverse.solvableByDebtReductionOnly
                  ? 'badge-warn'
                  : 'badge-danger'
            }`}
          >
            {reverse.shortfallToTarget === 0
              ? '목표 달성 가능'
              : reverse.solvableByDebtReductionOnly
                ? '부채 감축으로 달성 가능'
                : '부채 감축만으로 해결 불가'}
          </span>
        </div>

        {reverse.impossibilityReason && (
          <div className="notice notice-danger" style={{ marginBottom: '16px' }}>
            <strong>LTV·정책규제 한도 초과:</strong> {reverse.impossibilityReason}
          </div>
        )}

        <div className="panel-grid">
          <div className="loan-card">
            <h3 style={{ margin: '0 0 10px', fontSize: '0.9375rem' }}>
              1) 신용·한도대출 감액 역산
            </h3>
            <div className="stat-row">
              <span>목표 대비 부족 원금</span>
              <span className="stat-val">
                {formatKrwCompact(reverse.shortfallToTarget)}
              </span>
            </div>
            <div className="stat-row">
              <span>필요 기존대출 연간 원리금 감축</span>
              <span className="stat-val">
                {formatKrwCompact(reverse.requiredAnnualDsrReduction)}
              </span>
            </div>
            <div className="stat-row">
              <span>5년 마이너스통장 환산 감액 규모</span>
              <span className="stat-val">
                {formatKrwCompact(reverse.equivalentOverdraftLimitReduction)}
              </span>
            </div>

            {reverse.recommendedActions.length > 0 && (
              <div style={{ marginTop: '12px' }}>
                <div className="field-label" style={{ marginBottom: '8px' }}>
                  보유 대출 우선 감액 제안
                </div>
                {reverse.recommendedActions.map((act) => (
                  <div key={act.loanId} className="stat-row">
                    <span>
                      {act.loanName}{' '}
                      {act.requiresLimitReduction ? '(한도감액)' : '(원금상환)'}
                    </span>
                    <span className="stat-val">
                      −{formatKrwCompact(act.recommendedReduction)} (주담대 +
                      {formatKrwCompact(act.newMortgageCapacityGain)})
                    </span>
                  </div>
                ))}
              </div>
            )}

            {reverse.unmetAnnualDsrAfterExistingLoans > 0 && (
              <div className="field-hint" style={{ marginTop: '8px' }}>
                기존 대출을 모두 상환해도 연간 DSR{' '}
                {formatKrwCompact(reverse.unmetAnnualDsrAfterExistingLoans)}이
                부족하여 소득 증대 또는 만기 조정이 추가로 필요합니다.
              </div>
            )}
          </div>

          <div className="loan-card">
            <h3 style={{ margin: '0 0 10px', fontSize: '0.9375rem' }}>
              2) 최소 필요 담보가액 & 연소득
            </h3>
            <div className="stat-row">
              <span>목표액 기준 최소 필요 담보가액</span>
              <span className="stat-val">
                {reverse.minRequiredCollateralValue === null
                  ? '산정 불가 (LTV 0%)'
                  : formatKrwCompact(reverse.minRequiredCollateralValue)}
              </span>
            </div>
            <div className="stat-row">
              <span>현재 담보 대비 추가 필요 담보가액</span>
              <span className="stat-val">
                {reverse.collateralAdditionalNeeded === null
                  ? '산정 불가'
                  : formatKrwCompact(reverse.collateralAdditionalNeeded)}
              </span>
            </div>
            <div className="stat-row">
              <span>목표액 기준 최소 필요 연소득</span>
              <span className="stat-val">
                {formatKrwCompact(reverse.requiredAnnualIncome)}
              </span>
            </div>
            <div className="stat-row">
              <span>현재 소득 대비 추가 필요 연소득</span>
              <span className="stat-val">
                {formatKrwCompact(reverse.additionalIncomeNeeded)}
              </span>
            </div>

            {reverse.collateralCrossesPolicyTierWarning && (
              <div className="notice notice-warn" style={{ marginTop: '12px' }}>
                {reverse.collateralCrossesPolicyTierWarning}
              </div>
            )}
            {reverse.incomeBlockedByNonDsrWarning && (
              <div className="notice notice-danger" style={{ marginTop: '12px' }}>
                {reverse.incomeBlockedByNonDsrWarning}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">
              금리유형별 상품 비교 (변동·혼합·주기·순수고정 독립 금리/만기)
            </h2>
            <p className="card-desc">
              각 상품의 실제 금리·만기·고정기간을 독립적으로 입력하여 스트레스 DSR과 최종 한도를 비교합니다.
            </p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>상품 유형</th>
                <th className="num">실제금리(%)</th>
                <th className="num">약정만기(년)</th>
                <th className="num">DSR만기(년)</th>
                <th className="num">고정/주기(년)</th>
                <th className="num">스트레스비율</th>
                <th className="num">심사금리</th>
                <th className="num">DSR 한도</th>
                <th className="num">최종 예상 한도</th>
                <th>결정 제약</th>
                <th className="num">예상 월 상환액</th>
              </tr>
            </thead>
            <tbody>
              {productRows.map((row) => {
                const item = scenario.comparisonProducts[row.rateType];
                const isSelected = scenario.newMortgage.rateType === row.rateType;
                return (
                  <tr
                    key={row.rateType}
                    className={isSelected ? 'row-highlight' : ''}
                  >
                    <td>
                      <strong>{PRODUCT_LABELS[row.rateType]}</strong>
                    </td>
                    <td className="num">
                      <input
                        type="number"
                        aria-label={`${row.rateType} 실제금리`}
                        className="input input-compact"
                        style={{ width: '76px' }}
                        step={0.05}
                        min={0}
                        value={item.actualInterestRate}
                        onChange={(e) =>
                          updateProduct(
                            row.rateType,
                            'actualInterestRate',
                            Math.max(0, Number(e.target.value) || 0),
                          )
                        }
                      />
                    </td>
                    <td className="num">
                      <input
                        type="number"
                        aria-label={`${row.rateType} 약정만기`}
                        className="input input-compact"
                        style={{ width: '68px' }}
                        step={1}
                        min={1}
                        value={item.contractualMaturityYears}
                        onChange={(e) =>
                          updateProduct(
                            row.rateType,
                            'contractualMaturityYears',
                            Math.max(1, Number(e.target.value) || 1),
                          )
                        }
                      />
                    </td>
                    <td className="num">
                      <input
                        type="number"
                        aria-label={`${row.rateType} DSR만기`}
                        className="input input-compact"
                        style={{ width: '68px' }}
                        step={1}
                        min={1}
                        value={item.dsrRecognizedMaturityYears}
                        onChange={(e) =>
                          updateProduct(
                            row.rateType,
                            'dsrRecognizedMaturityYears',
                            Math.max(1, Number(e.target.value) || 1),
                          )
                        }
                      />
                    </td>
                    <td className="num">
                      <input
                        type="number"
                        aria-label={`${row.rateType} 고정기간`}
                        className="input input-compact"
                        style={{ width: '68px' }}
                        step={0.5}
                        min={0}
                        disabled={
                          row.rateType === 'variable' || row.rateType === 'fixed'
                        }
                        value={
                          row.rateType === 'fixed'
                            ? item.contractualMaturityYears
                            : item.fixedOrResetPeriodYears
                        }
                        onChange={(e) =>
                          updateProduct(
                            row.rateType,
                            'fixedOrResetPeriodYears',
                            Math.max(0, Number(e.target.value) || 0),
                          )
                        }
                      />
                    </td>
                    <td className="num">
                      {(row.productMultiplier * 100).toFixed(0)}%
                    </td>
                    <td className="num">{formatPercent(row.stressedRatePct)}</td>
                    <td className="num">{formatKrwCompact(row.dsrCapacity)}</td>
                    <td className="num">
                      <strong>{formatKrwCompact(row.finalLoanEstimate)}</strong>
                    </td>
                    <td>
                      <span className="badge badge-neutral">
                        {CONSTRAINT_LABELS[row.bindingConstraint]}
                      </span>
                    </td>
                    <td className="num">
                      {formatKrw(row.actualMonthlyAtEstimate)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="panel-grid">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">금리 시나리오별 최대 한도 민감도</h2>
              <p className="card-desc">
                현재 약정금리({formatPercent(scenario.newMortgage.actualInterestRate)})
                대비 금리 변동 시 한도 변화
              </p>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>변동폭</th>
                  <th className="num">적용금리</th>
                  <th className="num">심사금리</th>
                  <th className="num">DSR 한도</th>
                  <th className="num">최종 한도</th>
                  <th>목표 충족</th>
                </tr>
              </thead>
              <tbody>
                {rateRows.map((row) => (
                  <tr
                    key={row.deltaPct}
                    className={row.deltaPct === 0 ? 'row-highlight' : ''}
                  >
                    <td>
                      {row.deltaPct > 0
                        ? `+${row.deltaPct.toFixed(1)}%p`
                        : row.deltaPct === 0
                          ? '기준 금리'
                          : `${row.deltaPct.toFixed(1)}%p`}
                    </td>
                    <td className="num">{formatPercent(row.actualRatePct)}</td>
                    <td className="num">{formatPercent(row.stressedRatePct)}</td>
                    <td className="num">{formatKrwCompact(row.dsrCapacity)}</td>
                    <td className="num">
                      <strong>{formatKrwCompact(row.finalLoanEstimate)}</strong>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          row.meetsTarget ? 'badge-ok' : 'badge-warn'
                        }`}
                      >
                        {row.meetsTarget ? '충족' : '부족'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">상환 전 vs 상환 후 시나리오 상세</h2>
              <p className="card-desc">
                기존 부채 상환·한도감액 실행 시 한도와 월 부담 변화를 비교합니다.
              </p>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>항목</th>
                  <th className="num">상환 전</th>
                  <th className="num">상환 후</th>
                  <th className="num">증감</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>기존대출 총 잔액</td>
                  <td className="num">
                    {formatKrwCompact(before.portfolio.totalBalance)}
                  </td>
                  <td className="num">
                    {formatKrwCompact(after.portfolio.totalBalance)}
                  </td>
                  <td className="num">
                    {formatKrwCompact(
                      after.portfolio.totalBalance -
                        before.portfolio.totalBalance,
                    )}
                  </td>
                </tr>
                <tr>
                  <td>마통 인정 한도 합계</td>
                  <td className="num">
                    {formatKrwCompact(before.portfolio.totalApprovedOverdraftLimit)}
                  </td>
                  <td className="num">
                    {formatKrwCompact(after.portfolio.totalApprovedOverdraftLimit)}
                  </td>
                  <td className="num">
                    {formatKrwCompact(
                      after.portfolio.totalApprovedOverdraftLimit -
                        before.portfolio.totalApprovedOverdraftLimit,
                    )}
                  </td>
                </tr>
                <tr>
                  <td>기존대출 연 DSR 원리금</td>
                  <td className="num">
                    {formatKrwCompact(before.portfolio.totalAnnualDsr)}
                  </td>
                  <td className="num">
                    {formatKrwCompact(after.portfolio.totalAnnualDsr)}
                  </td>
                  <td className="num">
                    {formatKrwCompact(
                      after.portfolio.totalAnnualDsr -
                        before.portfolio.totalAnnualDsr,
                    )}
                  </td>
                </tr>
                <tr>
                  <td>DSR 소득 한도</td>
                  <td className="num">{formatKrwCompact(before.dsrCapacity)}</td>
                  <td className="num">{formatKrwCompact(after.dsrCapacity)}</td>
                  <td className="num">
                    +{formatKrwCompact(after.dsrCapacity - before.dsrCapacity)}
                  </td>
                </tr>
                <tr className="row-highlight">
                  <td>
                    <strong>최종 예상 대출 한도</strong>
                  </td>
                  <td className="num">
                    <strong>{formatKrwCompact(before.finalLoanEstimate)}</strong>
                  </td>
                  <td className="num">
                    <strong>{formatKrwCompact(after.finalLoanEstimate)}</strong>
                  </td>
                  <td className="num">
                    <strong>
                      +{formatKrwCompact(after.finalLoanEstimate - before.finalLoanEstimate)}
                    </strong>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
