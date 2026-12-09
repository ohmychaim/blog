export type OpcView = 'events' | 'projects' | 'people';
export type OpcScale = 'self-reported-solo' | 'candidate' | 'small-team' | 'out-of-scope';
export type OpcEventType = 'launch' | 'update' | 'review' | 'revenue' | 'pivot' | 'sale' | 'shutdown' | 'discussion';
export interface OpcObserved { id: string; firstSeenAt: string; lastSeenAt: string }
export interface OpcSource {
  id: string;
  title: string;
  url: string;
  discoveryUrls: string[];
  platform: string;
  author: string | null;
  publishedOn: string | null;
  publications?: { id: string; title: string; publishedOn: string }[];
  collectedAt: string;
  kind: 'original' | 'repost';
  originalSourceId: string | null;
  firstParty: boolean;
  scope: string;
}
export interface OpcPerson extends OpcObserved {
  name: string;
  url: string;
  aliases: string[];
  accounts: { url: string; sourceIds: string[] }[];
  sourceIds: string[];
}
export interface OpcAssessment {
  id: string;
  status: OpcScale;
  asOf: string;
  checkedOn: string;
  evidenceOn: string | null;
  sourceIds: string[];
  note: string;
}
export interface OpcProject extends OpcObserved {
  name: string;
  url: string;
  operators: { personId: string; role: string; sourceIds: string[] }[];
  industry: string;
  stage: string | null;
  businessModel: string | null;
  sourceIds: string[];
  assessments: OpcAssessment[];
}
export interface OpcMetric {
  type: 'revenue' | 'profit' | 'mrr' | 'arr' | 'gmv' | 'users' | 'funding';
  value: number | { min: number; max: number };
  currency: string | null;
  period: string;
  basis: 'self-reported' | 'estimated' | 'reported';
  sourceIds: string[];
}
export interface OpcEvent extends OpcObserved {
  type: OpcEventType;
  occurredOn: string | null;
  dateBasis: 'occurred' | 'published' | 'unknown';
  personIds: string[];
  projectIds: string[];
  assessments: { projectId: string; assessmentId: string }[];
  sources: { sourceId: string; role: 'discovery' | 'evidence' | 'both'; publicationId?: string }[];
  fact: string;
  metrics: OpcMetric[];
}
export interface OpcChanges {
  people: string[];
  projects: string[];
  events: string[];
  eventSources: { eventId: string; sourceId: string }[];
}
export interface OpcSnapshot {
  schemaVersion: 1;
  windowStart: string;
  windowEnd: string;
  timezone: string;
  collectedAt: string;
  channels: { name: string; urls: string[]; coverage: string }[];
  limitations: string[];
  rawLeadCount: number | null;
  baseline: boolean;
  changes: OpcChanges;
  people: OpcPerson[];
  projects: OpcProject[];
  events: OpcEvent[];
  sources: OpcSource[];
}
export interface OpcNote {
  title: string;
  summary: string;
  audience: string | null;
  notes: string;
  tags: string[];
  reviewedOn: string;
}
export type OpcSummaryBasis = 'stated' | 'inferred' | 'unclear';
export interface OpcProjectNote extends OpcNote {
  summaryBasis: OpcSummaryBasis;
  outlook: string;
}
export interface OpcContent {
  people: Record<string, OpcNote>;
  projects: Record<string, OpcProjectNote>;
  events: Record<string, OpcNote>;
}
export interface OpcPresentation extends OpcNote {
  notesHtml: string;
  searchText: string;
}
export type OpcProjectPresentation = OpcPresentation & OpcProjectNote;
export interface OpcCatalog extends Omit<OpcSnapshot, 'people' | 'projects' | 'events'> {
  people: (OpcPerson & OpcPresentation)[];
  projects: (OpcProject & OpcProjectPresentation)[];
  events: (OpcEvent & OpcPresentation)[];
}
