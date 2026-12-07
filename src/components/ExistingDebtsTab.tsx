import { formatKrw, formatKrwCompact } from '../engine/format';
import type {
  ExistingLoan,
  ExistingLoanType,
  PlannerScenario,
  RepaymentMethod,
  ScenarioEvaluation,
} from '../engine/types';
import { NullableNumberInput, NumberInput } from './NumberInput';

interface ExistingDebtsTabProps {
  scenario: PlannerScenario;
  evaluation: ScenarioEvaluation;
  onChange: (updater: (prev: PlannerScenario) => PlannerScenario) => void;
}

const LOAN_TYPE_LABELS: Record<ExistingLoanType, string> = {
  mortgage: '기존 주택담보대출',
  unsecured: '일반 신용대출 (일시상환/5년 환산)',
  overdraft: '마이너스통장 (한도대출)',
  eligible_installment_unsecured: '요건충족 분할상환 신용대출 (최장 10년)',
  deposit_backed: '예·적금담보대출',
  other_secured: '기타 담보대출 (비주택/유가증권 등)',
  dsr_exempt: 'DSR 제외 확인 대출 (전세 등)',
};

const REPAYMENT_METHOD_LABELS: Record<RepaymentMethod, string> = {
  equal_principal_interest: '원리금균등분할',
  equal_principal: '원금균등분할',
  bullet: '만기일시상환',
};

function createBlankLoan(): ExistingLoan {
  return {
    id: `loan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: '신규 기존 대출',
    type: 'unsecured',
    balance: 20_000_000,
    approvedLimit: 20_000_000,
    interestRate: 5.2,
    remainingMaturityMonths: 60,
    dsrRecognizedMaturityYears: null,
    repaymentMethod: 'bullet',
    existingStressRate: 0,
    plannedCashRepayment: 0,
    plannedLimitReduction: 0,
    lenderRecognizesRepayment: false,
    manualAnnualDsrOverride: null,
    depositBackedCountsInterest: true,
  };
}

export function ExistingDebtsTab({
  scenario,
  evaluation,
  onChange,
}: ExistingDebtsTabProps) {
  const afterItems = evaluation.afterRepayment.portfolio.items;
  const beforeItems = evaluation.beforeRepayment.portfolio.items;

  const updateLoan = (
    id: string,
    updater: (loan: ExistingLoan) => ExistingLoan,
  ) => {
    onChange((prev) => ({
      ...prev,
      existingLoans: prev.existingLoans.map((loan) =>
        loan.id === id ? updater(loan) : loan,
      ),
    }));
  };

  const addLoan = () => {
    onChange((prev) => ({
      ...prev,
      existingLoans: [...prev.existingLoans, createBlankLoan()],
    }));
  };

  const removeLoan = (id: string) => {
    onChange((prev) => ({
      ...prev,
      existingLoans: prev.existingLoans.filter((loan) => loan.id !== id),
    }));
  };

  return (
    <div className="panel-stack">
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">기존 보유 대출 관리</h2>
            <p className="card-desc">
              마이너스통장은 사용잔액이 아닌 <strong>약정 한도</strong>로 DSR이 산정되며, 단순 현금 입금이 아닌 <strong>실제 한도 감액·해지</strong> 시에만 DSR이 줄어듭니다.
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={addLoan}>
            + 기존 대출 추가
          </button>
        </div>

        {scenario.existingLoans.length === 0 ? (
          <div className="notice notice-ok">
            등록된 기존 대출이 없습니다. 상단 버튼을 눌러 기존 대출을 추가할 수 있습니다.
          </div>
        ) : (
          scenario.existingLoans.map((loan, index) => {
            const afterItem = afterItems[index];
            const beforeItem = beforeItems[index];
            return (
              <div key={loan.id} className="loan-card">
                <div className="card-header" style={{ marginBottom: '12px' }}>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <strong>#{index + 1}</strong>
                    <input
                      type="text"
                      aria-label={`기존 대출 ${index + 1} 이름`}
                      className="input"
                      style={{ width: '208px' }}
                      value={loan.name}
                      onChange={(e) =>
                        updateLoan(loan.id, (prev) => ({
                          ...prev,
                          name: e.target.value,
                        }))
                      }
                    />
                    {afterItem?.overdraftCashWithoutLimitReduction && (
                      <span className="badge badge-warn">
                        주의: 마통 현금상환만 입력됨 (한도감액 0원 → DSR 미감소)
                      </span>
                    )}
                    {!loan.lenderRecognizesRepayment &&
                      (loan.plannedCashRepayment > 0 ||
                        loan.plannedLimitReduction > 0) && (
                        <span className="badge badge-danger">
                          은행 상환조건 미인정 → 한도 계산 미반영
                        </span>
                      )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => removeLoan(loan.id)}
                  >
                    삭제
                  </button>
                </div>

                <div className="form-grid-3">
                  <label className="field">
                    <span className="field-label">대출 유형</span>
                    <select
                      className="select"
                      value={loan.type}
                      onChange={(e) => {
                        const nextType = e.target.value as ExistingLoanType;
                        updateLoan(loan.id, (prev) => ({
                          ...prev,
                          type: nextType,
                          repaymentMethod:
                            nextType === 'overdraft'
                              ? 'bullet'
                              : prev.repaymentMethod,
                        }));
                      }}
                    >
                      {Object.entries(LOAN_TYPE_LABELS).map(([val, label]) => (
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
                      value={loan.repaymentMethod}
                      disabled={loan.type === 'overdraft'}
                      onChange={(e) =>
                        updateLoan(loan.id, (prev) => ({
                          ...prev,
                          repaymentMethod: e.target.value as RepaymentMethod,
                        }))
                      }
                    >
                      {Object.entries(REPAYMENT_METHOD_LABELS).map(
                        ([val, label]) => (
                          <option key={val} value={val}>
                            {label}
                          </option>
                        ),
                      )}
                    </select>
                  </label>

                  <NumberInput
                    label="적용 금리 (%)"
                    value={loan.interestRate}
                    step={0.05}
                    unit="pct"
                    onChange={(val) =>
                      updateLoan(loan.id, (prev) => ({
                        ...prev,
                        interestRate: val,
                      }))
                    }
                  />

                  <NumberInput
                    label="현재 사용 잔액"
                    value={loan.balance}
                    step={1_000_000}
                    onChange={(val) =>
                      updateLoan(loan.id, (prev) => ({
                        ...prev,
                        balance: val,
                        approvedLimit:
                          prev.type === 'overdraft'
                            ? Math.max(prev.approvedLimit, val)
                            : val,
                      }))
                    }
                  />

                  {loan.type === 'overdraft' ? (
                    <NumberInput
                      label="약정 한도 금액 (DSR 기준)"
                      value={loan.approvedLimit}
                      step={1_000_000}
                      hint="마이너스통장은 잔액이 아닌 한도 기준 5년 산정"
                      onChange={(val) =>
                        updateLoan(loan.id, (prev) => ({
                          ...prev,
                          approvedLimit: Math.max(val, prev.balance),
                        }))
                      }
                    />
                  ) : (
                    <NumberInput
                      label="잔여 만기 (개월)"
                      value={loan.remainingMaturityMonths}
                      min={1}
                      step={1}
                      unit="months"
                      onChange={(val) =>
                        updateLoan(loan.id, (prev) => ({
                          ...prev,
                          remainingMaturityMonths: Math.max(1, val),
                        }))
                      }
                    />
                  )}

                  <NumberInput
                    label="기존대출 가산 스트레스금리 (%p)"
                    value={loan.existingStressRate}
                    step={0.25}
                    unit="pct"
                    hint="변동형 기존대출에 적용될 스트레스 금리"
                    onChange={(val) =>
                      updateLoan(loan.id, (prev) => ({
                        ...prev,
                        existingStressRate: val,
                      }))
                    }
                  />

                  <NumberInput
                    label="상환 예정 현금 (원금 상환)"
                    value={loan.plannedCashRepayment}
                    step={1_000_000}
                    onChange={(val) =>
                      updateLoan(loan.id, (prev) => ({
                        ...prev,
                        plannedCashRepayment: val,
                      }))
                    }
                  />

                  {loan.type === 'overdraft' ? (
                    <NumberInput
                      label="실제 약정 한도 감액 예정액"
                      value={loan.plannedLimitReduction}
                      step={1_000_000}
                      hint="은행 한도감액 약정 시에만 DSR 축소"
                      onChange={(val) =>
                        updateLoan(loan.id, (prev) => ({
                          ...prev,
                          plannedLimitReduction: val,
                        }))
                      }
                    />
                  ) : (
                    <NullableNumberInput
                      label="DSR 인정 만기 수동 지정 (년)"
                      value={loan.dsrRecognizedMaturityYears}
                      step={1}
                      unit="years"
                      hint="비우면 별표 18 기본 만기 적용"
                      onChange={(val) =>
                        updateLoan(loan.id, (prev) => ({
                          ...prev,
                          dsrRecognizedMaturityYears: val,
                        }))
                      }
                    />
                  )}

                  <NullableNumberInput
                    label="연간 DSR 원리금 수동 덮어쓰기"
                    value={loan.manualAnnualDsrOverride}
                    step={100_000}
                    hint="은행 심사표 확인 연간 원리금 직접 입력"
                    onChange={(val) =>
                      updateLoan(loan.id, (prev) => ({
                        ...prev,
                        manualAnnualDsrOverride: val,
                      }))
                    }
                  />
                </div>

                <div
                  style={{
                    marginTop: '12px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '16px',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={loan.lenderRecognizesRepayment}
                        onChange={(e) =>
                          updateLoan(loan.id, (prev) => ({
                            ...prev,
                            lenderRecognizesRepayment: e.target.checked,
                          }))
                        }
                      />
                      <span>취급 은행이 위 상환·한도감액 조건을 인정함을 확인</span>
                    </label>

                    {loan.type === 'deposit_backed' && (
                      <label className="checkbox-row">
                        <input
                          type="checkbox"
                          checked={loan.depositBackedCountsInterest !== false}
                          onChange={(e) =>
                            updateLoan(loan.id, (prev) => ({
                              ...prev,
                              depositBackedCountsInterest: e.target.checked,
                            }))
                          }
                        />
                        <span>예적금담보 연간 이자 DSR 산입 (시행세칙 별표 18)</span>
                      </label>
                    )}
                  </div>

                  {afterItem && beforeItem && (
                    <div className="field-hint tabular-nums">
                      DSR 연 원리금:{' '}
                      <strong>{formatKrwCompact(beforeItem.annualDsrObligation)}</strong> →{' '}
                      <strong>
                        {formatKrwCompact(afterItem.annualDsrObligation)}
                      </strong>{' '}
                      | 실제 월 상환:{' '}
                      <strong>{formatKrw(afterItem.actualMonthlyPayment)}</strong> (
                      {afterItem.note})
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
