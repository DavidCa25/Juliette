import { useCallback, useLayoutEffect, type CSSProperties, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { customPricing, site } from '../config/site'
import { defaultDesign, describeDesign, designLook, fitFor, forOrder, withStrokesFor, fonts, motifs, occasions, palettes, placements, sizes, surfaces, type Design } from '../data/design'
import { money, readJSON, writeJSON } from '../lib/format'
import { openWhatsApp } from '../lib/whatsapp'
import { track } from '../lib/analytics'
import { usePageMeta } from '../lib/usePageMeta'
import { useCart } from '../state/cart'
import { MotifArt, ToteCanvas, shrinkImage, svgToPng } from '../components/disena/ToteCanvas'
import { PaintStudio } from '../components/disena/PaintStudio'

// La vista 3D (three.js + modelo) se descarga aparte: en segundo plano o al abrirla
import { Vista3D, preload3D } from '../components/disena/Vista3D'
import { Arrow, Star, btnPrimary, container } from '../components/ui'
import { Aviso, AvisoOpciones, agendaNotes, fitCopy } from '../components/Aviso'

const KEY = 'jl-design-v1'
const steps = [
  { id: 'lienzo', label: 'Pieza', q: '¿Sobre qué pintamos?', hint: 'Julietté pinta procesos, no solo bolsas. Elige la pieza que quieres convertir en arte; si imaginas otra, cuéntanos en los detalles.' },
  { id: 'inspiracion', label: 'Motivo', q: '¿Qué te inspira?', hint: 'Elige el motivo que dará vida a tu pieza. Todo se pinta a mano, así que el resultado final tendrá su propio carácter.' },
  { id: 'color', label: 'Color', q: 'Elige tu paleta', hint: 'Los tonos con los que trabajaremos el pincel. Puedes cambiarla cuantas veces quieras.' },
  { id: 'palabras', label: 'Palabras', q: '¿Quieres escribir algo?', hint: 'Un nombre, una fecha, una frase que solo tú entiendes. Opcional.' },
  { id: 'detalles', label: 'Detalles', q: 'Últimos detalles', hint: 'Cuéntanos para qué es y cuándo la necesitas. Si tienes una referencia, súbela aquí.' },
  { id: 'pieza', label: 'Tu pieza', q: 'Tu pieza está lista para pintarse', hint: 'Revisa tu diseño. Te enviaremos un boceto para aprobar antes de tocar la tela.' },
] as const

function Choice({ active, onClick, children, className = '', label }: { active: boolean; onClick: () => void; children: ReactNode; className?: string; label?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={label}
      onClick={onClick}
      className={`jl-opt relative text-left bg-transparent cursor-pointer border text-borgona transition-colors duration-500 ${active ? 'border-borgona bg-rosa/60' : 'border-borgona/25 hover:border-borgona'} ${className}`}
    >
      {children}
      {active && <Star size={14} color="#82001a" className="jl-pop absolute top-3 right-3" />}
    </button>
  )
}

export default function Disena() {
  usePageMeta('Diseña la tuya', 'Crea tu propia tote bag pintada a mano: elige motivo, paleta y palabras, y recibe un boceto antes de pintarla.')
  const [design, setDesignRaw] = useState<Design>(() => {
    const saved = { ...defaultDesign, ...readJSON<Partial<Design>>(KEY, {}) }
    // Diseños guardados con piezas que ya no existen (ej. la chamarra de mezclilla) pasan a la opción más cercana
    if (!surfaces.some((x) => x.id === saved.surface)) saved.surface = String(saved.surface).startsWith('chamarra') ? 'sudadera-beige' : defaultDesign.surface
    return saved
  })
  // Todo cambio pasa por aquí: si cambia el motivo o el tipo de pieza, cada uno conserva sus propios trazos
  const setDesign = useCallback((u: Design | ((d: Design) => Design)) => setDesignRaw((d) => withStrokesFor(d, typeof u === 'function' ? u(d) : u)), [])
  const [step, setStep] = useState(0)
  const [saved, setSaved] = useState(false)
  const [uploadError, setUploadError] = useState<null | { title: string; accent: string; body: string }>(null)
  // Avisos: qué falta y a dónde seguir cuando se resuelva
  type After = number | 'cart' | 'whatsapp'
  const [fitAsk, setFitAsk] = useState<After | null>(null)
  const [refAsk, setRefAsk] = useState<number | null>(null)
  const [refSkip, setRefSkip] = useState(false)
  const [resume, setResume] = useState<After | null>(null)
  const [oops, setOops] = useState(false)
  const [fitError, setFitError] = useState(false)
  const [garmentOpen, setGarmentOpen] = useState(false)
  // Estudio de pintura a mano (ventana a pantalla completa)
  const [studioOpen, setStudioOpen] = useState(false)
  const [view3d, setView3d] = useState(false)
  // La vista plana se queda a la vista hasta que el 3D ya se ve (nunca un recuadro vacío mientras carga)
  const [ready3d, setReady3d] = useState(false)
  const designRef = useRef<SVGSVGElement>(null)
  const getDesignSvg = useCallback(() => designRef.current, [])
  const [busy, setBusy] = useState(false)
  // En escritorio el estudio ocupa exactamente el alto que queda bajo el encabezado: sin scroll para ver la pieza y los pasos
  const workRef = useRef<HTMLDivElement>(null)
  const [workH, setWorkH] = useState<number | null>(null)
  useLayoutEffect(() => {
    const fit = () => {
      const el = workRef.current
      if (el) setWorkH(Math.round(window.innerHeight - (el.getBoundingClientRect().top + window.scrollY)))
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  const svgRef = useRef<SVGSVGElement>(null)
  const headRef = useRef<HTMLHeadingElement>(null)
  const { add } = useCart()

  useEffect(() => {
    writeJSON(KEY, design)
    setSaved(true)
    const t = window.setTimeout(() => setSaved(false), 1400)
    return () => window.clearTimeout(t)
  }, [design])

  useEffect(() => {
    track('design_start')
  }, [])

  // Selector de prenda: se cierra con Esc y lleva el foco al diálogo
  useEffect(() => {
    if (!garmentOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setGarmentOpen(false)
    window.addEventListener('keydown', onKey)
    window.requestAnimationFrame(() => document.querySelector<HTMLElement>('[role=dialog] button')?.focus())
    return () => window.removeEventListener('keydown', onKey)
  }, [garmentOpen])

  const set = <K extends keyof Design>(k: K, v: Design[K]) => setDesign((d) => ({ ...d, [k]: v }))
  const pickSurface = (id: Design['surface']) => {
    const opts = fitFor(id)?.options ?? []
    setDesign((d) => ({ ...d, surface: id, fit: opts.includes(d.fit) ? d.fit : '' }))
    setFitError(false)
  }
  // Tarjetas del primer paso: la sudadera (beige o negra) es una sola tarjeta; el color se elige en una ventana
  const pieceCards = surfaces.filter((x) => x.id !== 'sudadera-negra')
  const fit = fitFor(design.surface)
  const missingFit = !!fit && !fit.options.includes(design.fit)
  const go = (i: number) => {
    const next = Math.max(0, Math.min(steps.length - 1, i))
    // La talla, medida o tamaño se elige antes de seguir
    if (next > 0 && missingFit) {
      setFitError(true)
      setFitAsk(next)
      return
    }
    // "Mi idea" necesita una imagen de referencia (o que la clienta elija que la sorprendan)
    if (steps[step].id === 'inspiracion' && next > step && design.motif === 'mi-idea' && !design.reference && !refSkip) {
      setRefAsk(next)
      return
    }
    if (next !== step) track('design_step', { step: steps[next].id, surface: design.surface })
    setStep(next)
    window.requestAnimationFrame(() => headRef.current?.focus())
  }
  const s = steps[step]
  const palette = palettes.find((p) => p.id === design.palette)!.colors
  const surface = surfaces.find((x) => x.id === design.surface) ?? surfaces[0]
  const garment = surface.kind === 'sudadera'
  // Con el estudio abierto, la vista 3D de atrás se apaga (no se ve y gastaría gráfica)
  const show3d = view3d && surface.kind === 'tote' && !studioOpen
  const designVersion = useMemo(() => designLook(design), [design])
  useEffect(() => {
    if (!show3d) setReady3d(false)
  }, [show3d])
  // Con la tote elegida, la vista 3D se descarga y prepara en segundo plano cuando el navegador está libre:
  // así el botón "3D" abre al instante. No se hace con ahorro de datos o conexiones lentas.
  const isTote = surface.kind === 'tote'
  useEffect(() => {
    if (!isTote) return
    const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
    if (net?.saveData || /2g/.test(net?.effectiveType ?? '')) return
    const run = () => preload3D()
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: 5000 })
      return () => window.cancelIdleCallback(id)
    }
    const t = window.setTimeout(run, 2500)
    return () => window.clearTimeout(t)
  }, [isTote])
  const strokeCount = design.strokes?.length ?? 0
  const hasTwoSides = surface.kind === 'tote' || surface.kind === 'agenda' || surface.kind === 'sudadera'
  const estimate =
    customPricing.base === null ? null : customPricing.base + (design.text.trim() && customPricing.text ? customPricing.text : 0) + (design.back && customPricing.back ? customPricing.back : 0)

  async function onUpload(f?: File) {
    setUploadError(null)
    if (!f) return
    if (!f.type.startsWith('image/')) return setUploadError({ title: 'Ese archivo', accent: 'no es una foto', body: 'Sube una imagen JPG, PNG o WEBP: una foto, una captura o un dibujo escaneado.' })
    if (f.size > 12 * 1024 * 1024) return setUploadError({ title: 'Esta foto', accent: 'viene muy cargada', body: 'Pesa más de 12 MB. Prueba con una captura de pantalla o una versión más ligera.' })
    try {
      const data = await shrinkImage(f)
      setDesign((d) => ({ ...d, reference: data, motif: d.motif === 'solo-texto' ? 'mi-idea' : d.motif }))
      if (refAsk !== null) {
        setResume(refAsk)
        setRefAsk(null)
      }
    } catch {
      setUploadError({ title: 'No pudimos', accent: 'leer esta foto', body: 'Prueba con otra imagen o con una captura de pantalla de la misma.' })
    }
  }

  // Cuando un aviso se resuelve, se sigue a donde iba la clienta
  useEffect(() => {
    if (resume === null || missingFit) return
    const r = resume
    setResume(null)
    if (r === 'cart') addToCart()
    else if (r === 'whatsapp') sendWhatsApp()
    else go(r)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resume, missingFit])

  const referenceUpload = (
    <div className="flex flex-col gap-3">
      <span className="jl-label">{design.motif === 'mi-idea' ? 'Tu imagen de referencia' : 'Imagen de referencia (opcional)'}</span>
      <label htmlFor="jl-ref" className="flex items-center gap-5 border border-dashed border-borgona rounded-[22px] p-5 cursor-pointer hover:bg-rosa/40 transition-colors">
        {design.reference ? (
          <img src={design.reference} alt="Tu referencia" className="w-16 h-20 object-cover rounded-t-full" />
        ) : (
          <span className="w-16 h-20 rounded-t-full bg-rosa flex items-center justify-center"><Star size={18} color="#82001a" /></span>
        )}
        <span className="flex flex-col gap-1">
          <span className="text-[15px] font-semibold">{design.reference ? 'Cambiar imagen' : 'Subir una imagen'}</span>
          <span className="text-[13px]">Se envía con tu pedido para que Julietté la vea antes de bocetar.</span>
        </span>
      </label>
      <input id="jl-ref" type="file" accept="image/*" className="sr-only" onChange={(e) => { onUpload(e.target.files?.[0]); e.target.value = '' }} />
      {design.reference && (
        <button type="button" onClick={() => set('reference', null)} className="jl-link self-start bg-transparent border-0 p-0 text-borgona text-[13px] font-semibold cursor-pointer">
          Quitar imagen
        </button>
      )}
    </div>
  )

  async function download() {
    if (!svgRef.current) return
    setBusy(true)
    try {
      const url = await svgToPng(svgRef.current, 1200)
      const a = document.createElement('a')
      a.href = url
      a.download = 'mi-diseno-juliette.jpg'
      a.click()
    } finally {
      setBusy(false)
    }
  }

  async function addToCart() {
    if (missingFit) return setFitAsk('cart')
    if (!svgRef.current) return
    setBusy(true)
    try {
      const thumb = await svgToPng(svgRef.current, 360)
      track('design_complete', { via: 'carrito', surface: design.surface, motif: design.motif, palette: design.palette })
      add({ kind: 'custom', name: `${surface.name} a medida`, image: thumb, design: forOrder(design), unitPrice: estimate, qty: 1 })
    } catch {
      setOops(true)
    } finally {
      setBusy(false)
    }
  }

  function sendWhatsApp() {
    if (missingFit) return setFitAsk('whatsapp')
    track('design_complete', { via: 'whatsapp', surface: design.surface, motif: design.motif, palette: design.palette })
    openWhatsApp(['Hola, Julietté. Creé este diseño en su sitio y me gustaría un boceto:', '', ...describeDesign(design).map((l) => `• ${l}`)].join('\n'))
  }

  const loading3d = show3d && !ready3d
  return (
    <div
      ref={workRef}
      style={workH ? ({ '--jl-work': `${workH}px` } as CSSProperties) : undefined}
      className={`${container} pt-2 lg:pt-3 pb-4 lg:pb-6 lg:h-[var(--jl-work,calc(100dvh-150px))] lg:min-h-[600px] flex flex-col lg:grid lg:grid-cols-[minmax(0,1.38fr)_minmax(380px,1fr)] gap-4 lg:gap-10`}
    >
      {/* Vista previa: en escritorio ocupa todo el alto disponible; en celular, casi media pantalla */}
      <div className="jl-studio relative flex-none h-[min(36svh,320px)] sm:h-[min(56svh,520px)] lg:h-full rounded-[24px] lg:rounded-[28px] overflow-hidden">
        <Star size={20} color="#fad9cd" className="jl-star absolute left-[7%] top-[22%]" />
        <Star size={13} color="#fdf6ee" className="jl-star absolute right-[9%] top-[30%]" delay="1.3s" />
        <Star size={16} color="#fad9cd" className="jl-star absolute right-[12%] bottom-[18%]" delay="2.2s" />
        <div className="absolute left-5 top-4 lg:left-8 lg:top-7 z-10 flex flex-col gap-[6px] pointer-events-none">
          <h1 className="m-0 text-[10.5px] lg:text-[11px] tracking-[3px] uppercase font-semibold text-rosa">Diseña la tuya</h1>
          <span className="hidden sm:block font-display italic text-crema text-[clamp(24px,2.3vw,34px)] leading-none">Tu pieza, en vivo</span>
        </div>
        {surface.kind === 'tote' && (
          <div className="absolute top-3 right-3 lg:top-6 lg:right-6 z-10 flex p-1 rounded-full bg-[#2a0a10]/60" role="group" aria-label="Tipo de vista">
            {[
              { v: false, l: 'Plano' },
              { v: true, l: '3D' },
            ].map((o) => (
              <button
                key={o.l}
                type="button"
                aria-pressed={view3d === o.v}
                // Al acercarse al botón "3D" se empieza a descargar el modelo para que abra casi al instante
                onPointerEnter={o.v ? preload3D : undefined}
                onFocus={o.v ? preload3D : undefined}
                onTouchStart={o.v ? preload3D : undefined}
                onClick={() => {
                  setView3d(o.v)
                  if (o.v) track('design_step', { step: 'vista-3d', surface: design.surface })
                }}
                className={`h-9 px-4 rounded-full border-0 text-[12px] font-semibold tracking-[1px] cursor-pointer transition-colors ${view3d === o.v ? 'bg-crema text-borgona' : 'bg-transparent text-crema'}`}
              >
                {o.l}
              </button>
            ))}
          </div>
        )}
        <div className="absolute inset-x-4 top-14 bottom-12 lg:top-24 lg:bottom-16 flex items-center justify-center">
          {/* La pieza se ajusta al alto disponible, conservando su proporción */}
          <div className="relative h-full max-w-full aspect-[600/740]">
            <div aria-hidden={show3d && ready3d} className={`transition-[opacity,visibility] duration-500 ${show3d && ready3d ? 'opacity-0 invisible' : loading3d ? 'opacity-30' : ''}`}>
              <ToteCanvas ref={svgRef} design={design} />
            </div>
            {show3d && <Vista3D kind={surface.kind} getDesignSvg={getDesignSvg} version={designVersion} surface={design.surface} onReady={setReady3d} />}
          </div>
        </div>
        {show3d && (
          <div className="hidden" aria-hidden="true">
            <ToteCanvas ref={designRef} design={design} layer="design" />
          </div>
        )}
        <div className="absolute left-5 right-5 bottom-3 lg:left-8 lg:right-8 lg:bottom-6 z-10 flex items-center justify-between gap-4 text-[12px] lg:text-[13px] font-semibold">
          <div className="flex gap-5 lg:gap-7">
            <button type="button" onClick={download} disabled={busy} className="jl-link bg-transparent border-0 p-0 text-crema cursor-pointer">
              Descargar mi boceto
            </button>
            <button type="button" onClick={() => { setDesign(defaultDesign); go(0) }} className="jl-link bg-transparent border-0 p-0 text-crema cursor-pointer">
              Empezar de nuevo
            </button>
          </div>
          <span className="hidden sm:inline text-[10.5px] tracking-[2px] uppercase text-rosa">Vista previa · ilustrativa</span>
        </div>
      </div>

      {/* Pasos: en escritorio el contenido largo se desplaza dentro de esta columna y los botones quedan fijos abajo */}
      <div className="min-w-0 flex flex-col lg:h-full lg:min-h-0">
        <div className="flex items-baseline justify-between gap-4 text-[10.5px] lg:text-[11px] tracking-[2px] uppercase font-semibold">
          <span>
            Paso {step + 1} de {steps.length}
            <span className="lg:hidden"> · {s.label}</span>
          </span>
          <span aria-live="polite" className={`text-vino transition-opacity duration-500 ${saved ? 'opacity-100' : 'opacity-0'}`}>Guardado</span>
        </div>
        <ol className="m-0 mt-3 p-0 list-none grid grid-cols-6 gap-[6px]" aria-label="Pasos">
          {steps.map((st, i) => (
            <li key={st.id}>
              <button type="button" onClick={() => go(i)} aria-current={i === step ? 'step' : undefined} aria-label={`Paso ${i + 1}: ${st.label}`} className="w-full min-h-[24px] bg-transparent border-0 p-0 text-left text-borgona cursor-pointer flex flex-col gap-2">
                <span className={`h-[3px] rounded-full transition-colors duration-500 ${i <= step ? 'bg-borgona' : 'bg-borgona/20'}`} />
                <span className={`hidden lg:inline text-[10.5px] tracking-[1.2px] uppercase truncate ${i === step ? 'font-bold' : 'font-medium opacity-70'}`}>{st.label}</span>
              </button>
            </li>
          ))}
        </ol>

        <div key={s.id} className="jl-fade mt-4 lg:mt-6 flex flex-col gap-1 lg:gap-2">
          <h2 ref={headRef} tabIndex={-1} className="m-0 font-display font-light text-[clamp(28px,3.2vw,48px)] leading-[1] outline-none">
            {s.q}
          </h2>
          <p className="m-0 text-[12.5px] lg:text-[14px] leading-[1.55] max-w-[520px] line-clamp-2 lg:line-clamp-none">{s.hint}</p>
        </div>

        <div key={`body-${s.id}`} className="jl-fade mt-3 lg:mt-5 lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:-mx-2 lg:px-2 lg:pb-3" style={{ animationDelay: '.08s' }}>
            {s.id === 'lienzo' && (
              <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-px-5 -mx-5 px-5 pb-1 lg:mx-0 lg:px-0 lg:pb-0 lg:grid lg:grid-cols-3 lg:overflow-visible">
                {pieceCards.map((sf) => {
                  // La sudadera es una sola tarjeta: al tocarla se abre una ventana para elegir el color
                  const isGarment = sf.kind === 'sudadera'
                  const current = isGarment ? (garment ? surface.id : 'sudadera-beige') : sf.id
                  return (
                    <Choice
                      key={sf.id}
                      active={isGarment ? garment : design.surface === sf.id}
                      onClick={() => (isGarment ? setGarmentOpen(true) : pickSurface(sf.id))}
                      className="w-[118px] flex-none snap-start lg:w-auto rounded-[18px] p-2 flex flex-col gap-2"
                    >
                      <span className="jl-studio rounded-[13px] overflow-hidden h-[92px] lg:h-[clamp(92px,15vh,150px)] pt-2 flex justify-center" aria-hidden="true">
                        <span className="block h-full aspect-[600/740]"><ToteCanvas design={{ ...design, surface: current }} /></span>
                      </span>
                      <span className="flex flex-col gap-[2px] px-1 pb-1">
                        <span className="text-[13px] font-semibold leading-tight">{isGarment ? 'Sudadera' : sf.name}</span>
                        <span className="text-[11px] leading-snug">{isGarment ? (garment ? surface.name : 'Beige o negra') : sf.sub}</span>
                      </span>
                    </Choice>
                  )
                })}
              </div>
            )}
            {s.id === 'lienzo' && garment && (
              <p className="jl-fade m-0 mt-6 text-[14px]">
                <strong>{surface.name}</strong> ·{' '}
                <button type="button" onClick={() => setGarmentOpen(true)} className="jl-link bg-transparent border-0 p-0 text-borgona text-[14px] font-semibold cursor-pointer">
                  Cambiar color
                </button>
              </p>
            )}
            {fit && (() => {
              const c = fitCopy(fit.label, surface.kind)
              const short = design.fit.split(' · ')[0]
              const label = missingFit
                ? `Elige ${fit.label === 'Talla' ? 'una talla' : fit.label === 'Medida' ? 'una medida' : 'un tamaño'}`
                : design.fit === 'Llevo mi propia prenda'
                  ? 'Continuar con mi prenda'
                  : fitAsk === 'cart'
                    ? `Agregar en ${fit.label === 'Talla' ? 'talla ' : ''}${short}`
                    : `Continuar con ${fit.label === 'Talla' ? 'talla ' : ''}${short}`
              return (
                <Aviso
                  open={fitAsk !== null}
                  onClose={() => setFitAsk(null)}
                  eyebrow="Un detalle antes de pintar"
                  title={c.title}
                  accent={c.accent}
                  body={c.body}
                  primary={{ label, disabled: missingFit, onClick: () => { setResume(fitAsk); setFitAsk(null); setFitError(false) } }}
                  secondary={{ label: 'Ahora no', onClick: () => setFitAsk(null) }}
                >
                  <AvisoOpciones options={fit.options} value={design.fit} onPick={(o) => set('fit', o)} notes={surface.kind === 'agenda' ? agendaNotes : undefined} />
                </Aviso>
              )
            })()}
            <Aviso
              open={refAsk !== null}
              onClose={() => setRefAsk(null)}
              eyebrow="Falta un detalle"
              title="Nos falta"
              accent="tu musa"
              body="Una foto de tu mascota, tu lugar favorito o esa idea que no sale de tu cabeza. Con ella la pintamos tal como la imaginas."
              secondary={{ label: 'Prefiero que me sorprendan', onClick: () => { setRefSkip(true); setResume(refAsk); setRefAsk(null) } }}
            >
              <label htmlFor="jl-ref-aviso" className="flex flex-col items-center justify-center gap-2 min-h-[150px] rounded-[20px] border-[1.5px] border-dashed border-borgona/45 bg-white/70 cursor-pointer text-[14px] font-semibold hover:bg-rosa/40 transition-colors focus-within:outline-2 focus-within:outline-borgona">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="M21 16l-5-5-9 9" /></svg>
                Subir foto
                <span className="text-[12px] font-normal text-vino">JPG, PNG o WEBP, hasta 12 MB</span>
                <input id="jl-ref-aviso" type="file" accept="image/*" className="sr-only" onChange={(e) => { onUpload(e.target.files?.[0]); e.target.value = '' }} />
              </label>
            </Aviso>
            <Aviso
              open={!!uploadError}
              onClose={() => setUploadError(null)}
              title={uploadError?.title ?? ''}
              accent={uploadError?.accent}
              body={uploadError?.body}
              primary={{ label: 'Elegir otra foto', onClick: () => { setUploadError(null); document.getElementById(refAsk !== null ? 'jl-ref-aviso' : 'jl-ref')?.click() } }}
              secondary={{ label: 'Ahora no', onClick: () => setUploadError(null) }}
            />
            <Aviso
              open={oops}
              tone="vino"
              onClose={() => setOops(false)}
              title="Se nos"
              accent="corrió la pintura"
              body="Algo falló al guardar tu diseño. No te preocupes: sigue a salvo en este dispositivo."
              primary={{ label: 'Intentar de nuevo', onClick: () => { setOops(false); addToCart() } }}
              secondary={{ label: 'Enviarlo por WhatsApp', onClick: () => { setOops(false); sendWhatsApp() } }}
            />
            <PaintStudio open={studioOpen} onClose={() => setStudioOpen(false)} design={design} setDesign={setDesign} palette={surface.dark ? ['#fdf6ee', ...palette] : palette} surfaceName={surface.name} fabric={surface.fabric} kind={surface.kind} />
            {garmentOpen && createPortal(
              <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#2a0a10]/55 jl-fade" onClick={() => setGarmentOpen(false)}>
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="jl-garment-title"
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.key === 'Escape' && setGarmentOpen(false)}
                  className="w-full max-w-[520px] max-h-[90vh] overflow-y-auto bg-crema text-borgona rounded-[28px] p-6 sm:p-8 flex flex-col gap-6 shadow-[0_30px_80px_-20px_rgba(42,10,16,.6)]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex flex-col gap-1">
                      <h3 id="jl-garment-title" className="m-0 font-display font-light text-[34px] leading-none">Elige tu sudadera</h3>
                      <p className="m-0 text-[13px]">Con gorro y bolsa canguro, pintada a mano.</p>
                    </div>
                    <button type="button" onClick={() => setGarmentOpen(false)} aria-label="Cerrar" className="w-10 h-10 rounded-full border border-borgona/30 bg-transparent text-borgona text-[18px] leading-none cursor-pointer flex-none">
                      ×
                    </button>
                  </div>
                  {(['sudadera'] as const).map((kind) => (
                    <div key={kind} className="flex flex-col gap-3">
                                            <div className="grid grid-cols-2 gap-3">
                        {surfaces
                          .filter((x) => x.kind === kind)
                          .map((x) => (
                            <Choice
                              key={x.id}
                              active={design.surface === x.id}
                              onClick={() => {
                                pickSurface(x.id)
                                setGarmentOpen(false)
                              }}
                              className="rounded-[20px] p-2 flex flex-col gap-2"
                              label={x.name}
                            >
                              <span className="jl-studio rounded-[14px] overflow-hidden px-2 pt-2 block" aria-hidden="true">
                                <ToteCanvas design={{ ...design, surface: x.id }} showPedestal={false} />
                              </span>
                              <span className="flex items-center gap-2 px-1 pb-1 text-[14px] font-semibold">
                                <span className="w-4 h-4 rounded-full border border-borgona/30 flex-none" style={{ background: x.fabric }} />
                                {x.dark ? 'Negra' : 'Beige'}
                              </span>
                            </Choice>
                          ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>,
              document.body,
            )}
            {s.id === 'lienzo' && fit && (
              <fieldset id="jl-fit" key={design.surface} className="jl-fade m-0 mt-8 p-0 border-0 flex flex-col gap-3">
                <legend className="pb-3 jl-label">{fit.label}</legend>
                <div className="flex flex-wrap gap-2">
                  {fit.options.map((o) => (
                    <button
                      key={o}
                      type="button"
                      aria-pressed={design.fit === o}
                      onClick={() => {
                        set('fit', o)
                        setFitError(false)
                      }}
                      className={`jl-opt min-h-[46px] min-w-[54px] px-4 rounded-full border text-[14px] font-semibold cursor-pointer transition-colors ${design.fit === o ? 'bg-borgona text-crema border-borgona' : 'bg-transparent text-borgona border-borgona/40 hover:border-borgona'}`}
                    >
                      {o}
                    </button>
                  ))}
                </div>
                <p role={fitError ? 'alert' : undefined} className={`m-0 text-[13px] leading-[1.6] ${fitError ? 'font-semibold' : ''}`}>
                  {fitError ? `Elige ${fit.label === 'Talla' ? 'una talla' : fit.label === 'Medida' ? 'una medida' : 'un tamaño'} para continuar.` : fit.hint}
                </p>
              </fieldset>
            )}

            {s.id === 'inspiracion' && (
              <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-px-5 -mx-5 px-5 pb-1 lg:mx-0 lg:px-0 lg:pb-0 lg:grid lg:grid-cols-3 lg:overflow-visible">
                {motifs.map((m) => (
                  <Choice key={m.id} active={design.motif === m.id} onClick={() => { set('motif', m.id); if (m.id === 'lienzo') setStudioOpen(true) }} className="w-[118px] flex-none snap-start lg:w-auto rounded-[18px] p-3 flex flex-col gap-2">
                    <svg viewBox="-130 -140 260 280" className="w-full h-[60px] lg:h-[clamp(64px,9vh,100px)]" aria-hidden="true">
                      {m.id === 'solo-texto' ? (
                        <text textAnchor="middle" dominantBaseline="middle" fontFamily="'Pinyon Script', cursive" fontSize={74} fill={palette[0]}>Aa</text>
                      ) : (
                        <MotifArt motif={m.id} colors={palette} reference={design.reference} />
                      )}
                    </svg>
                    <span className="flex flex-col gap-[2px]">
                      <span className="text-[13px] font-semibold leading-tight">{m.name}</span>
                      <span className="text-[11px] leading-snug">{m.sub}</span>
                    </span>
                  </Choice>
                ))}
              </div>
            )}
            {s.id === 'inspiracion' && design.motif === 'mi-idea' && <div className="mt-6 jl-fade">{referenceUpload}</div>}
            {s.id === 'inspiracion' && (
              <div className="jl-fade mt-6 rounded-[24px] border border-borgona/30 bg-rosa/30 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-col gap-1 max-w-[340px]">
                  <span className="jl-label">Estudio de pintura</span>
                  <span className="text-[13px] leading-[1.6]">
                    {design.motif === 'lienzo' ? 'Pinta tu pieza desde cero' : 'Agrega tus propios trazos encima del motivo'}: pincel, acuarela, aerosol, caligrafía, stickers y más.
                    {strokeCount > 0 && <strong> Llevas {strokeCount} trazos.</strong>}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  {strokeCount > 0 && (
                    <button type="button" onClick={() => set('strokes', [])} className="jl-link bg-transparent border-0 p-0 text-borgona text-[13px] font-semibold cursor-pointer">
                      Borrar trazos
                    </button>
                  )}
                  <button type="button" onClick={() => setStudioOpen(true)} className="inline-flex items-center gap-[10px] min-h-[48px] px-6 rounded-full bg-borgona text-crema border-0 text-[14px] font-semibold cursor-pointer">
                    {strokeCount > 0 ? 'Seguir pintando' : 'Abrir estudio'} <Arrow />
                  </button>
                </div>
              </div>
            )}

            {s.id === 'color' && (
              <div className="flex flex-col gap-8">
                <div className="grid grid-cols-2 gap-3">
                  {palettes.map((p) => (
                    <Choice key={p.id} active={design.palette === p.id} onClick={() => set('palette', p.id)} className="rounded-[22px] p-5 flex items-center gap-4">
                      <span className="flex -space-x-2" aria-hidden="true">
                        {p.colors.map((c, i) => (
                          <span key={i} className="w-9 h-9 rounded-full border-2 border-crema" style={{ background: c }} />
                        ))}
                      </span>
                      <span className="text-[15px] font-semibold">{p.name}</span>
                    </Choice>
                  ))}
                </div>
                <div className="flex flex-col gap-3">
                  <span className="jl-label">Tamaño del motivo</span>
                  <div className="grid grid-cols-3 gap-3">
                    {sizes.map((z) => (
                      <Choice key={z.id} active={design.size === z.id} onClick={() => set('size', z.id)} className="rounded-full min-h-[52px] px-4 text-center text-[14px] font-semibold">
                        {z.name}
                      </Choice>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {s.id === 'palabras' && (
              <div className="flex flex-col gap-8">
                <div className="flex flex-col gap-2">
                  <label htmlFor="jl-texto" className="jl-label">Tu texto</label>
                  <input id="jl-texto" value={design.text} maxLength={24} onChange={(e) => set('text', e.target.value)} placeholder="Ej. Romance, Sofía, 14.02" className="jl-field font-display text-[28px]!" autoComplete="off" />
                  <span className="text-[12px] self-end">{design.text.length}/24</span>
                </div>
                <div className="flex flex-col gap-3">
                  <span className="jl-label">Estilo de letra</span>
                  <div className="grid grid-cols-3 gap-3">
                    {fonts.map((f) => (
                      <Choice key={f.id} active={design.font === f.id} onClick={() => set('font', f.id)} className="rounded-[22px] min-h-[96px] px-3 py-4 flex flex-col items-center justify-center gap-2 text-center">
                        <span style={{ fontFamily: f.family, fontStyle: f.style, fontWeight: f.weight, textTransform: f.transform, fontSize: f.id === 'script' ? 34 : f.id === 'moderna' ? 18 : 30, lineHeight: 1 }}>{design.text.trim() ? design.text.slice(0, 10) : 'Julietté'}</span>
                        <span className="text-[12px] font-semibold">{f.name}</span>
                      </Choice>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-3">
                  <span className="jl-label">Ubicación</span>
                  <div className="grid grid-cols-3 gap-3">
                    {placements.map((p) => (
                      <Choice key={p.id} active={design.placement === p.id} onClick={() => set('placement', p.id)} className="rounded-full min-h-[52px] px-4 text-center text-[14px] font-semibold">
                        {p.name}
                      </Choice>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {s.id === 'detalles' && (
              <div className="flex flex-col gap-8">
                <div className="flex flex-col gap-3">
                  <span className="jl-label">¿Para quién es?</span>
                  <div className="flex flex-wrap gap-2">
                    {occasions.map((o) => (
                      <Choice key={o} active={design.occasion === o} onClick={() => set('occasion', design.occasion === o ? '' : o)} className="rounded-full min-h-[46px] px-5 text-[14px] font-semibold">
                        {o}
                      </Choice>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="flex flex-col gap-2">
                    <label htmlFor="jl-fecha" className="jl-label">¿Para cuándo?</label>
                    <input id="jl-fecha" type="date" value={design.date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => set('date', e.target.value)} className="jl-field" />
                  </div>
                  {hasTwoSides && (
                    <div className="flex flex-col gap-2">
                      <span className="jl-label">Diseño en</span>
                      <div className="grid grid-cols-2 gap-2 pt-2">
                        <Choice active={!design.back} onClick={() => set('back', false)} className="rounded-full min-h-[46px] px-3 text-center text-[13px] font-semibold">Solo frente</Choice>
                        <Choice active={design.back} onClick={() => set('back', true)} className="rounded-full min-h-[46px] px-3 text-center text-[13px] font-semibold">Frente y reverso</Choice>
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  <label htmlFor="jl-notas" className="jl-label">Cuéntanos tu historia</label>
                  <textarea id="jl-notas" rows={3} maxLength={500} value={design.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Qué significa para ti, colores que no deben faltar, detalles que imaginas…" className="jl-field resize-y" />
                </div>
                {referenceUpload}
              </div>
            )}

            {s.id === 'pieza' && (
              <div className="flex flex-col gap-8">
                <ul className="m-0 p-0 list-none border-b border-borgona">
                  {describeDesign(design).map((l) => (
                    <li key={l} className="flex gap-4 py-[14px] border-t border-borgona text-[15px]">
                      <Star size={12} color="#82001a" className="mt-[5px] flex-none" />
                      {l}
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap justify-between gap-4 text-[15px]">
                  <span>Precio estimado</span>
                  <span className="font-semibold">{estimate === null ? 'Se cotiza con tu boceto' : `Desde ${money(estimate)}`}</span>
                </div>
                <p className="m-0 text-[13px] leading-[1.7]">
                  Tiempo de elaboración: {site.leadDays.custom} días hábiles tras aprobar el boceto. Para iniciar se solicita {site.depositPercent > 0 ? `un anticipo de ${site.depositPercent}%` : 'un anticipo'}. Consulta los <Link to="/terminos" className="underline underline-offset-4">términos</Link> y la <Link to="/reembolsos" className="underline underline-offset-4">política de cambios</Link> para piezas personalizadas.
                </p>
                <div className="flex flex-col gap-4">
                  <button type="button" onClick={addToCart} disabled={busy} className={`${btnPrimary} w-full min-h-[60px]`}>
                    Agregar mi diseño al carrito <Arrow />
                  </button>
                  <button type="button" onClick={sendWhatsApp} className="jl-link self-center bg-transparent border-0 p-0 text-borgona text-[14px] font-semibold cursor-pointer">
                    o enviarlo directo por WhatsApp
                  </button>
                </div>
              </div>
            )}
          </div>

        {/* En celular la barra queda pegada abajo de la pantalla; en escritorio, al pie de la columna */}
        <div className="sticky bottom-0 z-20 -mx-5 px-5 py-3 mt-5 bg-crema border-t border-borgona/20 lg:static lg:mx-0 lg:px-0 lg:py-0 lg:pt-4 lg:mt-3 lg:border-borgona flex items-center justify-between gap-4">
          <button type="button" onClick={() => go(step - 1)} disabled={step === 0} className="jl-link min-h-[44px] bg-transparent border-0 p-0 text-borgona text-[15px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
            Atrás
          </button>
          {estimate !== null && step < steps.length - 1 && <span className="hidden sm:inline text-[13px]">Desde <strong>{money(estimate)}</strong></span>}
          {step < steps.length - 1 && (
            <button type="button" onClick={() => go(step + 1)} className={btnPrimary}>
              {step === steps.length - 2 ? 'Ver mi pieza' : 'Siguiente'} <Arrow />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
