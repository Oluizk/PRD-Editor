import type { LanguageSupport } from '@codemirror/language'
import { javascript } from '@codemirror/lang-javascript'
import { json } from '@codemirror/lang-json'
import { markdown } from '@codemirror/lang-markdown'
import { html } from '@codemirror/lang-html'
import { css } from '@codemirror/lang-css'
import { vue } from '@codemirror/lang-vue'
import { python } from '@codemirror/lang-python'
import { xml } from '@codemirror/lang-xml'
import { sql } from '@codemirror/lang-sql'
import { yaml } from '@codemirror/lang-yaml'

export type LanguageId =
  | 'plain'
  | 'javascript'
  | 'typescript'
  | 'jsx'
  | 'tsx'
  | 'json'
  | 'markdown'
  | 'html'
  | 'css'
  | 'scss'
  | 'vue'
  | 'python'
  | 'xml'
  | 'sql'
  | 'yaml'
  | 'csharp'
  | 'java'
  | 'go'
  | 'rust'
  | 'cpp'
  | 'shell'
  | 'powershell'
  | 'ini'

const EXT_MAP: Record<string, LanguageId> = {
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  jsx: 'jsx',
  ts: 'typescript',
  tsx: 'tsx',
  json: 'json',
  jsonc: 'json',
  md: 'markdown',
  markdown: 'markdown',
  mdown: 'markdown',
  html: 'html',
  htm: 'html',
  vue: 'vue',
  svelte: 'html',
  css: 'css',
  scss: 'scss',
  sass: 'scss',
  less: 'css',
  xml: 'xml',
  svg: 'xml',
  py: 'python',
  pyw: 'python',
  sql: 'sql',
  yml: 'yaml',
  yaml: 'yaml',
  cs: 'csharp',
  java: 'java',
  go: 'go',
  rs: 'rust',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  c: 'cpp',
  h: 'cpp',
  hpp: 'cpp',
  sh: 'shell',
  bash: 'shell',
  zsh: 'shell',
  ps1: 'powershell',
  psm1: 'powershell',
  ini: 'ini',
  toml: 'ini',
  cfg: 'ini',
  conf: 'ini',
  env: 'ini'
}

export function detectLanguageFromPath(filePath: string | null | undefined): LanguageId {
  if (!filePath) return 'markdown'
  const base = filePath.split(/[\\/]/).pop() ?? ''
  if (/^dockerfile$/i.test(base)) return 'shell'
  if (/^makefile$/i.test(base)) return 'shell'
  const dot = base.lastIndexOf('.')
  if (dot === -1) return 'plain'
  const ext = base.slice(dot + 1).toLowerCase()
  return EXT_MAP[ext] ?? 'plain'
}

export function cmLanguageFor(lang: LanguageId): LanguageSupport | null {
  switch (lang) {
    case 'javascript':
      return javascript()
    case 'typescript':
      return javascript({ typescript: true })
    case 'jsx':
      return javascript({ jsx: true })
    case 'tsx':
      return javascript({ jsx: true, typescript: true })
    case 'json':
      return json()
    case 'markdown':
      return markdown()
    case 'html':
      return html({ matchClosingTags: true, autoCloseTags: true })
    case 'css':
    case 'scss':
      return css()
    case 'vue':
      return vue()
    case 'python':
      return python()
    case 'xml':
      return xml()
    case 'sql':
      return sql()
    case 'yaml':
      return yaml()
    default:
      return null
  }
}

export const SUPPORTED_LANGUAGES: Array<{ id: LanguageId; label: string }> = [
  { id: 'plain', label: 'Texto puro' },
  { id: 'markdown', label: 'Markdown' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'typescript', label: 'TypeScript' },
  { id: 'jsx', label: 'JSX' },
  { id: 'tsx', label: 'TSX' },
  { id: 'json', label: 'JSON' },
  { id: 'html', label: 'HTML' },
  { id: 'css', label: 'CSS' },
  { id: 'scss', label: 'SCSS' },
  { id: 'vue', label: 'Vue' },
  { id: 'python', label: 'Python' },
  { id: 'xml', label: 'XML' },
  { id: 'sql', label: 'SQL' },
  { id: 'yaml', label: 'YAML' },
  { id: 'csharp', label: 'C#' },
  { id: 'java', label: 'Java' },
  { id: 'go', label: 'Go' },
  { id: 'rust', label: 'Rust' },
  { id: 'cpp', label: 'C/C++' },
  { id: 'shell', label: 'Shell' },
  { id: 'powershell', label: 'PowerShell' },
  { id: 'ini', label: 'INI / TOML' }
]
