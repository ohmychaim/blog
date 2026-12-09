import type { OpcAssessment, OpcCatalog, OpcEventType, OpcFilters, OpcScale, OpcView } from './opc-model';

export const scaleLabels: Record<OpcScale, string> = {
  'self-reported-solo': '本人／官方称单人运营', candidate: '候选，规模待核实', 'small-team': '小团队', 'out-of-scope': '范围外',
};
export const eventTypeLabels: Record<OpcEventType, string> = {
  launch: '发布', update: '更新', review: '复盘', revenue: '收入', pivot: '转型', sale: '出售', shutdown: '停运', discussion: '讨论',
};
export const viewLabels: Record<OpcView, string> = { events: '近期动态', projects: '项目', people: '人物' };
export interface OpcRow {
  id: string;
  kind: OpcView;
  title: string;
  summary: string;
  searchText: string;
  projectIds: string[];
  personIds: string[];
  industries: string[];
  scales: OpcScale[];
  date: string | null;
}
export function parseOpcView(hash: string): OpcView {
  const query = hash.split('?')[1] ?? '';
  const view = new URLSearchParams(query).get('view');
  return view === 'projects' || view === 'people' ? view : 'events';
}
export function opcHash(view: OpcView): string { return view === 'events' ? '#opc' : `#opc?view=${view}`; }
export function recentWindow(end: string): { windowStart: string; windowEnd: string } {
  const date = new Date(`${end}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 29);
  return { windowStart: date.toISOString().slice(0, 10), windowEnd: end };
}
export function isOpcStale(catalog: OpcCatalog, now = new Date()): boolean {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: catalog.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return today > catalog.windowEnd;
}
function currentAssessment(assessments: readonly OpcAssessment[]): OpcAssessment {
  return assessments.reduce((latest, item) => item.asOf > latest.asOf || (item.asOf === latest.asOf && (item.checkedOn > latest.checkedOn || (item.checkedOn === latest.checkedOn && item.id < latest.id))) ? item : latest);
}
export function buildOpcRows(catalog: OpcCatalog): Record<OpcView, OpcRow[]> {
  const projectById = new Map(catalog.projects.map(project => [project.id, project]));
  const personById = new Map(catalog.people.map(person => [person.id, person]));
  const unique = (items: string[]) => [...new Set(items)];
  const projectsByPerson = new Map<string, string[]>();
  for (const project of catalog.projects) for (const operator of project.operators) {
    const projects = projectsByPerson.get(operator.personId) ?? [];
    projects.push(project.id); projectsByPerson.set(operator.personId, projects);
  }
  const projectRow = (ids: string[]) => ids.flatMap(id => { const item = projectById.get(id); return item ? [item] : []; });
  const personRow = (ids: string[]) => ids.flatMap(id => { const item = personById.get(id); return item ? [item] : []; });
  const people: OpcRow[] = catalog.people.map(person => {
    const projectIds = unique(projectsByPerson.get(person.id) ?? []), projects = projectRow(projectIds);
    return { id: person.id, kind: 'people', title: person.title, summary: person.summary, projectIds, personIds: [person.id], industries: unique(projects.map(x => x.industry)), scales: [...new Set(projects.map(x => currentAssessment(x.assessments).status))], date: null,
      searchText: [person.searchText, person.name, ...person.aliases, ...projects.flatMap(x => [x.name, x.searchText])].join(' ').toLowerCase() };
  });
  const projects: OpcRow[] = catalog.projects.map(project => {
    const personIds = unique(project.operators.map(x => x.personId)), people = personRow(personIds);
    return { id: project.id, kind: 'projects', title: project.title, summary: project.summary, projectIds: [project.id], personIds, industries: [project.industry], scales: [currentAssessment(project.assessments).status], date: null,
      searchText: [project.searchText, project.name, project.industry, project.businessModel, ...people.flatMap(x => [x.name, x.searchText, ...x.aliases])].filter(Boolean).join(' ').toLowerCase() };
  });
  const events: OpcRow[] = catalog.events.map(event => {
    const eventProjects = projectRow(event.projectIds), people = personRow(event.personIds);
    const scales = event.assessments.flatMap(link => { const assessment = projectById.get(link.projectId)?.assessments.find(x => x.id === link.assessmentId); return assessment ? [assessment.status] : []; });
    return { id: event.id, kind: 'events', title: event.title, summary: event.summary, projectIds: [...event.projectIds], personIds: [...event.personIds], industries: unique(eventProjects.map(x => x.industry)), scales: [...new Set(scales)], date: event.occurredOn,
      searchText: [event.searchText, event.fact, ...eventProjects.flatMap(x => [x.name, x.searchText, x.industry]), ...people.flatMap(x => [x.name, x.searchText, ...x.aliases])].join(' ').toLowerCase() };
  });
  const byTitle = (a: OpcRow, b: OpcRow) => a.title.localeCompare(b.title, 'zh-CN') || a.id.localeCompare(b.id);
  events.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || a.id.localeCompare(b.id));
  projects.sort(byTitle); people.sort(byTitle);
  return { events, projects, people };
}
export function filterOpcRows(rows: readonly OpcRow[], view: OpcView, filters: OpcFilters, catalog: OpcCatalog): { items: OpcRow[]; undated: OpcRow[] } {
  const query = filters.query.trim().toLowerCase(), projects = new Map(catalog.projects.map(x => [x.id, x])), events = new Map(catalog.events.map(x => [x.id, x]));
  const matches = (row: OpcRow): boolean => {
    if (query && !row.searchText.includes(query)) return false;
    const event = view === 'events' ? events.get(row.id) : undefined;
    if (event && filters.eventType && event.type !== filters.eventType) return false;
    if (event && row.projectIds.length === 0) return !filters.industry && (!filters.scale || filters.scale === 'all');
    const matchesProject = row.projectIds.some(id => {
      const project = projects.get(id); if (!project) return false;
      const link = event?.assessments.find(x => x.projectId === id);
      const status = event ? project.assessments.find(x => x.id === link?.assessmentId)?.status : currentAssessment(project.assessments).status;
      if (filters.industry && project.industry !== filters.industry) return false;
      return filters.scale === 'all' || (filters.scale ? status === filters.scale : status === 'candidate' || status === 'self-reported-solo');
    });
    if (!matchesProject) return false;
    return true;
  };
  const selected = rows.filter(matches);
  if (view !== 'events') return { items: selected, undated: [] };
  return { items: selected.filter(row => row.date !== null && (filters.range === 'all' || (row.date >= catalog.windowStart && row.date <= catalog.windowEnd))), undated: selected.filter(row => row.date === null) };
}
