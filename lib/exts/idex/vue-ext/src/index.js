/*
 * @Author: Himmeltala
 * @Date: 2026-12-05 02:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-05 02:00:00
 * @FilePath: \lib\exts\idex\vue-ext\src\index.js
 * @Description: Vue 语言支持扩展。
 */
import handler from './vue.js'

export default {
  id: 'vue',
  apiVersion: 2,
  name: '语言：Vue',
  defaultEnabled: true,
  permissions: [],
  contributes: { 'editor.languages': [handler] },
}
