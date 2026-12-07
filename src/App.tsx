import { useEffect, useMemo, useState } from 'react';
import { CollateralLtvTab } from './components/CollateralLtvTab';
import { CompareReverseTab } from './components/CompareReverseTab';
import { ExistingDebtsTab } from './components/ExistingDebtsTab';
import { IncomeTab } from './components/IncomeTab';
import { NewMortgageTab } from './components/NewMortgageTab';
import { OverviewTab } from './components/OverviewTab';
import { RegulationsTab } from './components/RegulationsTab';
import { ScenariosTab } from './components/ScenariosTab';
import { SummaryHeader } from './components/SummaryHeader';
import { evaluateScenario } from './engine/eligibility';
import {
  cloneScenario,
  createDefaultScenario,
  SYNTHETIC_DEMO_PRESETS,
} from './engine/presets';
import type { PlannerScenario } from './engine/types';
import {
  deleteScenarioFromStorage,
  loadSavedScenarios,
  saveScenarioToStorage,
  THEME_STORAGE_KEY,
} from './storage/scenarios';

type TabId =
  | 'overview'
  | 'income'
  | 'debts'
  | 'mortgage'
  | 'collateral'
  | 'compare'
  | 'scenarios'
  | 'regulations';

const TAB_GROUPS: Array<{
  label: string;
  tabs: Array<{ id: TabId; label: string; step?: number }>;
}> = [
  { label: '결과', tabs: [{ id: 'overview', label: '종합 진단' }] },
  {
    label: '입력',
    tabs: [
      { id: 'income', label: '소득·목표', step: 1 },
      { id: 'debts', label: '기존 대출', step: 2 },
      { id: 'mortgage', label: '신규 주담대', step: 3 },
      { id: 'collateral', label: '담보·LTV', step: 4 },
    ],
  },
  {
    label: '분석·도구',
    tabs: [
      { id: 'compare', label: '상품비교·역산' },
      { id: 'scenarios', label: '시나리오·내보내기' },
      { id: 'regulations', label: '규제·수동설정' },
    ],
  },
];

export function App() {
  const [scenario, setScenario] = useState<PlannerScenario>(() =>
    createDefaultScenario(),
  );
  const [savedScenarios, setSavedScenarios] = useState<PlannerScenario[]>(() =>
    loadSavedScenarios(),
  );
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = globalThis.localStorage?.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore storage errors
    }
    return 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      globalThis.localStorage?.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const evaluation = useMemo(() => evaluateScenario(scenario), [scenario]);

  const handleLoadPreset = (presetId: string) => {
    const found = SYNTHETIC_DEMO_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setScenario(cloneScenario(found));
    }
  };

  return (
    <div className="app-shell">
      <SummaryHeader
        scenario={scenario}
        evaluation={evaluation}
        theme={theme}
        onToggleTheme={() =>
          setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
        }
        onLoadPreset={handleLoadPreset}
        onOpenRegulations={() => setActiveTab('regulations')}
      />

      <nav className="tab-nav" aria-label="시뮬레이터 섹션">
        {TAB_GROUPS.map((group) => (
          <div key={group.label} className="tab-group" role="group" aria-label={group.label}>
            <span className="tab-group-label" aria-hidden="true">
              {group.label}
            </span>
            {group.tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`tab-btn${activeTab === tab.id ? ' active' : ''}`}
                aria-current={activeTab === tab.id ? 'page' : undefined}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.step && <span className="tab-step">{tab.step}</span>}
                {tab.label}
              </button>
            ))}
          </div>
        ))}
      </nav>

      <main>
        {activeTab === 'overview' && (
          <OverviewTab
            scenario={scenario}
            evaluation={evaluation}
            onNavigateTab={(id) => setActiveTab(id as TabId)}
          />
        )}
        {activeTab === 'income' && (
          <IncomeTab
            scenario={scenario}
            evaluation={evaluation}
            onChange={setScenario}
          />
        )}
        {activeTab === 'debts' && (
          <ExistingDebtsTab
            scenario={scenario}
            evaluation={evaluation}
            onChange={setScenario}
          />
        )}
        {activeTab === 'mortgage' && (
          <NewMortgageTab
            scenario={scenario}
            evaluation={evaluation}
            onChange={setScenario}
          />
        )}
        {activeTab === 'collateral' && (
          <CollateralLtvTab
            scenario={scenario}
            evaluation={evaluation}
            onChange={setScenario}
          />
        )}
        {activeTab === 'compare' && (
          <CompareReverseTab
            scenario={scenario}
            evaluation={evaluation}
            onChange={setScenario}
          />
        )}
        {activeTab === 'scenarios' && (
          <ScenariosTab
            scenario={scenario}
            evaluation={evaluation}
            savedScenarios={savedScenarios}
            onChangeName={(name) =>
              setScenario((prev) => ({ ...prev, name }))
            }
            onSaveCurrent={() =>
              setSavedScenarios(saveScenarioToStorage(scenario))
            }
            onLoadSaved={(loaded) => {
              setScenario(cloneScenario(loaded));
              setActiveTab('overview');
            }}
            onDeleteSaved={(id) =>
              setSavedScenarios(deleteScenarioFromStorage(id))
            }
            onImportScenario={(imported) => {
              setScenario(cloneScenario(imported));
              setSavedScenarios(saveScenarioToStorage(imported));
              setActiveTab('overview');
            }}
            onResetToDemo={() => setScenario(createDefaultScenario())}
          />
        )}
        {activeTab === 'regulations' && (
          <RegulationsTab scenario={scenario} onChange={setScenario} />
        )}
      </main>

      <footer className="disclaimer-footer">
        <span>
          ※ 본 시뮬레이터는 순수 클라이언트 측에서 동작하며, 어떠한 개인 금융정보도 외부 서버로 전송하지 않습니다.
        </span>
        <span>
          ※ 산출된 대출 한도는 공개 금융규정 기반의 추정치이며, 실제 시중은행 심사·MCI/MCG 보증·대출 승인을 보장하지 않습니다.
        </span>
      </footer>
    </div>
  );
}

export default App;
