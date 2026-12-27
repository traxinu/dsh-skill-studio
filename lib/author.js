import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const SKILL_GUIDE = [
  '# 创建一个 DSH skill',
  '',
  '先和用户确认用途和边界，再起草；用户确认设计后才调用 skill_author 的 save 动作。不要把一次性的任务写成 skill。',
  '',
  '## 设计前先问清',
  '1. 这个 skill 解决哪类反复出现的任务？什么时候应该触发，什么时候不应该触发？',
  '2. 用户会提供什么输入、文件或上下文？有什么前置条件？',
  '3. 输出是什么格式，谁使用？是否需要引用来源、证据或验证结果？',
  '4. 具体步骤是什么？有哪些决策分支、常见错误或注意事项？',
  '5. 是否需要运行脚本、联网、写文件、调用工具或请求权限？失败时怎么办？',
  '6. 哪些内容适合放在 skill 里，哪些应留给用户当前请求或现有工具？',
  '',
  '## 好的 skill 形状',
  '- `name`：kebab-case；`description` 用一句话说清用途和触发场景，尽量包含用户会用的关键词。',
  '- `whenToUse`：补充“什么时候用、什么时候不用”。',
  '- 正文只写可复用的流程，不写某个具体项目的临时事实或密钥。',
  '- 用命令式、可执行的步骤；写清输入、输出、验证和失败处理。',
  '- 需要读取的模板、参考资料、脚本放在 skill 目录里，并在正文用相对路径引用。',
  '- 说明工具失败时的降级方式；任何删除、修改、上传等副作用都要先得到用户同意。',
  '',
  '## 保存位置',
  '- `target: "user"` → `~/.dsh/skills/<name>/SKILL.md`，同一 DSH 用户的所有工作区可用。',
  '- `target: "project"` → 当前项目的 `.dsh/skills/<name>/SKILL.md`，仅在该项目（及其子目录会话）可用。',
  '- 项目级同名 skill 会遮蔽用户级同名 skill；创建前先调用 skill_catalog 查重名。',
  '- 文件写入后由 DSH 的 skill 监视器发现，通常下一个请求就能看到，无需重启。',
  '',
  '## 写完后验证',
  '- 新开一个相关请求，确认 skill 会在正确的范围内出现。',
  '- 用一个正面例子和一个不该触发的反例测试。',
  '- 检查脚本路径、相对资源引用、输出格式和错误分支。',
  '- 更新 skill 时保留一个简单版本记录或说明变化。',
].join('\n')

export const SKILL_TEMPLATE = [
  '---',
  'name: your-skill-name',
  'description: "Use when the user needs ..."',
  'whenToUse: "Use for ...; do not use for ..."',
  '---',
  '',
  '# Your skill title',
  '',
  '## 何时使用',
  '...',
  '',
  '## 输入与前提',
  '...',
  '',
  '## 步骤',
  '1. ...',
  '2. ...',
  '3. ...',
  '',
  '## 输出要求',
  '...',
  '',
  '## 验证与失败处理',
  '...',
  '',
  '## 不要做什么',
  '...',
].join('\n')

const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function renderSkillMarkdown({ name, description, whenToUse, body }) {
  if (typeof name !== 'string' || !SKILL_NAME.test(name) || name.length > 80) {
    throw new Error('name 必须是 kebab-case（小写字母、数字和单个连字符），且不超过 80 个字符。')
  }
  const normalizedDescription = typeof description === 'string'
    ? description.replace(/\s+/g, ' ').trim()
    : ''
  if (normalizedDescription === '') throw new Error('description 不能为空。')
  if (normalizedDescription.length > 500) throw new Error('description 请控制在 500 个字符以内。')
  const normalizedWhen = typeof whenToUse === 'string' ? whenToUse.replace(/\s+/g, ' ').trim() : ''
  if (normalizedWhen.length > 1000) throw new Error('whenToUse 请控制在 1000 个字符以内。')
  if (typeof body !== 'string' || body.trim() === '') throw new Error('body 不能为空。')
  if (body.length > 200000) throw new Error('body 过长；请拆分为精简的 SKILL.md 和参考资源文件。')
  const lines = ['---', `name: ${name}`, `description: ${JSON.stringify(normalizedDescription)}`]
  if (normalizedWhen !== '') lines.push(`whenToUse: ${JSON.stringify(normalizedWhen)}`)
  lines.push('---', '', body.replace(/^\uFEFF/, '').trim(), '')
  return lines.join('\n')
}

export async function resolveAuthorCwd(ctx, exec) {
  const workingDirectory = typeof ctx.get === 'function' ? ctx.get('workingDirectory') : ctx.workingDirectory
  if (workingDirectory !== undefined && exec?.agent !== undefined) {
    try {
      if (typeof workingDirectory.ensure === 'function') {
        const cwd = await workingDirectory.ensure(exec.agent, exec.signal)
        if (typeof cwd === 'string' && cwd !== '') return cwd
      }
      if (typeof workingDirectory.get === 'function' && exec.agent.session !== undefined) {
        const cwd = workingDirectory.get(exec.agent.session)
        if (typeof cwd === 'string' && cwd !== '') return cwd
      }
    } catch (error) {
      if (exec.signal?.aborted) throw error
      throw new Error(`无法确定当前工作区：${error instanceof Error ? error.message : String(error)}`)
    }
  }
  return process.cwd()
}

export function findProjectRoot(start) {
  let current = path.resolve(start)
  for (;;) {
    if (fs.existsSync(path.join(current, '.git'))) return current
    const parent = path.dirname(current)
    if (parent === current) return path.resolve(start)
    current = parent
  }
}

export function skillTargetPath(target, cwd, name) {
  if (target !== 'user' && target !== 'project') throw new Error('target 只能是 "user" 或 "project"。')
  const base = target === 'user'
    ? path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'skills')
    : path.join(findProjectRoot(cwd), '.dsh', 'skills')
  return path.join(base, name, 'SKILL.md')
}

export function saveSkillFile({ target, cwd, name, description, whenToUse, body, overwrite = false }) {
  const content = renderSkillMarkdown({ name, description, whenToUse, body })
  const file = skillTargetPath(target, cwd, name)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  try {
    fs.writeFileSync(file, content, { encoding: 'utf8', flag: overwrite ? 'w' : 'wx', mode: 0o600 })
  } catch (error) {
    if (error?.code === 'EEXIST') {
      const conflict = new Error(`目标 skill 文件已存在：${file}。确认要更新时传 overwrite: true。`)
      conflict.code = 'SKILL_EXISTS'
      throw conflict
    }
    throw error
  }
  return { file, content }
}
