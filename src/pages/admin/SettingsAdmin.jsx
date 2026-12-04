import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  LoaderCircle,
  MapPin,
  Plus,
  Save,
  Trash2,
  X,
  BedDouble,
  Building2,
  ArrowRight,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { supabase, IMAGE_BUCKET, isSupabaseConfigured } from '../../lib/supabase'
import { slugify } from '../../lib/utils'

/* ───────── HELPERS ───────── */

/* Update that tells you when nothing was saved.
   Supabase returns NO error when a row-level-security policy blocks an update:
   it just changes 0 rows. We check for that. */
async function updateRow(table, id, payload) {
  const { data, error } = await supabase
    .from(table)
    .update(payload)
    .eq('id', id)
    .select()

  if (error) throw error

  if (!data || data.length === 0) {
    throw new Error(
      'Nothing was saved. The database blocked this update (permissions / RLS). Please check the policies for this table in Supabase.'
    )
  }

  return data[0]
}

async function insertRow(table, payload) {
  const { data, error } = await supabase
    .from(table)
    .insert(payload)
    .select()
    .single()

  if (error) throw error
  return data
}

function friendlyError(err) {
  const msg = String(err?.message || err || '')

  if (err?.code === '23505') return 'This name or URL slug already exists. Please use a different one.'
  if (err?.code === '23503')
    return 'Cannot delete: buildings are still using this. Delete or move those buildings first.'
  if (/row-level security|permission denied/i.test(msg))
    return 'Not allowed by the database (RLS policy). Please check the table policies in Supabase.'

  return msg || 'Something went wrong.'
}

async function uploadImage(file) {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select an image file (JPG, PNG or WebP).')
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image must be smaller than 10 MB.')
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const path = `locations/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`

  const { error } = await supabase.storage
    .from(IMAGE_BUCKET)
    .upload(path, file, { cacheControl: '31536000', upsert: false, contentType: file.type })

  if (error) throw error

  const { data } = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path)
  return data.publicUrl
}

const inputClass =
  'block w-full min-h-[44px] rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-black'
const labelClass = 'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-neutral-500'

/* ───────── PAGE ───────── */

export default function SettingsAdmin() {
  const [locations, setLocations] = useState([])
  const [types, setTypes] = useState([])
  const [counts, setCounts] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const flash = useCallback((message) => {
    setNotice(message)
    setTimeout(() => setNotice(''), 3000)
  }, [])

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase is not configured.')
      setLoading(false)
      return
    }

    const [loc, typ, lst] = await Promise.all([
      supabase.from('locations').select('*').order('sort_order').order('name'),
      supabase.from('apartment_types').select('*').order('sort_order').order('name'),
      supabase.from('listings').select('id, location_id'),
    ])

    if (loc.error || typ.error) {
      setError(friendlyError(loc.error || typ.error))
    } else {
      setLocations(loc.data || [])
      setTypes(typ.data || [])
    }

    /* How many buildings each city has (a failure here is not critical) */
    const byCity = {}
    ;(lst.data || []).forEach((row) => {
      byCity[row.location_id] = (byCity[row.location_id] || 0) + 1
    })
    setCounts(byCity)

    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (loading) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-neutral-500">
        <LoaderCircle size={24} className="animate-spin" />
        <p className="text-sm">Loading...</p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl space-y-12 text-black">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">
          Settings
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
          Locations &amp; apartment types
        </h1>
        <p className="mt-1.5 text-sm text-neutral-500">
          Add the cities you operate in and the apartment categories. Buildings are added
          under these cities.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p className="flex-1">{error}</p>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss">
            <X size={16} />
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          <CheckCircle2 size={18} className="shrink-0" />
          <p>{notice}</p>
        </div>
      )}

      {/* ───────── HOW IT WORKS ───────── */}
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            n: '1',
            title: 'Add a city',
            text: 'Name, photo and a short description. Use the first card below.',
          },
          {
            n: '2',
            title: 'Add buildings',
            text: 'On each city card, press "Add building" and fill in the details.',
          },
          {
            n: '3',
            title: 'Publish',
            text: 'Buildings with a photo appear on the website under that city.',
          },
        ].map((step) => (
          <div key={step.n} className="rounded-xl border border-neutral-200 bg-white p-4">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black text-xs font-semibold text-white">
              {step.n}
            </span>
            <p className="mt-3 text-sm font-semibold">{step.title}</p>
            <p className="mt-1 text-xs leading-5 text-neutral-500">{step.text}</p>
          </div>
        ))}
      </div>

      {/* ───────── LOCATIONS ───────── */}
      <section>
        <div className="mb-5 flex items-center gap-2">
          <MapPin size={19} />
          <h2 className="text-lg font-semibold">Cities / locations</h2>
          <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-600">
            {locations.length}
          </span>
        </div>

        <div className="space-y-4">
          <LocationCard
            key={`new-loc-${locations.length}`}
            isNew
            item={{
              name: '',
              slug: '',
              description: '',
              image_url: '',
              sort_order: locations.length + 1,
              is_active: true,
            }}
            onDone={(msg) => {
              flash(msg)
              load()
            }}
            onError={setError}
          />

          {locations.map((item) => (
            <LocationCard
              key={item.id}
              buildingCount={counts[item.id] || 0}
              item={item}
              onDone={(msg) => {
                flash(msg)
                load()
              }}
              onError={setError}
            />
          ))}
        </div>
      </section>

      {/* ───────── TYPES ───────── */}
      <section>
        <div className="mb-5 flex items-center gap-2">
          <BedDouble size={19} />
          <h2 className="text-lg font-semibold">Apartment types</h2>
          <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-600">
            {types.length}
          </span>
        </div>

        <div className="space-y-4">
          <TypeCard
            key={`new-type-${types.length}`}
            isNew
            item={{ name: '', bedrooms: 1, sort_order: types.length + 1 }}
            onDone={(msg) => {
              flash(msg)
              load()
            }}
            onError={setError}
          />

          {types.map((item) => (
            <TypeCard
              key={item.id}
              item={item}
              onDone={(msg) => {
                flash(msg)
                load()
              }}
              onError={setError}
            />
          ))}
        </div>
      </section>
    </div>
  )
}

/* ───────── LOCATION CARD ───────── */

function LocationCard({ item, isNew = false, buildingCount = 0, onDone, onError }) {
  const [d, setD] = useState({
    ...item,
    description: item.description ?? '',
    image_url: item.image_url ?? '',
    sort_order: item.sort_order ?? 0,
    is_active: item.is_active ?? true,
  })
  const [busy, setBusy] = useState('')
  const fileRef = useRef(null)

  const set = (key) => (e) =>
    setD((cur) => ({
      ...cur,
      [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value,
    }))

  async function pickImage(file) {
    if (!file) return
    onError('')
    setBusy('upload')

    try {
      const url = await uploadImage(file)
      setD((cur) => ({ ...cur, image_url: url }))
    } catch (err) {
      onError(friendlyError(err))
    } finally {
      setBusy('')
    }
  }

  async function save() {
    onError('')

    if (!d.name.trim()) {
      onError('Please enter the city name.')
      return
    }

    const payload = {
      name: d.name.trim(),
      slug: slugify((d.slug || '').trim() || d.name),
      description: d.description.trim() || null,
      image_url: d.image_url || null,
      sort_order: Number(d.sort_order) || 0,
      is_active: d.is_active,
    }

    setBusy('save')

    try {
      if (isNew) await insertRow('locations', payload)
      else await updateRow('locations', item.id, payload)

      onDone(
        isNew
          ? `City added. Find "${payload.name}" in the list below and press "Add building".`
          : 'City updated.'
      )
    } catch (err) {
      onError(friendlyError(err))
    } finally {
      setBusy('')
    }
  }

  async function remove() {
    if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) return

    onError('')
    setBusy('delete')

    try {
      const { data, error } = await supabase
        .from('locations')
        .delete()
        .eq('id', item.id)
        .select()

      if (error) throw error
      if (!data || data.length === 0) {
        throw new Error('Nothing was deleted. The database blocked this (permissions / RLS).')
      }

      onDone('City deleted.')
    } catch (err) {
      onError(friendlyError(err))
    } finally {
      setBusy('')
    }
  }

  const working = Boolean(busy)

  return (
    <div
      className={`rounded-xl border bg-white p-5 ${
        isNew ? 'border-dashed border-neutral-400' : 'border-neutral-200'
      }`}
    >
      {isNew && (
        <p className="mb-4 text-sm font-semibold text-neutral-800">Add a new city</p>
      )}

      {!isNew && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-neutral-50 px-4 py-3">
          <p className="flex items-center gap-2 text-sm text-neutral-700">
            <Building2 size={16} />
            <span>
              <strong>{buildingCount}</strong>{' '}
              {buildingCount === 1 ? 'building' : 'buildings'} in {item.name}
            </span>
          </p>

          <Link
            to={`/admin/listings/new?city=${item.id}`}
            className="inline-flex items-center gap-2 rounded-lg bg-black px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800"
          >
            Add building in {item.name}
            <ArrowRight size={14} />
          </Link>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
        {/* Image */}
        <div>
          <span className={labelClass}>City photo</span>

          <div className="relative aspect-[4/3] overflow-hidden rounded-lg border border-neutral-200 bg-neutral-100">
            {d.image_url ? (
              <img src={d.image_url} alt={d.name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-1 text-neutral-400">
                <ImagePlus size={24} strokeWidth={1.4} />
                <span className="text-xs">No photo</span>
              </div>
            )}

            {busy === 'upload' && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
                <LoaderCircle size={22} className="animate-spin" />
              </div>
            )}
          </div>

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              pickImage(e.target.files?.[0])
              e.target.value = ''
            }}
          />

          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={working}
              onClick={() => fileRef.current?.click()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-neutral-300 px-3 py-2 text-xs font-semibold transition hover:border-black disabled:opacity-50"
            >
              <ImagePlus size={14} />
              {d.image_url ? 'Replace' : 'Upload'}
            </button>

            {d.image_url && (
              <button
                type="button"
                disabled={working}
                onClick={() => setD((cur) => ({ ...cur, image_url: '' }))}
                className="inline-flex items-center justify-center rounded-lg border border-neutral-300 px-3 py-2 text-neutral-600 transition hover:border-red-300 hover:text-red-600 disabled:opacity-50"
                aria-label="Remove photo"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Fields */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelClass}>City name *</label>
            <input
              className={inputClass}
              value={d.name}
              onChange={set('name')}
              placeholder="e.g. Lahore"
            />
          </div>

          <div>
            <label className={labelClass}>URL slug</label>
            <input
              className={inputClass}
              value={d.slug || ''}
              onChange={set('slug')}
              placeholder="Auto from name"
            />
          </div>

          <div className="sm:col-span-2">
            <label className={labelClass}>Short description</label>
            <textarea
              rows={3}
              className={`${inputClass} resize-y`}
              value={d.description}
              onChange={set('description')}
              placeholder="Shown on the Locations page"
            />
          </div>

          <div>
            <label className={labelClass}>Order (smaller = first)</label>
            <input
              type="number"
              className={inputClass}
              value={d.sort_order}
              onChange={set('sort_order')}
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-neutral-200 px-4 py-3 sm:mt-6">
            <span>
              <span className="block text-sm font-semibold">Show on website</span>
              <span className="block text-xs text-neutral-500">
                Turn off to hide this city.
              </span>
            </span>
            <input
              type="checkbox"
              checked={d.is_active}
              onChange={set('is_active')}
              className="h-4 w-4 cursor-pointer accent-black"
            />
          </label>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-neutral-100 pt-4">
        {isNew ? (
          <span />
        ) : (
          <button
            type="button"
            disabled={working}
            onClick={remove}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-neutral-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
          >
            {busy === 'delete' ? (
              <LoaderCircle size={14} className="animate-spin" />
            ) : (
              <Trash2 size={14} />
            )}
            Delete
          </button>
        )}

        <button
          type="button"
          disabled={working}
          onClick={save}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-black px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50"
        >
          {busy === 'save' ? (
            <LoaderCircle size={16} className="animate-spin" />
          ) : isNew ? (
            <Plus size={16} />
          ) : (
            <Save size={16} />
          )}
          {isNew ? 'Add city' : 'Save changes'}
        </button>
      </div>
    </div>
  )
}

/* ───────── TYPE CARD ───────── */

function TypeCard({ item, isNew = false, onDone, onError }) {
  const [d, setD] = useState({
    name: item.name ?? '',
    bedrooms: item.bedrooms ?? 1,
    sort_order: item.sort_order ?? 0,
  })
  const [busy, setBusy] = useState('')

  const set = (key) => (e) => setD((cur) => ({ ...cur, [key]: e.target.value }))

  /* Some databases have a "slug" column on apartment_types, some do not.
     We try with a slug first and retry without it if the column is missing. */
  async function write(payload) {
    const run = (body) =>
      isNew ? insertRow('apartment_types', body) : updateRow('apartment_types', item.id, body)

    try {
      return await run({ ...payload, slug: slugify(payload.name) })
    } catch (err) {
      if (/slug/i.test(String(err?.message)) && /column|schema/i.test(String(err?.message))) {
        return run(payload)
      }
      throw err
    }
  }

  async function save() {
    onError('')

    if (!d.name.trim()) {
      onError('Please enter the apartment type name.')
      return
    }

    const payload = {
      name: d.name.trim(),
      bedrooms: d.bedrooms === '' ? null : Number(d.bedrooms),
      sort_order: Number(d.sort_order) || 0,
    }

    setBusy('save')

    try {
      await write(payload)
      onDone(isNew ? 'Apartment type added.' : 'Apartment type updated.')
    } catch (err) {
      onError(friendlyError(err))
    } finally {
      setBusy('')
    }
  }

  async function remove() {
    if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) return

    onError('')
    setBusy('delete')

    try {
      const { data, error } = await supabase
        .from('apartment_types')
        .delete()
        .eq('id', item.id)
        .select()

      if (error) throw error
      if (!data || data.length === 0) {
        throw new Error('Nothing was deleted. The database blocked this (permissions / RLS).')
      }

      onDone('Apartment type deleted.')
    } catch (err) {
      onError(friendlyError(err))
    } finally {
      setBusy('')
    }
  }

  const working = Boolean(busy)

  return (
    <div
      className={`rounded-xl border bg-white p-5 ${
        isNew ? 'border-dashed border-neutral-400' : 'border-neutral-200'
      }`}
    >
      {isNew && (
        <p className="mb-4 text-sm font-semibold text-neutral-800">Add a new apartment type</p>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-1">
          <label className={labelClass}>Type name *</label>
          <input
            className={inputClass}
            value={d.name}
            onChange={set('name')}
            placeholder="e.g. 2 Bedroom"
          />
        </div>

        <div>
          <label className={labelClass}>Bedrooms (0 = Studio)</label>
          <input
            type="number"
            min="0"
            className={inputClass}
            value={d.bedrooms}
            onChange={set('bedrooms')}
          />
        </div>

        <div>
          <label className={labelClass}>Order</label>
          <input
            type="number"
            className={inputClass}
            value={d.sort_order}
            onChange={set('sort_order')}
          />
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-neutral-100 pt-4">
        {isNew ? (
          <span />
        ) : (
          <button
            type="button"
            disabled={working}
            onClick={remove}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-neutral-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
          >
            {busy === 'delete' ? (
              <LoaderCircle size={14} className="animate-spin" />
            ) : (
              <Trash2 size={14} />
            )}
            Delete
          </button>
        )}

        <button
          type="button"
          disabled={working}
          onClick={save}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-black px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50"
        >
          {busy === 'save' ? (
            <LoaderCircle size={16} className="animate-spin" />
          ) : isNew ? (
            <Plus size={16} />
          ) : (
            <Save size={16} />
          )}
          {isNew ? 'Add type' : 'Save changes'}
        </button>
      </div>
    </div>
  )
}