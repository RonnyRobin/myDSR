import type { PlannerScenario } from '../engine/types';
import {
  BANKING_DSR_CEILING_PCT,
  REGULATION_REFERENCES,
  REGULATIONS_LAST_VERIFIED_DATE,
} from '../regulations/krBankingRegulations';
import type { VerificationStatus } from '../regulations/types';
import { NullableNumberInput } from './NumberInput';

interface RegulationsTabProps {
  scenario: PlannerScenario;
  onChange: (updater: (prev: PlannerScenario) => PlannerScenario) => void;
}

const STATUS_BADGE: Record<
  VerificationStatus,
  { label: string; className: string }
> = {
  verified: { label: '검증 완료', className: 'badge-ok' },
  temporary_extension: { label: '한시 연장 (만료일 주의)', className: 'badge-warn' },
  unconfirmed_future: { label: '미확정/향후 시행', className: 'badge-danger' },
  bank_discretion: { label: '은행별 내규·심사 확인', className: 'badge-info' },
};

export function RegulationsTab({ scenario, onChange }: RegulationsTabProps) {
  return (
    <div className="panel-stack">
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">규제 상수 수동 덮어쓰기</h2>
            <p className="card-desc">
              기준 검증일: {REGULATIONS_LAST_VERIFIED_DATE} · 은행별 우대/특례나 향후 규정 개정 시 수동 값을 지정할 수 있습니다.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() =>
              onChange((prev) => ({
                ...prev,
                dsrCeilingOverride: null,
                newMortgage: {
                  ...prev.newMortgage,
                  baseStressRateOverride: null,
                  phaseMultiplierOverride: null,
                  productMultiplierOverride: null,
                },
                collateral: {
                  ...prev.collateral,
                  ltvRatioOverride: null,
                  smallTenantAmountOverride: null,
                  regulatoryCapOverride: null,
                },
              }))
            }
          >
            전체 수동값 초기화
          </button>
        </div>

        <div className="form-grid-3">
          <NullableNumberInput
            label="차주 DSR 상한 (%)"
            value={scenario.dsrCeilingOverride}
            step={5}
            unit="pct"
            hint={`은행권 기본값: ${BANKING_DSR_CEILING_PCT}% (보험업권 50% 미적용)`}
            onChange={(val) =>
              onChange((prev) => ({ ...prev, dsrCeilingOverride: val }))
            }
          />
          <NullableNumberInput
            label="기본 스트레스 금리 (%p)"
            value={scenario.newMortgage.baseStressRateOverride}
            step={0.25}
            unit="pct"
            onChange={(val) =>
              onChange((prev) => ({
                ...prev,
                newMortgage: { ...prev.newMortgage, baseStressRateOverride: val },
              }))
            }
          />
          <NullableNumberInput
            label="단계 적용비율 (배수)"
            value={scenario.newMortgage.phaseMultiplierOverride}
            step={0.1}
            unit="ratio"
            onChange={(val) =>
              onChange((prev) => ({
                ...prev,
                newMortgage: { ...prev.newMortgage, phaseMultiplierOverride: val },
              }))
            }
          />
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">적용 법령·행정지도 출처 및 미확정 항목</h2>
            <p className="card-desc">
              계산 로직과 분리된 규제 파라미터 카탈로그입니다.
            </p>
          </div>
        </div>

        <div className="panel-stack" style={{ gap: '12px' }}>
          {REGULATION_REFERENCES.map((ref) => {
            const badge = STATUS_BADGE[ref.status];
            return (
              <div key={ref.id} className="loan-card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '8px',
                    marginBottom: '8px',
                  }}
                >
                  <strong>{ref.title}</strong>
                  <span className={`badge ${badge.className}`}>
                    {badge.label}
                  </span>
                </div>
                <div className="field-hint" style={{ marginBottom: '8px' }}>
                  소관: {ref.authority} · 시행일: {ref.effectiveDate} · 만료예정:{' '}
                  {ref.expirationDate ?? '없음'} · 출처:{' '}
                  <a
                    href={ref.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    {ref.sourceUrl}
                  </a>
                </div>
                <p style={{ margin: '0 0 8px', fontSize: '0.875rem' }}>
                  {ref.summary}
                </p>
                <ul
                  style={{
                    margin: 0,
                    paddingLeft: '20px',
                    fontSize: '0.8125rem',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {ref.caveats.map((caveat) => (
                    <li key={caveat}>{caveat}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
