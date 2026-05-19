import type { Editor } from '@tiptap/core'
import {
  Type,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  ListChecks,
  Quote,
  Code2,
  Minus,
  Image as ImageIcon,
  Sparkles
} from '@lucide/vue'
import type { Component } from 'vue'

export interface BlockItem {
  id: string
  title: string
  description: string
  keywords: string[]
  icon: Component
  apply: (editor: Editor) => void | Promise<void>
}

export const blockItems: BlockItem[] = [
  {
    id: 'paragraph',
    title: 'Texto',
    description: 'Parágrafo simples.',
    keywords: ['paragrafo', 'paragraph', 'texto', 'text', 'p'],
    icon: Type,
    apply: (editor) => {
      editor.chain().focus().setParagraph().run()
    }
  },
  {
    id: 'h1',
    title: 'Título 1',
    description: 'Cabeçalho de maior destaque.',
    keywords: ['h1', 'titulo', 'heading'],
    icon: Heading1,
    apply: (editor) => {
      editor.chain().focus().setNode('heading', { level: 1 }).run()
    }
  },
  {
    id: 'h2',
    title: 'Título 2',
    description: 'Cabeçalho intermediário.',
    keywords: ['h2', 'subtitulo', 'heading'],
    icon: Heading2,
    apply: (editor) => {
      editor.chain().focus().setNode('heading', { level: 2 }).run()
    }
  },
  {
    id: 'h3',
    title: 'Título 3',
    description: 'Cabeçalho menor.',
    keywords: ['h3', 'heading'],
    icon: Heading3,
    apply: (editor) => {
      editor.chain().focus().setNode('heading', { level: 3 }).run()
    }
  },
  {
    id: 'bulletList',
    title: 'Lista com marcadores',
    description: 'Lista não ordenada.',
    keywords: ['lista', 'bullet', 'ul'],
    icon: List,
    apply: (editor) => {
      editor.chain().focus().toggleBulletList().run()
    }
  },
  {
    id: 'orderedList',
    title: 'Lista numerada',
    description: 'Lista com números.',
    keywords: ['lista', 'numero', 'ordered', 'ol'],
    icon: ListOrdered,
    apply: (editor) => {
      editor.chain().focus().toggleOrderedList().run()
    }
  },
  {
    id: 'taskList',
    title: 'Lista de tarefas',
    description: 'Checklist com itens marcáveis.',
    keywords: ['tarefa', 'check', 'todo', 'task'],
    icon: ListChecks,
    apply: (editor) => {
      editor.chain().focus().toggleTaskList().run()
    }
  },
  {
    id: 'blockquote',
    title: 'Citação',
    description: 'Bloco de citação destacado.',
    keywords: ['citacao', 'quote', 'blockquote'],
    icon: Quote,
    apply: (editor) => {
      editor.chain().focus().toggleBlockquote().run()
    }
  },
  {
    id: 'codeBlock',
    title: 'Código',
    description: 'Bloco de código com destaque de sintaxe.',
    keywords: ['codigo', 'code', 'bloco'],
    icon: Code2,
    apply: (editor) => {
      editor.chain().focus().toggleCodeBlock().run()
    }
  },
  {
    id: 'hr',
    title: 'Linha horizontal',
    description: 'Inserir separador horizontal.',
    keywords: ['hr', 'divisor', 'separador', 'linha'],
    icon: Minus,
    apply: (editor) => {
      editor.chain().focus().setHorizontalRule().run()
    }
  },
  {
    id: 'image-local',
    title: 'Imagem local',
    description: 'Escolher imagem do disco e incorporá-la.',
    keywords: ['image', 'imagem', 'figura', 'foto', 'local', 'arquivo'],
    icon: ImageIcon,
    apply: async (editor) => {
      try {
        const res = await window.prd.file.pickImage()
        if (res?.url) {
          editor.chain().focus().insertContent(`![](${res.url})`).run()
        }
      } catch (err) {
        console.error('Falha ao escolher imagem', err)
      }
    }
  },
  {
    id: 'image-url',
    title: 'Imagem por URL',
    description: 'Inserir imagem a partir de URL pública.',
    keywords: ['image', 'imagem', 'url', 'link'],
    icon: ImageIcon,
    apply: (editor) => {
      const url = window.prompt('URL da imagem:')
      if (url && url.trim()) {
        editor.chain().focus().insertContent(`![](${url.trim()})`).run()
      }
    }
  },
  {
    id: 'ai-continue',
    title: 'IA: continuar parágrafo',
    description: 'Pede à IA para continuar a escrever a partir daqui.',
    keywords: ['ia', 'ai', 'gpt', 'continue', 'continuar'],
    icon: Sparkles,
    apply: async (editor) => {
      const text = (editor.storage.markdown as { getMarkdown?: () => string } | undefined)?.getMarkdown?.() ?? ''
      const prompt = `Continue o documento abaixo em markdown, mantendo o estilo. Responda somente com a continuação, sem repetir o que já existe.\n\n---\n${text}\n---`
      const res = await window.prd.ai.complete({ prompt })
      if (res.ok && res.text) {
        editor.chain().focus().insertContent(res.text).run()
      } else if (res.error) {
        window.alert(res.error)
      }
    }
  }
]
