import { site } from '../config/site'

const fmt = new Intl.NumberFormat(site.locale, { style: 'currency', currency: site.currency, maximumFractionDigits: 0 })

/** Formatea un precio. Sin precio configurado, la clienta ve una invitación a preguntar, nunca un corchete. */
export function money(value: number | null | undefined, pending = 'Consultar precio') {
  if (value === null || value === undefined) return pending
  return fmt.format(value)
}

/** Precio "desde" de una pieza a medida; sin configurar invita a cotizar. */
export const desde = (value: number | null | undefined) => (value === null || value === undefined ? 'Cotiza tu idea' : `Desde ${money(value)}`)

/** true si el dato no está o todavía tiene algo por llenar, como [PRECIO], [__] o [FECHA]. */
export const pendiente = (text?: string | null) => !text?.trim() || /\[[^\]]*\]/.test(text)

/** Quita de "Lona de algodón · [__] × [__] cm" las partes por llenar: queda "Lona de algodón". */
export const sinPendientes = (text: string) =>
  text
    .split(' · ')
    .filter((p) => !pendiente(p))
    .join(' · ')

/** Línea corta de una pieza: si le faltan datos (como las medidas), se completa con "pintada a mano". */
export function metaPieza(short: string) {
  const limpio = sinPendientes(short)
  if (limpio === short.trim()) return limpio
  return [limpio, 'pintada a mano'].filter(Boolean).join(' · ')
}

export function orderId(date = new Date()) {
  const y = String(date.getFullYear()).slice(2)
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase()
  return `JLT-${y}${m}${d}-${rand}`
}

export function safeStorage() {
  try {
    const k = '__jl'
    window.localStorage.setItem(k, '1')
    window.localStorage.removeItem(k)
    return window.localStorage
  } catch {
    return null
  }
}

export function readJSON<T>(key: string, fallback: T): T {
  const s = safeStorage()
  if (!s) return fallback
  try {
    const raw = s.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function writeJSON(key: string, value: unknown) {
  const s = safeStorage()
  if (!s) return
  try {
    s.setItem(key, JSON.stringify(value))
  } catch {
    /* almacenamiento lleno o bloqueado: se ignora */
  }
}
