/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 23:10:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 23:10:00
 * @FilePath: \idex\web\test\fileIcons.test.js
 * @Description: 扩展图标表优先，未命中回落共享库。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { iconResolver } from '../src/features/extensions/lib/fileIcons.js'
import { fileIcon } from '../../../lib/web-shared/src/utils/commons/fileIcons.js'
import iconsExt from '../../../lib/exts/idex/icons-ext/src/index.js'

test('扩展图标表按名字与扩展名命中', () => {
  const icon = iconResolver([
    {
      names: { 'package.json': { icon: 'mdi-npm', color: '#cb3837' } },
      extensions: { ts: { icon: 'mdi-language-typescript', color: '#3178c6' } },
      default: { icon: 'mdi-file', color: '' },
    },
  ], fileIcon)
  assert.equal(icon('package.json').icon, 'mdi-npm')
  assert.equal(icon('src/a.ts').icon, 'mdi-language-typescript')
  assert.equal(icon('a.unknown').icon, 'mdi-file')
})

test('图标扩展同时管文件与目录', () => {
  const icon = iconResolver(iconsExt.contributes['ui.fileIcons'], fileIcon)
  assert.equal(icon('src/a.ts').icon, 'mdi-language-typescript')
  assert.equal(icon('package.json').icon, 'mdi-npm')
  assert.equal(icon('src', { dir: true, open: false }).icon, 'mdi-folder-outline')
  assert.equal(icon('src', { dir: true, open: true }).icon, 'mdi-folder-open-outline')
})

test('目录按展开状态取扩展给的 folders', () => {
  const icon = iconResolver([
    { folders: { closed: { icon: 'mdi-folder', color: '#888' }, open: { icon: 'mdi-folder-open' } } },
  ], fileIcon)
  assert.deepEqual(icon('src', { dir: true, open: false }), { icon: 'mdi-folder', color: '#888' })
  assert.equal(icon('src', { dir: true, open: true }).icon, 'mdi-folder-open')
  assert.deepEqual(icon('a.ts', { dir: false }), fileIcon('a.ts'))
})

test('自定义解析函数拿得到目录与展开状态', () => {
  const seen = []
  const icon = iconResolver([
    { resolve: (name, state) => (seen.push([name, state]), { icon: state.dir ? 'folder-x' : 'file-x' }) },
  ], fileIcon)
  assert.equal(icon('src', { dir: true, open: true }).icon, 'folder-x')
  assert.deepEqual(seen[0], ['src', { dir: true, open: true }])
})

test('扩展没给目录图标时返回空，由树回落内置文件夹图标', () => {
  const icon = iconResolver([], fileIcon)
  assert.equal(icon('src', { dir: true, open: true }), null)
})

test('没给扩展图标表时文件回落共享库', () => {
  const icon = iconResolver([], fileIcon)
  assert.deepEqual(icon('a.ts'), fileIcon('a.ts'))
})
