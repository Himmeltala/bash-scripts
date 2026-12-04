/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 15:30:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 19:10:00
 * @FilePath: \idex\web\test\editorHost.test.js
 * @Description: 扩展宿主与编辑器适配：贡献点、安装清单、菜单与格式化器。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { EXTENSION_API, createExtensionHost } from '../src/features/extensions/lib/host.js'
import { createEditorApi } from '../src/features/extensions/lib/editor.js'

function fakeExtension() {
  return {
    id: 'demo',
    contributes: {
      'editor.menus': [
        { id: 'always', label: '总是', icon: 'mdi-x', run: () => 'ran' },
        { id: 'word', label: '有词', when: (ctx) => !!ctx.word, run: () => 'word' },
        { id: 'off', label: '禁用', disabled: () => true, run: () => 'off' },
      ],
      'editor.formatters': [
        {
          id: 'js',
          extensions: ['js'],
          format: (ctx) => (ctx.text === 'bad' ? 'good' : null),
        },
      ],
      'dock.views': [{ id: 'demo-view', title: '示例' }],
    },
  }
}

function setup(extensions, options) {
  const host = createExtensionHost(extensions, options)
  return { host, editor: createEditorApi(host) }
}

test('贡献点按名字取，别处也能用', () => {
  const { host } = setup([fakeExtension()])
  assert.deepEqual(host.point('dock.views').map((item) => item.id), ['demo-view'])
  assert.deepEqual(host.point('nothing'), [])
})

test('菜单项按 when 过滤，action 带扩展前缀', () => {
  const { editor } = setup([fakeExtension()])
  const items = editor.menuItems({ path: 'a.js', word: '' })
  assert.deepEqual(items.map((item) => item.action), ['ext.demo.always', 'ext.demo.off'])
  assert.equal(items[1].disabled, true)

  const withWord = editor.menuItems({ path: 'a.js', word: 'abc' })
  assert.deepEqual(withWord.map((item) => item.action), [
    'ext.demo.always',
    'ext.demo.word',
    'ext.demo.off',
  ])
})

test('扩展菜单项的执行函数带上上下文与设置', () => {
  const ext = fakeExtension()
  ext.contributes['editor.menus'] = [{ id: 'run', label: '跑', run: (ctx) => ctx.settings.get('demoFlag') }]
  const { editor } = setup([ext], { settingsFor: (item) => ({ get: (key) => `${item.id}:${key}` }) })
  const item = editor.menuItems({ path: 'a.js', word: 'abc' }).find((entry) => entry.action === 'ext.demo.run')
  assert.equal(item.run(), 'demo:demoFlag')
})

test('格式化器按扩展名认领文件，跳过没接的再回退', async () => {
  const { editor } = setup([fakeExtension()])
  assert.equal(editor.formattersFor('a.js').length, 1)
  assert.equal(editor.formattersFor('a.ts').length, 0)

  assert.equal(await editor.format({ path: 'a.js', text: 'bad' }), 'good')
  assert.equal(await editor.format({ path: 'a.js', text: 'plain' }), null)
  assert.equal(await editor.format({ path: 'a.ts', text: 'bad' }), null)
})

test('安装清单只放行装了的扩展', async () => {
  const { host, editor } = setup([fakeExtension()])
  assert.deepEqual(editor.menuItems({ path: 'a.js', word: 'abc' }, []), [])
  assert.equal(editor.formattersFor('a.js', []).length, 0)
  assert.equal(await editor.format({ path: 'a.js', text: 'bad', enabled: [] }), null)
  assert.equal(await editor.format({ path: 'a.js', text: 'bad', enabled: ['demo'] }), 'good')
  assert.equal(editor.menuItems({ path: 'a.js', word: 'abc' }, ['demo']).length, 3)
  assert.deepEqual(host.point('dock.views', []), [])
})

test('接口版本高于宿主的扩展不参与', async () => {
  const ext = fakeExtension()
  ext.apiVersion = EXTENSION_API + 1
  const { host, editor } = setup([ext])
  assert.deepEqual(host.extensions, [])
  assert.deepEqual(editor.menuItems({ path: 'a.js', word: 'abc' }), [])
  assert.equal(await editor.format({ path: 'a.js', text: 'bad' }), null)
})

test('菜单项抛错只丢这一项，其余照常', () => {
  const bad = fakeExtension()
  bad.contributes['editor.menus'] = [
    { id: 'boom', label: '坏', when: () => { throw new Error('boom') }, run: () => {} },
    { id: 'ok', label: '好', run: () => 'ok' },
  ]
  const { editor } = setup([bad])
  const items = editor.menuItems({ path: 'a.js' })
  assert.deepEqual(items.map((item) => item.action), ['ext.demo.ok'])
})

test('没有扩展时菜单为空，格式化返回 null', async () => {
  const { editor } = setup([])
  assert.deepEqual(editor.menuItems({ path: 'a.js' }), [])
  assert.equal(await editor.format({ path: 'a.js', text: 'x' }), null)
})
