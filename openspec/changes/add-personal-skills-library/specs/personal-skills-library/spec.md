## ADDED Requirements

### Requirement: 独立技能模块导航

站点 SHALL 提供“我的 Skills”入口，与开源收藏共享整体导航和紧凑视觉；技能模块 MUST 能通过 `#skills` 直接访问，支持刷新和浏览器前进后退，保持模块各自筛选状态。

#### Scenario: 从收藏进入并返回
- **WHEN** 用户筛选 Stars 后进入“我的 Skills”再返回
- **THEN** 网站显示对应模块，Stars 筛选条件保持不变，技能不会混入 Stars 数量或分类统计

#### Scenario: 直接访问与历史导航
- **WHEN** 用户打开站点 `#skills`、刷新或使用浏览器前进后退
- **THEN** 模块与地址锚点一致，GitHub Pages 子路径部署无需服务端路由

### Requirement: 有来源的技能介绍

系统 SHALL 收录 omc-deep-reading、omc-answer-me-with-html、omc-skill-creator、omc-github-push、omc-ui-design，每项 MUST 提供中文用途、分类、标签、适用场景、输入、输出、调用示例、前置条件和原始文档链接。系统 SHALL 标明整理日期、显式调用条件和私有仓库访问要求。

#### Scenario: 查看技能详情
- **WHEN** 用户打开某个技能
- **THEN** 显示该技能的用途、场景、输入输出、示例、前置条件、补充说明和对应 SKILL.md 链接，示例只作为文本展示

### Requirement: 技能搜索与筛选

系统 SHALL 支持按名称、用途、场景、输入输出、示例、标签和正文进行不区分大小写的搜索，并支持分类与标签组合筛选、重置及卡片／列表切换。

#### Scenario: 按场景组合筛选
- **WHEN** 用户输入场景关键词并选择分类和标签
- **THEN** 只显示同时匹配的技能，结果数量及时更新

#### Scenario: 没有匹配的技能
- **WHEN** 搜索与筛选组合没有匹配结果
- **THEN** 显示明确的空结果提示与重置入口，重置后显示全部技能

#### Scenario: 空目录
- **WHEN** 技能目录中没有内容文件
- **THEN** 显示尚未收录技能的状态，不伪造数据

### Requirement: 技能内容校验与安全渲染

系统 MUST 从博客仓库中维护的 Markdown 和目录元数据构建技能目录，校验稳定名称、必填字段、数组、日期及来源链接，清理不安全 HTML；构建 MUST 不依赖私有来源仓库或本机绝对路径。

#### Scenario: 内容格式错误
- **WHEN** 技能文件名与名称不符、字段缺失、日期或来源 URL 非法
- **THEN** 校验失败并指出文件与字段，发布流程停止

#### Scenario: 不安全的 Markdown
- **WHEN** 正文包含原始 HTML 或危险协议链接
- **THEN** 输出不含可执行 HTML 或危险链接，正常说明内容仍可阅读

### Requirement: 响应式与键盘浏览

技能模块 SHALL 在桌面和手机上保持可读、无整页水平溢出，详情 SHALL 支持关闭按钮、Escape 和焦点归还；搜索快捷键 SHALL 仅作用于当前模块，输入控件中输入斜杠不得抢夺焦点。

#### Scenario: 窄屏查看长技能名与详情
- **WHEN** 用户在 390px 屏幕切换视图、筛选并打开长名称技能详情
- **THEN** 控件重排、正文换行、详情可滚动且无整页横向溢出

#### Scenario: 关闭详情与输入快捷键
- **WHEN** 用户用 Escape 关闭技能详情或在标签搜索中输入斜杠
- **THEN** 关闭后焦点归还触发按钮，输入斜杠时焦点仍在当前输入框
