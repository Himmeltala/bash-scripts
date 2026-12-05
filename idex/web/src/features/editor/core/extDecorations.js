/*
 * @Author: Himmeltala
 * @Date: 2026-12-06 12:00:00
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-12-06 12:00:00
 * @FilePath: \idex\web\src\features\editor\core\extDecorations.js
 * @Description: 扩展给的编辑器装饰：行样式、行尾文字、区间下划线与 gutter 标记。
 */

import { RangeSet, StateEffect, StateField } from '@codemirror/state'
import { Decoration, EditorView, GutterMarker, WidgetType, gutter } from '@codemirror/view'

const setExtDecorations = StateEffect.define()

function lineAt(doc, number) {
  const value = Math.min(Math.max(Number(number) || 1, 1), doc.lines)
  return doc.line(value)
}

function styleText(style) {
  return typeof style === 'string' ? style : ''
}

function classNames(base, extra) {
  return extra ? `${base} ${extra}` : base
}

// 行尾的一段文字：Git blame、行内提示之类都从这里画。
class ExtTextWidget extends WidgetType {
  constructor(spec) {
    super()
    this.text = String(spec.text || '')
    this.className = classNames('cm-ext-widget', spec.class || '')
    this.title = String(spec.title || '')
    this.style = styleText(spec.style)
  }

  eq(other) {
    return other.text === this.text
      && other.className === this.className
      && other.title === this.title
      && other.style === this.style
  }

  toDOM() {
    const span = document.createElement('span')
    span.className = this.className
    span.textContent = this.text
    if (this.title) span.title = this.title
    if (this.style) span.setAttribute('style', this.style)
    return span
  }
}

class ExtGutterMark extends GutterMarker {
  constructor(spec) {
    super()
    this.text = String(spec.text || '')
    this.className = classNames('cm-ext-gutter-mark', spec.class || '')
    this.title = String(spec.title || '')
    this.style = styleText(spec.style)
  }

  eq(other) {
    return other.text === this.text
      && other.className === this.className
      && other.title === this.title
      && other.style === this.style
  }

  toDOM() {
    const span = document.createElement('span')
    span.className = this.className
    span.textContent = this.text
    if (this.title) span.title = this.title
    if (this.style) span.setAttribute('style', this.style)
    return span
  }
}

const extDecorationField = StateField.define({
  create: () => Decoration.none,
  update(value, tr) {
    let next = value.map(tr.changes)
    for (const effect of tr.effects) {
      if (effect.is(setExtDecorations)) next = effect.value.decor
    }
    return next
  },
  provide: (field) => EditorView.decorations.from(field),
})

const extGutterField = StateField.define({
  create: () => new Map(),
  update(value, tr) {
    // 行列随文档变动后原来的行号不再准，等下一次推送重建。
    if (tr.docChanged) return new Map()
    for (const effect of tr.effects) {
      if (effect.is(setExtDecorations)) return effect.value.gutter
    }
    return value
  },
})

// 装饰与 gutter 都挂在两个状态字段上；gutter 由编辑器按需重配置。
export const extDecorationExtension = [extDecorationField]

export const extGutterExtension = [
  extGutterField,
  gutter({
    class: 'cm-ext-gutter',
    lineMarker(editor, block) {
      const number = editor.state.doc.lineAt(block.from).number
      const spec = editor.state.field(extGutterField).get(number)
      return spec ? new ExtGutterMark(spec) : null
    },
  }),
]

// 把扩展给的 { lines, marks, gutter } 换算成 CodeMirror 的装饰集；行号越界时夹回文档范围。
export function buildDecorationSet(doc, spec) {
  const ranges = []
  const gutterMap = new Map()

  for (const item of (spec && spec.lines) || []) {
    if (!item) continue
    const line = lineAt(doc, item.line)
    const attrs = {}
    if (item.class) attrs.class = String(item.class)
    if (item.title) attrs.title = String(item.title)
    const style = styleText(item.style)
    if (style) attrs.style = style
    if (Object.keys(attrs).length) {
      ranges.push(Decoration.line(attrs).range(line.from))
    }
    if (item.text) {
      ranges.push(
        Decoration.widget({ widget: new ExtTextWidget(item), side: 1 }).range(line.to),
      )
    }
  }

  for (const item of (spec && spec.marks) || []) {
    if (!item) continue
    const line = lineAt(doc, item.line)
    const from = Math.min(Math.max(Number(item.from) || 0, 0), line.length)
    const to = Math.min(
      Math.max(item.to === undefined ? line.length : Number(item.to) || 0, from),
      line.length,
    )
    if (to <= from) continue
    const attrs = {}
    if (item.class) attrs.class = String(item.class)
    if (item.title) attrs.title = String(item.title)
    const style = styleText(item.style)
    if (style) attrs.style = style
    ranges.push(Decoration.mark(attrs).range(line.from + from, line.from + to))
  }

  for (const item of (spec && spec.gutter) || []) {
    if (!item) continue
    const number = lineAt(doc, item.line).number
    gutterMap.set(number, item)
  }

  const decor = ranges.length ? Decoration.set(ranges, true) : RangeSet.empty
  return { decor, gutter: gutterMap }
}

// 推给编辑器：一次事务里换掉整套装饰与 gutter 数据。
export function pushExtDecorations(view, spec) {
  if (!view) return
  const built = buildDecorationSet(view.state.doc, spec)
  view.dispatch({ effects: setExtDecorations.of(built) })
}
