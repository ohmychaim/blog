import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { normalizeTrendMonth, requestedMonths, updateTrendSnapshot, type CollectedTrend } from '../scripts/trend-sync';

const now = new Date('2026-12-08T03:00:00Z');
const rows = (): CollectedTrend[] => Array.from({ length: 25 }, (_, i) => ({ repository: `owner/project-${i}`, sourceUrl: `https://trendshift.io/repositories/${i + 1}`, starsText: i === 0 ? '12.1k' : '99' }));
const roots: string[] = [];
afterEach(async () => { await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true }))); });
async function setup() {
  const root = await mkdtemp(join(tmpdir(), 'trend-sync-'));
  roots.push(root);
  await mkdir(join(root, 'data'));
  const original = JSON.stringify({ schemaVersion: 1, months: [normalizeTrendMonth('2026-10', rows(), now)] });
  await writeFile(join(root, 'data/trends.json'), original);
  return { root, original, path: join(root, 'data/trends.json') };
}

describe('monthly trend collection', () => {
  it('requests previous UTC month by default and excludes future months from the current year', () => {
    expect(requestedMonths([], new Date('2026-01-01T00:00:00Z'))).toEqual(['2025-12']);
    expect(requestedMonths(['--year', '2026'], new Date('2026-02-12T00:00:00Z'))).toEqual(['2026-01', '2026-02']);
    expect(() => requestedMonths(['--month', '2027-01'], now)).toThrow(/calendar range/);
    expect(() => requestedMonths(['--month', '2026-13'], now)).toThrow(/Usage/);
  });
  it('keeps source precision and distinguishes partial months from leap-month endpoints', () => {
    const result = normalizeTrendMonth('2026-12', rows(), now);
    expect(result.through).toBe('2026-12-08');
    expect(result.entries[0]).toMatchObject({ starsGained: 12100, approximate: true });
    expect(result.entries[1]).toMatchObject({ starsGained: 99, approximate: false });
    expect(normalizeTrendMonth('2024-02', rows(), now).through).toBe('2024-02-29');
  });
  it.each(['not a number', '-3', '1,2', '2.5', 'Infinity'])('rejects malformed count %s', value => {
    const entries = rows(); entries[0].starsText = value;
    expect(() => normalizeTrendMonth('2026-11', entries, now)).toThrow(/Star count/);
  });
  it('rejects duplicate repositories and unsafe source links', () => {
    const entries = rows(); entries[1].repository = entries[0].repository.toUpperCase();
    expect(() => normalizeTrendMonth('2026-11', entries, now)).toThrow(/duplicate/);
    const unsafe = rows(); unsafe[0].sourceUrl = 'javascript:alert(1)';
    expect(() => normalizeTrendMonth('2026-11', unsafe, now)).toThrow(/source URL/);
  });
  it('preserves the snapshot byte-for-byte when a later month fails', async () => {
    const { root, path, original } = await setup();
    await expect(updateTrendSnapshot(root, ['2026-11', '2026-12'], async () => { throw new Error('December unavailable'); }, now)).rejects.toThrow('December unavailable');
    expect(await readFile(path, 'utf8')).toBe(original);
    await expect(updateTrendSnapshot(root, ['2026-11', '2026-12'], async () => ({ '2026-11': rows(), '2026-12': rows().slice(1) }), now)).rejects.toThrow(/25 candidates/);
    expect(await readFile(path, 'utf8')).toBe(original);
  });
  it('replaces the requested month, preserves other months and repeats without duplication', async () => {
    const { root, path } = await setup();
    const collect = async () => ({ '2026-11': rows() });
    await updateTrendSnapshot(root, ['2026-11'], collect, now);
    const first = await readFile(path, 'utf8');
    await updateTrendSnapshot(root, ['2026-11'], collect, now);
    expect(await readFile(path, 'utf8')).toBe(first);
    const data = JSON.parse(first);
    expect(data.months.map((item: { month: string }) => item.month)).toEqual(['2026-10', '2026-11']);
    expect(data.months[0]).toEqual(normalizeTrendMonth('2026-10', rows(), now));
  });
});
