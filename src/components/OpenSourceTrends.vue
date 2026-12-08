<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { TrendCatalog, TrendProject, TrendView } from '../lib/trends';
import ShelfIcon from './ShelfIcon.vue';

const props = defineProps<{ catalog: TrendCatalog; active: boolean; collected: ReadonlySet<string> }>();
const view = defineModel<TrendView>('view', { required: true });
const monthId = ref(props.catalog.defaultMonth);
const query = ref('');
const category = ref('');
const uncollectedOnly = ref(false);
const selected = ref<TrendProject | null>(null);
let trigger: HTMLElement | null = null;
const labels: Record<TrendView, string> = { growth: '增长榜', new: '本月新发现', highlights: '月度精选' };
const number = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });
const monthLabel = (value: string) => `${value.slice(0, 4)} 年 ${Number(value.slice(5))} 月`;
const month = computed(() => props.catalog.months.find(item => item.month === monthId.value)!);
const monthOptions = [...props.catalog.months].reverse().map(item => ({ title: monthLabel(item.month) + (item.complete ? '' : ' · 进行中'), value: item.month }));
const categories = computed(() => [...new Set(month.value.entries.map(item => item.category))].sort((a, b) => a.localeCompare(b, 'zh-CN')));
const isCollected = (repository: string) => props.collected.has(repository.toLowerCase());
const matches = computed(() => {
  const text = query.value.trim().toLowerCase();
  return month.value.entries.filter(item =>
    (view.value === 'growth' || (view.value === 'new' ? item.isNew : item.highlight !== null)) &&
    (!text || `${item.repository} ${item.summary} ${item.category} ${item.highlight ?? ''}`.toLowerCase().includes(text)) &&
    (!category.value || item.category === category.value) &&
    (!uncollectedOnly.value || !isCollected(item.repository)),
  );
});
const hasFilters = computed(() => Boolean(query.value.trim() || category.value || uncollectedOnly.value));
const history = computed(() => selected.value ? props.catalog.months.map(period => ({
  month: period.month,
  complete: period.complete,
  through: period.through,
  project: period.entries.find(item => item.repository.toLowerCase() === selected.value!.repository.toLowerCase()),
})) : []);
function growth(item: TrendProject) { return `${item.approximate ? '约 ' : ''}+${number.format(item.starsGained)}`; }
function pace(item: TrendProject) {
  if (item.paceChange === null) return '无可比记录';
  return `${item.comparisonApproximate ? '约 ' : ''}${item.paceChange > 0 ? '+' : ''}${item.paceChange.toFixed(1)}%`;
}
function reset() { query.value = ''; category.value = ''; uncollectedOnly.value = false; }
function changeMonth(value: string) {
  monthId.value = value;
  window.location.hash = `trends?month=${value}`;
}
function syncMonth() {
  if (!props.active) return;
  const requested = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('month');
  monthId.value = props.catalog.months.some(item => item.month === requested) ? requested! : props.catalog.defaultMonth;
}
function openProject(project: TrendProject, event: MouseEvent) { trigger = event.currentTarget as HTMLElement; selected.value = project; }
function restoreFocus() { if (props.active && trigger?.isConnected) trigger.focus(); trigger = null; }
watch(monthId, () => { selected.value = null; });
watch(() => props.active, active => {
  selected.value = null;
  if (active) { view.value = 'growth'; syncMonth(); }
});
onMounted(() => { syncMonth(); window.addEventListener('hashchange', syncMonth); });
onBeforeUnmount(() => window.removeEventListener('hashchange', syncMonth));
</script>

<template>
  <section class="trends-library" aria-labelledby="trends-heading">
    <div class="intro trends-intro">
      <div><div class="eyebrow mono">OPEN SOURCE / MONTHLY</div><h1 id="trends-heading">开源趋势</h1><p>按月看增长，发现下一件值得了解的工具。</p></div>
      <VSelect id="trend-month" :model-value="monthId" :items="monthOptions" label="月份" aria-label="趋势月份" class="trend-month" variant="outlined" density="compact" hide-details bg-color="white" @update:model-value="changeMonth" />
    </div>
    <div class="trend-context">
      <span class="trend-period">{{ monthLabel(month.month) }}</span><span v-if="!month.complete" class="trend-partial">进行中 · 截至 {{ month.through }}</span><span v-else>完整月 · {{ month.days }} 天</span>
      <span>{{ month.entries.length }} 个观察项目</span><a :href="month.sourceUrl" target="_blank" rel="noopener noreferrer">查看来源 <ShelfIcon name="arrow" /></a>
    </div>
    <p class="trend-scope">范围：Trendshift 当月热度榜候选，按新增 Star 重新排序，并非全 GitHub 增长榜。“约”表示来源使用缩写，保留原有精度。</p>
    <div class="search-row">
      <div class="search"><ShelfIcon name="search" /><input id="trend-search" v-model="query" type="search" aria-label="搜索趋势项目" placeholder="搜索项目、用途或分类…" autocomplete="off"></div>
    </div>
    <div class="filters trend-filters">
      <VSelect id="trend-category" :model-value="category || null" :items="categories" class="filter-control" label="用途分类" placeholder="所有分类" persistent-placeholder aria-label="趋势用途分类" variant="outlined" density="compact" hide-details clearable bg-color="white" @update:model-value="category = $event ?? ''" />
      <label class="trend-checkbox"><input v-model="uncollectedOnly" id="trend-uncollected" type="checkbox">只看未收藏</label>
      <button v-if="hasFilters" class="reset" @click="reset">清除筛选</button>
    </div>
    <div class="results-heading"><h2>{{ labels[view] }} <span aria-live="polite" id="trend-result-count">{{ matches.length }} 项</span></h2><span class="trend-sort-note">{{ view === 'growth' ? '按当月新增 Star 降序' : '按月增量排列' }}</span></div>
    <p v-if="view === 'new'" class="trend-view-note">{{ month.month === catalog.months[0]?.month ? '本月是观察基线，无法判断此前是否出现过，因此不标记为新发现。可切换后续月份查看首次收录。' : '首次收录指首次进入本观察集，不代表仓库本月创建或首次走红；未入选其他月份也不代表没有增长。' }}</p>
    <div v-if="view === 'highlights'" class="trend-overview"><ShelfIcon name="leaf" /><p>{{ month.overview }}</p></div>
    <div v-if="!matches.length" class="empty"><ShelfIcon name="search" /><h3>{{ hasFilters ? '没有匹配的趋势项目' : '本月没有可展示的项目' }}</h3><p>{{ hasFilters ? '试试其他关键词，或减少筛选条件。' : '可切换月份或返回增长榜查看观察项目。' }}</p><VBtn v-if="hasFilters" color="primary" variant="outlined" @click="reset">清除筛选</VBtn><VBtn v-else color="primary" variant="outlined" @click="view = 'growth'">查看增长榜</VBtn></div>
    <div v-else-if="view === 'growth'" class="trend-ranking">
      <table class="trend-table"><caption class="sr-only">{{ monthLabel(month.month) }} 观察项目 Star 增长排名</caption><thead><tr><th scope="col">排名</th><th scope="col">项目与用途</th><th scope="col">当月新增 Star</th><th scope="col">日均新增</th><th scope="col">日均较上月</th></tr></thead>
        <tbody><tr v-for="project in matches" :key="project.repository" class="trend-row">
          <td class="trend-rank" :class="{ 'trend-top': project.rank <= 3 }"><span>{{ String(project.rank).padStart(2, '0') }}</span></td>
          <td class="trend-project"><button class="project-title" @click="openProject(project, $event)">{{ project.repository }}</button><p>{{ project.summary }}</p><div class="trend-badges"><span>{{ project.category }}</span><span v-if="isCollected(project.repository)" class="trend-collected">已收藏</span><span v-if="project.isNew">首次收录</span><span v-if="project.highlight">月度精选</span></div></td>
          <td class="trend-growth" data-label="当月新增 Star">{{ growth(project) }}</td><td class="trend-daily" data-label="日均新增">{{ project.approximate ? '约 ' : '' }}{{ number.format(project.dailyAverage) }}<small> / 天</small></td><td class="trend-pace" data-label="日均较上月">{{ pace(project) }}</td>
        </tr></tbody>
      </table>
    </div>
    <div v-else class="project-grid trend-cards">
      <article v-for="project in matches" :key="project.repository" class="project-card trend-card">
        <div class="trend-card-top"><span class="trend-card-rank">增长 #{{ project.rank }}</span><span class="trend-growth">{{ growth(project) }}</span></div>
        <button class="project-title" @click="openProject(project, $event)">{{ project.repository }}</button><p class="trend-card-summary">{{ project.summary }}</p>
        <div v-if="view === 'highlights'" class="personal-note"><span>关注理由</span>{{ project.highlight }}</div>
        <div v-else class="personal-note"><span>首次收录</span>{{ monthLabel(project.firstSeenMonth) }} 进入月度观察集。</div>
        <div class="trend-badges"><span>{{ project.category }}</span><span v-if="isCollected(project.repository)" class="trend-collected">已收藏</span></div>
      </article>
    </div>
    <details class="trend-method"><summary>数据口径与更新方式</summary><p>增长数字来自对应月份的公开页面；日均新增为月增量除以统计天数。日均较上月仅在相邻月份均有观测且上月增量大于零时计算，表示增长速度变化，不是累计 Star 增长率。缺少月初 Star 基数时不推算增长率。</p><p>候选由来源的热度榜选出，排名由本页按 Star 增量重新计算。历史用途介绍可能反映采集时的项目状态；精选提供用途判断，不将增长归因于未经核实的事件。每月初整理上一月，进行中月份不与完整月份混淆。</p></details>
    <footer class="footer"><span>数据采集：<time :datetime="month.observedAt">{{ month.observedAt.slice(0, 10) }}</time> · 用途整理：{{ catalog.reviewedAt }}</span><a href="https://trendshift.io/" target="_blank" rel="noopener noreferrer">趋势来源：Trendshift <ShelfIcon name="arrow" /></a></footer>
    <VDialog :model-value="selected !== null" max-width="880" scrollable class="shelf-dialog" :content-props="{ 'aria-labelledby': 'trend-detail-title' }" @update:model-value="value => { if (!value) selected = null; }" @after-leave="restoreFocus">
      <div v-if="selected" class="detail-shell">
        <header class="dialog-header"><span>项目观察 / {{ monthLabel(month.month) }}</span><VBtn icon size="small" aria-label="关闭趋势详情" @click="selected = null"><ShelfIcon name="close" /></VBtn></header>
        <div class="detail-scroll trend-detail">
          <h2 id="trend-detail-title">{{ selected.repository }}</h2><div class="trend-badges"><span>{{ selected.category }}</span><span v-if="isCollected(selected.repository)" class="trend-collected">已收藏</span></div>
          <h3>用途</h3><p class="prose">{{ selected.summary }}</p><p class="trend-view-note">用途资料整理于 {{ catalog.reviewedAt }}，不代表该历史月份的功能状态。</p>
          <template v-if="selected.highlight"><h3>本月关注理由</h3><p class="prose">{{ selected.highlight }}</p></template>
          <div class="trend-detail-stats"><div><strong>{{ growth(selected) }}</strong><span>{{ month.complete ? '当月新增 Star' : '截至 ' + month.through }}</span></div><div><strong>{{ selected.approximate ? '约 ' : '' }}{{ number.format(selected.dailyAverage) }}</strong><span>日均新增 · {{ month.days }} 天</span></div><div><strong>{{ pace(selected) }}</strong><span>日均较上月</span></div></div>
          <h3>月度观察记录</h3><p class="trend-view-note">首次观察：{{ monthLabel(selected.firstSeenMonth) }}{{ selected.firstSeenMonth === catalog.months[0]?.month ? '（观察基线）' : '' }}。未收录表示本观察集没有该月记录，不代表零增长。</p>
          <table class="trend-history"><thead><tr><th scope="col">月份</th><th scope="col">新增 Star</th><th scope="col">统计范围</th></tr></thead><tbody><tr v-for="record in history" :key="record.month"><th scope="row">{{ record.month }}</th><td>{{ record.project ? growth(record.project) : '未收录' }}</td><td>{{ record.complete ? '完整月' : '截至 ' + record.through }}</td></tr></tbody></table>
          <div class="trend-detail-links"><VBtn color="primary" variant="flat" :href="'https://github.com/' + selected!.repository" target="_blank" rel="noopener noreferrer">查看 GitHub <ShelfIcon name="arrow" /></VBtn><a :href="selected!.sourceUrl" target="_blank" rel="noopener noreferrer">Trendshift 项目来源 <ShelfIcon name="arrow" /></a></div>
        </div>
      </div>
    </VDialog>
  </section>
</template>

<style scoped>
.trends-library { min-width: 0; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
.trends-intro { align-items: center; gap: 20px; }
.trend-month { flex: 0 0 230px; max-width: 260px; }
.trend-context { display: flex; align-items: center; flex-wrap: wrap; gap: 10px 18px; padding: 12px 16px; border: 1px solid var(--line); background: #edf2fa; border-radius: 10px; color: var(--muted); font-size: 12px; }
.trend-context a { margin-left: auto; }
.trend-context .v-icon, .trend-detail-links .v-icon { width: 14px; height: 14px; }
.trend-period { font-weight: 650; color: var(--ink); }
.trend-partial { color: #7b5a24; }
.trend-scope, .trend-view-note, .trend-sort-note { color: var(--muted); font-size: 11px; line-height: 1.8; }
.trend-scope { margin: 10px 0 18px; }
.trend-checkbox { display: inline-flex; align-items: center; gap: 7px; font-size: 12px; cursor: pointer; }
.trend-checkbox input { accent-color: #345c43; width: 15px; height: 15px; }
.trend-filters { align-items: center; }
.trend-ranking { border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background: white; }
.trend-table { border-collapse: collapse; width: 100%; font-size: 12px; }
.trend-table thead { background: #f0f3f6; color: var(--muted); }
.trend-table th { padding: 12px; font-weight: 500; white-space: nowrap; text-align: right; }
.trend-table th:nth-child(2) { text-align: left; }
.trend-table td { padding: 16px 12px; border-top: 1px solid var(--line); vertical-align: top; }
.trend-table tbody tr:hover { background: #fafbf9; }
.trend-rank { width: 54px; color: var(--muted); text-align: center; font: 13px ui-monospace, monospace; }
.trend-rank span { display: inline-flex; width: 28px; height: 28px; align-items: center; justify-content: center; border-radius: 7px; background: #f1f3f6; }
.trend-top span { background: #e6eddf; color: #36553a; }
.trend-project { width: 55%; }
.trend-project .project-title, .trend-card .project-title { white-space: normal; overflow-wrap: anywhere; text-align: left; line-height: 1.6; }
.trend-project p { margin: 5px 0 8px; color: var(--muted); line-height: 1.75; }
.trend-growth { color: #36553a; font-weight: 650; font-variant-numeric: tabular-nums; white-space: nowrap; }
.trend-table .trend-growth, .trend-daily, .trend-pace { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.trend-daily small { color: var(--muted); }
.trend-pace { color: var(--muted); font-size: 11px; }
.trend-badges { display: flex; flex-wrap: wrap; gap: 5px; font-size: 10px; color: var(--muted); }
.trend-badges span { padding: 2px 6px; border-radius: 4px; background: #f0f2f6; }
.trend-badges .trend-collected { color: #36553a; background: #e6eddf; }
.trend-overview { display: flex; align-items: flex-start; gap: 10px; background: #edf2fa; padding: 14px; border-radius: 10px; margin-bottom: 16px; }
.trend-overview p { margin: 0; font-size: 12px; line-height: 1.8; }
.trend-card-top { display: flex; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
.trend-card-rank { color: var(--muted); font-size: 11px; }
.trend-card-summary { font-size: 12px; line-height: 1.8; color: var(--muted); margin: 10px 0; }
.trend-card .trend-badges { margin-top: 12px; }
.trend-method { margin-top: 24px; font-size: 11px; color: var(--muted); line-height: 1.9; }
.trend-method summary { cursor: pointer; font-weight: 600; }
.trend-method p { margin: 8px 0; }
.trend-detail { padding: 24px; }
.trend-detail h2 { font-size: 21px; overflow-wrap: anywhere; margin-bottom: 10px; }
.trend-detail h3 { font-size: 13px; margin: 24px 0 10px; }
.trend-detail-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 24px; padding: 16px; background: #edf2fa; border-radius: 10px; }
.trend-detail-stats strong, .trend-detail-stats span { display: block; }
.trend-detail-stats strong { font-size: 18px; margin-bottom: 6px; }
.trend-detail-stats span { font-size: 10px; color: var(--muted); }
.trend-history { width: 100%; border-collapse: collapse; font-size: 12px; }
.trend-history th, .trend-history td { padding: 9px; text-align: left; border-bottom: 1px solid var(--line); font-weight: 400; }
.trend-history thead { color: var(--muted); background: #f0f3f6; }
.trend-detail-links { display: flex; align-items: center; flex-wrap: wrap; gap: 16px; margin-top: 24px; font-size: 12px; }
@media (max-width: 1000px) { .trend-project { width: 45%; } .trend-table td, .trend-table th { padding-left: 8px; padding-right: 8px; } }
@media (max-width: 760px) {
  .trends-intro { flex-direction: column; align-items: stretch; }
  .trend-month { flex-basis: auto; max-width: none; }
  .trend-context { gap: 6px 12px; padding: 10px 12px; }
  .trend-context a { margin-left: 0; }
  .trend-ranking { border: 0; background: transparent; overflow: visible; }
  .trend-table, .trend-table tbody { display: block; }
  .trend-table thead { display: none; }
  .trend-table .trend-row { display: grid; grid-template-columns: 36px 1fr; border: 1px solid var(--line); border-radius: 10px; background: white; padding: 12px; margin-bottom: 10px; }
  .trend-table td { border: 0; padding: 4px; }
  .trend-rank, .trend-project { width: auto; }
  .trend-table .trend-growth, .trend-table .trend-daily, .trend-table .trend-pace { grid-column: 2; display: flex; justify-content: space-between; text-align: left; gap: 8px; }
  .trend-table td[data-label]::before { content: attr(data-label); color: var(--muted); font-size: 11px; font-weight: 400; }
  .trend-daily small { display: none; }
  .trend-sort-note { max-width: 120px; text-align: right; }
  .trend-detail { padding: 16px; }
  .trend-detail-stats { grid-template-columns: 1fr; }
  .trend-history { font-size: 11px; }
}
</style>
