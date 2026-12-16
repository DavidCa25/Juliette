import { useCallback, useEffect, useRef, useState } from 'react'
import { DEFAULT_MEDIA, DEFAULT_TEXTS, SECTIONS, resolveHome, type HomeSettings, type SectionId } from '../lib/homeContent'
import type { AdminContent } from './client'
import { UploadButton } from './fields'

const label = (id: SectionId) => SECTIONS.find((s) => s.id === id)?.label ?? id
/** Nombre amable de cada campo para el panel derecho. */
const CAMPO: Record<string, string> = {
  eyebrow: 'Texto pequeño de arriba',
  titulo: 'Título',
  texto: 'Texto',
  boton: 'Botón',
  enlace: 'Enlace',
  sellos: 'Sellos (uno por línea)',
  frases: 'Frases (una por línea)',
  lista: 'Lista (uno por línea)',
  cita: 'Frase principal',
  firma: 'Firma',
}

/**
 * "Editar el sitio": el inicio real dentro de un marco, con los textos editables encima (como el personalizador
 * de WordPress). A la izquierda las secciones (ocultar y ordenar), a la derecha lo de la sección elegida.
 * Todo va al mismo borrador que Productos y sale con "Publicar cambios".
 */
export function EditorSitio({ draft, onChange }: { draft: AdminContent; onChange: (d: AdminContent) => void }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [selected, setSelected] = useState<SectionId>('portada')
  const [device, setDevice] = useState<'escritorio' | 'celular'>('escritorio')
  // La vista previa se dibuja al ancho real (escritorio 1280 px, celular 390 px) y se reduce para que quepa:
  // así el sitio se acomoda como en una computadora o un teléfono de verdad
  const box = useRef<HTMLDivElement>(null)
  const [boxW, setBoxW] = useState(900)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setBoxW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const vw = device === 'escritorio' ? 1280 : 390
  const scale = Math.min(1, (boxW - 24) / vw)
  const vh = Math.round(Math.min(window.innerHeight * 0.78, 900) / scale)
  const home = (draft.settings.home ?? {}) as HomeSettings
  const resolved = resolveHome(home)
  const homeRef = useRef(home)
  homeRef.current = home
  const draftRef = useRef(draft)
  draftRef.current = draft

  const setHome = useCallback(
    (patch: (h: HomeSettings) => HomeSettings) => {
      const d = draftRef.current
      onChange({ ...d, settings: { ...d.settings, home: patch((d.settings.home ?? {}) as HomeSettings) } })
    },
    [onChange],
  )
  const setText = useCallback(
    (key: string, value: string) =>
      setHome((h) => {
        const texts = { ...(h.texts ?? {}) }
        // Igual al original = no se guarda (así el inicio sigue los textos originales). Vacío sí se guarda mientras
        // se escribe; al publicar, un texto vacío vuelve al original.
        if (value === DEFAULT_TEXTS[key]) delete texts[key]
        else texts[key] = value
        return { ...h, texts }
      }),
    [setHome],
  )

  // Manda el borrador al sitio del marco cada vez que cambia
  const send = useCallback(() => frame.current?.contentWindow?.postMessage({ type: 'jl-home', home: homeRef.current, selected }, window.location.origin), [selected])
  useEffect(send, [send, home])

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return
      const d = e.data as { type?: string; key?: string; value?: string; section?: SectionId }
      if (d.type === 'jl-ready') send()
      if (d.type === 'jl-edit' && d.key && typeof d.value === 'string') setText(d.key, d.value)
      if (d.type === 'jl-select' && d.section) setSelected(d.section)
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [send, setText])

  const order = resolved.order
  const hidden = resolved.hidden
  const move = (id: SectionId, d: -1 | 1) => {
    const i = order.indexOf(id)
    const j = i + d
    if (j < 0 || j >= order.length) return
    const next = [...order]
    ;[next[i], next[j]] = [next[j], next[i]]
    setHome((h) => ({ ...h, order: next }))
  }
  const toggle = (id: SectionId) => setHome((h) => ({ ...h, hidden: hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id] }))
  const keys = Object.keys(DEFAULT_TEXTS).filter((k) => k.startsWith(`${selected}.`))
  const edited = keys.some((k) => home.texts?.[k] !== undefined) || (selected === 'portada' && Object.keys(home.media ?? {}).length > 0)
  const info = SECTIONS.find((s) => s.id === selected)!

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="m-0 font-display font-normal text-[clamp(36px,4vw,46px)] leading-none">Editar el sitio</h1>
          <p className="m-0 text-[13px] text-vino">Haz clic en cualquier texto del inicio y escribe encima. Ctrl+I pone una palabra en cursiva.</p>
        </div>
        <div className="flex p-1 rounded-full bg-[#2a0a10]" role="group" aria-label="Ver como">
          {(['escritorio', 'celular'] as const).map((d) => (
            <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)} className={`min-h-[36px] px-4 rounded-full border-0 text-[12.5px] font-semibold cursor-pointer ${device === d ? 'bg-crema text-[#2a0a10]' : 'bg-transparent text-crema'}`}>
              {d === 'escritorio' ? 'Escritorio' : 'Celular'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[250px_minmax(0,1fr)_290px] gap-4 items-start">
        <aside className="bg-[#fffaf5] border border-[#efdcd3] rounded-[20px] p-3 flex flex-col gap-1" aria-label="Secciones de la página">
          <span className="px-2 pt-1 pb-2 text-[11px] tracking-[2px] uppercase font-bold">Secciones del inicio</span>
          {order.map((id, i) => (
            <div key={id} className={`flex items-center gap-1 rounded-[12px] ${selected === id ? 'bg-borgona text-crema' : 'text-borgona'}`}>
              <button type="button" onClick={() => setSelected(id)} aria-current={selected === id} className={`flex-1 min-w-0 min-h-[42px] px-3 py-2 bg-transparent border-0 text-left text-[13px] leading-tight font-semibold cursor-pointer ${selected === id ? 'text-crema' : 'text-borgona'} ${hidden.includes(id) ? 'line-through opacity-60' : ''}`}>
                {label(id)}
              </button>
              <button type="button" onClick={() => move(id, -1)} disabled={i === 0} aria-label={`Subir ${label(id)}`} className="flex-none w-6 h-8 bg-transparent border-0 text-current cursor-pointer disabled:opacity-25">↑</button>
              <button type="button" onClick={() => move(id, 1)} disabled={i === order.length - 1} aria-label={`Bajar ${label(id)}`} className="flex-none w-6 h-8 bg-transparent border-0 text-current cursor-pointer disabled:opacity-25">↓</button>
              <button type="button" onClick={() => toggle(id)} aria-pressed={!hidden.includes(id)} aria-label={hidden.includes(id) ? `Mostrar ${label(id)}` : `Ocultar ${label(id)}`} title={hidden.includes(id) ? 'Oculta: tus clientas no la ven' : 'Visible'} className="flex-none w-8 h-8 mr-1 bg-transparent border-0 text-current cursor-pointer">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" className={hidden.includes(id) ? 'opacity-50' : ''}>
                  <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
                  <circle cx="12" cy="12" r="3" />
                  {hidden.includes(id) && <path d="M4 4l16 16" />}
                </svg>
              </button>
            </div>
          ))}
          <p className="m-0 px-2 pt-3 text-[11.5px] leading-[1.5] text-vino">Las flechas cambian el orden. El ojo oculta una sección sin borrarla.</p>
        </aside>

        <div ref={box} className="rounded-[20px] bg-[#e9dcd3] p-3 flex justify-center overflow-hidden" style={{ height: Math.round(vh * scale) + 24 }}>
          <div style={{ width: vw * scale, height: vh * scale }} className="flex-none">
            <iframe
              ref={frame}
              src="/?editar=1"
              title="Vista previa del inicio, editable"
              onLoad={send}
              style={{ width: vw, height: vh, transform: `scale(${scale})`, transformOrigin: 'top left' }}
              className="block border-0 bg-crema rounded-[12px] shadow-[0_20px_50px_-30px_rgba(42,10,16,.5)]"
            />
          </div>
        </div>

        <aside className="bg-[#fffaf5] border border-[#efdcd3] rounded-[20px] p-5 flex flex-col gap-4" aria-label={`Ajustes de ${info.label}`}>
          <div className="flex flex-col gap-1">
            <span className="text-[11px] tracking-[2px] uppercase font-bold text-vino">Sección</span>
            <b className="text-[19px]">{info.label}</b>
            <span className="text-[12.5px] leading-[1.5] text-vino">{info.hint}</span>
          </div>
          <label className="flex items-center justify-between gap-4 text-[13.5px] font-semibold cursor-pointer">
            Mostrar esta sección
            <input type="checkbox" role="switch" checked={!hidden.includes(selected)} onChange={() => toggle(selected)} className="w-5 h-5 accent-[#82001a] cursor-pointer" />
          </label>

          {selected === 'portada' && (
            <div className="flex flex-col gap-3">
              <span className="jl-label">Video de la portada</span>
              <video src={resolved.media['portada.video']} poster={resolved.media['portada.poster']} muted loop playsInline autoPlay className="w-full aspect-[4/5] max-h-[220px] object-contain rounded-[12px] bg-vino" />
              <div className="flex flex-wrap gap-2 [&_label]:min-h-[38px] [&_label]:px-4 [&_label]:text-[12.5px]">
                <UploadButton accept="video/mp4,video/webm" folder="videos" label="Cambiar video" onUploaded={(url) => setHome((h) => ({ ...h, media: { ...(h.media ?? {}), 'portada.video': url } }))} />
                <UploadButton accept="image/*" folder="ajustes" label="Cambiar portada" onUploaded={(url) => setHome((h) => ({ ...h, media: { ...(h.media ?? {}), 'portada.poster': url } }))} />
              </div>
              <span className="text-[11.5px] text-vino">La portada es la imagen que se ve mientras carga el video.</span>
            </div>
          )}

          {keys.length > 0 && (
            <details className="rounded-[14px] border border-[#efdcd3] [&_summary::-webkit-details-marker]:hidden" open={keys.some((k) => /\.(sellos|frases|lista)$/.test(k))}>
              <summary className="list-none min-h-[44px] px-3 flex items-center justify-between cursor-pointer text-[13px] font-semibold">
                Textos de esta sección
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#82001a" strokeWidth="2" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
              </summary>
              <div className="px-3 pb-3 flex flex-col gap-3">
                {keys.map((k) => {
                  const field = k.split('.')[1]
                  const value = home.texts?.[k] ?? DEFAULT_TEXTS[k]
                  const multi = value.length > 60 || value.includes('\n')
                  return (
                    <label key={k} className="flex flex-col gap-1">
                      <span className="text-[11.5px] font-semibold">{CAMPO[field] ?? field}</span>
                      {multi ? (
                        <textarea value={value} rows={Math.min(7, value.split('\n').length + 1)} onChange={(e) => setText(k, e.target.value)} className="w-full rounded-[10px] border border-[#e3c6bd] bg-crema px-3 py-2 text-[13px] text-borgona leading-[1.5] resize-y outline-none focus:border-borgona" />
                      ) : (
                        <input value={value} onChange={(e) => setText(k, e.target.value)} className="w-full h-10 rounded-[10px] border border-[#e3c6bd] bg-crema px-3 text-[13px] text-borgona outline-none focus:border-borgona" />
                      )}
                    </label>
                  )
                })}
                <span className="text-[11.5px] text-vino">Escribe *así* para poner palabras en cursiva.</span>
              </div>
            </details>
          )}

          {edited && (
            <button
              type="button"
              onClick={() => {
                if (!window.confirm(`¿Volver a los textos originales de ${info.label}?`)) return
                setHome((h) => ({
                  ...h,
                  texts: Object.fromEntries(Object.entries(h.texts ?? {}).filter(([k]) => !k.startsWith(`${selected}.`))),
                  media: selected === 'portada' ? Object.fromEntries(Object.entries(h.media ?? {}).filter(([k]) => !(k in DEFAULT_MEDIA))) : h.media,
                }))
              }}
              className="self-start bg-transparent border-0 p-0 text-borgona text-[12.5px] font-semibold underline underline-offset-4 cursor-pointer"
            >
              Volver a los textos originales
            </button>
          )}
        </aside>
      </div>
    </div>
  )
}
