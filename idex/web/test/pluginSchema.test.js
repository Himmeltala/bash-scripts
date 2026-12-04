/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 18:10:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 18:10:00
 * @FilePath: \idex\web\test\pluginSchema.test.js
 * @Description: 插件设置项校验、展平与插件设置读取。
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizeSettingValue,
  pluginSettingKey,
  pluginSettingRows,
  validSettingRow,
} from '../src/features/extensions/lib/pluginSchema.js'
import { pluginSettingsAccess } from '../src/features/extensions/lib/pluginValues.js'

function catalog() {
  return [
    {
      id: 'prettier',
      name: 'Prettier 格式化',
      extension: {
        settings: {
          group: 'Prettier',
          icon: 'mdi-code-json',
          schema: [
            { key: 'semi', type: 'bool', default: true },
            { key: 'broken', type: 'nope', default: 1 },
            { key: '', type: 'bool', default: true },
            { key: 'mode', type: 'enum', default: 'a', choices: [] },
          ],
        },
      },
    },
    { id: 'plain', name: '普通插件', extension: {} },
  ]
}

test('设置键带插件前缀', () => {
  assert.equal(pluginSettingKey('prettier', 'semi'), 'plugin.prettier.semi')
})

test('不合法设置行被丢掉，合法的补上分类与图标', () => {
  const warnings = []
  const rows = pluginSettingRows(catalog(), ['prettier', 'plain'], (text) => warnings.push(text))
  assert.equal(rows.length, 1)
  assert.equal(rows[0].key, 'plugin.prettier.semi')
  assert.equal(rows[0].group, 'Prettier')
  assert.equal(rows[0].icon, 'mdi-code-json')
  assert.equal(rows[0].plugin, 'prettier')
  assert.equal(warnings.length, 3)
})

test('没安装的插件不贡献设置项', () => {
  assert.deepEqual(pluginSettingRows(catalog(), []), [])
})

test('枚举没有候选项、数值没有默认值都算不合法', () => {
  assert.equal(validSettingRow({ key: 'a', type: 'bool', default: true }), true)
  assert.equal(validSettingRow({ key: 'a', type: 'enum', default: 'x', choices: [{ title: 'X', value: 'x' }] }), true)
  assert.equal(validSettingRow({ key: 'a', type: 'enum', default: 'x', choices: [] }), false)
  assert.equal(validSettingRow({ key: 'a', type: 'int', default: 'x' }), false)
  assert.equal(validSettingRow(null), false)
})

test('读回的值按声明校验：类型、范围、枚举都对不上就回默认', () => {
  const width = { type: 'int', default: 80, minimum: 40, maximum: 200 }
  assert.equal(normalizeSettingValue(width, 120), 120)
  assert.equal(normalizeSettingValue(width, 10), 40)
  assert.equal(normalizeSettingValue(width, 400), 200)
  assert.equal(normalizeSettingValue(width, 'x'), 80)
  assert.equal(normalizeSettingValue(width, undefined), 80)

  const flags = { type: 'bool', default: true }
  assert.equal(normalizeSettingValue(flags, false), false)
  assert.equal(normalizeSettingValue(flags, 'no'), true)

  const mode = { type: 'enum', default: 'all', choices: [{ title: '全部', value: 'all' }] }
  assert.equal(normalizeSettingValue(mode, 'all'), 'all')
  assert.equal(normalizeSettingValue(mode, 'gone'), 'all')

  assert.equal(normalizeSettingValue({ type: 'string', default: '' }, 5), '')
})

test('插件设置读取：默认值兜底，本地值优先，坏数据不算数', () => {
  const original = globalThis.localStorage
  const store = new Map()
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
  }
  try {
    const extension = { id: 'demo', settings: { schema: [{ key: 'semi', type: 'bool', default: true }] } }
    const access = pluginSettingsAccess(extension)
    assert.equal(access.get('semi'), true)
    assert.equal(access.get('missing'), undefined)

    store.set('idex.plugins.settings', JSON.stringify({ 'plugin.demo.semi': false }))
    assert.equal(access.get('semi'), false)

    store.set('idex.plugins.settings', '{oops')
    assert.equal(access.get('semi'), true)
  } finally {
    globalThis.localStorage = original
  }
})
