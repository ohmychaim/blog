<script setup lang="ts">
import type { BrowseState } from '../lib/browse';
import ShelfIcon from './ShelfIcon.vue';
defineProps<{ state: BrowseState; tags: string[]; languages: string[]; hasFilters: boolean }>();
const emit = defineEmits<{ change: [patch: Partial<BrowseState>]; reset: [] }>();
const statusItems = [
  { title: '待试用', value: 'to-try' },
  { title: '在用', value: 'using' },
  { title: '不再使用', value: 'retired' },
];
const valueOf = (event: Event) => (event.target as HTMLInputElement | HTMLSelectElement).value;
</script>
<template>
  <div class="filter-toolbar" role="search" aria-label="收藏搜索与筛选">
    <div class="search"><ShelfIcon name="search" /><input id="collection-search" type="search" aria-label="搜索收藏" placeholder="搜索项目、用途，或笔记中的一句话…" autocomplete="off" :value="state.query" @input="emit('change', { query: valueOf($event) })"><kbd>/</kbd></div>
  <div class="filters">
    <VSelect id="status-filter" class="filter-control" aria-label="按使用状态筛选" label="使用状态" placeholder="所有使用状态" persistent-placeholder :items="statusItems" :model-value="state.status || null" clearable @update:model-value="emit('change', { status: ($event ?? '') as BrowseState['status'] })" />
    <VAutocomplete id="tag-filter" class="filter-control" aria-label="按标签筛选" label="标签" placeholder="所有标签" persistent-placeholder :items="tags" :model-value="state.tag || null" clearable no-data-text="没有匹配的标签" @update:model-value="emit('change', { tag: $event ?? '' })" />
    <VAutocomplete id="language-filter" class="filter-control" aria-label="按语言筛选" label="语言" placeholder="所有语言" persistent-placeholder :items="languages" :model-value="state.language || null" clearable no-data-text="没有匹配的语言" @update:model-value="emit('change', { language: $event ?? '' })" />
    <button v-if="hasFilters" id="reset" class="reset" @click="emit('reset')">清除全部筛选</button>
    <div class="view-switch" aria-label="显示方式"><VBtn id="grid-view" icon size="small" aria-label="卡片视图" :aria-pressed="state.view === 'grid'" @click="emit('change', { view: 'grid' })"><ShelfIcon name="grid" /></VBtn><VBtn id="list-view" icon size="small" aria-label="列表视图" :aria-pressed="state.view === 'list'" @click="emit('change', { view: 'list' })"><ShelfIcon name="list" /></VBtn></div>
    </div>
  </div>
</template>
