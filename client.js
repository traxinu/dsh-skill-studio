window.__ModuleLoader__.load({
  id: '@traxinu/dsh-skill-studio',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useCallback, useId } = React

    const PACKAGE_NAME = '@traxinu/dsh-skill-studio'
    const NS = 'dshSkillStudio'
    const PANEL_ID = PACKAGE_NAME + ':skills'
    const API_PREFIX = '/dsh-skill-studio/api/'

    const zh = {
      panel: 'Skill 管理',
      title: 'Skill 管理',
      subtitle: '查看 DSH 中全部生效的 skill、来源和作用范围，并用引导式工具创建新的 skill。',
      refresh: '刷新',
      refreshing: '刷新中…',
      loading: '正在读取 DSH 的 skill 范围…',
      retry: '重试',
      loadErrorTitle: '无法加载 Skill 列表',
      loadErrorBody: '读取 DSH skill 注册表失败：{message}',
      summaryLabel: 'Skill 概览',
      statTotal: '有效 skill',
      statTotalSub: '全部工作区与预设联合去重',
      statScope: '发现范围',
      statScopeValue: '{workspaces} 个工作区 × {presets} 个预设',
      statSources: '来源分布',
      warningsTitle: '发现提示（{count}）',
      guideTitle: '用工具创建 skill',
      guideLead: '在对话里对 agent 说：',
      guideExample: '“请先用 skill_author 引导我创建一个用来……的 skill；先列出设计问题，等我确认后再保存到用户级。”',
      guideStep1: 'skill_catalog：查看现有名称、来源、预设和工作区范围，避免重名。',
      guideStep2: 'skill_author(action="guide")：获取设计问卷、写法规则和 SKILL.md 模板。',
      guideStep3: 'skill_author(action="save", confirm=true)：确认后写入 ~/.dsh/skills 或当前项目的 .dsh/skills。',
      filtersLabel: '筛选 skill',
      searchLabel: '搜索',
      searchPlaceholder: '名称、描述、来源或路径',
      filterSource: '来源',
      allSources: '全部来源',
      filterPreset: '预设',
      allPresets: '全部预设',
      filterWorkspace: '工作区',
      allWorkspaces: '全部工作区',
      filterCount: '显示 {shown} / {total} 个 skill',
      clearFilters: '清除筛选',
      listHeading: 'Skill 列表',
      listEmpty: '没有符合筛选条件的 skill',
      listEmptyHint: '试试清除搜索或筛选条件。',
      listSelectHint: '选择一个 skill 查看详情。',
      skillModel: '模型可调用',
      skillUser: '用户 /name',
      skillModelOff: '模型不可调用',
      skillUserOff: '用户不可调用',
      detailDescription: '描述',
      detailWhen: '适用时机',
      detailScope: '作用范围',
      detailPresets: '预设',
      detailWorkspaces: '工作区',
      detailSource: '来源',
      detailProvider: 'Provider',
      detailPath: 'SKILL.md 路径',
      detailLoad: '如何加载',
      detailLoadHint: '在对话中命中适用任务时，agent 会用内置 skill 工具按名称加载；用户可调用时也可直接输入 /{name}。',
      detailSameName: '还有 {count} 个同名 skill 条目，按来源或作用域区分。',
      detailDefault: '默认',
      detailReadAt: '读取于 {time}',
      toggleDisable: '停用',
      toggleRecover: '恢复',
      toggleBusy: '处理中…',
      toggleHint: '只修改 SKILL.md 的 frontmatter，不删除文件；停用后可在这里恢复。',
      toggleUnavailable: '此 skill 来自内置、runtime 或自定义来源，页面不能停用；只有用户级和项目级文件系统 skill 支持。',
      toggleDisabled: '已停用「{name}」：模型和用户 /name 调用均已关闭。',
      toggleEnabled: '已恢复「{name}」的原有调用权限。',
      toggleFailed: '无法切换 skill：{message}',
      noticeClose: '关闭',
      sourceBundled: '内置',
      sourceUserDsh: '用户 ~/.dsh',
      sourceUserAgents: '用户 ~/.agents',
      sourceProjectDsh: '项目 .dsh',
      sourceProjectAgents: '项目 .agents',
      sourceCustom: '自定义目录',
      sourceRuntime: '运行时',
      scopeAll: '全部预设、全部工作区',
      scopeSome: '仅在下列预设/工作区生效',
    }

    const en = {
      panel: 'Skill Studio',
      title: 'Skill Studio',
      subtitle: 'Inspect every effective DSH skill, its source and scope, and create new skills with guided tools.',
      refresh: 'Refresh',
      refreshing: 'Refreshing…',
      loading: 'Reading the DSH skill scopes…',
      retry: 'Retry',
      loadErrorTitle: 'Could not load skills',
      loadErrorBody: 'Reading the DSH skill registry failed: {message}',
      summaryLabel: 'Skill overview',
      statTotal: 'Effective skills',
      statTotalSub: 'Union across workspaces and presets',
      statScope: 'Discovery scope',
      statScopeValue: '{workspaces} workspaces × {presets} presets',
      statSources: 'Sources',
      warningsTitle: 'Discovery notes ({count})',
      guideTitle: 'Create a skill with tools',
      guideLead: 'Ask the agent in chat:',
      guideExample: '“Use skill_author to guide me through creating a skill for ...; ask design questions first and save it at user scope after I confirm.”',
      guideStep1: 'skill_catalog: inspect existing names, sources, presets and workspace scopes to avoid collisions.',
      guideStep2: 'skill_author(action="guide"): get the design questionnaire, writing rules and SKILL.md template.',
      guideStep3: 'skill_author(action="save", confirm=true): after confirmation, write ~/.dsh/skills or the current project\'s .dsh/skills.',
      filtersLabel: 'Filter skills',
      searchLabel: 'Search',
      searchPlaceholder: 'Name, description, source or path',
      filterSource: 'Source',
      allSources: 'All sources',
      filterPreset: 'Preset',
      allPresets: 'All presets',
      filterWorkspace: 'Workspace',
      allWorkspaces: 'All workspaces',
      filterCount: 'Showing {shown} of {total} skills',
      clearFilters: 'Clear filters',
      listHeading: 'Skills',
      listEmpty: 'No skills match the filters',
      listEmptyHint: 'Try clearing the search or filters.',
      listSelectHint: 'Select a skill to see details.',
      skillModel: 'Model invocable',
      skillUser: 'User /name',
      skillModelOff: 'Not model invocable',
      skillUserOff: 'Not user invocable',
      detailDescription: 'Description',
      detailWhen: 'When to use',
      detailScope: 'Scope',
      detailPresets: 'Presets',
      detailWorkspaces: 'Workspaces',
      detailSource: 'Source',
      detailProvider: 'Provider',
      detailPath: 'SKILL.md path',
      detailLoad: 'How it loads',
      detailLoadHint: 'The agent loads it by name with the built-in skill tool when a task matches; a user can also type /{name} when it is user invocable.',
      detailSameName: '{count} more skills share this name; they differ by source or scope.',
      detailDefault: 'default',
      detailReadAt: 'Read at {time}',
      toggleDisable: 'Disable',
      toggleRecover: 'Restore',
      toggleBusy: 'Working…',
      toggleHint: 'Only the SKILL.md frontmatter is changed; the file is not deleted. Use the same button to restore it.',
      toggleUnavailable: 'This skill comes from a bundled, runtime, or custom source. Only user- and project-level filesystem skills can be disabled here.',
      toggleDisabled: 'Disabled “{name}”: model invocation and user /name invocation are off.',
      toggleEnabled: 'Restored “{name}” with its previous invocation permissions.',
      toggleFailed: 'Could not toggle the skill: {message}',
      noticeClose: 'Close',
      sourceBundled: 'Bundled',
      sourceUserDsh: 'User ~/.dsh',
      sourceUserAgents: 'User ~/.agents',
      sourceProjectDsh: 'Project .dsh',
      sourceProjectAgents: 'Project .agents',
      sourceCustom: 'Custom directory',
      sourceRuntime: 'Runtime',
      scopeAll: 'All presets and all workspaces',
      scopeSome: 'Only the listed presets/workspaces',
    }

    const SOURCE_KEY = {
      bundled: 'sourceBundled',
      'user-dsh': 'sourceUserDsh',
      'user-agents': 'sourceUserAgents',
      'project-dsh': 'sourceProjectDsh',
      'project-agents': 'sourceProjectAgents',
      custom: 'sourceCustom',
      runtime: 'sourceRuntime',
    }
    const EDITABLE_SOURCES = new Set(['user-dsh', 'user-agents', 'project-dsh', 'project-agents'])

    function messageOf(error) {
      if (error === null || error === undefined) return ''
      if (typeof error.message === 'string' && error.message !== '') return error.message
      return String(error)
    }

    function sourceLabel(t, source) {
      const key = SOURCE_KEY[source]
      return key === undefined ? source : t(key)
    }

    function formatTime(value) {
      if (typeof value !== 'string') return '—'
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return value
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    }

    function StudioPanelIcon(props) {
      return h('svg', {
        width: props.size || 18,
        height: props.size || 18,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: props.active ? 2.2 : 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
      },
      h('circle', { cx: 6, cy: 7, r: 2 }),
      h('circle', { cx: 18, cy: 7, r: 2 }),
      h('circle', { cx: 12, cy: 17, r: 2 }),
      h('path', { d: 'M8 7h8M7.5 8.8l3.5 6.4M16.5 8.8L13 15.2' }))
    }

    function Spinner() {
      return h('span', { className: 'dss-spinner', 'aria-hidden': 'true' })
    }

    function Btn(props) {
      const rest = Object.assign({}, props)
      delete rest.variant
      delete rest.children
      rest.type = 'button'
      rest.className = 'dss-btn' + (props.variant ? ' dss-btn-' + props.variant : '')
        + (props.className ? ' ' + props.className : '')
      return h('button', rest, props.children)
    }

    async function apiRequest(path, options) {
      const opts = options || {}
      let response
      try {
        response = await fetch(API_PREFIX + path, Object.assign({ credentials: 'same-origin' }, opts, {
          headers: Object.assign({ accept: 'application/json' }, opts.headers || {}),
        }))
      } catch (error) {
        if (error !== null && error !== undefined && error.name === 'AbortError') throw error
        throw new Error(messageOf(error))
      }
      const text = await response.text()
      let data = null
      if (text !== '') {
        try { data = JSON.parse(text) } catch { data = null }
      }
      if (!response.ok) {
        const error = new Error(data !== null && typeof data.error === 'string'
          ? data.error : 'HTTP ' + response.status)
        error.status = response.status
        error.code = data !== null ? data.code : undefined
        throw error
      }
      return data === null ? {} : data
    }

    function Badge(props) {
      return h('span', { className: 'dss-badge' + (props.tone ? ' dss-badge-' + props.tone : '') }, props.children)
    }

    function SkillStudioPage(props) {
      const t = props.t
      const [data, setData] = useState(null)
      const [loading, setLoading] = useState(true)
      const [refreshing, setRefreshing] = useState(false)
      const [loadError, setLoadError] = useState('')
      const [query, setQuery] = useState('')
      const [sourceFilter, setSourceFilter] = useState('__all__')
      const [presetFilter, setPresetFilter] = useState('__all__')
      const [workspaceFilter, setWorkspaceFilter] = useState('__all__')
      const [selectedId, setSelectedId] = useState(null)
      const [toggleBusy, setToggleBusy] = useState(null)
      const [notice, setNotice] = useState(null)

      const loadFirst = useCallback(function() {
        setLoading(true)
        setLoadError('')
        apiRequest('state').then(function(next) {
          setData(next)
          setLoadError('')
        }).catch(function(error) {
          setLoadError(messageOf(error))
        }).finally(function() {
          setLoading(false)
        })
      }, [])

      useEffect(function() { loadFirst() }, [loadFirst])

      function refresh() {
        setRefreshing(true)
        return apiRequest('state').then(function(next) {
          setData(next)
          setLoadError('')
        }).catch(function(error) {
          setLoadError(messageOf(error))
        }).finally(function() {
          setRefreshing(false)
        })
      }

      async function toggleSkill(skill) {
        if (toggleBusy !== null || skill.path === '') return
        if (!EDITABLE_SOURCES.has(skill.source)) {
          setNotice({ kind: 'error', text: t('toggleUnavailable') })
          return
        }
        const disabled = !skill.modelInvocable || !skill.userInvocable
        const action = disabled ? 'enable' : 'disable'
        setToggleBusy(skill.id)
        try {
          await apiRequest('toggle', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ path: skill.path, action }),
          })
          setNotice({
            kind: 'success',
            text: action === 'disable'
              ? t('toggleDisabled', { name: skill.name })
              : t('toggleEnabled', { name: skill.name }),
          })
          // The filesystem watcher refreshes the skill registry asynchronously.
          await new Promise(function(resolve) { setTimeout(resolve, 700) })
          await refresh()
        } catch (error) {
          setNotice({ kind: 'error', text: t('toggleFailed', { message: messageOf(error) }) })
        } finally {
          setToggleBusy(null)
        }
      }

      const skills = data === null ? [] : data.skills
      const sourceOptions = Array.from(new Set(skills.map(function(skill) { return skill.source }))).sort()
      const needle = query.trim().toLowerCase()
      const filtered = skills.filter(function(skill) {
        if (sourceFilter !== '__all__' && skill.source !== sourceFilter) return false
        if (presetFilter !== '__all__') {
          const wanted = presetFilter === '__global__' ? '' : presetFilter
          if (!skill.presets.some(function(preset) { return preset.id === wanted })) return false
        }
        if (workspaceFilter !== '__all__'
          && !skill.workspaces.some(function(workspace) { return workspace.id === workspaceFilter })) return false
        if (needle === '') return true
        return [skill.name, skill.description, skill.whenToUse, skill.source, skill.path]
          .some(function(value) { return String(value || '').toLowerCase().includes(needle) })
      })
      const selected = filtered.find(function(skill) { return skill.id === selectedId }) || filtered[0] || null
      const hasFilter = query.trim() !== '' || sourceFilter !== '__all__'
        || presetFilter !== '__all__' || workspaceFilter !== '__all__'

      function clearFilters() {
        setQuery('')
        setSourceFilter('__all__')
        setPresetFilter('__all__')
        setWorkspaceFilter('__all__')
      }

      function renderHeader() {
        return h('header', { className: 'dss-head' },
          h('div', { className: 'dss-head-main' },
            h('h1', { className: 'dss-title' }, t('title')),
            h('p', { className: 'dss-subtitle' }, t('subtitle'))),
          h('div', { className: 'dss-head-actions' },
            h(Btn, {
              disabled: loading || refreshing,
              onClick: refresh,
            }, refreshing ? t('refreshing') : t('refresh'))))
      }

      function renderNotice() {
        if (notice === null) return null
        return h('div', {
          className: 'dss-notice dss-notice-' + notice.kind,
          role: notice.kind === 'error' ? 'alert' : 'status',
        },
        h('span', { className: 'dss-notice-text' }, notice.text),
        h('button', {
          type: 'button',
          className: 'dss-notice-close',
          'aria-label': t('noticeClose'),
          onClick: function() { setNotice(null) },
        }, '×'))
      }

      function renderSummary() {
        const bySource = data.counts?.bySource || {}
        const sourceSummary = Object.keys(bySource).sort().map(function(source) {
          return sourceLabel(t, source) + ' ' + bySource[source]
        }).join(' · ') || '—'
        return h('section', { className: 'dss-summary', 'aria-label': t('summaryLabel') },
          h('div', { className: 'dss-stat' },
            h('div', { className: 'dss-stat-label' }, t('statTotal')),
            h('div', { className: 'dss-stat-value' }, String(data.counts.total)),
            h('div', { className: 'dss-stat-sub' }, t('statTotalSub'))),
          h('div', { className: 'dss-stat' },
            h('div', { className: 'dss-stat-label' }, t('statScope')),
            h('div', { className: 'dss-stat-value' }, t('statScopeValue', {
              workspaces: data.scope.workspaceCount,
              presets: data.scope.presetCount,
            })),
            h('div', { className: 'dss-stat-sub' }, data.complete ? '✓' : '…')),
          h('div', { className: 'dss-stat' },
            h('div', { className: 'dss-stat-label' }, t('statSources')),
            h('div', { className: 'dss-stat-value dss-stat-small' }, String(Object.keys(bySource).length)),
            h('div', { className: 'dss-stat-sub' }, sourceSummary)))
      }

      function renderWarnings() {
        if (data.warnings.length === 0) return null
        return h('details', { className: 'dss-warnings' },
          h('summary', null, t('warningsTitle', { count: data.warnings.length })),
          h('ul', null, data.warnings.map(function(warning, index) {
            return h('li', { key: index }, warning)
          })))
      }

      function renderGuide() {
        return h('details', { className: 'dss-guide' },
          h('summary', null, t('guideTitle')),
          h('div', { className: 'dss-guide-body' },
            h('p', null, t('guideLead')),
            h('p', { className: 'dss-example' }, t('guideExample')),
            h('ul', null,
              h('li', null, t('guideStep1')),
              h('li', null, t('guideStep2')),
              h('li', null, t('guideStep3')))))
      }

      function renderFilters() {
        return h('section', { className: 'dss-filters', 'aria-label': t('filtersLabel') },
          h('label', { className: 'dss-field dss-field-search' },
            h('span', { className: 'dss-field-label' }, t('searchLabel')),
            h('input', {
              className: 'dss-input',
              type: 'search',
              value: query,
              placeholder: t('searchPlaceholder'),
              onChange: function(event) { setQuery(event.target.value) },
            })),
          h('label', { className: 'dss-field' },
            h('span', { className: 'dss-field-label' }, t('filterSource')),
            h('select', {
              className: 'dss-select',
              value: sourceFilter,
              onChange: function(event) { setSourceFilter(event.target.value) },
            },
            h('option', { value: '__all__' }, t('allSources')),
            sourceOptions.map(function(source) {
              return h('option', { key: source, value: source }, sourceLabel(t, source))
            }))),
          h('label', { className: 'dss-field' },
            h('span', { className: 'dss-field-label' }, t('filterPreset')),
            h('select', {
              className: 'dss-select',
              value: presetFilter,
              onChange: function(event) { setPresetFilter(event.target.value) },
            },
            h('option', { value: '__all__' }, t('allPresets')),
            data.presets.map(function(preset) {
              const value = preset.id === '' ? '__global__' : preset.id
              return h('option', { key: value, value: value },
                preset.name + (preset.isDefault ? ' · ' + t('detailDefault') : ''))
            }))),
          h('label', { className: 'dss-field' },
            h('span', { className: 'dss-field-label' }, t('filterWorkspace')),
            h('select', {
              className: 'dss-select',
              value: workspaceFilter,
              onChange: function(event) { setWorkspaceFilter(event.target.value) },
            },
            h('option', { value: '__all__' }, t('allWorkspaces')),
            data.workspaces.map(function(workspace) {
              return h('option', { key: workspace.id, value: workspace.id }, workspace.title || workspace.path)
            }))),
          h('div', { className: 'dss-filter-foot' },
            h('span', { className: 'dss-filter-count' },
              t('filterCount', { shown: filtered.length, total: skills.length })),
            hasFilter
              ? h(Btn, { onClick: clearFilters }, t('clearFilters'))
              : null))
      }

      function renderList() {
        if (filtered.length === 0) {
          return h('div', { className: 'dss-empty' },
            h('p', { className: 'dss-empty-title' }, t('listEmpty')),
            h('p', { className: 'dss-empty-hint' }, t('listEmptyHint')))
        }
        return h('div', { className: 'dss-list' },
          filtered.map(function(skill) {
            const active = selected !== null && selected.id === skill.id
            return h('button', {
              key: skill.id,
              type: 'button',
              className: 'dss-item' + (active ? ' dss-item-active' : ''),
              'aria-pressed': active,
              onClick: function() { setSelectedId(skill.id) },
            },
            h('span', { className: 'dss-item-top' },
              h('span', { className: 'dss-item-name' }, skill.name),
              h('span', { className: 'dss-item-source' }, sourceLabel(t, skill.source))),
            h('span', { className: 'dss-item-desc' }, skill.description),
            h('span', { className: 'dss-item-meta' },
              skill.modelInvocable ? t('skillModel') : t('skillModelOff'),
              ' · ',
              skill.userInvocable ? t('skillUser') : t('skillUserOff')))
          }))
      }

      function renderDetail(skill) {
        if (skill === null) {
          return h('div', { className: 'dss-empty dss-detail-empty' },
            h('p', { className: 'dss-empty-hint' }, t('listSelectHint')))
        }
        const sameName = skills.filter(function(other) { return other.name === skill.name }).length - 1
        const allPresets = data.presets.length > 0 && skill.presets.length >= data.presets.length
        const allWorkspaces = data.workspaces.length > 0 && skill.workspaces.length >= data.workspaces.length
        const editable = EDITABLE_SOURCES.has(skill.source) && skill.path !== ''
        const disabled = !skill.modelInvocable || !skill.userInvocable
        return h('section', { className: 'dss-detail', 'aria-label': skill.name },
          h('div', { className: 'dss-detail-head' },
            h('h2', { className: 'dss-detail-name' }, skill.name),
            h('div', { className: 'dss-badges' },
              h(Badge, { tone: 'source' }, sourceLabel(t, skill.source)),
              h(Badge, { tone: skill.modelInvocable ? 'on' : 'off' },
                skill.modelInvocable ? t('skillModel') : t('skillModelOff')),
              h(Badge, { tone: skill.userInvocable ? 'on' : 'off' },
                skill.userInvocable ? t('skillUser') : t('skillUserOff')))),
          h('p', { className: 'dss-detail-desc' }, skill.description),
          editable
            ? h('div', { className: 'dss-toggle-row' },
              h(Btn, {
                variant: disabled ? 'primary' : 'danger',
                disabled: toggleBusy !== null || refreshing,
                onClick: function() { void toggleSkill(skill) },
              }, toggleBusy === skill.id
                ? t('toggleBusy')
                : disabled ? t('toggleRecover') : t('toggleDisable')),
              h('span', { className: 'dss-toggle-hint' }, t('toggleHint')))
            : h('p', { className: 'dss-toggle-readonly' }, t('toggleUnavailable')),
          skill.whenToUse !== ''
            ? h('section', { className: 'dss-detail-block' },
              h('h3', { className: 'dss-detail-label' }, t('detailWhen')),
              h('p', { className: 'dss-detail-text' }, skill.whenToUse))
            : null,
          h('section', { className: 'dss-detail-block' },
            h('h3', { className: 'dss-detail-label' }, t('detailScope')),
            h('p', { className: 'dss-scope-summary' }, allPresets && allWorkspaces ? t('scopeAll') : t('scopeSome')),
            h('div', { className: 'dss-scope-row' },
              h('span', { className: 'dss-scope-kind' }, t('detailPresets')),
              h('div', { className: 'dss-chips' },
                skill.presets.map(function(preset, index) {
                  return h(Badge, { key: 'p' + index },
                    preset.name + (preset.isDefault ? ' · ' + t('detailDefault') : ''))
                }))),
            h('div', { className: 'dss-scope-row' },
              h('span', { className: 'dss-scope-kind' }, t('detailWorkspaces')),
              h('div', { className: 'dss-workspaces' },
                skill.workspaces.map(function(workspace) {
                  return h('div', { className: 'dss-workspace', key: workspace.id },
                    h('span', { className: 'dss-workspace-title' }, workspace.title || workspace.path),
                    h('code', { className: 'dss-workspace-path' }, workspace.path))
                })))),
          sameName > 0
            ? h('p', { className: 'dss-note' }, t('detailSameName', { count: sameName }))
            : null,
          h('section', { className: 'dss-detail-block' },
            h('h3', { className: 'dss-detail-label' }, t('detailSource')),
            h('dl', { className: 'dss-facts' },
              h('div', null, h('dt', null, t('detailProvider')), h('dd', null, h('code', null, skill.provider))),
              skill.path !== ''
                ? h('div', null, h('dt', null, t('detailPath')), h('dd', null, h('code', null, skill.path)))
                : null)),
          h('section', { className: 'dss-detail-block' },
            h('h3', { className: 'dss-detail-label' }, t('detailLoad')),
            h('p', { className: 'dss-detail-text' }, t('detailLoadHint', { name: skill.name }))),
          h('p', { className: 'dss-read-at' }, t('detailReadAt', { time: formatTime(data.generatedAt) })))
      }

      let body
      if (data === null && loading) {
        body = h('div', { className: 'dss-loading', role: 'status' }, h(Spinner), h('span', null, t('loading')))
      } else if (data === null) {
        body = h('div', { className: 'dss-load-error', role: 'alert' },
          h('h2', null, t('loadErrorTitle')),
          h('p', null, t('loadErrorBody', { message: loadError })),
          h(Btn, { onClick: loadFirst }, t('retry')))
      } else {
        body = h('div', { className: 'dss-content' },
          renderSummary(),
          renderWarnings(),
          renderGuide(),
          renderFilters(),
          h('div', { className: 'dss-main' },
            h('aside', { className: 'dss-list-panel' },
              h('h2', { className: 'dss-list-heading' }, t('listHeading')),
              renderList()),
            renderDetail(selected)))
      }

      return h('div', { className: 'dss-page' },
        h('style', null, CSS),
        h('div', { className: 'dss-inner' },
          renderHeader(),
          renderNotice(),
          data !== null && loadError !== ''
            ? h('div', { className: 'dss-warnings', role: 'alert' }, t('loadErrorBody', { message: loadError }))
            : null,
          body))
    }

    const CSS = `
      .dss-page {
        height: 100%;
        overflow-y: auto;
        box-sizing: border-box;
        color: var(--dsw-alias-label-primary);
        padding: 0 clamp(16px, 4vw, 40px);
      }
      .dss-inner {
        max-width: 1120px;
        margin: 0 auto;
        padding-bottom: 40px;
        display: flex;
        flex-direction: column;
        gap: 16px;
        font-size: 13px;
        line-height: 20px;
        container-type: inline-size;
        container-name: dsspage;
      }
      .dss-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
        padding-top: calc(28px + var(--dsh-frame-top-clearance, 0px));
      }
      .dss-head-main { min-width: 0; }
      .dss-title { margin: 0; font-size: 20px; line-height: 28px; font-weight: 500; }
      .dss-subtitle { margin: 4px 0 0; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary); }
      .dss-head-actions { flex: none; display: flex; gap: 8px; }
      .dss-btn {
        appearance: none; font: inherit; font-size: 13px; line-height: 18px;
        display: inline-flex; align-items: center; justify-content: center;
        box-sizing: border-box; height: 30px; padding: 0 12px;
        border: 0.5px solid var(--dsw-alias-border-l2);
        border-radius: 8px;
        background: var(--dsw-alias-bg-layer-1);
        color: var(--dsw-alias-label-primary);
        cursor: pointer;
        white-space: nowrap;
      }
      .dss-btn:disabled { cursor: default; opacity: 0.45; }
      .dss-btn:focus-visible, .dss-input:focus-visible, .dss-select:focus-visible, .dss-item:focus-visible,
      .dss-guide summary:focus-visible, .dss-warnings summary:focus-visible {
        outline: 2px solid var(--dsw-alias-brand-primary);
        outline-offset: 2px;
      }
      .dss-btn-primary { background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-base); border-color: transparent; }
      .dss-btn-danger { color: var(--dsw-alias-state-error-primary); }
      .dss-notice { display: flex; align-items: flex-start; gap: 8px; box-sizing: border-box; padding: 8px 12px; border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 10px; background: var(--dsw-alias-bg-layer-1); font-size: 13px; line-height: 20px; }
      .dss-notice-error { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent); }
      .dss-notice-text { flex: 1; min-width: 0; white-space: pre-line; overflow-wrap: anywhere; }
      .dss-notice-close { appearance: none; flex: none; border: 0; background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer; font: inherit; line-height: 1; padding: 0 2px; }
      @media (hover: hover) {
        .dss-btn:hover:not(:disabled) { border-color: var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-2); }
        .dss-item:hover { background: var(--dsw-alias-bg-layer-2); }
      }
      .dss-loading { display: flex; align-items: center; gap: 8px; padding: 14px 0; color: var(--dsw-alias-label-secondary); }
      .dss-spinner {
        display: inline-block; width: 14px; height: 14px; flex: none;
        box-sizing: border-box;
        border-radius: 50%;
        border: 2px solid var(--dsw-alias-border-l2);
        border-top-color: var(--dsw-alias-brand-primary);
        animation: dss-spin 900ms linear infinite;
      }
      @keyframes dss-spin { to { transform: rotate(360deg); } }
      @media (prefers-reduced-motion: reduce) { .dss-spinner { animation-duration: 3s; } }
      .dss-load-error { border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 12px; padding: 16px; background: var(--dsw-alias-bg-layer-1); }
      .dss-load-error h2 { margin: 0 0 4px; font-size: 14px; line-height: 22px; font-weight: 500; }
      .dss-load-error p { margin: 0 0 10px; color: var(--dsw-alias-label-secondary); }
      .dss-content { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
      .dss-summary { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
      .dss-stat { border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 10px; padding: 12px 14px; background: var(--dsw-alias-bg-layer-1); min-width: 0; }
      .dss-stat-label { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
      .dss-stat-value { margin-top: 4px; font-size: 20px; line-height: 28px; font-weight: 500; overflow-wrap: anywhere; }
      .dss-stat-value.dss-stat-small { font-size: 16px; line-height: 24px; }
      .dss-stat-sub { margin-top: 4px; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
      .dss-warnings { border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 10px; padding: 9px 12px; background: var(--dsw-alias-bg-layer-1); font-size: 12px; line-height: 18px; }
      .dss-warnings summary { cursor: pointer; color: var(--dsw-alias-state-warn-primary); }
      .dss-warnings ul { margin: 8px 0 0; padding-left: 20px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
      .dss-guide { border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 10px; padding: 9px 12px; background: var(--dsw-alias-bg-layer-1); font-size: 12px; line-height: 18px; }
      .dss-guide summary { cursor: pointer; color: var(--dsw-alias-label-primary); }
      .dss-guide-body { padding-top: 8px; color: var(--dsw-alias-label-secondary); }
      .dss-guide-body p { margin: 0 0 6px; }
      .dss-guide-body ul { margin: 6px 0 0; padding-left: 20px; }
      .dss-guide-body li { margin: 2px 0; overflow-wrap: anywhere; }
      .dss-example { padding: 8px 10px; border-radius: 8px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
      .dss-filters { border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 12px; padding: 12px; background: var(--dsw-alias-bg-layer-1); display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px 12px; }
      .dss-field { display: flex; flex-direction: column; gap: 4px; flex: 0 1 190px; min-width: 140px; }
      .dss-field-search { flex: 1 1 260px; }
      .dss-field-label { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
      .dss-input, .dss-select {
        font: inherit; font-size: 13px; line-height: 18px; box-sizing: border-box;
        width: 100%; height: 32px; padding: 0 9px;
        border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 8px;
        background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary);
      }
      .dss-filter-foot { display: flex; align-items: center; gap: 8px; margin-left: auto; }
      .dss-filter-count { font-size: 12px; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
      .dss-main { display: grid; grid-template-columns: minmax(260px, 360px) minmax(0, 1fr); gap: 16px; align-items: start; }
      .dss-list-panel { border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 12px; padding: 12px; background: var(--dsw-alias-bg-layer-1); min-width: 0; }
      .dss-list-heading { margin: 0 0 8px; font-size: 13px; line-height: 20px; font-weight: 500; }
      .dss-list { display: flex; flex-direction: column; gap: 2px; max-height: 64vh; overflow-y: auto; padding-right: 2px; }
      .dss-item {
        appearance: none; font: inherit; width: 100%; box-sizing: border-box;
        display: flex; flex-direction: column; align-items: stretch; gap: 2px;
        padding: 8px; border: 0.5px solid transparent; border-radius: 8px;
        background: transparent; color: var(--dsw-alias-label-primary); text-align: left; cursor: pointer;
      }
      .dss-item-active { border-color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-bg-layer-2); }
      .dss-item-top { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
      .dss-item-name { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; line-height: 18px; font-weight: 600; overflow-wrap: anywhere; }
      .dss-item-source { flex: none; font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-secondary); }
      .dss-item-desc { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
      .dss-item-meta { font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-secondary); }
      .dss-detail { border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 12px; padding: 16px; background: var(--dsw-alias-bg-layer-1); min-width: 0; }
      .dss-detail-empty { min-height: 160px; display: flex; align-items: center; justify-content: center; }
      .dss-detail-head { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 8px 12px; }
      .dss-detail-name { margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 16px; line-height: 24px; font-weight: 600; overflow-wrap: anywhere; }
      .dss-badges { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
      .dss-badge { display: inline-flex; align-items: center; box-sizing: border-box; padding: 1px 7px; border-radius: 999px; border: 0.5px solid var(--dsw-alias-border-l2); font-size: 11px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
      .dss-badge-on { color: var(--dsw-alias-state-success-primary, var(--dsw-alias-label-primary)); }
      .dss-badge-off { opacity: 0.65; }
      .dss-badge-source { color: var(--dsw-alias-brand-primary); }
      .dss-detail-desc { margin: 12px 0 0; font-size: 13px; line-height: 20px; white-space: pre-line; overflow-wrap: anywhere; }
      .dss-toggle-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; margin-top: 12px; }
      .dss-toggle-hint { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
      .dss-toggle-readonly { margin: 10px 0 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
      .dss-detail-block { margin-top: 16px; }
      .dss-detail-label { margin: 0 0 4px; font-size: 12px; line-height: 18px; font-weight: 500; color: var(--dsw-alias-label-secondary); }
      .dss-detail-text { margin: 0; white-space: pre-line; overflow-wrap: anywhere; }
      .dss-scope-summary { margin: 0 0 8px; color: var(--dsw-alias-label-secondary); }
      .dss-scope-row { display: flex; gap: 10px; margin-top: 6px; align-items: flex-start; }
      .dss-scope-kind { flex: none; width: 44px; font-size: 12px; line-height: 20px; color: var(--dsw-alias-label-secondary); }
      .dss-chips { display: flex; flex-wrap: wrap; gap: 6px; min-width: 0; }
      .dss-workspaces { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
      .dss-workspace { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; }
      .dss-workspace-title { font-size: 12px; line-height: 18px; }
      .dss-workspace-path { font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
      .dss-facts { margin: 0; display: flex; flex-direction: column; gap: 4px; font-size: 12px; line-height: 18px; }
      .dss-facts div { display: flex; flex-direction: column; gap: 1px; }
      .dss-facts dt { color: var(--dsw-alias-label-secondary); }
      .dss-facts dd { margin: 0; overflow-wrap: anywhere; }
      .dss-note { margin: 10px 0 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-state-warn-primary); }
      .dss-read-at { margin: 16px 0 0; font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-secondary); }
      .dss-empty { color: var(--dsw-alias-label-secondary); }
      .dss-empty-title { margin: 0 0 4px; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-primary); }
      .dss-empty-hint { margin: 0; font-size: 12px; line-height: 18px; }
      @container dsspage (max-width: 780px) {
        .dss-summary { grid-template-columns: 1fr; }
        .dss-main { grid-template-columns: 1fr; }
        .dss-list { max-height: 38vh; }
      }
      @media (max-width: 760px) {
        .dss-head { flex-direction: column; }
      }
      @media (pointer: coarse) {
        .dss-input, .dss-select { font-size: 16px; }
      }
    `

    return {
      inject: ['slots', 'locale', 'layout'],
      apply(ctx) {
        ctx.effect(function() {
          return ctx.locale.register(NS, { zh, en })
        }, 'dsh-skill-studio: dictionaries')

        const t = ctx.locale.bind(NS)

        ctx.effect(function() {
          return function() {
            try {
              if (ctx.layout && ctx.layout.panelInfo.getSnapshot().activePanelId === PANEL_ID) {
                ctx.layout.selectPanel(null)
              }
            } catch {
              // The layout service may already be disposing.
            }
          }
        }, 'dsh-skill-studio: leave panel on unload')

        ctx.effect(function() {
          return ctx.slots.inject('main', function() {
            return ctx.slots.register({
              name: 'main',
              key: PANEL_ID,
              locale: NS,
            }, SkillStudioPage)
          })
        }, 'dsh-skill-studio: main panel')

        ctx.effect(function() {
          return ctx.slots.inject('sidebar.panellist', function() {
            return ctx.slots.register({
              name: 'sidebar.panellist',
              id: PANEL_ID,
              order: 30,
              label: function() { return t('panel') },
              locale: NS,
            }, StudioPanelIcon)
          })
        }, 'dsh-skill-studio: sidebar entry')
      },
    }
  },
})
