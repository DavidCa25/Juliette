/**
 * Vista 3D con carga de marca. Este archivo no importa three.js: se muestra al instante y el visor llega después.
 *
 * Mientras el visor se descarga y se prepara, quien lo usa deja la vista plana del diseño debajo, atenuada
 * (es el mismo diseño, así el cliente nunca ve un recuadro vacío) y aquí encima se ve el isotipo de Julietté
 * dentro de un anillo que se llena con el avance real de la descarga.
 * Cuando el 3D está listo, `onReady(true)` avisa para desvanecer la vista plana mientras aparece la 3D.
 */
import { Suspense, lazy, useEffect, useState, useSyncExternalStore, type ComponentProps } from 'react'
import { ISOTIPO_VIEWBOX, IsotipoPaths } from '../brand/Isotipo'
import { progress3D } from './progress3d'
import type TotePiece from './Tote3D'

const load = () => {
  progress3D.set(0.03)
  return import('./Tote3D').then((m) => {
    progress3D.set(0.15)
    return m
  })
}
const Tote3D = lazy(load)

/** Descarga y prepara el visor y el modelo por adelantado (al acercarse al botón "3D" o con el navegador libre). */
export const preload3D = (kind?: unknown) => {
  // También se usa directo como manejador de eventos: en ese caso llega el evento y se precarga la tote
  load()
    .then((m) => m.preload(typeof kind === 'string' ? kind : 'tote'))
    .catch(() => undefined)
}

type Props = Omit<ComponentProps<typeof TotePiece>, 'onStatus'> & {
  /** `true` cuando el 3D ya se ve; `false` mientras carga o si el navegador no puede mostrarlo. */
  onReady?: (ready: boolean) => void
}

export function Vista3D({ onReady, ...props }: Props) {
  const [status, setStatus] = useState<'cargando' | 'listo' | 'error'>('cargando')
  return (
    <>
      <Suspense fallback={null}>
        <Tote3D
          {...props}
          onStatus={(s) => {
            setStatus(s)
            onReady?.(s === 'listo')
          }}
        />
      </Suspense>
      <Cargando3D visible={status === 'cargando'} />
    </>
  )
}

/** Aviso de carga con el isotipo de la marca y el avance real. */
export function Cargando3D({ visible }: { visible: boolean }) {
  const p = useSyncExternalStore(progress3D.subscribe, progress3D.get, progress3D.get)
  // Si la red se detiene un momento, la barra sigue avanzando despacio sin pasar de la etapa en curso:
  // así nunca parece congelada, y en cuanto llegan datos reales manda el avance real
  const [creep, setCreep] = useState(0)
  useEffect(() => {
    if (!visible) return
    const t = window.setInterval(() => {
      const r = progress3D.get()
      const cap = r < 0.15 ? 0.14 : r < 0.8 ? 0.78 : 0.97
      setCreep((c) => Math.max(c, r) + (cap - Math.max(c, r)) * 0.035)
    }, 350)
    return () => window.clearInterval(t)
  }, [visible])
  // Al terminar, la barra se llena mientras el aviso se desvanece
  const pct = visible ? Math.max(4, Math.min(99, Math.round(Math.max(p, creep) * 100))) : 100
  // Anillo de avance: el trazo se completa con el porcentaje
  const R = 60
  const C = 2 * Math.PI * R
  return (
    <div aria-hidden={!visible} className={`pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-500 ${visible ? 'opacity-100' : 'opacity-0'}`}>
      <div role="status" aria-live="polite" className="flex flex-col items-center gap-4 text-crema text-center px-4">
        <div className="relative w-[clamp(92px,24vmin,132px)] aspect-square">
          <svg viewBox="0 0 132 132" className="absolute inset-0 w-full h-full -rotate-90" aria-hidden="true">
            <circle cx="66" cy="66" r={R} fill="none" stroke="rgba(253,246,238,.18)" strokeWidth="3" />
            <circle cx="66" cy="66" r={R} fill="none" stroke="#fdf6ee" strokeWidth="3" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} className="transition-[stroke-dashoffset] duration-700 ease-out" />
          </svg>
          {/* Un punto rosa recorre el anillo: aunque la red se detenga, se nota que sigue trabajando */}
          <svg viewBox="0 0 132 132" className={`${visible ? 'jl-orbit' : ''} absolute inset-0 w-full h-full`} aria-hidden="true">
            <circle cx="66" cy="6" r="3.5" fill="#fad9cd" />
          </svg>
          <svg viewBox={ISOTIPO_VIEWBOX} className={`${visible ? 'jl-breathe' : ''} absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[40%] h-[52%]`} aria-hidden="true">
            <IsotipoPaths color="#fdf6ee" />
          </svg>
        </div>
        <div className="flex flex-col items-center gap-[6px]">
          <span className="whitespace-nowrap font-display italic text-[clamp(20px,2.3vw,28px)] leading-none">Dándole volumen</span>
          <span className="whitespace-nowrap text-[10.5px] tracking-[2px] uppercase font-semibold text-rosa tabular-nums">{pct}% · tu pieza en 3D</span>
        </div>
      </div>
    </div>
  )
}
