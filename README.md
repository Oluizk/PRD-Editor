<div align="center">

# PRD Editor

**Editor Markdown leve, multi-aba, com WYSIWYG e modo segundo-plano.**

[![Electron](https://img.shields.io/badge/Electron-33-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![Vue 3](https://img.shields.io/badge/Vue-3-4FC08D?logo=vue.js&logoColor=white)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)

</div>

---

## ✨ Visão Geral

**PRD Editor** é um editor de Markdown rápido, com sensação de bloco de notas e poder de Notion. Pensado pra escrita técnica do dia a dia — PRDs, RFCs, anotações, runbooks — sem depender de nuvem nem de backend. Tudo fica em `.md` na sua máquina.

| Visual (WYSIWYG, TipTap) | Markdown puro |
| --- | --- |
| Edição estilo Notion, menu `/` para inserir blocos | Texto raw com números de linha opcionais |
| Atalhos consistentes (Ctrl+S, Ctrl+E etc.) | Round-trip preservando seu Markdown |

## 🚀 Recursos

- **Dois modos** de edição (Visual TipTap / Markdown raw) alternáveis por aba.
- **Multi-aba** com:
  - Reordenar arrastando
  - Fixar (pin) via botão direito — abas fixas ficam à esquerda e nunca são fechadas em "fechar outras / todas"
  - Renomear, fechar outras, fechar todas
  - **Sessão persistente**: ao reabrir, recupera as últimas abas e o conteúdo não salvo
- **Exportar** para `.md`, `.html`, `.txt` e **`.pdf`** (renderizado com a engine do Chromium).
- **Tema** claro / escuro / sistema.
- **Idiomas**: Português (Brasil), Inglês (US), Espanhol — alternar pelo menu Configurações.
- **Primeira linha como título**: novas abas começam com `# Título` quando habilitado.
- **Modo segundo plano** (opcional): app continua na bandeja do sistema, com **hotkey global** configurável (padrão `Alt+N`).
- **Iniciar com o Windows** (opcional, só ativável quando o modo segundo plano estiver ligado).
- **Associação de arquivos** `.md` / `.markdown` no instalador; clique duplo abre na mesma instância.
- **Frameless window** com controles próprios (minimizar / maximizar / fechar).

## 📥 Instalação

Baixe o instalador (NSIS) ou a versão portable em [Releases](../../releases).

> Suporte oficial: **Windows 10 / 11**. Linux e macOS funcionam a partir do código-fonte (ver abaixo).

## 🛠️ Rodando o código

```bash
git clone https://github.com/<seu-usuario>/PDREditor.git
cd PDREditor
npm install
npm run dev       # modo desenvolvimento
npm run build     # gera instalador em release/
npm run build:dir # gera apenas a pasta unpacked (sem instalador)
```

## ⌨️ Atalhos

| Ação | Atalho |
| --- | --- |
| Nova aba | `Ctrl+T` |
| Fechar aba | `Ctrl+W` |
| Abrir arquivo | `Ctrl+O` |
| Salvar | `Ctrl+S` |
| Salvar como | `Ctrl+Shift+S` |
| Exportar | `Ctrl+Shift+E` |
| Renomear aba | `F2` |
| Modo Visual | `Ctrl+E` |
| Modo Markdown | `Ctrl+M` |
| Próxima / anterior aba | `Ctrl+Tab` / `Ctrl+Shift+Tab` |
| Zoom de fonte | `Ctrl++` / `Ctrl+-` / `Ctrl+0` |
| Menu de blocos (modo Visual) | `/` |
| Hotkey global (segundo plano) | `Alt+N` (configurável) |

## 🧱 Pilha técnica

- **Electron 33** — janela frameless, IPC para arquivos, bandeja, hotkey global
- **Vite 6 + Vue 3 + TypeScript**
- **TipTap 2** + `tiptap-markdown` (round-trip Markdown ↔ documento)
- **Pinia** — estado de abas e configurações
- **marked** — render server-side para HTML/PDF
- **electron-builder** — instalador NSIS + portable

## 📁 Estrutura

```
electron/         processo principal e preload (CJS via .cjs)
src/
  components/     TitleBar, EditorHost, StatusBar, SettingsMenu, TabContextMenu
    editor/       RichEditor (TipTap), MarkdownEditor (textarea), SlashMenu
  composables/    ações de arquivo
  i18n/           dicionários e helper de tradução
  stores/         pinia (tabs, settings)
  styles/         tema Windows 11
```

## 🤝 Contribuindo

PRs são bem-vindos! Para mudanças maiores, abra uma issue primeiro descrevendo a proposta.

1. Fork o projeto
2. Crie sua branch (`git checkout -b feat/minha-feature`)
3. Commit (`git commit -m "feat: minha feature"`)
4. Push (`git push origin feat/minha-feature`)
5. Abra um Pull Request

## 📝 Licença

XD

---

<div align="center">
Feito com ❤️ em Vue + Electron.
</div>
