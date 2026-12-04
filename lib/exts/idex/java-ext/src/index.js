/*
 * @Author: Himmeltala
 * @Date: 2026-12-05 02:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-05 02:00:00
 * @FilePath: \lib\exts\idex\java-ext\src\index.js
 * @Description: Java 语言支持扩展。
 */
import handler from './java.js'

export default {
  id: 'java',
  apiVersion: 2,
  name: '语言：Java',
  defaultEnabled: true,
  permissions: [],
  contributes: { 'editor.languages': [handler] },
}
