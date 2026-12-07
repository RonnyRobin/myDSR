import { CONSTRAINT_LABELS } from '../engine/eligibility';
import { formatKrwCompact, formatPercent } from '../engine/format';
import { SYNTHETIC_DEMO_PRESETS } from '../engine/presets';
import type { PlannerScenario, ScenarioEvaluation } from '../engine/types';

interface SummaryHeaderProps {
  scenario: PlannerScenario;
  evaluation: ScenarioEvaluation;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLoadPreset: (presetId: string) => void;
  onOpenRegulations: () => void;
}

export function SummaryHeader({
  scenario,
  evaluation,
  theme,
  onToggleTheme,
  onLoadPreset,
  onOpenRegulations,
}: SummaryHeaderProps) {
  const after = evaluation.afterRepayment;
  const isSurplus = after.fundingSurplusOrDeficit >= 0;
  const bindingLabel = CONSTRAINT_LABELS[after.primaryBindingConstraint];

  return (
    <header>
      <div className="top-header">
        <div className="brand-block">
          <h1>주담대 한도 시뮬레이터</h1>
          <p className="brand-subtitle">
            시중은행 공개 규정 기준으로 DSR·LTV 예상 한도를 계산해요. 입력값은 내 브라우저에만 저장됩니다.{' '}
            <button type="button" className="link-btn" onClick={onOpenRegulations}>
              적용 규제 기준 보기
            </button>
          </p>
        </div>

        <div className="header-controls">
          <select
            aria-label="가상 데모 시나리오 선택"
            className="select preset-select"
            value=""
            onChange={(e) => {
              if (e.target.value) {
                onLoadPreset(e.target.value);
              }
            }}
          >
            <option value="">가상 데모 프리셋 불러오기…</option>
            {SYNTHETIC_DEMO_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn"
            onClick={onToggleTheme}
            aria-label="테마 전환"
          >
            {theme === 'light' ? '다크 모드' : '라이트 모드'}
          </button>
        </div>
      </div>

      <section className="kpi-strip" aria-label="핵심 산출 지표">
        <div className="kpi-card highlight">
          <div className="kpi-label">
            <span>최종 예상 대출 한도</span>
            <span className="row-wrap">
              <span className="stamp">결정</span>
              <span>{bindingLabel}</span>
            </span>
          </div>
          <div className="kpi-value">{formatKrwCompact(after.finalLoanEstimate)}</div>
          <div className="kpi-sub">목표 {formatKrwCompact(scenario.newMortgage.targetAmount)}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>목표 대비 자금 여유 / 부족</span>
            <span className={`badge ${isSurplus ? 'badge-ok' : 'badge-warn'}`}>
              {isSurplus ? '목표 충족' : '자금 부족'}
            </span>
          </div>
          <div
            className="kpi-value"
            style={{ color: isSurplus ? 'var(--status-ok)' : 'var(--status-warn)' }}
          >
            {isSurplus ? '+' : ''}
            {formatKrwCompact(after.fundingSurplusOrDeficit)}
          </div>
          <div className="kpi-sub">
            필요 자기자본: {formatKrwCompact(after.requiredOwnCash)}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>현재 DSR → 예상 DSR</span>
            <span
              className={`badge ${
                after.projectedDsrPctAtTarget <= evaluation.dsrCeilingPct
                  ? 'badge-ok'
                  : 'badge-danger'
              }`}
            >
              규제 상한 {evaluation.dsrCeilingPct}%
            </span>
          </div>
          <div className="kpi-value">
            {formatPercent(after.currentDsrPct)} →{' '}
            {formatPercent(after.projectedDsrPctAtEstimate)}
          </div>
          <div className="kpi-sub">
            목표액 신청 시 DSR: {formatPercent(after.projectedDsrPctAtTarget)}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>예상 실제 월 상환액</span>
          </div>
          <div className="kpi-value">
            {formatKrwCompact(after.actualMonthlyAtEstimate)}
          </div>
          <div className="kpi-sub">
            실제금리 {formatPercent(evaluation.newMortgageMetrics.actualInterestRatePct)} / DSR 심사금리{' '}
            {formatPercent(evaluation.newMortgageMetrics.stressedInterestRatePct)}
          </div>
        </div>
      </section>
    </header>
  );
}
