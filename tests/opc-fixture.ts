import type { OpcContent, OpcSnapshot } from '../src/lib/opc-model';

export function opcFixture(): { snapshot: OpcSnapshot; content: OpcContent } {
  const observed = { firstSeenAt: '2026-01-01T00:00:00Z', lastSeenAt: '2026-02-01T00:00:00Z' };
  const note = { title: '中文标题', summary: '中文摘要', audience: null, notes: '中文笔记', tags: ['工具'], reviewedOn: '2026-02-01' };
  const snapshot: OpcSnapshot = {
    schemaVersion: 1, windowStart: '2026-01-03', windowEnd: '2026-02-01', timezone: 'Asia/Shanghai', collectedAt: '2026-02-01T12:00:00Z', channels: [], limitations: [], rawLeadCount: null, baseline: true,
    changes: { people: [], projects: [], events: [], eventSources: [] },
    sources: [{ id: 'source', title: 'Source', url: 'https://example.com/article?id=1', discoveryUrls: [], platform: 'Web', author: null, publishedOn: '2026-01-03', collectedAt: '2026-02-01T00:00:00Z', kind: 'original', originalSourceId: null, firstParty: true, scope: '公开文章' }],
    people: [{ ...observed, id: 'person', name: 'Alex', url: 'https://example.com/alex', aliases: ['Maker'], accounts: [], sourceIds: ['source'] }],
    projects: [{ ...observed, id: 'project', name: 'Product', url: 'https://example.com/product', operators: [{ personId: 'person', role: '创始人', sourceIds: ['source'] }], industry: '软件', stage: null, businessModel: null, sourceIds: ['source'], assessments: [{ id: 'solo', status: 'self-reported-solo', asOf: '2026-01-03', checkedOn: '2026-02-01', evidenceOn: null, sourceIds: ['source'], note: '本人表示单人经营' }] }],
    events: [{ ...observed, id: 'event', type: 'launch', occurredOn: '2026-01-03', dateBasis: 'published', personIds: ['person'], projectIds: ['project'], assessments: [{ projectId: 'project', assessmentId: 'solo' }], sources: [{ sourceId: 'source', role: 'both' }], fact: '产品发布', metrics: [] }],
  };
  return { snapshot, content: { people: { person: { ...note } }, projects: { project: { ...note, summaryBasis: 'stated', outlook: '若能减少资料查找时间，可能吸引小团队使用，但需验证持续付费意愿。' } }, events: { event: { ...note } } } };
}
