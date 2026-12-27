import type { Lang } from '../shared/types';

export function buildNumberFormat(language: Lang) {
  const integer = new Intl.NumberFormat(language, { maximumFractionDigits: 0 });
  const output = new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const rate = new Intl.NumberFormat(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const detail = new Intl.NumberFormat(language, { maximumFractionDigits: 4 });
  const exact = new Intl.NumberFormat(language, { maximumSignificantDigits: 21 });
  const summary = new Intl.NumberFormat(language, { maximumFractionDigits: 3 });
  return { integer: integer.format, output: output.format, rate: rate.format, detail: detail.format, exact: exact.format, summary: summary.format };
}
