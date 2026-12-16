/**
 * Vista 3D de las piezas: el cliente la gira con el dedo o el mouse y ve su diseño estampado al frente.
 * Con `paint`, además se puede pintar y poner stickers directo sobre la pieza en 3D.
 *
 * Rendimiento (por qué no se traba):
 * - three.js y el modelo se descargan en segundo plano cuando el navegador está libre, o al acercarse al botón "3D".
 * - Todo el trabajo pesado se hace una sola vez por modelo y queda en memoria: recortar el área del estampado
 *   (solo con los triángulos del frente, no los 20 mil) y medir la pieza. Cambiar de vista o regresar es instantáneo.
 * - Los shaders se compilan en paralelo (`compileAsync`) antes del primer cuadro: abrir el 3D ya no congela la página.
 * - Solo se dibuja cuando algo cambia y la vista está en pantalla; fuera de pantalla queda en pausa.
 * - La resolución interna se ajusta sola si el equipo no alcanza 60 cuadros por segundo.
 * - El diseño se vuelve a estampar cuando el navegador está libre y nunca a media vuelta.
 */
import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js'
import type { Stroke } from '../../data/design'
import { progress3D } from './progress3d'
import { DESIGN_BOX, serializeWithFonts, type DrawTool } from './ToteCanvas'

/** Modelo 3D de cada tipo de pieza. Para agregar otra pieza basta con sumar su archivo aquí. */
const MODELS: Record<string, string> = { tote: '/media/3d/tote.glb' }
/** Tono de la tela que se multiplica sobre la textura original (lona natural). */
const tints: Record<string, string> = { 'tote-natural': '#ffffff', 'tote-negra': '#3a3434', 'tote-mezclilla': '#86a7cc' }

export const has3D = (kind: string) => kind in MODELS

/** Espera a que el navegador esté libre (sin pasar de `timeout`) para no competir con lo que el cliente está haciendo. */
const idle = (timeout = 600) =>
  new Promise<void>((res) => (typeof window.requestIdleCallback === 'function' ? window.requestIdleCallback(() => res(), { timeout }) : setTimeout(res, 1)))

/** Todo lo que se calcula una sola vez por modelo y se comparte entre las vistas 3D de la página. */
type Prepared = {
  scene: THREE.Object3D
  size: THREE.Vector3
  frontZ: number
  decalGeo: THREE.BufferGeometry
  decalCenter: THREE.Vector3
  decalW: number
  decalH: number
}

const cache = new Map<string, Promise<Prepared>>()
function prepare(kind: string): Promise<Prepared> {
  const url = MODELS[kind]
  if (!url) return Promise.reject(new Error('Sin modelo 3D'))
  let p = cache.get(url)
  if (!p) {
    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    // Si el servidor no informa el tamaño (descarga comprimida), se usa el peso aproximado del modelo
    const onProgress = (e: ProgressEvent) => progress3D.set(0.15 + 0.65 * Math.min(1, e.loaded / (e.total || 400_000)))
    p = loader.loadAsync(url, onProgress).then(async (gltf) => {
      progress3D.set(0.8)
      await idle()
      const root = gltf.scene
      let mesh: THREE.Mesh | null = null
      root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && !mesh) mesh = o as THREE.Mesh
      })
      if (!mesh) throw new Error('Modelo sin malla')
      const m = mesh as THREE.Mesh
      // Centra el modelo y ubica el frente del cuerpo (sin asas) para estampar el diseño
      const box = new THREE.Box3().setFromObject(root)
      root.position.sub(box.getCenter(new THREE.Vector3()))
      root.updateMatrixWorld(true)
      const size = box.getSize(new THREE.Vector3())
      const pos = m.geometry.getAttribute('position')
      const v = new THREE.Vector3()
      let bodyTop = -Infinity
      let frontZ = -Infinity
      for (let i = 0; i < pos.count; i += 3) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld)
        if (Math.abs(v.x) > size.x * 0.38) bodyTop = Math.max(bodyTop, v.y)
        if (Math.abs(v.x) < size.x * 0.15 && v.y < 0) frontZ = Math.max(frontZ, v.z)
      }
      const bottom = -size.y / 2
      const bodyH = bodyTop - bottom
      const decalW = size.x * 0.8
      const decalH = Math.min(bodyH * 0.9, (decalW * BH) / BW)
      const decalCenter = new THREE.Vector3(0, bottom + bodyH * 0.5, frontZ)
      await idle()
      const decalGeo = new DecalGeometry(frontPatch(m, decalCenter, decalW, decalH), decalCenter, new THREE.Euler(0, 0, 0), new THREE.Vector3(decalW, decalH, size.z * 1.2))
      progress3D.set(0.88)
      return { scene: root, size, frontZ, decalGeo, decalCenter, decalW, decalH }
    })
    p.catch(() => {
      cache.delete(url)
      progress3D.reset()
    })
    cache.set(url, p)
  }
  return p
}

/**
 * Solo los triángulos del frente que caen dentro del área del estampado, ya en coordenadas del mundo.
 * Recortar el estampado contra unos cientos de triángulos en lugar de todo el modelo es decenas de veces más rápido.
 */
function frontPatch(m: THREE.Mesh, c: THREE.Vector3, w: number, h: number) {
  const pos = m.geometry.getAttribute('position')
  const nor = m.geometry.getAttribute('normal')
  const index = m.geometry.getIndex()
  const nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld)
  const count = index ? index.count : pos.count
  const P: number[] = []
  const N: number[] = []
  const a = new THREE.Vector3()
  const n = new THREE.Vector3()
  const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  const idx = [0, 0, 0]
  const mx = w * 0.55
  const my = h * 0.55
  for (let i = 0; i < count; i += 3) {
    let inside = false
    for (let k = 0; k < 3; k++) {
      idx[k] = index ? index.getX(i + k) : i + k
      tri[k].fromBufferAttribute(pos, idx[k]).applyMatrix4(m.matrixWorld)
      if (Math.abs(tri[k].x - c.x) < mx && Math.abs(tri[k].y - c.y) < my && tri[k].z > c.z - w) inside = true
    }
    if (!inside) continue
    for (let k = 0; k < 3; k++) {
      a.copy(tri[k])
      P.push(a.x, a.y, a.z)
      n.fromBufferAttribute(nor, idx[k]).applyMatrix3(nm).normalize()
      N.push(n.x, n.y, n.z)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3))
  const patch = new THREE.Mesh(g)
  patch.updateMatrixWorld(true)
  return patch
}

/** Descarga y prepara el modelo por adelantado (al pasar sobre el botón "3D" o cuando el navegador está libre). */
export function preload(kind = 'tote') {
  prepare(kind).catch(() => undefined)
}

/** Sombra suave bajo la pieza: la "asienta" en el fondo en lugar de dejarla flotando. */
function contactShadow(w: number, d: number) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(0,0,0,0.55)')
  g.addColorStop(0.45, 'rgba(0,0,0,0.28)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = new THREE.CanvasTexture(c)
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })
  const geo = new THREE.PlaneGeometry(w, d)
  const mesh = new THREE.Mesh(geo, mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.renderOrder = -1
  return { mesh, dispose: () => [tex, mat, geo].forEach((o) => o.dispose()) }
}

const [BX, BY, BW, BH] = DESIGN_BOX
// 768 px de ancho: nítido para el tamaño en pantalla y casi la mitad de datos que subir a la gráfica
const TEX_W = 768
const TEX_H = Math.round((TEX_W * BH) / BW)

/** Convierte la capa del diseño (SVG) en una imagen con fondo transparente. */
async function rasterize(svg: SVGSVGElement) {
  const clone = svg.cloneNode(true) as SVGSVGElement
  clone.setAttribute('width', String(TEX_W))
  clone.setAttribute('height', String(TEX_H))
  const url = URL.createObjectURL(new Blob([await serializeWithFonts(clone)], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode().catch(() => {
      throw new Error('No se pudo preparar el diseño')
    })
    const canvas = document.createElement('canvas')
    canvas.width = TEX_W
    canvas.height = TEX_H
    canvas.getContext('2d')!.drawImage(img, 0, 0, TEX_W, TEX_H)
    return canvas
  } finally {
    URL.revokeObjectURL(url)
  }
}

type Props = {
  kind: string
  surface: string
  getDesignSvg: () => SVGSVGElement | null
  version: string
  /** Si se pasa, se puede pintar sobre la pieza (los trazos usan las mismas herramientas del estudio). */
  paint?: DrawTool
  /** Avisa cuando la vista está lista (o falló) para que quien la muestra quite la vista previa y el aviso de carga. */
  onStatus?: (s: 'cargando' | 'listo' | 'error') => void
}

export default function Tote3D({ kind, surface, getDesignSvg, version, paint, onStatus }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const api = useRef<{ applyDesign: (c: HTMLCanvasElement) => void; tint: (hex: string) => void } | null>(null)
  const paintRef = useRef<DrawTool | undefined>(paint)
  paintRef.current = paint
  const [status, setStatus] = useState<'cargando' | 'listo' | 'error'>('cargando')
  // Lo necesario para dejar la pieza terminada (color y diseño) antes de mostrarla
  const getSvgRef = useRef(getDesignSvg)
  getSvgRef.current = getDesignSvg
  const versionRef = useRef(version)
  versionRef.current = version
  const surfaceRef = useRef(surface)
  surfaceRef.current = surface
  /** Versión del diseño que ya está estampada: evita volver a estamparla justo al aparecer. */
  const stamped = useRef<string | null>(null)
  // "Arrastra para girarla" se va en cuanto el cliente la gira (o a los pocos segundos): la pieza ocupa casi todo el recuadro
  const [hint, setHint] = useState(true)
  const onStatusRef = useRef(onStatus)
  onStatusRef.current = onStatus
  useEffect(() => onStatusRef.current?.(status), [status])
  const painting = !!paint

  useEffect(() => {
    const el = host.current
    if (!el) return
    let disposed = false
    let renderer: THREE.WebGLRenderer
    const dpr = window.devicePixelRatio || 1
    try {
      // Suavizado de bordes siempre activo: sin él, las orillas de la tela y las asas se ven dentadas
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    } catch {
      setStatus('error')
      return
    }
    // Hasta 1.5× en pantallas de alta densidad: con el suavizado de bordes ya se ve nítido, y 2× cuesta casi el doble
    // en un lienzo de este tamaño. Baja sola a 1× si el equipo no alcanza
    const maxRatio = Math.min(1.5, dpr)
    let ratio = maxRatio
    renderer.setPixelRatio(ratio)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    // Tono "neutral" (el de los visores de producto): respeta los colores del diseño en lugar de lavar los rojos
    renderer.toneMapping = THREE.NeutralToneMapping
    renderer.toneMappingExposure = 1
    const canvas = renderer.domElement
    canvas.style.display = 'block'
    canvas.style.touchAction = 'none'
    canvas.style.opacity = '0'
    canvas.style.transition = 'opacity .45s ease'
    el.appendChild(canvas)

    const scene = new THREE.Scene()
    // Iluminación de estudio: la tela es mate, así que basta un mapa de entorno pequeño (64 px en lugar de 256)
    const pmrem = new THREE.PMREMGenerator(renderer)
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04, 0.1, 100, { size: 64 }).texture
    pmrem.dispose()
    scene.environment = envTex
    // Luz suave y casi de frente, con un relleno del otro lado: la textura del modelo ya trae sus propias sombras,
    // así que una luz lateral fuerte "quema" un costado de la tela
    scene.environmentIntensity = 0.75
    const key = new THREE.DirectionalLight(0xffffff, 0.95)
    key.position.set(0.25, 1.1, 1.6)
    const fill = new THREE.DirectionalLight(0xfff1e8, 0.35)
    fill.position.set(-1, 0.4, 0.9)
    scene.add(key, fill, new THREE.HemisphereLight(0xfff4ea, 0x5f272d, 0.5))

    const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 10)
    const controls = new OrbitControls(camera, canvas)
    controls.enablePan = false
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.minPolarAngle = Math.PI / 2 - 0.45
    controls.maxPolarAngle = Math.PI / 2 + 0.25
    // Al abrir da una vuelta corta para mostrar que se puede girar, y luego se queda quieta (sin gastar gráfica)
    const autoSpin = !paintRef.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    controls.autoRotate = false
    controls.autoRotateSpeed = 2.4
    let spinUntil = 0
    let spinTimer = 0
    let hintTimer = 0
    let dragging = false
    controls.addEventListener('start', () => {
      controls.autoRotate = false
      dragging = true
      setHint(false)
    })
    controls.addEventListener('end', () => {
      dragging = false
      // Si un cambio de diseño esperó a que terminara el giro, se estampa ahora
      if (pendingDesign) {
        const c = pendingDesign
        pendingDesign = null
        api.current?.applyDesign(c)
      }
    })
    if (paintRef.current) {
      // Al pintar: giro más suave y sin poder voltearla de espaldas, para que el frente siempre quede a la vista
      controls.rotateSpeed = 0.55
      controls.minAzimuthAngle = -1.05
      controls.maxAzimuthAngle = 1.05
    }

    // ---- Dibujo bajo demanda: solo cuando hay cambios y la vista está en pantalla ----
    let ready = false
    let dirty = true
    let visible = true
    let raf = 0
    let liveTexture: THREE.CanvasTexture | null = null
    let texDirty = false
    let pendingDesign: HTMLCanvasElement | null = null
    // Calidad adaptable: si muchos cuadros tardan más de lo debido, se baja un escalón la resolución interna
    let last = 0
    let slow = 0
    let samples = 0
    const frame = (now: number) => {
      raf = 0
      if (disposed || !ready || !visible || document.hidden) {
        last = 0
        return
      }
      if (controls.autoRotate && spinUntil && now > spinUntil) controls.autoRotate = false
      if (last) {
        samples++
        if (now - last > 24) slow++
        if (samples >= 40) {
          if (slow > 16 && ratio > 1) {
            ratio = Math.max(1, ratio - 0.5)
            renderer.setPixelRatio(ratio)
            resize()
          } else if (slow > 16) controls.autoRotate = false
          samples = 0
          slow = 0
        }
      }
      const moved = controls.update()
      if (texDirty && liveTexture) {
        // La textura se sube a la gráfica como mucho una vez por cuadro, aunque haya varios movimientos
        liveTexture.needsUpdate = true
        texDirty = false
        dirty = true
      }
      if (moved || dirty) {
        renderer.render(scene, camera)
        dirty = false
      }
      // Sigue animando solo mientras gira sola o la inercia del arrastre se está deteniendo.
      // Ojo: controls.update() avisa 'change', que ya pudo pedir el siguiente cuadro; pedir otro aquí duplicaba
      // los cuadros en cada vuelta (2, 4, 8…) y era lo que trababa el giro.
      if (moved || controls.autoRotate) {
        last = now
        if (!raf) raf = requestAnimationFrame(frame)
      } else last = 0
    }
    const invalidate = () => {
      dirty = true
      if (!raf) raf = requestAnimationFrame(frame)
    }
    controls.addEventListener('change', invalidate)
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) invalidate()
    })
    io.observe(el)
    const onVis = () => !document.hidden && invalidate()
    document.addEventListener('visibilitychange', onVis)
    // Si el sistema le quita la gráfica a la página (pasa en celulares con muchas pestañas), se recupera sola
    const onLost = (e: Event) => e.preventDefault()
    const onRestored = () => invalidate()
    canvas.addEventListener('webglcontextlost', onLost)
    canvas.addEventListener('webglcontextrestored', onRestored)

    const resize = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      renderer.setSize(w, h, false)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      camera.aspect = w / Math.max(1, h)
      camera.updateProjectionMatrix()
      invalidate()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    const owned: { dispose: () => void }[] = [envTex]
    const teardownPaint: (() => void)[] = []

    prepare(kind)
      .then(async (prep) => {
        if (disposed) return
        const { size, frontZ, decalCenter, decalW, decalH } = prep
        // Copia del modelo en caché: la geometría y las texturas se comparten, el material es propio
        const model = prep.scene.clone(true)
        let mesh: THREE.Mesh | null = null
        model.traverse((o) => {
          const m = o as THREE.Mesh
          if (m.isMesh && !mesh) {
            mesh = m
            const mat = (m.material as THREE.MeshStandardMaterial).clone()
            mat.roughness = 1
            mat.metalness = 0
            m.material = mat
            owned.push(mat)
          }
        })
        if (!mesh) return setStatus('error')
        const m = mesh as THREE.Mesh
        const mat = m.material as THREE.MeshStandardMaterial
        scene.add(model)
        model.updateMatrixWorld(true)

        const shadow = contactShadow(size.x * 1.7, Math.max(size.z, size.x * 0.35) * 2.2)
        shadow.mesh.position.y = -size.y / 2 + size.y * 0.002
        scene.add(shadow.mesh)
        owned.push(shadow)

        // El diseño se dibuja en un lienzo que sirve de textura; al pintar se le agregan los trazos en vivo
        const texCanvas = document.createElement('canvas')
        texCanvas.width = TEX_W
        texCanvas.height = TEX_H
        const texCtx = texCanvas.getContext('2d')!
        let base: HTMLCanvasElement | null = null
        const texture = new THREE.CanvasTexture(texCanvas)
        liveTexture = texture
        const markTex = () => {
          texDirty = true
          invalidate()
        }
        texture.colorSpace = THREE.SRGBColorSpace
        texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
        const decalMat = new THREE.MeshStandardMaterial({ map: texture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.95, metalness: 0 })
        const decal = new THREE.Mesh(prep.decalGeo, decalMat)
        scene.add(decal)
        owned.push(texture, decalMat)

        const drawBase = () => {
          texCtx.clearRect(0, 0, TEX_W, TEX_H)
          if (base) texCtx.drawImage(base, 0, 0)
        }
        api.current = {
          applyDesign: (c) => {
            // Nunca a media vuelta: subir la textura en pleno giro se nota como un tirón
            if (dragging) {
              pendingDesign = c
              return
            }
            base = c
            drawBase()
            markTex()
          },
          tint: (hex) => {
            mat.color.set(hex)
            invalidate()
          },
        }

        // ---- Pintar sobre la pieza 3D ----
        const raycaster = new THREE.Raycaster()
        const ndc = new THREE.Vector2()
        /** Punto de la pantalla → coordenadas del diseño (las mismas del lienzo plano, 600 × 740). */
        const frontPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -frontZ)
        const planeHit = new THREE.Vector3()
        const setRay = (e: PointerEvent) => {
          const r = renderer.domElement.getBoundingClientRect()
          ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
          raycaster.setFromCamera(ndc, camera)
        }
        const mapPoint = (pt: THREE.Vector3): [number, number] | null => {
          const u = (pt.x - decalCenter.x) / decalW + 0.5
          const vv = 0.5 - (pt.y - decalCenter.y) / decalH
          if (u < -0.02 || u > 1.02 || vv < -0.02 || vv > 1.02) return null
          return [Math.round((BX + Math.min(1, Math.max(0, u)) * BW) * 10) / 10, Math.round((BY + Math.min(1, Math.max(0, vv)) * BH) * 10) / 10]
        }
        /**
         * Al empezar se revisa contra el modelo real. `onPiece` dice si se tocó la tela (entonces nunca gira);
         * `point` solo existe si se tocó el frente dentro del área que se puede pintar.
         */
        const toDesign = (e: PointerEvent): { onPiece: boolean; point: [number, number] | null } => {
          setRay(e)
          const hit = raycaster.intersectObject(m, false)[0]
          if (!hit || !hit.face) return { onPiece: false, point: null }
          const n = hit.face.normal.clone().transformDirection(m.matrixWorld)
          // Del frente: la cara mira hacia +z (con margen para pliegues y vistas de lado)
          if (n.z < -0.05) return { onPiece: true, point: null }
          return { onPiece: true, point: mapPoint(hit.point) ?? (raycaster.ray.intersectPlane(frontPlane, planeHit) ? mapPoint(planeHit) : null) }
        }
        /** Mientras se arrastra: basta el plano del frente, mucho más rápido que revisar los 40 mil triángulos. */
        const toDesignFast = (e: PointerEvent): [number, number] | null => {
          setRay(e)
          return raycaster.ray.intersectPlane(frontPlane, planeHit) ? mapPoint(planeHit) : null
        }
        const toTex = (x: number, y: number) => [((x - BX) / BW) * TEX_W, ((y - BY) / BH) * TEX_H]
        const mirrorX = (x: number) => Math.round((600 - x) * 10) / 10
        let live: number[] | null = null
        let pointer = -1
        /** Dibuja solo el tramo nuevo del trazo (no todo el lienzo) en cada movimiento. */
        const drawSegment = (from: number, to: number) => {
          const t = paintRef.current
          if (!t || !live) return
          const k = TEX_W / BW
          const lines = t.mirror ? [live, live.map((val, i) => (i % 2 === 0 ? mirrorX(val) : val))] : [live]
          texCtx.save()
          texCtx.lineCap = 'round'
          texCtx.lineJoin = 'round'
          texCtx.lineWidth = t.size * k * (t.brush === 'acuarela' ? 1.4 : t.brush === 'marcador' ? 1.3 : 1)
          texCtx.globalAlpha = t.brush === 'goma' ? 1 : t.opacity * (t.brush === 'acuarela' ? 0.45 : t.brush === 'marcador' ? 0.55 : 1)
          texCtx.globalCompositeOperation = t.brush === 'goma' ? 'destination-out' : 'source-over'
          texCtx.strokeStyle = t.color
          for (const line of lines) {
            texCtx.beginPath()
            const [x0, y0] = toTex(line[from], line[from + 1])
            texCtx.moveTo(x0, y0)
            if (to === from) texCtx.lineTo(x0 + 0.1, y0)
            else {
              const [x1, y1] = toTex(line[to], line[to + 1])
              texCtx.lineTo(x1, y1)
            }
            texCtx.stroke()
          }
          texCtx.restore()
          markTex()
        }
        const onDown = (e: PointerEvent) => {
          const t = paintRef.current
          if (!t) return
          const { onPiece, point: p } = toDesign(e)
          // Solo el fondo gira la pieza; tocar la tela nunca la gira aunque sea fuera del área del diseño
          if (!onPiece) return
          e.preventDefault()
          e.stopImmediatePropagation()
          if (!p) return
          controls.enabled = false
          if (t.mode === 'sticker') {
            const st: Stroke = { t: 'stamp', c: t.color, k: t.sticker, x: p[0], y: p[1], s: t.stickerSize / 12, r: t.rotation }
            t.onAdd(t.mirror ? [st, { ...st, x: mirrorX(p[0]), r: -t.rotation, f: true }] : [st])
            controls.enabled = true
            return
          }
          pointer = e.pointerId
          try {
            renderer.domElement.setPointerCapture(e.pointerId)
          } catch {
            /* algunos navegadores no permiten capturar este puntero */
          }
          live = [p[0], p[1]]
          drawSegment(0, 0)
        }
        const onMove = (e: PointerEvent) => {
          if (!live || e.pointerId !== pointer) return
          const p = toDesignFast(e)
          if (!p) return
          const lx = live[live.length - 2]
          const ly = live[live.length - 1]
          if (Math.hypot(p[0] - lx, p[1] - ly) < 2.2) return
          live.push(p[0], p[1])
          drawSegment(live.length - 4, live.length - 2)
        }
        const onUp = (e: PointerEvent) => {
          if (e.pointerId !== pointer) return
          pointer = -1
          controls.enabled = true
          const t = paintRef.current
          if (!live || !t) return
          const pts = live.length >= 4 ? live : [...live, live[0] + 0.1, live[1]]
          live = null
          const snap = document.createElement('canvas')
          snap.width = TEX_W
          snap.height = TEX_H
          snap.getContext('2d')!.drawImage(texCanvas, 0, 0)
          base = snap
          const st: Stroke = { t: 'line', b: t.brush, c: t.color, w: t.size, o: t.opacity, p: pts }
          t.onAdd(t.mirror ? [st, { ...st, p: pts.map((val, i) => (i % 2 === 0 ? mirrorX(val) : val)) }] : [st])
        }
        // Se registra antes que los controles para poder decidir si el gesto pinta o gira
        renderer.domElement.addEventListener('pointerdown', onDown, { capture: true })
        renderer.domElement.addEventListener('pointermove', onMove)
        renderer.domElement.addEventListener('pointerup', onUp)
        renderer.domElement.addEventListener('pointercancel', onUp)
        teardownPaint.push(() => {
          renderer.domElement.removeEventListener('pointerdown', onDown, { capture: true })
          renderer.domElement.removeEventListener('pointermove', onMove)
          renderer.domElement.removeEventListener('pointerup', onUp)
          renderer.domElement.removeEventListener('pointercancel', onUp)
        })

        // La pieza llena casi todo el alto del recuadro
        const dist = (size.y / 2 / Math.tan((camera.fov * Math.PI) / 360)) * 1.08
        camera.position.set(0, size.y * 0.05, dist)
        controls.target.set(0, 0, 0)
        controls.minDistance = dist * 0.6
        controls.maxDistance = dist * 1.8
        controls.update()

        // La pieza aparece ya terminada: con su color y el diseño estampado (antes se veía lisa un momento)
        mat.color.set(tints[surfaceRef.current] ?? '#ffffff')
        const svg = getSvgRef.current()
        if (svg) {
          const v = versionRef.current
          try {
            const c = await rasterize(svg)
            if (disposed) return
            base = c
            drawBase()
            texture.needsUpdate = true
            stamped.current = v
          } catch {
            /* sin diseño: se estampa en cuanto se pueda */
          }
        }
        progress3D.set(0.93)
        // Los shaders se compilan en paralelo, sin congelar la página; mientras tanto se ve el aviso de carga
        try {
          await renderer.compileAsync(scene, camera)
        } catch {
          /* sin compilación en paralelo: se compila en el primer cuadro */
        }
        if (disposed) return
        progress3D.set(0.98)
        // Primer cuadro (sube texturas a la gráfica) todavía oculto; se muestra en el cuadro siguiente
        renderer.render(scene, camera)
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        if (disposed) return
        ready = true
        canvas.style.opacity = '1'
        setStatus('listo')
        invalidate()
        // El giro de presentación empieza cuando ya terminó de aparecer, para no competir con el fundido
        if (autoSpin) {
          hintTimer = window.setTimeout(() => !disposed && setHint(false), 6500)
          spinTimer = window.setTimeout(() => {
            if (disposed) return
            controls.autoRotate = true
            spinUntil = performance.now() + 5000
            invalidate()
          }, 700)
        }
      })
      .catch(() => !disposed && setStatus('error'))

    return () => {
      disposed = true
      window.clearTimeout(spinTimer)
      window.clearTimeout(hintTimer)
      if (raf) cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      teardownPaint.forEach((f) => f())
      controls.dispose()
      owned.forEach((o) => o.dispose())
      renderer.dispose()
      canvas.remove()
      api.current = null
    }
  }, [kind])

  useEffect(() => {
    if (status === 'listo') api.current?.tint(tints[surface] ?? '#ffffff')
  }, [surface, status])

  // El diseño se vuelve a estampar cuando cambia (con una pequeña espera para no recalcular en cada trazo)
  useEffect(() => {
    if (status !== 'listo' || stamped.current === version) return
    let cancelled = false
    const t = window.setTimeout(async () => {
      // Se prepara cuando el navegador está libre, para no robarle cuadros al giro ni al trazo
      await idle(400)
      const svg = getDesignSvg()
      if (!svg || cancelled) return
      try {
        const c = await rasterize(svg)
        if (!cancelled) {
          api.current?.applyDesign(c)
          stamped.current = version
        }
      } catch {
        /* si falla, se queda el último diseño */
      }
    }, painting ? 900 : 180)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [version, status, getDesignSvg, painting])

  return (
    <div className="absolute inset-0">
      <div ref={host} className={`absolute inset-0 ${paint ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`} aria-label={paint ? 'Pinta directo sobre la pieza en 3D. Arrastra fuera de la pieza para girarla.' : 'Vista 3D de tu pieza. Arrastra para girarla.'} role="img" />
      {status === 'error' && (
        <p role="status" className="pointer-events-none absolute left-4 right-4 bottom-[6%] m-0 mx-auto w-fit max-w-full px-5 py-3 rounded-full bg-crema text-borgona text-center text-[13px] font-semibold">
          Tu navegador no puede mostrar la vista 3D. Te dejamos la vista plana.
        </p>
      )}
      {status === 'listo' && (paint || hint) && (
        <p className="pointer-events-none absolute left-1/2 -translate-x-1/2 -bottom-1 m-0 whitespace-nowrap text-center text-crema/80 text-[11px] sm:text-[12px] tracking-[1.5px] uppercase font-semibold jl-fade">
          {paint ? 'Pinta sobre el frente · arrastra el fondo para girarla' : 'Arrastra para girarla'}
        </p>
      )}
    </div>
  )
}
