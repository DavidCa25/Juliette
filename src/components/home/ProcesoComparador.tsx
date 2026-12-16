import { useEffect, useRef, useState, type CSSProperties } from 'react'

/**
 * Sección Proceso: "del boceto a la pieza" en una sola imagen que se desliza.
 * Debajo está el boceto y encima la pieza terminada; la línea del centro descubre una u otra.
 *
 * - Se arrastra con el dedo o el mouse en cualquier punto de la foto (el scroll vertical sigue funcionando en celular)
 *   y con el teclado (flechas), porque debajo hay un <input type="range"> accesible.
 * - Tocar un paso mueve la línea a esa etapa.
 * - Al entrar en pantalla da un pequeño vaivén para mostrar que se puede deslizar (no con movimiento reducido).
 *
 * Para cambiar las fotos basta con reemplazar estos dos archivos (mismo encuadre, proporción 4:5).
 */
const BOCETO = '/media/proceso_boceto.webp'
const PIEZA = '/media/still_polillas.webp'

const pasos = [
  { t: 'Boceto', d: 'Idea, composición y paleta antes de tocar la tela. Te lo enviamos para que lo apruebes.', at: 6 },
  { t: 'Pintura a mano', d: 'Capas de pintura textil, trazo por trazo.', at: 50 },
  { t: 'Revisión y entrega', d: 'Fijado, control de calidad y presentación con tarjetas.', at: 94 },
]
const pasoEn = (pos: number) => (pos < 30 ? 0 : pos < 72 ? 1 : 2)

export function ProcesoComparador() {
  const [pos, setPos] = useState(50)
  // Solo se anima el movimiento cuando lo pide un paso o el vaivén inicial; al arrastrar sigue al dedo sin retraso
  const [suave, setSuave] = useState(false)
  const frame = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = frame.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let timers: number[] = []
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        setSuave(true)
        timers = [window.setTimeout(() => setPos(28), 350), window.setTimeout(() => setPos(50), 1250), window.setTimeout(() => setSuave(false), 2200)]
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      timers.forEach((t) => window.clearTimeout(t))
    }
  }, [])

  const arrastre = useRef(false)
  const desdePuntero = (clientX: number) => {
    const r = frame.current!.getBoundingClientRect()
    setPos(Math.round(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100))))
  }

  const activo = pasoEn(pos)
  const mover: CSSProperties = suave ? { transition: 'clip-path .9s var(--ease-expo), left .9s var(--ease-expo)' } : {}

  return (
    <div className="flex flex-wrap gap-[clamp(40px,7vw,110px)] items-center">
      <div
        ref={frame}
        onPointerDown={(e) => {
          arrastre.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          setSuave(false)
          desdePuntero(e.clientX)
        }}
        onPointerMove={(e) => arrastre.current && desdePuntero(e.clientX)}
        onPointerUp={() => (arrastre.current = false)}
        onPointerCancel={() => (arrastre.current = false)}
        style={{ touchAction: 'pan-y' }}
        className="relative flex-[1_1_380px] max-w-[560px] mx-auto aspect-[4/5] rounded-t-full rounded-b-[28px] overflow-hidden bg-vino select-none cursor-ew-resize outline-offset-4 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-borgona"
      >
        <img src={BOCETO} alt="Boceto a lápiz de una tote con polillas" loading="lazy" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
        <img
          src={PIEZA}
          alt="La misma tote, ya pintada a mano"
          loading="lazy"
          draggable={false}
          className="absolute inset-0 w-full h-full object-cover"
          style={{ ...mover, clipPath: `inset(0 0 0 ${pos}%)` }}
        />
        <div aria-hidden="true" className="absolute inset-y-0 w-[2px] -ml-px bg-crema shadow-[0_0_0_1px_rgba(95,39,45,.25)] pointer-events-none" style={{ ...mover, left: `${pos}%` }}>
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-crema shadow-[0_10px_30px_-10px_rgba(42,10,16,.6)] flex items-center justify-center gap-1">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#82001a" strokeWidth="2.4" strokeLinecap="round"><path d="M15 5l-7 7 7 7" /></svg>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#82001a" strokeWidth="2.4" strokeLinecap="round"><path d="M9 5l7 7-7 7" /></svg>
          </span>
        </div>
        <span className="pointer-events-none absolute left-4 bottom-4 sm:left-6 sm:bottom-6 px-3 py-2 rounded-full bg-crema/95 text-[10.5px] tracking-[2px] font-bold">BOCETO</span>
        <span className="pointer-events-none absolute right-4 bottom-4 sm:right-6 sm:bottom-6 px-3 py-2 rounded-full bg-borgona text-crema text-[10.5px] tracking-[2px] font-bold">PIEZA TERMINADA</span>
        <input
          type="range"
          min={0}
          max={100}
          value={pos}
          onChange={(e) => {
            setSuave(false)
            setPos(Number(e.target.value))
          }}
          aria-label="Desliza para comparar el boceto con la pieza terminada"
          aria-valuetext={`${pos}% pieza terminada · ${pasos[activo].t}`}
          className="sr-only"
        />
      </div>

      <div className="flex-[1_1_380px] min-w-0 flex flex-col gap-7">
        <p className="m-0 jl-eyebrow">Proceso</p>
        <h2 className="m-0 font-display font-light text-[clamp(46px,5.2vw,80px)] leading-[.95]">
          Del boceto
          <br />a la <span className="italic">pieza</span>
        </h2>
        <p className="m-0 text-[15px] leading-[1.7] max-w-[440px]">Desliza sobre la tote para ver cómo un trazo a lápiz se convierte en una pieza pintada a mano.</p>
        <ol className="m-0 p-0 list-none flex flex-col gap-2">
          {pasos.map((p, i) => (
            <li key={p.t}>
              <button
                type="button"
                aria-pressed={i === activo}
                onClick={() => {
                  setSuave(true)
                  setPos(p.at)
                }}
                className={`w-full text-left border-0 rounded-[18px] px-5 py-4 flex gap-4 items-center cursor-pointer transition-colors duration-500 ${i === activo ? 'bg-borgona text-crema' : 'bg-transparent text-borgona hover:bg-rosa/50'}`}
              >
                <span className={`flex-none w-[10px] h-[10px] rounded-full ${i === activo ? 'bg-rosa' : 'bg-borgona/25'}`} />
                <span className="flex flex-col gap-1">
                  <span className="text-[17px] font-semibold">{p.t}</span>
                  <span className="text-[14px] leading-[1.55]">{p.d}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
