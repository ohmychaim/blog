## Why

个人 skills 分散在独立仓库中，查找某个任务应该使用哪个技能时，需要逐份打开说明。拾星已具备紧凑的收藏浏览体验，需要增加个人技能目录，集中解释用途、场景、输入输出和调用方式。

## What Changes

- 增加“我的 Skills”入口，与开源收藏在同一站点切换，支持直接访问和浏览器前进后退。
- 根据 skills 项目的五份 SKILL.md 整理中文说明、分类、标签、适用场景、输入输出、调用示例、前置条件和原始文档链接。
- 支持技能搜索、分类与标签筛选、卡片／列表切换及详情查看，延续现有紧凑布局。
- 在博客内以 Markdown 保存公开展示说明，构建时校验并清理 Markdown；构建及部署不读取本机的 skills 仓库。
- 明确原始仓库访问权限和显式调用约定，展示来源与整理日期，不发布技能脚本或安装包。

## Capabilities

### New Capabilities

- `personal-skills-library`: 个人技能内容维护、导航、检索、详情与响应式展示。

### Modified Capabilities

无。现有 Stars 数据同步、分类和笔记要求保持有效。

## Impact

影响站点入口、侧栏导航、构建数据模块、内容校验、定向测试和 README。新增技能内容及组件，复用 Vue、Vuetify、gray-matter、markdown-it 与 sanitize-html，不增加依赖。私有 skills 仓库仅作为本次整理的只读来源。
