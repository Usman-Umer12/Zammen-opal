import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import Seo from '../components/Seo'
import Photo from '../components/Photo'
import Reveal from '../components/Reveal'
import ListingCard, { ListingGrid } from '../components/ListingCard'
import { CityHero, CityTabs } from '../components/CityHeader'
import { useCatalog } from '../hooks/useCatalog'
import { CITY_THEMES } from '../lib/cityThemes'
import NotFound from './NotFound'

/* ───────── LOCAL IMAGES (src/assets) ───────── */
import lbuild1 from '../assets/lbuild1.jpeg'
import lbuild2 from '../assets/lbuild2.jpeg'
import lbuild3 from '../assets/lbuild3.jpeg'
import lbuild4 from '../assets/lbuild4.jpeg'
import murree1 from '../assets/muree.jpeg'

/* ───────── ABOUT CONTENT (only for cities with custom text) ─────────
   Cities added from the admin panel work without any entry here:
   they use the description and photos saved in the admin panel. */

const ABOUT = {
  lahore: {
    eyebrow: 'About Lahore',
    title: 'Why stay in Lahore',
    paragraphs: [
      'Lahore is where history, food and hospitality meet. Wake up near the monument that marks the 1940 Lahore Resolution, then spend the day in gardens, old bazaars and Mughal-era landmarks.',
      'Our Lahore apartments keep you close to the city’s best, so every evening can end with a proper Lahori dinner.',
    ],
    images: [lbuild1, lbuild2, lbuild3, lbuild4],
  },
  murree: {
    eyebrow: 'About Murree',
    title: 'Why stay in Murree',
    paragraphs: [
      'Murree is where cool mountain air, pine forests and calm evenings come together.',
    ],
    images: [murree1],
  },
  islamabad: {
    eyebrow: 'About Islamabad',
    title: 'Why stay in Islamabad',
    paragraphs: [
      'Islamabad is Pakistan’s quiet, orderly capital, set against the Margalla Hills. Its landmark, the Faisal Mosque, is known for a tent-inspired design with no traditional dome.',
      'Stay in a peaceful, tree-lined city with easy access to hiking trails, viewpoints and the Murree road.',
    ],
    images: [],
    comingSoon: true,
  },
}

/* ───────── DESIGN TOKENS ───────── */

const FONT_SANS = "font-['Inter',ui-sans-serif,system-ui,sans-serif]"
const FONT_HEADING = "font-['Playfair_Display',Georgia,'Times_New_Roman',serif]"

const FULL = 'w-full px-5 sm:px-8 lg:px-14'

const BTN =
  'inline-flex items-center justify-center gap-2 border px-6 py-3.5 text-[11px] font-semibold uppercase tracking-[0.18em] transition duration-300'

const BTN_WHITE = `${BTN} border-white bg-white text-black hover:bg-transparent hover:text-white`
const BTN_GHOST = `${BTN} border-white/50 bg-transparent text-white hover:border-white hover:bg-white hover:text-black`

/* ───────── ABOUT SECTION ───────── */

function AboutImages({ city, about }) {
  const { images, comingSoon } = about

  if (comingSoon || !images.length) {
    return (
      <div className="flex aspect-[4/3] flex-col items-center justify-center gap-3 bg-neutral-900 text-center">
        <span className={`${FONT_HEADING} text-2xl font-medium text-white sm:text-4xl`}>
          {comingSoon ? 'Coming soon' : 'Photos coming soon'}
        </span>
        <span className="block h-px w-10 bg-white/60" />
      </div>
    )
  }

  if (images.length > 1) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {images.slice(0, 4).map((src, n) => (
          <div
            key={src}
            className={`group relative aspect-[3/4] overflow-hidden bg-neutral-200 ${
              n % 2 === 1 ? 'mt-6 sm:mt-10' : ''
            }`}
          >
            <Photo
              src={src}
              alt={`${city} ${n + 1}`}
              className="absolute inset-0 h-full w-full object-cover transition duration-700 ease-out group-hover:scale-105"
            />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="group relative aspect-[4/3] overflow-hidden bg-neutral-200">
      <Photo
        src={images[0]}
        alt={city}
        className="absolute inset-0 h-full w-full object-cover transition duration-700 ease-out group-hover:scale-105"
      />
    </div>
  )
}

function AboutSection({ city, about }) {
  return (
    <section className="bg-white py-12 md:py-20">
      <div className={FULL}>
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <Reveal>
            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-[0.28em] text-neutral-500">
                {about.eyebrow}
              </span>

              <h2
                className={`${FONT_HEADING} mt-4 block text-2xl font-medium leading-tight text-black sm:text-3xl md:text-4xl`}
              >
                {about.title}
              </h2>

              <span className="mt-5 block h-px w-8 bg-black" />

              <div className="mt-6 space-y-5">
                {about.paragraphs.map((p, i) => (
                  <p
                    key={i}
                    className="block text-[15px] font-normal leading-8 text-neutral-600 sm:text-base"
                  >
                    {p}
                  </p>
                ))}
              </div>
            </div>
          </Reveal>

          <Reveal delay={150}>
            <AboutImages city={city} about={about} />
          </Reveal>
        </div>
      </div>
    </section>
  )
}

/* ───────── LOCATION DETAIL PAGE ───────── */

export default function LocationDetail() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { locations = [], listings = [], loading } = useCatalog()

  if (loading) {
    return (
      <div
        className={`${FONT_SANS} ${FULL} py-40 text-center text-sm uppercase tracking-[0.24em] text-neutral-500`}
      >
        Loading…
      </div>
    )
  }

  /* The city comes from the database (admin panel).
     Match by slug OR by name, so old links like /locations/pindi still work. */
  const wanted = decodeURIComponent(slug || '').toLowerCase()

  const loc = locations.find(
    (l) =>
      (l.slug || '').toLowerCase() === wanted ||
      (l.name || '').toLowerCase() === wanted
  )

  if (!loc) return <NotFound />

  const city = loc.name
  const citySlug = (loc.slug || loc.name || '').toLowerCase()
  const theme = CITY_THEMES[city]
  const others = locations.filter((l) => l.id !== loc.id)

  /* Buildings of this city (added from the admin panel) */
  const cityListings = listings.filter((l) => l.location_id === loc.id)

  /* About block: custom text if we have it, otherwise built from the admin data */
  const custom = ABOUT[citySlug]
  const listingImages = cityListings.map((l) => l.image_url).filter(Boolean)

  const about = custom
    ? {
        ...custom,
        images: custom.images.length ? custom.images : [...new Set(listingImages)],
      }
    : {
        eyebrow: `About ${city}`,
        title: `Why stay in ${city}`,
        paragraphs: [
          loc.description ||
            theme?.short ||
            `Comfortable furnished apartments in ${city}.`,
        ],
        images: [
          ...new Set([loc.image_url, ...listingImages].filter(Boolean)),
        ],
      }

  const comingSoon = Boolean(custom?.comingSoon)

  return (
    <div className={`${FONT_SANS} bg-white`}>
      <Seo
        title={`${city} stays`}
        description={`Furnished apartment stays in ${city}${
          theme ? `, near ${theme.landmark}` : ''
        }. Book with Glory Stays.`}
        path={`/locations/${citySlug}`}
      />

      <CityHero city={city} location={loc} />

      <CityTabs
        value={city}
        cities={locations.map((l) => l.name)}
        allLabel="All locations"
        onChange={(name) => {
          if (!name) return navigate('/locations')
          const target = locations.find((l) => l.name === name)
          navigate(
            `/locations/${(target?.slug || name).toString().toLowerCase()}`
          )
        }}
      />

      <AboutSection city={city} about={about} />

      {/* Buildings / apartments in this city */}
      {!comingSoon && (
        <section className="border-t border-neutral-200 bg-neutral-50 py-12 md:py-20">
          <div className={FULL}>
            <Reveal>
              <span className="block text-[11px] font-semibold uppercase tracking-[0.28em] text-neutral-500">
                Buildings &amp; apartments
              </span>
              <h2
                className={`${FONT_HEADING} mt-4 block text-2xl font-medium leading-tight text-black sm:text-3xl md:text-4xl`}
              >
                Stays in {city}
              </h2>
              <span className="mt-5 block h-px w-8 bg-black" />
            </Reveal>

            {cityListings.length === 0 ? (
              <p className="mt-10 py-6 text-center text-[15px] text-neutral-500">
                No apartments in {city} yet.
              </p>
            ) : (
              <ListingGrid className="mt-8">
                {cityListings.map((listing, i) => (
                  <Reveal key={listing.id} delay={(i % 3) * 100} className="h-full">
                    <ListingCard listing={listing} index={i} />
                  </Reveal>
                ))}
              </ListingGrid>
            )}
          </div>
        </section>
      )}

      {/* Call to action */}
      <section className="bg-neutral-900 py-14 text-white md:py-20">
        <div className={FULL}>
          <Reveal>
            <div className="mx-auto max-w-3xl text-center">
              <span className="block text-[11px] font-semibold uppercase tracking-[0.28em] text-neutral-400">
                Stay in {city}
              </span>

              <h2
                className={`${FONT_HEADING} mt-4 block text-2xl font-medium leading-tight text-white sm:text-3xl md:text-4xl`}
              >
                Ready to experience {city}?
              </h2>

              <span className="mx-auto mt-5 block h-px w-8 bg-white" />

              <p className="mt-5 block text-[15px] font-normal leading-8 text-neutral-300 sm:text-base">
                Browse our furnished apartments in {city}, or send an inquiry
                and we will confirm availability on WhatsApp.
              </p>

              <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
                {!comingSoon && (
                  <Link to={`/stays?city=${citySlug}`} className={BTN_WHITE}>
                    View stays in {city}
                    <ArrowRight size={14} />
                  </Link>
                )}

                {/* Home page uses /book. If your route is /booking, change it here. */}
                <Link to="/book" className={BTN_GHOST}>
                  Book now
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Other destinations */}
      {others.length > 0 && (
        <section className="border-t border-neutral-200 bg-neutral-50 py-12 md:py-16">
          <div className={FULL}>
            <span className="block text-[11px] font-semibold uppercase tracking-[0.28em] text-neutral-500">
              More destinations
            </span>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
              {others.map((c, i) => (
                <Reveal key={c.id} delay={i * 100}>
                  <Link
                    to={`/locations/${(c.slug || c.name || '').toString().toLowerCase()}`}
                    className="group flex min-h-[100px] items-center justify-between border border-neutral-300 bg-white px-6 py-6 transition duration-300 hover:border-black sm:px-8"
                  >
                    <h3
                      className={`${FONT_HEADING} text-xl font-medium text-black transition duration-300 group-hover:translate-x-1 sm:text-2xl`}
                    >
                      {c.name}
                    </h3>

                    <ArrowRight
                      size={19}
                      className="shrink-0 text-black transition duration-300 group-hover:translate-x-1"
                    />
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}