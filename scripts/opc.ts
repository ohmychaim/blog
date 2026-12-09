import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';
import type { OpcAssessment, OpcCatalog, OpcChanges, OpcContent, OpcEvent, OpcNote, OpcPerson, OpcProject, OpcSnapshot, OpcSource } from '../src/lib/opc-model';

const markdown = new MarkdownIt({ html: false, linkify: false });
const scales = ['self-reported-solo', 'candidate', 'small-team', 'out-of-scope'];
const eventTypes = ['launch', 'update', 'review', 'revenue', 'pivot', 'sale', 'shutdown', 'discussion'];
function fail(path: string, message: string): never { throw new Error(`${path}: ${message}`); }
function obj(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(path, 'expected an object');
  return value as Record<string, unknown>;
}
function str(value: unknown, path: string): string {
  if (typeof value !== 'string' || !value.trim()) fail(path, 'expected a non-empty string');
  return value;
}
function nullable(value: unknown, path: string): string | null { return value === null ? null : str(value, path); }
function arr(value: unknown, path: string): unknown[] { if (!Array.isArray(value)) fail(path, 'expected an array'); return value; }
function list(value: unknown, path: string): string[] { return arr(value, path).map((x, i) => str(x, `${path}[${i}]`)); }
function unique(values: string[], path: string): void { if (new Set(values).size !== values.length) fail(path, 'duplicate value'); }
function id(value: unknown, path: string): string { const s = str(value, path); if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)) fail(path, 'expected a lowercase stable ID'); return s; }
function ids(value: unknown, path: string): string[] { const a = arr(value, path).map((x, i) => id(x, `${path}[${i}]`)); unique(a, path); return a; }
function one(value: unknown, options: string[], path: string): string { const s = str(value, path); if (!options.includes(s)) fail(path, 'invalid value'); return s; }
function day(value: unknown, path: string): string {
  const s = str(value, path);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isFinite(Date.parse(`${s}T00:00:00Z`)) || new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) !== s) fail(path, 'expected a real calendar date');
  return s;
}
function dateOrNull(value: unknown, path: string): string | null { return value === null ? null : day(value, path); }
function timestamp(value: unknown, path: string): string {
  const s = str(value, path);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(s) || !Number.isFinite(Date.parse(s))) fail(path, 'expected an ISO timestamp with timezone');
  day(s.slice(0, 10), path);
  return s;
}
function url(value: unknown, path: string): string {
  const s = str(value, path);
  try { const u = new URL(s); if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) fail(path, 'expected an HTTP(S) URL without credentials'); } catch { fail(path, 'expected an HTTP(S) URL without credentials'); }
  return s;
}
export function normalizeOpcSourceUrl(value: string, trackingParams: string[] = []): string {
  const u = new URL(url(value, 'url'));
  for (const param of trackingParams) u.searchParams.delete(param);
  return u.toString();
}
function ref(values: string[], known: Set<string>, path: string, required = false): void {
  if (required && !values.length) fail(path, 'requires at least one reference');
  for (const value of values) if (!known.has(value)) fail(path, `unknown ID ${value}`);
}
function observed(o: Record<string, unknown>, path: string, collectedAt: string): void {
  id(o.id, `${path}.id`);
  const first = timestamp(o.firstSeenAt, `${path}.firstSeenAt`), last = timestamp(o.lastSeenAt, `${path}.lastSeenAt`);
  if (Date.parse(first) > Date.parse(last) || Date.parse(last) > Date.parse(collectedAt)) fail(path, 'observation times must be ordered and no later than collectedAt');
}
function checkChanges(changes: OpcChanges, snapshot: OpcSnapshot): void {
  for (const key of ['people', 'projects', 'events'] as const) ref(changes[key], new Set(snapshot[key].map(x => x.id)), `data/opc.json.changes.${key}`);
  const pairs = changes.eventSources.map(x => `${x.eventId}\0${x.sourceId}`); unique(pairs, 'data/opc.json.changes.eventSources');
  for (const pair of changes.eventSources) {
    const event = snapshot.events.find(x => x.id === pair.eventId);
    if (!event || !event.sources.some(x => x.sourceId === pair.sourceId)) fail('data/opc.json.changes.eventSources', 'unknown event/source association');
    if (changes.events.includes(pair.eventId)) fail('data/opc.json.changes.eventSources', 'new event sources are not additions to existing events');
  }
  if (snapshot.baseline && (changes.people.length || changes.projects.length || changes.events.length || changes.eventSources.length)) fail('data/opc.json.changes', 'baseline must not claim incremental changes');
}
export function validateOpcSnapshot(input: unknown): OpcSnapshot {
  const p = 'data/opc.json', s = obj(input, p);
  if (s.schemaVersion !== 1) fail(`${p}.schemaVersion`, 'expected 1');
  const start = day(s.windowStart, `${p}.windowStart`), end = day(s.windowEnd, `${p}.windowEnd`);
  if (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`) !== 29 * 86400000) fail(`${p}.windowStart`, 'must be 29 days before windowEnd');
  const tz = str(s.timezone, `${p}.timezone`);
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); } catch { fail(`${p}.timezone`, 'invalid timezone'); }
  const collectedAt = timestamp(s.collectedAt, `${p}.collectedAt`);
  const localDay = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(collectedAt));
  if (end > localDay) fail(`${p}.windowEnd`, 'cannot be after collection date');
  for (const [i, x] of arr(s.channels, `${p}.channels`).entries()) { const c = obj(x, `${p}.channels[${i}]`); str(c.name, `${p}.channels[${i}].name`); list(c.urls, `${p}.channels[${i}].urls`).forEach((u, j) => url(u, `${p}.channels[${i}].urls[${j}]`)); str(c.coverage, `${p}.channels[${i}].coverage`); }
  list(s.limitations, `${p}.limitations`);
  if (s.rawLeadCount !== null && (!Number.isSafeInteger(s.rawLeadCount) || (s.rawLeadCount as number) < 0)) fail(`${p}.rawLeadCount`, 'expected a non-negative integer or null');
  if (typeof s.baseline !== 'boolean') fail(`${p}.baseline`, 'expected a boolean');
  const sources = arr(s.sources, `${p}.sources`).map((x, i) => {
    const q = `${p}.sources[${i}]`, a = obj(x, q);
    id(a.id, `${q}.id`); str(a.title, `${q}.title`); url(a.url, `${q}.url`); list(a.discoveryUrls, `${q}.discoveryUrls`).forEach((u, j) => url(u, `${q}.discoveryUrls[${j}]`)); str(a.platform, `${q}.platform`); nullable(a.author, `${q}.author`); dateOrNull(a.publishedOn, `${q}.publishedOn`);
    const t = timestamp(a.collectedAt, `${q}.collectedAt`); if (Date.parse(t) > Date.parse(collectedAt)) fail(`${q}.collectedAt`, 'after snapshot collection');
    const sourceDay = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
    if (a.publishedOn !== null && (a.publishedOn as string) > sourceDay) fail(`${q}.publishedOn`, 'after source collection');
    if (a.publications !== undefined) {
      const publications = arr(a.publications, `${q}.publications`).map((value, index) => {
        const path = `${q}.publications[${index}]`, publication = obj(value, path);
        const publishedOn = day(publication.publishedOn, `${path}.publishedOn`);
        if (publishedOn > sourceDay) fail(`${path}.publishedOn`, 'after source collection');
        str(publication.title, `${path}.title`);
        return id(publication.id, `${path}.id`);
      });
      unique(publications, `${q}.publications.id`);
    }
    one(a.kind, ['original', 'repost'], `${q}.kind`); if (a.originalSourceId !== null) id(a.originalSourceId, `${q}.originalSourceId`);
    if (typeof a.firstParty !== 'boolean') fail(`${q}.firstParty`, 'expected a boolean'); str(a.scope, `${q}.scope`);
    if (a.kind === 'original' && a.originalSourceId !== null) fail(`${q}.originalSourceId`, 'original cannot reference another original');
    return a as unknown as OpcSource;
  });
  unique(sources.map(x => x.id), `${p}.sources.id`); unique(sources.map(x => normalizeOpcSourceUrl(x.url)), `${p}.sources.url`);
  const sourceIds = new Set(sources.map(x => x.id));
  for (const source of sources) if (source.originalSourceId !== null && (!sourceIds.has(source.originalSourceId) || sources.find(x => x.id === source.originalSourceId)?.kind !== 'original')) fail(`${p}.sources.${source.id}.originalSourceId`, 'must reference an original source');
  const people = arr(s.people, `${p}.people`).map((x, i) => {
    const q = `${p}.people[${i}]`, a = obj(x, q); observed(a, q, collectedAt); str(a.name, `${q}.name`); url(a.url, `${q}.url`); list(a.aliases, `${q}.aliases`); ref(ids(a.sourceIds, `${q}.sourceIds`), sourceIds, `${q}.sourceIds`, true);
    for (const [j, v] of arr(a.accounts, `${q}.accounts`).entries()) { const b = obj(v, `${q}.accounts[${j}]`); url(b.url, `${q}.accounts[${j}].url`); ref(ids(b.sourceIds, `${q}.accounts[${j}].sourceIds`), sourceIds, `${q}.accounts[${j}].sourceIds`, true); }
    return a as unknown as OpcPerson;
  });
  unique(people.map(x => x.id), `${p}.people.id`); const personIds = new Set(people.map(x => x.id));
  const projects = arr(s.projects, `${p}.projects`).map((x, i) => {
    const q = `${p}.projects[${i}]`, a = obj(x, q); observed(a, q, collectedAt); str(a.name, `${q}.name`); url(a.url, `${q}.url`); str(a.industry, `${q}.industry`); nullable(a.stage, `${q}.stage`); nullable(a.businessModel, `${q}.businessModel`); ref(ids(a.sourceIds, `${q}.sourceIds`), sourceIds, `${q}.sourceIds`, true);
    const operators = arr(a.operators, `${q}.operators`); for (const [j, v] of operators.entries()) { const b = obj(v, `${q}.operators[${j}]`); ref([id(b.personId, `${q}.operators[${j}].personId`)], personIds, `${q}.operators[${j}].personId`); str(b.role, `${q}.operators[${j}].role`); ref(ids(b.sourceIds, `${q}.operators[${j}].sourceIds`), sourceIds, `${q}.operators[${j}].sourceIds`, true); }
    const assessments = arr(a.assessments, `${q}.assessments`); if (!assessments.length) fail(`${q}.assessments`, 'requires at least one assessment');
    for (const [j, v] of assessments.entries()) { const r = `${q}.assessments[${j}]`, b = obj(v, r); id(b.id, `${r}.id`); one(b.status, scales, `${r}.status`); const asOf = day(b.asOf, `${r}.asOf`), checked = day(b.checkedOn, `${r}.checkedOn`), evidence = dateOrNull(b.evidenceOn, `${r}.evidenceOn`); if (asOf > checked || checked > localDay || (evidence !== null && evidence > checked)) fail(r, 'assessment dates are out of order'); const refs = ids(b.sourceIds, `${r}.sourceIds`); ref(refs, sourceIds, `${r}.sourceIds`, true); str(b.note, `${r}.note`); if (b.status === 'self-reported-solo' && !refs.some(id => sources.some(source => source.id === id && source.kind === 'original' && source.firstParty))) fail(r, 'self-reported solo requires original first-party evidence'); }
    unique(assessments.map((v, j) => id(obj(v, `${q}.assessments[${j}]`).id, `${q}.assessments[${j}].id`)), `${q}.assessments.id`);
    return a as unknown as OpcProject;
  });
  unique(projects.map(x => x.id), `${p}.projects.id`); const projectIds = new Set(projects.map(x => x.id));
  const events = arr(s.events, `${p}.events`).map((x, i) => {
    const q = `${p}.events[${i}]`, a = obj(x, q); observed(a, q, collectedAt); one(a.type, eventTypes, `${q}.type`); const occurred = dateOrNull(a.occurredOn, `${q}.occurredOn`); one(a.dateBasis, ['occurred', 'published', 'unknown'], `${q}.dateBasis`); if ((occurred === null) !== (a.dateBasis === 'unknown')) fail(q, 'dateBasis must match occurredOn'); if (occurred !== null && occurred > localDay) fail(`${q}.occurredOn`, 'after collection');
    ref(ids(a.personIds, `${q}.personIds`), personIds, `${q}.personIds`); const eventProjects = ids(a.projectIds, `${q}.projectIds`); ref(eventProjects, projectIds, `${q}.projectIds`);
    const pairs: string[] = []; for (const [j, v] of arr(a.assessments, `${q}.assessments`).entries()) { const r = `${q}.assessments[${j}]`, b = obj(v, r), projectId = id(b.projectId, `${r}.projectId`), assessmentId = id(b.assessmentId, `${r}.assessmentId`); const project = projects.find(x => x.id === projectId), assessment = project?.assessments.find(x => x.id === assessmentId); if (!eventProjects.includes(projectId) || !assessment) fail(r, 'unknown project assessment'); if (occurred !== null && assessment.asOf > occurred) fail(r, 'assessment applies after event'); pairs.push(projectId); } unique(pairs, `${q}.assessments`);
    if (eventProjects.some(id => !pairs.includes(id))) fail(`${q}.assessments`, 'each project requires its historical assessment');
    const sourceRoles: string[] = [], evidenceIds: string[] = [], publicationDates: string[] = [];
    for (const [j, v] of arr(a.sources, `${q}.sources`).entries()) {
      const r = `${q}.sources[${j}]`, b = obj(v, r), sourceId = id(b.sourceId, `${r}.sourceId`);
      ref([sourceId], sourceIds, r);
      const source = sources.find(source => source.id === sourceId)!;
      const role = one(b.role, ['discovery', 'evidence', 'both'], `${r}.role`);
      const publication = b.publicationId === undefined ? undefined : source.publications?.find(entry => entry.id === id(b.publicationId, `${r}.publicationId`));
      if (b.publicationId !== undefined && !publication) fail(`${r}.publicationId`, 'unknown source publication');
      if (role !== 'discovery') {
        evidenceIds.push(sourceId);
        const publishedOn = publication?.publishedOn ?? source.publishedOn;
        if (source.kind === 'original' && publishedOn !== null) publicationDates.push(publishedOn);
      }
      sourceRoles.push(sourceId);
    }
    unique(sourceRoles, `${q}.sources`);
    if (!evidenceIds.length) fail(`${q}.sources`, 'requires evidence');
    if (a.dateBasis === 'published' && !publicationDates.includes(occurred!)) fail(`${q}.dateBasis`, 'published date requires matching original evidence');
    str(a.fact, `${q}.fact`); for (const [j, v] of arr(a.metrics, `${q}.metrics`).entries()) {
      const r = `${q}.metrics[${j}]`, b = obj(v, r); one(b.type, ['revenue', 'profit', 'mrr', 'arr', 'gmv', 'users', 'funding'], `${r}.type`);
      const number = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0;
      if (!number(b.value)) { const range = obj(b.value, `${r}.value`); if (!number(range.min) || !number(range.max) || (range.min as number) > (range.max as number)) fail(`${r}.value`, 'expected a non-negative value or ordered range'); }
      if (b.type === 'users') { if (b.currency !== null) str(b.currency, `${r}.currency`); } else str(b.currency, `${r}.currency`);
      str(b.period, `${r}.period`); one(b.basis, ['self-reported', 'estimated', 'reported'], `${r}.basis`);
      const metricSources = ids(b.sourceIds, `${r}.sourceIds`); ref(metricSources, sourceIds, `${r}.sourceIds`, true);
      if (metricSources.some(id => !evidenceIds.includes(id))) fail(`${r}.sourceIds`, 'metric sources must be event evidence');
    }
    return a as unknown as OpcEvent;
  });
  unique(events.map(x => x.id), `${p}.events.id`);
  const c = obj(s.changes, `${p}.changes`); const changes: OpcChanges = { people: ids(c.people, `${p}.changes.people`), projects: ids(c.projects, `${p}.changes.projects`), events: ids(c.events, `${p}.changes.events`), eventSources: arr(c.eventSources, `${p}.changes.eventSources`).map((x, i) => { const r = `${p}.changes.eventSources[${i}]`, a = obj(x, r); return { eventId: id(a.eventId, `${r}.eventId`), sourceId: id(a.sourceId, `${r}.sourceId`) }; }) };
  const snapshot = { ...s, people, projects, events, sources, changes } as unknown as OpcSnapshot; checkChanges(changes, snapshot); return snapshot;
}
function validateContent(input: unknown, snapshot: OpcSnapshot): OpcContent {
  const content = obj(input, 'content/opc.json');
  for (const key of ['people', 'projects', 'events'] as const) {
    const notes = obj(content[key], `content/opc.json.${key}`), known = new Set(snapshot[key].map(x => x.id));
    for (const keyId of Object.keys(notes)) if (!known.has(keyId)) fail(`content/opc.json.${key}.${keyId}`, 'unknown ID');
    for (const entity of snapshot[key]) {
      const p = `content/opc.json.${key}.${entity.id}`, note = obj(notes[entity.id], p);
      for (const field of ['title', 'summary', 'notes'] as const) { const text = str(note[field], `${p}.${field}`); if (!/[\u3400-\u9fff]/u.test(text)) fail(`${p}.${field}`, 'requires Chinese text'); }
      if (note.audience !== null) str(note.audience, `${p}.audience`); list(note.tags, `${p}.tags`); day(note.reviewedOn, `${p}.reviewedOn`);
      if (key === 'projects') {
        one(note.summaryBasis, ['stated', 'inferred', 'unclear'], `${p}.summaryBasis`);
        for (const [field, limit] of [['summary', 90], ['outlook', 120]] as const) {
          const text = str(note[field], `${p}.${field}`);
          if (!/[\u3400-\u9fff]/u.test(text)) fail(`${p}.${field}`, 'requires Chinese text');
          if (text.length > limit || /[\r\n]/u.test(text)) fail(`${p}.${field}`, `must be a single concise line of at most ${limit} characters`);
        }
      }
    }
  }
  return content as unknown as OpcContent;
}
export function buildOpcCatalog(input: unknown, contentInput: unknown): OpcCatalog {
  const snapshot = validateOpcSnapshot(input), content = validateContent(contentInput, snapshot);
  const render = <T extends OpcNote>(note: T) => {
    const notesHtml = sanitizeHtml(markdown.render(note.notes), { allowedTags: ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'a', 'em', 'strong', 's', 'hr', 'br'], allowedAttributes: { a: ['href', 'title'] }, allowedSchemes: ['http', 'https', 'mailto'], allowProtocolRelative: false });
    const notesText = markdown.utils.unescapeAll(sanitizeHtml(notesHtml, { allowedTags: [], allowedAttributes: {}, textFilter: text => text + ' ' })).replace(/\s+/g, ' ').trim();
    return { ...note, notesHtml, searchText: [note.title, note.summary, note.audience, notesText, ...note.tags, 'outlook' in note ? note.outlook : ''].filter(Boolean).join(' ').toLowerCase() };
  };
  return { ...snapshot, people: snapshot.people.map(x => ({ ...x, ...render(content.people[x.id]) })), projects: snapshot.projects.map(x => ({ ...x, ...render(content.projects[x.id]) })), events: snapshot.events.map(x => ({ ...x, ...render(content.events[x.id]) })) };
}
export async function buildOpc(root = process.cwd()): Promise<OpcCatalog> {
  const read = async (path: string): Promise<unknown> => { try { return JSON.parse(await readFile(join(root, path), 'utf8')); } catch (error) { throw new Error(`${path}: ${error instanceof Error ? error.message : 'cannot read JSON'}`); } };
  return buildOpcCatalog(await read('data/opc.json'), await read('content/opc.json'));
}
export function compareOpcSnapshots(previous: OpcSnapshot, next: OpcSnapshot): OpcChanges {
  const old = validateOpcSnapshot(previous), current = validateOpcSnapshot(next);
  for (const key of ['people', 'projects', 'events'] as const) for (const record of old[key]) { const replacement = current[key].find(x => x.id === record.id); if (!replacement) fail(`data/opc.json.${key}`, `cannot delete ${record.id}`); if (replacement.firstSeenAt !== record.firstSeenAt) fail(`data/opc.json.${key}.${record.id}.firstSeenAt`, 'cannot change first observation'); if (Date.parse(replacement.lastSeenAt) < Date.parse(record.lastSeenAt)) fail(`data/opc.json.${key}.${record.id}.lastSeenAt`, 'cannot move observation backward'); }
  for (const source of old.sources) if (!current.sources.some(x => x.id === source.id)) fail('data/opc.json.sources', `cannot delete ${source.id}`);
  for (const project of old.projects) {
    const replacement = current.projects.find(x => x.id === project.id)!;
    for (const assessment of project.assessments) {
      const retained = replacement.assessments.find(x => x.id === assessment.id);
      if (!retained) fail(`data/opc.json.projects.${project.id}.assessments`, `cannot delete ${assessment.id}`);
      if (retained.asOf !== assessment.asOf || retained.status !== assessment.status) fail(`data/opc.json.projects.${project.id}.assessments.${assessment.id}`, 'cannot overwrite historical assessment');
      for (const sourceId of assessment.sourceIds) if (!retained.sourceIds.includes(sourceId)) fail(`data/opc.json.projects.${project.id}.assessments.${assessment.id}`, `cannot delete evidence ${sourceId}`);
    }
  }
  const result: OpcChanges = { people: [], projects: [], events: [], eventSources: [] };
  for (const key of ['people', 'projects', 'events'] as const) { const known = new Set(old[key].map(x => x.id)); result[key] = current[key].filter(x => !known.has(x.id)).map(x => x.id).sort(); }
  for (const event of old.events) {
    const replacement = current.events.find(x => x.id === event.id)!;
    const oldSources = new Set(event.sources.map(x => x.sourceId));
    for (const source of event.sources) if (!replacement.sources.some(x => x.sourceId === source.sourceId)) fail(`data/opc.json.events.${event.id}.sources`, `cannot delete ${source.sourceId}`);
    for (const source of event.sources) if (source.publicationId !== replacement.sources.find(x => x.sourceId === source.sourceId)?.publicationId) fail(`data/opc.json.events.${event.id}.sources`, 'cannot replace historical source publication');
    for (const link of event.assessments) if (!replacement.assessments.some(x => x.projectId === link.projectId && x.assessmentId === link.assessmentId)) fail(`data/opc.json.events.${event.id}.assessments`, `cannot overwrite historical assessment for ${link.projectId}`);
    for (const source of replacement.sources) if (!oldSources.has(source.sourceId)) result.eventSources.push({ eventId: event.id, sourceId: source.sourceId });
  }
  result.eventSources.sort((a, b) => a.eventId.localeCompare(b.eventId) || a.sourceId.localeCompare(b.sourceId)); return result;
}
