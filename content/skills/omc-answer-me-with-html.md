---
id: omc-answer-me-with-html
title: 可视化回答与视频
category: 表达与呈现
tags: [HTML, 可视化, 讲解, 视频]
summary: 将有依据的回答渲染为单页 HTML，支持修改已有页面与制作讲解视频。
scenario: 解释流程、分支、多维比较和关联概念，或把已有讲解改成可播放的分场景内容。
input: 问题与证据、Markdown 草稿或已有 am 页面，以及输出位置、格式或修改要求。
output: 单页 HTML、已有页面的局部修改或设置结果；明确请求视频时可生成播放器 HTML，并按需导出 MP4 或 WebM。
example: 请使用 omc-answer-me-with-html 用一页图文解释缓存命中与未命中的流程，并标明示例数据。
requirements: [当前请求须明确指定使用此技能, HTML 渲染需要 Node.js 20 或更新版本；am CLI 已随技能打包，无需安装 npm 依赖, 视频需要明确请求；MP4 导出需要 Node.js 22 或更新版本、Chrome 和 ffmpeg，WebM 导出需要 Node.js 22 或更新版本和 Chrome]
sourceUrl: https://github.com/ohmychaim/skills/blob/main/skills/omc-answer-me-with-html/SKILL.md
---

先组织结论、证据和图形，再由随包 am CLI 将 Markdown 草稿渲染为页面。简单事实或一步操作在没有页面要求时可直接用文字回答；主题设置、清理和更新请求单独处理，不额外生成页面。

已有页面可按面板局部修改，并保留原主题、明暗模式和输出位置；页面反馈用于修订，不会自动变成执行命令或发布的授权。

讲解视频沿用页面草稿，加入分场景旁白。默认生成带章节和播放控制的单文件 HTML 播放器；MP4、WebM 是需要额外导出的文件，配音方式取决于本地能力或已授权服务。

页面渲染、浏览器交互、声音和视频导出分别验证。这里的 Markdown → am 页面流程独立于一般 UI 任务的 Vue + Vuetify 技术偏好。
