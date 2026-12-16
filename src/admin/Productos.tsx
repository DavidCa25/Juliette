import { useEffect, useId, useRef, useState } from 'react'
import { money } from '../lib/format'
import type { ShopCategory } from '../data/categories'
import { uploadFile, type AdminProduct } from './client'
import { NumberField, Select, Text, Toggle, UploadButton } from './fields'

const STATUS = [
  { value: 'disponible', label: 'Disponible' },
  { value: 'bajo-pedido', label: 'Bajo pedido' },
  { value: 'agotado', label: 'Agotada' },
]
const TIPOS = [
  { value: 'tote', label: 'Tote bag' },
  { value: 'prenda', label: 'Prenda (chamarra, camisa, sudadera…)' },
  { value: 'cuadro', label: 'Cuadro / lienzo' },
  { value: 'agenda', label: 'Agenda / papelería' },
  { value: 'accesorio', label: 'Accesorio' },
  { value: 'hogar', label: 'Hogar' },
  { value: 'otro', label: 'Otra pieza' },
]
const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

type Props = {
  products: AdminProduct[]
  categories: ShopCategory[]
  editing: AdminProduct | null
  isNew: (slug: string) => boolean
  onEdit: (slug: string | null) => void
  onChange: (p: AdminProduct) => void
  /** Crea una pieza nueva (con fotos, si se arrastraron) y la abre. */
  onAdd: (section?: string, images?: { src: string; alt: string }[]) => void
  onDelete: (slug: string) => void
  /** Intercambia el lugar de dos piezas en el orden del sitio. */
  onMove: (slug: string, d: -1 | 1, visible: string[]) => void
  initialCategory?: string
}

/**
 * Productos en tarjetas, como se ven en la tienda. Al abrir una, la ficha aparece a un lado con lo esencial
 * (fotos, nombre, precio, estado) y el resto plegado en "Más detalles".
 */
export function Productos({ products, categories, editing, isNew, onEdit, onChange, onAdd, onDelete, onMove, initialCategory = '' }: Props) {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState(initialCategory)
  const [status, setStatus] = useState('')
  useEffect(() => setCat(initialCategory), [initialCategory])

  const byOrder = [...products].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
  const visible = byOrder.filter((p) => (!cat || p.section === cat) && (!status || p.status === status) && (!q.trim() || norm(`${p.name} ${p.code} ${p.short}`).includes(norm(q.trim()))))
  const filtering = !!(q.trim() || cat || status)
  const chip = (on: boolean) => `min-h-[38px] px-4 rounded-full text-[13px] font-semibold cursor-pointer whitespace-nowrap ${on ? 'bg-borgona text-crema border border-borgona' : 'bg-transparent text-borgona border border-[#e3c6bd] hover:border-borgona'}`

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="m-0 font-display font-normal text-[clamp(36px,4vw,46px)] leading-none">Productos</h1>
        <label className="flex items-center gap-2 h-[42px] px-4 rounded-full border border-[#e3c6bd] bg-[#fffaf5] min-w-[240px] focus-within:border-borgona">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#82001a" strokeWidth="1.8" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <span className="sr-only">Buscar</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre o código" className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[14px] text-borgona placeholder:text-[#b9898c]" />
        </label>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" role="group" aria-label="Filtrar por categoría">
        <button type="button" aria-pressed={!cat} onClick={() => setCat('')} className={chip(!cat)}>Todas · {products.length}</button>
        {categories.map((c) => {
          const n = products.filter((p) => p.section === c.id).length
          return n ? (
            <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(cat === c.id ? '' : c.id)} className={chip(cat === c.id)}>
              {c.name} · {n}
            </button>
          ) : null
        })}
        <span className="w-px bg-[#e3c6bd] mx-1 flex-none" aria-hidden="true" />
        {STATUS.map((s) => (
          <button key={s.value} type="button" aria-pressed={status === s.value} onClick={() => setStatus(status === s.value ? '' : s.value)} className={chip(status === s.value)}>
            {s.label}
          </button>
        ))}
      </div>

      <p className="m-0 text-[13px] text-vino">
        {filtering ? `${visible.length} de ${products.length} piezas.` : 'Las piezas aparecen en la tienda en este orden; usa las flechas para moverlas.'}
      </p>

      <ul className="m-0 p-0 list-none grid grid-cols-2 sm:grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3 sm:gap-4">
        <li>
          <NuevaPieza
            onFiles={async (files, setProgress) => {
              // Primero se suben las fotos; la pieza se crea ya con ellas
              const imgs: { src: string; alt: string }[] = []
              for (const [i, f] of files.entries()) {
                const url = await uploadFile(f, 'productos', (p) => setProgress(Math.round(((i + p / 100) / files.length) * 100)))
                imgs.push({ src: url, alt: '' })
              }
              onAdd(cat || undefined, imgs)
            }}
            onEmpty={() => onAdd(cat || undefined)}
          />
        </li>
        {visible.map((p, i) => {
          const sinPrecio = p.price === null && p.status !== 'agotado'
          return (
            <li key={p.slug} className={`group relative rounded-[20px] bg-[#fffaf5] p-2 flex flex-col gap-2 transition-shadow ${editing?.slug === p.slug ? 'shadow-[0_0_0_2px_#82001a]' : 'shadow-[0_0_0_1px_#efdcd3] hover:shadow-[0_0_0_1px_#c9a19c]'}`}>
              <button type="button" onClick={() => onEdit(p.slug)} className="flex flex-col gap-2 p-0 bg-transparent border-0 text-left text-borgona cursor-pointer" aria-label={`Editar ${p.name || 'pieza sin nombre'}`}>
                <span className={`relative block aspect-[4/5] rounded-[14px] overflow-hidden bg-vino ${p.status === 'agotado' ? 'opacity-50' : ''}`}>
                  {p.featured && <span className="absolute left-2 top-2 px-2 py-[3px] rounded-full bg-crema text-borgona text-[10.5px] font-bold">En el inicio</span>}
                  {p.images[0] ? <img src={p.images[0].src} alt="" loading="lazy" className="w-full h-full object-contain" /> : <span className="w-full h-full flex items-center justify-center text-crema/80 text-[12px] font-semibold">Sin fotos</span>}
                </span>
                <span className="flex items-baseline justify-between gap-2 px-1">
                  <span className="font-display text-[20px] sm:text-[24px] leading-tight truncate">{p.name || 'Sin nombre'}</span>
                  <span className={`text-[12px] sm:text-[13px] font-semibold whitespace-nowrap ${sinPrecio ? 'text-[#c23b4e]' : ''}`}>{sinPrecio ? 'Falta precio' : p.price === null ? '' : money(p.price)}</span>
                </span>
              </button>
              <div className="flex items-center justify-between gap-2 px-1 pb-1 text-[12px] font-semibold">
                <span className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${p.status === 'disponible' ? 'bg-[#2f7a4a]' : p.status === 'bajo-pedido' ? 'bg-[#c9862b]' : 'bg-[#b9898c]'}`} aria-hidden="true" />
                  {STATUS.find((s) => s.value === p.status)?.label ?? p.status}
                </span>
                {!filtering && (
                  <span className="flex gap-1">
                    <button type="button" disabled={i === 0} onClick={() => onMove(p.slug, -1, visible.map((x) => x.slug))} aria-label={`Mover ${p.name} antes`} className="w-8 h-8 rounded-full border border-[#e3c6bd] bg-transparent text-borgona cursor-pointer disabled:opacity-25">←</button>
                    <button type="button" disabled={i === visible.length - 1} onClick={() => onMove(p.slug, 1, visible.map((x) => x.slug))} aria-label={`Mover ${p.name} después`} className="w-8 h-8 rounded-full border border-[#e3c6bd] bg-transparent text-borgona cursor-pointer disabled:opacity-25">→</button>
                  </span>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      {visible.length === 0 && filtering && <p className="m-0 text-[14px]">Ninguna pieza coincide. <button type="button" onClick={() => { setQ(''); setCat(''); setStatus('') }} className="jl-link bg-transparent border-0 p-0 text-borgona text-[14px] font-semibold cursor-pointer">Quitar filtros</button></p>}

      {editing && <Ficha key={editing.slug} product={editing} categories={categories} isNew={isNew(editing.slug)} onChange={onChange} onClose={() => onEdit(null)} onDelete={() => onDelete(editing.slug)} />}
    </div>
  )
}

/** Tarjeta para crear una pieza: se le arrastran las fotos (o se eligen) y la pieza se crea con ellas. */
function NuevaPieza({ onFiles, onEmpty }: { onFiles: (files: File[], setProgress: (n: number) => void) => Promise<void>; onEmpty: () => void }) {
  const id = useId()
  const [over, setOver] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState('')

  async function take(list: FileList | null) {
    const files = Array.from(list ?? []).filter((f) => f.type.startsWith('image/'))
    if (!files.length) return
    setError('')
    setProgress(0)
    try {
      await onFiles(files, setProgress)
    } catch (e) {
      setError((e as Error).message || 'No se pudieron subir las fotos.')
    } finally {
      setProgress(null)
    }
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        take(e.dataTransfer.files)
      }}
      className={`h-full min-h-[220px] sm:min-h-[300px] rounded-[20px] border-[1.5px] border-dashed flex flex-col items-center justify-center gap-2 sm:gap-3 p-4 sm:p-5 text-center transition-colors ${over ? 'border-borgona bg-rosa/50' : 'border-[#d9aaa3]'}`}
    >
      <button type="button" onClick={onEmpty} className="w-14 h-14 rounded-full bg-[#fbefe8] border-0 text-borgona text-[28px] leading-none cursor-pointer" aria-label="Crear una pieza nueva">+</button>
      <button type="button" onClick={onEmpty} className="bg-transparent border-0 p-0 text-borgona text-[15px] font-semibold cursor-pointer">Nueva pieza</button>
      <span className="text-[12px] sm:text-[12.5px] leading-[1.5] text-vino max-w-[190px]">
        {progress !== null ? `Subiendo fotos… ${progress}%` : (
          <>
            o arrastra aquí sus fotos,{' '}
            <label htmlFor={id} className="underline underline-offset-4 cursor-pointer font-semibold text-borgona">o elígelas</label>, y la creamos con ellas
          </>
        )}
      </span>
      <input id={id} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { take(e.target.files); e.target.value = '' }} />
      {error && <p role="alert" className="m-0 text-[12.5px] font-semibold">{error}</p>}
    </div>
  )
}

/** Ficha lateral de una pieza: lo esencial a la vista y el resto plegado. Todo queda en el borrador hasta publicar. */
function Ficha({ product, categories, isNew, onChange, onClose, onDelete }: { product: AdminProduct; categories: ShopCategory[]; isNew: boolean; onChange: (p: AdminProduct) => void; onClose: () => void; onDelete: () => void }) {
  const set = <K extends keyof AdminProduct>(k: K, v: AdminProduct[K]) => onChange({ ...product, [k]: v })
  const nameRef = useRef<HTMLInputElement>(null)
  const priceId = useId()

  useEffect(() => {
    if (isNew && !product.name) nameRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const moveImg = (i: number, d: -1 | 1) => {
    const imgs = [...product.images]
    const j = i + d
    if (j < 0 || j >= imgs.length) return
    ;[imgs[i], imgs[j]] = [imgs[j], imgs[i]]
    set('images', imgs)
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-[#2a0a10]/25 lg:bg-transparent lg:pointer-events-none" onClick={onClose} aria-hidden="true" />
      <aside role="dialog" aria-modal="false" aria-label={`Editar ${product.name || 'pieza nueva'}`} className="jl-drawer fixed z-50 inset-y-0 right-0 w-full sm:w-[460px] bg-[#fffaf5] border-l border-[#efdcd3] shadow-[-24px_0_60px_-40px_rgba(42,10,16,.7)] flex flex-col">
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <span className="text-[11px] tracking-[2px] uppercase font-bold text-vino">{isNew ? 'Pieza nueva' : 'Editando'}</span>
          <button type="button" onClick={onClose} aria-label="Cerrar ficha" className="w-10 h-10 rounded-full border border-[#e3c6bd] bg-transparent text-borgona text-[20px] leading-none cursor-pointer">×</button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-6 pb-6 flex flex-col gap-5">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {product.images.map((img, i) => (
              <figure key={img.src + i} className="m-0 flex-none w-[118px] flex flex-col gap-1">
                <span className={`relative block aspect-[4/5] rounded-[12px] overflow-hidden bg-vino ${i === 0 ? 'shadow-[0_0_0_2px_#82001a]' : ''}`}>
                  <img src={img.src} alt="" className="w-full h-full object-contain" />
                  {i === 0 && <span className="absolute left-1.5 top-1.5 bg-crema px-2 py-[2px] rounded-full text-[10px] font-bold">Portada</span>}
                </span>
                <span className="flex items-center justify-between text-[12px] font-semibold">
                  <button type="button" disabled={i === 0} onClick={() => moveImg(i, -1)} aria-label="Mover antes" className="w-7 h-7 bg-transparent border-0 text-borgona cursor-pointer disabled:opacity-25">←</button>
                  <button type="button" onClick={() => set('images', product.images.filter((_, j) => j !== i))} className="bg-transparent border-0 p-0 text-borgona text-[12px] font-semibold cursor-pointer underline underline-offset-2">Quitar</button>
                  <button type="button" disabled={i === product.images.length - 1} onClick={() => moveImg(i, 1)} aria-label="Mover después" className="w-7 h-7 bg-transparent border-0 text-borgona cursor-pointer disabled:opacity-25">→</button>
                </span>
              </figure>
            ))}
            <div className="flex-none w-[118px] aspect-[4/5] rounded-[12px] border-[1.5px] border-dashed border-[#d9aaa3] flex items-center justify-center p-2 [&_label]:px-3 [&_label]:text-[12px] [&_label]:min-h-[38px]">
              <UploadButton accept="image/*" multiple folder="productos" label="Foto" onUploaded={(url) => onChange({ ...product, images: [...product.images, { src: url, alt: product.name }] })} />
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="sr-only">Nombre de la pieza</span>
            <input ref={nameRef} value={product.name} onChange={(e) => set('name', e.target.value)} placeholder="Nombre de la pieza" className="w-full bg-transparent border-0 border-b-[1.5px] border-dashed border-[#e3c6bd] focus:border-borgona outline-none pb-1 font-display text-[38px] leading-tight text-borgona placeholder:text-[#c9a19c]" />
            <span className="text-[12px] text-vino">{isNew ? 'La dirección se crea con el nombre.' : `En la tienda: /producto/${product.slug}`}</span>
          </label>

          <div className="flex items-center gap-3">
            <label htmlFor={priceId} className="w-[64px] sm:w-[84px] text-[13px] font-semibold">Precio</label>
            <span className={`flex-1 flex items-center gap-2 h-12 px-4 rounded-[14px] border-[1.5px] bg-crema ${product.price === null ? 'border-[#c23b4e]' : 'border-[#e3c6bd]'} focus-within:border-borgona`}>
              <span className="text-[17px] font-semibold">$</span>
              <input id={priceId} type="number" inputMode="numeric" min={0} value={product.price ?? ''} onChange={(e) => set('price', e.target.value === '' ? null : Number(e.target.value))} placeholder="Escribe el precio" className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[17px] font-semibold text-borgona placeholder:font-medium placeholder:text-[#9a4d5a]" />
            </span>
          </div>
          {product.price === null && <p className="-mt-3 m-0 text-[12px] text-vino">Sin precio, tus clientas ven “Consultar precio”.</p>}

          <div className="flex items-center gap-3">
            <span className="w-[64px] sm:w-[84px] text-[13px] font-semibold">Estado</span>
            <div className="flex-1 grid grid-cols-3 p-1 rounded-full bg-[#fbefe8]" role="radiogroup" aria-label="Estado de la pieza">
              {STATUS.map((s) => (
                <button key={s.value} type="button" role="radio" aria-checked={product.status === s.value} onClick={() => set('status', s.value)} className={`min-h-[38px] rounded-full border-0 text-[12.5px] font-semibold cursor-pointer ${product.status === s.value ? 'bg-borgona text-crema' : 'bg-transparent text-borgona'}`}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="[&_label]:border-t-0">
            <Toggle label="Mostrar en el inicio" checked={product.featured} onChange={(v) => set('featured', v)} hint="El inicio muestra las primeras piezas destacadas." />
          </div>

          <Select label="Categoría en la tienda" value={product.section} onChange={(v) => set('section', v)} options={categories.map((c) => ({ value: c.id, label: c.hidden ? `${c.name} (oculta)` : c.name }))} />

          <details className="group rounded-[16px] border border-[#efdcd3] [&_summary::-webkit-details-marker]:hidden">
            <summary className="list-none flex items-center justify-between min-h-[50px] px-4 cursor-pointer text-[13.5px] font-semibold">
              Más detalles: medidas, material, descripción…
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#82001a" strokeWidth="2" className="transition-transform group-open:rotate-180" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
            </summary>
            <div className="px-4 pb-5 flex flex-col gap-5">
              <Text label="Resumen corto" value={product.short} onChange={(v) => set('short', v)} placeholder="Ej. Lona de algodón · 38 × 42 cm" />
              <Text label="Descripción" multiline value={product.description} onChange={(v) => set('description', v)} />
              <Text label="Medidas" value={product.dimensions} onChange={(v) => set('dimensions', v)} placeholder="Ej. 38 × 42 cm · asas de 60 cm" />
              <Text label="Material" value={product.material} onChange={(v) => set('material', v)} />
              <Text label="Técnica" value={product.technique} onChange={(v) => set('technique', v)} />
              <Select label="Tipo de pieza (define si pide talla o medida)" value={product.category} onChange={(v) => set('category', v)} options={TIPOS} />
              <Select label="El cliente elige" value={product.sizeLabel} onChange={(v) => set('sizeLabel', v)} options={[{ value: 'Talla', label: 'Talla' }, { value: 'Medida', label: 'Medida' }, { value: 'Tamaño', label: 'Tamaño' }]} />
              <Text
                label={`Opciones de ${product.sizeLabel.toLowerCase()}`}
                value={product.sizes.join(', ')}
                onChange={(v) => set('sizes', v.split(',').map((x) => x.trim()).filter(Boolean))}
                placeholder={product.sizeLabel === 'Talla' ? 'Ej. XS, S, M, L, XL' : 'Ej. 20 × 25 cm, 30 × 40 cm'}
                hint="Sepáralas con comas. Vacío si tiene una sola medida."
              />
              <Text label="Colección" value={product.collection} onChange={(v) => set('collection', v)} />
              <Text label="Código" value={product.code} onChange={(v) => set('code', v)} placeholder="Ej. JLT-TB-003" />
              <div className="[&_label]:border-t-0">
                <Toggle label="Acepta personalización" checked={product.personalizable} onChange={(v) => set('personalizable', v)} hint="Permite pedirla con nombre, frase o diseño a medida." />
              </div>
              <div className="flex flex-col gap-2">
                <span className="jl-label">Video (opcional)</span>
                {product.video && <video src={product.video} muted loop playsInline autoPlay className="w-full aspect-video object-contain rounded-[12px] bg-vino" />}
                <div className="flex items-center gap-4">
                  <UploadButton accept="video/mp4,video/webm" folder="videos" label={product.video ? 'Cambiar video' : 'Subir video'} onUploaded={(url) => set('video', url)} />
                  {product.video && <button type="button" onClick={() => set('video', null)} className="jl-link bg-transparent border-0 p-0 text-borgona text-[13px] font-semibold cursor-pointer">Quitar</button>}
                </div>
              </div>
              {product.images.length > 0 && (
                <div className="flex flex-col gap-3">
                  <span className="jl-label">Descripción de las fotos (para lectores de pantalla y Google)</span>
                  {product.images.map((img, i) => (
                    <input key={img.src + i} aria-label={`Descripción de la foto ${i + 1}`} value={img.alt} onChange={(e) => set('images', product.images.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} placeholder={`Foto ${i + 1}`} className="jl-field text-[13px]!" />
                  ))}
                </div>
              )}
              <NumberField label="Orden en la tienda" value={product.order} onChange={(v) => set('order', v ?? 10)} hint="Número menor aparece primero. También puedes usar las flechas de la tarjeta." />
            </div>
          </details>
        </div>

        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-[#efdcd3] text-[12.5px]">
          <button type="button" onClick={onDelete} className="bg-transparent border-0 p-0 text-[#a3122e] font-semibold cursor-pointer underline underline-offset-4">Eliminar pieza</button>
          <span className="flex items-center gap-2 text-vino">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#2f7a4a" strokeWidth="2.4" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
            Guardado en el borrador
          </span>
        </div>
      </aside>
    </>
  )
}
