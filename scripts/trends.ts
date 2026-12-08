import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { TrendCatalog, TrendMonth, TrendObservation } from '../src/lib/trends';

function fail(path: string, field: string, detail: string): never {
  throw new Error(`${path}: ${field}: ${detail}`);
}
function object(value: unknown, path: string, field: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(path, field, 'expected an object');
  return value as Record<string, unknown>;
}
function text(value: unknown, path: string, field: string): string {
  if (typeof value !== 'string' || !value.trim()) fail(path, field, 'expected a non-empty string');
  return value.trim();
}
function chinese(value: unknown, path: string, field: string): string {
  const result = text(value, path, field);
  if (!/\p{Script=Han}/u.test(result)) fail(path, field, 'expected Chinese text');
  return result;
}
function date(value: unknown, path: string, field: string): string {
  const result = text(value, path, field);
  const parsed = new Date(`${result}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== result) fail(path, field, 'expected a valid YYYY-MM-DD date');
  return result;
}
function observedDate(value: unknown, path: string, field: string): { value: string; day: string } {
  const result = text(value, path, field);
  if (/^\d{4}-\d{2}-\d{2}$/.test(result)) return { value: date(result, path, field), day: result };
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(result)) fail(path, field, 'expected an ISO date or timestamp');
  date(result.slice(0, 10), path, field);
  const parsed = new Date(result);
  if (!Number.isFinite(parsed.getTime())) fail(path, field, 'expected a valid timestamp');
  return { value: result, day: parsed.toISOString().slice(0, 10) };
}
function month(value: unknown, path: string, field: string): string {
  const result = text(value, path, field);
  if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(result) || result.startsWith('0000')) fail(path, field, 'expected a valid YYYY-MM month');
  return result;
}
function repo(value: unknown, path: string, field: string): string {
  const result = text(value, path, field);
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?\/[A-Za-z0-9_.-]+$/.test(result) || result.endsWith('/.') || result.endsWith('/..')) fail(path, field, 'expected an owner/repository name');
  return result;
}
async function json(path: string): Promise<unknown> {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (error) { throw new Error(`${path}: JSON: ${error instanceof Error ? error.message : 'cannot read JSON'}`); }
}
function previousMonth(value: string): string {
  const [year, number] = value.split('-').map(Number);
  return number === 1 ? `${String(year - 1).padStart(4, '0')}-12` : `${year}-${String(number - 1).padStart(2, '0')}`;
}

export async function buildTrends(root = process.cwd()): Promise<TrendCatalog> {
  const dataPath = join(root, 'data/trends.json');
  const curationPath = join(root, 'content/trends.json');
  const [rawData, rawCuration] = await Promise.all([json(dataPath), json(curationPath)]);
  const data = object(rawData, dataPath, 'snapshot');
  const curation = object(rawCuration, curationPath, 'curation');
  if (data.schemaVersion !== 1) fail(dataPath, 'schemaVersion', 'expected 1');
  const reviewedAt = date(curation.reviewedAt, curationPath, 'reviewedAt');
  const projects = object(curation.projects, curationPath, 'projects');
  const curatedMonths = object(curation.months, curationPath, 'months');
  if (!Array.isArray(data.months) || !data.months.length) fail(dataPath, 'months', 'expected a non-empty array');
  const seenMonths = new Set<string>();
  const observations = data.months.map((raw, index) => {
    const field = `months[${index}]`;
    const item = object(raw, dataPath, field);
    const id = month(item.month, dataPath, `${field}.month`);
    if (seenMonths.has(id)) fail(dataPath, `${field}.month`, 'duplicate month');
    seenMonths.add(id);
    const through = date(item.through, dataPath, `${field}.through`);
    const observed = observedDate(item.observedAt, dataPath, `${field}.observedAt`);
    const today = new Date().toISOString().slice(0, 10);
    if (id > today.slice(0, 7)) fail(dataPath, `${field}.month`, 'future month');
    if (through.slice(0, 7) !== id || through > observed.day || through > today) fail(dataPath, `${field}.through`, 'must fall within the month and not after observation or today');
    const sourceUrl = text(item.sourceUrl, dataPath, `${field}.sourceUrl`);
    const [year, monthNumber] = id.split('-');
    if (sourceUrl !== `https://trendshift.io/monthly/${year}/${Number(monthNumber)}`) fail(dataPath, `${field}.sourceUrl`, 'expected the Trendshift URL for this month');
    if (!Array.isArray(item.entries) || item.entries.length !== 25) fail(dataPath, `${field}.entries`, 'expected exactly 25 candidates');
    const seenRepos = new Set<string>();
    const entries: TrendObservation[] = item.entries.map((rawEntry, entryIndex) => {
      const entryField = `${field}.entries[${entryIndex}]`;
      const entry = object(rawEntry, dataPath, entryField);
      const repository = repo(entry.repository, dataPath, `${entryField}.repository`);
      const key = repository.toLowerCase();
      if (seenRepos.has(key)) fail(dataPath, `${entryField}.repository`, 'duplicate repository');
      seenRepos.add(key);
      const sourceUrl = text(entry.sourceUrl, dataPath, `${entryField}.sourceUrl`);
      if (!/^https:\/\/trendshift\.io\/repositories\/\d+$/.test(sourceUrl)) fail(dataPath, `${entryField}.sourceUrl`, 'expected a Trendshift repository URL');
      if (typeof entry.starsGained !== 'number' || !Number.isSafeInteger(entry.starsGained) || entry.starsGained < 0) fail(dataPath, `${entryField}.starsGained`, 'expected a non-negative integer');
      if (typeof entry.approximate !== 'boolean') fail(dataPath, `${entryField}.approximate`, 'expected a boolean');
      return { repository, sourceUrl, starsGained: entry.starsGained, approximate: entry.approximate };
    });
    return { month: id, through, observedAt: observed.value, sourceUrl, entries };
  }).sort((a, b) => a.month.localeCompare(b.month));
  const firstSeen = new Map<string, string>();
  for (const item of observations) for (const entry of item.entries) {
    const key = entry.repository.toLowerCase();
    if (!firstSeen.has(key)) firstSeen.set(key, item.month);
  }
  const months: TrendMonth[] = [];
  for (const item of observations) {
    const monthField = `months.${item.month}`;
    const curated = object(curatedMonths[item.month], curationPath, monthField);
    const overview = chinese(curated.overview, curationPath, `${monthField}.overview`);
    if (!Array.isArray(curated.highlights) || curated.highlights.length < 3) fail(curationPath, `${monthField}.highlights`, 'expected at least three highlights');
    const highlights = new Map<string, string>();
    const candidates = new Set(item.entries.map(entry => entry.repository.toLowerCase()));
    curated.highlights.forEach((raw, index) => {
      const field = `${monthField}.highlights[${index}]`;
      const highlight = object(raw, curationPath, field);
      const repository = repo(highlight.repository, curationPath, `${field}.repository`).toLowerCase();
      if (!candidates.has(repository)) fail(curationPath, `${field}.repository`, 'repository is not observed in this month');
      if (highlights.has(repository)) fail(curationPath, `${field}.repository`, 'duplicate highlight');
      highlights.set(repository, chinese(highlight.reason, curationPath, `${field}.reason`));
    });
    const days = Number(item.through.slice(8));
    const [year, number] = item.month.split('-').map(Number);
    const endDay = new Date(Date.UTC(year, number, 0)).getUTCDate();
    const previous = months.at(-1)?.month === previousMonth(item.month) ? months.at(-1) : undefined;
    const previousEntries = new Map(previous?.entries.map(entry => [entry.repository.toLowerCase(), entry]));
    const entries = [...item.entries].sort((a, b) => b.starsGained - a.starsGained || (a.repository < b.repository ? -1 : a.repository > b.repository ? 1 : 0)).map((entry, index) => {
      const field = `projects.${entry.repository}`;
      const project = object(projects[entry.repository], curationPath, field);
      const summary = chinese(project.summary, curationPath, `${field}.summary`);
      const category = chinese(project.category, curationPath, `${field}.category`);
      const prior = previousEntries.get(entry.repository.toLowerCase());
      const dailyAverage = entry.starsGained / days;
      const previousDailyAverage = prior?.dailyAverage ?? null;
      const paceChange = previousDailyAverage ? (dailyAverage / previousDailyAverage - 1) * 100 : null;
      const firstSeenMonth = firstSeen.get(entry.repository.toLowerCase())!;
      return { ...entry, summary, category, rank: index + 1, dailyAverage, previousDailyAverage, paceChange, comparisonApproximate: entry.approximate || (prior?.approximate ?? false), firstSeenMonth, isNew: item.month !== observations[0].month && firstSeenMonth === item.month, highlight: highlights.get(entry.repository.toLowerCase()) ?? null };
    });
    months.push({ ...item, entries, days, complete: days === endDay, overview });
  }
  return { reviewedAt, defaultMonth: [...months].reverse().find(item => item.complete)?.month ?? months[months.length - 1].month, months };
}
