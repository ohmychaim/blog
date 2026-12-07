<script setup lang="ts">
import { ref, watch } from 'vue';
import type { Collection } from '../lib/model';
import ShelfIcon from './ShelfIcon.vue';
const props = defineProps<{ collections: Collection[]; active: string; account: string; total: number; unfiled: number; counts: Record<string, number>; module: 'stars' | 'skills'; skillCount: number; skillCategories: { name: string; count: number; color: string }[]; activeSkillCategory: string }>();
defineEmits<{ select: [category: string]; selectSkillCategory: [category: string] }>();
const expanded = ref<'stars' | 'skills' | null>(props.module);
watch(() => props.module, module => { expanded.value = module; });
function toggleModule(module: 'stars' | 'skills', event: MouseEvent) {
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
      <a class="nav-button module-toggle" href="#stars" :aria-current="module === 'stars' ? 'page' : undefined" :aria-expanded="expanded === 'stars'" aria-controls="star-categories" @click="toggleModule('stars', $event)"><ShelfIcon name="star" /><span>开源收藏</span><span class="nav-count">{{ total }}</span><ShelfIcon class="module-chevron" name="chevron" /></a>
      <div id="star-categories" v-show="expanded === 'stars'" class="module-children">
    <nav class="nav-group" aria-label="收藏范围">
      <button class="nav-button" data-category="" :aria-pressed="active === ''" @click="$emit('select', '')"><ShelfIcon name="grid" /><span>全部收藏</span><span class="nav-count">{{ total }}</span></button>
      <button class="nav-button" data-category="unfiled" :aria-pressed="active === 'unfiled'" @click="$emit('select', 'unfiled')"><ShelfIcon name="inbox" /><span>未整理</span><span class="nav-count">{{ unfiled }}</span></button>
    </nav>
    <div class="nav-caption">按用途探索 / COLLECTIONS</div>
    <nav class="nav-group categories" aria-label="主分类">
      <button v-for="category in collections" :key="category.id" class="nav-button" :data-category="category.id" :aria-pressed="active === category.id" @click="$emit('select', category.id)"><i class="category-dot" :style="{ background: category.color }" /><span>{{ category.name }}</span><span class="nav-count">{{ counts[category.id] ?? 0 }}</span></button>
    </nav>
    </div>
      <a class="nav-button module-toggle" href="#skills" :aria-current="module === 'skills' ? 'page' : undefined" :aria-expanded="expanded === 'skills'" aria-controls="skill-categories" @click="toggleModule('skills', $event)"><ShelfIcon name="spark" /><span>我的 Skills</span><span class="nav-count">{{ skillCount }}</span><ShelfIcon class="module-chevron" name="chevron" /></a>
      <div id="skill-categories" v-show="expanded === 'skills'" class="module-children">
      <nav class="nav-group" aria-label="技能范围">
        <button class="nav-button" :aria-pressed="activeSkillCategory === ''" @click="$emit('selectSkillCategory', '')"><ShelfIcon name="grid" /><span>全部技能</span><span class="nav-count">{{ skillCount }}</span></button>
      </nav>
      <div class="nav-caption">按用途探索 / SKILLS</div>
      <nav class="nav-group categories" aria-label="技能分类">
        <button v-for="category in skillCategories" :key="category.name" class="nav-button" :data-skill-category="category.name" :aria-pressed="activeSkillCategory === category.name" @click="$emit('selectSkillCategory', category.name)"><i class="category-dot" :style="{ background: category.color }" /><span>{{ category.name }}</span><span class="nav-count">{{ category.count }}</span></button>
      </nav>
    </div>
    </nav>
    <div class="sidebar-bottom">
      <div class="source"><div class="source-label"><ShelfIcon name="github" />{{ module === 'skills' ? '个人技能仓库' : '来自 GitHub Stars' }}</div><small>{{ module === 'skills' ? skillCount + ' 个技能 · 用途与场景' : account + ' · ' + total + ' 个收录项目' }}</small></div>
      <div class="profile"><span class="avatar">C</span><div><strong>Chaim</strong><small>保持好奇，慢慢积累。</small></div><a :href="'https://github.com/' + account" target="_blank" rel="noopener noreferrer" aria-label="打开 GitHub 个人主页"><ShelfIcon name="arrow" /></a></div>
    </div>
  </aside>
</template>
