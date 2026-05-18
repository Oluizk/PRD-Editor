<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const props = defineProps<{
  modelValue: string
  fontSize: number
  wordWrap: boolean
  showLineNumbers: boolean
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

const textareaRef = ref<HTMLTextAreaElement | null>(null)

const lineNumbers = computed(() => {
  const count = Math.max(1, (props.modelValue.match(/\n/g)?.length ?? 0) + 1)
  return Array.from({ length: count }, (_, i) => i + 1)
})

function onInput(event: Event) {
  const target = event.target as HTMLTextAreaElement
  emit('update:modelValue', target.value)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Tab') {
    event.preventDefault()
    const ta = textareaRef.value
    if (!ta) return
    const start = ta.selectionStart
    const end = ta.selectionEnd
    const value = ta.value
    const insert = '  '
    ta.value = value.slice(0, start) + insert + value.slice(end)
    ta.selectionStart = ta.selectionEnd = start + insert.length
    emit('update:modelValue', ta.value)
  }
}

watch(
  () => props.modelValue,
  (value) => {
    if (textareaRef.value && textareaRef.value.value !== value) {
      textareaRef.value.value = value
    }
  }
)
</script>

<template>
  <div
    class="md-editor"
    :class="{ 'is-wrap': wordWrap, 'has-lines': showLineNumbers }"
    :style="{ fontSize: fontSize + 'px' }"
  >
    <div v-if="showLineNumbers" class="md-editor__lines" aria-hidden="true">
      <div v-for="n in lineNumbers" :key="n">{{ n }}</div>
    </div>
    <textarea
      ref="textareaRef"
      class="md-editor__textarea"
      spellcheck="false"
      :value="modelValue"
      :wrap="wordWrap ? 'soft' : 'off'"
      @input="onInput"
      @keydown="onKeydown"
    ></textarea>
  </div>
</template>
