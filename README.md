# 拾星

一个用于整理和查阅 GitHub Stars、个人 Skills 与开源趋势的站点。网站基于 Vue 3、Vite 和 Vuetify，使用真实仓库数据与人工维护的分类、标签和笔记，支持搜索、筛选和查看详情。“我的 Skills”介绍技能用途与调用方式；“开源趋势”按月整理项目增长、首次收录和精选说明。页面是只读静态站点，不需要登录、数据库或后端。

## 本地运行

使用 `.nvmrc` 指定的 Node.js 26.2.0 和 npm，首次安装后启动开发服务器：

```sh
nvm use
npm ci
npm run dev
```

常用命令：

```sh
npm run sync:stars     # 同步公开 Stars，默认账户 enjoychaim
npm run sync:trends    # 用 ego-browser 整理上一个月的公开趋势候选
npm run check:content  # 校验收藏、技能与趋势数据及中文整理
npm run typecheck      # TypeScript 类型检查
npm run test -- tests/content.test.ts tests/sync.test.ts tests/browse.test.ts tests/skills.test.ts tests/trends.test.ts tests/trend-sync.test.ts
npm run build          # 构建到 dist/
npm run preview        # 本地预览构建结果
```

可用 `STARS_ACCOUNT` 环境变量指定其他 GitHub 账户；本地同步可通过 `GH_TOKEN` 或 `GITHUB_TOKEN` 提供令牌，公开 API 也可在未设置令牌时使用。完整分页成功并校验后才替换快照；请求、限流或校验失败时保留旧快照和个人内容。构建产物无需提交。

## 维护数据与笔记

- `data/github-stars.json` 是同步生成的公开仓库快照。顶层包含 `schemaVersion`（当前为 `1`）、`account`、`lastSuccessfulSyncAt` 和 `repositories`。每个仓库包含稳定数字 `id`、`owner`、`name`、`fullName`、`htmlUrl`、`description`、`language`、`stargazersCount`、`updatedAt`、`starredAt` 和 `starred`；描述、语言和收藏时间可以为空。请通过同步更新此文件。
- `content/collections.json` 是主分类数组，每项包含稳定的 `id`、显示名称 `name` 和颜色 `color`。当前分类键为 `ai-tools`（AI 与智能体）、`dev-tools`（开发工具）、`productivity`（效率工具）、`design`（设计体验）、`learning`（阅读学习）、`infra`（部署与运维）、`data-tools`（数据与存储）、`security`（安全与隐私）；添加或修改分类时保持 ID 稳定。
- `content/repositories/<仓库 ID>.md` 保存个人内容，文件名使用快照中的数字 ID，不使用仓库名称。可在本地或 GitHub 文件界面编辑。仓库改名或转移后，笔记仍通过 ID 关联。

例如，将下面的文件保存为 `content/repositories/123456.md`，其中 ID 必须存在于快照中，字段值应填写自己的真实记录：

```markdown
---
category: dev-tools
tags:
  - 命令行
  - 效率
status: to-try
summary: 中文介绍
reason: 收藏理由
scenario: 适用场景
---

## 使用心得

在这里记录使用经验，支持段落、列表、引用、代码块和安全链接。
```

`category` 是一个已定义的分类键，也可以留空；`tags` 是非空字符串数组，可留空，重复标签会去重。`status` 可填写 `to-try`（待试用）、`using`（在用）、`retired`（不再使用）或留空（尚未设置）。`summary`、`reason`、`scenario` 和 Markdown 正文均可省略。没有个人文件或没有分类的项目属于“未分类”，不会自动补充演示内容。未知分类、非法状态、重复仓库 ID 或无法关联的个人文件会使内容校验失败。Markdown 在构建时清理，原始 HTML 和危险链接不能作为可执行内容发布。

项目可以依据公开 README 和仓库文件整理分类、标签、中文介绍与适用场景，并在正文保留资料链接及查阅日期。资料整理不代表个人试用：收藏理由与使用状态仍需按真实情况填写；访问受限或资料不足的项目应明确注明核验范围。卡片优先显示收藏理由，没有理由时显示已填写的适用场景；两者均为空时才显示待补充提示。

同步只更新快照，不修改分类或个人文件。某仓库不再出现在完整公开 Stars 结果中时，保留其最后一次元数据和笔记并标记为已取消收藏；仓库转为不可见也可能产生此标记。个人使用状态与收藏状态互不影响。

**GitHub Pages 上的笔记是公开内容。** 请勿在仓库或笔记中保存敏感信息、私有资料或令牌；同步凭据只放在本地环境或 GitHub Actions Secrets 中。

## 我的 Skills

通过侧栏“我的 Skills”进入，或直接打开站点 `#skills` 地址。点击“开源收藏”或“我的 Skills”清除该模块的分类选择并展开子分类，再次点击当前模块可收起。模块下直接显示带数量的用途分类，不额外设置“全部”入口或分组说明；有未归类内容时显示“未分类”。点击子分类选中，再次点击同一分类取消选择，搜索、标签等其他筛选条件保持不变。技能侧栏与页面分类筛选同步。支持按名称、用途、场景、输入输出、示例及补充说明搜索，并组合分类和标签筛选；卡片／列表均可打开详情。切换模块时保留各自的搜索、标签等其他筛选条件。

- `content/skills.json` 保存来源仓库 `repositoryUrl` 和整理日期 `reviewedAt`（`YYYY-MM-DD`）。
- `content/skills/<skill-id>.md` 保存每个技能的介绍，文件名与 frontmatter 的 `id` 一致。必填字符串字段为 `id`、`title`、`summary`、`scenario`、`input`、`output`、`example`、`sourceUrl`；`category` 可省略或留空，归入“未分类”；`tags` 和 `requirements` 是字符串数组，正文用于补充能力与使用边界。
- `sourceUrl` 指向来源仓库中对应的 `skills/<skill-id>/SKILL.md`。新增或更新技能时，阅读源文档并同步维护介绍与整理日期，然后运行内容校验；源实现仍在 skills 仓库维护。

当前目录包含十个技能，按研究与阅读、表达与呈现、开发与发布、技能开发、设计与界面、文档处理分类。多数技能需要在请求中明确指定名称；`omc-officecli` 按源说明可自动匹配本地文档读取任务，具体调用方式与依赖见详情。介绍依据维护仓库文档整理，不代表技能运行实测；调用示例是可参考的文本，网站不会执行技能或安装命令。来源仓库 `ohmychaim/skills` 为私有仓库，原始文档需要相应访问权限；此站点公开展示整理后的介绍，不分发原始技能包。构建只读取本博客仓库内的内容，无需访问私有仓库或配置额外令牌。

## 开源趋势

通过侧栏或 `#trends` 进入，默认展示最新完整月份的增长榜；`#trends?month=2026-11` 可直达月份。支持月度增长榜、本月新发现、月度精选、用途分类、搜索、仅看未收藏与项目详情。已整理 2026 年 1–12 月各 25 个候选，共 300 条观测、221 个项目；12 月为截至采集日的进行中记录。

候选来自 [Trendshift 公开月榜](https://trendshift.io/monthly)，本页按月新增 Star 重新排序，不代表全 GitHub 增长榜或 Trendshift 热度排名。来源的 `k` 等缩写显示为约数；日均按统计天数计算，相邻月份均有观测且上月增量非零时才计算日均速度变化，不能将其理解为累计 Star 增长率。首次收录只针对本观察集，首月为基线；缺失月份不补零。中文用途反映资料整理时的项目说明，不冒充当时的发布功能或增长原因。

- `data/trends.json`：月份、截至日期、采集时间、来源链接与月增长事实。
- `content/trends.json`：中文用途、分类、整理日期、每月概述和至少三项精选理由。
- 每月初在安装并可运行 `ego-browser` 的本机执行 `npm run sync:trends`，默认刷新上一自然月；可指定 `npm run sync:trends -- --month 2026-12` 或 `npm run sync:trends -- --year 2026`。全年采集只包含已经开始的月份。
- 命令只更新指定月份，全部采集及结构校验成功后才替换文件，失败保留原快照。检查新项目并补齐中文整理后，运行 `npm run check:content` 与趋势定向测试，再提交发布。没有中文说明或精选引用错误会阻止发布。
- 数据来自公开页面事实与链接，整理内容为独立分析，不调用或再分发 Signal 付费 API 原始数据。构建和访客浏览均只使用本仓库静态数据，无需 Trendshift 账户、令牌或本机浏览器。

## 同步与发布

1. 在仓库 Settings → Pages 中将 Build and deployment 的 Source 设为 **GitHub Actions**，并确保仓库允许 Actions 执行，以及工作流可获得所声明的 `contents`、`pages` 和 `id-token` 权限。若默认分支受保护，需允许同步工作流正常推送，或改用符合仓库规则的提交流程。
2. 同步默认使用内置工作流令牌访问公开 Stars；需要其他只读令牌时，在 Settings → Secrets and variables → Actions 中添加可选的 `STARS_TOKEN`。不要把令牌放进源码、数据、笔记或前端变量。
3. 在 Actions → **Sync GitHub Stars** 选择默认分支并运行，可手动同步。默认每天 UTC 02:17 自动运行；修改或移除 `.github/workflows/sync.yml` 中的 cron 可调整或关闭定时同步，手动入口仍保留。同步仅提交 `data/github-stars.json`，推送发生冲突时失败，不强制覆盖。
4. 默认分支提交会依次校验内容、检查类型、运行定向测试并构建，成功后发布 Pages；PR 只检查和构建。同步提交使用工作流令牌推送后，会显式对该提交执行同样的发布流程。部署会检查该提交是否仍是默认分支最新版本，过期构建会跳过。Pages 配置决定根路径或仓库子路径，构建自动使用对应基础路径。

检查或构建失败不会替换已发布站点。需要回滚时，在默认分支还原有问题的源码、内容或数据提交，再让工作流检查并发布新的还原提交；无需强制改写历史或删除个人笔记。首次配置后，可在 Actions 查看同步和发布日志，并从 Pages 地址确认站点更新。
