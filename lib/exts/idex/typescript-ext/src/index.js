/*
 * @Author: Himmeltala
 * @Date: 2026-12-05 02:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-05 02:00:00
 * @FilePath: \lib\exts\idex\typescript-ext\src\index.js
 * @Description: JavaScript / TypeScript 语言支持扩展。
 */
import handler from './typescript.js'

export default {
  id: 'typescript',
  apiVersion: 2,
  name: '语言：JavaScript / TypeScript',
  defaultEnabled: true,
  permissions: [],
  contributes: { 'editor.languages': [handler] },
}
