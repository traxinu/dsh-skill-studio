import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const EDITABLE_SOURCES = new Set(['user-dsh', 'user-agents', 'project-dsh', 'project-agents'])

export function isEditableSource(source) {
  return EDITABLE_SOURCES.has(source)
}

export function defaultToggleStatePath() {
  return path.join(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'skill-studio-state.json')
}

function emptyState() {
  return { version: 1, previous: {} }
}

export function readToggleState(stateFile = defaultToggleStatePath()) {
  try {
    const parsed = JSON.parse(fs.readFileSync(stateFile, 'utf8'))
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return emptyState()
    const previous = parsed.previous !== null && typeof parsed.previous === 'object' && !Array.isArray(parsed.previous)
      ? parsed.previous
      : {}
    return { version: 1, previous }
  } catch (error) {
    if (error?.code === 'ENOENT' || error instanceof SyntaxError) return emptyState()
    throw error
  }
}

export function writeToggleState(state, stateFile = defaultToggleStatePath()) {
  fs.mkdirSync(path.dirname(stateFile), { recursive: true })
  const temporary = `${stateFile}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(temporary, JSON.stringify(state, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 })
  try {
    fs.renameSync(temporary, stateFile)
  } catch (error) {
    try { fs.rmSync(temporary, { force: true }) } catch { /* best effort cleanup */ }
    throw error
  }
}

function splitFrontmatter(content) {
  const normalized = content.replace(/\r\n/g, '\n').replace(/^\uFEFF/, '')
  const lines = normalized.split('\n')
  if (lines[0]?.trim() !== '---') throw new Error('SKILL.md 必须以前缀为 --- 的 YAML frontmatter 开始。')
  const closing = lines.findIndex((line, index) => index > 0 && line.trim() === '---')
  if (closing < 0) throw new Error('SKILL.md 的 YAML frontmatter 缺少结束的 ---。')
  return { before: lines.slice(0, 1), fields: lines.slice(1, closing), after: lines.slice(closing) }
}

function setTopLevelBoolean(fields, key, value) {
  const pattern = new RegExp('^' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*:')
  let changed = false
  let found = 0
  for (let index = 0; index < fields.length; index++) {
    if (!pattern.test(fields[index])) continue
    found++
    const normalized = key + ': ' + (value ? 'true' : 'false')
    if (fields[index] !== normalized) {
      fields[index] = normalized
      changed = true
    }
  }
  if (found === 0) {
    fields.push(key + ': ' + (value ? 'true' : 'false'))
    changed = true
  }
  return changed
}

export function flagsForToggle(enabled, previous) {
  if (enabled) {
    if (previous !== null && previous !== undefined) {
      return {
        disableModelInvocation: previous.modelInvocable === false,
        userInvocable: previous.userInvocable !== false,
      }
    }
    return { disableModelInvocation: false, userInvocable: true }
  }
  return { disableModelInvocation: true, userInvocable: false }
}

export function rewriteSkillPermissions(content, enabled, previous = null) {
  const parts = splitFrontmatter(content)
  const fields = parts.fields.slice()
  const flags = flagsForToggle(enabled, previous)
  let changed = setTopLevelBoolean(fields, 'disable-model-invocation', flags.disableModelInvocation)
  changed = setTopLevelBoolean(fields, 'user-invocable', flags.userInvocable) || changed
  if (!changed) return { content, changed: false }
  return { content: [...parts.before, ...fields, ...parts.after].join('\n'), changed: true }
}

/**
 * One-click disable/enable for user- or project-level filesystem skills.
 * The previous effective invocation booleans are kept in a small local state
 * file so "enable" restores partial settings instead of always enabling both.
 */
export function toggleSkillPermissions({
  filePath,
  source,
  enabled,
  modelInvocable,
  userInvocable,
  stateFile = defaultToggleStatePath(),
}) {
  if (!isEditableSource(source)) {
    const error = new Error('只有用户级或项目级文件系统 skill 可以在页面中停用或恢复。')
    error.code = 'SKILL_NOT_EDITABLE'
    throw error
  }
  if (typeof filePath !== 'string' || filePath === '') {
    const error = new Error('该 skill 没有可编辑的 SKILL.md 文件路径。')
    error.code = 'SKILL_NOT_EDITABLE'
    throw error
  }
  const absolute = path.resolve(filePath)
  const content = fs.readFileSync(absolute, 'utf8')
  const state = readToggleState(stateFile)
  const previous = enabled
    ? state.previous[absolute]
    : state.previous[absolute] ?? { modelInvocable, userInvocable }
  if (!enabled && state.previous[absolute] === undefined) {
    state.previous[absolute] = previous
    writeToggleState(state, stateFile)
  }
  const result = rewriteSkillPermissions(content, enabled, enabled ? previous : null)
  if (result.changed) fs.writeFileSync(absolute, result.content, 'utf8')
  if (enabled && state.previous[absolute] !== undefined) {
    delete state.previous[absolute]
    writeToggleState(state, stateFile)
  }
  return {
    enabled,
    changed: result.changed,
    path: absolute,
  }
}
