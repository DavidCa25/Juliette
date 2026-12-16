/**
 * Avance de la carga de la vista 3D (de 0 a 1), compartido entre la precarga, el aviso de carga y el visor.
 * Vive aparte del visor para no arrastrar three.js: el aviso tiene que verse antes de que llegue esa descarga.
 *
 * Etapas: código del visor (hasta 15 %), modelo (hasta 80 %, según los bytes descargados),
 * preparación del estampado (88 %) y compilación de la gráfica (el visor avisa cuando termina).
 */
let value = 0
const listeners = new Set<() => void>()

export const progress3D = {
  get: () => value,
  /** Solo avanza: una segunda vista o una precarga repetida nunca hacen retroceder la barra. */
  set(v: number) {
    const next = Math.min(1, Math.max(value, v))
    if (next === value) return
    value = next
    listeners.forEach((l) => l())
  },
  /** Tras un error de red se puede volver a intentar desde cero. */
  reset() {
    value = 0
    listeners.forEach((l) => l())
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  },
}
