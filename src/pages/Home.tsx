import { Link } from 'react-router-dom'
import { showcaseVideos, site } from '../config/site'
import { useFeatured } from '../lib/catalog'
import { usePageMeta } from '../lib/usePageMeta'
import { desde, metaPieza } from '../lib/format'
import { Arrow, AutoVideo, Star, btnLight, btnPrimary, container } from '../components/ui'
import { ProductCard } from '../components/home/ProductCard'
import { ProcesoComparador } from '../components/home/ProcesoComparador'
import { EditableSection, T, lines, useHome, type SectionId } from '../lib/homeContent'

function RotatingBadge({ size = 168 }: { size?: number }) {
  return (
    <div className="jl-float absolute left-[2%] bottom-2 rounded-full bg-crema flex items-center justify-center" style={{ width: size, height: size }}>
      <svg className="jl-spin absolute inset-0" width={size} height={size} viewBox="0 0 168 168" aria-hidden="true">
        <path id="jl-ring" d="M84,84 m-64,0 a64,64 0 1,1 128,0 a64,64 0 1,1 -128,0" fill="none" />
        <text fontFamily="Montserrat, sans-serif" fontSize="11.5" fontWeight={600} letterSpacing="3" fill="#82001a">
          <textPath href="#jl-ring" textLength="398">PINTADO A MANO · PIEZA ÚNICA · </textPath>
        </text>
      </svg>
      <img src="/media/isotipo_burdeos_sm.png" alt="" width={46} height={60} className="block w-[27%] h-auto" />
    </div>
  )
}

function Hero() {
  const { texts, media } = useHome()
  return (
    <section id="inicio" className={`${container} pt-[clamp(20px,4vw,56px)] pb-[clamp(56px,8vw,120px)] flex flex-wrap items-center gap-[clamp(32px,6vw,96px)]`}>
      <div className="flex-[1_1_520px] min-w-0 flex flex-col gap-[26px] sm:gap-8">
        <p className="jl-fade m-0 flex items-center gap-[14px] text-[11px] sm:text-[13px] tracking-[3px] sm:tracking-[4px] uppercase font-semibold">
          <span className="w-8 sm:w-11 h-px bg-borgona" />
          <T k="portada.eyebrow" />
        </p>
        <T k="portada.titulo" as="h1" words className="m-0 font-display font-light text-[clamp(68px,9.4vw,150px)] leading-[.9] tracking-[-2px]" />
        <T k="portada.texto" as="p" className="jl-fade m-0 max-w-[470px] text-[16px] sm:text-[18px] leading-[1.7]" style={{ animationDelay: '.5s' }} />
        <div className="jl-fade flex items-center gap-8 flex-wrap" style={{ animationDelay: '.65s' }}>
          <Link to="/#coleccion" className={`${btnPrimary} w-full sm:w-auto`}>
            <T k="portada.boton" /> <Arrow />
          </Link>
          <Link to="/design" className="jl-link mx-auto sm:mx-0 text-[15px] font-semibold">
            <T k="portada.enlace" />
          </Link>
        </div>
        <div className="jl-fade hidden sm:flex gap-7 flex-wrap pt-3 text-[13px] font-medium" style={{ animationDelay: '.8s' }}>
          {lines(texts['portada.sellos']).map((t) => (
            <span key={t} className="inline-flex items-center gap-[10px]">
              <Star color="#82001a" />
              {t}
            </span>
          ))}
        </div>
      </div>

      <div className="flex-[1_1_420px] min-w-0 relative flex justify-center pt-[30px] pb-10">
        <div className="jl-stripes absolute top-0 right-[4%] w-[62%] h-[88%] rounded-t-full opacity-90" aria-hidden="true" />
        <div className="jl-fade relative w-[min(440px,86%)] aspect-[440/600] rounded-t-full rounded-b-[24px] overflow-hidden bg-vino" style={{ animationDelay: '.3s' }}>
          <AutoVideo src={media['portada.video']} poster={media['portada.poster']} label="Pieza pintada a mano, girando sobre un pedestal" />
        </div>
        <RotatingBadge />
        <Star size={26} color="#82001a" className="jl-star absolute right-[2%] top-[12%]" />
        <Star size={16} color="#82001a" className="jl-star absolute right-[10%] bottom-[22%]" delay="1.4s" />
      </div>
    </section>
  )
}

function MarqueeBand() {
  const marqueeItems = lines(useHome().texts['cinta.frases'])
  const group = (
    <span className="inline-flex items-center gap-7 sm:gap-12 pr-7 sm:pr-12">
      {marqueeItems.map((t) => (
        <span key={t} className="inline-flex items-center gap-7 sm:gap-12">
          {t} <Star size={22} color="#fad9cd" />
        </span>
      ))}
    </span>
  )
  return (
    <div aria-hidden="true" className="bg-borgona text-crema py-[18px] sm:py-[26px] overflow-hidden">
      <div className="jl-track font-display italic font-light text-[clamp(28px,3.4vw,48px)] whitespace-nowrap">
        {group}
        {group}
      </div>
    </div>
  )
}

function Collection() {
  const featuredProducts = useFeatured()
  return (
    <section id="coleccion" className={`${container} pt-[clamp(72px,10vw,150px)] pb-[clamp(40px,5vw,80px)] scroll-mt-6`}>
      <div className="flex flex-wrap justify-between items-end gap-8 mb-[clamp(40px,5vw,72px)]">
        <div className="flex flex-col gap-[18px]">
          <T k="coleccion.eyebrow" as="p" className="m-0 jl-eyebrow text-rosa" />
          <T k="coleccion.titulo" as="h2" className="m-0 font-display font-light text-[clamp(48px,6vw,92px)] leading-[.95]" />
        </div>
        <div className="max-w-[380px] flex flex-col gap-[18px]">
          <T k="coleccion.texto" as="p" className="m-0 text-[16px] leading-[1.7] text-rosa" />
          <Link className="jl-link self-start text-[14px] font-semibold" to="/coleccion">
            <T k="coleccion.enlace" />
          </Link>
        </div>
      </div>
      <div className="flex flex-wrap gap-[clamp(16px,2vw,32px)] items-start">
        {/* Mientras llega el catálogo se reserva el lugar de las dos piezas, para que nada salte */}
        {!featuredProducts &&
          [0, 1].map((i) => (
            <div key={i} aria-hidden="true" className={`flex-[1_1_300px] min-w-0 flex flex-col gap-[10px] ${i === 1 ? 'mt-0 sm:mt-[clamp(0px,8vw,120px)]' : ''}`}>
              <div className="aspect-[4/5] rounded-[24px] bg-crema/5" />
              <div className="h-[74px] border-t border-crema/40" />
            </div>
          ))}
        {featuredProducts?.map((p, i) => (
          <ProductCard key={p.slug} to={`/producto/${p.slug}`} image={p.cover} alt={`${p.name}, pieza pintada a mano`} name={p.name} meta={metaPieza(p.short)} price={p.price} status={p.status} offset={i === 1 ? 'mt-0 sm:mt-[clamp(0px,8vw,120px)]' : ''} />
        ))}
        <ProductCard to="/design" image="/media/still_snoopy.webp" alt="Tote bag personalizada sobre pedestal, fondo borgoña" name="A tu medida" meta="Tu idea, con boceto previo" price={null} priceNote={desde(site.customFrom)} status="bajo-pedido" offset="mt-0 sm:mt-[clamp(0px,3.5vw,50px)]" />
      </div>
    </section>
  )
}

function Videos() {
  if (showcaseVideos.length === 0) return null
  const [main, ...rest] = showcaseVideos
  return (
    <section id="videos" aria-labelledby="jl-videos-t" className={`${container} pt-[clamp(40px,8vw,120px)] pb-[clamp(72px,10vw,150px)]`}>
      <div className="flex flex-wrap justify-between items-end gap-8 mb-[clamp(28px,4vw,56px)]">
        <div className="flex flex-col gap-[18px]">
          <T k="videos.eyebrow" as="p" className="m-0 jl-eyebrow text-rosa" />
          <h2 id="jl-videos-t" className="m-0 font-display font-light text-[clamp(48px,6vw,92px)] leading-[.95]">
            <T k="videos.titulo" />
          </h2>
        </div>
        <div className="max-w-[380px] flex flex-col gap-[18px]">
          <T k="videos.texto" as="p" className="m-0 text-[16px] leading-[1.7] text-rosa" />
          <a className="jl-link self-start text-[14px] font-semibold" href={site.instagram.url} target="_blank" rel="noopener noreferrer">
            <T k="videos.enlace" />
          </a>
        </div>
      </div>
      <div className="flex flex-wrap gap-[clamp(20px,2.5vw,36px)] items-stretch">
        <figure className="jl-lift m-0 flex-[1.7_1_520px] min-w-0 flex flex-col gap-[14px]">
          <div className="jl-melt-wide aspect-video overflow-hidden">
            <AutoVideo src={main.src} poster={main.poster} label={main.label} />
          </div>
          <figcaption className="flex justify-between items-baseline gap-4 border-t border-crema/40 pt-4">
            <span className="font-display text-[34px] leading-none">{main.title}</span>
            <span className="text-[12px] tracking-[2px] uppercase font-semibold text-rosa">{main.tag}</span>
          </figcaption>
        </figure>
        <div className="flex-[1_1_340px] min-w-0 flex flex-col gap-[clamp(20px,2.5vw,36px)]">
          {rest.slice(0, 2).map((v) => (
            <figure key={v.src} className="jl-lift m-0 flex flex-col gap-[14px]">
              <div className="jl-melt-wide aspect-video overflow-hidden">
                <AutoVideo src={v.src} poster={v.poster} label={v.label} />
              </div>
              <figcaption className="flex justify-between items-baseline gap-4 border-t border-crema/40 pt-[14px]">
                <span className="font-display text-[28px] leading-none">{v.title}</span>
                <span className="text-[12px] tracking-[2px] uppercase font-semibold text-rosa">{v.tag}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}

const pasos = ['Envíanos tu idea por mensaje', 'Recibe una propuesta de boceto', site.depositPercent > 0 ? `Confirma con anticipo de ${site.depositPercent}%` : 'Confirma tu pedido con un anticipo', `Pintado y entregado en ${site.leadDays.custom} días`]

function Personaliza() {
  return (
    <section id="personaliza" className="bg-borgona text-crema relative scroll-mt-6">
      <div className={`${container} py-[clamp(72px,10vw,150px)] flex flex-wrap gap-[clamp(48px,7vw,120px)] items-center`}>
        <div className="flex-[1.2_1_520px] min-w-0 flex flex-col gap-7 sm:gap-10">
          <T k="personaliza.eyebrow" as="p" className="m-0 jl-eyebrow text-rosa" />
          <T k="personaliza.titulo" as="h2" className="m-0 font-display font-light text-[clamp(52px,6.6vw,104px)] leading-[.92]" />
          <T k="personaliza.texto" as="p" className="m-0 max-w-[520px] text-[15px] sm:text-[17px] leading-[1.75] text-rosa" />
          <div className="grid grid-cols-1 sm:grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-0 sm:gap-x-8 sm:gap-y-7">
            {pasos.map((t, i) => (
              <div key={t} className="flex flex-row sm:flex-col items-baseline sm:items-start gap-5 sm:gap-3 border-t border-crema/35 py-4 sm:pb-0 sm:pt-[18px]">
                <span className="font-display text-[30px] sm:text-[40px] leading-none">0{i + 1}</span>
                <span className="text-[14px] leading-[1.55]">{t}</span>
              </div>
            ))}
          </div>
          <Link to="/design" className={`${btnLight} self-stretch sm:self-start`}>
            <T k="personaliza.boton" /> <Arrow />
          </Link>
        </div>
        <div className="hidden sm:flex flex-[1_1_340px] min-w-0 justify-center relative">
          <img src="/media/sello_blanco_md.png" alt="Sello Julietté" loading="lazy" className="jl-float w-[min(380px,80%)] h-auto block" />
          <Star size={30} color="#fad9cd" className="jl-star absolute left-[4%] top-[10%]" />
          <Star size={18} color="#fad9cd" className="jl-star absolute right-[6%] bottom-[16%]" delay="1.6s" />
        </div>
      </div>
    </section>
  )
}

function Proceso() {
  return (
    <section id="proceso" className={`${container} py-[clamp(72px,10vw,150px)] scroll-mt-6`}>
      <ProcesoComparador />
    </section>
  )
}

function Manifiesto() {
  return (
    <section id="historia" className="relative py-[clamp(80px,11vw,170px)] px-[clamp(24px,4vw,56px)] text-center bg-rosa scroll-mt-6">
      <Star size={34} color="#82001a" className="jl-star absolute left-[12%] top-[22%] hidden sm:block" />
      <Star size={20} color="#82001a" className="jl-star absolute right-[14%] bottom-[26%] hidden sm:block" delay="1.2s" />
      <div className="max-w-[980px] mx-auto flex flex-col items-center gap-[26px] sm:gap-10">
        <T k="manifiesto.eyebrow" as="p" className="m-0 jl-eyebrow" />
        <T k="manifiesto.cita" as="p" className="m-0 font-display font-light text-[clamp(36px,4.6vw,68px)] leading-[1.12]" />
        <T k="manifiesto.texto" as="p" className="m-0 max-w-[640px] text-[15px] sm:text-[16px] leading-[1.8]" />
        <T k="manifiesto.firma" as="p" className="m-0 font-display italic text-[26px] sm:text-[30px]" />
      </div>
    </section>
  )
}

function Superficies() {
  const superficies = lines(useHome().texts['superficies.lista'])
  return (
    <section className={`${container} pt-[clamp(72px,10vw,150px)] pb-[clamp(56px,7vw,100px)]`}>
      <div className="flex flex-wrap justify-between items-end gap-6 mb-10">
        <T k="superficies.titulo" as="h2" className="m-0 font-display font-light text-[clamp(44px,5vw,76px)] leading-[.95]" />
        <T k="superficies.texto" as="p" className="m-0 max-w-[360px] text-[15px] leading-[1.7]" />
      </div>
      <div className="flex flex-col border-b border-borgona">
        {superficies.map((s) => (
          <Link key={s} to="/#pedido" className="jl-row flex justify-between items-center gap-6 py-[26px] border-t border-borgona">
            <span className="font-display text-[clamp(30px,4vw,58px)] leading-none">{s}</span>
            <span className="flex items-center gap-6 text-[11px] sm:text-[13px] tracking-[2px] uppercase font-semibold">
              <span className="hidden xs:inline">Próximamente</span>
              <Arrow size={28} className="jl-row-arrow" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}

export function Cuidados() {
  const cuidados = lines(useHome().texts['cuidados.lista'])
  return (
    <section id="cuidados" className={`${container} pt-[clamp(40px,6vw,80px)] pb-[clamp(72px,10vw,150px)] flex flex-wrap gap-[clamp(32px,6vw,96px)] scroll-mt-6`}>
      <div className="flex-[1_1_320px] min-w-0 flex flex-col gap-[22px]">
        <T k="cuidados.eyebrow" as="p" className="m-0 jl-eyebrow" />
        <T k="cuidados.titulo" as="h2" className="m-0 font-display font-light text-[clamp(44px,5vw,76px)] leading-[.95]" />
      </div>
      <div className="flex-[1.4_1_520px] min-w-0 grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-x-10 content-start">
        {cuidados.map((c, i) => (
          <p key={c} className="m-0 py-[18px] sm:py-5 border-t border-borgona flex gap-[18px] text-[15px]">
            <span className="font-bold">0{i + 1}</span>
            {c}
          </p>
        ))}
      </div>
    </section>
  )
}

const BLOCKS: Record<SectionId, () => React.ReactNode> = {
  portada: () => <Hero />,
  cinta: () => <MarqueeBand />,
  // Colección y videos comparten el fondo vino: cada una lo lleva para poder moverlas por separado
  coleccion: () => <div className="bg-vino text-crema"><Collection /></div>,
  videos: () => <div className="bg-vino text-crema"><Videos /></div>,
  personaliza: () => <Personaliza />,
  proceso: () => <Proceso />,
  manifiesto: () => <Manifiesto />,
  superficies: () => <Superficies />,
  cuidados: () => <Cuidados />,
}

export default function Home() {
  usePageMeta('', 'Tote bags y piezas pintadas a mano y personalizadas. Romance hecho arte.')
  // El orden y las secciones ocultas se eligen en el panel ("Editar el sitio")
  const { order, hidden, editing } = useHome()
  return (
    <>
      {order
        .filter((id) => !hidden.includes(id) || editing)
        .map((id) => (
          <EditableSection key={id} id={id}>
            {editing && hidden.includes(id) ? <div className="opacity-35 grayscale">{BLOCKS[id]()}</div> : BLOCKS[id]()}
          </EditableSection>
        ))}
    </>
  )
}
