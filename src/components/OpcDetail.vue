<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import type { OpcAssessment, OpcCatalog, OpcMetric, OpcSource, OpcView } from '../lib/opc-model';
import { eventTypeLabels, opcProjectCategory, scaleLabels, summaryBasisLabels, viewLabels } from '../lib/opc';
import ShelfIcon from './ShelfIcon.vue';

const props = defineProps<{ catalog: OpcCatalog; active: boolean }>();
const selected = defineModel<{ kind: OpcView; id: string } | null>({ required: true });
const emit = defineEmits<{ closed: [] }>();
const titleElement = ref<HTMLElement | null>(null);
const history = ref<{ kind: OpcView; id: string }[]>([]);
const person = computed(() => selected.value?.kind === 'people' ? props.catalog.people.find(item => item.id === selected.value!.id) : undefined);
const project = computed(() => selected.value?.kind === 'projects' ? props.catalog.projects.find(item => item.id === selected.value!.id) : undefined);
const event = computed(() => selected.value?.kind === 'events' ? props.catalog.events.find(item => item.id === selected.value!.id) : undefined);
const item = computed(() => person.value ?? project.value ?? event.value);
const relatedPeople = computed(() => person.value ? [] : props.catalog.people.filter(p => event.value ? event.value.personIds.includes(p.id) : project.value?.operators.some(o => o.personId === p.id)));
const relatedProjects = computed(() => project.value ? [] : props.catalog.projects.filter(p => event.value ? event.value.projectIds.includes(p.id) : p.operators.some(o => o.personId === person.value?.id)));
const relatedEvents = computed(() => event.value ? [] : props.catalog.events.filter(e => person.value ? e.personIds.includes(person.value.id) : e.projectIds.includes(project.value?.id ?? '')));
const assessments = computed(() => project.value ? [...project.value.assessments].sort((a, b) => b.asOf.localeCompare(a.asOf) || a.id.localeCompare(b.id)) : []);
const eventAssessments = computed(() => event.value?.projectIds.map(id => {
  const related = props.catalog.projects.find(p => p.id === id);
  const reference = event.value?.assessments.find(a => a.projectId === id);
  return { project: related, assessment: related?.assessments.find(a => a.id === reference?.assessmentId) };
}) ?? []);
const sources = computed(() => {
  const ids = new Set<string>();
  if (person.value) { person.value.sourceIds.forEach(id => ids.add(id)); person.value.accounts.forEach(account => account.sourceIds.forEach(id => ids.add(id))); }
  if (project.value) { project.value.sourceIds.forEach(id => ids.add(id)); project.value.operators.forEach(operator => operator.sourceIds.forEach(id => ids.add(id))); project.value.assessments.forEach(assessment => assessment.sourceIds.forEach(id => ids.add(id))); }
  if (event.value) { event.value.sources.forEach(source => ids.add(source.sourceId)); event.value.metrics.forEach(metric => metric.sourceIds.forEach(id => ids.add(id))); eventAssessments.value.forEach(({ assessment }) => assessment?.sourceIds.forEach(id => ids.add(id))); }
  return props.catalog.sources.filter(source => ids.has(source.id));
});
const metricNames: Record<OpcMetric['type'], string> = { revenue: '收入', profit: '利润', mrr: '月经常性收入（MRR）', arr: '年经常性收入（ARR）', gmv: '交易额', users: '用户量', funding: '融资' };
const metricBasis: Record<OpcMetric['basis'], string> = { 'self-reported': '自报', estimated: '估算', reported: '报道' };
const formatNumber = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 10 });
function metricValue(metric: OpcMetric) { const value = typeof metric.value === 'number' ? formatNumber.format(metric.value) : `${formatNumber.format(metric.value.min)}–${formatNumber.format(metric.value.max)}`; return `${metric.currency ? metric.currency + ' ' : ''}${value} · ${metric.period} · ${metricBasis[metric.basis]}`; }
function sourceTitle(id: string) { return props.catalog.sources.find(source => source.id === id)?.title ?? id; }
function sourceRole(source: OpcSource) { const role = event.value?.sources.find(ref => ref.sourceId === source.id)?.role; return role === 'both' ? '发现渠道及原始依据' : role === 'discovery' ? '发现渠道' : role === 'evidence' ? '依据' : '关联证据'; }
function navigate(kind: OpcView, id: string) { if (selected.value) history.value.push(selected.value); selected.value = { kind, id }; void nextTick(() => titleElement.value?.focus()); }
function back() { selected.value = history.value.pop() ?? selected.value; void nextTick(() => titleElement.value?.focus()); }
function close() { selected.value = null; }
function afterLeave() { history.value = []; emit('closed'); }
function assessmentSources(assessment: OpcAssessment) { return assessment.sourceIds.map(sourceTitle).join('、') || '未提供'; }
watch(() => props.active, active => { if (!active) close(); });
</script>

<template>
  <VDialog :model-value="selected !== null" max-width="880" scrollable class="shelf-dialog" :content-props="{ 'aria-labelledby': 'opc-detail-title' }" @update:model-value="value => { if (!value) close(); }" @after-leave="afterLeave">
    <div v-if="item && selected" class="detail-shell">
      <header class="dialog-header"><span>{{ viewLabels[selected.kind] }}详情</span><div class="header-actions"><VBtn v-if="history.length" variant="text" size="small" aria-label="返回上一条详情" @click="back">返回</VBtn><VBtn icon size="small" aria-label="关闭详情" @click="close"><ShelfIcon name="close" /></VBtn></div></header>
      <div class="detail-scroll opc-detail">
        <h2 id="opc-detail-title" ref="titleElement" tabindex="-1">{{ item.title }}</h2>
        <h3 v-if="project">{{ summaryBasisLabels[project.summaryBasis] }}</h3><p class="summary">{{ item.summary }}</p>
        <template v-if="project"><h3>前景推测</h3><p>{{ project.outlook }}</p><p class="observed">基于公开介绍推测，尚不代表需求、付费意愿或经营结果已获验证。</p></template>
        <div v-if="event" class="metadata"><span>{{ eventTypeLabels[event.type] }}</span><span>{{ event.occurredOn ?? '日期待核实' }} · {{ event.dateBasis === 'occurred' ? '发生日期' : event.dateBasis === 'published' ? '原始发布日期' : '日期未知' }}</span></div>
        <div v-if="project" class="metadata"><span>{{ opcProjectCategory(project) }}</span><span>阶段：{{ project.stage ?? '未知' }}</span><span>当前规模：{{ assessments[0] ? scaleLabels[assessments[0].status] : '未知' }}</span></div>
        <div v-if="person && person.aliases.length" class="metadata"><span>别名：{{ person.aliases.join('、') }}</span></div>
        <div v-if="item.tags.length" class="tags"><span v-for="tag in item.tags" :key="tag" class="tag">{{ tag }}</span></div>
        <template v-if="project"><h3>用途与经营</h3><p>目标用户：{{ project.audience ?? '未知' }}</p><p>商业模式：{{ project.businessModel ?? '未知' }}</p><p v-for="operator in project.operators" :key="operator.personId">角色：{{ catalog.people.find(p => p.id === operator.personId)?.name ?? operator.personId }} · {{ operator.role }}</p></template>
        <template v-if="event"><h3>事件事实</h3><p>{{ event.fact }}</p><h3>事件时的项目规模判断</h3><div v-for="entry in eventAssessments" :key="entry.project?.id" class="assessment"><strong>{{ entry.project?.name ?? '未知项目' }}：{{ entry.assessment ? scaleLabels[entry.assessment.status] : '未记录判断' }}</strong><template v-if="entry.assessment"><p>适用 {{ entry.assessment.asOf }} · 证据日期 {{ entry.assessment.evidenceOn ?? '未知' }} · 核实 {{ entry.assessment.checkedOn }}</p><p>{{ entry.assessment.note }}</p><p>依据：{{ assessmentSources(entry.assessment) }}</p></template></div></template>
        <template v-if="item.notes"><h3>整理与限制</h3><div class="notes" v-html="item.notesHtml"></div></template>
        <template v-if="event && event.metrics.length"><h3>经营指标</h3><div v-for="(metric, index) in event.metrics" :key="index" class="metric"><strong>{{ metricNames[metric.type] }}</strong> {{ metricValue(metric) }}<p>来源：{{ metric.sourceIds.map(sourceTitle).join('、') }}</p></div></template>
        <template v-if="project && assessments.length"><h3>规模判断记录</h3><div v-for="assessment in assessments" :key="assessment.id" class="assessment"><strong>{{ scaleLabels[assessment.status] }}</strong><p>适用 {{ assessment.asOf }} · 证据日期 {{ assessment.evidenceOn ?? '未知' }} · 核实 {{ assessment.checkedOn }}</p><p>{{ assessment.note }}</p><p>依据：{{ assessmentSources(assessment) }}</p></div></template>
        <details v-if="relatedPeople.length || relatedProjects.length || relatedEvents.length" class="module-help"><summary>关联资料</summary>
        <template v-if="relatedPeople.length"><h3>关联人物</h3><div class="links"><button v-for="related in relatedPeople" :key="related.id" @click="navigate('people', related.id)">{{ related.name }}</button></div></template>
        <template v-if="relatedProjects.length"><h3>关联项目</h3><div class="links"><button v-for="related in relatedProjects" :key="related.id" @click="navigate('projects', related.id)">{{ related.name }}</button></div></template>
        <template v-if="relatedEvents.length"><h3>已收录动态</h3><div class="links"><button v-for="related in relatedEvents" :key="related.id" @click="navigate('events', related.id)">{{ related.occurredOn ?? '日期待核实' }} · {{ related.title }}</button></div></template>
        </details>
        <template v-if="person || project"><h3>公开主页</h3><p><a :href="(person ?? project)!.url" target="_blank" rel="noopener noreferrer">{{ (person ?? project)!.url }}</a></p><p v-for="account in person?.accounts ?? []" :key="account.url"><a :href="account.url" target="_blank" rel="noopener noreferrer">{{ account.url }}</a></p></template>
        <template v-if="sources.length"><h3>来源与发现渠道</h3><div v-for="source in sources" :key="source.id" class="source"><strong>{{ source.title }}</strong><p>{{ sourceRole(source) }} · {{ source.kind === 'original' ? '原始来源' : '转载' }} · {{ source.firstParty ? '一手资料' : '第三方资料' }} · {{ source.platform }} · 作者 {{ source.author ?? '未知' }}</p><p>页面发布 {{ source.publishedOn ?? '未知' }} · 采集 {{ source.collectedAt }}</p><p v-for="publication in source.publications?.filter(entry => !event || event.sources.some(ref => ref.sourceId === source.id && ref.publicationId === entry.id))" :key="publication.id">进展发布 {{ publication.publishedOn }} · {{ publication.title }}</p><p>读取范围：{{ source.scope }}</p><p><a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.url }}</a></p><p v-for="url in source.discoveryUrls" :key="url">发现链接：<a :href="url" target="_blank" rel="noopener noreferrer">{{ url }}</a></p><p v-if="source.originalSourceId">原始来源：<a v-if="catalog.sources.find(s => s.id === source.originalSourceId)" :href="catalog.sources.find(s => s.id === source.originalSourceId)!.url" target="_blank" rel="noopener noreferrer">{{ sourceTitle(source.originalSourceId) }}</a></p></div></template>
        <p class="observed">首次发现 {{ item.firstSeenAt }} · 最近观察 {{ item.lastSeenAt }} · 整理 {{ item.reviewedOn }}</p>
      </div>
    </div>
  </VDialog>
</template>

<style scoped>
.header-actions { display: flex; align-items: center; gap: 4px; }.opc-detail { padding: 24px; font-size: 12px; line-height: 1.8; overflow-wrap: anywhere; }.opc-detail h2 { font-size: 21px; line-height: 1.4; }.opc-detail h3 { font-size: 13px; margin: 22px 0 8px; }.opc-detail p { margin: 4px 0; }.summary, .observed { color: var(--muted); }.metadata { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }.metadata span { background: #f0f2f6; color: #526157; padding: 2px 7px; border-radius: 4px; font-size: 11px; }.assessment, .source, .metric { border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; margin: 8px 0; }.assessment p, .source p, .metric p { color: var(--muted); font-size: 11px; }.links { display: flex; flex-wrap: wrap; gap: 7px; }.links button { border: 1px solid var(--line); border-radius: 6px; padding: 5px 8px; color: #365c43; text-align: left; cursor: pointer; }.links button:hover { background: #e6eddf; }.opc-detail a { color: #365c43; overflow-wrap: anywhere; }.observed { margin-top: 24px !important; font-size: 11px; }.notes :deep(p) { margin: 6px 0; }.notes :deep(a) { overflow-wrap: anywhere; }
@media (max-width: 600px) { .opc-detail { padding: 16px; }.opc-detail h2 { font-size: 18px; } }
</style>
