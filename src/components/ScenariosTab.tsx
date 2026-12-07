import { useRef, useState } from 'react';
import { formatKrwCompact } from '../engine/format';
import type { PlannerScenario, ScenarioEvaluation } from '../engine/types';
import {
  buildEvaluationCsv,
  importScenarioFromJson,
  serializeScenarioToJson,
  triggerDownload,
} from '../storage/scenarios';

interface ScenariosTabProps {
  scenario: PlannerScenario;
  evaluation: ScenarioEvaluation;
  savedScenarios: PlannerScenario[];
  onChangeName: (name: string) => void;
  onSaveCurrent: () => void;
  onLoadSaved: (saved: PlannerScenario) => void;
  onDeleteSaved: (id: string) => void;
  onImportScenario: (imported: PlannerScenario) => void;
  onResetToDemo: () => void;
}

export function ScenariosTab({
  scenario,
  evaluation,
  savedScenarios,
  onChangeName,
  onSaveCurrent,
  onLoadSaved,
  onDeleteSaved,
  onImportScenario,
  onResetToDemo,
}: ScenariosTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'ok' | 'danger';
    text: string;
  } | null>(null);

  const handleExportJson = () => {
    const content = serializeScenarioToJson(scenario);
    triggerDownload(
      `mortgage-scenario-${scenario.id}.json`,
      content,
      'application/json;charset=utf-8',
    );
    setStatusMessage({
      type: 'ok',
      text: '현재 시나리오를 JSON 파일로 내보냈습니다.',
    });
  };

  const handleExportCsv = () => {
    const csv = buildEvaluationCsv(scenario, evaluation);
    triggerDownload(
      `mortgage-report-${scenario.id}.csv`,
      csv,
      'text/csv;charset=utf-8',
    );
    setStatusMessage({
      type: 'ok',
      text: '분석 요약 및 대출 명세를 CSV(UTF-8 BOM) 파일로 내보냈습니다.',
    });
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const result = importScenarioFromJson(text);
    if (!result.ok) {
      setStatusMessage({ type: 'danger', text: result.error });
    } else {
      onImportScenario(result.scenario);
      setStatusMessage({
        type: 'ok',
        text: `시나리오 "${result.scenario.name}"를 불러왔습니다.`,
      });
    }
    event.target.value = '';
  };

  return (
    <div className="panel-grid">
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">브라우저 로컬 저장 및 파일 내보내기</h2>
            <p className="card-desc">
              모든 입력 데이터는 외부 서버로 전송되지 않고 사용자 브라우저(LocalStorage)에만 저장됩니다.
            </p>
          </div>
        </div>

        <div className="form-grid" style={{ marginBottom: '12px' }}>
          <label className="field full">
            <span className="field-label">현재 시나리오 이름</span>
            <input
              type="text"
              className="input"
              value={scenario.name}
              onChange={(e) => onChangeName(e.target.value)}
            />
          </label>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              onSaveCurrent();
              setStatusMessage({
                type: 'ok',
                text: '현재 시나리오를 브라우저 LocalStorage에 저장했습니다.',
              });
            }}
          >
            브라우저에 저장
          </button>

          <button type="button" className="btn" onClick={handleExportJson}>
            JSON 내보내기
          </button>

          <button
            type="button"
            className="btn"
            onClick={() => fileInputRef.current?.click()}
          >
            JSON 가져오기
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />

          <button type="button" className="btn" onClick={handleExportCsv}>
            CSV 리포트 내보내기
          </button>

          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              onResetToDemo();
              setStatusMessage({
                type: 'ok',
                text: '가상 데모 기본값으로 초기화했습니다.',
              });
            }}
          >
            가상 데모로 초기화
          </button>
        </div>

        {statusMessage && (
          <div
            className={`notice notice-${statusMessage.type}`}
            style={{ marginTop: '12px' }}
          >
            {statusMessage.text}
          </div>
        )}

        <div className="notice mt-16">
          <strong>개인정보 보호 원칙:</strong> 본 앱에는 백엔드·DB·외부 AI API·분석
          트래커가 전혀 없으며, 사용자가 직접 JSON/CSV로 내보내기 전까지는 어떠한 입력값도 브라우저 밖으로 나가지 않습니다.
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">저장된 시나리오 목록 ({savedScenarios.length})</h2>
            <p className="card-desc">
              LocalStorage 키: <code>kr_mortgage_planner_scenarios_v1</code>
            </p>
          </div>
        </div>

        {savedScenarios.length === 0 ? (
          <div className="notice">
            저장된 시나리오가 아직 없습니다. 왼쪽의 &ldquo;브라우저에 저장&rdquo; 버튼을 눌러 현재 시뮬레이션을 보관할 수 있습니다.
          </div>
        ) : (
          <div className="panel-stack" style={{ gap: '12px' }}>
            {savedScenarios.map((item) => (
              <div key={item.id} className="loan-card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>{item.name}</div>
                    <div className="field-hint tabular-nums">
                      소득 {formatKrwCompact(item.annualIncome + item.spouseIncome)} ·
                      목표 {formatKrwCompact(item.newMortgage.targetAmount)} ·
                      매매가 {formatKrwCompact(item.collateral.purchasePrice)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onLoadSaved(item)}
                    >
                      불러오기
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => onDeleteSaved(item.id)}
                    >
                      삭제
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
