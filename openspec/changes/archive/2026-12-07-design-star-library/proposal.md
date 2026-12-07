## Why

GitHub Star 列表越来越长，仅靠仓库名称和原始描述，难以按用途找到项目，也容易遗忘收藏理由。需要将真实收藏与中文说明、分类、标签和使用心得结合起来，并依据现有交互原型建立适合日常查阅的个人收藏站。

## What Changes

- 基于 Vue 3、Vite 和 Vuetify 实现「拾星」收藏站，使用本 change 内的 [prototype.html](prototype.html) 作为界面与交互参考。
- 沿用当前原型的灰白页面、石墨色文字、绿色站点标志与交互强调，以及米金、淡紫、浅绿等多色项目图标；实现桌面侧栏、多列卡片、列表视图和移动端布局。
- 同步 `enjoychaim` 的全部 GitHub Stars，提供 Actions 手动触发与可配置的定时同步；只有完整成功的同步才能更新本地快照。
- 以稳定仓库 ID 关联自动生成的仓库元数据与人工维护的内容。主分类、多个标签、中文介绍、收藏理由、适用场景、使用状态及 Markdown 心得通过仓库文件维护；同步不得覆盖这些内容。
- 提供全部收藏、未整理与主分类入口，支持文本搜索、状态／标签／语言组合筛选、结果计数、排序和卡片／列表切换。
- 提供只读详情弹窗，展示仓库信息和个人笔记，支持跳转 GitHub；保留取消 Star 的项目及其个人内容，并独立标记其收藏状态。
- 通过 GitHub Actions 校验、构建和部署到 GitHub Pages，提交内容后更新网站；同步凭据仅用于 Actions，不进入前端。
- 原型中的 12 个真实仓库仅用于设计展示。正式页面使用完整同步结果，分类、状态、个人笔记不从演示样本自动导入，统计值由实际数据计算。

## Capabilities

### New Capabilities

- `github-star-sync`：分页同步指定账户的公开 Stars、完整快照更新、仓库 ID 关联、取消／重新收藏处理与同步失败保护。
- `collection-content`：独立维护分类、标签、使用状态、中文说明和 Markdown 笔记；校验内容并生成可供页面读取的收藏数据。
- `collection-experience`：原型对应的视觉、响应式导航、搜索筛选、排序、视图切换、统计、空状态及可访问的详情体验。
- `static-publishing`：静态构建、GitHub Pages 子路径支持、内容提交及同步后的自动部署、可配置的同步工作流与凭据隔离。

### Modified Capabilities

无。项目当前没有既有主规格。

## Impact

- 新增前端应用、收藏同步脚本、仓库元数据与人工内容目录、针对性检查和 GitHub Actions 工作流。
- 新增 Vue 3、Vite、Vuetify，以及 Markdown 解析与 HTML 清理所需的成熟依赖；具体版本在实现时锁定。
- 外部依赖为 GitHub REST API、Actions 和 Pages。数据源为 [enjoychaim 的 Stars](https://github.com/enjoychaim?tab=stars)。
- 网站公开、只读，无后端、数据库或登录系统；不提供网页内保存、评论、社交、访问量运营和完整博客功能。
- 此 change 的范围是上述第一版网站的完整实现；独立 HTML 原型保留为视觉与交互参考，正式功能由应用、数据管线和发布工作流提供。
