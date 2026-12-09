import { describe, expect, it } from 'vitest';
import { buildOpcCatalog, compareOpcSnapshots, normalizeOpcSourceUrl, validateOpcSnapshot } from '../scripts/opc';
import type { OpcSnapshot } from '../src/lib/opc-model';
import { opcFixture } from './opc-fixture';

describe('OPC content validation', () => {
  it('accepts a baseline, unknown evidence date, and a genuinely empty catalog', () => {
    const { snapshot } = opcFixture();
    expect(validateOpcSnapshot(snapshot).projects[0].assessments[0].evidenceOn).toBeNull();
    snapshot.people = []; snapshot.projects = []; snapshot.events = []; snapshot.sources = [];
    expect(buildOpcCatalog(snapshot, { people: {}, projects: {}, events: {} }).events).toEqual([]);
  });
  const cases: [string, (snapshot: OpcSnapshot) => unknown][] = [
    ['duplicate source', s => s.sources.push({ ...s.sources[0], id: 'other' })],
    ['duplicate person', s => s.people.push({ ...s.people[0] })],
    ['dangling project', s => { s.events[0].projectIds = ['missing']; }],
    ['bad date', s => { s.windowStart = '2026-02-30'; }],
    ['bad window', s => { s.windowStart = '2026-01-04'; }],
    ['bad timezone', s => { s.timezone = 'Mars/Olympus'; }],
    ['future observation', s => { s.people[0].lastSeenAt = '2026-03-01T00:00:00Z'; }],
    ['wrong date basis', s => { s.events[0].dateBasis = 'unknown'; }],
    ['unsafe URL', s => { s.sources[0].url = 'javascript:alert(1)'; }],
    ['no evidence', s => { s.events[0].sources[0].role = 'discovery'; }],
    ['not first-party', s => { s.sources[0].firstParty = false; }],
    ['no assessment', s => { s.projects[0].assessments = []; }],
    ['future assessment', s => { s.projects[0].assessments[0].asOf = '2026-01-04'; }],
    ['assessment belongs to another project', s => { s.events[0].assessments[0].assessmentId = 'missing'; }],
    ['duplicate assessment', s => { s.projects[0].assessments.push({ ...s.projects[0].assessments[0] }); }],
    ['publication after collection', s => { s.sources[0].publishedOn = '2026-02-02'; }],
    ['published date lacks original evidence', s => { s.sources[0].publishedOn = null; }],
    ['reversed observation', s => { s.people[0].firstSeenAt = '2026-02-01T00:00:01Z'; }],
    ['duplicate delta source pair', s => { s.baseline = false; s.changes.eventSources = [{ eventId: 'event', sourceId: 'source' }, { eventId: 'event', sourceId: 'source' }]; }],
    ['invalid event type', s => { Object.assign(s.events[0], { type: 'invalid' }); }],
    ['increment claims baseline additions', s => { s.changes.events = ['event']; }],
    ['new event also claims source additions', s => { s.baseline = false; s.changes.events = ['event']; s.changes.eventSources = [{ eventId: 'event', sourceId: 'source' }]; }],
    ['invalid delta', s => { s.baseline = false; s.changes.events = ['missing']; }],
  ];
  it.each(cases)('rejects %s with a field location', (_name, mutate) => {
    const { snapshot } = opcFixture(); mutate(snapshot); expect(() => validateOpcSnapshot(snapshot)).toThrow(/data\/opc\.json/);
  });
  it('keeps distinct dated updates on one source page and checks the referenced publication', () => {
    const { snapshot, content } = opcFixture();
    snapshot.sources[0].publishedOn = null;
    snapshot.sources[0].publications = [
      { id: 'first', title: '首次发布', publishedOn: '2026-01-03' },
      { id: 'second', title: '后续更新', publishedOn: '2026-01-04' },
    ];
    snapshot.events[0].sources[0].publicationId = 'first';
    snapshot.events.push({ ...structuredClone(snapshot.events[0]), id: 'second-event', occurredOn: '2026-01-04', sources: [{ sourceId: 'source', role: 'both', publicationId: 'second' }] });
    content.events['second-event'] = { ...content.events.event, title: '后续更新' };
    expect(buildOpcCatalog(snapshot, content).events.map(event => event.occurredOn)).toEqual(['2026-01-03', '2026-01-04']);
    const wrongEntry = structuredClone(snapshot);
    wrongEntry.events[1].sources[0].publicationId = 'first';
    expect(() => validateOpcSnapshot(wrongEntry)).toThrow(/dateBasis/);
    wrongEntry.events[1].sources[0].publicationId = 'missing';
    expect(() => validateOpcSnapshot(wrongEntry)).toThrow(/publicationId/);
    const duplicate = structuredClone(snapshot);
    duplicate.sources[0].publications!.push({ ...duplicate.sources[0].publications![0] });
    expect(() => validateOpcSnapshot(duplicate)).toThrow(/publications.id/);
    const future = structuredClone(snapshot);
    future.sources[0].publications![1].publishedOn = '2026-02-02';
    expect(() => validateOpcSnapshot(future)).toThrow(/after source collection/);
    const relinked = structuredClone(snapshot);
    relinked.sources[0].publications!.push({ id: 'replacement', title: '同日另一条', publishedOn: '2026-01-03' });
    relinked.events[0].sources[0].publicationId = 'replacement';
    expect(() => compareOpcSnapshots(snapshot, relinked)).toThrow(/historical source publication/);
  });
  it('rejects malformed unknown inputs and absent Chinese content with useful paths', () => {
    for (const input of [null, [], 1, {}, { schemaVersion: 1 }]) expect(() => validateOpcSnapshot(input)).toThrow(/data\/opc\.json/);
    const { snapshot, content } = opcFixture(); delete content.events.event;
    expect(() => buildOpcCatalog(snapshot, content)).toThrow(/content\/opc\.json\.events\.event/);
  });
  it.each([
    ['summaryBasis', undefined], ['summaryBasis', 'verified'],
    ['summary', '需'.repeat(91)], ['summary', '帮助客户\n解决问题'],
    ['outlook', undefined], ['outlook', ''], ['outlook', 'English only'], ['outlook', '前'.repeat(121)],
  ])('rejects unusable project analysis at %s', (field, value) => {
    const { snapshot, content } = opcFixture();
    Object.assign(content.projects.project, { [field]: value });
    expect(() => buildOpcCatalog(snapshot, content)).toThrow(`content/opc.json.projects.project.${field}`);
  });
  it.each(['stated', 'inferred', 'unclear'] as const)('retains %s demand labels and makes inferred outlook searchable', summaryBasis => {
    const { snapshot, content } = opcFixture();
    content.projects.project.summaryBasis = summaryBasis;
    content.projects.project.summary = '帮助小团队集中查找资料，减少跨工具反复搜索。';
    const catalog = buildOpcCatalog(snapshot, content);
    expect(catalog.projects[0]).toMatchObject({ summaryBasis, summary: content.projects.project.summary, outlook: content.projects.project.outlook });
    expect(catalog.projects[0].searchText).toContain('持续付费意愿');
    expect(catalog.projects[0].sourceIds).toEqual(snapshot.projects[0].sourceIds);
    expect(catalog.events[0].summary).toBe(content.events.event.summary);
  });
  it('enforces monetary currency and period while retaining user counts and ranges', () => {
    const { snapshot } = opcFixture();
    snapshot.events[0].metrics = [{ type: 'users', value: { min: 2, max: 4 }, currency: null, period: '月', basis: 'estimated', sourceIds: ['source'] }];
    expect(validateOpcSnapshot(snapshot).events[0].metrics[0].value).toEqual({ min: 2, max: 4 });
    snapshot.events[0].metrics[0].type = 'revenue';
    expect(() => validateOpcSnapshot(snapshot)).toThrow(/currency/);
    snapshot.events[0].metrics[0].currency = 'USD'; snapshot.events[0].metrics[0].period = '';
    expect(() => validateOpcSnapshot(snapshot)).toThrow(/period/);
  });
  it('preserves content identity parameters and removes only named tracking parameters', () => {
    expect(normalizeOpcSourceUrl('https://example.com/?id=1&utm_source=a', ['utm_source'])).toBe('https://example.com/?id=1');
    expect(normalizeOpcSourceUrl('https://example.com/?id=2&utm_source=a')).toContain('id=2&utm_source=a');
  });
  it('renders markdown safely while preserving searchable Chinese text and escaping semantic entities', () => {
    const { snapshot, content } = opcFixture();
    content.events.event.notes = '中文 &amp; 研究 <script>alert(1)</script> [链接](javascript:alert(1)) [正常](https://example.com/)';
    const event = buildOpcCatalog(snapshot, content).events[0];
    expect(event.notesHtml).not.toContain('<script>'); expect(event.notesHtml).not.toContain('href="javascript:');
    expect(event.notesHtml).toContain('href="https://example.com/"'); expect(event.searchText).toContain('中文 & 研究');
    content.events.event.summary = 'English only'; expect(() => buildOpcCatalog(snapshot, content)).toThrow(/summary/);
  });
  it('counts only added associations for an existing event and protects historical records', () => {
    const { snapshot } = opcFixture(), next = structuredClone(snapshot);
    next.baseline = false;
    next.sources.push({ ...next.sources[0], id: 'repost', url: 'https://example.com/repost', kind: 'repost', originalSourceId: 'source', firstParty: false });
    next.events[0].sources.push({ sourceId: 'repost', role: 'discovery' });
    next.changes.eventSources = [{ eventId: 'event', sourceId: 'repost' }];
    expect(compareOpcSnapshots(snapshot, next)).toEqual({ people: [], projects: [], events: [], eventSources: [{ eventId: 'event', sourceId: 'repost' }] });
    next.projects[0].assessments[0].status = 'small-team';
    expect(() => compareOpcSnapshots(snapshot, next)).toThrow(/overwrite historical assessment/);
    next.projects[0].assessments[0].status = 'self-reported-solo'; next.projects[0].firstSeenAt = '2025-12-01T00:00:00Z';
    expect(() => compareOpcSnapshots(snapshot, next)).toThrow(/firstSeenAt/);
  });
  it('keeps separate monthly reviews and retains unavailable old records', () => {
    const { snapshot, content } = opcFixture();
    const next = structuredClone(snapshot);
    next.baseline = false;
    next.events.push({ ...structuredClone(next.events[0]), id: 'february-review', type: 'review', occurredOn: '2026-02-01', dateBasis: 'occurred' });
    next.changes.events = ['february-review'];
    content.events['february-review'] = { ...content.events.event, title: '二月经营复盘' };
    expect(buildOpcCatalog(next, content).events.map(event => event.id)).toEqual(['event', 'february-review']);
    expect(compareOpcSnapshots(snapshot, next)).toEqual({ people: [], projects: [], events: ['february-review'], eventSources: [] });
    const unavailable = structuredClone(snapshot);
    unavailable.baseline = false;
    unavailable.limitations.push('旧项目页面暂时无法访问，保留此前记录。');
    expect(compareOpcSnapshots(snapshot, unavailable)).toEqual({ people: [], projects: [], events: [], eventSources: [] });
    unavailable.events = [];
    expect(() => compareOpcSnapshots(snapshot, unavailable)).toThrow(/cannot delete event/);
  });
});
