/**
 * Vista 3D con carga de marca. Este archivo no importa three.js: se muestra al instante y el visor llega después.
 *
 * Mientras el visor se descarga y se prepara, quien lo usa deja la vista plana del diseño debajo
 * (es el mismo diseño, así el cliente nunca ve un recuadro vacío) y aquí encima se ve el moño de Julietté
 * meciéndose, un brillo que recorre la pieza y el avance real de la descarga.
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
  return (
    <div aria-hidden={!visible} className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${visible ? 'opacity-100' : 'opacity-0'}`}>
      {/* Brillo que recorre la vista previa: indica que la pieza "se está convirtiendo" en 3D */}
      <div className="absolute inset-0 overflow-hidden rounded-[inherit]">
        {visible && <div className="jl-sheen absolute inset-y-0 left-0 w-[45%] bg-[linear-gradient(90deg,transparent,rgba(253,246,238,.16),transparent)]" />}
      </div>
      <div role="status" aria-live="polite" className="absolute inset-x-0 bottom-[5%] flex justify-center px-4">
        <div className="flex items-center gap-2 sm:gap-3 pl-2 sm:pl-2.5 pr-3 sm:pr-4 py-1.5 sm:py-2 rounded-full bg-crema text-borgona shadow-[0_14px_34px_-14px_rgba(42,10,16,.75)]">
          <svg viewBox={ISOTIPO_VIEWBOX} className={`${visible ? 'jl-sway' : ''} w-7 h-7 sm:w-9 sm:h-9 flex-none`} aria-hidden="true">
            <IsotipoPaths color="#82001a" />
          </svg>
          <div className="flex flex-col gap-[6px]">
            <span className="text-[10px] sm:text-[11px] font-bold tracking-[1.4px] sm:tracking-[1.6px] uppercase leading-none whitespace-nowrap">
              Preparando<span className="hidden sm:inline"> tu pieza</span> en 3D
            </span>
            <span className="block h-[3px] rounded-full bg-borgona/15 overflow-hidden">
              <span className="block h-full rounded-full bg-borgona transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
            </span>
          </div>
          <span className="w-[32px] sm:w-[38px] flex-none text-right tabular-nums text-[11px] sm:text-[12px] font-semibold">{pct}%</span>
        </div>
      </div>
    </div>
  )
}
