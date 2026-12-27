import { buildSkillCatalog } from './lib/catalog.js'
import {
  SKILL_GUIDE,
  SKILL_TEMPLATE,
  renderSkillMarkdown,
  resolveAuthorCwd,
  saveSkillFile,
} from './lib/author.js'
import { defaultToggleStatePath, isEditableSource, toggleSkillPermissions } from './lib/toggle.js'
import path from 'node:path'

export const name = 'dsh-skill-studio'
export const inject = ['tools', 'webServer']

const API_PREFIX = '/dsh-skill-studio/api/'
const API_ROUTE_PATH = '/dsh-skill-studio/api'

class HttpError extends Error {
  constructor(status, message, code = 'error') {
    super(message)
    this.status = status
    this.code = code
  }
}

function sendJson(res, status, value) {
  if (res.headersSent) {
    res.end()
    return
  }
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(value))
}

function errorText(error) {
  const text = error instanceof Error ? error.message : String(error)
  return text.length > 1000 ? `${text.slice(0, 1000)}…` : text
}

async function readJsonBody(req, limit = 64 * 1024) {
  const chunks = []
  let total = 0
  for await (const chunk of req) {
    total += chunk.length
    if (total > limit) throw new HttpError(413, '请求体过大。', 'payload-too-large')
    chunks.push(chunk)
  }
  if (total === 0) return {}
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error('expected an object')
    }
    return value
  } catch {
    throw new HttpError(400, '请求体必须是 JSON 对象。', 'invalid-json')
  }
}

const CATALOG_SKILL_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    name: { type: 'string' },
    description: { type: 'string' },
    whenToUse: { type: 'string' },
    source: { type: 'string' },
    provider: { type: 'string' },
    path: { type: 'string' },
    modelInvocable: { type: 'boolean' },
    userInvocable: { type: 'boolean' },
    presets: { type: 'array', items: { type: 'string' } },
    workspaces: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'name', 'description', 'whenToUse', 'source', 'provider', 'path',
    'modelInvocable', 'userInvocable', 'presets', 'workspaces',
  ],
}

const CATALOG_OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    summary: { type: 'string' },
    scopeSummary: { type: 'string' },
    total: { type: 'integer' },
    complete: { type: 'boolean' },
    warnings: { type: 'array', items: { type: 'string' } },
    skills: { type: 'array', items: CATALOG_SKILL_SCHEMA },
  },
  required: ['summary', 'scopeSummary', 'total', 'complete', 'warnings', 'skills'],
}

const AUTHOR_OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    action: { type: 'string', enum: ['guide', 'save'] },
    summary: { type: 'string' },
    guide: { type: 'string' },
    template: { type: 'string' },
    name: { type: 'string' },
    path: { type: 'string' },
  },
  required: ['action', 'summary', 'guide', 'template', 'name', 'path'],
}

function asObject(args) {
  return args !== null && typeof args === 'object' && !Array.isArray(args) ? args : {}
}

function parseCatalogArgs(args) {
  const value = asObject(args)
  if (value.query !== undefined && typeof value.query !== 'string') {
    throw new Error('skill_catalog "query" must be a string.')
  }
  if (value.source !== undefined && typeof value.source !== 'string') {
    throw new Error('skill_catalog "source" must be a string.')
  }
  return {
    ...(value.query !== undefined ? { query: value.query.trim() } : {}),
    ...(value.source !== undefined ? { source: value.source.trim() } : {}),
  }
}

function parseAuthorArgs(args) {
  const value = asObject(args)
  const action = value.action === undefined ? 'guide' : value.action
  if (action !== 'guide' && action !== 'save') {
    throw new Error('skill_author "action" must be "guide" or "save".')
  }
  if (value.brief !== undefined && typeof value.brief !== 'string') {
    throw new Error('skill_author "brief" must be a string.')
  }
  if (action === 'guide') return { action, ...(value.brief !== undefined ? { brief: value.brief } : {}) }
  if (value.confirm !== true) {
    throw new Error('请先向用户展示并确认 skill 设计，再以 confirm: true 保存。')
  }
  for (const field of ['name', 'description', 'body']) {
    if (typeof value[field] !== 'string' || value[field].trim() === '') {
      throw new Error(`skill_author save requires a non-empty string in "${field}".`)
    }
  }
  if (value.target !== undefined && value.target !== 'user' && value.target !== 'project') {
    throw new Error('skill_author "target" must be "user" or "project".')
  }
  if (value.whenToUse !== undefined && typeof value.whenToUse !== 'string') {
    throw new Error('skill_author "whenToUse" must be a string.')
  }
  if (value.overwrite !== undefined && typeof value.overwrite !== 'boolean') {
    throw new Error('skill_author "overwrite" must be a boolean.')
  }
  // Validate before touching disk, so a typo cannot leave a broken skill file.
  renderSkillMarkdown({
    name: value.name,
    description: value.description,
    whenToUse: value.whenToUse ?? '',
    body: value.body,
  })
  return {
    action,
    name: value.name,
    description: value.description,
    whenToUse: value.whenToUse ?? '',
    body: value.body,
    target: value.target ?? 'user',
    overwrite: value.overwrite === true,
  }
}

function scopedSkillTool(item) {
  return {
    name: item.name,
    description: item.description,
    whenToUse: item.whenToUse,
    source: item.source,
    provider: item.provider,
    path: item.path,
    modelInvocable: item.modelInvocable,
    userInvocable: item.userInvocable,
    presets: item.presets.map(preset => preset.name),
    workspaces: item.workspaces.map(workspace => workspace.title || workspace.path),
  }
}

function renderCatalogValue(value) {
  const lines = [value.summary, `作用范围：${value.scopeSummary}`]
  if (value.warnings.length > 0) lines.push(`Warnings: ${value.warnings.join('；')}`)
  for (const skill of value.skills) {
    lines.push('', `- ${skill.name} — ${skill.description}`)
    lines.push(`  来源：${skill.source} · provider ${skill.provider} · 模型调用：${skill.modelInvocable ? '是' : '否'} · 用户调用：${skill.userInvocable ? '是' : '否'}`)
    if (skill.whenToUse !== '') lines.push(`  适用：${skill.whenToUse}`)
    lines.push(`  可见范围：预设 [${skill.presets.join(', ') || '—'}]；工作区 [${skill.workspaces.join(', ') || '—'}]`)
    if (skill.path !== '') lines.push(`  路径：${skill.path}`)
  }
  return lines.join('\n')
}

function renderAuthorValue(value) {
  if (value.action === 'save') return value.summary
  return [
    value.summary,
    '',
    value.guide,
    '',
    '## 可参考的 SKILL.md 模板',
    '',
    '```markdown',
    value.template,
    '```',
  ].join('\n')
}

export function apply(ctx) {
  async function buildState(signal) {
    const catalog = await buildSkillCatalog(ctx, { ...(signal ? { signal } : {}) })
    return { ...catalog, generatedAt: new Date().toISOString() }
  }

  async function handleRequest(req, res, peer) {
    try {
      if (peer !== undefined && peer?.principal?.kind !== 'owner') {
        return sendJson(res, 403, { error: '需要本机所有者权限。', code: 'forbidden' })
      }
      const url = new URL(typeof req.url === 'string' ? req.url : '/', 'http://localhost')
      if (!url.pathname.startsWith(API_PREFIX)) {
        return sendJson(res, 404, { error: '未知接口。', code: 'not-found' })
      }
      const action = url.pathname.slice(API_PREFIX.length)
      const method = req.method ?? 'GET'
      if (action === 'state') {
        if (method !== 'GET' && method !== 'HEAD') return sendJson(res, 405, { error: '该接口只支持 GET。', code: 'method-not-allowed' })
        return sendJson(res, 200, await buildState(AbortSignal.timeout(30000)))
      }
      if (action === 'toggle') {
        if (method !== 'POST') return sendJson(res, 405, { error: '该接口只支持 POST。', code: 'method-not-allowed' })
        const body = await readJsonBody(req)
        if (typeof body.path !== 'string' || body.path.trim() === '') {
          throw new HttpError(400, 'path 不能为空。', 'invalid-request')
        }
        if (body.action !== 'enable' && body.action !== 'disable') {
          throw new HttpError(400, 'action 只能是 enable 或 disable。', 'invalid-request')
        }
        const targetPath = path.resolve(body.path)
        const catalog = await buildSkillCatalog(ctx, { signal: AbortSignal.timeout(30000) })
        const candidates = catalog.skills.filter(skill => skill.path !== '' && path.resolve(skill.path) === targetPath)
        if (candidates.length === 0) {
          throw new HttpError(404, '没有在 Skill 列表中找到这个 skill 文件，请先刷新。', 'skill-not-found')
        }
        const skill = candidates.find(item => isEditableSource(item.source))
        if (skill === undefined) {
          throw new HttpError(403, '内置、runtime 或其他自定义来源的 skill 不能在页面中停用或恢复。', 'skill-not-editable')
        }
        try {
          const result = toggleSkillPermissions({
            filePath: targetPath,
            source: skill.source,
            enabled: body.action === 'enable',
            modelInvocable: skill.modelInvocable,
            userInvocable: skill.userInvocable,
            stateFile: defaultToggleStatePath(),
          })
          return sendJson(res, 200, { ok: true, action: body.action, ...result })
        } catch (error) {
          if (error?.code === 'SKILL_NOT_EDITABLE') {
            throw new HttpError(403, error.message, 'skill-not-editable')
          }
          throw new HttpError(500, `无法修改 skill：${errorText(error)}`, 'toggle-failed')
        }
      }
      return sendJson(res, 404, { error: '未知接口。', code: 'not-found' })
    } catch (error) {
      if (error instanceof HttpError) return sendJson(res, error.status, { error: error.message, code: error.code })
      console.error('dsh-skill-studio: request failed', error)
      return sendJson(res, 500, { error: `内部错误：${errorText(error)}`, code: 'internal' })
    }
  }

  const catalogTool = {
    name: 'skill_catalog',
    description: 'List all effective DSH skills and where they apply. '
      + 'Unions the winning skill definitions across every declared agent preset and workspace, '
      + 'showing source (bundled, user, project, runtime, custom), invocation availability, file path, '
      + 'presets, and workspaces. Use this when the user asks what skills DSH has, their scope, or asks to avoid name collisions. '
      + 'To load a skill\'s full instructions for a task, use the built-in skill tool with its name instead.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        query: { type: 'string', description: 'Optional case-insensitive filter over name, description, whenToUse, source, and path.' },
        source: { type: 'string', description: 'Optional exact source filter, such as bundled, user-dsh, project-dsh, or runtime.' },
      },
    },
    timeoutMs: 60000,
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      const parsed = parseCatalogArgs(args)
      const catalog = await buildSkillCatalog(ctx, { signal: exec.signal })
      const needle = (parsed.query || '').toLowerCase()
      const filtered = catalog.skills.filter(skill => {
        if (parsed.source && skill.source !== parsed.source) return false
        if (needle === '') return true
        return [skill.name, skill.description, skill.whenToUse, skill.source, skill.path]
          .some(value => String(value).toLowerCase().includes(needle))
      })
      const scopeSummary = `工作区：${catalog.workspaces.map(workspace => workspace.title || workspace.path).join('、') || '—'}；`
        + `预设：${catalog.presets.map(preset => preset.name).join('、') || '—'}`
      return {
        summary: parsed.query || parsed.source
          ? `在 ${catalog.skills.length} 个有效 skill 中筛选出 ${filtered.length} 个。`
          : catalog.summary,
        scopeSummary,
        total: filtered.length,
        complete: catalog.complete,
        warnings: catalog.warnings,
        skills: filtered.map(skill => {
          const item = scopedSkillTool(skill)
          if (skill.presets.length >= catalog.presets.length) item.presets = ['全部预设']
          if (skill.workspaces.length >= catalog.workspaces.length) item.workspaces = ['全部工作区']
          return item
        }),
      }
    },
    output: {
      schema: CATALOG_OUTPUT_SCHEMA,
      render: (_args, value) => [{ type: 'text', text: renderCatalogValue(value) }],
    },
  }

  const authorTool = {
    name: 'skill_author',
    description: 'Guide creation of a DSH skill and optionally save it. '
      + 'For a new skill, first call with action "guide" and a short brief to get the design questionnaire, rules, and SKILL.md template. '
      + 'Draft the design with the user, then call action "save" with name, description, optional whenToUse, body, target (user or project), and confirm: true. '
      + 'User target writes ~/.dsh/skills/<name>/SKILL.md (all workspaces); project target writes the current project\'s .dsh/skills/<name>/SKILL.md. '
      + 'Read skill_catalog first to check existing names and scope. Do not use this tool to load existing instructions; use the built-in skill tool.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: { type: 'string', enum: ['guide', 'save'], description: 'guide (default) returns authoring guidance; save writes a validated SKILL.md.' },
        brief: { type: 'string', description: 'For guide: a short description of the skill the user wants.' },
        name: { type: 'string', description: 'For save: kebab-case skill name (lowercase letters, digits, single hyphens).' },
        description: { type: 'string', description: 'For save: concise trigger description, max 500 chars.' },
        whenToUse: { type: 'string', description: 'For save: optional guidance on when to use and when not to use the skill.' },
        body: { type: 'string', description: 'For save: Markdown instructions after the YAML frontmatter.' },
        target: { type: 'string', enum: ['user', 'project'], description: 'For save: user (all workspaces) or project (current project only). Defaults to user.' },
        overwrite: { type: 'boolean', description: 'For save: allow replacing an existing file at the target path.' },
        confirm: { type: 'boolean', description: 'For save: set true only after showing the draft to the user and getting their agreement.' },
      },
    },
    timeoutMs: 30000,
    isConcurrencySafe: () => false,
    async execute(args, exec) {
      const parsed = parseAuthorArgs(args)
      if (parsed.action === 'guide') {
        return {
          action: 'guide',
          summary: parsed.brief && parsed.brief.trim() !== ''
            ? `已返回 skill 设计向导，需求摘要：${parsed.brief.trim().slice(0, 240)}。请先补全设计并向用户确认，再调用 save。`
            : '已返回 skill 设计向导。请先补全设计并向用户确认，再调用 save。',
          guide: SKILL_GUIDE,
          template: SKILL_TEMPLATE,
          name: '',
          path: '',
        }
      }
      const cwd = await resolveAuthorCwd(ctx, exec)
      const saved = saveSkillFile({
        target: parsed.target,
        cwd,
        name: parsed.name,
        description: parsed.description,
        whenToUse: parsed.whenToUse,
        body: parsed.body,
        overwrite: parsed.overwrite,
      })
      return {
        action: 'save',
        summary: `已保存 skill「${parsed.name}」：${saved.file}\n`
          + 'DSH 的 skill 文件监视器会加载新文件，通常下一个请求即可在对应范围使用。'
          + '请用 skill_catalog 验证来源、预设和工作区范围。',
        guide: '',
        template: '',
        name: parsed.name,
        path: saved.file,
      }
    },
    output: {
      schema: AUTHOR_OUTPUT_SCHEMA,
      render: (_args, value) => [{ type: 'text', text: renderAuthorValue(value) }],
    },
  }

  ctx.effect(() => ctx.tools.register(catalogTool), 'dsh-skill-studio: skill_catalog')
  ctx.effect(() => ctx.tools.register(authorTool), 'dsh-skill-studio: skill_author')

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: API_ROUTE_PATH,
    auth: 'required',
    handler: handleRequest,
  }), 'dsh-skill-studio: API route')
}
