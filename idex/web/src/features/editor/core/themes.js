/*
 * @Author: Himmeltala
 * @Date: 2026-11-26 09:26:41
 * @LastEditors: Himmeltala
 * @LastEditTime: 2026-11-26 11:20:00
 * @FilePath: \idex\web\src\features\editor\core\themes.js
 * @Description: 编辑器主题预设，组合底色、语法高亮、折叠图标与差异字符样式。
 */
// 编辑器主题预设：每套同时给出编辑器底色与语法高亮，避免只换背景。

import { EditorView } from '@codemirror/view'
import { HighlightStyle, defaultHighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags } from '@lezer/highlight'
import { EDITOR_THEME_OPTIONS } from './themeOptions.js'

// 字体、字号、行高、字重与字间距都由编辑器设置写到根节点，没设时退回应用默认等宽字体。
const SCROLLER_FONT = {
  fontFamily: 'var(--idex-editor-font, var(--bash-font-mono))',
  fontSize: 'var(--idex-editor-size, var(--bash-code-size))',
  lineHeight: 'var(--idex-editor-line-height, 1.6)',
  fontWeight: 'var(--idex-editor-weight, normal)',
  letterSpacing: 'var(--idex-editor-letter-spacing, normal)',
}

const PALETTES = {
  'github-light': {
    dark: false,
    bg: '#ffffff',
    fg: '#24292f',
    gutterBg: '#f6f8fa',
    gutterFg: '#57606a',
    border: '#d0d7de',
    selection: '#0969da40',
    activeLine: '#f6f8fa',
    activeGutter: '#eaeef2',
    keyword: '#cf222e',
    string: '#0a3069',
    number: '#0550ae',
    comment: '#6e7781',
    function: '#8250df',
    variable: '#953800',
    type: '#0550ae',
    operator: '#24292f',
    link: '#0969da',
    heading: '#0550ae',
    invalid: '#82071e',
  },
  'github-dark': {
    dark: true,
    bg: '#0d1117',
    fg: '#c9d1d9',
    gutterBg: '#010409',
    gutterFg: '#8b949e',
    border: '#30363d',
    selection: '#3392ff55',
    activeLine: '#161b22',
    activeGutter: '#161b22',
    keyword: '#ff7b72',
    string: '#a5d6ff',
    number: '#79c0ff',
    comment: '#8b949e',
    function: '#d2a8ff',
    variable: '#ffa657',
    type: '#79c0ff',
    operator: '#c9d1d9',
    link: '#58a6ff',
    heading: '#79c0ff',
    invalid: '#f85149',
  },
  'one-dark': {
    dark: true,
    bg: '#282c34',
    fg: '#abb2bf',
    gutterBg: '#282c34',
    gutterFg: '#5c6370',
    border: '#3e4451',
    selection: '#4a5263',
    activeLine: 'rgba(44, 49, 60, 0.55)',
    activeGutter: '#2c313c',
    keyword: '#c678dd',
    string: '#98c379',
    number: '#d19a66',
    comment: '#5c6370',
    function: '#61afef',
    variable: '#e06c75',
    type: '#e5c07b',
    operator: '#56b6c2',
    link: '#61afef',
    heading: '#e06c75',
    invalid: '#ffffff',
  },
  dracula: {
    dark: true,
    bg: '#282a36',
    fg: '#f8f8f2',
    gutterBg: '#282a36',
    gutterFg: '#6272a4',
    border: '#44475a',
    selection: '#51567a',
    activeLine: 'rgba(68, 71, 90, 0.55)',
    activeGutter: '#44475a',
    keyword: '#ff79c6',
    string: '#f1fa8c',
    number: '#bd93f9',
    comment: '#6272a4',
    function: '#50fa7b',
    variable: '#ffb86c',
    type: '#8be9fd',
    operator: '#ff79c6',
    link: '#8be9fd',
    heading: '#bd93f9',
    invalid: '#ff5555',
  },
}

// 折叠标记换成了 MDI 图标，量一下尺寸，免得图标把行高撑开。
function foldIconStyle() {
  return {
    '.cm-foldGutter .cm-fold-icon': {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '14px',
      height: '14px',
      fontSize: '14px',
      lineHeight: '1',
      opacity: '0.75',
    },
  }
}

// 字符级差异用背景色标出，不画下划线，和 VS Code 的差异编辑器一致。
function diffTextStyle() {
  return {
    '&.cm-merge-a .cm-changedText, .cm-deletedChunk .cm-deletedText': {
      background: 'rgba(255, 0, 0, 0.2) !important',
    },
    '&.cm-merge-b .cm-changedText': {
      background: 'rgba(155, 185, 85, 0.2) !important',
    },
    '&.cm-merge-b .cm-deletedText': {
      background: 'rgba(255, 0, 0, 0.2) !important',
    },
  }
}

// 十六进制色转 rgba；代码地图底色要在 gutter 色上叠用户设置的透明度。
function withAlpha(hex, alpha) {
  const value = hex.replace('#', '')
  const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value
  const number = Number.parseInt(full, 16)
  return `rgba(${(number >> 16) & 255}, ${(number >> 8) & 255}, ${number & 255}, ${alpha})`
}

function chrome(palette) {
  return EditorView.theme(
    {
      '&': { height: '100%', color: palette.fg, backgroundColor: palette.bg },
      '.cm-scroller': SCROLLER_FONT,
      // 代码地图底色跟 gutter 一致，透明度由编辑器设置写根节点变量。
      '.cm-lite-minimap': {
        backgroundColor: withAlpha(palette.gutterBg, 'var(--idex-minimap-alpha, 1)'),
      },
      '.cm-content': { caretColor: palette.fg },
      '.cm-gutters': {
        backgroundColor: palette.gutterBg,
        color: palette.gutterFg,
        borderRight: `1px solid ${palette.border}`,
      },
      '.cm-activeLine': { backgroundColor: palette.activeLine },
      '.cm-activeLineGutter': { backgroundColor: palette.activeGutter },
      // 活动行底色画在选区层上面，会把刚选中的那行盖住；有选区时先让开。
      '&:has(.cm-selectionBackground) .cm-activeLine': { backgroundColor: 'transparent' },
      // 焦点态选择层的规则要压过 CodeMirror 自带的高特异度配色，否则选区会被画成深灰。
      '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-content ::selection': {
        backgroundColor: palette.selection,
      },
      '.cm-tooltip': {
        border: `1px solid ${palette.border}`,
        backgroundColor: palette.bg,
      },
      '.cm-panels': { backgroundColor: palette.gutterBg, color: palette.fg },
      '.cm-searchMatch': {
        backgroundColor: withAlpha(palette.link, 0.3),
        outline: `1px solid ${withAlpha(palette.link, 0.55)}`,
        borderRadius: '2px',
      },
      '.cm-searchMatch.cm-searchMatch-selected': {
        backgroundColor: withAlpha(palette.link, 0.5),
      },
      '.cm-selectionMatch': { backgroundColor: withAlpha(palette.link, 0.18) },
      '.cm-button': {
        backgroundImage: 'none',
        backgroundColor: palette.gutterBg,
        color: palette.fg,
        border: `1px solid ${palette.border}`,
      },
      ...foldIconStyle(),
      ...diffTextStyle(),
    },
    { dark: palette.dark },
  )
}

function highlightStyle(palette) {
  return HighlightStyle.define([
      { tag: tags.keyword, color: palette.keyword },
      {
        tag: [tags.name, tags.deleted, tags.character, tags.propertyName, tags.macroName],
        color: palette.fg,
      },
      { tag: [tags.function(tags.variableName), tags.labelName], color: palette.function },
      { tag: [tags.color, tags.constant(tags.name), tags.standard(tags.name)], color: palette.number },
      { tag: [tags.definition(tags.name), tags.separator], color: palette.fg },
      {
        tag: [
          tags.typeName,
          tags.className,
          tags.number,
          tags.changed,
          tags.annotation,
          tags.modifier,
          tags.self,
          tags.namespace,
        ],
        color: palette.type,
      },
      {
        tag: [
          tags.operator,
          tags.operatorKeyword,
          tags.url,
          tags.escape,
          tags.regexp,
          tags.link,
          tags.special(tags.string),
        ],
        color: palette.operator,
      },
      { tag: [tags.meta, tags.comment], color: palette.comment },
      { tag: tags.strong, fontWeight: 'bold' },
      { tag: tags.emphasis, fontStyle: 'italic' },
      { tag: tags.strikethrough, textDecoration: 'line-through' },
      { tag: tags.link, color: palette.link, textDecoration: 'underline' },
      { tag: tags.heading, fontWeight: 'bold', color: palette.heading },
      { tag: [tags.atom, tags.bool, tags.special(tags.variableName)], color: palette.number },
      { tag: [tags.processingInstruction, tags.string, tags.inserted], color: palette.string },
      { tag: tags.invalid, color: palette.invalid },
  ])
}

function highlight(palette) {
  return syntaxHighlighting(highlightStyle(palette))
}

function paletteTheme(name) {
  const palette = PALETTES[name]
  return [chrome(palette), highlight(palette)]
}

function autoTheme() {
  return [
    EditorView.theme({
      '&': {
        height: '100%',
        color: 'rgb(var(--v-theme-on-surface))',
        backgroundColor: 'rgb(var(--v-theme-surface))',
      },
      '.cm-scroller': SCROLLER_FONT,
      '.cm-lite-minimap': {
        backgroundColor: 'rgba(var(--v-theme-surface), var(--idex-minimap-alpha, 1))',
      },
      '.cm-content': { caretColor: 'rgb(var(--v-theme-on-surface))' },
      '.cm-gutters': {
        backgroundColor: 'rgb(var(--v-theme-surface))',
        color: 'rgb(var(--v-theme-on-surface-variant))',
        borderRight: '1px solid rgba(var(--v-theme-on-surface), 0.08)',
      },
      '.cm-activeLine': { backgroundColor: 'rgba(var(--v-theme-primary), 0.06)' },
      '.cm-activeLineGutter': { backgroundColor: 'rgba(var(--v-theme-primary), 0.06)' },
      '&:has(.cm-selectionBackground) .cm-activeLine': { backgroundColor: 'transparent' },
      '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-content ::selection': {
        backgroundColor: 'rgba(var(--v-theme-primary), 0.34)',
      },
      '.cm-tooltip': {
        border: '1px solid rgba(var(--v-theme-on-surface), 0.12)',
        backgroundColor: 'rgb(var(--v-theme-surface))',
      },
      '.cm-panels': {
        backgroundColor: 'rgb(var(--v-theme-surface-variant))',
        color: 'rgb(var(--v-theme-on-surface))',
      },
      '.cm-searchMatch': {
        backgroundColor: 'rgba(var(--v-theme-primary), 0.28)',
        outline: '1px solid rgba(var(--v-theme-primary), 0.55)',
        borderRadius: '2px',
      },
      '.cm-searchMatch.cm-searchMatch-selected': {
        backgroundColor: 'rgba(var(--v-theme-primary), 0.46)',
      },
      '.cm-selectionMatch': { backgroundColor: 'rgba(var(--v-theme-primary), 0.16)' },
      '.cm-button': {
        backgroundImage: 'none',
        backgroundColor: 'rgb(var(--v-theme-surface))',
        color: 'rgb(var(--v-theme-on-surface))',
        border: '1px solid rgba(var(--v-theme-on-surface), 0.12)',
      },
      ...foldIconStyle(),
      ...diffTextStyle(),
    }),
  ]
}

const BUILDERS = {
  auto: autoTheme,
  'github-light': () => paletteTheme('github-light'),
  'github-dark': () => paletteTheme('github-dark'),
  'one-dark': () => paletteTheme('one-dark'),
  dracula: () => paletteTheme('dracula'),
}

export const EDITOR_THEMES = EDITOR_THEME_OPTIONS.map((item) => ({
  ...item,
  build: BUILDERS[item.id],
}))

export function editorThemeOf(id) {
  return EDITOR_THEMES.find((item) => item.id === id) || EDITOR_THEMES[0]
}

export function editorThemeExtensions(id) {
  return editorThemeOf(id).build()
}

// 代码地图直接用编辑器正在套用的 HighlightStyle，按它的规则取色，避免两套映射对不上。
export function minimapHighlight(id) {
  const palette = PALETTES[id]
  if (!palette) return defaultHighlightStyle
  return highlightStyle(palette)
}
