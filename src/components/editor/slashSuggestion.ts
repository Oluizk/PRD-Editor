import { VueRenderer } from '@tiptap/vue-3'
import tippy, { type Instance as TippyInstance } from 'tippy.js'
import Fuse from 'fuse.js'
import type { SuggestionOptions } from '@tiptap/suggestion'
import SlashMenu from './SlashMenu.vue'
import { blockItems, type BlockItem } from './slashItems'

const fuse = new Fuse(blockItems, {
  keys: ['title', 'keywords', 'description'],
  threshold: 0.4,
  ignoreLocation: true
})

export const slashSuggestion: Omit<SuggestionOptions<BlockItem>, 'editor'> = {
  char: '/',
  startOfLine: false,
  allowSpaces: false,
  items: ({ query }) => {
    if (!query) return blockItems
    return fuse.search(query).map((r) => r.item)
  },
  render: () => {
    let component: VueRenderer | null = null
    let popup: TippyInstance[] = []

    return {
      onStart: (props) => {
        component = new VueRenderer(SlashMenu, {
          props: {
            items: props.items,
            command: (item: BlockItem) => props.command(item)
          },
          editor: props.editor
        })

        if (!props.clientRect || !component.element) return

        popup = tippy('body', {
          getReferenceClientRect: props.clientRect as () => DOMRect,
          appendTo: () => document.body,
          content: component.element as Element,
          showOnCreate: true,
          interactive: true,
          trigger: 'manual',
          placement: 'bottom-start',
          theme: 'pdr',
          arrow: false,
          offset: [0, 6]
        })
      },
      onUpdate(props) {
        component?.updateProps({
          items: props.items,
          command: (item: BlockItem) => props.command(item)
        })
        if (props.clientRect) {
          popup[0]?.setProps({ getReferenceClientRect: props.clientRect as () => DOMRect })
        }
      },
      onKeyDown(props) {
        if (props.event.key === 'Escape') {
          popup[0]?.hide()
          return true
        }
        const ref = component?.ref as { onKey?: (e: KeyboardEvent) => boolean } | undefined
        return ref?.onKey?.(props.event) ?? false
      },
      onExit() {
        popup[0]?.destroy()
        component?.destroy()
        popup = []
        component = null
      }
    }
  }
}
