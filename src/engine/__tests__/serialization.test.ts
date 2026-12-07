import { describe, expect, it } from 'vitest';
import { evaluateScenario } from '../eligibility';
import { createDefaultScenario } from '../presets';
import {
  buildEvaluationCsv,
  importScenarioFromJson,
  serializeScenarioToJson,
} from '../../storage/scenarios';

describe('JSON import/export and CSV serialization', () => {
  it('round-trips a scenario through JSON export and import', () => {
    const scenario = createDefaultScenario();
    const json = serializeScenarioToJson(scenario);
    const imported = importScenarioFromJson(json);

    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.scenario.name).toBe(scenario.name);
      expect(imported.scenario.annualIncome).toBe(scenario.annualIncome);
      expect(imported.scenario.existingLoans).toHaveLength(
        scenario.existingLoans.length,
      );
    }
  });

  it('rejects malformed or incomplete JSON payloads cleanly', () => {
    expect(importScenarioFromJson('{bad json').ok).toBe(false);
    expect(importScenarioFromJson('{"name": ""}').ok).toBe(false);
  });

  it('builds UTF-8 BOM CSV with Korean headings and scenario values', () => {
    const scenario = createDefaultScenario();
    const evaluation = evaluateScenario(scenario);
    const csv = buildEvaluationCsv(scenario, evaluation);

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('최종 예상 대출 한도');
    expect(csv).toContain('금리유형별 상품 비교');
  });
});
