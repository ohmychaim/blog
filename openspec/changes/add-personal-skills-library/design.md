## Context

拾星是 Vue 3、Vuetify、Vite 构建的只读静态站点，Stars 在构建时通过虚拟模块注入。现有组件具有紧凑卡片、列表和模态详情模式。个人 skills 仓库包含五个技能，均约定显式调用，仓库为私有。

## Goals / Non-Goals

**Goals:** 提供独立的个人技能入口、中文用途与场景检索、输入输出及调用示例展示，保持现有 Stars 浏览状态；可在 GitHub Pages 子路径直接打开、刷新和前进后退；内容可人工维护并由 CI 校验。

**Non-Goals:** 本次不执行或在线安装技能，不公开源脚本与完整 SKILL.md，不新增后端、登录系统或自动拉取私有仓库的凭据。

## Decisions

1. 数据独立建模。`src/lib/skills.ts` 定义 `Skill` 与 `SkillCatalog`，不把技能伪装成带有 Star 数、语言和使用状态的仓库。`Skill` 包含 `id`、`title`、`category`、`tags`、`summary`、`scenario`、`input`、`output`、`example`、`requirements`、`sourceUrl`、`notesHtml`、`notesText`、`searchText`；`SkillCatalog` 包含 `repositoryUrl`、`reviewedAt`、`skills`。
2. 每个技能以稳定名称存于 `content/skills/<id>.md`，frontmatter 保存必填结构字段，正文保存补充说明。`content/skills.json` 保存 `repositoryUrl`、`reviewedAt`，来源为 `https://github.com/ohmychaim/skills`，整理日期为 2026-12-07。构建时从仓库内内容生成 `virtual:skills`。与直接依赖旁边的私有仓库相比，这使 CI 无需额外凭据且修改可审阅。
3. `scripts/skills.ts` 导出 `buildSkills(root = process.cwd())`。校验名称与文件名一致、必填字符串、标签及前置条件数组、日期和来源链接；Markdown 禁用原始 HTML并清理危险链接。空技能目录返回空列表，格式错误阻止发布。复用现有依赖，不改造 Stars 解析器。
4. `#skills` 代表技能模块，其余锚点保留现有 Stars 入口和跳转行为。App 监听 hashchange，侧栏用普通链接提供模块切换；模块各自保存筛选状态，切换时关闭已有详情。相比引入路由库，两个静态模块只需简单锚点导航，直接刷新也不依赖服务器路由。
5. `SkillLibrary.vue` 使用 `catalog: SkillCatalog` 和 `active: boolean` 属性，内部管理搜索、分类、标签、卡片／列表和详情。复用全局卡片、标签、筛选和详情样式，新样式局限于技能模块；详情支持 Escape 关闭、关闭按钮和焦点归还。搜索涵盖中文简介、场景、输入输出、示例和正文；分类与标签可组合筛选，空结果可重置。数据量只有五项，全部显示且不增加无意义分页。
6. 从五份源 SKILL.md 人工编写面向使用者的介绍；调用示例标为示例，前置条件按源文档填写。原始文档链接提示需要仓库权限，页面说明全部技能需明确指定名称调用。文档查看为外链，不执行示例命令。

## Risks / Trade-offs

- 源技能后续变更可能与说明不一致 → 显示整理日期和原始文档链接，README 记录更新方法，新增或改动技能时同步维护对应 Markdown。
- 窄屏长技能名可能溢出 → 名称允许换行、筛选重排、详情单列，并检查 390px 与 1024px 屏幕。
- 私有来源无法被所有访客打开 → 在来源链接旁显示权限要求，公开页面只承载本次授权整理的使用说明。
- 两个模块焦点和快捷键可能冲突 → 只对活动模块响应搜索快捷键，切换时关闭详情；通过浏览器验证前进后退与焦点归还。

## Migration Plan

增加技能内容、构建模块与 UI 后，运行内容校验、类型检查、相关测试和子路径构建，再检查桌面与手机浏览效果。提交全部改动并推送 main，等待现有 Actions 校验及部署成功，检查线上 `#skills`。回滚通过还原本次提交完成，Stars 数据无需迁移。

## Open Questions

无阻塞问题。使用人工维护的介绍作为网站发布源，私有仓库保留技能实现。
