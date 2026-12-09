import type { OpcAssessment, OpcCatalog, OpcEventType, OpcProjectPresentation, OpcProject, OpcScale, OpcSummaryBasis, OpcView } from './opc-model';

export const scaleLabels: Record<OpcScale, string> = {
  'self-reported-solo': '本人／官方称单人运营', candidate: '候选，规模待核实', 'small-team': '小团队', 'out-of-scope': '范围外',
};
export const eventTypeLabels: Record<OpcEventType, string> = {
  launch: '发布', update: '更新', review: '复盘', revenue: '收入', pivot: '转型', sale: '出售', shutdown: '停运', discussion: '讨论',
};
export const viewLabels: Record<OpcView, string> = { events: '历史动态', projects: '项目', people: '人物' };
export const summaryBasisLabels: Record<OpcSummaryBasis, string> = { stated: '需求', inferred: '需求推测', unclear: '需求待明确' };

export interface OpcProjectFilters {
  query: string;
  category: string;
  tag: string;
  scale: OpcScale | '';
  sort: 'name' | 'reviewed';
}

export interface OpcProjectEntry {
  project: OpcProject & OpcProjectPresentation;
  category: string;
  scale: OpcScale;
  operators: string;
  searchText: string;
}

export function opcProjectCategory(project: Pick<OpcProject, 'industry'>): string {
  return project.industry.trim() && project.industry !== '其他业务' ? project.industry.trim() : '未分类';
}

export function opcProjectCategories(projects: readonly OpcProject[]): { name: string; count: number; color: string }[] {
  const counts = new Map<string, number>();
  for (const project of projects) {
    const category = opcProjectCategory(project);
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  const colors = ['#8faab6', '#c0ad83', '#91aaa1', '#9aaf8c', '#b2a0bd', '#b89c8a'];
  return [...counts].sort(([a], [b]) => a === '未分类' ? 1 : b === '未分类' ? -1 : a.localeCompare(b, 'zh-CN'))
    .map(([name, count], index) => ({ name, count, color: colors[index % colors.length]! }));
}

function currentAssessment(assessments: readonly OpcAssessment[]): OpcAssessment {
  return assessments.reduce((latest, item) => item.asOf > latest.asOf || (item.asOf === latest.asOf && (item.checkedOn > latest.checkedOn || (item.checkedOn === latest.checkedOn && item.id < latest.id))) ? item : latest);
}

export function buildOpcProjects(catalog: OpcCatalog): OpcProjectEntry[] {
  const people = new Map(catalog.people.map(person => [person.id, person]));
  return catalog.projects.map(project => {
    const operators = project.operators.flatMap(operator => {
      const person = people.get(operator.personId);
      return person ? [person] : [];
    });
    const category = opcProjectCategory(project);
    return {
      project,
      category,
      scale: currentAssessment(project.assessments).status,
      operators: operators.map(person => person.name).join('、'),
      searchText: [project.searchText, project.name, category, ...project.tags, project.businessModel, ...operators.flatMap(person => [person.name, ...person.aliases])].filter(Boolean).join(' ').toLowerCase(),
    };
  });
}

export function filterOpcProjects(projects: readonly OpcProjectEntry[], filters: OpcProjectFilters): OpcProjectEntry[] {
  const query = filters.query.trim().toLowerCase();
  return projects.filter(entry =>
    (!query || entry.searchText.includes(query)) &&
    (!filters.category || entry.category === filters.category) &&
    (!filters.tag || entry.project.tags.includes(filters.tag)) &&
    (!filters.scale || entry.scale === filters.scale),
  ).sort((a, b) =>
    (filters.sort === 'reviewed' ? b.project.reviewedOn.localeCompare(a.project.reviewedOn) : 0) ||
    a.project.name.localeCompare(b.project.name, 'zh-CN') || a.project.id.localeCompare(b.project.id),
  );
}
