import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import Seo from '../components/Seo'
import Photo from '../components/Photo'
import Reveal from '../components/Reveal'
import ListingCard, { ListingGrid } from '../components/ListingCard'
import { useCatalog } from '../hooks/useCatalog'
import { CITY_THEMES, commonsFile } from '../lib/cityThemes'

/* ───────── LOCAL IMAGES (src/assets) ───────── */
import lbuild1 from '../assets/lbuild1.jpeg'
import lbuild2 from '../assets/lbuild2.jpeg'
import lbuild3 from '../assets/lbuild3.jpeg'
import lbuild4 from '../assets/lbuild4.jpeg'
import murree1 from '../assets/muree.jpeg'

/* slug -> list of images. More than one image = slideshow on the card. */
const LOCAL_IMAGES = {
  lahore: [lbuild1, lbuild2, lbuild3, lbuild4],
  murree: [murree1],
}

/* Cities that are not live yet: no image, shown as "Coming soon" */
const COMING_SOON = ['islamabad']

/* ───────── DESIGN TOKENS (black & white) ───────── */

const FONT_SANS = "font-['Inter',ui-sans-serif,system-ui,sans-serif]"
const FONT_HEADING = "font-['Playfair_Display',Georgia,'Times_New_Roman',serif]"

/* Same full-width wrapper used across the site */
const FULL = 'w-full px-5 sm:px-8 lg:px-14'

const BTN =
  'inline-flex items-center justify-center gap-2 border px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.16em] transition duration-300 sm:px-6 sm:py-3.5 sm:text-[11px] sm:tracking-[0.18em]'
const BTN_BLACK = `${BTN} border-black bg-black text-white hover:bg-white hover:text-black`

/* ───────── SLIDESHOW (cycles through several images) ───────── */

function CardImages({ images, alt }) {
  const [index, setIndex] = useState(0)
  const count = images.length

  useEffect(() => {
    if (count < 2) return undefined
    const timer = setInterval(() => setIndex((n) => (n + 1) % count), 3500)
    return () => clearInterval(timer)
  }, [count])

  return (
    <>
      {images.map((src, n) => (
        <Photo
          key={src}
          src={src}
          alt={alt}
          className={`absolute inset-0 h-full w-full object-cover transition-all duration-[1200ms] ease-out group-hover:scale-105 ${
            n === index ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}

      {count > 1 && (
        <span className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
          {images.map((_, n) => (
            <span
              key={n}
              className={`h-1.5 rounded-full transition-all duration-500 ${
                n === index ? 'w-5 bg-white' : 'w-1.5 bg-white/60'
              }`}
            />
          ))}
        </span>
      )}
    </>
  )
}

export default function Locations() {
  const { locations = [], listings = [] } = useCatalog()
  const [cityFilter, setCityFilter] = useState('all')

  /* Card photos for a city (a city never gets another city's picture):
     1. local images from assets (Lahore: lbuild1-4, Murree: murree.jpeg)
     2. main photos of the apartments the client added in the admin panel
     3. image uploaded for the location itself (image_url)
     4. the city's own theme photo (only for cities in CITY_THEMES)
     If none exist, the card shows a dark "Photos coming soon" box. */
  const imagesFor = (loc) => {
    const local = LOCAL_IMAGES[loc.slug] || []

    const fromListings = listings
      .filter((listing) => listing.location_id === loc.id && listing.image_url)
      .map((listing) => listing.image_url)

    const all = [...local, ...fromListings]

    if (all.length === 0) {
      const single =
        loc.image_url ||
        (CITY_THEMES[loc.name]
          ? commonsFile(CITY_THEMES[loc.name].images[0], 1200)
          : null)

      if (single) all.push(single)
    }

    /* remove duplicates */
    return [...new Set(all)]
  }

  /* Apartments shown in the "Our apartments" section */
  const shownListings =
    cityFilter === 'all'
      ? listings
      : listings.filter((listing) => listing.location_id === cityFilter)

  /* When the number of cards is odd, the last card spans the full row on mobile */
  const isOddLast = (i) => locations.length % 2 === 1 && i === locations.length - 1

  return (
    <div className={`${FONT_SANS} bg-white`}>
      <Seo
        title="Locations"
        description="Furnished apartment stays in Lahore, Murree and Islamabad with Zameen Opal and Glory Stays."
        path="/locations"
      />

      {/* ───────── PAGE HEADER (black background, white content) ───────── */}
      <section className="border-b border-white/10 bg-neutral-900 pb-10 pt-28 text-white md:pb-14 md:pt-36">
        <div className={FULL}>
          <span className="block text-[11px] font-semibold uppercase tracking-[0.28em] text-neutral-400">
            Locations
          </span>

          <h1
            className={`${FONT_HEADING} mt-5 block max-w-4xl text-3xl font-medium leading-[1.15] tracking-[-0.01em] text-white sm:text-4xl md:text-5xl lg:text-6xl`}
          >
            Stays across Pakistan
          </h1>

          <p className="mt-5 block max-w-3xl text-[15px] font-normal leading-8 text-neutral-300 sm:text-base lg:text-lg">
            From the city comforts of Lahore to the cool air of Murree, choose the
            destination that fits your trip.
          </p>
        </div>
      </section>

      {/* ───────── LOCATION CARDS ───────── */}
      <section className="py-12 md:py-20">
        {locations.length === 0 ? (
          <div className={FULL}>
            <p className="py-10 text-center text-[15px] text-neutral-500">
              Locations will appear here soon.
            </p>
          </div>
        ) : (
          /* 2 columns on mobile (1 2 / 3 4), 3 on large screens */
          <div className={`${FULL} grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3 lg:gap-8`}>
            {locations.map((loc, i) => {
              const theme = CITY_THEMES[loc.name]
              const detailPath = `/locations/${loc.slug}`
              const description = loc.description || theme?.short
              const comingSoon = COMING_SOON.includes(loc.slug)
              const images = comingSoon ? [] : imagesFor(loc)
              const showPlaceholder = comingSoon || images.length === 0

              const imageBoxClass = `relative block overflow-hidden bg-neutral-200 sm:aspect-[4/3] ${
                isOddLast(i) ? 'aspect-[16/9]' : 'aspect-[4/3]'
              }`

              const badge = (
                <span
                  className={`${FONT_HEADING} absolute left-0 top-0 z-10 flex h-8 w-10 items-center justify-center bg-white text-sm text-black sm:h-10 sm:w-14 sm:text-base`}
                >
                  {String(i + 1).padStart(2, '0')}
                </span>
              )

              return (
                <Reveal
                  key={loc.id}
                  delay={(i % 3) * 100}
                  className={isOddLast(i) ? 'col-span-2 lg:col-span-1' : ''}
                >
                  <article
                    className={`group flex h-full flex-col border border-neutral-300 bg-white transition duration-500 ${
                      comingSoon
                        ? ''
                        : 'hover:-translate-y-1 hover:border-black hover:shadow-[0_18px_40px_-20px_rgba(0,0,0,0.35)]'
                    }`}
                  >
                    {/* Image area */}
                    {showPlaceholder ? (
                      <div className={`${imageBoxClass} !bg-neutral-900`}>
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center">
                          <span
                            className={`${FONT_HEADING} text-xl font-medium text-white sm:text-3xl`}
                          >
                            {comingSoon ? 'Coming soon' : 'Photos coming soon'}
                          </span>
                          <span className="block h-px w-8 bg-white/60" />
                        </div>
                        {badge}
                      </div>
                    ) : (
                      <Link
                        to={detailPath}
                        aria-label={`Explore ${loc.name}`}
                        className={imageBoxClass}
                      >
                        <CardImages images={images} alt={loc.name} />
                        {badge}
                      </Link>
                    )}

                    {/* Content */}
                    <div className="flex flex-1 flex-col p-4 sm:p-8">
                      <div className="flex-1">
                        <h2
                          className={`${FONT_HEADING} block text-lg font-medium leading-tight text-black sm:text-[1.7rem]`}
                        >
                          {comingSoon ? (
                            loc.name
                          ) : (
                            <Link to={detailPath} className="transition hover:text-neutral-500">
                              {loc.name}
                            </Link>
                          )}
                        </h2>

                        <span className="mt-3 block h-px w-8 bg-black transition-all duration-500 group-hover:w-14 sm:mt-4" />

                        {description && (
                          <p className="mt-3 line-clamp-3 block text-[13px] font-normal leading-6 text-neutral-600 sm:mt-5 sm:text-[15px] sm:leading-7">
                            {description}
                          </p>
                        )}
                      </div>

                      {/* No button for "Coming soon" cities */}
                      {!comingSoon && (
                        <Link to={detailPath} className={`${BTN_BLACK} mt-5 w-full sm:mt-8`}>
                          Explore {loc.name}
                          <ArrowRight
                            size={14}
                            className="transition duration-300 group-hover:translate-x-1"
                          />
                        </Link>
                      )}
                    </div>
                  </article>
                </Reveal>
              )
            })}
          </div>
        )}
      </section>

      {/* ───────── OUR APARTMENTS (everything added from the admin panel) ───────── */}
      {listings.length > 0 && (
        <section className="border-t border-neutral-200 bg-neutral-50 py-12 md:py-20">
          <div className={FULL}>
            <Reveal>
              <span className="block text-[11px] font-semibold uppercase tracking-[0.28em] text-neutral-500">
                Our apartments
              </span>

              <h2
                className={`${FONT_HEADING} mt-4 block text-2xl font-medium leading-tight text-black sm:text-3xl md:text-4xl`}
              >
                Available apartments
              </h2>

              <span className="mt-5 block h-px w-8 bg-black" />
            </Reveal>

            {/* City filter */}
            <div className="mt-8 flex flex-wrap gap-2">
              {[{ id: 'all', name: 'All' }, ...locations.filter((loc) => !COMING_SOON.includes(loc.slug))].map(
                (loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => setCityFilter(loc.id)}
                    className={`border px-4 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] transition duration-300 sm:text-[11px] ${
                      cityFilter === loc.id
                        ? 'border-black bg-black text-white'
                        : 'border-neutral-300 bg-white text-black hover:border-black'
                    }`}
                  >
                    {loc.name}
                  </button>
                )
              )}
            </div>

            {shownListings.length === 0 ? (
              <p className="mt-10 py-6 text-center text-[15px] text-neutral-500">
                No apartments in this city yet.
              </p>
            ) : (
              <ListingGrid className="mt-8">
                {shownListings.map((listing, i) => (
                  <Reveal key={listing.id} delay={(i % 3) * 100} className="h-full">
                    <ListingCard listing={listing} index={i} />
                  </Reveal>
                ))}
              </ListingGrid>
            )}
          </div>
        </section>
      )}
    </div>
  )
}