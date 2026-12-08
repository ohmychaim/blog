---
id: omc-github-push
title: GitHub 工作区发布
category: 开发与发布
tags: [GitHub, Git, API, 工作区快照, 推送]
summary: 通过 GitHub API 发布完整工作区快照，目标为 origin 当前分支时同步本地 Git。
scenario: 明确选择通过 GitHub API 发布整个工作区，需要先检查文件范围，并区分远端发布和本地同步结果。
input: 整个 Git 工作区、目标仓库和分支、非空提交说明；默认目标为 origin 的当前分支。
output: 提交链接、目标仓库和分支、文件内容上传与复用统计，以及远端发布和本地同步各自的结果。
example: 请使用 omc-github-push 将当前仓库的整个工作区发布到 origin 当前分支，先干跑检查范围，提交说明为“更新文档”。
requirements: [当前请求须明确指定使用此技能并授权发布整个工作区, 需要 Python 3.9 或更新版本、Git 和已认证的 GitHub CLI, 仅支持 github.com 的 SHA-1 Git 工作区；已有目标分支 HEAD 必须与本地 HEAD 一致, 本地同步仍需要 git fetch；Git LFS 文件需另行处理]
sourceUrl: https://github.com/ohmychaim/skills/blob/main/skills/omc-github-push/SKILL.md
---

快照包含未暂存修改、未忽略的未跟踪文件和删除，范围不限于暂存区；从子目录调用也处理整个仓库。先干跑检查文件清单和目标。已跟踪但被当前规则忽略的文件会从新快照移除，本地文件仍保留。

远端领先、本地有未推送提交、历史分叉、正在合并或索引冲突时停止，不自动重置、变基或强推。只发布部分文件的需求不适合直接使用此工具。

通过 GitHub Git Data API 复用已有文件内容，以冻结快照生成提交，并以非强制方式更新分支。只有目标为 origin 当前分支才同步本地；指定其他仓库或分支时，只发布远端并保留当前本地状态。

API 发布成功后，本地 fetch 或同步仍可能失败，结果会分别报告。请求超时可能发生在服务端已写入之后，应先核对远端状态，不直接重试整次推送。
