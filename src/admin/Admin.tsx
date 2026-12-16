import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { readJSON, writeJSON } from '../lib/format'
import { Star, btnPrimary } from '../components/ui'
import { api, authClient, slugify, type AdminContent, type AdminProduct, type Me } from './client'
import { Productos } from './Productos'
import { Escritorio } from './Escritorio'
import { EditorSitio } from './EditorSitio'
import { SettingsEditor } from './SettingsEditor'
import { Stats } from './Stats'
import { Newsletter } from './Newsletter'
import { Orders } from './Orders'
import { Categories } from './Categories'
import { categoryForType, readCategories } from '../data/categories'

const today = () => new Date().toISOString().slice(0, 10)
const DRAFT_KEY = 'jl-admin-draft-v1'

function normalize(p: Partial<AdminProduct> & { slug: string }): AdminProduct {
  return {
    slug: p.slug,
    name: p.name ?? '',
    code: p.code ?? '',
    category: p.category ?? 'tote',
    section: p.section || categoryForType[p.category ?? 'tote'] || 'otras-piezas',
    added: p.added ?? '',
    collection: p.collection ?? 'Colección 01',
    price: typeof p.price === 'number' ? p.price : null,
    status: p.status ?? 'disponible',
    featured: !!p.featured,
    order: typeof p.order === 'number' ? p.order : 10,
    personalizable: p.personalizable !== false,
    short: p.short ?? '',
    description: p.description ?? '',
    dimensions: p.dimensions ?? '',
    material: p.material ?? '',
    technique: p.technique ?? 'Pintura a mano',
    sizes: Array.isArray(p.sizes) ? p.sizes : [],
    sizeLabel: p.sizeLabel || (p.category === 'prenda' ? 'Talla' : 'Medida'),
    images: (p.images ?? []).map((i) => (typeof i === 'string' ? { src: i, alt: '' } : { src: i.src, alt: i.alt ?? '' })),
    video: p.video ?? null,
  }
}

function Shell({ children, me }: { children: React.ReactNode; me?: Extract<Me, { signedIn: true }> }) {
  return (
    <div className="min-h-dvh bg-crema text-borgona font-sans">
      <header className="border-b border-borgona/20">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-4 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3" aria-label="Ir al sitio">
            <img src="/media/isotipo_burdeos_sm.png" alt="" width={26} height={34} />
            <span className="font-bold text-[18px] tracking-[1px]">JULIETTÉ</span>
            <span className="hidden sm:inline text-[12px] tracking-[2px] uppercase font-semibold opacity-70">· Panel</span>
          </Link>
          {me && (
            <div className="flex items-center gap-4">
              {me.user.image && <img src={me.user.image} alt="" width={32} height={32} className="rounded-full" referrerPolicy="no-referrer" />}
              <span className="hidden sm:inline text-[13px]">{me.user.email}</span>
              <button type="button" onClick={() => authClient.signOut().then(() => window.location.reload())} className="jl-link bg-transparent border-0 p-0 text-borgona text-[13px] font-semibold cursor-pointer">
                Salir
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="max-w-[1200px] mx-auto px-5 sm:px-8 py-10">{children}</main>
    </div>
  )
}

function Login({ error }: { error?: string }) {
  const [busy, setBusy] = useState(false)
  return (
    <div className="relative min-h-[70vh] flex flex-col items-center justify-center text-center gap-8">
      <Star size={28} color="#82001a" className="jl-star absolute left-[12%] top-[18%]" />
      <Star size={16} color="#82001a" className="jl-star absolute right-[16%] bottom-[24%]" delay="1.3s" />
      <img src="/media/isotipo_burdeos_md.png" alt="" width={96} height={126} className="jl-float" />
      <h1 className="m-0 font-display font-light text-[clamp(44px,6vw,80px)] leading-[.95]">
        Panel de <span className="italic">Julietté</span>
      </h1>
      <p className="m-0 max-w-[440px] text-[15px] leading-[1.7]">Agrega piezas, sube fotos y videos, y actualiza los datos de la tienda.</p>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          const r = await authClient.signIn.social({ provider: 'google', callbackURL: '/admin' }).catch(() => null)
          if (!r || r.error) setBusy(false)
        }}
        className={`${btnPrimary} gap-3`}
      >
        <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z" />
          <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.3-.4-3.5z" />
        </svg>
        {busy ? 'Abriendo Google…' : 'Entrar con Google'}
      </button>
      {error && <p role="alert" className="m-0 text-[14px] font-semibold">{error}</p>}
    </div>
  )
}

function NoAccess({ email }: { email: string }) {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center gap-6">
      <h1 className="m-0 font-display font-light text-[clamp(40px,5vw,68px)] leading-none">Esta cuenta no tiene acceso</h1>
      <p className="m-0 max-w-[460px] text-[15px] leading-[1.7]">Iniciaste sesión como <strong>{email}</strong>. Pide que agreguen este correo a la lista de administradoras.</p>
      <button type="button" onClick={() => authClient.signOut().then(() => window.location.reload())} className={btnPrimary}>Usar otra cuenta</button>
    </div>
  )
}

type Tab = 'escritorio' | 'sitio' | 'pedidos' | 'productos' | 'categorias' | 'boletin' | 'estadisticas' | 'ajustes'

const ICON: Record<Tab, string> = {
  escritorio: 'M3 11l9-7 9 7M5 10v10h14V10',
  sitio: 'M4 20l4-1 11-11-3-3L5 16zM14 6l3 3',
  pedidos: 'M6 7h12l-1 13H7zM9 7a3 3 0 0 1 6 0',
  productos: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  categorias: 'M4 6h16M4 12h16M4 18h10',
  boletin: 'M3 5h18v14H3zM3 7l9 6 9-6',
  estadisticas: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  ajustes: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
}
const LABEL: Record<Tab, string> = { escritorio: 'Escritorio', sitio: 'Editar el sitio', pedidos: 'Pedidos', productos: 'Productos', categorias: 'Categorías', boletin: 'Boletín', estadisticas: 'Estadísticas', ajustes: 'Ajustes' }
const TABS = Object.keys(LABEL) as Tab[]

function Icon({ d }: { d: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

/**
 * Panel con la forma de un sitio que se edita (como WordPress): barra lateral con las secciones,
 * Escritorio al entrar y los cambios como borrador hasta "Publicar cambios".
 */
function Dashboard({ me }: { me: Extract<Me, { signedIn: true }> }) {
  const [loaded, setLoaded] = useState<AdminContent | null>(null)
  const [draft, setDraft] = useState<AdminContent | null>(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<Tab>('escritorio')
  const [editing, setEditing] = useState<string | null>(null)
  const [newSlugs, setNewSlugs] = useState<string[]>([])
  const [publishing, setPublishing] = useState(false)
  const [notice, setNotice] = useState('')
  const [pCat, setPCat] = useState('')
  const [nuevos, setNuevos] = useState(0)

  const load = useCallback(async () => {
    setError('')
    try {
      const c = await api.content()
      const content: AdminContent = { settings: c.settings, products: c.products.map((p) => normalize(p)) }
      setLoaded(content)
      const saved = readJSON<{ base: string; draft: AdminContent } | null>(DRAFT_KEY, null)
      setDraft(saved && saved.base === JSON.stringify(content) ? saved.draft : content)
    } catch (e) {
      setError((e as Error).message)
    }
  }, [])

  useEffect(() => {
    load()
    // Pedidos nuevos para el globito de la barra lateral
    api
      .orders({ status: 'nuevo' })
      .then((r) => setNuevos(r.counts.find((c) => c.status === 'nuevo')?.n ?? r.orders.length))
      .catch(() => setNuevos(0))
  }, [load])

  const dirty = useMemo(() => !!draft && !!loaded && JSON.stringify(draft) !== JSON.stringify(loaded), [draft, loaded])

  useEffect(() => {
    if (draft && loaded) writeJSON(DRAFT_KEY, dirty ? { base: JSON.stringify(loaded), draft } : null)
  }, [draft, loaded, dirty])

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const name = me.user.name?.split(' ')[0] || 'Julietté'
  const goTab = (t: Tab) => {
    setTab(t)
    setEditing(null)
    window.scrollTo({ top: 0 })
  }

  const sidebar = (
    <aside className="hidden lg:flex flex-none w-[248px] sticky top-0 h-dvh bg-[#2a0a10] text-crema px-[14px] py-[22px] flex-col gap-1">
      <Link to="/" className="flex items-center gap-[10px] px-3 pb-6 text-crema" aria-label="Ir a la tienda">
        <img src="/media/isotipo_blanco_md.png" alt="" width={22} height={29} />
        <b className="text-[16px] tracking-[2px]">JULIETTÉ</b>
      </Link>
      <nav aria-label="Secciones del panel" className="flex flex-col gap-1">
        {TABS.map((t) => (
          <button key={t} type="button" aria-current={tab === t ? 'page' : undefined} onClick={() => goTab(t)} className={`flex items-center gap-3 h-11 px-[14px] rounded-[12px] border-0 text-[14px] text-left cursor-pointer transition-colors ${tab === t ? 'bg-crema text-[#2a0a10] font-semibold' : 'bg-transparent text-[#f3e4dc] font-medium hover:bg-white/10'}`}>
            <Icon d={ICON[t]} />
            {LABEL[t]}
            {t === 'pedidos' && nuevos > 0 && <span className="ml-auto min-w-[22px] h-[22px] px-[6px] rounded-full bg-rosa text-borgona text-[11px] font-bold flex items-center justify-center">{nuevos}</span>}
          </button>
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-3 px-1">
        <a href="/" target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 h-[42px] rounded-full border border-crema/35 text-crema text-[13px] font-semibold">Ver mi tienda ↗</a>
        <div className="flex items-center gap-3 px-1">
          {me.user.image ? <img src={me.user.image} alt="" width={34} height={34} className="rounded-full" referrerPolicy="no-referrer" /> : <span className="w-[34px] h-[34px] rounded-full bg-rosa text-borgona flex items-center justify-center font-bold">{name[0]}</span>}
          <span className="flex-1 min-w-0 flex flex-col text-[12px]">
            <b className="truncate">{me.user.name || name}</b>
            <button type="button" onClick={() => authClient.signOut().then(() => window.location.reload())} className="self-start bg-transparent border-0 p-0 text-[#d9b8b2] text-[12px] cursor-pointer underline underline-offset-2">Salir</button>
          </span>
        </div>
      </div>
    </aside>
  )

  // En celular, las secciones van en una fila que se desliza bajo el encabezado
  const mobileNav = (
    <div className="lg:hidden sticky top-0 z-30 bg-[#2a0a10] text-crema">
      <div className="flex items-center justify-between px-4 h-14">
        <Link to="/" className="flex items-center gap-2 text-crema"><img src="/media/isotipo_blanco_md.png" alt="" width={18} height={24} /><b className="text-[14px] tracking-[2px]">JULIETTÉ</b></Link>
        <button type="button" onClick={() => authClient.signOut().then(() => window.location.reload())} className="bg-transparent border-0 text-[#d9b8b2] text-[12px] underline cursor-pointer">Salir</button>
      </div>
      <nav aria-label="Secciones del panel" className="flex gap-1 overflow-x-auto px-3 pb-3">
        {TABS.map((t) => (
          <button key={t} type="button" aria-current={tab === t ? 'page' : undefined} onClick={() => goTab(t)} className={`flex-none flex items-center gap-2 h-10 px-4 rounded-full border-0 text-[13px] cursor-pointer ${tab === t ? 'bg-crema text-[#2a0a10] font-semibold' : 'bg-white/10 text-crema font-medium'}`}>
            {LABEL[t]}
            {t === 'pedidos' && nuevos > 0 && <span className="min-w-[20px] h-5 px-[5px] rounded-full bg-rosa text-borgona text-[11px] font-bold flex items-center justify-center">{nuevos}</span>}
          </button>
        ))}
      </nav>
    </div>
  )

  const frame = (content: React.ReactNode, bar: React.ReactNode = null, wide = false) => (
    <div className="min-h-dvh bg-[#f7eee6] text-borgona font-sans lg:flex">
      {sidebar}
      <div className="flex-1 min-w-0 flex flex-col">
        {mobileNav}
        {bar}
        <main className={`flex-1 px-4 sm:px-8 lg:px-10 py-6 lg:py-8 w-full ${wide ? '' : 'max-w-[1240px]'}`}>{content}</main>
      </div>
    </div>
  )

  if (error) {
    return frame(
      <div className="flex flex-col gap-4 items-start">
        <h1 className="m-0 font-display font-light text-[44px]">No se pudo cargar el contenido</h1>
        <p className="m-0 text-[15px]">{error}</p>
        <button type="button" onClick={load} className={btnPrimary}>Reintentar</button>
      </div>,
    )
  }
  if (!draft) return frame(<p className="text-[15px]" aria-busy="true">Cargando tu tienda…</p>)

  const cats = readCategories(draft.settings.categories)
  const current = draft.products.find((p) => p.slug === editing) ?? null

  /** Intercambia el lugar de una pieza con su vecina de la lista que se ve. */
  function moveProduct(slug: string, d: -1 | 1, visible: string[]) {
    if (!draft) return
    const byOrder = [...draft.products].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
    const other = visible[visible.indexOf(slug) + d]
    if (!other) return
    // Se renumera todo de 10 en 10 para que el intercambio siempre tenga efecto
    const rank = new Map(byOrder.map((p, k) => [p.slug, (k + 1) * 10]))
    const a = rank.get(slug)!
    rank.set(slug, rank.get(other)!)
    rank.set(other, a)
    setDraft((x) => (x ? { ...x, products: x.products.map((p) => ({ ...p, order: rank.get(p.slug) ?? p.order })) } : x))
  }

  function updateProduct(p: AdminProduct) {
    if (!draft) return
    let slug = p.slug
    // Las piezas nuevas toman su dirección del nombre mientras no se publiquen
    if (newSlugs.includes(p.slug)) {
      const base = slugify(p.name) || p.slug
      slug = base
      let n = 2
      while (draft.products.some((x) => x.slug === slug && x.slug !== p.slug)) slug = `${base}-${n++}`
    }
    setDraft({ ...draft, products: draft.products.map((x) => (x.slug === p.slug ? { ...p, slug } : x)) })
    if (slug !== p.slug) {
      setNewSlugs((s) => s.map((x) => (x === p.slug ? slug : x)))
      setEditing(slug)
    }
  }

  function addProduct(section?: string, images: AdminProduct['images'] = []) {
    const slug = `pieza-${Date.now().toString(36)}`
    const maxOrder = Math.max(0, ...draft!.products.map((p) => p.order))
    setDraft((d) => (d ? { ...d, products: [...d.products, normalize({ slug, order: maxOrder + 10, added: today(), section, images })] } : d))
    setNewSlugs((s) => [...s, slug])
    setEditing(slug)
    setTab('productos')
  }

  function removeProduct(slug: string) {
    const p = draft!.products.find((x) => x.slug === slug)
    if (!window.confirm(`¿Eliminar “${p?.name || 'esta pieza'}”? Se quitará del sitio al publicar.`)) return
    setDraft((d) => (d ? { ...d, products: d.products.filter((x) => x.slug !== slug) } : d))
    setEditing(null)
  }

  async function publish() {
    if (!draft) return
    const missing = draft.products.find((p) => !p.name.trim() || p.images.length === 0)
    if (missing) {
      setNotice(`Falta ${!missing.name.trim() ? 'el nombre' : 'al menos una foto'} en “${missing.name || 'una pieza nueva'}”.`)
      setEditing(missing.slug)
      setTab('productos')
      return
    }
    setPublishing(true)
    setNotice('')
    try {
      const r = await api.publish(draft)
      setLoaded(draft)
      setNewSlugs([])
      writeJSON(DRAFT_KEY, null)
      setNotice(r.changed ? 'Publicado. Tu tienda se actualiza en uno o dos minutos.' : 'No había cambios por publicar.')
    } catch (e) {
      setNotice((e as Error).message)
    } finally {
      setPublishing(false)
    }
  }

  // Barra de publicación, como en un editor de sitios: borrador a la izquierda, "Publicar" a la derecha
  const bar = (
    <div className="sticky top-[104px] lg:top-0 z-20 bg-[#f7eee6]/95 backdrop-blur border-b border-[#efdcd3]">
      <div className="max-w-[1240px] px-4 sm:px-8 lg:px-10 py-3 flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="m-0 text-[13px] text-vino flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${dirty ? 'bg-[#c9862b]' : 'bg-[#2f7a4a]'}`} aria-hidden="true" />
          {notice || (dirty ? 'Tienes cambios en el borrador (guardados en este navegador).' : 'Todo está publicado en tu tienda.')}
        </p>
        <div className="flex items-center gap-4">
          {dirty && (
            <button type="button" onClick={() => { if (window.confirm('¿Descartar todos los cambios sin publicar?')) { setDraft(loaded); setNewSlugs([]); setEditing(null) } }} className="jl-link bg-transparent border-0 p-0 text-borgona text-[13px] font-semibold cursor-pointer">
              Descartar
            </button>
          )}
          <button type="button" onClick={publish} disabled={!dirty || publishing} className="min-h-[40px] px-5 rounded-full bg-borgona text-crema border-0 text-[13px] font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
            {publishing ? 'Publicando…' : 'Publicar cambios'}
          </button>
        </div>
      </div>
    </div>
  )

  const content = (
    <div className="flex flex-col gap-6">
      {(!me.storage.files || !me.storage.github || !me.storage.db) && (
        <div role="status" className="border border-borgona rounded-[18px] p-5 text-[14px] leading-[1.7] bg-[#fffaf5]">
          <strong>Configuración pendiente:</strong>{' '}
          {!me.storage.github && 'falta GITHUB_TOKEN (para publicar productos y ajustes). '}
          {!me.storage.files && 'falta configurar Cloudflare R2 (para subir fotos y videos). '}
          {!me.storage.db && 'falta conectar Neon (para pedidos y estadísticas).'}
        </div>
      )}
      {tab === 'escritorio' ? (
        <Escritorio
          name={name}
          draft={draft}
          onChange={setDraft}
          go={(to) => {
            if (to.nueva) return addProduct()
            goTab(to.tab)
            if (to.producto) setEditing(to.producto)
          }}
        />
      ) : tab === 'sitio' ? (
        <EditorSitio draft={draft} onChange={setDraft} />
      ) : tab === 'productos' ? (
        <Productos
          products={draft.products}
          categories={cats}
          editing={current}
          isNew={(slug) => newSlugs.includes(slug)}
          onEdit={setEditing}
          onChange={updateProduct}
          onAdd={addProduct}
          onDelete={removeProduct}
          onMove={moveProduct}
          initialCategory={pCat}
        />
      ) : tab === 'pedidos' ? (
        <Seccion titulo="Pedidos"><Orders /></Seccion>
      ) : tab === 'boletin' ? (
        <Seccion titulo="Boletín"><Newsletter /></Seccion>
      ) : tab === 'estadisticas' ? (
        <Seccion titulo="Estadísticas"><Stats productNames={Object.fromEntries(draft.products.map((p) => [p.slug, p.name]))} /></Seccion>
      ) : tab === 'categorias' ? (
        <Seccion titulo="Categorías"><Categories draft={draft} onChange={setDraft} onOpenProducts={(id) => { setPCat(id); goTab('productos') }} /></Seccion>
      ) : (
        <Seccion titulo="Ajustes"><SettingsEditor settings={draft.settings} onChange={(s) => setDraft((d) => (d ? { ...d, settings: s } : d))} /></Seccion>
      )}
    </div>
  )

  return frame(content, bar, tab === 'sitio')
}

/** Encabezado común de las secciones que todavía usan sus propias pantallas. */
function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="m-0 font-display font-normal text-[clamp(36px,4vw,46px)] leading-none">{titulo}</h1>
      {children}
    </div>
  )
}

export default function Admin() {
  const [me, setMe] = useState<Me | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = 'Panel · Julietté'
    let tag = document.querySelector('meta[name="robots"]')
    if (!tag) {
      tag = document.createElement('meta')
      tag.setAttribute('name', 'robots')
      document.head.appendChild(tag)
    }
    tag.setAttribute('content', 'noindex, nofollow')
    api
      .me()
      .then(setMe)
      .catch(() => {
        setMe({ signedIn: false })
        setError('El panel solo funciona en el sitio publicado en Vercel (o con “vercel dev”).')
      })
  }, [])

  if (!me) return <Shell><p className="text-[15px]" aria-busy="true">Cargando…</p></Shell>
  if (!me.signedIn) return <Shell><Login error={error} /></Shell>
  if (!me.isAdmin) return <Shell me={me}><NoAccess email={me.user.email} /></Shell>
  return <Dashboard me={me} />
}
