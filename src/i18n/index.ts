import { computed, ref, watch } from 'vue'

export type Locale = 'pt-BR' | 'en-US' | 'es-ES'

type Dict = Record<string, string>

const messages: Record<Locale, Dict> = {
  'pt-BR': {
    'app.untitled': 'Sem título',
    'app.defaultHeading': 'Título',
    'menu.new': 'Novo',
    'menu.open': 'Abrir...',
    'menu.save': 'Salvar',
    'menu.saveAs': 'Salvar como...',
    'menu.export': 'Exportar...',
    'menu.rename': 'Renomear aba...',
    'menu.theme': 'Tema',
    'menu.theme.system': 'Sistema',
    'menu.theme.light': 'Claro',
    'menu.theme.dark': 'Escuro',
    'menu.language': 'Idioma',
    'menu.firstLineTitle': 'Primeira linha como título',
    'menu.wordWrap': 'Quebra de linha',
    'menu.lineNumbers': 'Números de linha (Markdown)',
    'menu.sidebar': 'Árvore de arquivos',
    'menu.formatOnSave': 'Formatar ao salvar (Code)',
    'menu.section.file': 'Arquivo',
    'menu.section.appearance': 'Aparência',
    'menu.section.editor': 'Editor',
    'menu.section.system': 'Sistema',
    'menu.checkUpdate': 'Buscar atualização',
    'menu.preferences': 'Preferências',
    'menu.backgroundMode': 'Executar em segundo plano',
    'menu.autoLaunch': 'Iniciar com o Windows',
    'menu.hotkey': 'Atalho global',
    'menu.about': 'Sobre',
    'tab.new': 'Nova aba',
    'tab.close': 'Fechar aba',
    'tab.pin': 'Fixar aba',
    'tab.unpin': 'Desafixar aba',
    'tab.rename': 'Renomear',
    'tab.closeOthers': 'Fechar outras',
    'tab.closeAll': 'Fechar todas',
    'tab.openWith': 'Abrir com...',
    'menu.ai': 'Assistente IA...',
    'menu.aiSettings': 'Configurar IA...',
    'ai.title': 'Assistente IA',
    'ai.endpoint': 'Endpoint',
    'ai.apiKey': 'Chave de API',
    'ai.model': 'Modelo',
    'ai.prompt': 'Pergunta ou instrução',
    'ai.run': 'Gerar',
    'ai.insert': 'Inserir no documento',
    'ai.close': 'Fechar',
    'ai.thinking': 'Gerando...',
    'ai.error': 'Falha: {err}',
    'ai.save': 'Salvar',
    'status.branch': 'Branch',
    'window.minimize': 'Minimizar',
    'window.maximize': 'Maximizar',
    'window.restore': 'Restaurar',
    'window.close': 'Fechar',
    'editor.mode.rich': 'Visual',
    'editor.mode.markdown': 'Markdown',
    'editor.mode.code': 'Code',
    'status.lines': 'Lin',
    'status.words': 'Pal',
    'status.chars': 'Car',
    'dialog.save.title': 'PRD Editor',
    'dialog.save.message': 'Deseja salvar as alterações em "{name}"?',
    'dialog.save.detail': 'Se você não salvar, suas alterações serão perdidas.',
    'dialog.save.save': 'Salvar',
    'dialog.save.discard': 'Não salvar',
    'dialog.save.cancel': 'Cancelar',
    'error.save': 'Não foi possível salvar:\n{err}',
    'error.export': 'Não foi possível exportar:\n{err}',
    'error.rename': 'Não foi possível renomear:\n{err}'
  },
  'en-US': {
    'app.untitled': 'Untitled',
    'app.defaultHeading': 'Title',
    'menu.new': 'New',
    'menu.open': 'Open...',
    'menu.save': 'Save',
    'menu.saveAs': 'Save as...',
    'menu.export': 'Export...',
    'menu.rename': 'Rename tab...',
    'menu.theme': 'Theme',
    'menu.theme.system': 'System',
    'menu.theme.light': 'Light',
    'menu.theme.dark': 'Dark',
    'menu.language': 'Language',
    'menu.firstLineTitle': 'First line as title',
    'menu.wordWrap': 'Word wrap',
    'menu.lineNumbers': 'Line numbers (Markdown)',
    'menu.sidebar': 'File tree',
    'menu.formatOnSave': 'Format on save (Code)',
    'menu.section.file': 'File',
    'menu.section.appearance': 'Appearance',
    'menu.section.editor': 'Editor',
    'menu.section.system': 'System',
    'menu.checkUpdate': 'Check for updates',
    'menu.preferences': 'Preferences',
    'menu.backgroundMode': 'Run in background',
    'menu.autoLaunch': 'Launch at Windows startup',
    'menu.hotkey': 'Global hotkey',
    'menu.about': 'About',
    'tab.new': 'New tab',
    'tab.close': 'Close tab',
    'tab.pin': 'Pin tab',
    'tab.unpin': 'Unpin tab',
    'tab.rename': 'Rename',
    'tab.closeOthers': 'Close others',
    'tab.closeAll': 'Close all',
    'tab.openWith': 'Open with...',
    'menu.ai': 'AI Assistant...',
    'menu.aiSettings': 'Configure AI...',
    'ai.title': 'AI Assistant',
    'ai.endpoint': 'Endpoint',
    'ai.apiKey': 'API key',
    'ai.model': 'Model',
    'ai.prompt': 'Prompt',
    'ai.run': 'Generate',
    'ai.insert': 'Insert into document',
    'ai.close': 'Close',
    'ai.thinking': 'Generating...',
    'ai.error': 'Error: {err}',
    'ai.save': 'Save',
    'status.branch': 'Branch',
    'window.minimize': 'Minimize',
    'window.maximize': 'Maximize',
    'window.restore': 'Restore',
    'window.close': 'Close',
    'editor.mode.rich': 'Visual',
    'editor.mode.markdown': 'Markdown',
    'editor.mode.code': 'Code',
    'status.lines': 'Ln',
    'status.words': 'Wd',
    'status.chars': 'Ch',
    'dialog.save.title': 'PRD Editor',
    'dialog.save.message': 'Do you want to save changes to "{name}"?',
    'dialog.save.detail': 'If you don\'t save, your changes will be lost.',
    'dialog.save.save': 'Save',
    'dialog.save.discard': 'Don\'t save',
    'dialog.save.cancel': 'Cancel',
    'error.save': 'Could not save:\n{err}',
    'error.export': 'Could not export:\n{err}',
    'error.rename': 'Could not rename:\n{err}'
  },
  'es-ES': {
    'app.untitled': 'Sin título',
    'app.defaultHeading': 'Título',
    'menu.new': 'Nuevo',
    'menu.open': 'Abrir...',
    'menu.save': 'Guardar',
    'menu.saveAs': 'Guardar como...',
    'menu.export': 'Exportar...',
    'menu.rename': 'Renombrar pestaña...',
    'menu.theme': 'Tema',
    'menu.theme.system': 'Sistema',
    'menu.theme.light': 'Claro',
    'menu.theme.dark': 'Oscuro',
    'menu.language': 'Idioma',
    'menu.firstLineTitle': 'Primera línea como título',
    'menu.wordWrap': 'Ajuste de línea',
    'menu.lineNumbers': 'Números de línea (Markdown)',
    'menu.sidebar': 'Árbol de archivos',
    'menu.formatOnSave': 'Formatear al guardar (Code)',
    'menu.section.file': 'Archivo',
    'menu.section.appearance': 'Apariencia',
    'menu.section.editor': 'Editor',
    'menu.section.system': 'Sistema',
    'menu.checkUpdate': 'Buscar actualización',
    'menu.preferences': 'Preferencias',
    'menu.backgroundMode': 'Ejecutar en segundo plano',
    'menu.autoLaunch': 'Iniciar con Windows',
    'menu.hotkey': 'Atajo global',
    'menu.about': 'Acerca de',
    'tab.new': 'Nueva pestaña',
    'tab.close': 'Cerrar pestaña',
    'tab.pin': 'Fijar pestaña',
    'tab.unpin': 'Desfijar pestaña',
    'tab.rename': 'Renombrar',
    'tab.closeOthers': 'Cerrar otras',
    'tab.closeAll': 'Cerrar todas',
    'tab.openWith': 'Abrir con...',
    'menu.ai': 'Asistente IA...',
    'menu.aiSettings': 'Configurar IA...',
    'ai.title': 'Asistente IA',
    'ai.endpoint': 'Endpoint',
    'ai.apiKey': 'Clave API',
    'ai.model': 'Modelo',
    'ai.prompt': 'Pregunta o instrucción',
    'ai.run': 'Generar',
    'ai.insert': 'Insertar en el documento',
    'ai.close': 'Cerrar',
    'ai.thinking': 'Generando...',
    'ai.error': 'Error: {err}',
    'ai.save': 'Guardar',
    'status.branch': 'Rama',
    'window.minimize': 'Minimizar',
    'window.maximize': 'Maximizar',
    'window.restore': 'Restaurar',
    'window.close': 'Cerrar',
    'editor.mode.rich': 'Visual',
    'editor.mode.markdown': 'Markdown',
    'editor.mode.code': 'Code',
    'status.lines': 'Ln',
    'status.words': 'Pal',
    'status.chars': 'Car',
    'dialog.save.title': 'PRD Editor',
    'dialog.save.message': '¿Guardar los cambios en "{name}"?',
    'dialog.save.detail': 'Si no guarda, sus cambios se perderán.',
    'dialog.save.save': 'Guardar',
    'dialog.save.discard': 'No guardar',
    'dialog.save.cancel': 'Cancelar',
    'error.save': 'No se pudo guardar:\n{err}',
    'error.export': 'No se pudo exportar:\n{err}',
    'error.rename': 'No se pudo renombrar:\n{err}'
  }
}

const STORAGE_KEY = 'prdeditor:locale'

function detectInitialLocale(): Locale {
  if (typeof window === 'undefined') return 'pt-BR'
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'pt-BR' || saved === 'en-US' || saved === 'es-ES') return saved
  } catch {
    /* ignore */
  }
  const nav = (navigator.language || '').toLowerCase()
  if (nav.startsWith('en')) return 'en-US'
  if (nav.startsWith('es')) return 'es-ES'
  return 'pt-BR'
}

const locale = ref<Locale>(detectInitialLocale())

watch(locale, (value) => {
  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch {
    /* ignore */
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = value
  }
})

if (typeof document !== 'undefined') {
  document.documentElement.lang = locale.value
}

export const availableLocales: Array<{ value: Locale; label: string }> = [
  { value: 'pt-BR', label: 'Português (Brasil)' },
  { value: 'en-US', label: 'English (US)' },
  { value: 'es-ES', label: 'Español' }
]

export function setLocale(value: Locale) {
  locale.value = value
}

export function useI18n() {
  const t = (key: string, vars?: Record<string, string | number>): string => {
    const dict = messages[locale.value] ?? messages['pt-BR']
    let str = dict[key] ?? messages['pt-BR'][key] ?? key
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v))
      }
    }
    return str
  }
  return {
    t,
    locale: computed(() => locale.value),
    setLocale
  }
}
