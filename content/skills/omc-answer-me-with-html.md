---
id: omc-answer-me-with-html
title: 可视化回答
category: 表达与呈现
tags: [HTML, 可视化, 讲解]
summary: 将需要可视化解释的回答组织成单页 HTML。
scenario: 需要用流程、比较或关联图帮助读者理解复杂问题。
input: 问题、可用证据和可选的页面或输出位置要求。
output: Markdown 草稿渲染的单页 HTML；按明确请求也可制作讲解视频。
example: 请使用 omc-answer-me-with-html 用一页图文解释缓存命中与未命中的流程。
requirements: [当前请求须明确指定使用此技能, 页面渲染需要 Node.js 20 或更新版本及技能自带的渲染工具, 制作视频需要明确的视频请求]
sourceUrl: https://github.com/ohmychaim/skills/blob/main/skills/omc-answer-me-with-html/SKILL.md
---

根据问题组织结论、证据和图形，再由随技能提供的工具渲染页面；也支持管理设置和修改已有页面。简单事实如果没有要求页面，可以直接用文字回答。

页面生成成功与浏览器交互验证是不同的结果。视频、安装和发布都需要相应请求或授权。
