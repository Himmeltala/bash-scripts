/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 19:50:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 19:50:00
 * @FilePath: \idex\web\test\extensionValidate.test.js
 * @Description: 扩展声明校验与宿主生命周期。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { sanitizeExtension } from '../src/features/extensions/lib/validate.js'
import { EXTENSION_API, createExtensionHost } from '../src/features/extensions/lib/host.js'

test('坏贡献项被剔掉并留下告警，好条目保留', () => {
  const { extension, warnings } = sanitizeExtension({
    id: 'demo',
    contributes: {
      'editor.menus': [
        { id: 'ok', label: '好', run: () => {} },
        { id: 'no-run', label: '缺执行' },
        null,
      ],
      'editor.formatters': [{ id: 'f', format: () => 'x', extensions: ['js'] }],
      'dock.views': [{ id: 'v', title: '视图', load: () => ({}) }, { id: 'bad' }],
      'custom.point': 'anything',
    },
  })
  assert.equal(extension.contributes['editor.menus'].length, 1)
  assert.equal(extension.contributes['editor.formatters'].length, 1)
  assert.equal(extension.contributes['dock.views'].length, 1)
  assert.equal(extension.contributes['custom.point'], 'anything')
  assert.equal(warnings.length, 3)
})

test('设置了坏行也剔掉', () => {
  const { extension, warnings } = sanitizeExtension({
    id: 'demo',
    settings: { schema: [{ key: 'ok', type: 'bool', default: true }, { key: 'bad', type: 'nope' }] },
  })
  assert.equal(extension.settings.schema.length, 1)
  assert.equal(warnings.length, 1)
})

test('命令、快捷键、提供者与权限也校验', () => {
  const { extension, warnings } = sanitizeExtension({
    id: 'demo',
    permissions: ['files', '', 3],
    contributes: {
      commands: [{ id: 'ok', label: '命令', run: () => {} }, { id: 'bad', label: '缺命令' }],
      keybindings: [{ command: 'ok', key: 'Ctrl+K' }, { command: 'x', key: '' }],
      'editor.completions': [() => [], 42],
      'editor.hovers': [{ provide: () => 'x' }],
    },
  })
  assert.equal(extension.permissions.length, 1)
  assert.equal(extension.contributes.commands.length, 1)
  assert.equal(extension.contributes.keybindings.length, 1)
  assert.equal(extension.contributes['editor.completions'].length, 1)
  assert.equal(extension.contributes['editor.hovers'].length, 1)
  assert.equal(warnings.length, 3)
})

test('apiVersion 缺失或不同都不登记', () => {
  const host = createExtensionHost([], { settingsFor: () => ({ get: () => undefined }) })
  host.setExtensions([{ id: 'none' }, { id: 'old', apiVersion: EXTENSION_API - 1 }])
  assert.deepEqual(host.extensions, [])
})

test('setExtensions 启动扩展，替换清单前先清理', () => {
  const events = []
  const extension = {
    id: 'life',
    apiVersion: EXTENSION_API,
    activate: () => {
      events.push('on')
      return () => events.push('off')
    },
  }
  const host = createExtensionHost([], { settingsFor: () => ({ get: () => undefined }) })
  host.setExtensions([extension])
  assert.deepEqual(events, ['on'])
  host.setExtensions([])
  assert.deepEqual(events, ['on', 'off'])
  assert.deepEqual(host.extensions, [])
})

test('setEnabled 控制启动与清理，卸载即清理', () => {
  const events = []
  const extension = {
    id: 'life',
    apiVersion: EXTENSION_API,
    activate: () => {
      events.push('on')
      return () => events.push('off')
    },
  }
  const host = createExtensionHost([], { settingsFor: () => ({ get: () => undefined }) })
  host.setExtensions([extension])
  assert.deepEqual(events, ['on'])
  host.setEnabled([])
  assert.deepEqual(events, ['on', 'off'])
  host.setEnabled(['life'])
  assert.deepEqual(events, ['on', 'off', 'on'])
})

test('状态栏条目也校验', () => {
  const { extension, warnings } = sanitizeExtension({
    id: 'demo',
    contributes: {
      'statusbar.items': [
        { id: 'ok', text: '示例', run: () => {} },
        { id: 'dynamic', text: () => '实时', run: () => {} },
        { id: 'custom', component: { load: async () => ({}) }, run: () => {} },
        { id: 'no-run', text: '缺命令' },
      ],
    },
  })
  assert.equal(extension.contributes['statusbar.items'].length, 3)
  assert.equal(warnings.length, 1)
})

test('activate 抛错不影响其他扩展登记', () => {
  const host = createExtensionHost([], { settingsFor: () => ({ get: () => undefined }) })
  host.setExtensions([
    { id: 'boom', apiVersion: EXTENSION_API, activate: () => { throw new Error('boom') } },
    { id: 'ok', apiVersion: EXTENSION_API, contributes: { 'x.y': [{ v: 1 }] } },
  ])
  assert.deepEqual(host.extensions.map((item) => item.id), ['boom', 'ok'])
  assert.deepEqual(host.point('x.y'), [{ v: 1 }])
})
