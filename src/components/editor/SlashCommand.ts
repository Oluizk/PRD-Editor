import { Extension } from '@tiptap/core'
import type { Editor, Range } from '@tiptap/core'
import Suggestion from '@tiptap/suggestion'
import { slashSuggestion } from './slashSuggestion'
import type { BlockItem } from './slashItems'

export const SlashCommand = Extension.create({
  name: 'slashCommand',
  addOptions() {
    return {
      suggestion: {
        ...slashSuggestion,
        command: ({ editor, range, props }: { editor: Editor; range: Range; props: BlockItem }) => {
          editor.chain().focus().deleteRange(range).run()
          Promise.resolve(props.apply(editor)).catch((err) => {
            console.error('Falha ao aplicar bloco', err)
          })
        }
      }
    }
  },
  addProseMirrorPlugins() {
    return [
      Suggestion({
        editor: this.editor,
        ...this.options.suggestion
      })
    ]
  }
})
