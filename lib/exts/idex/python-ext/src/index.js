/*
 * @Author: Himmeltala
 * @Date: 2026-12-05 02:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-05 02:00:00
 * @FilePath: \lib\exts\idex\python-ext\src\index.js
 * @Description: Python 语言支持扩展。
 */
import handler from './python.js'

export default {
  id: 'python',
  apiVersion: 2,
  name: '语言：Python',
  defaultEnabled: true,
  permissions: [],
  contributes: { 'editor.languages': [handler] },
}
