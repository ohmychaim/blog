import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildTrends } from '../scripts/trends';
import type { TrendCuration, TrendSnapshot, TrendSnapshotMonth } from '../src/lib/trends';

let roots: string[] = [];
afterEach(async () => { await Promise.all(roots.map(root => rm(root, { recursive: true, force: true }))); roots = []; });
function observation(month: string, through: string, offset = 0): TrendSnapshotMonth {
  return {
    month, through, observedAt: `${through}T12:00:00.000Z`,
    sourceUrl: `https://trendshift.io/monthly/${Number(month.slice(0, 4))}/${Number(month.slice(5))}`,
    entries: Array.from({ length: 25 }, (_, i) => ({ repository: `owner/repo${i + offset}`, sourceUrl: `https://trendshift.io/repositories/${i + offset + 1}`, starsGained: 25 - i, approximate: false })),
  };
}
function fixture(months: TrendSnapshotMonth[]) {
  const snapshot: TrendSnapshot = { schemaVersion: 1, months };
  const curation: TrendCuration = { reviewedAt: '2024-04-01', projects: {}, months: {} };
  for (const item of months) {
    for (const entry of item.entries) curation.projects[entry.repository] = { summary: '项目用途说明', category: '开发工具' };
    curation.months[item.month] = { overview: '月度观察', highlights: item.entries.slice(0, 3).map(entry => ({ repository: entry.repository, reason: '实用工具' })) };
  }
  return { snapshot, curation };
}
async function setup(snapshot: TrendSnapshot, curation: TrendCuration) {
  const root = await mkdtemp(join(tmpdir(), 'trends-test-'));
  roots.push(root);
  await Promise.all(['data', 'content'].map(dir => mkdir(join(root, dir))));
  await Promise.all([
    writeFile(join(root, 'data/trends.json'), JSON.stringify(snapshot)),
    writeFile(join(root, 'content/trends.json'), JSON.stringify(curation)),
  ]);
  return root;
}

describe('trend catalog', () => {
  it('loads the maintained 2026 source with 25 candidates per month', async () => {
    const catalog = await buildTrends();
    expect(catalog.months.filter(item => item.month.startsWith('2026-')).map(item => item.month)).toEqual(Array.from({ length: 12 }, (_, index) => `2026-${String(index + 1).padStart(2, '0')}`));
    expect(catalog.months.every(item => item.entries.length === 25)).toBe(true);
  });
  it('sorts independently of the source, handles leap months and partial days, and leaves inputs untouched', async () => {
    const jan = observation('2024-01', '2024-01-31');
    const feb = observation('2024-02', '2024-02-29');
    const mar = observation('2024-03', '2024-03-08', 1);
    jan.entries[0].starsGained = 0;
    feb.entries[0].starsGained = 29;
    feb.entries[1].starsGained = feb.entries[2].starsGained = 20;
    feb.entries[1].approximate = true;
    const { snapshot, curation } = fixture([mar, jan, feb]);
    const root = await setup(snapshot, curation);
    const before = await readFile(join(root, 'data/trends.json'), 'utf8');
    const catalog = await buildTrends(root);
    expect(await readFile(join(root, 'data/trends.json'), 'utf8')).toBe(before);
    expect(catalog.months.map(item => item.month)).toEqual(['2024-01', '2024-02', '2024-03']);
    expect(catalog.defaultMonth).toBe('2024-02');
    expect(catalog.months.map(item => [item.days, item.complete])).toEqual([[31, true], [29, true], [8, false]]);
    const [baseline, leap, partial] = catalog.months;
    expect(baseline.entries.every(entry => !entry.isNew)).toBe(true);
    const zero = leap.entries.find(entry => entry.repository === 'owner/repo0')!;
    expect(zero.previousDailyAverage).toBe(0);
    expect(zero.paceChange).toBeNull();
    expect(zero.dailyAverage).toBe(1);
    const tie = leap.entries.filter(entry => entry.starsGained === 20);
    expect(tie.map(entry => entry.repository)).toEqual(['owner/repo1', 'owner/repo2', 'owner/repo5']);
    expect(tie[0].rank + 1).toBe(tie[1].rank);
    const compared = partial.entries.find(entry => entry.repository === 'owner/repo1')!;
    expect(compared.previousDailyAverage).toBe(20 / 29);
    expect(compared.paceChange).toBeCloseTo(((25 / 8) / (20 / 29) - 1) * 100);
    expect(compared.comparisonApproximate).toBe(true);
    expect(partial.entries.find(entry => entry.repository === 'owner/repo25')).toMatchObject({ isNew: true, firstSeenMonth: '2024-03', previousDailyAverage: null, paceChange: null });
  });
  it('does not compare nonadjacent months and defaults to latest observed when all are partial', async () => {
    const { snapshot, curation } = fixture([observation('2024-01', '2024-01-05'), observation('2024-03', '2024-03-04')]);
    const catalog = await buildTrends(await setup(snapshot, curation));
    expect(catalog.defaultMonth).toBe('2024-03');
    expect(catalog.months[1].entries[0]).toMatchObject({ previousDailyAverage: null, paceChange: null, isNew: false });
  });
  it.each([
    ['invalid date', (s: TrendSnapshot) => { s.months[0].through = '2024-02-30'; }, /trends\.json: months\[0\]\.through/],
    ['invalid month', (s: TrendSnapshot) => { s.months[0].month = '2024-13'; }, /trends\.json: months\[0\]\.month/],
    ['outside month', (s: TrendSnapshot) => { s.months[0].through = '2024-03-01'; }, /trends\.json: months\[0\]\.through/],
    ['after observation', (s: TrendSnapshot) => { s.months[0].observedAt = '2024-02-01'; }, /trends\.json: months\[0\]\.through/],
    ['unsafe source', (s: TrendSnapshot) => { s.months[0].entries[0].sourceUrl = 'https://trendshift.io/repositories/1?next=evil'; }, /trends\.json: months\[0\]\.entries\[0\]\.sourceUrl/],
    ['wrong month source', (s: TrendSnapshot) => { s.months[0].sourceUrl = 'https://trendshift.io/monthly/2024/02'; }, /trends\.json: months\[0\]\.sourceUrl/],
    ['duplicate repo', (s: TrendSnapshot) => { s.months[0].entries[1].repository = s.months[0].entries[0].repository.toUpperCase(); }, /trends\.json: months\[0\]\.entries\[1\]\.repository/],
    ['duplicate month', (s: TrendSnapshot) => { s.months.push(structuredClone(s.months[0])); }, /trends\.json: months\[1\]\.month/],
    ['invalid stars', (s: TrendSnapshot) => { s.months[0].entries[0].starsGained = -1; }, /trends\.json: months\[0\]\.entries\[0\]\.starsGained/],
    ['missing candidate', (s: TrendSnapshot) => { s.months[0].entries.pop(); }, /trends\.json: months\[0\]\.entries/],
  ])('rejects %s with a field and path', async (_name, mutate, error) => {
    const { snapshot, curation } = fixture([observation('2024-02', '2024-02-29')]);
    mutate(snapshot);
    await expect(buildTrends(await setup(snapshot, curation))).rejects.toThrow(error);
  });
  it.each([
    ['missing project', (c: TrendCuration) => { delete c.projects['owner/repo0']; }, /content\/trends\.json: projects\.owner\/repo0/],
    ['missing month', (c: TrendCuration) => { delete c.months['2024-02']; }, /content\/trends\.json: months\.2024-02/],
    ['duplicate highlight', (c: TrendCuration) => { c.months['2024-02'].highlights[1].repository = 'owner/repo0'; }, /highlights\[1\]\.repository/],
    ['unknown highlight', (c: TrendCuration) => { c.months['2024-02'].highlights[1].repository = 'owner/missing'; }, /highlights\[1\]\.repository/],
    ['invalid review date', (c: TrendCuration) => { c.reviewedAt = '2024-02-30'; }, /reviewedAt/],
    ['missing Chinese summary', (c: TrendCuration) => { c.projects['owner/repo0'].summary = 'tool'; }, /summary/],
  ])('rejects %s', async (_name, mutate, error) => {
    const { snapshot, curation } = fixture([observation('2024-02', '2024-02-29')]);
    mutate(curation);
    await expect(buildTrends(await setup(snapshot, curation))).rejects.toThrow(error);
  });
});
