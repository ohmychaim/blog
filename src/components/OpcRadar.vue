<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import type { OpcCatalog, OpcFilters, OpcView } from '../lib/opc-model';
import { buildOpcRows, eventTypeLabels, filterOpcRows, isOpcStale, scaleLabels, viewLabels } from '../lib/opc';
import type { OpcRow } from '../lib/opc';
import ShelfIcon from './ShelfIcon.vue';
import OpcDetail from './OpcDetail.vue';

const props = defineProps<{ catalog: OpcCatalog; active: boolean }>();
const view = defineModel<OpcView>('view', { required: true });
const filters = reactive<OpcFilters>({ query: '', industry: '', scale: '', eventType: '', range: 'recent' });
const page = ref(1);
const undatedPage = ref(1);
const selected = ref<{ kind: OpcView; id: string } | null>(null);
const searchInput = ref<HTMLInputElement | null>(null);
let trigger: HTMLElement | null = null;
const pageSize = 24;
const rows = computed(() => buildOpcRows(props.catalog));
const matches = computed(() => filterOpcRows(rows.value[view.value], view.value, filters, props.catalog));
const counts = computed(() => {
  const items = matches.value.items;
  const projectIds = new Set(items.flatMap(row => view.value === 'projects' ? [row.id] : row.projectIds));
  const personIds = new Set(items.flatMap(row => view.value === 'people' ? [row.id] : row.personIds));
  const eventIds = new Set(view.value === 'events' ? items.map(row => row.id) : props.catalog.events.filter(event => view.value === 'projects' ? event.projectIds.some(id => projectIds.has(id)) : event.personIds.some(id => personIds.has(id))).map(event => event.id));
  return { events: eventIds.size, projects: projectIds.size, people: personIds.size };
});
const industries = computed(() => [...new Set(props.catalog.projects.map(project => project.industry))].sort((a, b) => a.localeCompare(b, 'zh-CN')));
const pages = computed(() => Math.ceil(matches.value.items.length / pageSize));
const undatedPages = computed(() => Math.ceil(matches.value.undated.length / pageSize));
const visible = computed(() => matches.value.items.slice((page.value - 1) * pageSize, page.value * pageSize));
const visibleUndated = computed(() => matches.value.undated.slice((undatedPage.value - 1) * pageSize, undatedPage.value * pageSize));
const hasFilters = computed(() => Boolean(filters.query.trim() || filters.industry || filters.scale || (view.value === 'events' && (filters.eventType || filters.range !== 'recent'))));
const emptyCatalog = computed(() => !props.catalog.events.length && !props.catalog.projects.length && !props.catalog.people.length);
const stale = computed(() => isOpcStale(props.catalog));
function reset() { Object.assign(filters, { query: '', industry: '', scale: '', eventType: '', range: 'recent' }); }
function open(row: OpcRow, event: MouseEvent) { trigger = event.currentTarget as HTMLElement; selected.value = { kind: row.kind, id: row.id }; }
function restoreFocus() { if (props.active && trigger?.isConnected) trigger.focus(); trigger = null; }
function keydown(event: KeyboardEvent) {
  if (!props.active || selected.value || event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.isComposing) return;
  if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="dialog"]')) return;
  event.preventDefault(); searchInput.value?.focus();
}
function projectBusiness(id: string) { return props.catalog.projects.find(item => item.id === id)?.businessModel ?? '未知'; }
function projectName(id: string) { return props.catalog.projects.find(item => item.id === id)?.name ?? id; }
function personName(id: string) { return props.catalog.people.find(item => item.id === id)?.name ?? id; }
function rowScales(row: OpcRow) {
  if (row.kind === 'events') {
    const event = props.catalog.events.find(item => item.id === row.id);
    return (event?.assessments ?? []).map(ref => {
      const project = props.catalog.projects.find(item => item.id === ref.projectId);
      const assessment = project?.assessments.find(item => item.id === ref.assessmentId);
      return assessment ? `${project!.name}：${scaleLabels[assessment.status]}` : '';
    }).filter(Boolean);
  }
  return row.scales.map(scale => scaleLabels[scale]);
}
watch([view, () => filters.query, () => filters.industry, () => filters.scale, () => filters.eventType, () => filters.range], () => { page.value = 1; undatedPage.value = 1; });
watch(() => props.active, active => { if (!active) { selected.value = null; trigger = null; } });
onMounted(() => window.addEventListener('keydown', keydown));
onBeforeUnmount(() => window.removeEventListener('keydown', keydown));
</script>

<template>
  <section class="opc" aria-labelledby="opc-heading">
    <header class="module-header">
      <h1 id="opc-heading">一人公司</h1>
      <span class="module-meta">已采集窗口 {{ catalog.windowStart }} — {{ catalog.windowEnd }} · {{ catalog.timezone }} · 采集于 {{ catalog.collectedAt }}</span>
      <details class="module-help"><summary>数据说明</summary><div class="module-help-content">
        <p>OPC 指一人公司／单人主导经营。资料为人工观察，不代表实时或全面覆盖；经营规模是项目在特定时间的判断，自述并非认证。</p>
        <p>窗口截至 {{ catalog.windowEnd }}，含首尾日期；原始线索数：{{ catalog.rawLeadCount ?? '未统计' }}。{{ catalog.baseline ? '本次为观察基线。' : '本次新增：人物 ' + catalog.changes.people.length + '、项目 ' + catalog.changes.projects.length + '、事件 ' + catalog.changes.events.length + '；已有事件新增来源关联 ' + catalog.changes.eventSources.length + '。' }}</p>
        <p v-for="channel in catalog.channels" :key="channel.name"><strong>{{ channel.name }}</strong>：{{ channel.coverage }} <a v-for="url in channel.urls" :key="url" :href="url" target="_blank" rel="noopener noreferrer">{{ url }}</a></p>
        <p v-for="limit in catalog.limitations" :key="limit">{{ limit }}</p>
      </div></details>
    </header>
    <p v-if="stale" class="notice">资料截至 {{ catalog.windowEnd }}，尚未覆盖此后的日期。</p>
    <div class="search-row"><div class="search"><ShelfIcon name="search" /><input id="opc-search" ref="searchInput" v-model="filters.query" type="search" aria-label="搜索一人公司" placeholder="搜索人物、项目或动态…" autocomplete="off"></div></div>
    <div class="filters opc-filters">
      <VSelect v-model="filters.scale" :items="[{ title: '默认：单人自述及待核实', value: '' }, { title: '全部规模', value: 'all' }, ...Object.entries(scaleLabels).map(([value, title]) => ({ value, title }))]" class="filter-control" label="经营规模" aria-label="经营规模" variant="outlined" density="compact" rounded="lg" hide-details bg-color="white" />
      <template v-if="view === 'events'"><VSelect v-model="filters.eventType" :items="[{ title: '全部类型', value: '' }, ...Object.entries(eventTypeLabels).map(([value, title]) => ({ value, title }))]" class="filter-control" label="事件类型" aria-label="事件类型" variant="outlined" density="compact" rounded="lg" hide-details bg-color="white" /><VSelect v-model="filters.range" :items="[{ title: '已采集窗口', value: 'recent' }, { title: '全部已收录', value: 'all' }]" class="filter-control" label="日期范围" aria-label="日期范围" variant="outlined" density="compact" rounded="lg" hide-details bg-color="white" /></template>
      <button v-if="hasFilters" class="reset" @click="reset">清除筛选</button>
    </div>
    <div v-if="industries.length" class="industries" aria-label="行业筛选"><span>行业</span><button v-for="industry in industries" :key="industry" :class="{ chosen: filters.industry === industry }" :aria-pressed="filters.industry === industry" @click="filters.industry = filters.industry === industry ? '' : industry">{{ industry }}</button></div>
    <div class="results-heading"><h2>{{ viewLabels[view] }} <span aria-live="polite">{{ matches.items.length }} 项</span></h2><span class="counts">动态 {{ counts.events }} · 项目 {{ counts.projects }} · 人物 {{ counts.people }}</span></div>
    <div v-if="emptyCatalog" class="empty"><ShelfIcon name="inbox" /><h3>尚未收录 OPC 资料</h3><p>资料将随人工研究整理更新。</p></div>
    <div v-else-if="!matches.items.length && !matches.undated.length" class="empty"><ShelfIcon name="search" /><h3>{{ hasFilters ? '没有匹配的资料' : '当前范围没有已收录资料' }}</h3><p>{{ hasFilters ? '试试其他关键词或减少筛选条件。' : '可查看其他视图或全部已收录动态。' }}</p><VBtn v-if="hasFilters" color="primary" variant="outlined" @click="reset">清除筛选</VBtn></div>
    <template v-else>
      <div class="opc-list"><article v-for="row in visible" :key="row.id" class="opc-row"><div class="row-date">{{ row.date || (view === 'events' ? '日期待核实' : '') }}</div><div class="row-body"><button class="project-title row-title" @click="open(row, $event)">{{ row.title }}</button><p>{{ row.summary }}</p><div v-if="view === 'projects'" class="row-relations">商业模式：{{ projectBusiness(row.id) }}<template v-if="row.personIds.length"> · {{ row.personIds.map(personName).join('、') }}</template></div><div v-else class="row-relations">{{ row.personIds.filter(id => view !== 'people' || id !== row.id).map(personName).join('、') }}<template v-if="view === 'events' && row.personIds.length && row.projectIds.length"> · </template>{{ row.projectIds.map(projectName).join('、') }}</div><div class="badges"><span v-for="industry in row.industries" :key="industry">{{ industry }}</span><span v-for="scale in rowScales(row)" :key="scale">{{ scale }}</span></div></div></article></div>
      <div v-if="pages > 1" class="pagination"><VBtn variant="text" size="small" :disabled="page <= 1" @click="page--">上一页</VBtn><span>第 {{ page }} / {{ pages }} 页</span><VBtn variant="text" size="small" :disabled="page >= pages" @click="page++">下一页</VBtn></div>
      <section v-if="view === 'events' && matches.undated.length" class="undated"><h3>日期待核实 <span>{{ matches.undated.length }} 项</span></h3><p>这些线索不计入近期动态数量。</p><div class="opc-list"><article v-for="row in visibleUndated" :key="row.id" class="opc-row"><div class="row-date">日期待核实</div><div class="row-body"><button class="project-title row-title" @click="open(row, $event)">{{ row.title }}</button><p>{{ row.summary }}</p><div class="row-relations">{{ row.personIds.map(personName).join('、') }} · {{ row.projectIds.map(projectName).join('、') }}</div><div class="badges"><span v-for="scale in rowScales(row)" :key="scale">{{ scale }}</span></div></div></article></div><div v-if="undatedPages > 1" class="pagination"><VBtn variant="text" size="small" :disabled="undatedPage <= 1" @click="undatedPage--">上一页</VBtn><span>第 {{ undatedPage }} / {{ undatedPages }} 页</span><VBtn variant="text" size="small" :disabled="undatedPage >= undatedPages" @click="undatedPage++">下一页</VBtn></div></section>
    </template>
    <OpcDetail v-model="selected" :catalog="catalog" :active="active" @closed="restoreFocus" />
  </section>
</template>

<style scoped>
.opc { min-width: 0; }
.notice { color: #805a25; font-size: 12px; margin: 0 0 12px; }
.module-help-content a { display: inline-block; margin-left: 6px; overflow-wrap: anywhere; }
.opc-filters { align-items: center; }
.opc-filters .filter-control { min-width: 150px; max-width: 240px; }
.industries { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin: 0 0 16px; font-size: 11px; color: var(--muted); }
.industries button { border: 1px solid var(--line); border-radius: 6px; padding: 4px 8px; background: white; color: inherit; cursor: pointer; }
.industries button.chosen { background: #e6eddf; border-color: #779378; color: #36553a; }
.counts { color: var(--muted); font-size: 11px; }
.opc-list { border: 1px solid var(--line); border-radius: 12px; background: white; overflow: hidden; }
.opc-row { display: grid; grid-template-columns: 105px minmax(0, 1fr); gap: 12px; padding: 14px; border-bottom: 1px solid var(--line); font-size: 12px; }
.opc-row:last-child { border-bottom: 0; }
.row-date, .row-relations { color: var(--muted); font-size: 11px; }
.row-body { min-width: 0; }.row-title { text-align: left; white-space: normal; overflow-wrap: anywhere; }.row-body p { margin: 5px 0; color: var(--muted); line-height: 1.7; overflow-wrap: anywhere; }
.badges { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 7px; }.badges span { padding: 2px 6px; border-radius: 4px; background: #f0f2f6; color: #526157; font-size: 10px; }
.pagination { display: flex; align-items: center; justify-content: center; gap: 8px; color: var(--muted); font-size: 11px; margin: 10px 0; }
.undated { margin-top: 24px; }.undated h3 { font-size: 14px; }.undated h3 span, .undated p { color: var(--muted); font-size: 11px; font-weight: normal; }.undated p { margin: 6px 0 10px; }
@media (max-width: 600px) { .opc-filters .filter-control { min-width: 130px; flex: 1 1 130px; }.opc-row { grid-template-columns: 1fr; gap: 4px; padding: 12px; }.counts { text-align: right; }.results-heading { gap: 8px; } }
</style>
