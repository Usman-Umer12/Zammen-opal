import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  Trash2,
  RefreshCw,
  Building2,
  MapPin,
  AlertCircle,
  ImageOff,
} from 'lucide-react'
import { supabase, isSupabaseConfigured } from '../../lib/supabase'
import { formatPrice } from '../../lib/utils'
import Photo from '../../components/Photo'

export default function ListingsAdmin() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [cityFilter, setCityFilter] = useState('all')
  const [actionId, setActionId] = useState(null)

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase is not configured. Please check your environment variables.')
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    const { data, error: fetchError } = await supabase
      .from('listings')
      .select('*, location:locations(name), type:apartment_types(name)')
      .order('created_at', { ascending: false })

    if (fetchError) {
      setError(fetchError.message)
      setRows([])
    } else {
      setRows(data || [])
    }

    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function togglePublished(row) {
    if (!supabase || actionId) return

    /* A building without a photo would show a default (wrong) picture */
    if (!row.is_published && !row.image_url) {
      setError(
        `"${row.title}" has no main photo. Click Edit and upload a photo of this city's building before publishing.`
      )
      return
    }

    setActionId(row.id)
    setError('')

    const { error } = await supabase
      .from('listings')
      .update({ is_published: !row.is_published })
      .eq('id', row.id)

    if (error) {
      setError(error.message)
    } else {
      setRows((current) =>
        current.map((item) =>
          item.id === row.id
            ? { ...item, is_published: !row.is_published }
            : item
        )
      )
    }

    setActionId(null)
  }

  async function remove(row) {
    if (!supabase || actionId) return

    const confirmed = window.confirm(
      `Are you sure you want to delete "${row.title}"? This action cannot be undone.`
    )

    if (!confirmed) return

    setActionId(row.id)
    setError('')

    const { error } = await supabase
      .from('listings')
      .delete()
      .eq('id', row.id)

    if (error) {
      setError(error.message)
    } else {
      setRows((current) => current.filter((item) => item.id !== row.id))
    }

    setActionId(null)
  }

  const cities = [
    ...new Set(rows.map((row) => row.location?.name).filter(Boolean)),
  ].sort()

  const filteredRows = rows.filter((row) => {
    const term = search.trim().toLowerCase()

    const matchesSearch =
      !term ||
      row.title?.toLowerCase().includes(term) ||
      row.location?.name?.toLowerCase().includes(term) ||
      row.type?.name?.toLowerCase().includes(term)

    const matchesFilter =
      filter === 'all' ||
      (filter === 'published' && row.is_published) ||
      (filter === 'hidden' && !row.is_published)

    const matchesCity =
      cityFilter === 'all' || row.location?.name === cityFilter

    return matchesSearch && matchesFilter && matchesCity
  })

  const publishedCount = rows.filter((row) => row.is_published).length
  const hiddenCount = rows.length - publishedCount
  const noPhotoCount = rows.filter((row) => !row.image_url).length

  return (
    <div className="min-w-0 space-y-7 text-black">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">
            Property management
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Buildings &amp; apartments
          </h1>
          <p className="mt-1.5 text-sm text-neutral-500">
            Add or edit buildings, photos, descriptions, prices and website visibility.
          </p>
        </div>

        <Link
          to="/admin/listings/new"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-black px-5 py-3 text-sm font-semibold text-white transition hover:bg-neutral-800"
        >
          <Plus size={17} />
          Add building / apartment
        </Link>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {!loading && noPhotoCount > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <ImageOff size={18} className="mt-0.5 shrink-0" />
          <p>
            {noPhotoCount} {noPhotoCount === 1 ? 'item has' : 'items have'} no main
            photo. The website shows a default picture for these. Click{' '}
            <strong>Edit</strong> and upload a photo of the correct city's building.
          </p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Total buildings / apartments"
          value={rows.length}
          icon={<Building2 size={19} />}
        />
        <StatCard
          label="Published"
          value={publishedCount}
          icon={<Eye size={19} />}
        />
        <StatCard
          label="Hidden"
          value={hiddenCount}
          icon={<EyeOff size={19} />}
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-neutral-200 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search buildings, cities..."
              className="h-11 w-full rounded-lg border border-neutral-200 bg-white pl-10 pr-3 text-sm outline-none transition placeholder:text-neutral-400 focus:border-black"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              aria-label="Filter by city"
              className="h-11 flex-1 rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-black sm:flex-none"
            >
              <option value="all">All cities</option>
              {cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              aria-label="Filter by status"
              className="h-11 flex-1 rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-black sm:flex-none"
            >
              <option value="all">All status</option>
              <option value="published">Published</option>
              <option value="hidden">Hidden</option>
            </select>

            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-neutral-200 transition hover:bg-neutral-100 disabled:opacity-50"
              aria-label="Refresh list"
            >
              <RefreshCw
                size={16}
                className={loading ? 'animate-spin' : ''}
              />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-neutral-500">
            <RefreshCw size={22} className="animate-spin" />
            <p className="text-sm">Loading...</p>
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-neutral-100">
              <Building2 size={23} className="text-neutral-500" />
            </div>
            <h3 className="mt-4 text-base font-semibold">
              {rows.length === 0 ? 'Nothing added yet' : 'No results found'}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-neutral-500">
              {rows.length === 0
                ? 'Add your first building or apartment to start managing your properties.'
                : 'Try changing your search or filters.'}
            </p>

            {rows.length === 0 && (
              <Link
                to="/admin/listings/new"
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-black px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800"
              >
                <Plus size={16} />
                Add building / apartment
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[minmax(0,1.8fr)_minmax(120px,0.8fr)_minmax(120px,0.8fr)_110px_220px] gap-4 border-b border-neutral-200 bg-neutral-50 px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-500 lg:grid">
              <span>Building / apartment</span>
              <span>City</span>
              <span>Type / Price</span>
              <span>Status</span>
              <span className="text-right">Actions</span>
            </div>

            <div className="divide-y divide-neutral-100">
              {filteredRows.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-col gap-4 p-4 transition hover:bg-neutral-50/70 sm:flex-row sm:items-center sm:p-5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="relative h-[76px] w-[104px] shrink-0 overflow-hidden rounded-lg bg-neutral-100">
                      {row.image_url ? (
                        <Photo src={row.image_url} alt={row.title} />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-amber-50 text-amber-700">
                          <ImageOff size={18} />
                          <span className="text-[10px] font-semibold uppercase tracking-wide">
                            No photo
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <Link
                        to={`/admin/listings/${row.id}`}
                        className="block truncate text-sm font-semibold text-black hover:underline"
                      >
                        {row.title}
                      </Link>
                      <p className="mt-1 flex items-center gap-1 text-xs text-neutral-500">
                        <MapPin size={13} />
                        {row.location?.name || 'No city'}
                      </p>
                      <p className="mt-1 text-xs text-neutral-500 sm:hidden">
                        {row.type?.name || 'No type'} ·{' '}
                        {row.price != null ? formatPrice(row.price) : 'Price on request'}
                      </p>
                    </div>
                  </div>

                  <div className="hidden min-w-0 lg:block">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1 text-xs font-medium text-neutral-700">
                      <MapPin size={12} />
                      {row.location?.name || '—'}
                    </span>
                  </div>

                  <div className="hidden min-w-0 text-sm lg:block">
                    <p className="font-medium text-neutral-800">
                      {row.type?.name || '—'}
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">
                      {row.price != null
                        ? formatPrice(row.price)
                        : 'Price on request'}
                    </p>
                  </div>

                  <div>
                    <span
                      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${
                        row.is_published
                          ? 'bg-black text-white'
                          : 'bg-neutral-100 text-neutral-600'
                      }`}
                    >
                      {row.is_published ? 'Published' : 'Hidden'}
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 border-t border-neutral-100 pt-3 sm:border-0 sm:pt-0">
                    <Link
                      to={`/admin/listings/${row.id}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-300 px-3 text-xs font-semibold text-neutral-800 transition hover:border-black hover:bg-neutral-50"
                    >
                      <Pencil size={14} />
                      Edit
                    </Link>

                    <button
                      type="button"
                      onClick={() => togglePublished(row)}
                      disabled={actionId === row.id}
                      title={row.is_published ? 'Hide from website' : 'Publish on website'}
                      aria-label={row.is_published ? 'Hide from website' : 'Publish on website'}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-600 transition hover:bg-neutral-100 hover:text-black disabled:opacity-40"
                    >
                      {row.is_published ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>

                    <button
                      type="button"
                      onClick={() => remove(row)}
                      disabled={actionId === row.id}
                      title="Delete"
                      aria-label="Delete"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {!loading && filteredRows.length > 0 && (
          <div className="border-t border-neutral-200 bg-neutral-50 px-5 py-3">
            <p className="text-xs text-neutral-500">
              Showing {filteredRows.length} of {rows.length}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

function StatCard({ label, value, icon }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-neutral-500">{label}</p>
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700">
          {icon}
        </span>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  )
}