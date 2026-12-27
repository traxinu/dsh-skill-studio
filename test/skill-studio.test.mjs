import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'

import { buildSkillCatalog } from '../lib/catalog.js'
import {
  SKILL_GUIDE,
  SKILL_TEMPLATE,
  findProjectRoot,
  renderSkillMarkdown,
  saveSkillFile,
} from '../lib/author.js'
import { apply } from '../index.js'
import { rewriteSkillPermissions, toggleSkillPermissions } from '../lib/toggle.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const workspaceRoot = path.resolve(here, '..')

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-skill-studio-test-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('renderSkillMarkdown validates and renders safe YAML frontmatter', () => {
  const content = renderSkillMarkdown({
    name: 'demo-skill',
    description: 'Use when: demo; "quoted"',
    whenToUse: 'Use for demos only.',
    body: '# Demo\n\nDo the thing.\n',
  })
  assert.match(content, /^---\nname: demo-skill\n/)
  assert.match(content, /description: "Use when: demo; \\"quoted\\""/)
  assert.match(content, /whenToUse: "Use for demos only\."/)
  assert.match(content, /\n# Demo\n\nDo the thing\.\n$/)
  assert.throws(() => renderSkillMarkdown({ name: 'Bad Name', description: 'x', body: 'x' }), /kebab-case/)
  assert.throws(() => renderSkillMarkdown({ name: 'valid', description: ' ', body: 'x' }), /description/)
  assert.throws(() => renderSkillMarkdown({ name: 'valid', description: 'x', body: ' ' }), /body/)
  assert.ok(SKILL_GUIDE.includes('skill_catalog'))
  assert.ok(SKILL_TEMPLATE.includes('name: your-skill-name'))
})

test('saveSkillFile writes user and project targets and requires overwrite', t => {
  const root = tempDir(t)
  const oldHome = process.env.DSH_HOME
  process.env.DSH_HOME = path.join(root, 'dsh-home')
  t.after(() => {
    if (oldHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = oldHome
  })
  const project = path.join(root, 'project')
  const nested = path.join(project, 'sub')
  fs.mkdirSync(path.join(project, '.git'), { recursive: true })
  fs.mkdirSync(nested, { recursive: true })
  assert.equal(findProjectRoot(nested), project)

  const userSaved = saveSkillFile({
    target: 'user', cwd: nested, name: 'demo', description: 'A demo', whenToUse: '', body: '# Demo\n',
  })
  assert.equal(userSaved.file, path.join(root, 'dsh-home', 'skills', 'demo', 'SKILL.md'))
  assert.match(fs.readFileSync(userSaved.file, 'utf8'), /# Demo/)
  assert.throws(() => saveSkillFile({
    target: 'user', cwd: nested, name: 'demo', description: 'A demo', whenToUse: '', body: '# Demo\n',
  }), error => error.code === 'SKILL_EXISTS')
  const overwritten = saveSkillFile({
    target: 'user', cwd: nested, name: 'demo', description: 'A demo', whenToUse: '', body: '# Changed\n',
    overwrite: true,
  })
  assert.match(fs.readFileSync(overwritten.file, 'utf8'), /# Changed/)

  const projectSaved = saveSkillFile({
    target: 'project', cwd: nested, name: 'project-skill', description: 'Project only', whenToUse: '', body: '# Project\n',
  })
  assert.equal(projectSaved.file, path.join(project, '.dsh', 'skills', 'project-skill', 'SKILL.md'))
  assert.ok(fs.existsSync(projectSaved.file))
})

test('buildSkillCatalog unions winners across presets and workspaces', async t => {
  const root = tempDir(t)
  const skill = (name, extra = {}) => ({
    name,
    description: `Description of ${name}`,
    source: 'user-dsh',
    provider: 'filesystem',
    path: path.join(root, name, 'SKILL.md'),
    invocation: { modelInvocable: true, userInvocable: true },
    ...extra,
  })
  const shared = skill('shared-skill')
  const projectOnly = skill('project-only', { source: 'project-dsh', path: path.join(root, 'p', '.dsh', 'skills', 'project-only', 'SKILL.md') })
  const presetOnly = skill('preset-only', { source: 'runtime', path: undefined })
  const disposed = []
  const workspaces = [
    { id: 'w1', title: 'Project One', defaultEnvironmentId: 'env1' },
    { id: 'w2', title: 'Project Two', defaultEnvironmentId: 'env2' },
  ]
  const mainDirectories = {
    env1: path.join(root, 'p1'),
    env2: path.join(root, 'p2'),
  }
  const presetRegistry = {
    async compositionInventory() {
      return [
        { id: 'p1', name: 'Preset One', isDefault: true },
        { id: 'p2', name: 'Preset Two' },
      ]
    },
    async acquireScope(id) {
      return {
        key: { preset: id },
        async [Symbol.asyncDispose]() { disposed.push(id) },
      }
    },
  }
  const snapshots = {
    'p1:w1': [shared, projectOnly],
    'p1:w2': [shared],
    'p2:w1': [shared, presetOnly],
    'p2:w2': [shared],
  }
  const skills = {
    async snapshot(lookup) {
      const id = lookup.scope?.preset || ''
      const workspace = workspaces.find(item => mainDirectories[item.defaultEnvironmentId] === lookup.cwd)
      return { complete: true, skills: snapshots[id + ':' + workspace.id] || [] }
    },
  }
  const ctx = {
    get(name) {
      if (name === 'skills') return skills
      if (name === 'workspaceRegistry') {
        return {
          list: () => workspaces,
          environments: { mainDirectory: id => mainDirectories[id] },
        }
      }
      if (name === 'agentPresets') return presetRegistry
      return undefined
    },
  }
  const catalog = await buildSkillCatalog(ctx)
  assert.equal(catalog.complete, true)
  assert.equal(catalog.counts.total, 3)
  assert.deepEqual(catalog.scope, { workspaceCount: 2, presetCount: 2, combinationCount: 4 })
  const sharedEntry = catalog.skills.find(item => item.name === 'shared-skill')
  assert.equal(sharedEntry.presets.length, 2)
  assert.equal(sharedEntry.workspaces.length, 2)
  const projectEntry = catalog.skills.find(item => item.name === 'project-only')
  assert.deepEqual(projectEntry.presets.map(item => item.id), ['p1'])
  assert.deepEqual(projectEntry.workspaces.map(item => item.id), ['w1'])
  const presetEntry = catalog.skills.find(item => item.name === 'preset-only')
  assert.deepEqual(presetEntry.presets.map(item => item.id), ['p2'])
  assert.deepEqual(presetEntry.workspaces.map(item => item.id), ['w1'])
  assert.deepEqual(disposed.sort(), ['p1', 'p2'])
})

test('apply registers catalog/author tools and author guide needs no user state', async t => {
  const tools = []
  const fakeCtx = {
    get() { return undefined },
    effect(callback) { return callback() },
    tools: { register(tool) { tools.push(tool); return () => {} } },
    webServer: { register() { return () => {} } },
  }
  apply(fakeCtx)
  assert.deepEqual(tools.map(tool => tool.name).sort(), ['skill_author', 'skill_catalog'])
  const author = tools.find(tool => tool.name === 'skill_author')
  const guide = await author.execute({ brief: '整理会议记录' }, { signal: new AbortController().signal })
  assert.equal(guide.action, 'guide')
  assert.match(guide.guide, /设计前先问清/)
  assert.match(guide.template, /your-skill-name/)
  await assert.rejects(
    author.execute({ action: 'save', name: 'demo', description: 'Demo', body: '# Demo' }, { signal: new AbortController().signal }),
    /confirm: true/,
  )
})

test('package manifest exposes a bundle and client', async () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(workspaceRoot, 'package.json'), 'utf8'))
  assert.equal(manifest.name, '@traxinu/dsh-skill-studio')
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(manifest.dsh.client.platform, 'web')
  assert.ok(fs.existsSync(path.join(workspaceRoot, 'client.js')))
})

test('page API returns the catalog to the owner and rejects other peers', async t => {
  let route
  const ctx = {
    get(name) {
      if (name === 'skills') {
        return {
          async snapshot() {
            return {
              complete: true,
              skills: [{
                name: 'sample-skill',
                description: 'A sample',
                source: 'user-dsh',
                provider: 'filesystem',
                path: '/tmp/sample-skill/SKILL.md',
                invocation: { modelInvocable: true, userInvocable: false },
              }],
            }
          },
        }
      }
      if (name === 'workspaceRegistry') {
        return {
          list: () => [{ id: 'w1', title: 'One', defaultEnvironmentId: 'env1' }],
          environments: { mainDirectory: () => '/tmp/w1' },
        }
      }
      if (name === 'agentPresets') return { async compositionInventory() { return [] } }
      return undefined
    },
    effect(callback) { return callback() },
    tools: { register() { return () => {} } },
    webServer: { register(value) { route = value; return () => {} } },
  }
  apply(ctx)
  const call = async peer => {
    const headers = {}
    const res = {
      statusCode: 0,
      headersSent: false,
      setHeader(key, value) { headers[key] = value },
      end(body) { this.body = body; this.headersSent = true },
    }
    await route.handler({ method: 'GET', url: '/dsh-skill-studio/api/state' }, res, peer)
    return { status: res.statusCode, body: res.body }
  }
  const allowed = await call({ principal: { kind: 'owner' } })
  assert.equal(allowed.status, 200)
  const state = JSON.parse(allowed.body)
  assert.equal(state.counts.total, 1)
  assert.equal(state.skills[0].name, 'sample-skill')
  assert.equal(state.skills[0].modelInvocable, true)
  assert.equal(state.skills[0].userInvocable, false)
  const denied = await call({ principal: { kind: 'guest' } })
  assert.equal(denied.status, 403)
})

test('rewriteSkillPermissions changes only top-level flags and restores prior permissions', () => {
  const source = [
    '---',
    'name: demo',
    'description: demo',
    'metadata:',
    '  user-invocable: false',
    '---',
    '',
    '# Demo',
    '',
  ].join('\n')
  const disabled = rewriteSkillPermissions(source, false)
  assert.equal(disabled.changed, true)
  assert.match(disabled.content, /^---\nname: demo\n/)
  assert.match(disabled.content, /\ndisable-model-invocation: true\nuser-invocable: false\n---\n/)
  assert.match(disabled.content, /\n  user-invocable: false\n/)
  const restored = rewriteSkillPermissions(disabled.content, true, { modelInvocable: true, userInvocable: false })
  assert.match(restored.content, /\ndisable-model-invocation: false\nuser-invocable: false\n---\n/)
  const previous = { modelInvocable: false, userInvocable: true }
  const reenabled = rewriteSkillPermissions(disabled.content, true, previous)
  assert.match(reenabled.content, /\ndisable-model-invocation: true\nuser-invocable: true\n---\n/)
})

test('toggleSkillPermissions writes state and can restore the original partial permissions', async t => {
  const root = tempDir(t)
  const stateFile = path.join(root, 'state.json')
  const filePath = path.join(root, 'skills', 'demo', 'SKILL.md')
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, [
    '---',
    'name: demo',
    'description: A demo',
    'disable-model-invocation: false',
    'user-invocable: false',
    '---',
    '',
    '# Demo',
    '',
  ].join('\n'))
  toggleSkillPermissions({
    filePath, source: 'user-dsh', enabled: false, modelInvocable: true, userInvocable: false, stateFile,
  })
  let content = fs.readFileSync(filePath, 'utf8')
  assert.match(content, /\ndisable-model-invocation: true\nuser-invocable: false\n---\n/)
  assert.deepEqual(JSON.parse(fs.readFileSync(stateFile, 'utf8')).previous[filePath], {
    modelInvocable: true,
    userInvocable: false,
  })
  toggleSkillPermissions({
    filePath, source: 'user-dsh', enabled: true, modelInvocable: false, userInvocable: false, stateFile,
  })
  content = fs.readFileSync(filePath, 'utf8')
  assert.match(content, /\ndisable-model-invocation: false\nuser-invocable: false\n---\n/)
  assert.deepEqual(JSON.parse(fs.readFileSync(stateFile, 'utf8')).previous, {})
  toggleSkillPermissions({
    filePath, source: 'user-dsh', enabled: true, modelInvocable: false, userInvocable: false, stateFile,
  })
  content = fs.readFileSync(filePath, 'utf8')
  assert.match(content, /\ndisable-model-invocation: false\nuser-invocable: true\n---\n/)
  assert.throws(() => toggleSkillPermissions({
    filePath, source: 'bundled', enabled: false, modelInvocable: true, userInvocable: true, stateFile,
  }), error => error.code === 'SKILL_NOT_EDITABLE')
})

test('page toggle API blocks non-owner and can disable then restore a user skill', async t => {
  const root = tempDir(t)
  const oldHome = process.env.DSH_HOME
  process.env.DSH_HOME = path.join(root, 'home')
  t.after(() => {
    if (oldHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = oldHome
  })
  const filePath = path.join(root, 'skills', 'api-demo', 'SKILL.md')
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, '---\nname: api-demo\ndescription: API demo\n---\n\n# Demo\n')
  let route
  const summary = {
    name: 'api-demo',
    description: 'API demo',
    source: 'user-dsh',
    provider: 'filesystem',
    path: filePath,
    invocation: { modelInvocable: true, userInvocable: true },
  }
  apply({
    get(name) {
      if (name === 'skills') return { async snapshot() { return { complete: true, skills: [summary] } } }
      if (name === 'workspaceRegistry') {
        return {
          list: () => [{ id: 'w1', title: 'One', defaultEnvironmentId: 'env1' }],
          environments: { mainDirectory: () => root },
        }
      }
      if (name === 'agentPresets') return { async compositionInventory() { return [] } }
      return undefined
    },
    effect(callback) { return callback() },
    tools: { register() { return () => {} } },
    webServer: { register(value) { route = value; return () => {} } },
  })
  const post = async (body, peer = { principal: { kind: 'owner' } }) => {
    const res = {
      statusCode: 0,
      headersSent: false,
      setHeader() {},
      end(value) { this.body = value; this.headersSent = true },
    }
    const req = Readable.from([Buffer.from(JSON.stringify(body))])
    req.method = 'POST'
    req.url = '/dsh-skill-studio/api/toggle'
    await route.handler(req, res, peer)
    return { status: res.statusCode, body: res.body }
  }
  const denied = await post({ path: filePath, action: 'disable' }, { principal: { kind: 'guest' } })
  assert.equal(denied.status, 403)
  assert.match(fs.readFileSync(filePath, 'utf8'), /^---\nname: api-demo\n/)
  const disabled = await post({ path: filePath, action: 'disable' })
  assert.equal(disabled.status, 200)
  assert.equal(JSON.parse(disabled.body).ok, true)
  assert.match(fs.readFileSync(filePath, 'utf8'), /\ndisable-model-invocation: true\nuser-invocable: false\n/)
  const restored = await post({ path: filePath, action: 'enable' })
  assert.equal(restored.status, 200)
  assert.match(fs.readFileSync(filePath, 'utf8'), /\ndisable-model-invocation: false\nuser-invocable: true\n/)
  const missing = await post({ path: path.join(root, 'nope', 'SKILL.md'), action: 'disable' })
  assert.equal(missing.status, 404)
})
