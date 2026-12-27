import path from 'node:path'

function service(ctx, name) {
  return typeof ctx.get === 'function' ? ctx.get(name) : ctx[name]
}

function messageOf(error) {
  return error instanceof Error ? error.message : String(error)
}

function workspaceDirectoryOf(registry, workspace) {
  const environments = registry?.environments
  if (environments !== undefined && typeof environments.mainDirectory === 'function') {
    const id = workspace?.defaultEnvironmentId
    if (typeof id === 'string' && id !== '') {
      const directory = environments.mainDirectory(id)
      if (typeof directory === 'string' && directory !== '') return directory
    }
  }
  return typeof workspace?.path === 'string' ? workspace.path : ''
}

/**
 * Union all winning skill summaries across every workspace and agent preset.
 * The skill registry only exposes winning definitions for a view; scope labels
 * below therefore describe where each effective (visible) skill appeared.
 */
export async function buildSkillCatalog(ctx, options = {}) {
  const signal = options.signal
  const skills = service(ctx, 'skills')
  if (skills === undefined || typeof skills.snapshot !== 'function') {
    throw new Error('DSH skill registry service is unavailable.')
  }

  const warnings = []
  let workspaces = []
  const workspaceRegistry = service(ctx, 'workspaceRegistry')
  try {
    if (typeof workspaceRegistry?.list === 'function') {
      workspaces = workspaceRegistry.list().flatMap(workspace => {
        const directory = workspaceDirectoryOf(workspaceRegistry, workspace)
        if (directory === '') return []
        return [{
          id: String(workspace.id),
          title: workspace.title || path.basename(directory),
          path: directory,
        }]
      })
    }
  } catch (error) {
    warnings.push(`读取工作区列表失败：${messageOf(error)}`)
  }
  if (workspaces.length === 0) {
    const workingDirectory = service(ctx, 'workingDirectory')
    const cwd = workingDirectory?.defaultDirectory || process.cwd()
    workspaces = [{ id: '__default__', title: path.basename(cwd) || '默认工作区', path: cwd }]
  }

  let presets = []
  const presetRegistry = service(ctx, 'agentPresets')
  try {
    if (typeof presetRegistry?.compositionInventory === 'function') {
      const inventory = await presetRegistry.compositionInventory()
      presets = inventory.map(preset => ({
        id: preset.id,
        name: preset.name || preset.id,
        isDefault: preset.isDefault === true,
        broken: typeof preset.broken === 'string' ? preset.broken : '',
      }))
    } else if (typeof presetRegistry?.list === 'function') {
      const list = await presetRegistry.list()
      presets = list.map(preset => ({
        id: preset.id,
        name: preset.name || preset.id,
        isDefault: false,
        broken: typeof preset.broken === 'string' ? preset.broken : '',
      }))
    }
  } catch (error) {
    warnings.push(`读取 agent preset 列表失败：${messageOf(error)}`)
  }
  if (presets.length === 0) {
    presets = [{ id: '', name: '全局（无预设）', isDefault: false, broken: '', global: true }]
  }
  for (const preset of presets) {
    if (preset.broken !== '') {
      warnings.push(`预设「${preset.name}」当前不可用：${preset.broken}`)
    }
  }
  const eligiblePresets = presets.filter(preset => preset.broken === '' && preset.global !== true)
  const scopedPresets = eligiblePresets.length === 0
    ? [{ id: '', name: presets[0]?.name || '全局（无预设）', isDefault: false, broken: '', global: true }]
    : eligiblePresets

  const entries = new Map()
  let complete = true
  const addSkill = (summary, preset, workspace) => {
    const resource = summary.resourceBase && typeof summary.resourceBase === 'object'
      ? summary.resourceBase
      : null
    const key = JSON.stringify([
      summary.name,
      summary.source,
      summary.provider,
      summary.path || '',
      summary.description,
      summary.whenToUse || '',
      resource,
    ])
    let entry = entries.get(key)
    if (entry === undefined) {
      entry = {
        id: `skill-${entries.size}`,
        name: summary.name,
        description: summary.description || '',
        whenToUse: summary.whenToUse || '',
        source: summary.source || 'unknown',
        provider: summary.provider || 'unknown',
        path: summary.path || '',
        resourceBase: resource,
        modelInvocable: summary.invocation?.modelInvocable === true,
        userInvocable: summary.invocation?.userInvocable === true,
        presets: new Map(),
        workspaces: new Map(),
      }
      entries.set(key, entry)
    }
    entry.presets.set(preset.id || '__global__', {
      id: preset.id,
      name: preset.name,
      isDefault: preset.isDefault === true,
    })
    entry.workspaces.set(workspace.id, {
      id: workspace.id,
      title: workspace.title,
      path: workspace.path,
    })
  }

  for (const preset of scopedPresets) {
    let lease
    try {
      if (preset.global !== true && typeof presetRegistry?.acquireScope === 'function') {
        lease = await presetRegistry.acquireScope(preset.id)
        if (lease?.key === undefined) throw new Error('preset scope did not return a key')
      }
      for (const workspace of workspaces) {
        try {
          const lookup = { cwd: workspace.path, ...(lease ? { scope: lease.key } : {}), ...(signal ? { signal } : {}) }
          const snapshot = await skills.snapshot(lookup)
          if (!snapshot.complete) {
            complete = false
            warnings.push(`${workspace.title} / ${preset.name}：skill 发现不完整`)
          }
          for (const summary of snapshot.skills) addSkill(summary, preset, workspace)
        } catch (error) {
          if (signal?.aborted) throw error
          complete = false
          warnings.push(`${workspace.title} / ${preset.name}：${messageOf(error)}`)
        }
      }
    } catch (error) {
      if (signal?.aborted) throw error
      complete = false
      warnings.push(`预设「${preset.name}」的技能范围读取失败：${messageOf(error)}`)
    } finally {
      const dispose = lease?.[Symbol.asyncDispose]
      if (typeof dispose === 'function') {
        try { await dispose.call(lease) } catch { /* best effort lease release */ }
      }
    }
  }

  const list = [...entries.values()].map(entry => ({
    ...entry,
    presets: [...entry.presets.values()],
    workspaces: [...entry.workspaces.values()],
  })).sort((left, right) => left.name.localeCompare(right.name)
    || left.source.localeCompare(right.source)
    || left.path.localeCompare(right.path))

  for (let index = 0; index < list.length; index++) list[index].id = `skill-${index}`

  const bySource = {}
  for (const skill of list) bySource[skill.source] = (bySource[skill.source] || 0) + 1
  const workspaceCount = workspaces.length
  const presetCount = scopedPresets.length
  const total = list.length
  const summary = total === 0
    ? `没有发现可用的 skill（范围：${workspaceCount} 个工作区 × ${presetCount} 个预设）。`
    : `共发现 ${total} 个有效 skill（范围：${workspaceCount} 个工作区 × ${presetCount} 个预设）。`

  return {
    skills: list,
    workspaces,
    presets: scopedPresets.map(preset => ({
      id: preset.id,
      name: preset.name,
      isDefault: preset.isDefault === true,
    })),
    counts: { total, bySource },
    scope: { workspaceCount, presetCount, combinationCount: workspaceCount * presetCount },
    complete,
    warnings,
    summary,
  }
}
