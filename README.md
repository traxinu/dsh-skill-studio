# Skill Studio（dsh-skill-studio）

[![test](https://github.com/traxinu/dsh-skill-studio/actions/workflows/test.yml/badge.svg)](https://github.com/traxinu/dsh-skill-studio/actions/workflows/test.yml)

一个 DSH 插件 bundle，提供两项能力：

1. **查看全部 DSH skill 及其作用范围**：读取 skill 注册表，联合所有 agent preset 和 workspace，给出有效 skill、来源、模型/用户调用权限、预设和适用工作区。
2. **用工具引导创建 skill**：`skill_author` 先返回设计向导与模板；用户确认设计后，再把规范的 `SKILL.md` 写入用户级或项目级 skill 目录。

左侧栏另外提供一个全局「Skill 管理」页面，用于浏览和筛选这些信息。

## 安装

需要 DSH `^0.4.0-rc.1`，没有额外的 npm 依赖或后端服务。在另一台 DSH 中打开 **插件 → 添加插件**，输入固定到完整 commit 的 GitHub 地址：

```text
github:traxinu/dsh-skill-studio#<40位完整commit>
```

也可以把同一个 spec 交给 `plugin_manager` 的 `install_bundle`。安装并启用后，DSH 左侧会出现「Skill 管理」入口。如果原来装了旧的本地 `@local/dsh-skill-studio`，建议先停用，避免同时出现另一套入口和工具。

## 工具

| 工具 | 用途 |
|---|---|
| `skill_catalog(query?, source?)` | 列出所有有效 skill 的摘要、来源、调用权限、预设、工作区和路径。`query` 对名称、描述、适用时机、来源和路径做不区分大小写的筛选；`source` 按来源精确筛选，例如 `bundled`、`user-dsh`、`project-dsh`。 |
| `skill_author(action?, brief?, name?, description?, whenToUse?, body?, target?, overwrite?, confirm?)` | `action: "guide"`（默认）返回设计问卷、写法规则和 `SKILL.md` 模板；`action: "save"` 校验并写入 skill 文件。保存前必须先向用户展示设计并取得确认，然后传 `confirm: true`。 |

### 创建流程

1. 调用 `skill_catalog` 检查是否重名，了解现有 skill 的来源和工作区范围；
2. 调用 `skill_author` 且不传 `action`（或 `action: "guide"`），把用户的用途放进 `brief`；
3. agent 根据向导向用户提问、起草并确认设计；
4. 调用 `skill_author({ action: "save", name, description, whenToUse, body, target, confirm: true })`。
   - `target: "user"`（默认）：写到 `~/.dsh/skills/<name>/SKILL.md`，同一 DSH 用户的所有工作区可见；
   - `target: "project"`：写到当前项目根目录的 `.dsh/skills/<name>/SKILL.md`，仅该项目（及其子目录会话）可见；
   - 目标文件已存在时，需显式传 `overwrite: true`；
   - 失败时不会留下半成品，名称、说明或正文格式不符合要求会在写文件前拒绝。

DSH 的 skill 文件监视器会发现新文件，通常下一个请求就能在对应范围看到它。之后用 `skill_catalog` 验证即可。

## 作用范围怎样理解

- **来源**：`bundled`（DSH 内置）、`user-dsh`（`~/.dsh/skills`）、`user-agents`（`~/.agents/skills` 兼容根）、`project-dsh`（项目 `.dsh/skills`）、`project-agents`（项目 `.agents/skills`）、`custom`、`runtime`。
- **调用方式**：`modelInvocable` 表示 agent 的 skill 工具/目录可调用；`userInvocable` 表示用户可以用 `/name` 直接调用。两个标志相互独立。
- **预设与工作区**：页面列出每个 skill 在哪些 agent preset 和 workspace 中可见；跨两者进行联合去重。
- **完整范围**：本插件汇总每个已声明 preset 与 workspace 组合下注册表的**有效胜出定义**。同一名称被更高优先级遮蔽的低优先级副本不会单独列出（注册表只暴露胜出项）。
- 每次读取都是当前实时结果；skill 文件被修改后刷新页面或再次调用 `skill_catalog` 即可。

## 管理页

左侧栏的全局「Skill 管理」入口：

- 统计有效 skill 数量和发现范围（工作区数 × 预设数）；
- 按名称/描述搜索，按来源、预设、工作区筛选；
- 点击 skill 查看描述、适用时机、调用权限、来源、`SKILL.md` 路径和完整作用范围；
- 对用户级和项目级文件系统 skill 提供一键「停用 / 恢复」按钮；
- 展开「用工具创建 skill」查看创建提示示例与三个步骤；
- 显示不完整发现或某作用域读取失败的警告。

创建和保存仍通过 agent 工具完成。停用/恢复操作只修改 `SKILL.md` 顶层的
`disable-model-invocation` 和 `user-invocable`，不会删除文件。

### 停用与恢复

- **停用**：同时写入 `disable-model-invocation: true` 和 `user-invocable: false`，模型目录、`skill` 工具和用户 `/name` 入口都不再加载它；
- **恢复**：按停用前的调用权限恢复这两个字段。原值保存在 `~/.dsh/skill-studio-state.json`（或 `$DSH_HOME/skill-studio-state.json`），所以原来只允许用户调用等部分权限也能还原；
- 若 skill 原本就手工关闭了任一权限、没有本插件的状态记录，点击恢复会把两项权限都打开；
- 仅允许来源为 `user-dsh`、`user-agents`、`project-dsh`、`project-agents` 的 skill；内置、runtime 和自定义来源会显示只读说明；
- 写入后由 DSH skill 监视器异步刷新；页面会稍等后重新拉取状态，如果仍显示旧状态可再点「刷新」。

## 限制

- 必须在 DSH 中启用 `skill` 子系统（`skills` 服务）；没有注册表时页面和 `skill_catalog` 会给出明确错误。
- union 的是所有 preset/workspace 下的有效 skill；同名遮蔽副本和无效 `SKILL.md` 不列出。
- worktree/临时执行宿主中的 skill 不包含在这个汇总里（当前只查询工作区登记目录）。
- `skill_author` 只写用户全局和当前项目 `.dsh/skills` 根；不写 `.agents/skills` 或插件内置 skill 目录。
- 本插件不读取 skill 正文，也不替代内置 `skill` 工具加载完整指令；`skill_catalog` 输出的是摘要和元数据。
- 停用/恢复只覆盖上述四类文件系统来源，不会修改内置、runtime 或自定义来源注册的 skill。

## 开发和测试

```sh
npm test
```

测试只使用临时目录，不访问网络。

## License

[MIT](LICENSE)
