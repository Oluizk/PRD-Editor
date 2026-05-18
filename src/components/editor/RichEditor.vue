<script setup lang="ts">
import { Editor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import Link from '@tiptap/extension-link'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import { Markdown } from 'tiptap-markdown'
import { createLowlight, common } from 'lowlight'
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { SlashCommand } from './SlashCommand'
import LineMenu from './LineMenu.vue'

const props = defineProps<{
  modelValue: string
  fontSize: number
  wordWrap: boolean
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: string): void }>()

const editorRef = shallowRef<Editor | null>(null)
const lowlight = createLowlight(common)
const containerRef = ref<HTMLElement | null>(null)

function openSlashMenu() {
  const editor = editorRef.value
  if (!editor) return
  editor.chain().focus().insertContent('/').run()
}

function onKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key === '/') {
    event.preventDefault()
    openSlashMenu()
  }
}

onMounted(() => {
  const editor = new Editor({
    content: props.modelValue,
    extensions: [
      StarterKit.configure({ codeBlock: false }),
      Placeholder.configure({
        placeholder: 'Comece a escrever. Pressione "/" para inserir blocos.'
      }),
      Link.configure({ openOnClick: false, autolink: true }),
      TaskList,
      TaskItem.configure({ nested: true }),
      CodeBlockLowlight.configure({ lowlight }),
      Markdown.configure({
        html: false,
        linkify: true,
        breaks: true,
        transformPastedText: true,
        transformCopiedText: true
      }),
      SlashCommand
    ],
    onUpdate: ({ editor }) => {
      const md = (editor.storage.markdown as { getMarkdown?: () => string } | undefined)?.getMarkdown?.() ?? ''
      emit('update:modelValue', md)
    }
  })
  editorRef.value = editor

  const dom = editor.view.dom as HTMLElement
  dom.addEventListener('keydown', onKeydown)
})

watch(
  () => props.modelValue,
  (value) => {
    const editor = editorRef.value
    if (!editor) return
    const current =
      (editor.storage.markdown as { getMarkdown?: () => string } | undefined)?.getMarkdown?.() ?? ''
    if (value !== current) {
      editor.commands.setContent(value, false)
    }
  }
)

onBeforeUnmount(() => {
  const editor = editorRef.value
  if (editor) {
    const dom = editor.view.dom as HTMLElement
    dom.removeEventListener('keydown', onKeydown)
    editor.destroy()
  }
})
</script>

<template>
  <div
    ref="containerRef"
    class="rich-editor"
    :class="{ 'is-wrap': wordWrap }"
    :style="{ fontSize: fontSize + 'px' }"
  >
    <EditorContent v-if="editorRef" :editor="editorRef" class="rich-editor__content" />
    <LineMenu v-if="editorRef" :editor="editorRef" :container="containerRef" />
  </div>
</template>
