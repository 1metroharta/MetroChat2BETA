import React from 'react'
import { cx, initials, colorFromId } from './lib'

const paths: Record<string, React.ReactNode> = {
  pencil: <path d="M3 17.25V21h3.75L17.8 9.94l-3.74-3.75L3 17.25zM20.7 7.04a1 1 0 0 0 0-1.41l-2.33-2.34a1 1 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M16.5 16.5 21 21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  back: <path d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z" />,
  close: <path d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7 2.9 18.3 9.2 12 2.9 5.7 4.3 4.3l6.3 6.3 6.3-6.3z" />,
  send: <path d="M3 20.5 21 12 3 3.5 3 10l12 2-12 2z" />,
  plus: <path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z" />,
  users: <path d="M16 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm-8 1a3.5 3.5 0 1 0-3.5-3.5A3.5 3.5 0 0 0 8 12zm0 2c-2.7 0-6 1.3-6 3.5V20h8v-2.5a4.5 4.5 0 0 1 1.1-3A11 11 0 0 0 8 14zm8-1c-3 0-8 1.5-8 4.5V20h16v-2.5c0-3-5-4.5-8-4.5z" />,
  megaphone: <path d="M20 4v16l-7-4H7l-1 4H3l2-6V7h8l7-3z" />,
  bot: <path d="M12 2a2 2 0 0 1 1 3.7V7h3a4 4 0 0 1 4 4v1h1a1 1 0 0 1 0 2h-1v3a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-3H3a1 1 0 0 1 0-2h1v-1a4 4 0 0 1 4-4h3V5.7A2 2 0 0 1 12 2zM9 12a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm6 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z" />,
  settings: <path d="M19.4 13a7.8 7.8 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.7 7.7 0 0 0-1.7-1L15 3H9l-.3 2.6a7.7 7.7 0 0 0-1.7 1l-2.4-1-2 3.4L4.6 11a7.8 7.8 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.7 7.7 0 0 0 1.7 1L9 21h6l.3-2.6a7.7 7.7 0 0 0 1.7-1l2.4 1 2-3.4zM12 15.5A3.5 3.5 0 1 1 15.5 12 3.5 3.5 0 0 1 12 15.5z" />,
  more: <path d="M6 10a2 2 0 1 0 2 2 2 2 0 0 0-2-2zm12 0a2 2 0 1 0 2 2 2 2 0 0 0-2-2zm-6 0a2 2 0 1 0 2 2 2 2 0 0 0-2-2z" />,
  chat: <path d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2z" />,
  check: <path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" />,
  gift: <path d="M20 7h-2.2a3 3 0 0 0-4.3-4L12 4.5 10.5 3A3 3 0 0 0 6.2 7H4a2 2 0 0 0-2 2v3h9V9h2v3h9V9a2 2 0 0 0-2-2zM3 14v5a2 2 0 0 0 2 2h6v-7zm10 7h6a2 2 0 0 0 2-2v-5h-8z" />,
  star: <path d="m12 2 3 6.5 7 .9-5 4.9 1.2 7L12 18l-6.2 3.3L7 14.3 2 9.4l7-.9z" />,
  trash: <path d="M6 7h12l-1 14H7zM9 4h6l1 2H8z" />,
  arrowUp: <path d="M12 4 5 11h4v9h6v-9h4z" />,
  arrowDown: <path d="M12 20l7-7h-4V4H9v9H5z" />,
  camera: <path d="M4 7h3l2-2h6l2 2h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zm8 3.5A4.5 4.5 0 1 0 16.5 15 4.5 4.5 0 0 0 12 10.5z" />,
  fire: <path d="M12 2c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9z" />,
  coin: <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-1.1a4 4 0 0 1-2.8-1.6l1.3-1.4A2.6 2.6 0 0 0 12 14a1.5 1.5 0 0 0 0-3 3 3 0 0 1 0-6V4h2v1a4 4 0 0 1 2.6 1.5l-1.3 1.4A2.4 2.4 0 0 0 13 7a1.5 1.5 0 0 0 0 3 3 3 0 0 1 0 6z" />,
  play: <path d="M8 5v14l11-7z" />,
  logout: <path d="M10 3H4a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h6v-2H5V5h5zm7.6 3.5L19 8l4-4-1.4-1.4L20 4.2V3h-2v1.2z" />,
  info: <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15h-2v-6h2zm0-8h-2V7h2z" />,
  copy: <path d="M8 2h9a2 2 0 0 1 2 2v13h-2V4H8zM5 6h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" />,
}

export function Icon({ name, size = 22, className = '' }: { name: string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      {paths[name] || null}
    </svg>
  )
}

export function Avatar({
  name,
  src,
  size = 46,
  seed,
  emoji,
  online,
}: {
  name?: string
  src?: string
  size?: number
  seed?: string
  emoji?: string
  online?: boolean
}) {
  return (
    <span className="avatar" style={{ width: size, height: size, background: colorFromId(seed || name || 'x'), fontSize: size * 0.36 }}>
      {src ? <img src={src} alt="" /> : emoji ? <span style={{ fontSize: size * 0.5 }}>{emoji}</span> : initials(name)}
      {online ? <i className="avatar-dot" /> : null}
    </span>
  )
}

export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title?: string
  children: any
}) {
  if (!open) return null
  return (
    <div className="sheet-wrap" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        {title ? <div className="sheet-title">{title}</div> : null}
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}

export function Field({
  label,
  ...rest
}: { label?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="field">
      {label ? <span className="field-label">{label}</span> : null}
      <input {...rest} />
    </label>
  )
}

export function Empty({ emoji = '💬', title, sub }: { emoji?: string; title: string; sub?: string }) {
  return (
    <div className="empty">
      <div className="empty-emoji">{emoji}</div>
      <div className="empty-title">{title}</div>
      {sub ? <div className="empty-sub">{sub}</div> : null}
    </div>
  )
}

export function Spinner({ small }: { small?: boolean }) {
  return <span className={cx('spinner', small && 'spinner-sm')} />
}

export function Badge({ children, tone = 'violet' }: { children: any; tone?: string }) {
  return <span className={cx('badge', 'badge-' + tone)}>{children}</span>
}

export function StatusDot({ color = '#2ecc71' }: { color?: string }) {
  return <i className="status-dot" style={{ background: color }} />
}

/** Small floating message. Works without a provider. */
export function useToast() {
  return (msg: string) => {
    let el = document.getElementById('mc-toast') as HTMLDivElement | null
    if (!el) {
      el = document.createElement('div')
      el.id = 'mc-toast'
      document.body.appendChild(el)
    }
    el.textContent = msg
    el.className = 'toast-pop show'
    const anyEl = el as any
    clearTimeout(anyEl._t)
    anyEl._t = setTimeout(() => {
      el!.className = 'toast-pop'
    }, 2400)
  }
}
