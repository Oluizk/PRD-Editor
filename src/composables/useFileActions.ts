import { useTabsStore, type Tab } from '@/stores/tabs'
import { useI18n } from '@/i18n'

function sanitizeBaseName(name: string): string {
  const trimmed = name.trim().replace(/[\\/:*?"<>|]/g, '_')
  return trimmed || 'sem-titulo'
}

export function useFileActions() {
  const tabs = useTabsStore()
  const { t } = useI18n()

  async function openDialog() {
    const files = await window.prd.file.openDialog()
    if (!files) return
    for (const f of files) tabs.openFile(f.path, f.content)
  }

  async function openPath(filePath: string) {
    try {
      const file = await window.prd.file.read(filePath)
      tabs.openFile(file.path, file.content)
    } catch (err) {
      console.error('Falha ao abrir arquivo', filePath, err)
    }
  }

  async function save(tab: Tab): Promise<boolean> {
    try {
      if (!tab.filePath) return await saveAs(tab)
      await window.prd.file.save({ path: tab.filePath, content: tab.content })
      tabs.markSaved(tab.id, tab.filePath, tab.content)
      return true
    } catch (err) {
      console.error('Falha ao salvar', err)
      window.alert(t('error.save', { err: (err as Error).message }))
      return false
    }
  }

  async function saveAs(tab: Tab): Promise<boolean> {
    try {
      const defaultName = tab.filePath
        ? tab.filePath.split(/[\\/]/).pop() || 'sem-titulo.md'
        : `${sanitizeBaseName(tab.title)}.md`
      const result = await window.prd.file.saveAs({ content: tab.content, defaultName })
      if (!result) return false
      tabs.markSaved(tab.id, result.path, tab.content)
      return true
    } catch (err) {
      console.error('Falha ao salvar como', err)
      window.alert(t('error.save', { err: (err as Error).message }))
      return false
    }
  }

  async function exportAs(tab: Tab): Promise<boolean> {
    try {
      const defaultName = `${sanitizeBaseName(tab.title)}.md`
      const result = await window.prd.exporter.save({ content: tab.content, defaultName })
      return !!result
    } catch (err) {
      console.error('Falha ao exportar', err)
      window.alert(t('error.export', { err: (err as Error).message }))
      return false
    }
  }

  async function renameFile(tab: Tab, newName: string): Promise<boolean> {
    const trimmed = newName.trim()
    if (!trimmed) return false
    if (!tab.filePath) {
      tabs.renameTab(tab.id, trimmed)
      return true
    }
    try {
      const result = await window.prd.file.rename({ oldPath: tab.filePath, newName: trimmed })
      tabs.setFilePath(tab.id, result.path)
      return true
    } catch (err) {
      console.error('Falha ao renomear', err)
      window.alert(t('error.rename', { err: (err as Error).message }))
      return false
    }
  }

  async function closeTab(tab: Tab): Promise<void> {
    if (tabs.isDirty(tab)) {
      const choice = await window.prd.file.confirmCloseUnsaved(tab.title)
      if (choice === 'cancel') return
      if (choice === 'save') {
        const ok = await save(tab)
        if (!ok) return
      }
    }
    tabs.removeTab(tab.id)
  }

  return { openDialog, openPath, save, saveAs, exportAs, renameFile, closeTab }
}
