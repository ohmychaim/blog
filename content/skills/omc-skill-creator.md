---
id: omc-skill-creator
title: 技能编写与评估
category: 技能开发
tags: [Skill, 编写, 评估]
summary: 创建、定向修改、审查或评估可复用的 Agent Skill。
scenario: 需要把具体工作方法整理成技能，或检查已有技能是否清晰可靠。
input: 目标任务、使用场景和输出要求；修改或审查时提供现有技能。
output: 技能文件、针对性审查意见或有证据的评估结果。
example: 请使用 omc-skill-creator 为团队代码审查创建一个技能，说明调用边界和验证方法。
requirements: [当前请求须明确指定使用此技能, 需要能访问目标文件和相关参考资料, 验证工具及实际试用能力取决于环境]
sourceUrl: https://github.com/ohmychaim/skills/blob/main/skills/omc-skill-creator/SKILL.md
---

从任务、调用策略和实际结果出发，选择足够小的技能结构，并按改动风险选择格式检查、代表性试用或行为对照。只审查时交付问题和建议，不修改文件。

格式检查、行为实测与用户满意度分别报告；创建技能本身不自动授权安装、提交或发布。
