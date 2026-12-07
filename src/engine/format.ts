export function formatKrw(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded.toLocaleString('ko-KR')}원`;
}

export function formatKrwCompact(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.round(Math.abs(amount));
  if (abs === 0) return '0원';

  const eok = Math.floor(abs / 100_000_000);
  const man = Math.floor((abs % 100_000_000) / 10_000);
  const rest = abs % 10_000;

  const parts: string[] = [];
  if (eok > 0) parts.push(`${eok.toLocaleString('ko-KR')}억`);
  if (man > 0) parts.push(`${man.toLocaleString('ko-KR')}만`);
  if (eok === 0 && man === 0 && rest > 0) {
    parts.push(`${rest.toLocaleString('ko-KR')}`);
  }
  return `${sign}${parts.join(' ')}원`;
}

export function formatKrwInput(amount: number): string {
  return Math.round(amount).toLocaleString('ko-KR');
}

/** Digits only; null when the field holds no digits. */
export function parseKrwInput(text: string): number | null {
  const digits = text.replace(/\D/g, '');
  return digits === '' ? null : Number(digits);
}

export function formatPercent(value: number, digits = 2): string {
  return `${value.toFixed(digits)}%`;
}

export function escapeCsvCell(value: string | number | boolean | null): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvDocument(rows: Array<Array<string | number | boolean | null>>): string {
  const body = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  return `\uFEFF${body}`;
}
