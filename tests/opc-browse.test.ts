import { describe, expect, it } from 'vitest';
import { buildOpcCatalog } from '../scripts/opc';
import { buildOpcRows, filterOpcRows, isOpcStale, opcHash, parseOpcView, recentWindow } from '../src/lib/opc';
import type { OpcFilters } from '../src/lib/opc-model';
import { opcFixture } from './opc-fixture';

const defaults: OpcFilters = { query: '', industry: '', scale: '', eventType: '', range: 'recent' };
describe('OPC browse', () => {
  it('routes views and computes inclusive calendar windows across years and leap days', () => {
    expect(parseOpcView('#opc?view=people')).toBe('people');
    expect(parseOpcView('#opc?view=unknown')).toBe('events');
    expect(opcHash('events')).toBe('#opc'); expect(opcHash('projects')).toBe('#opc?view=projects');
    expect(recentWindow('2026-01-10')).toEqual({ windowStart: '2025-12-12', windowEnd: '2026-01-10' });
    expect(recentWindow('2024-03-01').windowStart).toBe('2024-02-01');
  });
  it('sorts same-day events by ID, separates undated, and uses the stored window', () => {
    const { snapshot, content } = opcFixture(), original = snapshot.events[0], note = content.events.event;
    snapshot.projects[0].assessments[0].asOf = '2026-01-01';
    for (const [id, date] of [['end', '2026-02-01'], ['before', '2026-01-02'], ['after', '2026-02-02'], ['same', '2026-01-03'], ['unknown', null]] as const) {
      snapshot.events.push({ ...original, id, occurredOn: date, dateBasis: date ? 'occurred' : 'unknown' });
      content.events[id] = { ...note };
    }
    // A later collected snapshot can contain an event just outside its stored window.
    snapshot.collectedAt = '2026-02-03T00:00:00Z';
    const catalog = buildOpcCatalog(snapshot, content), rows = buildOpcRows(catalog).events;
    const recent = filterOpcRows(rows, 'events', defaults, catalog);
    expect(recent.items.map(x => x.id)).toEqual(['end', 'event', 'same']);
    expect(recent.undated.map(x => x.id)).toEqual(['unknown']);
    expect(filterOpcRows(rows, 'events', { ...defaults, range: 'all' }, catalog).items.map(x => x.id)).toContain('after');
    expect(filterOpcRows(rows, 'events', { ...defaults, range: 'all' }, catalog).items.map(x => x.id)).toContain('before');
    expect(isOpcStale(catalog, new Date('2026-02-02T00:00:00Z'))).toBe(true);
    expect(isOpcStale(catalog, new Date('2026-02-01T00:00:00Z'))).toBe(false);
  });
  it('keeps same-name people distinct, one person with multiple projects, and historical project assessments', () => {
    const { snapshot, content } = opcFixture(), project = snapshot.projects[0], person = snapshot.people[0], event = snapshot.events[0];
    snapshot.people.push({ ...person, id: 'other-person', url: 'https://example.com/other' }); content.people['other-person'] = { ...content.people.person };
    project.assessments.push({ ...project.assessments[0], id: 'team', status: 'small-team', asOf: '2026-01-20' });
    snapshot.projects.push({ ...project, id: 'other-project', name: 'Design', industry: '设计', assessments: [{ ...project.assessments[0], id: 'candidate', status: 'candidate' }] });
    content.projects['other-project'] = { ...content.projects.project };
    event.projectIds.push('other-project'); event.assessments.push({ projectId: 'other-project', assessmentId: 'candidate' });
    const catalog = buildOpcCatalog(snapshot, content), rows = buildOpcRows(catalog);
    expect(rows.people).toHaveLength(2);
    expect(rows.people.find(x => x.id === 'person')?.projectIds).toEqual(['project', 'other-project']);
    expect(filterOpcRows(rows.events, 'events', defaults, catalog).items.map(x => x.id)).toEqual(['event']);
    expect(filterOpcRows(rows.projects, 'projects', defaults, catalog).items.map(x => x.id)).toEqual(['other-project']);
    expect(filterOpcRows(rows.projects, 'projects', { ...defaults, scale: 'small-team', eventType: 'review', range: 'all' }, catalog).items.map(x => x.id)).toEqual(['project']);
    expect(filterOpcRows(rows.events, 'events', { ...defaults, industry: '设计', scale: 'self-reported-solo' }, catalog).items).toEqual([]);
    expect(filterOpcRows(rows.events, 'events', { ...defaults, query: '  MAKER  ', industry: '设计', scale: 'candidate', eventType: 'launch' }, catalog).items.map(x => x.id)).toEqual(['event']);
    expect(filterOpcRows(rows.events, 'events', { ...defaults, eventType: 'review' }, catalog).items).toEqual([]);
  });
});
