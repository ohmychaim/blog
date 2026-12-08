export type TrendView = 'growth' | 'new' | 'highlights';
export interface TrendObservation {
  repository: string;
  sourceUrl: string;
  starsGained: number;
  approximate: boolean;
}
export interface TrendSnapshotMonth {
  month: string;
  through: string;
  observedAt: string;
  sourceUrl: string;
  entries: TrendObservation[];
}
export interface TrendSnapshot { schemaVersion: 1; months: TrendSnapshotMonth[] }
export interface TrendCuration {
  reviewedAt: string;
  projects: Record<string, { summary: string; category: string }>;
  months: Record<string, { overview: string; highlights: { repository: string; reason: string }[] }>;
}
export interface TrendProject extends TrendObservation {
  summary: string;
  category: string;
  rank: number;
  dailyAverage: number;
  previousDailyAverage: number | null;
  paceChange: number | null;
  comparisonApproximate: boolean;
  firstSeenMonth: string;
  isNew: boolean;
  highlight: string | null;
}
export interface TrendMonth extends Omit<TrendSnapshotMonth, 'entries'> {
  entries: TrendProject[];
  complete: boolean;
  days: number;
  overview: string;
}
export interface TrendCatalog {
  reviewedAt: string;
  defaultMonth: string;
  months: TrendMonth[];
}
