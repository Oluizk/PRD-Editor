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
import { oneDark } from '@codemirror/theme-one-dark'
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

const lightHighlight = HighlightStyle.define([
  { tag: t.keyword, color: '#af00db' },
  { tag: [t.name, t.deleted, t.character, t.propertyName, t.macroName], color: '#001080' },
  { tag: [t.function(t.variableName), t.labelName], color: '#795e26' },
  { tag: [t.color, t.constant(t.name), t.standard(t.name)], color: '#0070c1' },
  { tag: [t.definition(t.name), t.separator], color: '#001080' },
  { tag: [t.typeName, t.className, t.number, t.changed, t.annotation, t.modifier, t.self, t.namespace], color: '#267f99' },
  { tag: [t.operator, t.operatorKeyword, t.url, t.escape, t.regexp, t.link, t.special(t.string)], color: '#af00db' },
  { tag: [t.meta, t.comment], color: '#008000', fontStyle: 'italic' },
  { tag: t.strong, fontWeight: 'bold' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through' },
  { tag: t.link, color: '#0067c0', textDecoration: 'underline' },
  { tag: t.heading, fontWeight: 'bold', color: '#0067c0' },
  { tag: [t.atom, t.bool, t.special(t.variableName)], color: '#0070c1' },
  { tag: [t.processingInstruction, t.string, t.inserted], color: '#a31515' },
  { tag: t.invalid, color: '#cd3131' }
])

function currentLanguage(): LanguageId {
  return props.language ?? detectLanguageFromPath(props.filePath)
}

function makeLangExtension() {
  const lang = currentLanguage()
  const support = cmLanguageFor(lang)
  return support ?? []
}

function makeThemeExtension() {
  return props.theme === 'dark' ? oneDark : []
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
    height: '100%',
    backgroundColor: 'transparent'
  },
  '.cm-scroller': {
    overflow: 'auto'
  },
  '.cm-content': {
    padding: '12px 0',
    caretColor: 'var(--color-accent)'
  },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    color: 'var(--color-text-muted)',
    border: 'none',
    borderRight: '1px solid var(--color-border)'
  },
  '.cm-activeLineGutter, .cm-activeLine': {
    backgroundColor: 'var(--bg-hover)'
  },
  '.cm-selectionBackground, ::selection, .cm-selectionBackground:focus-visible': {
    backgroundColor: 'var(--bg-selection)'
  },
  '&.cm-focused .cm-selectionBackground, &.cm-focused ::selection': {
    backgroundColor: 'var(--bg-selection)'
  },
  '.cm-tooltip': {
    backgroundColor: 'var(--bg-popover-solid)',
    border: '1px solid var(--color-border-strong)',
    borderRadius: '6px',
    color: 'var(--color-text)'
  },
  '.cm-panels': {
    backgroundColor: 'var(--bg-statusbar)',
    color: 'var(--color-text)'
  },
  '.cm-panels .cm-search input': {
    backgroundColor: 'var(--bg-input)',
    color: 'var(--color-text)',
    border: '1px solid var(--color-border-strong)',
    borderRadius: '4px',
    padding: '2px 6px'
  },
  '.cm-panels .cm-button': {
    backgroundColor: 'transparent',
    color: 'var(--color-text)',
    border: '1px solid var(--color-border-strong)',
    borderRadius: '4px',
    padding: '2px 8px',
    cursor: 'pointer'
  },
  '.cm-panels .cm-button:hover': {
    backgroundColor: 'var(--bg-hover)'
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
      syntaxHighlighting(lightHighlight),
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
