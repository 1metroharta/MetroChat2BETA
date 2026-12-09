export type Theme = {
  mode: 'light' | 'dark'
  accent: string
  accent2: string
  glass: boolean
  bubbles: string
}

export const ACCENTS: { key: string; name: string; a: string; b: string }[] = [
  { key: 'green', name: 'Зелёно-голубой', a: '#10b981', b: '#0ea5e9' },
  { key: 'violet', name: 'Фиолетовый', a: '#7c5cff', b: '#b06cff' },
  { key: 'sunset', name: 'Закат', a: '#f43f5e', b: '#f59e0b' },
  { key: 'ocean', name: 'Океан', a: '#0ea5e9', b: '#22d3ee' },
  { key: 'lime', name: 'Лайм', a: '#84cc16', b: '#14b8a6' },
  { key: 'berry', name: 'Ягода', a: '#ec4899', b: '#8b5cf6' },
  { key: 'graphite', name: 'Графит', a: '#64748b', b: '#334155' },
  { key: 'gold', name: 'Золото', a: '#d97706', b: '#facc15' },
]

export const DEFAULT_THEME: Theme = {
  mode: 'light',
  accent: '#10b981',
  accent2: '#0ea5e9',
  glass: false,
  bubbles: 'soft',
}

export function applyTheme(t: Partial<Theme> | null | undefined) {
  const theme = { ...DEFAULT_THEME, ...(t || {}) }
  const root = document.documentElement
  root.dataset.theme = theme.mode
  root.dataset.glass = theme.glass ? 'on' : 'off'
  root.style.setProperty('--accent', theme.accent)
  root.style.setProperty('--accent-2', theme.accent2)
  root.style.setProperty('--accent-soft', hexA(theme.accent, 0.12))
  root.style.setProperty('--accent-gradient', `linear-gradient(135deg, ${theme.accent}, ${theme.accent2})`)
  return theme
}

export function hexA(hex: string, alpha: number) {
  const h = hex.replace('#', '')
  const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const r = parseInt(n.slice(0, 2), 16)
  const g = parseInt(n.slice(2, 4), 16)
  const b = parseInt(n.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}
