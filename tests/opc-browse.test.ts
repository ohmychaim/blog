import { describe, expect, it } from 'vitest';
import { buildOpcCatalog } from '../scripts/opc';
import { buildOpcProjects, filterOpcProjects, opcProjectCategories } from '../src/lib/opc';
import type { OpcProjectFilters } from '../src/lib/opc';
import { opcFixture } from './opc-fixture';

const defaults: OpcProjectFilters = { query: '', category: '', tag: '', scale: '', sort: 'name' };

describe('OPC project library', () => {
  it('groups every project once and keeps unspecified industries under unfiled', () => {
    const { snapshot } = opcFixture(), project = snapshot.projects[0];
    const categories = opcProjectCategories([project, { ...project, id: 'other', industry: '其他业务' }, { ...project, id: 'blank', industry: '' }]);
    expect(categories.map(({ name, count }) => ({ name, count }))).toEqual([{ name: '软件', count: 1 }, { name: '未分类', count: 2 }]);
    expect(opcProjectCategories([])).toEqual([]);
  });

  it('combines category, exact tag, scale and case-insensitive search on the same project', () => {
    const { snapshot, content } = opcFixture(), project = snapshot.projects[0];
    content.projects.project.tags = ['知识库', '写作'];
    snapshot.projects.push({ ...project, id: 'other', industry: '设计', name: 'Other', assessments: [{ ...project.assessments[0], status: 'small-team' }] });
    content.projects.other = { ...content.projects.project, tags: ['知识库检索'] };
    content.projects.project.outlook = '需验证持续付费意愿和服务成本。';
    const rows = buildOpcProjects(buildOpcCatalog(snapshot, content));
    expect(filterOpcProjects(rows, defaults).map(entry => entry.project.id)).toEqual(['other', 'project']);
    expect(filterOpcProjects(rows, { ...defaults, query: '  MAKER  ', category: '软件', tag: '知识库', scale: 'self-reported-solo' }).map(entry => entry.project.id)).toEqual(['project']);
    expect(filterOpcProjects(rows, { ...defaults, category: '设计', tag: '知识库' })).toEqual([]);
    expect(filterOpcProjects(rows, { ...defaults, query: '找不到的产品' })).toEqual([]);
    expect(filterOpcProjects(rows, { ...defaults, scale: 'small-team' }).map(entry => entry.project.id)).toEqual(['other']);
    expect(filterOpcProjects(rows, { ...defaults, tag: '知识库' }).map(entry => entry.project.id)).toEqual(['project']);
    expect(filterOpcProjects(rows, { ...defaults, query: '服务成本' }).map(entry => entry.project.id)).toEqual(['project']);
  });

  it('uses the latest scale while leaving historical event evidence unchanged', () => {
    const { snapshot, content } = opcFixture(), project = snapshot.projects[0];
    project.assessments.push({ ...project.assessments[0], id: 'team', status: 'small-team', asOf: '2026-01-20' });
    const catalog = buildOpcCatalog(snapshot, content), rows = buildOpcProjects(catalog);
    expect(rows[0].scale).toBe('small-team');
    expect(filterOpcProjects(rows, { ...defaults, scale: 'self-reported-solo' })).toEqual([]);
    expect(catalog.events[0].assessments[0].assessmentId).toBe('solo');
  });

  it('sorts recent curation deterministically without conflating same-name projects', () => {
    const { snapshot, content } = opcFixture(), project = snapshot.projects[0];
    snapshot.projects.push({ ...project, id: 'another' });
    content.projects.another = { ...content.projects.project, reviewedOn: '2026-01-01' };
    const rows = buildOpcProjects(buildOpcCatalog(snapshot, content));
    expect(filterOpcProjects(rows, { ...defaults, sort: 'reviewed' }).map(entry => entry.project.id)).toEqual(['project', 'another']);
    expect(filterOpcProjects(rows, defaults).map(entry => entry.project.id)).toEqual(['another', 'project']);
    expect(rows.map(entry => entry.project.id)).toEqual(['project', 'another']);
  });
});
