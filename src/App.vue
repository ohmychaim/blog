<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef } from 'vue';
import data from 'virtual:collection';
import skills from 'virtual:skills';
import trends from 'virtual:trends';
import opc from 'virtual:opc';
import type { OpcView } from './lib/opc-model';
import { opcHash, parseOpcView } from './lib/opc';
import type { TrendView } from './lib/trends';
import type { Project } from './lib/model';
import { collectionStats, useBrowse } from './lib/browse';
import CollectionNav from './components/CollectionNav.vue';
import CollectionToolbar from './components/CollectionToolbar.vue';
import ProjectCard from './components/ProjectCard.vue';
import ProjectDetail from './components/ProjectDetail.vue';
import ShelfIcon from './components/ShelfIcon.vue';
import SkillLibrary from './components/SkillLibrary.vue';
import OpenSourceTrends from './components/OpenSourceTrends.vue';
import OpcRadar from './components/OpcRadar.vue';

const { state, matches, pageItems, pageCount, hasFilters, reset, goToPage } = useBrowse(data.projects);
const stats = collectionStats(data.projects);
const tags = [...new Set(data.projects.flatMap(project => project.tags))].sort((a, b) => a.localeCompare(b, 'zh-CN'));
const languages = [...new Set(data.projects.map(project => project.language || '未标注'))].sort((a, b) => a.localeCompare(b, 'en'));
const sourceUrl = `https://github.com/${data.account}?tab=stars`;
const syncTime = data.lastSuccessfulSyncAt ? new Date(data.lastSuccessfulSyncAt).toLocaleString('zh-CN', { dateStyle: 'medium', timeStyle: 'short' }) : '尚未同步';
const collectionTitle = computed(() => state.category === 'unfiled' ? '未分类' : data.collections.find(category => category.id === state.category)?.name || '全部收藏');
const skillCategory = shallowRef('');
const skillCategoryColors: Record<string, string> = {
  '研究与阅读': '#8faab6',
  '表达与呈现': '#c0ad83',
  '开发与发布': '#91aaa1',
  '技能开发': '#9aaf8c',
  '设计与界面': '#b2a0bd',
};
const skillCategoryCounts = new Map<string, number>();
for (const skill of skills.skills) skillCategoryCounts.set(skill.category, (skillCategoryCounts.get(skill.category) ?? 0) + 1);
const skillCategories = [...skillCategoryCounts].map(([name, count]) => ({ name, count, color: skillCategoryColors[name] ?? '#8b9ec2' }));
const selected = shallowRef<Project | null>(null);
type Module = 'stars' | 'skills' | 'trends' | 'opc';
const activeModule = shallowRef<Module>('stars');
const trendView = shallowRef<TrendView>('growth');
const opcView = shallowRef<OpcView>('events');
const sidebarCollapsed = shallowRef(false);
function selectOpcView(view: OpcView) {
  opcView.value = view;
  window.location.hash = opcHash(view);
}
const collectedRepositories = new Set(data.projects.filter(project => project.starred).map(project => project.fullName.toLowerCase()));
const moduleMeta = {
  stars: { name: '开源收藏', url: sourceUrl, source: 'GitHub Stars' },
  skills: { name: '技能手册', url: skills.repositoryUrl, source: 'Skills 仓库（需权限）' },
  trends: { name: '开源风向', url: 'https://trendshift.io/monthly', source: 'Trendshift' },
  opc: { name: '一人公司', url: null, source: '一人公司 · 人物与项目' },
};
const mainElement = shallowRef<HTMLElement | null>(null);
function syncModule() {
  const hash = window.location.hash.split('?')[0];
  const next: Module = hash === '#skills' ? 'skills' : hash === '#trends' ? 'trends' : hash === '#opc' ? 'opc' : 'stars';
  if (next !== activeModule.value) selected.value = null;
  activeModule.value = next;
  if (next === 'opc') opcView.value = parseOpcView(window.location.hash);
  document.title = next === 'stars' ? '拾星 · Chaim 的开源收藏' : `${moduleMeta[next].name} · 拾星`;
}
function selectCategory(category: string) {
  state.category = category;
  if (activeModule.value !== 'stars') window.location.hash = 'stars';
}
let detailTrigger: HTMLElement | null = null;
function openDetail(project: Project, trigger: HTMLElement) {
  detailTrigger = trigger;
  selected.value = project;
}
function restoreFocus() { if (activeModule.value === 'stars') detailTrigger?.focus({ preventScroll: true }); }
async function changePage(page: number) {
  goToPage(page);
  await nextTick();
  document.querySelector('#results-heading')?.scrollIntoView({ block: 'start' });
}
function focusSearch(event: KeyboardEvent) {
  const target = event.target;
  if (activeModule.value !== 'stars' || event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.isComposing || selected.value) return;
  if (target instanceof Element && target.closest('input, textarea, select, [role="combobox"], [contenteditable]:not([contenteditable="false"])')) return;
  event.preventDefault();
  document.querySelector<HTMLInputElement>('#collection-search')?.focus();
}
onMounted(() => {
  syncModule();
  window.addEventListener('hashchange', syncModule);
  document.addEventListener('keydown', focusSearch);
});
onBeforeUnmount(() => {
  window.removeEventListener('hashchange', syncModule);
  document.removeEventListener('keydown', focusSearch);
});
</script>

<template>
  <VApp :class="{ 'sidebar-collapsed': sidebarCollapsed }">
    <a class="skip-link" href="#main" @click.prevent="mainElement?.focus()">跳到主要内容</a>
    <CollectionNav v-model:collapsed="sidebarCollapsed" :collections="data.collections" :active="state.category" :account="data.account" :total="stats.total" :unfiled="stats.unfiled" :counts="stats.categories" :module="activeModule" :skill-count="skills.skills.length" :skill-categories="skillCategories" :active-skill-category="skillCategory" :trend-month-count="trends.months.length" :trend-view="trendView" :opc-view="opcView" @select="selectCategory" @select-skill-category="skillCategory = $event" @select-trend-view="trendView = $event" @select-opc-view="selectOpcView" />
    <div class="workspace">
      <header class="topbar"><div class="breadcrumb"><span>我的空间</span><span aria-hidden="true">/</span><span>{{ moduleMeta[activeModule].name }}</span></div><a v-if="moduleMeta[activeModule].url" class="external" :href="moduleMeta[activeModule].url || undefined" target="_blank" rel="noopener noreferrer">{{ moduleMeta[activeModule].source }} <ShelfIcon name="arrow" /></a><span v-else class="module-meta">{{ moduleMeta[activeModule].source }}</span></header>
      <main id="main" ref="mainElement" class="main" tabindex="-1">
        <div v-show="activeModule === 'stars'">
        <header class="module-header"><h1>开源收藏</h1><span class="module-meta">{{ stats.total.toLocaleString('en-US') }} 个项目 · {{ stats.filed }} 已整理 · {{ stats.using }} 正在使用</span></header>
        <CollectionToolbar :state="state" :tags="tags" :languages="languages" :has-filters="hasFilters" @change="Object.assign(state, $event)" @reset="reset" />
        <div id="results-heading" class="results-heading"><h2>{{ collectionTitle }} <span id="result-count" role="status" aria-live="polite" aria-atomic="true">{{ matches.length }} 个项目</span></h2><label class="sort">排序<select id="sort" v-model="state.sort" aria-label="排序方式"><option value="default">默认顺序</option><option value="stars">Star 数量</option><option value="name">项目名称</option></select></label></div>
        <div v-if="pageItems.length" id="projects" class="project-grid" :class="{ list: state.view === 'list' }"><ProjectCard v-for="project in pageItems" :key="project.id" :project="project" @open="openDetail" @tag="state.tag = $event" /></div>
        <section v-else class="empty" id="empty"><ShelfIcon name="search" /><h3>{{ data.projects.length ? '暂时没有找到这颗星' : '你的收藏架，等待第一颗星。' }}</h3><p>{{ data.projects.length ? '试试更短的关键词，或减少一个筛选条件。' : '当前没有可浏览的收藏。维护者可在 GitHub Actions 中运行「同步 Stars」，发布后即可查看。' }}</p><VBtn v-if="data.projects.length" id="empty-reset" color="primary" variant="flat" @click="reset">查看全部收藏</VBtn><a v-else class="external" :href="sourceUrl" target="_blank" rel="noopener noreferrer">查看 GitHub Stars <ShelfIcon name="arrow" /></a></section>
        <nav v-if="pageCount > 1" class="pagination" aria-label="收藏结果分页"><VPagination :model-value="state.page" :length="pageCount" :total-visible="5" density="comfortable" active-color="primary" aria-label="收藏页码" @update:model-value="changePage" /><p>第 {{ state.page }} / {{ pageCount }} 页 · 每页最多 24 个项目</p></nav>
        <footer class="footer"><span>最近成功同步：<time :datetime="data.lastSuccessfulSyncAt || undefined">{{ syncTime }}</time></span><a :href="sourceUrl" target="_blank" rel="noopener noreferrer">来源：{{ data.account }} 的 Stars <ShelfIcon name="arrow" /></a></footer>
        </div>
        <SkillLibrary v-show="activeModule === 'skills'" v-model:category="skillCategory" :categories="skillCategories" :catalog="skills" :active="activeModule === 'skills'" />
        <OpenSourceTrends v-show="activeModule === 'trends'" v-model:view="trendView" :catalog="trends" :active="activeModule === 'trends'" :collected="collectedRepositories" />
        <OpcRadar v-show="activeModule === 'opc'" :view="opcView" :catalog="opc" :active="activeModule === 'opc'" @update:view="selectOpcView" />
      </main>
    </div>
    <ProjectDetail :project="selected" :collections="data.collections" @close="selected = null" @closed="restoreFocus" />
  </VApp>
</template>
