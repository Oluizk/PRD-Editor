<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps<{
  modelValue: string
  fontSize: number
  wordWrap: boolean
  showLineNumbers: boolean
  codeMode?: boolean
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

const textareaRef = ref<HTMLTextAreaElement | null>(null)
const linesContainerRef = ref<HTMLDivElement | null>(null)
const currentLineTop = ref<number>(0)
const lineHeightPx = ref<number>(0)
const showCurrentLine = ref<boolean>(false)

const INDENT = '    '
const PAIRS: Record<string, string> = {
  '(': ')',
  '[': ']',
  '{': '}',
  '"': '"',
  "'": "'",
  '`': '`'
}
const CLOSERS = new Set(Object.values(PAIRS))

const lineNumbers = computed(() => {
  const count = Math.max(1, (props.modelValue.match(/\n/g)?.length ?? 0) + 1)
  return Array.from({ length: count }, (_, i) => i + 1)
})

const showGutter = computed(() => props.showLineNumbers || !!props.codeMode)

function emitValue(value: string) {
  emit('update:modelValue', value)
}

function setSelection(ta: HTMLTextAreaElement, start: number, end: number) {
  ta.selectionStart = start
  ta.selectionEnd = end
}

function lineStartIndex(value: string, pos: number) {
  return value.lastIndexOf('\n', pos - 1) + 1
}

function lineEndIndex(value: string, pos: number) {
  const idx = value.indexOf('\n', pos)
  return idx === -1 ? value.length : idx
}

function indentSelection(ta: HTMLTextAreaElement) {
  const value = ta.value
  const start = ta.selectionStart
  const end = ta.selectionEnd
  if (start === end) {
    const insert = INDENT
    const newValue = value.slice(0, start) + insert + value.slice(end)
    ta.value = newValue
    setSelection(ta, start + insert.length, start + insert.length)
    emitValue(newValue)
    return
  }
  const blockStart = lineStartIndex(value, start)
  const before = value.slice(0, blockStart)
  const block = value.slice(blockStart, end)
  const indented = block.replace(/^/gm, INDENT)
  const after = value.slice(end)
  const newValue = before + indented + after
  ta.value = newValue
  const added = indented.length - block.length
  setSelection(ta, start + INDENT.length, end + added)
  emitValue(newValue)
}

function outdentSelection(ta: HTMLTextAreaElement) {
  const value = ta.value
  const start = ta.selectionStart
  const end = ta.selectionEnd
  const blockStart = lineStartIndex(value, start)
  const before = value.slice(0, blockStart)
  const block = value.slice(blockStart, end)
  const outdented = block.replace(/^( {1,4}|\t)/gm, '')
  const removed = block.length - outdented.length
  if (removed === 0) return
  const after = value.slice(end)
  const newValue = before + outdented + after
  ta.value = newValue
  // adjust caret
  const firstLineRemoval = block.match(/^( {1,4}|\t)/)?.[0].length ?? 0
  setSelection(ta, Math.max(blockStart, start - firstLineRemoval), end - removed)
  emitValue(newValue)
}

function handleEnter(ta: HTMLTextAreaElement, event: KeyboardEvent) {
  if (event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return false
  const value = ta.value
  const pos = ta.selectionStart
  if (pos !== ta.selectionEnd) return false
  const start = lineStartIndex(value, pos)
  const currentLine = value.slice(start, pos)
  const m = currentLine.match(/^(\s*)([-*+]\s\[[ xX]\]\s|[-*+]\s|\d+\.\s)?/)
  if (!m || !m[2]) return false
  const indent = m[1]
  const marker = m[2]
  const lineRest = value.slice(pos, lineEndIndex(value, pos))
  // If list marker is empty content, kill the marker (exit list)
  if (currentLine.trim() === marker.trim() && lineRest.trim() === '') {
    event.preventDefault()
    const newValue = value.slice(0, start) + indent + value.slice(pos)
    ta.value = newValue
    setSelection(ta, start + indent.length, start + indent.length)
    emitValue(newValue)
    return true
  }
  // Auto-continue list
  let nextMarker = marker
  const orderedMatch = marker.match(/^(\d+)\.\s$/)
  if (orderedMatch) {
    nextMarker = `${Number(orderedMatch[1]) + 1}. `
  } else if (marker.startsWith('- [') || marker.startsWith('* [') || marker.startsWith('+ [')) {
    nextMarker = marker[0] + ' [ ] '
  }
  event.preventDefault()
  const insert = '\n' + indent + nextMarker
  const newValue = value.slice(0, pos) + insert + value.slice(pos)
  ta.value = newValue
  setSelection(ta, pos + insert.length, pos + insert.length)
  emitValue(newValue)
  return true
}

function handleAutoPair(ta: HTMLTextAreaElement, event: KeyboardEvent): boolean {
  const key = event.key
  const value = ta.value
  const start = ta.selectionStart
  const end = ta.selectionEnd
  // Skip-over closing pair
  if (CLOSERS.has(key) && start === end) {
    if (value[start] === key) {
      event.preventDefault()
      setSelection(ta, start + 1, start + 1)
      return true
    }
  }
  if (PAIRS[key]) {
    const close = PAIRS[key]
    // Wrap selection
    if (start !== end) {
      event.preventDefault()
      const sel = value.slice(start, end)
      const newValue = value.slice(0, start) + key + sel + close + value.slice(end)
      ta.value = newValue
      setSelection(ta, start + 1, end + 1)
      emitValue(newValue)
      return true
    }
    // Avoid duplicate insert when typing the same closer next to it
    const prev = value[start - 1]
    if ((key === '"' || key === "'" || key === '`') && prev && /\w/.test(prev)) return false
    event.preventDefault()
    const newValue = value.slice(0, start) + key + close + value.slice(end)
    ta.value = newValue
    setSelection(ta, start + 1, start + 1)
    emitValue(newValue)
    return true
  }
  // Backspace removes paired chars
  if (key === 'Backspace' && start === end && start > 0) {
    const prev = value[start - 1]
    const next = value[start]
    if (prev && next && PAIRS[prev] === next) {
      event.preventDefault()
      const newValue = value.slice(0, start - 1) + value.slice(start + 1)
      ta.value = newValue
      setSelection(ta, start - 1, start - 1)
      emitValue(newValue)
      return true
    }
  }
  return false
}

function onInput(event: Event) {
  const target = event.target as HTMLTextAreaElement
  emitValue(target.value)
  updateCurrentLine()
}

function onKeydown(event: KeyboardEvent) {
  const ta = textareaRef.value
  if (!ta) return

  if (event.key === 'Tab') {
    event.preventDefault()
    if (event.shiftKey) outdentSelection(ta)
    else indentSelection(ta)
    nextTick(updateCurrentLine)
    return
  }

  if (event.key === 'Enter') {
    if (handleEnter(ta, event)) {
      nextTick(updateCurrentLine)
      return
    }
  }

  if (handleAutoPair(ta, event)) {
    nextTick(updateCurrentLine)
    return
  }
}

function onSelectionChange() {
  updateCurrentLine()
}

function updateCurrentLine() {
  const ta = textareaRef.value
  if (!ta) return
  showCurrentLine.value = document.activeElement === ta
  if (!lineHeightPx.value) {
    const cs = window.getComputedStyle(ta)
    const lh = parseFloat(cs.lineHeight)
    lineHeightPx.value = Number.isFinite(lh) ? lh : Math.round(props.fontSize * 1.65)
  }
  const beforeCaret = ta.value.slice(0, ta.selectionStart)
  const line = (beforeCaret.match(/\n/g)?.length ?? 0)
  currentLineTop.value = line * lineHeightPx.value
}

function onScroll() {
  if (linesContainerRef.value && textareaRef.value) {
    linesContainerRef.value.scrollTop = textareaRef.value.scrollTop
  }
}

function onFocus() {
  showCurrentLine.value = true
  updateCurrentLine()
}

function onBlur() {
  showCurrentLine.value = false
}

watch(
  () => props.modelValue,
  (value) => {
    if (textareaRef.value && textareaRef.value.value !== value) {
      textareaRef.value.value = value
    }
    nextTick(updateCurrentLine)
  }
)

watch(
  () => props.fontSize,
  () => {
    lineHeightPx.value = 0
    nextTick(updateCurrentLine)
  }
)

onMounted(() => {
  document.addEventListener('selectionchange', onSelectionChange)
  nextTick(updateCurrentLine)
})

onUnmounted(() => {
  document.removeEventListener('selectionchange', onSelectionChange)
})
</script>

<template>
  <div
    class="md-editor"
    :class="{ 'is-wrap': wordWrap, 'has-lines': showGutter, 'is-code': codeMode }"
    :style="{ fontSize: fontSize + 'px' }"
  >
    <div v-if="showGutter" ref="linesContainerRef" class="md-editor__lines" aria-hidden="true">
      <div v-for="n in lineNumbers" :key="n">{{ n }}</div>
    </div>
    <div class="md-editor__viewport">
      <div
        v-if="showCurrentLine && lineHeightPx > 0"
        class="md-editor__current-line"
        :style="{ top: currentLineTop + 'px', height: lineHeightPx + 'px' }"
        aria-hidden="true"
      ></div>
      <textarea
        ref="textareaRef"
        class="md-editor__textarea"
        spellcheck="false"
        :value="modelValue"
        :wrap="wordWrap ? 'soft' : 'off'"
        @input="onInput"
        @keydown="onKeydown"
        @focus="onFocus"
        @blur="onBlur"
        @click="updateCurrentLine"
        @scroll="onScroll"
      ></textarea>
    </div>
  </div>
</template>
