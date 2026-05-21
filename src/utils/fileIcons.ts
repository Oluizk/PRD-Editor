export interface FileIconSpec {
  glyph: string
  color: string
}

const SPECIAL_NAMES: Record<string, FileIconSpec> = {
  'package.json': { glyph: 'pkg', color: '#cb3837' },
  'package-lock.json': { glyph: 'lock', color: '#cb3837' },
  'tsconfig.json': { glyph: 'TS', color: '#3178c6' },
  'tsconfig.node.json': { glyph: 'TS', color: '#3178c6' },
  'vite.config.ts': { glyph: 'V', color: '#646cff' },
  'vite.config.js': { glyph: 'V', color: '#646cff' },
  'readme.md': { glyph: 'MD', color: '#0066cc' },
  'license': { glyph: '©', color: '#bbbbbb' },
  '.gitignore': { glyph: 'git', color: '#f1502f' },
  '.editorconfig': { glyph: 'EC', color: '#888' },
  '.env': { glyph: 'env', color: '#ecd53f' },
  'dockerfile': { glyph: '🐳', color: '#2496ed' },
  'makefile': { glyph: 'mk', color: '#888' }
}

const EXT_ICONS: Record<string, FileIconSpec> = {
  vue: { glyph: 'V', color: '#41b883' },
  ts: { glyph: 'TS', color: '#3178c6' },
  tsx: { glyph: 'TX', color: '#3178c6' },
  js: { glyph: 'JS', color: '#f7df1e' },
  jsx: { glyph: 'JX', color: '#61dafb' },
  mjs: { glyph: 'JS', color: '#f7df1e' },
  cjs: { glyph: 'JS', color: '#f7df1e' },
  json: { glyph: '{}', color: '#f5a623' },
  md: { glyph: 'MD', color: '#519aba' },
  markdown: { glyph: 'MD', color: '#519aba' },
  txt: { glyph: 'TXT', color: '#9a9a9a' },
  html: { glyph: '<>', color: '#e34c26' },
  htm: { glyph: '<>', color: '#e34c26' },
  css: { glyph: 'CSS', color: '#1572b6' },
  scss: { glyph: 'SCSS', color: '#c6538c' },
  sass: { glyph: 'SCSS', color: '#c6538c' },
  less: { glyph: 'LESS', color: '#1d365d' },
  py: { glyph: 'PY', color: '#3776ab' },
  rb: { glyph: 'RB', color: '#cc342d' },
  rs: { glyph: 'RS', color: '#dea584' },
  go: { glyph: 'GO', color: '#00add8' },
  java: { glyph: 'JV', color: '#e76f00' },
  kt: { glyph: 'KT', color: '#7f52ff' },
  cs: { glyph: 'C#', color: '#239120' },
  cpp: { glyph: 'C++', color: '#00599c' },
  c: { glyph: 'C', color: '#00599c' },
  h: { glyph: 'H', color: '#00599c' },
  hpp: { glyph: 'H', color: '#00599c' },
  php: { glyph: 'PHP', color: '#777bb4' },
  sh: { glyph: '$_', color: '#4eaa25' },
  bash: { glyph: '$_', color: '#4eaa25' },
  zsh: { glyph: '$_', color: '#4eaa25' },
  ps1: { glyph: 'PS', color: '#012456' },
  yml: { glyph: 'YML', color: '#cb171e' },
  yaml: { glyph: 'YML', color: '#cb171e' },
  toml: { glyph: 'T', color: '#9c4221' },
  xml: { glyph: 'XML', color: '#0060ac' },
  svg: { glyph: 'SVG', color: '#ffb13b' },
  png: { glyph: 'IMG', color: '#a074c4' },
  jpg: { glyph: 'IMG', color: '#a074c4' },
  jpeg: { glyph: 'IMG', color: '#a074c4' },
  gif: { glyph: 'IMG', color: '#a074c4' },
  webp: { glyph: 'IMG', color: '#a074c4' },
  bmp: { glyph: 'IMG', color: '#a074c4' },
  ico: { glyph: 'ICO', color: '#a074c4' },
  pdf: { glyph: 'PDF', color: '#e94234' },
  zip: { glyph: 'ZIP', color: '#b8860b' },
  rar: { glyph: 'ZIP', color: '#b8860b' },
  '7z': { glyph: '7Z', color: '#b8860b' },
  tar: { glyph: 'TAR', color: '#b8860b' },
  gz: { glyph: 'GZ', color: '#b8860b' },
  exe: { glyph: 'EXE', color: '#666' },
  dll: { glyph: 'DLL', color: '#666' },
  sql: { glyph: 'SQL', color: '#cc6600' },
  db: { glyph: 'DB', color: '#cc6600' },
  csv: { glyph: 'CSV', color: '#217346' },
  xlsx: { glyph: 'XLS', color: '#217346' },
  xls: { glyph: 'XLS', color: '#217346' },
  docx: { glyph: 'DOC', color: '#2b579a' },
  doc: { glyph: 'DOC', color: '#2b579a' },
  pptx: { glyph: 'PPT', color: '#d24726' },
  ppt: { glyph: 'PPT', color: '#d24726' }
}

const DEFAULT_FILE: FileIconSpec = { glyph: '·', color: '#888' }

export function iconForFile(name: string): FileIconSpec {
  const lower = name.toLowerCase()
  const special = SPECIAL_NAMES[lower]
  if (special) return special
  const dot = lower.lastIndexOf('.')
  if (dot === -1) return DEFAULT_FILE
  const ext = lower.slice(dot + 1)
  return EXT_ICONS[ext] ?? DEFAULT_FILE
}
