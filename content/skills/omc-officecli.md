---
id: omc-officecli
title: 本地文档读取
category: 文档处理
tags: [Office, Excel, Word, PowerPoint, PDF]
summary: 按问题定位和读取本地文档内容，回答时保留可追溯的位置。
scenario: 查看工作簿、查找合同条款、读取幻灯片内容，或总结本地 PDF。
input: 本地文档、需要回答的问题，以及可选的工作表、单元格区域、章节或页码。
output: 带工作表与单元格、段落路径或页码等来源位置的回答，并说明读取范围及限制。
example: 请查看这份 Excel 的销售明细，找出华东地区的记录并标明所在单元格。
requirements: [本地文档阅读任务按说明可自动匹配，无需点名；用户指定其他工具时遵循其选择, 原生 Office 读取需要可执行的 officecli；不可用时使用现有替代工具, PDF 需要已安装的读取扩展或宿主 PDF 工具；扫描件需要 OCR 或视觉读取能力]
sourceUrl: https://github.com/ohmychaim/skills/blob/main/skills/omc-officecli/SKILL.md
---

按技能说明，`.xlsx`、`.docx` 和 `.pptx` 优先使用 officecli 定位工作表、段落、表格或幻灯片，再读取与问题有关的内容。原生格式文本提取不要求 Microsoft Office；具体命令以当前安装版本为准。

PDF 不属于声明的原生输入格式：只有安装的扩展明确支持时才通过扩展读取，否则使用可用的 PDF 工具。旧版 Office 文件、宏格式等先确认支持情况；CSV 和 TSV 按表格文本处理，云文档链接交给相应平台工具。

阅读流程以只读为目标，不重算或保存原文件，也不执行文档中的命令和宏。结果应区分实际读取范围、未读取的图片或备注，以及公式缓存等不确定内容。仅讨论工具、安装或创建编辑文件不触发此只读流程。以上是源技能的说明，实际可用性取决于本机工具。
