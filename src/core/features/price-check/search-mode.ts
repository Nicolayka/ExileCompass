import type { SelectedStat } from '../market-api/stat-catalog';

export type PriceSearchMode = 'quick' | 'selected' | 'expanded';

/** Lower the displayed minimum by ten percent without changing the user’s maximum. */
export function widenPriceMinimum(filter: SelectedStat, inverted: boolean, step: number): SelectedStat {
  const bound = inverted ? 'max' : 'min';
  const value = filter[bound];
  if (value === undefined) return filter;
  const displayed = inverted ? -value : value;
  const relaxed = Math.floor((displayed - Math.abs(displayed) * 0.1) / step + 1e-9) * step;
  const next = Number(relaxed.toFixed(3));
  return { ...filter, [bound]: inverted ? -next : next };
}
