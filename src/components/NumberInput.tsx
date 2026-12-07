import { formatKrwCompact, formatKrwInput, parseKrwInput } from '../engine/format';

interface NumberInputProps {
  label: string;
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: 'krw' | 'pct' | 'years' | 'months' | 'count';
  hint?: string;
  disabled?: boolean;
  fullWidth?: boolean;
}

export function NumberInput({
  label,
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  unit = 'krw',
  hint,
  disabled = false,
  fullWidth = false,
}: NumberInputProps) {
  const unitHint =
    unit === 'krw'
      ? formatKrwCompact(value)
      : unit === 'pct'
        ? `${value}%`
        : unit === 'years'
          ? `${value}년`
          : unit === 'months'
            ? `${value}개월`
            : `${value}`;

  return (
    <label className={`field${fullWidth ? ' full' : ''}`}>
      <span className="field-label">
        <span>{label}</span>
        <span className="field-value">
          {unitHint}
        </span>
      </span>
      {unit === 'krw' ? (
        // shortcut: caret jumps to the end when commas are re-inserted mid-number; fine for typical typing.
        <input
          type="text"
          inputMode="numeric"
          className="input input-compact"
          value={formatKrwInput(Number.isFinite(value) ? value : 0)}
          disabled={disabled}
          onChange={(e) => {
            const parsed = parseKrwInput(e.target.value) ?? min;
            onChange(Math.max(min, max === undefined ? parsed : Math.min(max, parsed)));
          }}
        />
      ) : (
        <input
          type="number"
          className="input input-compact"
          value={Number.isFinite(value) ? value : 0}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          onChange={(e) => {
            const parsed = Number(e.target.value);
            onChange(Number.isFinite(parsed) ? Math.max(min, parsed) : min);
          }}
        />
      )}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

interface NullableNumberInputProps {
  label: string;
  value: number | null;
  placeholder?: string;
  onChange: (next: number | null) => void;
  min?: number;
  step?: number;
  unit?: 'krw' | 'pct' | 'years' | 'ratio';
  hint?: string;
}

export function NullableNumberInput({
  label,
  value,
  placeholder = '자동 계산',
  onChange,
  min = 0,
  step = 1,
  unit = 'krw',
  hint,
}: NullableNumberInputProps) {
  const badgeText =
    value === null
      ? '자동'
      : unit === 'krw'
        ? formatKrwCompact(value)
        : unit === 'pct'
          ? `${value}%`
          : unit === 'years'
            ? `${value}년`
            : `${(value * 100).toFixed(0)}%`;

  return (
    <label className="field">
      <span className="field-label">
        <span>{label}</span>
        <span className="field-value">
          {badgeText}
        </span>
      </span>
      {unit === 'krw' ? (
        <input
          type="text"
          inputMode="numeric"
          className="input input-compact"
          value={value === null ? '' : formatKrwInput(value)}
          placeholder={placeholder}
          onChange={(e) => {
            const parsed = parseKrwInput(e.target.value);
            onChange(parsed === null ? null : Math.max(min, parsed));
          }}
        />
      ) : (
        <input
          type="number"
          className="input input-compact"
          value={value === null ? '' : value}
          placeholder={placeholder}
          min={min}
          step={step}
          onChange={(e) => {
            if (e.target.value.trim() === '') {
              onChange(null);
              return;
            }
            const parsed = Number(e.target.value);
            onChange(Number.isFinite(parsed) ? Math.max(min, parsed) : null);
          }}
        />
      )}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}
