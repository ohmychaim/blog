<script setup lang="ts">
import { ref, watch } from 'vue';
import type { Collection } from '../lib/model';
import type { TrendView } from '../lib/trends';
import ShelfIcon from './ShelfIcon.vue';
const props = defineProps<{ collections: Collection[]; active: string; account: string; total: number; unfiled: number; counts: Record<string, number>; module: 'stars' | 'skills' | 'trends'; skillCount: number; skillCategories: { name: string; count: number; color: string }[]; activeSkillCategory: string; trendMonthCount: number; trendView: TrendView }>();
const emit = defineEmits<{ select: [category: string]; selectSkillCategory: [category: string]; selectTrendView: [view: TrendView] }>();
const expanded = ref<typeof props.module | null>(props.module);
const trendViews: { id: TrendView; name: string; color: string }[] = [{ id: 'growth', name: '增长榜', color: '#91aaa1' }, { id: 'new', name: '本月新发现', color: '#8b9ec2' }, { id: 'highlights', name: '月度精选', color: '#c0ad83' }];
watch(() => props.module, module => { expanded.value = module; });
function toggleModule(module: typeof props.module, event: MouseEvent) {
  if (module === 'stars') emit('select', '');
  else if (module === 'skills') emit('selectSkillCategory', '');
  else emit('selectTrendView', 'growth');
  if (module !== props.module) return;
  event.preventDefault();
  expanded.value = expanded.value === module ? null : module;
}
</script>
<template>
  <aside class="sidebar" aria-label="站点导航">
    <a class="brand" href="#" aria-label="拾星首页" @click.prevent="$emit('select', '')">
      <span class="brand-mark"><ShelfIcon name="spark" /></span>
      <span class="brand-copy"><span class="brand-title">拾星</span><span class="brand-subtitle" lang="en">PERSONAL COLLECTION</span></span>
    </a>
    <nav class="module-nav" aria-label="内容模块">
      <a class="nav-button module-toggle" href="#trends" :aria-current="module === 'trends' ? 'page' : undefined" :aria-expanded="expanded === 'trends'" aria-controls="trend-views" @click="toggleModule('trends', $event)"><ShelfIcon name="trending" /><span>开源趋势</span><span class="nav-count">{{ trendMonthCount }} 期</span><ShelfIcon class="module-chevron" name="chevron" /></a>
      <div id="trend-views" v-show="expanded === 'trends'" class="module-children"><nav class="nav-group categories" aria-label="趋势视图"><button v-for="item in trendViews" :key="item.id" class="nav-button" :data-trend-view="item.id" :aria-pressed="trendView === item.id" @click="$emit('selectTrendView', item.id)"><i class="category-dot" :style="{ background: item.color }" /><span>{{ item.name }}</span></button></nav></div>
      <a class="nav-button module-toggle" href="#stars" :aria-current="module === 'stars' ? 'page' : undefined" :aria-expanded="expanded === 'stars'" aria-controls="star-categories" @click="toggleModule('stars', $event)"><ShelfIcon name="star" /><span>开源收藏</span><span class="nav-count">{{ total }}</span><ShelfIcon class="module-chevron" name="chevron" /></a>
      <div id="star-categories" v-show="expanded === 'stars'" class="module-children">
    <nav class="nav-group categories" aria-label="主分类">
      <button v-for="category in collections" :key="category.id" class="nav-button" :data-category="category.id" :aria-pressed="active === category.id" @click="$emit('select', active === category.id ? '' : category.id)"><i class="category-dot" :style="{ background: category.color }" /><span>{{ category.name }}</span><span class="nav-count">{{ counts[category.id] ?? 0 }}</span></button>
      <button v-if="unfiled > 0" class="nav-button" data-category="unfiled" :aria-pressed="active === 'unfiled'" @click="$emit('select', active === 'unfiled' ? '' : 'unfiled')"><i class="category-dot" /><span>未分类</span><span class="nav-count">{{ unfiled }}</span></button>
    </nav>
    </div>
      <a class="nav-button module-toggle" href="#skills" :aria-current="module === 'skills' ? 'page' : undefined" :aria-expanded="expanded === 'skills'" aria-controls="skill-categories" @click="toggleModule('skills', $event)"><ShelfIcon name="spark" /><span>我的 Skills</span><span class="nav-count">{{ skillCount }}</span><ShelfIcon class="module-chevron" name="chevron" /></a>
      <div id="skill-categories" v-show="expanded === 'skills'" class="module-children">
      <nav class="nav-group categories" aria-label="技能分类">
        <button v-for="category in skillCategories" :key="category.name" class="nav-button" :data-skill-category="category.name" :aria-pressed="activeSkillCategory === category.name" @click="$emit('selectSkillCategory', activeSkillCategory === category.name ? '' : category.name)"><i class="category-dot" :style="{ background: category.color }" /><span>{{ category.name }}</span><span class="nav-count">{{ category.count }}</span></button>
      </nav>
    </div>
    </nav>
    <div class="sidebar-bottom">
      <div class="source"><div class="source-label"><ShelfIcon :name="module === 'trends' ? 'trending' : 'github'" />{{ module === 'trends' ? '来自 Trendshift' : module === 'skills' ? '个人技能仓库' : '来自 GitHub Stars' }}</div><small>{{ module === 'trends' ? trendMonthCount + ' 期月度观察 · 增长与发现' : module === 'skills' ? skillCount + ' 个技能 · 用途与场景' : account + ' · ' + total + ' 个收录项目' }}</small></div>
      <div class="profile"><span class="avatar">C</span><div><strong>Chaim</strong><small>保持好奇，慢慢积累。</small></div><a :href="'https://github.com/' + account" target="_blank" rel="noopener noreferrer" aria-label="打开 GitHub 个人主页"><ShelfIcon name="arrow" /></a></div>
    </div>
  </aside>
</template>
