/*
 * @Author: Himmeltala
 * @Date: 2026-11-19 02:10:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-05 01:30:00
 * @FilePath: \idex\web\src\features\browse\lib\fuzzyMatch.js
 * @Description: 快速打开的模糊匹配：按子序列命中，命中越靠前越靠前。
 */

function scoreLower(needle, hay) {
  let index = 0
  for (const char of needle) {
    const hit = hay.indexOf(char, index)
    if (hit < 0) return -1
    index = hit + 1
  }
  return index
}

// 查询里的字符按顺序出现在文本里就算命中；返回最后一个命中位置加一，越小越靠前，没命中返回 -1。
export function fuzzyScore(query, text) {
  const needle = String(query || '').toLowerCase()
  if (!needle) return 0
  return scoreLower(needle, String(text || '').toLowerCase())
}

// 路径转小写一次留给后续每次输入复用；两万条路径不必每个按键都重转一遍。
export function preparePaths(paths) {
  return (paths || []).map((path) => ({ path, lower: String(path).toLowerCase() }))
}

// 分数小的在前，同分按路径排；只留得住前 limit 条，不必为两万条路径全排序。
function better(a, b) {
  return a.score < b.score || (a.score === b.score && a.path.localeCompare(b.path) < 0)
}

export function filterPrepared(items, query, limit = 100, recent = null) {
  if (limit <= 0) return []
  const source = items || []
  const needle = String(query || '').toLowerCase()
  // 空查询先给最近打开过的，再按清单原顺序补满。
  if (!needle) {
    const out = []
    const seen = new Set()
    if (recent && recent.length) {
      const known = new Set(source.map((item) => item.path))
      for (const path of recent) {
        if (out.length >= limit) break
        if (seen.has(path) || !known.has(path)) continue
        seen.add(path)
        out.push(path)
      }
    }
    for (const item of source) {
      if (out.length >= limit) break
      if (!seen.has(item.path)) out.push(item.path)
    }
    return out
  }
  const best = []
  for (const item of source) {
    const score = scoreLower(needle, item.lower)
    if (score < 0) continue
    const row = { path: item.path, score }
    if (best.length >= limit && !better(row, best[best.length - 1])) continue
    let low = 0
    let high = best.length
    while (low < high) {
      const mid = (low + high) >> 1
      if (better(best[mid], row)) low = mid + 1
      else high = mid
    }
    best.splice(low, 0, row)
    if (best.length > limit) best.pop()
  }
  return best.map((row) => row.path)
}

export function filterPaths(paths, query, limit = 100, recent = null) {
  return filterPrepared(preparePaths(paths), query, limit, recent)
}
