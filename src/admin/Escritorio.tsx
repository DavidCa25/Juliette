import { useEffect, useState } from 'react'
import { money } from '../lib/format'
import { api, type AdminContent, type Order } from './client'

/** true si el dato no está o todavía tiene algo por llenar, como [PRECIO], [__] o [FECHA]. */
const pendiente = (text?: unknown) => typeof text !== 'string' || !text.trim() || /\[[^\]]*\]/.test(text)

const ABIERTOS = ['nuevo', 'confirmado', 'en-proceso']
const STATUS: Record<string, { label: string; cls: string }> = {
  nuevo: { label: 'Nuevo', cls: 'bg-rosa text-borgona' },
  confirmado: { label: 'Confirmado', cls: 'bg-[#fbe9c8] text-[#7a4a00]' },
  'en-proceso': { label: 'En proceso', cls: 'bg-[#e6e1f5] text-[#3f2f7a]' },
}

const card = 'bg-[#fffaf5] border border-[#efdcd3] rounded-[22px] p-5 sm:p-6'

function hace(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (min < 60) return `hace ${Math.max(1, min)} min`
  const h = Math.round(min / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.round(h / 24)
  return d === 1 ? 'ayer' : `hace ${d} días`
}

/** Lunes de esta semana, 00:00. */
function inicioSemana() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

export type Ir = { tab: 'sitio' | 'pedidos' | 'productos' | 'boletin' | 'ajustes'; producto?: string; nueva?: boolean }

/**
 * Escritorio del panel: lo que la dueña necesita ver al entrar, sin formularios.
 * Pedidos por atender, cupo de la semana, los datos que sus clientas todavía no ven completos y atajos.
 */
export function Escritorio({ name, draft, onChange, go }: { name: string; draft: AdminContent; onChange: (d: AdminContent) => void; go: (to: Ir) => void }) {
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [ordersError, setOrdersError] = useState('')
  const [subs, setSubs] = useState<number | null>(null)

  useEffect(() => {
    api
      .orders({})
      .then((r) => setOrders(r.orders))
      .catch((e) => setOrdersError((e as Error).message))
    api
      .newsletter()
      .then((r) => setSubs(r.total))
      .catch(() => setSubs(null))
  }, [])

  const s = draft.settings
  const slots = typeof s.weeklySlots === 'number' ? s.weeklySlots : 0
  const abiertos = (orders ?? []).filter((o) => ABIERTOS.includes(o.status))
  const ocupados = (orders ?? []).filter((o) => o.status !== 'cancelado' && new Date(o.created_at) >= inicioSemana() && o.items.some((i) => i.kind === 'custom')).length

  // Lo que la clienta todavía no ve completo en la tienda, con un atajo para llenarlo
  const sinPrecio = draft.products.filter((p) => p.status !== 'agotado' && p.price === null)
  const sinMedidas = draft.products.filter((p) => pendiente(p.dimensions))
  const sinFotos = draft.products.filter((p) => p.images.length === 0)
  const legal = (s.legal ?? {}) as Record<string, unknown>
  const lista = (nombres: string[]) => (nombres.length <= 2 ? nombres.join(' y ') : `${nombres.slice(0, 2).join(', ')} y ${nombres.length - 2} más`)
  const checklist = [
    { ok: sinFotos.length === 0, text: sinFotos.length ? `Fotos de ${lista(sinFotos.map((p) => p.name || 'una pieza nueva'))}` : 'Fotos de todas las piezas', cta: 'Subir', act: () => go({ tab: 'productos', producto: sinFotos[0]?.slug }) },
    { ok: sinPrecio.length === 0, text: sinPrecio.length ? `Precio de ${lista(sinPrecio.map((p) => p.name))}` : 'Precio de las piezas disponibles', cta: 'Completar', act: () => go({ tab: 'productos', producto: sinPrecio[0]?.slug }) },
    { ok: sinMedidas.length === 0, text: sinMedidas.length ? `Medidas de ${lista(sinMedidas.map((p) => p.name))}` : 'Medidas de las piezas', cta: 'Completar', act: () => go({ tab: 'productos', producto: sinMedidas[0]?.slug }) },
    { ok: typeof s.customFrom === 'number', text: 'Precio “desde” de las piezas a medida', cta: 'Completar', act: () => go({ tab: 'ajustes' }) },
    { ok: !pendiente((s.tiktok as { handle?: string } | undefined)?.handle), text: 'Tu usuario de TikTok', cta: 'Agregar', act: () => go({ tab: 'ajustes' }) },
    { ok: !pendiente(s.nextDrop), text: 'Fecha del próximo lanzamiento', cta: 'Agregar', act: () => go({ tab: 'ajustes' }) },
    { ok: !pendiente(legal.owner) && !pendiente(legal.taxId) && !pendiente(legal.address), text: 'Datos fiscales del aviso legal', cta: 'Completar', act: () => go({ tab: 'ajustes' }) },
  ]
  const hechos = checklist.filter((c) => c.ok).length
  const pct = Math.round((hechos / checklist.length) * 100)
  // Primero lo pendiente: es lo que hay que hacer
  const ordenada = [...checklist].sort((a, b) => Number(a.ok) - Number(b.ok))

  const hoy = new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })
  const hora = new Date().getHours()
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches'

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] text-vino first-letter:uppercase">{hoy}</span>
          <h1 className="m-0 font-display font-normal text-[clamp(36px,4vw,48px)] leading-none">
            {saludo}, <span className="italic">{name}</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => go({ tab: 'sitio' })} className="min-h-[46px] px-5 rounded-full border border-[#e3c6bd] bg-transparent text-borgona text-[14px] font-semibold cursor-pointer">Editar el sitio</button>
          <button type="button" onClick={() => go({ tab: 'productos', nueva: true })} className="inline-flex items-center gap-2 min-h-[46px] px-6 rounded-full bg-borgona text-crema border-0 text-[14px] font-semibold cursor-pointer">
            <span className="text-[20px] leading-none">+</span> Nueva pieza
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className={`${card} lg:col-span-2 flex flex-col`} aria-labelledby="esc-pedidos">
          <div className="flex items-baseline justify-between mb-2">
            <h2 id="esc-pedidos" className="m-0 text-[16px] font-semibold">Pedidos por atender</h2>
            <button type="button" onClick={() => go({ tab: 'pedidos' })} className="jl-link bg-transparent border-0 p-0 text-borgona text-[13px] font-semibold cursor-pointer">Ver todos</button>
          </div>
          {orders === null && !ordersError && <p className="m-0 py-4 text-[14px]" aria-busy="true">Cargando pedidos…</p>}
          {ordersError && <p className="m-0 py-4 text-[14px]">Los pedidos aparecerán aquí cuando la base de datos esté conectada.</p>}
          {orders && abiertos.length === 0 && <p className="m-0 py-4 text-[14px]">No tienes pedidos pendientes. Todo está al día.</p>}
          <ul className="m-0 p-0 list-none">
            {abiertos.slice(0, 4).map((o) => {
              const first = o.items[0]
              // El boceto del pedido; si es una pieza de colección, su foto de portada
              const img = o.items.find((i) => i.previewUrl)?.previewUrl ?? draft.products.find((p) => o.items.some((i) => i.name === p.name))?.images[0]?.src
              const st = STATUS[o.status]
              return (
                <li key={o.id} className="flex items-center gap-3 sm:gap-4 py-3 border-t border-[#f3e3dc]">
                  <span className="flex-none w-12 h-12 rounded-[12px] overflow-hidden bg-vino">{img && <img src={img} alt="" className="w-full h-full object-contain" />}</span>
                  <span className="flex-1 min-w-0 flex flex-col gap-[2px]">
                    <strong className="text-[14px] truncate">{first ? `${first.name}${o.items.length > 1 ? ` y ${o.items.length - 1} más` : ''}` : 'Pedido'}</strong>
                    <span className="text-[12px] text-vino truncate">
                      {o.customer_name} · {hace(o.created_at)}
                      {o.total !== null ? ` · ${money(o.total)}` : ''}
                    </span>
                  </span>
                  {st && <span className={`hidden sm:inline px-3 py-1 rounded-full text-[11px] font-bold ${st.cls}`}>{st.label}</span>}
                  <button type="button" onClick={() => go({ tab: 'pedidos' })} className="min-h-[36px] px-4 rounded-full border border-[#e3c6bd] bg-transparent text-borgona text-[12.5px] font-semibold cursor-pointer">Ver</button>
                </li>
              )
            })}
          </ul>
        </section>

        <section className={`${card} flex flex-col gap-4`} aria-labelledby="esc-cupo">
          <h2 id="esc-cupo" className="m-0 text-[16px] font-semibold">Cupo de esta semana</h2>
          <div className="flex flex-wrap gap-2" aria-hidden="true">
            {Array.from({ length: Math.max(slots, 1) }, (_, i) => (
              <span key={i} className={`w-9 h-9 rounded-full ${i < ocupados ? 'bg-borgona' : 'border-[1.5px] border-dashed border-[#d9aaa3]'}`} />
            ))}
          </div>
          <p className="m-0 text-[14px]">
            <strong>{Math.min(ocupados, slots)} de {slots}</strong> lugares ocupados por pedidos personalizados.
            {ocupados > slots && <span className="block font-semibold">Esta semana ya pasaste tu cupo por {ocupados - slots}.</span>}
          </p>
          <div className="mt-auto flex items-center justify-between gap-3 px-4 py-3 rounded-[14px] bg-[#fbefe8]">
            <span className="text-[13px] font-semibold">Lugares por semana</span>
            <span className="flex items-center gap-3">
              <button type="button" aria-label="Un lugar menos" disabled={slots <= 1} onClick={() => onChange({ ...draft, settings: { ...s, weeklySlots: slots - 1 } })} className="w-9 h-9 rounded-full border border-[#e3c6bd] bg-[#fffaf5] text-borgona text-[18px] cursor-pointer disabled:opacity-40">−</button>
              <strong className="w-6 text-center text-[16px]" aria-live="polite">{slots}</strong>
              <button type="button" aria-label="Un lugar más" onClick={() => onChange({ ...draft, settings: { ...s, weeklySlots: slots + 1 } })} className="w-9 h-9 rounded-full border border-[#e3c6bd] bg-[#fffaf5] text-borgona text-[18px] cursor-pointer">+</button>
            </span>
          </div>
        </section>

        <section className={`${card} lg:col-span-2 flex flex-col sm:flex-row gap-6`} aria-labelledby="esc-lista">
          <div className="flex-none flex flex-col items-center justify-center gap-2 sm:w-[140px]">
            <div className="w-[104px] h-[104px] rounded-full flex items-center justify-center" style={{ background: `conic-gradient(#82001a 0 ${pct}%, #f3e3dc ${pct}% 100%)` }} role="img" aria-label={`${pct}% de tu tienda completa`}>
              <span className="w-[80px] h-[80px] rounded-full bg-[#fffaf5] flex items-center justify-center font-display text-[30px]">{pct}%</span>
            </div>
            <span className="text-[12px] text-vino text-center">de tu tienda completa</span>
          </div>
          <div className="flex-1 min-w-0 flex flex-col">
            <h2 id="esc-lista" className="m-0 mb-1 text-[16px] font-semibold">Lo que tus clientas todavía no ven completo</h2>
            <p className="m-0 mb-2 text-[12.5px] text-vino">Mientras falten, la tienda muestra una frase amable en su lugar.</p>
            <ul className="m-0 p-0 list-none">
              {ordenada.map((c) => (
                <li key={c.text} className="flex items-center gap-3 py-[7px] text-[14px]">
                  {c.ok ? (
                    <span className="flex-none w-[22px] h-[22px] rounded-full bg-borgona flex items-center justify-center" aria-label="Listo">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fdf6ee" strokeWidth="3" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
                    </span>
                  ) : (
                    <span className="flex-none w-[22px] h-[22px] rounded-full border-[1.5px] border-[#d9aaa3]" aria-label="Pendiente" />
                  )}
                  <span className={`flex-1 min-w-0 ${c.ok ? 'text-vino line-through decoration-vino/40' : ''}`}>{c.text}</span>
                  {!c.ok && (
                    <button type="button" onClick={c.act} className="jl-link bg-transparent border-0 p-0 text-borgona text-[13px] font-semibold cursor-pointer whitespace-nowrap">
                      {c.cta} →
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <div className="flex flex-col gap-5">
          <section className={`${card} flex flex-col gap-3`} aria-labelledby="esc-atajos">
            <h2 id="esc-atajos" className="m-0 text-[16px] font-semibold">Atajos</h2>
            <div className="grid grid-cols-2 gap-2">
              {[
                { l: 'Subir una pieza nueva', a: () => go({ tab: 'productos', nueva: true }) },
                { l: 'Cambiar la portada', a: () => go({ tab: 'sitio' }) },
                { l: 'Escribir un boletín', a: () => go({ tab: 'boletin' }) },
                { l: 'Envíos y pagos', a: () => go({ tab: 'ajustes' }) },
              ].map((t) => (
                <button key={t.l} type="button" onClick={t.a} className="min-h-[64px] text-left px-4 py-3 rounded-[14px] bg-[#fbefe8] border-0 text-borgona text-[13px] font-semibold leading-snug cursor-pointer hover:bg-rosa transition-colors">
                  {t.l}
                </button>
              ))}
            </div>
          </section>
          <section className="bg-borgona text-crema rounded-[22px] p-5 sm:p-6 flex flex-col gap-2" aria-labelledby="esc-boletin">
            <h2 id="esc-boletin" className="m-0 text-[16px] font-semibold">Boletín</h2>
            <span className="font-display text-[40px] leading-none">{subs ?? '—'}</span>
            <span className="text-[13px] text-rosa">personas esperan tu próximo lanzamiento</span>
            <button type="button" onClick={() => go({ tab: 'boletin' })} className="self-start mt-2 min-h-[40px] px-5 rounded-full bg-crema text-borgona border-0 text-[13px] font-semibold cursor-pointer">Escribir un boletín</button>
          </section>
        </div>
      </div>
    </div>
  )
}
