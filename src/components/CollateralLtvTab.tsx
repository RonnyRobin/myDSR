import { formatKrw, formatKrwCompact } from '../engine/format';
import type {
  MciMcgType,
  PlannerScenario,
  ScenarioEvaluation,
} from '../engine/types';
import {
  BORROWER_STATUS_LABELS,
  REGION_LABELS,
  SMALL_TENANT_TABLE,
} from '../regulations/krBankingRegulations';
import type {
  BorrowerHousingStatus,
  RegionClassification,
  SmallTenantRegion,
} from '../regulations/types';
import { NullableNumberInput, NumberInput } from './NumberInput';

interface CollateralLtvTabProps {
  scenario: PlannerScenario;
  evaluation: ScenarioEvaluation;
  onChange: (updater: (prev: PlannerScenario) => PlannerScenario) => void;
}

export function CollateralLtvTab({
  scenario,
  evaluation,
  onChange,
}: CollateralLtvTabProps) {
  const c = scenario.collateral;
  const res = evaluation.collateralResult;

  const updateCollateral = (
    updater: (prev: PlannerScenario['collateral']) => PlannerScenario['collateral'],
  ) => {
    onChange((prev) => ({
      ...prev,
      collateral: updater(prev.collateral),
    }));
  };

  return (
    <div className="panel-grid">
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">담보가액·규제지역·방공제·MCI/MCG 설정</h2>
            <p className="card-desc">
              보증금 차감 유임차 방과 공실 방공제의 중복 차감을 자동으로 방지합니다.
            </p>
          </div>
        </div>

        <div className="form-grid">
          <NumberInput
            label="매매계약가"
            value={c.purchasePrice}
            step={10_000_000}
            onChange={(val) =>
              updateCollateral((prev) => ({ ...prev, purchasePrice: val }))
            }
          />
          <NumberInput
            label="KB시세 (일반평균/인정가)"
            value={c.kbMarketPrice}
            step={10_000_000}
            onChange={(val) =>
              updateCollateral((prev) => ({ ...prev, kbMarketPrice: val }))
            }
          />

          <label className="field">
            <span className="field-label">KB시세 기준일</span>
            <input
              type="date"
              className="input"
              value={c.kbValuationDate}
              onChange={(e) =>
                updateCollateral((prev) => ({
                  ...prev,
                  kbValuationDate: e.target.value,
                }))
              }
            />
          </label>

          <NullableNumberInput
            label="은행 인정 담보가액 수동 지정"
            value={c.bankCollateralValueOverride}
            step={10_000_000}
            hint="비우면 min(매매가, KB시세) 적용"
            onChange={(val) =>
              updateCollateral((prev) => ({
                ...prev,
                bankCollateralValueOverride: val,
              }))
            }
          />

          <label className="field">
            <span className="field-label">지역·규제 구분</span>
            <select
              className="select"
              value={c.regionType}
              onChange={(e) =>
                updateCollateral((prev) => ({
                  ...prev,
                  regionType: e.target.value as RegionClassification,
                }))
              }
            >
              {Object.entries(REGION_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span className="field-label">차주 보유주택 구분</span>
            <select
              className="select"
              value={c.borrowerType}
              onChange={(e) =>
                updateCollateral((prev) => ({
                  ...prev,
                  borrowerType: e.target.value as BorrowerHousingStatus,
                }))
              }
            >
              {Object.entries(BORROWER_STATUS_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <NullableNumberInput
            label="적용 LTV 비율 수동 지정 (%)"
            value={c.ltvRatioOverride}
            step={5}
            unit="pct"
            hint={`자동 기준: ${res.applicableLtvPct}%`}
            onChange={(val) =>
              updateCollateral((prev) => ({ ...prev, ltvRatioOverride: val }))
            }
          />

          <NullableNumberInput
            label="정책 한도 판정용 주택가격"
            value={c.policyPropertyPriceOverride}
            step={10_000_000}
            hint="비우면 KB시세 우선(15억/25억 구간 판정)"
            onChange={(val) =>
              updateCollateral((prev) => ({
                ...prev,
                policyPropertyPriceOverride: val,
              }))
            }
          />

          <NumberInput
            label="선순위 채권·근저당 설정액"
            value={c.existingSeniorClaims}
            step={1_000_000}
            onChange={(val) =>
              updateCollateral((prev) => ({ ...prev, existingSeniorClaims: val }))
            }
          />

          <NumberInput
            label="기존 세입자 임차보증금"
            value={c.tenantDeposits}
            step={1_000_000}
            onChange={(val) =>
              updateCollateral((prev) => ({ ...prev, tenantDeposits: val }))
            }
          />

          <NumberInput
            label="방공제 대상 방 수 (전체)"
            value={c.roomsSubjectToDeduction}
            min={0}
            max={20}
            step={1}
            unit="count"
            onChange={(val) =>
              updateCollateral((prev) => ({
                ...prev,
                roomsSubjectToDeduction: Math.max(0, Math.floor(val)),
              }))
            }
          />

          <NumberInput
            label="보증금 차감 중인 임차 방 수"
            value={c.occupiedTenantRooms}
            min={0}
            max={c.roomsSubjectToDeduction}
            step={1}
            unit="count"
            hint="임차보증금이 0원 초과일 때 중복 방공제 제외"
            onChange={(val) =>
              updateCollateral((prev) => ({
                ...prev,
                occupiedTenantRooms: Math.max(0, Math.floor(val)),
              }))
            }
          />

          <label className="field">
            <span className="field-label">소액임차인 지역 구분 (시행령 제10조)</span>
            <select
              className="select"
              value={c.smallTenantRegion}
              onChange={(e) =>
                updateCollateral((prev) => ({
                  ...prev,
                  smallTenantRegion: e.target.value as SmallTenantRegion,
                }))
              }
            >
              {Object.values(SMALL_TENANT_TABLE).map((item) => (
                <option key={item.region} value={item.region}>
                  {item.label} ({formatKrwCompact(item.priorityAmount)})
                </option>
              ))}
            </select>
          </label>

          <NullableNumberInput
            label="방공제 단가 수동 지정 (원)"
            value={c.smallTenantAmountOverride}
            step={1_000_000}
            hint="선순위 근저당 설정일이 과거인 경우 등"
            onChange={(val) =>
              updateCollateral((prev) => ({
                ...prev,
                smallTenantAmountOverride: val,
              }))
            }
          />

          <label className="field">
            <span className="field-label">MCI / MCG 가입 유형</span>
            <select
              className="select"
              value={c.mciMcgType}
              onChange={(e) =>
                updateCollateral((prev) => ({
                  ...prev,
                  mciMcgType: e.target.value as MciMcgType,
                }))
              }
            >
              <option value="none">미가입 (방공제 전액 차감)</option>
              <option value="mci">MCI (서울보증보험 모기지신용보험)</option>
              <option value="mcg">MCG (주택금융공사 모기지신용보증)</option>
            </select>
          </label>

          <NullableNumberInput
            label="MCI/MCG 확인 보증가능액 (원)"
            value={c.mciMcgConfirmedCoverage}
            step={1_000_000}
            hint="비우면 방공제 전액 면제(가입 가능 시)"
            onChange={(val) =>
              updateCollateral((prev) => ({
                ...prev,
                mciMcgConfirmedCoverage: val,
              }))
            }
          />

          <div className="field full">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={c.mciMcgEligible}
                disabled={c.mciMcgType === 'none'}
                onChange={(e) =>
                  updateCollateral((prev) => ({
                    ...prev,
                    mciMcgEligible: e.target.checked,
                  }))
                }
              />
              <span>취급 은행 심사 기준 MCI/MCG 보증 가입 가능 확인</span>
            </label>
          </div>

          <NullableNumberInput
            label="정책 규제 한도 수동 지정 (원)"
            value={c.regulatoryCapOverride}
            step={50_000_000}
            hint="비우면 10·15 시가구간 한도 자동 적용"
            onChange={(val) =>
              updateCollateral((prev) => ({
                ...prev,
                regulatoryCapOverride: val,
              }))
            }
          />

          <NullableNumberInput
            label="은행 자체 여신한도 상한 (원)"
            value={c.bankSpecificCap}
            step={50_000_000}
            hint="개별 은행 지점/상품별 취급 상한이 있는 경우"
            onChange={(val) =>
              updateCollateral((prev) => ({ ...prev, bankSpecificCap: val }))
            }
          />
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">담보 한도 및 규제 상한 산출 내역</h2>
            <p className="card-desc">
              KB시세 기준일: {c.kbValuationDate || '미입력'}
            </p>
          </div>
        </div>

        <div className="stat-row">
          <span>은행 인정 담보가액</span>
          <span className="stat-val">{formatKrw(res.recognizedCollateralValue)}</span>
        </div>
        <div className="stat-row">
          <span>적용 LTV 비율 / 총 담보 한도</span>
          <span className="stat-val">
            {res.applicableLtvPct}% / {formatKrwCompact(res.grossLtvLimit)}
          </span>
        </div>
        <div className="stat-row">
          <span>선순위 채권 + 기존 임차보증금</span>
          <span className="stat-val">
            −{formatKrwCompact(c.existingSeniorClaims + c.tenantDeposits)}
          </span>
        </div>
        <div className="stat-row">
          <span>방공제 산정 방 수 (전체 − 유임차 중복제외)</span>
          <span className="stat-val">
            {c.roomsSubjectToDeduction}방 − {res.effectiveOccupiedRooms}방 ={' '}
            {res.vacantDeductibleRooms}방
          </span>
        </div>
        <div className="stat-row">
          <span>소액임차보증금 단가 / 총 방공제</span>
          <span className="stat-val">
            {formatKrwCompact(res.smallTenantUnitAmount)} /{' '}
            {formatKrwCompact(res.rawRoomDeduction)}
          </span>
        </div>
        <div className="stat-row">
          <span>MCI/MCG 보증 차감 면제액</span>
          <span className="stat-val" style={{ color: 'var(--status-ok)' }}>
            +{formatKrwCompact(res.mciMcgCoverage)}
          </span>
        </div>
        <div className="stat-row">
          <span>순 방공제 차감액</span>
          <span className="stat-val">−{formatKrwCompact(res.netRoomDeduction)}</span>
        </div>
        <div className="stat-row">
          <span>최종 LTV 담보 기반 한도</span>
          <span className="stat-val">{formatKrwCompact(res.ltvCapacity)}</span>
        </div>
        <div className="stat-row">
          <span>정책 규제 상한 ({res.regulatoryCapLabel})</span>
          <span className="stat-val">
            {res.regulatoryCap === null
              ? '미적용'
              : formatKrwCompact(res.regulatoryCap)}
          </span>
        </div>
        <div className="stat-row">
          <span>은행 자체 한도</span>
          <span className="stat-val">
            {res.bankCap === null ? '미설정' : formatKrwCompact(res.bankCap)}
          </span>
        </div>

        {res.doubleCountPreventedAmount > 0 && (
          <div className="notice notice-ok mt-12">
            유임차 방 {res.effectiveOccupiedRooms}개에 대해 보증금과 방공제 중복 차감(
            {formatKrwCompact(res.doubleCountPreventedAmount)})이 자동으로 방지되었습니다.
          </div>
        )}
      </section>
    </div>
  );
}
