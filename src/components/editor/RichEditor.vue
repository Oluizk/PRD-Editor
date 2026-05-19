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

function insertImageUrl(url: string) {
  const editor = editorRef.value
  if (!editor) return
  editor.chain().focus().insertContent(`![](${url})`).run()
}

async function importLocalFile(file: File): Promise<string | null> {
  try {
    const buf = await file.arrayBuffer()
    const extMatch = file.name.match(/\.(\w+)$/)
    const ext = extMatch ? '.' + extMatch[1].toLowerCase() : '.png'
    const res = await window.prd.file.importImageData({ data: buf, ext })
    return res?.url ?? null
  } catch (err) {
    console.error('Falha ao importar imagem', err)
    return null
  }
}

async function importLocalPath(p: string): Promise<string | null> {
  try {
    const res = await window.prd.file.importImage(p)
    return res?.url ?? null
  } catch (err) {
    console.error('Falha ao importar imagem (path)', err)
    return null
  }
}

async function onDrop(event: DragEvent) {
  const dt = event.dataTransfer
  if (!dt) return
  const files = Array.from(dt.files ?? []).filter((f) => f.type.startsWith('image/'))
  if (files.length) {
    event.preventDefault()
    for (const f of files) {
      const wf = f as File & { path?: string }
      const url = wf.path ? await importLocalPath(wf.path) : await importLocalFile(f)
      if (url) insertImageUrl(url)
    }
    return
  }
  // URL drop
  const text = dt.getData('text/uri-list') || dt.getData('text/plain')
  if (text && /^https?:\/\//i.test(text.trim()) && /\.(png|jpe?g|gif|webp|svg|bmp)/i.test(text)) {
    event.preventDefault()
    insertImageUrl(text.trim())
  }
}

async function onPaste(event: ClipboardEvent) {
  const items = event.clipboardData?.items
  if (!items) return
  for (const item of Array.from(items)) {
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      const f = item.getAsFile()
      if (f) {
        event.preventDefault()
        const url = await importLocalFile(f)
        if (url) insertImageUrl(url)
      }
      return
    }
  }
}

defineExpose({
  pickImage: async () => {
    const res = await window.prd.file.pickImage()
    if (res?.url) insertImageUrl(res.url)
  },
  insertImageUrl
})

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
  dom.addEventListener('drop', onDrop as unknown as EventListener)
  dom.addEventListener('paste', onPaste as unknown as EventListener)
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
    dom.removeEventListener('drop', onDrop as unknown as EventListener)
    dom.removeEventListener('paste', onPaste as unknown as EventListener)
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
