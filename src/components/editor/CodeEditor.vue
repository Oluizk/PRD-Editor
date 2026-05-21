<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { EditorState, Compartment } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, dropCursor, rectangularSelection, crosshairCursor } from '@codemirror/view'
import {
  defaultHighlightStyle,
  syntaxHighlighting,
  indentOnInput,
  bracketMatching,
  foldGutter,
  foldKeymap,
  HighlightStyle
} from '@codemirror/language'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { searchKeymap, highlightSelectionMatches, openSearchPanel } from '@codemirror/search'
import { autocompletion, completionKeymap, closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { tags as t } from '@lezer/highlight'
import { cmLanguageFor, detectLanguageFromPath, type LanguageId } from '@/utils/cmLanguages'
import { formatCode, isFormattable } from '@/utils/prettierFormat'

const props = defineProps<{
  modelValue: string
  fontSize: number
  wordWrap: boolean
  filePath: string | null
  language?: LanguageId
  theme: 'light' | 'dark'
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'language', lang: LanguageId): void
  (e: 'format-error', err: string): void
}>()

const hostRef = ref<HTMLDivElement | null>(null)
const view = shallowRef<EditorView | null>(null)
const langCompartment = new Compartment()
const themeCompartment = new Compartment()
const wrapCompartment = new Compartment()
const fontCompartment = new Compartment()

const vscodeDarkHighlight = HighlightStyle.define([
  { tag: t.keyword, color: '#569cd6' },
  { tag: [t.controlKeyword, t.moduleKeyword], color: '#c586c0' },
  { tag: [t.name, t.deleted, t.character, t.macroName], color: '#9cdcfe' },
  { tag: t.propertyName, color: '#9cdcfe' },
  { tag: t.function(t.variableName), color: '#dcdcaa' },
  { tag: t.labelName, color: '#dcdcaa' },
  { tag: [t.color, t.constant(t.name), t.standard(t.name)], color: '#4fc1ff' },
  { tag: [t.definition(t.name), t.separator], color: '#d4d4d4' },
  { tag: [t.typeName, t.className], color: '#4ec9b0' },
  { tag: t.number, color: '#b5cea8' },
  { tag: [t.changed, t.annotation, t.modifier, t.self, t.namespace], color: '#569cd6' },
  { tag: t.operator, color: '#d4d4d4' },
  { tag: t.operatorKeyword, color: '#569cd6' },
  { tag: [t.url, t.escape, t.regexp, t.special(t.string)], color: '#d7ba7d' },
  { tag: [t.meta, t.comment], color: '#6a9955', fontStyle: 'italic' },
  { tag: t.strong, fontWeight: 'bold' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through' },
  { tag: t.link, color: '#9cdcfe', textDecoration: 'underline' },
  { tag: t.heading, fontWeight: 'bold', color: '#569cd6' },
  { tag: [t.atom, t.bool, t.special(t.variableName)], color: '#569cd6' },
  { tag: [t.processingInstruction, t.string, t.inserted], color: '#ce9178' },
  { tag: t.invalid, color: '#f44747' }
])

const vscodeLightHighlight = HighlightStyle.define([
  { tag: t.keyword, color: '#0000ff' },
  { tag: [t.controlKeyword, t.moduleKeyword], color: '#af00db' },
  { tag: [t.name, t.deleted, t.character, t.macroName], color: '#001080' },
  { tag: t.propertyName, color: '#001080' },
  { tag: t.function(t.variableName), color: '#795e26' },
  { tag: t.labelName, color: '#795e26' },
  { tag: [t.color, t.constant(t.name), t.standard(t.name)], color: '#0070c1' },
  { tag: [t.definition(t.name), t.separator], color: '#000000' },
  { tag: [t.typeName, t.className], color: '#267f99' },
  { tag: t.number, color: '#098658' },
  { tag: [t.changed, t.annotation, t.modifier, t.self, t.namespace], color: '#0000ff' },
  { tag: t.operator, color: '#000000' },
  { tag: t.operatorKeyword, color: '#0000ff' },
  { tag: [t.url, t.escape, t.regexp, t.special(t.string)], color: '#811f3f' },
  { tag: [t.meta, t.comment], color: '#008000', fontStyle: 'italic' },
  { tag: t.strong, fontWeight: 'bold' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through' },
  { tag: t.link, color: '#0067c0', textDecoration: 'underline' },
  { tag: t.heading, fontWeight: 'bold', color: '#000080' },
  { tag: [t.atom, t.bool, t.special(t.variableName)], color: '#0070c1' },
  { tag: [t.processingInstruction, t.string, t.inserted], color: '#a31515' },
  { tag: t.invalid, color: '#cd3131' }
])

const vscodeDarkTheme = EditorView.theme(
  {
    '&': { color: '#d4d4d4', backgroundColor: '#1e1e1e' },
    '.cm-content': { caretColor: '#aeafad' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: '#aeafad' },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground': {
      backgroundColor: '#264f78'
    },
    '.cm-selectionBackground, .cm-content ::selection': { backgroundColor: '#264f78' },
    '.cm-activeLine': { backgroundColor: '#2a2d2e' },
    '.cm-selectionMatch': { backgroundColor: '#3a3d4140' },
    '.cm-matchingBracket, .cm-nonmatchingBracket': {
      backgroundColor: 'transparent',
      outline: '1px solid #888'
    },
    '.cm-gutters': { backgroundColor: '#1e1e1e', color: '#858585', border: 'none' },
    '.cm-activeLineGutter': { backgroundColor: '#2a2d2e', color: '#c6c6c6' },
    '.cm-lineNumbers .cm-gutterElement': { padding: '0 8px 0 16px' },
    '.cm-foldPlaceholder': {
      backgroundColor: 'transparent',
      border: 'none',
      color: '#cccccc'
    },
    '.cm-searchMatch': {
      backgroundColor: '#613214',
      outline: '1px solid #f8b76b'
    },
    '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: '#c46d2080' }
  },
  { dark: true }
)

const vscodeLightTheme = EditorView.theme(
  {
    '&': { color: '#1f1f1f', backgroundColor: '#ffffff' },
    '.cm-content': { caretColor: '#000' },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground': {
      backgroundColor: '#add6ff'
    },
    '.cm-selectionBackground, .cm-content ::selection': { backgroundColor: '#add6ff' },
    '.cm-activeLine': { backgroundColor: '#f0f0f0' },
    '.cm-selectionMatch': { backgroundColor: '#e5ebf1' },
    '.cm-matchingBracket, .cm-nonmatchingBracket': {
      backgroundColor: 'transparent',
      outline: '1px solid #b3b3b3'
    },
    '.cm-gutters': { backgroundColor: '#ffffff', color: '#237893', border: 'none' },
    '.cm-activeLineGutter': { backgroundColor: '#f0f0f0', color: '#0b216f' },
    '.cm-lineNumbers .cm-gutterElement': { padding: '0 8px 0 16px' },
    '.cm-searchMatch': { backgroundColor: '#ffe282', outline: '1px solid #f8a31b' },
    '.cm-searchMatch.cm-searchMatch-selected': { backgroundColor: '#ffb74d80' }
  },
  { dark: false }
)

function currentLanguage(): LanguageId {
  return props.language ?? detectLanguageFromPath(props.filePath)
}

function makeLangExtension() {
  const lang = currentLanguage()
  const support = cmLanguageFor(lang)
  return support ?? []
}

function makeThemeExtension() {
  return [
    props.theme === 'dark' ? vscodeDarkTheme : vscodeLightTheme,
    syntaxHighlighting(props.theme === 'dark' ? vscodeDarkHighlight : vscodeLightHighlight)
  ]
}

function makeWrapExtension() {
  return props.wordWrap ? EditorView.lineWrapping : []
}

function makeFontExtension() {
  return EditorView.theme({
    '&': {
      fontSize: props.fontSize + 'px'
    },
    '.cm-content, .cm-gutters': {
      fontFamily: 'var(--font-editor)'
    },
    '.cm-scroller': {
      fontFamily: 'var(--font-editor)'
    }
  })
}

const baseTheme = EditorView.theme({
  '&': {
    height: '100%'
  },
  '.cm-scroller': {
    overflow: 'auto'
  },
  '.cm-content': {
    padding: '12px 0'
  },
  '.cm-tooltip': {
    border: '1px solid #454545',
    borderRadius: '6px'
  }
})

async function doFormat() {
  const v = view.value
  if (!v) return
  const lang = currentLanguage()
  if (!isFormattable(lang)) {
    emit('format-error', `Formatador não disponível para ${lang}.`)
    return
  }
  const source = v.state.doc.toString()
  const result = await formatCode(source, lang)
  if (!result.ok) {
    emit('format-error', result.error ?? 'Falha ao formatar')
    return
  }
  if (result.output === source) return
  v.dispatch({
    changes: { from: 0, to: source.length, insert: result.output }
  })
}

defineExpose({
  format: doFormat,
  focus: () => view.value?.focus(),
  openSearch: () => {
    const v = view.value
    if (v) openSearchPanel(v)
  }
})

onMounted(() => {
  if (!hostRef.value) return
  const state = EditorState.create({
    doc: props.modelValue,
    extensions: [
      lineNumbers(),
      highlightActiveLineGutter(),
      highlightActiveLine(),
      foldGutter(),
      drawSelection(),
      dropCursor(),
      EditorState.allowMultipleSelections.of(true),
      indentOnInput(),
      bracketMatching(),
      closeBrackets(),
      autocompletion(),
      rectangularSelection(),
      crosshairCursor(),
      history(),
      highlightSelectionMatches(),
      syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
      langCompartment.of(makeLangExtension()),
      themeCompartment.of(makeThemeExtension()),
      wrapCompartment.of(makeWrapExtension()),
      fontCompartment.of(makeFontExtension()),
      baseTheme,
      keymap.of([
        ...closeBracketsKeymap,
        ...defaultKeymap,
        ...searchKeymap,
        ...historyKeymap,
        ...foldKeymap,
        ...completionKeymap,
        indentWithTab,
        {
          key: 'Shift-Alt-f',
          run: () => {
            doFormat()
            return true
          }
        }
      ]),
      EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          emit('update:modelValue', update.state.doc.toString())
        }
      })
    ]
  })
  view.value = new EditorView({ state, parent: hostRef.value })
  emit('language', currentLanguage())
})

onBeforeUnmount(() => {
  view.value?.destroy()
  view.value = null
})

watch(
  () => props.modelValue,
  (value) => {
    const v = view.value
    if (!v) return
    if (value !== v.state.doc.toString()) {
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } })
    }
  }
)

watch(
  () => [props.filePath, props.language],
  () => {
    const v = view.value
    if (!v) return
    v.dispatch({ effects: langCompartment.reconfigure(makeLangExtension()) })
    emit('language', currentLanguage())
  }
)

watch(
  () => props.theme,
  () => {
    const v = view.value
    if (!v) return
    v.dispatch({ effects: themeCompartment.reconfigure(makeThemeExtension()) })
  }
)

watch(
  () => props.wordWrap,
  () => {
    const v = view.value
    if (!v) return
    v.dispatch({ effects: wrapCompartment.reconfigure(makeWrapExtension()) })
  }
)

watch(
  () => props.fontSize,
  () => {
    const v = view.value
    if (!v) return
    v.dispatch({ effects: fontCompartment.reconfigure(makeFontExtension()) })
  }
)
</script>

<template>
  <div ref="hostRef" class="code-editor" :class="{ 'is-dark': theme === 'dark' }"></div>
</template>

<style>
.code-editor {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  background: var(--bg-tab-active);
}
.code-editor .cm-editor {
  flex: 1;
  min-height: 0;
  outline: none;
}
.code-editor .cm-editor.cm-focused {
  outline: none;
}
</style>
