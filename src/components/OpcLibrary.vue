<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import type { OpcCatalog, OpcView } from '../lib/opc-model';
import { buildOpcProjects, filterOpcProjects, scaleLabels } from '../lib/opc';
import type { OpcProjectEntry, OpcProjectFilters } from '../lib/opc';
import ShelfIcon from './ShelfIcon.vue';
import OpcDetail from './OpcDetail.vue';

const props = defineProps<{ catalog: OpcCatalog; active: boolean; categories: { name: string; count: number; color: string }[] }>();
const category = defineModel<string>('category', { required: true });
const filters = reactive<Omit<OpcProjectFilters, 'category'>>({ query: '', tag: '', scale: '', sort: 'name' });
const view = ref<'grid' | 'list'>('grid');
const page = ref(1);
const pageSize = 24;
const selected = ref<{ kind: OpcView; id: string } | null>(null);
const searchInput = ref<HTMLInputElement | null>(null);
const resultsHeading = ref<HTMLElement | null>(null);
let trigger: HTMLElement | null = null;
const projects = computed(() => buildOpcProjects(props.catalog));
const matches = computed(() => filterOpcProjects(projects.value, { ...filters, category: category.value }));
const pages = computed(() => Math.ceil(matches.value.length / pageSize));
const visible = computed(() => matches.value.slice((page.value - 1) * pageSize, page.value * pageSize));
const hasFilters = computed(() => Boolean(filters.query.trim() || category.value || filters.tag || filters.scale));
const categoryItems = computed(() => props.categories.map(({ name, count }) => ({ title: `${name} (${count})`, value: name })));
const categoryColors = computed(() => new Map(props.categories.map(item => [item.name, item.color])));
const tags = computed(() => {
  const counts = new Map<string, number>();
  for (const project of props.catalog.projects) {
    for (const tag of new Set(project.tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts].sort(([a], [b]) => a.localeCompare(b, 'zh-CN')).map(([value, count]) => ({ title: `${value} (${count})`, value }));
});
const scaleItems = Object.entries(scaleLabels).map(([value, title]) => ({ value, title }));
function reset() { Object.assign(filters, { query: '', tag: '', scale: '' }); category.value = ''; }
function open(entry: OpcProjectEntry, event: MouseEvent) { trigger = event.currentTarget as HTMLElement; selected.value = { kind: 'projects', id: entry.project.id }; }
function restoreFocus() { if (props.active && trigger?.isConnected) trigger.focus(); trigger = null; }
function toggleTag(tag: string) { filters.tag = filters.tag === tag ? '' : tag; }
async function changePage(value: number) { page.value = value; await nextTick(); resultsHeading.value?.scrollIntoView({ block: 'start' }); }
function keydown(event: KeyboardEvent) {
  if (!props.active || selected.value || event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.isComposing) return;
  if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="dialog"]')) return;
  event.preventDefault(); searchInput.value?.focus();
}
watch([category, () => filters.query, () => filters.tag, () => filters.scale, () => filters.sort], () => { page.value = 1; });
watch(() => props.active, active => { if (!active) { selected.value = null; trigger = null; } });
onMounted(() => window.addEventListener('keydown', keydown));
onBeforeUnmount(() => window.removeEventListener('keydown', keydown));
</script>

<template>
  <section class="opc-library" aria-labelledby="opc-heading">
    <header class="module-header">
      <h1 id="opc-heading">一人公司</h1>
      <span class="module-meta">{{ catalog.projects.length }} 个项目 · 按用途分类 · 整理于 {{ catalog.collectedAt.slice(0, 10) }}</span>
      <details class="module-help"><summary>数据说明</summary><div class="module-help-content">
        <p>按项目用途与公开介绍整理，不代表全部已确认单人经营。经营规模保留自述及待核实状态，可单独筛选。</p>
        <p>标签用于查找项目功能与场景，不代表已验证产品效果。来源、规模依据及历史资料可在项目详情查看。</p>
        <p v-for="channel in catalog.channels" :key="channel.name"><strong>{{ channel.name }}</strong>：{{ channel.coverage }} <a v-for="url in channel.urls" :key="url" :href="url" target="_blank" rel="noopener noreferrer">{{ url }}</a></p>
        <p v-for="limit in catalog.limitations" :key="limit">{{ limit }}</p>
      </div></details>
    </header>
    <div class="search-row">
      <div class="search"><ShelfIcon name="search" /><input id="opc-search" ref="searchInput" v-model="filters.query" type="search" aria-label="搜索一人公司项目" placeholder="搜索项目、用途、标签或笔记…" autocomplete="off"><kbd>/</kbd></div>
      <div class="view-switch" aria-label="项目显示方式"><VBtn icon size="small" aria-label="一人公司卡片视图" :aria-pressed="view === 'grid'" @click="view = 'grid'"><ShelfIcon name="grid" /></VBtn><VBtn icon size="small" aria-label="一人公司列表视图" :aria-pressed="view === 'list'" @click="view = 'list'"><ShelfIcon name="list" /></VBtn></div>
    </div>
    <div class="filters opc-filters">
      <VSelect id="opc-category-filter" :model-value="category || null" :items="categoryItems" class="filter-control" label="用途分类" aria-label="按用途分类筛选项目" placeholder="所有分类" persistent-placeholder :menu-props="{ contentClass: 'filter-menu', maxHeight: 288 }" :list-props="{ density: 'compact' }" variant="outlined" density="compact" rounded="lg" hide-details clearable bg-color="white" @update:model-value="category = $event ?? ''" />
      <VAutocomplete id="opc-tag-filter" :model-value="filters.tag || null" :items="tags" class="filter-control" label="标签" aria-label="按标签筛选一人公司项目" placeholder="所有标签" persistent-placeholder no-data-text="没有匹配的标签" :menu-props="{ contentClass: 'filter-menu', maxHeight: 288 }" :list-props="{ density: 'compact' }" variant="outlined" density="compact" rounded="lg" hide-details clearable bg-color="white" @update:model-value="filters.tag = $event ?? ''" />
      <VSelect id="opc-scale-filter" :model-value="filters.scale || null" :items="scaleItems" class="filter-control" label="经营规模" aria-label="按经营规模筛选项目" placeholder="全部规模" persistent-placeholder :menu-props="{ contentClass: 'filter-menu', maxHeight: 288 }" :list-props="{ density: 'compact' }" variant="outlined" density="compact" rounded="lg" hide-details clearable bg-color="white" @update:model-value="filters.scale = $event ?? ''" />
      <button v-if="hasFilters" class="reset" @click="reset">清除全部筛选</button>
    </div>
    <div ref="resultsHeading" class="results-heading"><h2>{{ category || '全部项目' }} <span role="status" aria-live="polite" aria-atomic="true">{{ matches.length }} 个项目</span></h2><label class="sort">排序<select v-model="filters.sort" aria-label="一人公司项目排序"><option value="name">项目名称</option><option value="reviewed">最近整理</option></select></label></div>
    <div v-if="visible.length" class="project-grid opc-grid" :class="{ list: view === 'list' }">
      <article v-for="entry in visible" :key="entry.project.id" class="project-card" :data-opc-project="entry.project.id">
        <div class="card-top"><span class="repo-icon" :style="{ '--icon-fg': categoryColors.get(entry.category), '--icon-bg': categoryColors.get(entry.category) + '22' }" aria-hidden="true"><ShelfIcon name="spark" /></span><div class="repo-heading"><button class="project-title" :aria-label="'查看 ' + entry.project.name + ' 详情'" @click="open(entry, $event)">{{ entry.project.name }}</button><div class="owner">{{ entry.operators }}</div></div><a class="repo-github" :href="entry.project.url" target="_blank" rel="noopener noreferrer" :aria-label="'打开 ' + entry.project.name + ' 公开主页'"><ShelfIcon name="arrow" /></a></div>
        <p class="description">{{ entry.project.summary }}</p>
        <div v-if="entry.project.audience" class="personal-note"><span>适用场景</span>{{ entry.project.audience }}</div>
        <div class="tags"><button v-for="tag in entry.project.tags" :key="tag" class="tag" :class="{ chosen: filters.tag === tag }" :aria-label="'筛选标签 ' + tag" :aria-pressed="filters.tag === tag" @click="toggleTag(tag)">{{ tag }}</button></div>
        <div class="card-bottom"><button class="category-link" :aria-label="'筛选分类 ' + entry.category" :aria-pressed="category === entry.category" @click="category = category === entry.category ? '' : entry.category">{{ entry.category }}</button><span class="status unset">{{ scaleLabels[entry.scale] }}</span></div>
      </article>
    </div>
    <section v-else class="empty"><ShelfIcon name="search" /><h3>{{ catalog.projects.length ? '没有匹配的项目' : '尚未收录项目' }}</h3><p>{{ catalog.projects.length ? '试试其他关键词，或减少分类、标签和规模筛选条件。' : '项目资料将在整理后收录。' }}</p><VBtn v-if="hasFilters" color="primary" variant="outlined" @click="reset">查看全部项目</VBtn></section>
    <nav v-if="pages > 1" class="pagination" aria-label="一人公司项目分页"><VPagination :model-value="page" :length="pages" :total-visible="5" density="comfortable" active-color="primary" aria-label="一人公司项目页码" @update:model-value="changePage" /><p>第 {{ page }} / {{ pages }} 页 · 每页最多 {{ pageSize }} 个项目</p></nav>
    <OpcDetail v-model="selected" :catalog="catalog" :active="active" @closed="restoreFocus" />
  </section>
</template>

<style scoped>
.opc-library { min-width: 0; }
.module-help-content a { display: inline-block; margin-left: 6px; overflow-wrap: anywhere; }
.category-link { text-align: left; }
.category-link[aria-pressed=true], .tag.chosen { color: var(--accent); background: var(--tint); }
.opc-grid.list .project-card { grid-template-columns: minmax(0, 190px) minmax(0, 1fr); }
.opc-grid.list .description, .opc-grid.list .personal-note, .opc-grid.list .tags { grid-column: 2; grid-row: auto; }
.opc-grid.list .card-top { grid-row: 1 / 4; }
@media (max-width: 760px) { .opc-filters .v-autocomplete :deep(input) { font-size: 1rem; } }
</style>
