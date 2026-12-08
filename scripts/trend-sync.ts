import { readFile, writeFile, rename, rm, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { TrendObservation, TrendSnapshot, TrendSnapshotMonth } from '../src/lib/trends';

export interface CollectedTrend { repository: string; sourceUrl: string; starsText: string }
export type CollectTrendMonth = (months: string[]) => Promise<Record<string, CollectedTrend[]>>;

export function requestedMonths(args: string[], now = new Date()): string[] {
  const current = now.toISOString().slice(0, 7);
  if (!args.length) return [new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 7)];
  let months: string[];
  if (args.length === 2 && args[0] === '--month' && /^\d{4}-(0[1-9]|1[0-2])$/.test(args[1])) months = [args[1]];
  else if (args.length === 2 && args[0] === '--year' && /^\d{4}$/.test(args[1])) {
    if (args[1] > current.slice(0, 4)) throw new Error('Cannot collect future months');
    months = Array.from({ length: 12 }, (_, i) => `${args[1]}-${String(i + 1).padStart(2, '0')}`).filter(month => month <= current);
  } else throw new Error('Usage: npm run sync:trends -- [--month YYYY-MM | --year YYYY]');
  if (months.some(month => month < '2008-01' || month > current)) throw new Error('Requested month is outside available calendar range');
  return months;
}

export function normalizeTrendMonth(month: string, entries: CollectedTrend[], now: Date): TrendSnapshotMonth {
  const today = now.toISOString().slice(0, 10);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month > today.slice(0, 7)) throw new Error(`${month}: invalid or future month`);
  if (!Array.isArray(entries) || entries.length !== 25) throw new Error(`${month}: expected 25 candidates`);
  const seen = new Set<string>();
  const normalized: TrendObservation[] = entries.map((entry, index) => {
    const field = `${month}.entries[${index}]`;
    if (!entry || typeof entry.repository !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9-]*\/[A-Za-z0-9_.-]+$/.test(entry.repository)) throw new Error(`${field}: invalid repository`);
    const key = entry.repository.toLowerCase();
    if (seen.has(key)) throw new Error(`${field}: duplicate repository`);
    seen.add(key);
    if (typeof entry.sourceUrl !== 'string' || !/^https:\/\/trendshift\.io\/repositories\/\d+$/.test(entry.sourceUrl)) throw new Error(`${field}: invalid source URL`);
    if (typeof entry.starsText !== 'string' || !/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?[km]?$/i.test(entry.starsText)) throw new Error(`${field}: invalid Star count`);
    const compact = entry.starsText.replaceAll(',', '').toLowerCase();
    const suffix = compact.slice(-1);
    const starsGained = Number.parseFloat(compact) * (suffix === 'k' ? 1000 : suffix === 'm' ? 1_000_000 : 1);
    if (!Number.isSafeInteger(starsGained) || starsGained < 0) throw new Error(`${field}: invalid Star count`);
    return { repository: entry.repository, sourceUrl: entry.sourceUrl, starsGained, approximate: suffix === 'k' || suffix === 'm' };
  });
  const [year, number] = month.split('-').map(Number);
  const end = new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10);
  return { month, through: end < today ? end : today, observedAt: now.toISOString(), sourceUrl: `https://trendshift.io/monthly/${year}/${number}`, entries: normalized };
}

export async function updateTrendSnapshot(root: string, months: string[], collect: CollectTrendMonth, now = new Date()): Promise<TrendSnapshot> {
  const path = join(root, 'data/trends.json');
  let previous: TrendSnapshot;
  try { previous = JSON.parse(await readFile(path, 'utf8')) as TrendSnapshot; }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    previous = { schemaVersion: 1, months: [] };
  }
  if (previous.schemaVersion !== 1 || !Array.isArray(previous.months)) throw new Error(`${path}: invalid existing snapshot`);
  if (!months.length || new Set(months).size !== months.length) throw new Error('Requested months must be nonempty and unique');
  const collected = await collect(months);
  const updates = months.map(month => normalizeTrendMonth(month, collected[month], now));
  const merged = new Map(previous.months.map(month => [month.month, month]));
  for (const month of updates) merged.set(month.month, month);
  const snapshot: TrendSnapshot = { schemaVersion: 1, months: [...merged.values()].sort((a, b) => a.month.localeCompare(b.month)) };
  await mkdir(join(root, 'data'), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  try { await writeFile(temporary, JSON.stringify(snapshot, null, 2) + '\n', { flag: 'wx' }); await rename(temporary, path); }
  finally { await rm(temporary, { force: true }); }
  return snapshot;
}
