<script setup lang="ts">
import { onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { GripVertical, Plus } from '@lucide/vue'
import type { Editor } from '@tiptap/core'
import { VueRenderer } from '@tiptap/vue-3'
import tippy, { type Instance as TippyInstance } from 'tippy.js'
import BlockPicker from './BlockPicker.vue'
import type { BlockItem } from './slashItems'

const props = defineProps<{ editor: Editor | null; container: HTMLElement | null }>()

const visible = ref(false)
const top = ref(0)
const left = ref(0)
const blockEl = shallowRef<HTMLElement | null>(null)
const blockPos = ref<number>(-1)

let popper: TippyInstance | null = null
let renderer: VueRenderer | null = null
const optionsBtn = ref<HTMLButtonElement | null>(null)

function update(event: MouseEvent) {
  const editor = props.editor
  const container = props.container
  if (!editor || !container) return
  const proseEl = container.querySelector<HTMLElement>('.ProseMirror')
  if (!proseEl) return

  let hover: HTMLElement | null = null
  const blocks = Array.from(proseEl.children) as HTMLElement[]
  for (const el of blocks) {
    const rect = el.getBoundingClientRect()
    if (event.clientY >= rect.top - 4 && event.clientY <= rect.bottom + 4) {
      hover = el
      break
    }
  }

  if (!hover) {
    visible.value = false
    blockEl.value = null
    return
  }

  const proseRect = proseEl.getBoundingClientRect()
  const containerRect = container.getBoundingClientRect()
  const rect = hover.getBoundingClientRect()

  blockEl.value = hover
  try {
    blockPos.value = editor.view.posAtDOM(hover, 0)
  } catch {
    blockPos.value = -1
  }
  top.value = rect.top - containerRect.top + (rect.height - 22) / 2
  left.value = proseRect.left - containerRect.left - 52
  visible.value = true
}

function onLeave() {
  if (popper?.state.isVisible) return
  visible.value = false
}

function focusBlock() {
  const editor = props.editor
  if (!editor || blockPos.value < 0) return
  editor.chain().focus().setTextSelection(blockPos.value + 1).run()
}

function onPlus() {
  const editor = props.editor
  if (!editor || blockPos.value < 0) return
  const node = editor.state.doc.nodeAt(blockPos.value)
  const insertAt = blockPos.value + (node?.nodeSize ?? 1)
  editor
    .chain()
    .focus()
    .insertContentAt(insertAt, { type: 'paragraph' })
    .setTextSelection(insertAt + 1)
    .insertContent('/')
    .run()
}

function openPicker() {
  const editor = props.editor
  if (!editor || !optionsBtn.value) return
  focusBlock()

  renderer = new VueRenderer(BlockPicker, {
    props: {
      pick: (item: BlockItem) => {
        Promise.resolve(item.apply(editor)).catch((err) => console.error(err))
        popper?.hide()
      }
    },
    editor
  })

  popper = tippy(optionsBtn.value, {
    content: renderer.element as Element,
    appendTo: () => document.body,
    interactive: true,
    placement: 'bottom-start',
    trigger: 'manual',
    showOnCreate: true,
    theme: 'pdr',
    arrow: false,
    offset: [0, 4],
    onHidden: () => {
      popper?.destroy()
      renderer?.destroy()
      popper = null
      renderer = null
    }
  })
}

watch(
  () => props.container,
  (el, _old, onCleanup) => {
    if (!el) return
    el.addEventListener('mousemove', update)
    el.addEventListener('mouseleave', onLeave)
    onCleanup(() => {
      el.removeEventListener('mousemove', update)
      el.removeEventListener('mouseleave', onLeave)
    })
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  popper?.destroy()
  renderer?.destroy()
})
</script>

<template>
  <div
    v-show="visible"
    class="line-menu"
    :style="{ top: top + 'px', left: left + 'px' }"
    contenteditable="false"
  >
    <button
      class="line-menu__btn"
      type="button"
      title="Inserir bloco abaixo"
      @mousedown.prevent
      @click="onPlus"
    >
      <Plus :size="14" :stroke-width="1.75" />
    </button>
    <button
      ref="optionsBtn"
      class="line-menu__btn"
      type="button"
      title="Transformar bloco"
      @mousedown.prevent
      @click="openPicker"
    >
      <GripVertical :size="14" :stroke-width="1.75" />
    </button>
  </div>
</template>
