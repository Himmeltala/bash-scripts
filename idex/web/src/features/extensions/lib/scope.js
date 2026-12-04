/*
 * @Author: Himmeltala
 * @Date: 2026-12-04 21:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-04 21:00:00
 * @FilePath: \idex\web\src\features\extensions\lib\scope.js
 * @Description: 当前工作区，供工作区作用域的扩展设置挑存储那份。
 */

let workspaceId = ''

export function setExtensionWorkspace(id) {
  workspaceId = String(id || '')
}

export function extensionWorkspace() {
  return workspaceId
}
