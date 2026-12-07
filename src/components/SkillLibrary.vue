<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { Skill, SkillCatalog } from '../lib/skills';
import ShelfIcon from './ShelfIcon.vue';

const props = defineProps<{ catalog: SkillCatalog; active: boolean }>();
const query = ref('');
const category = ref('');
const tag = ref('');
const view = ref<'grid' | 'list'>('grid');
const selected = ref<Skill | null>(null);
const searchInput = ref<HTMLInputElement | null>(null);
let trigger: HTMLElement | null = null;

const categories = computed(() => {
  const counts = new Map<string, number>();
  for (const skill of props.catalog.skills) counts.set(skill.category, (counts.get(skill.category) ?? 0) + 1);
  return [...counts].map(([value, count]) => ({ title: `${value} (${count})`, value }));
});
const tags = computed(() => {
  const counts = new Map<string, number>();
  for (const skill of props.catalog.skills) {
    for (const item of new Set(skill.tags)) counts.set(item, (counts.get(item) ?? 0) + 1);
  }
  return [...counts].map(([value, count]) => ({ title: `${value} (${count})`, value }));
});
const matches = computed(() => {
  const text = query.value.trim().toLowerCase();
  return props.catalog.skills.filter(skill =>
    (!text || skill.searchText.includes(text)) &&
    (!category.value || skill.category === category.value) &&
    (!tag.value || skill.tags.includes(tag.value)),
  );
});
const hasFilters = computed(() => Boolean(query.value.trim() || category.value || tag.value));
function reset() {
  query.value = '';
  category.value = '';
  tag.value = '';
}
function openSkill(skill: Skill, event: MouseEvent) {
  trigger = event.currentTarget as HTMLElement;
  selected.value = skill;
}
function restoreFocus() {
  if (props.active && trigger?.isConnected) trigger.focus();
  trigger = null;
}
function handleKeydown(event: KeyboardEvent) {
  if (!props.active || selected.value || event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.isComposing) return;
  const target = event.target;
  if (target instanceof Element && target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"]')) return;
  event.preventDefault();
  searchInput.value?.focus();
}
watch(() => props.active, active => {
  if (!active) selected.value = null;
});
onMounted(() => window.addEventListener('keydown', handleKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown));
</script>

<template>
  <section class="skill-library" aria-labelledby="skills-heading">
    <div class="eyebrow">PERSONAL SKILLS / 技能库</div>
    <div class="intro">
      <div><h1 id="skills-heading">我的 Skills</h1><p>按用途探索个人技能，了解适用场景与调用方式。</p></div>
    </div>
    <div class="collection-note">
      <div class="note-copy"><div class="note-title">明确指定技能名称</div><p>这些技能需要在请求中明确指定名称调用。以下示例仅供参考，不会在此页面执行。</p></div>
      <div class="stats"><div class="stat"><strong>{{ catalog.skills.length }}</strong><span>收录技能</span></div><div class="stat"><strong>{{ categories.length }}</strong><span>用途分类</span></div></div>
    </div>
    <div class="search-row">
      <div class="search"><ShelfIcon name="search" /><input id="skill-search" ref="searchInput" v-model="query" type="search" aria-label="搜索技能" placeholder="搜索技能、用途、场景或笔记…" autocomplete="off"><kbd>/</kbd></div>
      <div class="view-switch" aria-label="显示方式"><VBtn icon size="small" aria-label="卡片视图" :aria-pressed="view === 'grid'" @click="view = 'grid'"><ShelfIcon name="grid" /></VBtn><VBtn icon size="small" aria-label="列表视图" :aria-pressed="view === 'list'" @click="view = 'list'"><ShelfIcon name="list" /></VBtn></div>
    </div>
    <div class="filters">
      <VSelect id="skill-category-filter" :model-value="category || null" class="filter-control" aria-label="按分类筛选技能" label="分类" placeholder="所有分类" persistent-placeholder :items="categories" :menu-props="{ contentClass: 'filter-menu' }" :list-props="{ density: 'compact' }" variant="outlined" density="compact" color="primary" bg-color="white" rounded="lg" hide-details clearable @update:model-value="category = $event ?? ''" />
      <VAutocomplete id="skill-tag-filter" :model-value="tag || null" class="filter-control" aria-label="按标签筛选技能" label="标签" placeholder="所有标签" persistent-placeholder :items="tags" :menu-props="{ contentClass: 'filter-menu' }" :list-props="{ density: 'compact' }" variant="outlined" density="compact" color="primary" bg-color="white" rounded="lg" hide-details clearable no-data-text="没有匹配的标签" @update:model-value="tag = $event ?? ''" />
      <button v-if="hasFilters" class="reset" @click="reset">清除全部筛选</button>
    </div>
    <div class="results-heading"><h2>技能列表 <span aria-live="polite">{{ matches.length }} 项</span></h2></div>
    <div v-if="!catalog.skills.length" class="empty"><ShelfIcon name="inbox" /><h3>尚未收录技能</h3><p>技能库还没有内容。</p></div>
    <div v-else-if="!matches.length" class="empty"><ShelfIcon name="search" /><h3>没有找到匹配的技能</h3><p>试试其他关键词，或清除筛选后重新浏览。</p><VBtn variant="outlined" color="primary" @click="reset">清除全部筛选</VBtn></div>
    <div v-else class="project-grid skill-grid" :class="{ list: view === 'list' }">
      <article v-for="skill in matches" :key="skill.id" class="project-card skill-card">
        <div class="card-top"><span class="skill-icon" aria-hidden="true">{{ skill.title.slice(0, 1).toUpperCase() }}</span><div class="repo-heading"><button class="project-title" :aria-label="'查看 ' + skill.title + ' 详情'" @click="openSkill(skill, $event)">{{ skill.title }}</button><div class="owner mono skill-id">{{ skill.id }}</div></div></div>
        <p class="description">{{ skill.summary }}</p>
        <div class="personal-note"><span>适用场景</span>{{ skill.scenario }}</div>
        <div class="tags"><button v-for="item in skill.tags" :key="item" class="tag" :aria-label="'筛选标签 ' + item" @click="tag = item">{{ item }}</button></div>
        <div class="card-bottom"><span>分类 · {{ skill.category }}</span></div>
      </article>
    </div>
    <footer class="footer"><span>整理日期：{{ catalog.reviewedAt }}</span><span><a :href="catalog.repositoryUrl" target="_blank" rel="noopener noreferrer">技能来源仓库</a> · 私有仓库，访问需要权限</span></footer>

    <VDialog :model-value="selected !== null" max-width="880" scrollable class="shelf-dialog" :content-props="{ 'aria-labelledby': 'skill-detail-name' }" @update:model-value="value => { if (!value) selected = null; }" @after-leave="restoreFocus">
      <div v-if="selected" class="detail-shell">
        <header class="dialog-header"><span>技能详情 / SKILL NOTES</span><VBtn icon size="small" aria-label="关闭详情" @click="selected = null"><ShelfIcon name="close" /></VBtn></header>
        <div class="detail-scroll"><div class="detail">
          <section class="detail-main">
            <div class="detail-title"><div><h2 id="skill-detail-name">{{ selected.title }}</h2><p class="mono">{{ selected.id }}</p></div></div>
            <h3>用途</h3><p class="prose">{{ selected.summary }}</p>
            <h3>适用场景</h3><p class="prose">{{ selected.scenario }}</p>
            <h3>输入</h3><p class="prose">{{ selected.input }}</p>
            <h3>输出</h3><p class="prose">{{ selected.output }}</p>
            <h3>调用示例</h3><pre class="skill-example">{{ selected.example }}</pre>
            <h3>前置条件</h3><ul class="prose skill-requirements"><li v-for="requirement in selected.requirements" :key="requirement">{{ requirement }}</li></ul><p v-if="!selected.requirements.length" class="prose">无特殊前置条件。</p>
            <h3>补充说明</h3><div v-if="selected.notesHtml" class="markdown prose" v-html="selected.notesHtml" /><p v-else class="prose">暂无补充说明。</p>
          </section>
          <aside class="detail-side"><dl><dt>分类</dt><dd>{{ selected.category }}</dd></dl><div class="section-label">标签</div><div class="tags"><span v-for="item in selected.tags" :key="item" class="tag">{{ item }}</span></div><VBtn class="primary" variant="flat" color="primary" :href="selected.sourceUrl" target="_blank" rel="noopener noreferrer">查看原始文档 <ShelfIcon name="arrow" /></VBtn><p class="editing-note">原始文档位于私有仓库，访问需要仓库权限。调用时请明确指定技能名称。</p></aside>
        </div></div>
      </div>
    </VDialog>
  </section>
</template>

<style scoped>
.skill-library { min-width: 0; }
.skill-icon { width: 34px; height: 34px; border-radius: 9px; background: #e8edf5; color: #60799e; display: grid; place-items: center; font-size: 16px; font-weight: 700; flex-shrink: 0; }
.skill-id { white-space: normal; overflow: visible; text-overflow: clip; overflow-wrap: anywhere; }
.skill-card .description { display: block; min-height: 0; overflow: visible; }
.skill-example { margin: 0; padding: 12px; border-radius: 7px; background: var(--soft); color: #586577; font: 12px/1.8 ui-monospace, SFMono-Regular, Consolas, monospace; white-space: pre-wrap; overflow-wrap: anywhere; }
.skill-requirements { padding-left: 20px; }
@media (max-width: 760px) { .skill-grid.list .skill-card .personal-note { display: block; } }
</style>
