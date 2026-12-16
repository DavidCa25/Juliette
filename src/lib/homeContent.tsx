/**
 * Textos y secciones del inicio, editables desde el panel ("Editar el sitio").
 *
 * - Lo publicado vive en content/settings.json → home. Lo que no esté ahí usa el texto original de abajo,
 *   así que el inicio se ve igual aunque nunca se haya editado.
 * - Los textos admiten dos marcas sencillas: *palabras en cursiva* y saltos de línea.
 * - Dentro del editor, el sitio se abre en un marco con ?editar=1: el panel le manda el borrador por
 *   postMessage y el sitio le avisa cada texto que la clienta escribe encima.
 */
import { createElement, useEffect, useLayoutEffect, useRef, useSyncExternalStore, type ElementType, type ReactNode } from 'react'
import raw from '../../content/settings.json'

export type SectionId = 'portada' | 'cinta' | 'coleccion' | 'videos' | 'personaliza' | 'proceso' | 'manifiesto' | 'superficies' | 'cuidados'

export const SECTIONS: { id: SectionId; label: string; hint: string }[] = [
  { id: 'portada', label: 'Portada', hint: 'El título, el video y los botones con los que abre tu tienda.' },
  { id: 'cinta', label: 'Cinta de frases', hint: 'La franja que se desliza con frases. Escribe una frase por línea.' },
  { id: 'coleccion', label: 'Colección', hint: 'Las piezas se eligen en Productos con “Mostrar en el inicio”.' },
  { id: 'videos', label: 'Piezas en video', hint: 'Los videos se cambian en Ajustes → Videos del inicio.' },
  { id: 'personaliza', label: 'Personaliza', hint: 'Los pasos usan tu anticipo y tus días de elaboración de Ajustes.' },
  { id: 'proceso', label: 'Proceso', hint: 'Del boceto a la pieza: el comparador que se desliza.' },
  { id: 'manifiesto', label: 'Manifiesto', hint: 'Tu historia y la firma.' },
  { id: 'superficies', label: 'Nuevas superficies', hint: 'Lo que viene. Escribe una superficie por línea.' },
  { id: 'cuidados', label: 'Cuidados', hint: 'Los cuidados de la pieza. Escribe uno por línea.' },
]
export const DEFAULT_ORDER = SECTIONS.map((s) => s.id)

/** Textos originales del inicio. La clave es "sección.campo". */
export const DEFAULT_TEXTS: Record<string, string> = {
  'portada.eyebrow': 'Colección 01 · Tote bags',
  'portada.titulo': 'Romance\n*hecho* arte.',
  'portada.texto': 'Piezas pintadas a mano que convierten objetos cotidianos en arte personal. Ninguna es exactamente igual a otra.',
  'portada.boton': 'Ver la colección',
  'portada.enlace': 'Diseña la tuya',
  'portada.sellos': 'Pintado a mano\nPieza única\nGuía de cuidados incluida',
  'cinta.frases': 'Romance hecho arte\nPiezas pintadas a mano\nDiseñado para tu historia\nEl arte también se lleva contigo',
  'coleccion.eyebrow': 'Colección',
  'coleccion.titulo': 'Tote bags *pintadas*\na mano',
  'coleccion.texto': 'Lona de algodón intervenida a mano, con diseños propios y piezas a medida. Cada modelo indica medidas, técnica y tiempo de elaboración.',
  'coleccion.enlace': 'Ver toda la colección',
  'videos.eyebrow': 'En movimiento',
  'videos.titulo': 'Piezas *en video*',
  'videos.texto': 'Una selección de las piezas más recientes, para ver el trazo, la textura y el detalle desde todos los ángulos.',
  'videos.enlace': 'Ver más en Instagram',
  'personaliza.eyebrow': 'Personaliza',
  'personaliza.titulo': 'Diseñado para\n*tu historia.*',
  'personaliza.texto': 'Un recuerdo, un nombre, una canción o un motivo que te represente. Lo convertimos en una pieza pintada a mano, con boceto previo y entrega con guía de cuidados.',
  'personaliza.boton': 'Iniciar un pedido personalizado',
  'proceso.eyebrow': 'Proceso',
  'proceso.titulo': 'Del boceto\na la *pieza*',
  'proceso.texto': 'Desliza sobre la tote para ver cómo un trazo a lápiz se convierte en una pieza pintada a mano.',
  'manifiesto.eyebrow': 'Manifiesto',
  'manifiesto.cita': 'Creemos que lo cotidiano también puede ser *extraordinario.* Que un objeto puede guardar una historia, una emoción o un recuerdo.',
  'manifiesto.texto': 'Julietté nace de un nombre que los padres de su fundadora alguna vez desearon darle. Hoy ese nombre encuentra su lugar en un proyecto creativo: piezas pintadas a mano para crear, compartir y acompañar nuevas historias.',
  'manifiesto.firma': 'Con cariño, Julietté',
  'superficies.titulo': 'Nuevas *superficies*',
  'superficies.texto': 'El catálogo crecerá una superficie a la vez, siempre pintada a mano. Escríbenos si quieres ser de las primeras personas en recibirlas.',
  'superficies.lista': 'Chamarras y prendas\nEstuches y accesorios\nLienzos y cerámica',
  'cuidados.eyebrow': 'Cuidados',
  'cuidados.titulo': 'Para que dure\n*muchas historias*',
  'cuidados.lista': 'Lavar al revés con agua fría\nNo usar cloro\nEvitar frotar el diseño\nLavar con colores similares\nSecar al aire\nPlanchar al revés',
}
export const DEFAULT_MEDIA = { 'portada.video': '/media/polillas_totebag.mp4', 'portada.poster': '/media/still_polillas.webp' }

export type HomeSettings = { order?: string[]; hidden?: string[]; texts?: Record<string, string>; media?: Record<string, string> }
export type HomeContent = { order: SectionId[]; hidden: SectionId[]; texts: Record<string, string>; media: Record<string, string> }

const isSection = (x: unknown): x is SectionId => typeof x === 'string' && DEFAULT_ORDER.includes(x as SectionId)

/** Completa lo guardado con los valores originales: secciones nuevas al final, textos vacíos con su original. */
export function resolveHome(h?: HomeSettings | null): HomeContent {
  const saved = (h?.order ?? []).filter(isSection)
  const order = [...new Set([...saved, ...DEFAULT_ORDER.filter((id) => !saved.includes(id))])]
  const texts = { ...DEFAULT_TEXTS }
  for (const [k, v] of Object.entries(h?.texts ?? {})) if (k in DEFAULT_TEXTS && typeof v === 'string' && v.trim()) texts[k] = v
  const media: Record<string, string> = { ...DEFAULT_MEDIA }
  for (const [k, v] of Object.entries(h?.media ?? {})) if (k in DEFAULT_MEDIA && typeof v === 'string' && v.trim()) media[k] = v
  return { order, hidden: (h?.hidden ?? []).filter(isSection), texts, media }
}

/** Lista de una línea por elemento (frases de la cinta, cuidados…). */
export const lines = (v: string) => v.split('\n').map((x) => x.trim()).filter(Boolean)

// ---------- Estado compartido: lo publicado, o el borrador que manda el panel ----------
const inEditor = typeof window !== 'undefined' && window.parent !== window && new URLSearchParams(window.location.search).has('editar')
let state: { content: HomeContent; selected: SectionId | null } = { content: resolveHome((raw as { home?: HomeSettings }).home), selected: null }
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}
const getState = () => state

if (inEditor) {
  window.addEventListener('message', (e) => {
    if (e.origin !== window.location.origin) return
    const d = e.data as { type?: string; home?: HomeSettings; selected?: SectionId | null }
    if (d?.type === 'jl-home') {
      state = { content: resolveHome(d.home), selected: d.selected ?? null }
      emit()
    }
  })
  window.parent.postMessage({ type: 'jl-ready' }, window.location.origin)
  // Dentro del editor los enlaces no navegan: un clic sirve para elegir la sección o escribir encima
  document.addEventListener('click', (e) => (e.target as Element | null)?.closest?.('a') && e.preventDefault(), true)
}
const tell = (msg: Record<string, unknown>) => inEditor && window.parent.postMessage(msg, window.location.origin)

export function useHome() {
  const s = useSyncExternalStore(subscribe, getState, getState)
  return { ...s.content, selected: s.selected, editing: inEditor }
}
export const isHomeEditor = () => inEditor

// ---------- Texto con *cursivas* y saltos de línea ----------
/** Convierte "Romance\n*hecho* arte." en elementos. Con `words`, cada palabra entra animada (como el título de la portada). */
export function Rich({ value, words = false }: { value: string; words?: boolean }) {
  let n = 0
  const out: ReactNode[] = []
  value.split('\n').forEach((line, li) => {
    if (li > 0) out.push(<br key={`br${li}`} />)
    line.split(/(\*[^*]+\*)/).forEach((part, pi) => {
      if (!part) return
      const italic = part.startsWith('*') && part.endsWith('*') && part.length > 2
      const text = italic ? part.slice(1, -1) : part
      if (!words) {
        out.push(italic ? <span key={`${li}-${pi}`} className="italic">{text}</span> : text)
        return
      }
      text.split(/(\s+)/).forEach((w, wi) => {
        if (!w) return
        if (/^\s+$/.test(w)) return out.push(' ')
        out.push(
          <span key={`${li}-${pi}-${wi}`} className="jl-word">
            <span className={italic ? 'italic' : undefined} style={{ animationDelay: `${0.05 + n++ * 0.15}s` }}>{w}</span>
          </span>,
        )
      })
    })
  })
  return <>{out}</>
}

/** Lee lo que la clienta escribió en el editor y lo vuelve a la forma "*cursiva*" con saltos de línea. */
function toMarkup(el: HTMLElement) {
  let s = ''
  const walk = (node: Node, italic: boolean) => {
    node.childNodes.forEach((c) => {
      if (c.nodeType === Node.TEXT_NODE) {
        const t = (c.textContent ?? '').replace(/\u00a0/g, ' ')
        s += italic && t.trim() ? t.replace(/^(\s*)(.*?)(\s*)$/s, '$1*$2*$3') : t
        return
      }
      if (!(c instanceof HTMLElement)) return
      if (c.tagName === 'BR') {
        s += '\n'
        return
      }
      const block = c.tagName === 'DIV' || c.tagName === 'P'
      if (block && s && !s.endsWith('\n')) s += '\n'
      const it = italic || c.tagName === 'I' || c.tagName === 'EM' || c.classList.contains('italic') || c.style.fontStyle === 'italic'
      walk(c, italic || it)
    })
  }
  walk(el, false)
  return s.replace(/\*\*/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** "Romance\n*hecho* arte." → HTML seguro para el texto editable (cursivas y saltos de línea). */
function toHtml(value: string) {
  const esc = value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return esc.replace(/\*([^*\n]+)\*/g, '<i>$1</i>').replace(/\n/g, '<br>')
}

/**
 * Texto editable del inicio. En la tienda se ve normal; dentro del editor se puede escribir encima
 * (Ctrl+I pone en cursiva) y al salir del texto se guarda en el borrador del panel.
 */
export function T({ k, as = 'span', className, words, style }: { k: string; as?: ElementType; className?: string; words?: boolean; style?: React.CSSProperties }) {
  const { texts, editing } = useHome()
  const value = texts[k] ?? ''
  if (!editing) return createElement(as, { className, style }, <Rich value={value} words={words} />)
  return <EditableText k={k} as={as} className={className} style={style} value={value} />
}

/**
 * Mientras se escribe, el contenido lo maneja el navegador y React no lo toca (si no, React intentaría quitar
 * nodos que la clienta ya cambió). Solo se reemplaza cuando el texto cambia desde fuera y no se está escribiendo.
 */
function EditableText({ k, as, className, style, value }: { k: string; as: ElementType; className?: string; style?: React.CSSProperties; value: string }) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (el && document.activeElement !== el) el.innerHTML = toHtml(value)
  }, [value])
  return createElement(as, {
    ref,
    className: `${className ?? ''} jl-editable`,
    style,
    contentEditable: true,
    suppressContentEditableWarning: true,
    spellCheck: true,
    'data-edit-key': k,
    onBlur: (e: React.FocusEvent<HTMLElement>) => {
      const v = toMarkup(e.currentTarget)
      if (v !== value) tell({ type: 'jl-edit', key: k, value: v })
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key === 'Escape') e.currentTarget.blur()
    },
  })
}

/** Envoltura de cada sección: en el editor se resalta la elegida y un clic la selecciona. */
export function EditableSection({ id, children }: { id: SectionId; children: ReactNode }) {
  const { editing, selected } = useHome()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Solo se desplaza la vista previa (scrollIntoView movería también la página del panel)
    if (editing && selected === id && ref.current) window.scrollTo({ top: ref.current.getBoundingClientRect().top + window.scrollY, behavior: 'smooth' })
  }, [editing, selected, id])
  if (!editing) return <>{children}</>
  const label = SECTIONS.find((s) => s.id === id)?.label
  return (
    <div ref={ref} data-section={id} onClickCapture={() => selected !== id && tell({ type: 'jl-select', section: id })} className={`relative ${selected === id ? 'outline-[3px] outline outline-offset-[-3px] outline-[#c23b4e]' : 'hover:outline-2 hover:outline hover:outline-offset-[-2px] hover:outline-[#c23b4e]/50'}`}>
      {selected === id && <span className="absolute left-3 top-3 z-20 px-3 py-1 rounded-full bg-[#c23b4e] text-crema text-[11px] font-bold tracking-[1px] uppercase pointer-events-none">{label}</span>}
      {children}
    </div>
  )
}
