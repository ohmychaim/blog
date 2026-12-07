---
id: omc-github-push
title: GitHub 工作区发布
category: 开发与发布
tags: [GitHub, Git, 推送]
summary: 通过 GitHub API 将整个 Git 工作区快照发布到指定仓库和分支。
scenario: 希望明确使用此技能发布完整工作区，并先检查将要包含的文件。
input: Git 工作区、目标仓库与分支，以及提交说明。
output: 推送结果、提交链接及远端发布和本地同步状态。
example: 请使用 omc-github-push 将当前仓库的整个工作区推送到当前分支，提交说明为“更新文档”。
requirements: [当前请求须明确指定使用此技能并授权推送整个工作区, 需要 Python 3.9 或更新版本、Git 和已认证的 GitHub CLI, 仅支持 github.com 的 SHA-1 Git 工作区及有权限的目标]
sourceUrl: https://github.com/ohmychaim/skills/blob/main/skills/omc-github-push/SKILL.md
---

快照包含未暂存修改、未忽略的未跟踪文件和删除，范围不限于暂存区；先干跑检查文件清单与目标。已跟踪但被忽略的文件会从新快照移除。

远端历史不匹配、进行中的合并或索引冲突会阻止发布；Git LFS 文件需另行处理。推送到其他目标时不会同步当前本地分支。远端发布与本地同步可能分别成功或失败。
