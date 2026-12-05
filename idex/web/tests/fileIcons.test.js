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

test('图标扩展自带解析函数时直接用它', () => {
  const icon = iconResolver(iconsExt.contributes['ui.fileIcons'], fileIcon)
  assert.equal(icon('src/a.ts').icon, 'mdi-language-typescript')
  assert.equal(icon('package.json').icon, 'mdi-npm')
})

test('没给扩展图标表时回落共享库', () => {
  const icon = iconResolver([], fileIcon)
  assert.deepEqual(icon('a.ts'), fileIcon('a.ts'))
})
