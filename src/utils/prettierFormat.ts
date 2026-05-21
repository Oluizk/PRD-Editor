import type { LanguageId } from './cmLanguages'

interface FormatResult {
  ok: boolean
  output: string
  error?: string
}

type LoadedPlugins = Record<string, unknown>

let prettierPromise: Promise<typeof import('prettier/standalone')> | null = null
const pluginCache: LoadedPlugins = {}

function loadPrettier() {
  if (!prettierPromise) {
    prettierPromise = import('prettier/standalone')
  }
  return prettierPromise
}

async function getPlugin(name: string): Promise<unknown> {
  if (pluginCache[name]) return pluginCache[name]
  let mod: unknown
  switch (name) {
    case 'babel':
      mod = await import('prettier/plugins/babel')
      break
    case 'estree':
      mod = await import('prettier/plugins/estree')
      break
    case 'typescript':
      mod = await import('prettier/plugins/typescript')
      break
    case 'markdown':
      mod = await import('prettier/plugins/markdown')
      break
    case 'html':
      mod = await import('prettier/plugins/html')
      break
    case 'postcss':
      mod = await import('prettier/plugins/postcss')
      break
    case 'yaml':
      mod = await import('prettier/plugins/yaml')
      break
    default:
      throw new Error(`Plugin Prettier desconhecido: ${name}`)
  }
  pluginCache[name] = mod
  return mod
}

interface ParserMapping {
  parser: string
  plugins: string[]
}

const PARSERS: Partial<Record<LanguageId, ParserMapping>> = {
  javascript: { parser: 'babel', plugins: ['babel', 'estree'] },
  jsx: { parser: 'babel', plugins: ['babel', 'estree'] },
  typescript: { parser: 'typescript', plugins: ['typescript', 'estree'] },
  tsx: { parser: 'typescript', plugins: ['typescript', 'estree'] },
  json: { parser: 'json', plugins: ['babel', 'estree'] },
  markdown: { parser: 'markdown', plugins: ['markdown'] },
  html: { parser: 'html', plugins: ['html'] },
  vue: { parser: 'vue', plugins: ['html'] },
  css: { parser: 'css', plugins: ['postcss'] },
  scss: { parser: 'scss', plugins: ['postcss'] },
  yaml: { parser: 'yaml', plugins: ['yaml'] }
}

export function isFormattable(lang: LanguageId): boolean {
  return lang in PARSERS
}

export async function formatCode(source: string, lang: LanguageId): Promise<FormatResult> {
  const mapping = PARSERS[lang]
  if (!mapping) {
    return { ok: false, output: source, error: `Formatador não disponível para "${lang}".` }
  }
  try {
    const prettier = await loadPrettier()
    const plugins = await Promise.all(mapping.plugins.map(getPlugin))
    const output = await prettier.format(source, {
      parser: mapping.parser,
      plugins: plugins as unknown[] as never,
      printWidth: 100,
      tabWidth: 2,
      useTabs: false,
      semi: true,
      singleQuote: true,
      trailingComma: 'none'
    })
    return { ok: true, output }
  } catch (err) {
    return { ok: false, output: source, error: (err as Error).message }
  }
}
