<script setup lang="ts">
import type { Project, Collection } from '../lib/model';
import { projectColors, statusLabels } from '../lib/browse';
import ShelfIcon from './ShelfIcon.vue';
defineProps<{ project: Project | null; collections: Collection[] }>();
const emit = defineEmits<{ close: []; closed: [] }>();
</script>
<template>
  <VDialog :model-value="project !== null" max-width="880" scrollable class="shelf-dialog" :content-props="{ 'aria-labelledby': 'detail-name' }" @update:model-value="value => { if (!value) emit('close'); }" @after-leave="emit('closed')">
    <div v-if="project" class="detail-shell">
      <header class="dialog-header"><span>收藏详情 / REPOSITORY NOTES</span><VBtn id="close-dialog" icon size="small" aria-label="关闭详情" @click="emit('close')"><ShelfIcon name="close" /></VBtn></header>
      <div class="detail-scroll"><div class="detail">
        <section class="detail-main"><div class="detail-title"><span class="repo-icon" :style="projectColors(project.id)" aria-hidden="true">{{ project.name.slice(0, 1).toUpperCase() }}</span><div><h2 id="detail-name">{{ project.name }}</h2><p class="mono">{{ project.fullName }}</p></div></div>
          <p class="detail-description">{{ project.summary || project.description || '暂无介绍' }}</p><div class="original"><span>GitHub 原始描述</span>{{ project.description || '暂无原始描述' }}</div>
          <div class="section-label">PROJECT NOTES / 项目笔记</div>
          <h3>为什么收藏</h3><p class="prose">{{ project.reason || '尚未补充收藏理由。' }}</p>
          <h3>适用场景</h3><p class="prose">{{ project.scenario || '尚未补充适用场景。' }}</p>
          <h3>资料与心得</h3><div v-if="project.notesHtml" class="markdown prose" v-html="project.notesHtml" /><p v-else class="prose">这颗星，还没有写下故事。</p>
          <p v-if="!project.starred" class="visibility-note"><strong>已取消收藏</strong>未出现在最近一次公开 Stars 同步中；也可能是仓库不再公开可见。原有笔记和使用状态已保留。</p>
        </section>
        <aside class="detail-side"><dl><dt>主分类</dt><dd>{{ collections.find(item => item.id === project?.category)?.name || '未分类' }}</dd><dt>使用状态</dt><dd><span class="status" :class="project.status ?? 'unset'">{{ project.status ? statusLabels[project.status] : '尚未设置' }}</span></dd><dt>收藏状态</dt><dd>{{ project.starred ? '已收藏' : '已取消收藏' }}</dd><dt>主要语言</dt><dd>{{ project.language || '未标注' }}</dd><dt>GitHub Stars · 同步值</dt><dd>{{ project.stargazersCount.toLocaleString('en-US') }}</dd></dl>
          <div class="section-label">标签</div><div class="tags"><span v-for="tag in project.tags" :key="tag" class="tag">{{ tag }}</span><span v-if="!project.tags.length" class="muted">尚未添加标签</span></div>
          <VBtn class="primary" variant="flat" color="primary" :href="project.htmlUrl" target="_blank" rel="noopener noreferrer">前往 GitHub <ShelfIcon name="arrow" /></VBtn>
          <p class="editing-note">笔记通过本地或 GitHub 文件维护，提交后更新网站。此页面仅供浏览。</p>
        </aside>
      </div></div>
    </div>
  </VDialog>
</template>
