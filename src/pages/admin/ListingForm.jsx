import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ImagePlus,
  X,
  Upload,
  Save,
  AlertCircle,
  LoaderCircle,
  Star,
} from 'lucide-react'
import { supabase, IMAGE_BUCKET, isSupabaseConfigured } from '../../lib/supabase'
import { slugify } from '../../lib/utils'

const empty = {
  title: '',
  slug: '',
  description: '',
  price: '',
  location_id: '',
  type_id: '',
  image_url: '',
  gallery: [],
  bedrooms: 1,
  bathrooms: 1,
  guests: 2,
  area_sqft: '',
  amenities: '',
  whatsapp_number: '',
  featured: false,
  is_published: true,
}

const MAX_SIDE = 1920

/* Shrinks big phone photos before upload (max 1920px, WebP).
   If anything fails, the original file is uploaded as it is. */
async function prepareImage(file) {
  try {
    if (file.type === 'image/gif' || file.type === 'image/svg+xml') return file

    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))

    /* Small file that is already small enough: keep it */
    if (scale === 1 && file.size < 1.5 * 1024 * 1024) {
      bitmap.close?.()
      return file
    }

    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close?.()

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.85)
    )

    if (!blob || blob.size >= file.size) return file

    const name = file.name.replace(/\.[^.]+$/, '') || 'photo'
    return new File([blob], `${name}.webp`, { type: 'image/webp' })
  } catch {
    return file
  }
}

/* Turns Supabase storage errors into messages the client understands */
function friendlyUploadError(err) {
  const msg = String(err?.message || err || '')

  if (/bucket not found/i.test(msg)) {
    return `Storage bucket "${IMAGE_BUCKET}" was not found. Create a public bucket with this name in Supabase → Storage (or run the storage SQL).`
  }

  if (/row-level security|policy|not authorized|unauthorized|403/i.test(msg)) {
    return 'Upload is not allowed. Please log in again. If it still fails, the storage permissions (policies) are missing: run the storage SQL in Supabase.'
  }

  if (/payload too large|too large|413/i.test(msg)) {
    return 'This image is too large. Please choose a smaller image.'
  }

  if (/failed to fetch|network/i.test(msg)) {
    return 'Network problem while uploading. Please check your internet and try again.'
  }

  return msg || 'Image upload failed.'
}

async function uploadImage(originalFile) {
  if (!supabase) throw new Error('Supabase is not configured.')

  if (!originalFile.type.startsWith('image/')) {
    throw new Error('Please select an image file (JPG, PNG or WebP).')
  }

  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    throw new Error('Your admin session has expired. Please log in again.')
  }

  const file = await prepareImage(originalFile)

  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image size must be less than 10 MB.')
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`

  const { error } = await supabase.storage
    .from(IMAGE_BUCKET)
    .upload(path, file, {
      cacheControl: '31536000',
      upsert: false,
      contentType: file.type,
    })

  if (error) throw error

  const { data } = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path)

  if (!data?.publicUrl) {
    throw new Error('Unable to generate image URL.')
  }

  return data.publicUrl
}

export default function ListingForm() {
  const { id } = useParams()
  const isNew = !id || id === 'new'
  const navigate = useNavigate()

  const mainInputRef = useRef(null)
  const galleryInputRef = useRef(null)

  const [form, setForm] = useState(empty)
  const [locations, setLocations] = useState([])
  const [types, setTypes] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState('')
  const [dragging, setDragging] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function init() {
      if (!isSupabaseConfigured || !supabase) {
        setError('Supabase is not configured. Check your environment variables.')
        setLoading(false)
        return
      }

      setLoading(true)
      setError('')

      const [loc, typ] = await Promise.all([
        supabase.from('locations').select('id,name').order('sort_order'),
        supabase.from('apartment_types').select('id,name,bedrooms').order('sort_order'),
      ])

      if (!active) return

      if (loc.error || typ.error) {
        setError(loc.error?.message || typ.error?.message || 'Unable to load locations and apartment types.')
        setLoading(false)
        return
      }

      setLocations(loc.data || [])
      setTypes(typ.data || [])

      if (!isNew) {
        const { data, error } = await supabase
          .from('listings')
          .select('*')
          .eq('id', id)
          .single()

        if (!active) return

        if (error) {
          setError(error.message)
        } else {
          setForm({
            ...empty,
            ...data,
            price: data.price ?? '',
            area_sqft: data.area_sqft ?? '',
            image_url: data.image_url ?? '',
            whatsapp_number: data.whatsapp_number ?? '',
            gallery: Array.isArray(data.gallery) ? data.gallery : [],
            amenities: Array.isArray(data.amenities)
              ? data.amenities.join('\n')
              : '',
          })
        }
      }

      if (active) setLoading(false)
    }

    init()

    return () => {
      active = false
    }
  }, [id, isNew])

  const cityName =
    locations.find((item) => String(item.id) === String(form.location_id))?.name || ''

  const set = (key) => (e) => {
    const value =
      e.target.type === 'checkbox'
        ? e.target.checked
        : e.target.value

    setForm((current) => ({
      ...current,
      [key]: value,
    }))
  }

  function onTypeChange(e) {
    const typeId = e.target.value
    const selectedType = types.find(
      (item) => String(item.id) === String(typeId)
    )

    setForm((current) => ({
      ...current,
      type_id: typeId,
      bedrooms:
        selectedType?.bedrooms !== null &&
        selectedType?.bedrooms !== undefined
          ? selectedType.bedrooms
          : current.bedrooms,
    }))
  }

  /* ---------- IMAGE HANDLING ---------- */

  const openMainPicker = () => {
    if (!uploading) mainInputRef.current?.click()
  }

  const openGalleryPicker = () => {
    if (!uploading) galleryInputRef.current?.click()
  }

  async function handleMainFiles(fileList) {
    const file = Array.from(fileList || []).find((f) => f.type.startsWith('image/'))

    if (!file) {
      setError('Please select an image file (JPG, PNG or WebP).')
      return
    }

    setUploading(true)
    setProgress('Uploading photo...')
    setError('')

    try {
      const url = await uploadImage(file)

      setForm((current) => ({
        ...current,
        image_url: url,
      }))
    } catch (err) {
      setError(friendlyUploadError(err))
    } finally {
      setUploading(false)
      setProgress('')
    }
  }

  async function handleGalleryFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'))

    if (!files.length) {
      setError('Please select image files (JPG, PNG or WebP).')
      return
    }

    setUploading(true)
    setError('')

    const urls = []
    let failed = ''

    for (let i = 0; i < files.length; i += 1) {
      setProgress(`Uploading ${i + 1} of ${files.length}...`)

      try {
        urls.push(await uploadImage(files[i]))
      } catch (err) {
        failed = friendlyUploadError(err)
        break
      }
    }

    /* Keep the photos that were uploaded successfully */
    if (urls.length) {
      setForm((current) => ({
        ...current,
        gallery: [...current.gallery, ...urls],
      }))
    }

    if (failed) setError(failed)

    setUploading(false)
    setProgress('')
  }

  function removeGalleryImage(url) {
    setForm((current) => ({
      ...current,
      gallery: current.gallery.filter((image) => image !== url),
    }))
  }

  /* Makes a gallery photo the main photo (old main goes to the gallery) */
  function setAsMain(url) {
    setForm((current) => ({
      ...current,
      image_url: url,
      gallery: [
        ...(current.image_url ? [current.image_url] : []),
        ...current.gallery.filter((image) => image !== url),
      ],
    }))
  }

  function dropHandlers(zone, handler) {
    return {
      onDragOver: (e) => {
        e.preventDefault()
        if (!uploading) setDragging(zone)
      },
      onDragLeave: () => setDragging(''),
      onDrop: (e) => {
        e.preventDefault()
        setDragging('')
        if (!uploading) handler(e.dataTransfer.files)
      },
    }
  }

  /* ---------- SAVE ---------- */

  async function onSubmit(e) {
    e.preventDefault()
    setError('')

    if (!supabase) {
      setError('Supabase is not configured.')
      return
    }

    if (!form.title.trim()) {
      setError('Please enter the building / apartment title.')
      return
    }

    if (!form.location_id) {
      setError('Please select a city.')
      return
    }

    if (!form.type_id) {
      setError('Please select an apartment type.')
      return
    }

    if (uploading) {
      setError('Please wait until all images finish uploading.')
      return
    }

    /* No main photo but gallery has photos: use the first gallery photo as main */
    let mainImage = form.image_url
    let gallery = form.gallery

    if (!mainImage && gallery.length > 0) {
      mainImage = gallery[0]
      gallery = gallery.slice(1)
    }

    /* Without any photo the website shows a default (wrong) picture */
    if (form.is_published && !mainImage) {
      setError(
        `Please upload a photo${
          cityName ? ` of the ${cityName} building` : ''
        } before publishing. You can also turn off "Publish on website" to save it as hidden.`
      )
      return
    }

    const price = form.price === '' ? null : Number(form.price)
    const area = form.area_sqft === '' ? null : Number(form.area_sqft)

    if (price !== null && (!Number.isFinite(price) || price < 0)) {
      setError('Please enter a valid price.')
      return
    }

    if (area !== null && (!Number.isFinite(area) || area < 0)) {
      setError('Please enter a valid area.')
      return
    }

    setSaving(true)

    const payload = {
      title: form.title.trim(),
      slug: slugify(form.slug.trim() || form.title),
      description: form.description.trim(),
      price,
      location_id: form.location_id,
      type_id: form.type_id,
      image_url: mainImage || null,
      gallery,
      bedrooms: Number(form.bedrooms),
      bathrooms: Number(form.bathrooms),
      guests: Number(form.guests),
      area_sqft: area,
      amenities: form.amenities
        .split('\n')
        .map((item) => item.trim())
        .filter(Boolean),
      whatsapp_number: form.whatsapp_number.replace(/\D/g, '') || null,
      featured: form.featured,
      is_published: form.is_published,
    }

    try {
      const query = isNew
        ? supabase.from('listings').insert(payload)
        : supabase.from('listings').update(payload).eq('id', id)

      const { error } = await query

      if (error) {
        setError(
          error.code === '23505'
            ? 'This URL slug is already being used. Please choose another.'
            : error.message
        )
        return
      }

      navigate('/admin')
    } catch (err) {
      setError(err.message || 'Something went wrong while saving.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-neutral-500">
        <LoaderCircle size={24} className="animate-spin" />
        <p className="text-sm">Loading details...</p>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-4xl space-y-7 text-black">
      <div>
        <Link
          to="/admin"
          className="inline-flex items-center gap-2 text-sm font-medium text-neutral-500 transition hover:text-black"
        >
          <ArrowLeft size={16} />
          Back to list
        </Link>

        <div className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">
            Property management
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            {isNew ? 'Add new building / apartment' : 'Edit building / apartment'}
          </h1>
          <p className="mt-1.5 text-sm text-neutral-500">
            Choose the city first, then add the description, photos, price and availability.
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <Section
        title="Basic information"
        description="Enter the main details of the building or apartment."
      >
        <Field label="City / location">
          <select
            required
            className="admin-field"
            value={form.location_id}
            onChange={set('location_id')}
          >
            <option value="">Select city</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-xs text-neutral-500">
            {locations.length === 0
              ? 'No cities found. Add a city from "Locations & types" first.'
              : 'City not in the list? Add it from "Locations & types" first.'}
          </p>
        </Field>

        <Field label="Apartment category">
          <select
            required
            className="admin-field"
            value={form.type_id}
            onChange={onTypeChange}
          >
            <option value="">Select apartment type</option>
            {types.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
          {types.length === 0 && (
            <p className="mt-1.5 text-xs text-neutral-500">
              No apartment types found. Add categories from "Locations & types" first.
            </p>
          )}
        </Field>

        <Field label="Building / apartment title" className="sm:col-span-2">
          <input
            required
            className="admin-field"
            value={form.title}
            onChange={set('title')}
            placeholder="2 BHK Apartment at Zameen Opal"
          />
        </Field>

        <Field label="Price per night (PKR)">
          <input
            type="number"
            min="0"
            className="admin-field"
            value={form.price}
            onChange={set('price')}
            placeholder="e.g. 15000"
          />
          <p className="mt-1.5 text-xs text-neutral-500">
            Leave empty if the price is available on request.
          </p>
        </Field>

        <Field label="URL slug (optional)">
          <input
            className="admin-field"
            value={form.slug}
            onChange={set('slug')}
            placeholder="Auto-generated from title"
          />
        </Field>

        <Field label="Description" className="sm:col-span-2">
          <textarea
            rows={6}
            className="admin-field resize-y"
            value={form.description}
            onChange={set('description')}
            placeholder="Write a detailed description..."
          />
        </Field>
      </Section>

      <Section
        title="Photos"
        description={
          cityName
            ? `Upload photos of the ${cityName} building only, so the correct pictures show on the website.`
            : "Select a city first, then upload photos of that city's building."
        }
      >
        {/* Hidden file inputs (opened by the buttons below) */}
        <input
          ref={mainInputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            handleMainFiles(e.target.files)
            e.target.value = ''
          }}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            handleGalleryFiles(e.target.files)
            e.target.value = ''
          }}
        />

        {/* MAIN PHOTO */}
        <div className="sm:col-span-2">
          <Field label="Main photo (shown on cards)">
            {form.image_url ? (
              <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="relative aspect-[4/3] w-full max-w-xs overflow-hidden rounded-lg border border-neutral-200 bg-neutral-100">
                  <img
                    src={form.image_url}
                    alt="Main"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
                    <Star size={11} />
                    Main
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={openMainPicker}
                    disabled={uploading}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-neutral-300 px-5 py-3 text-sm font-medium transition hover:border-black hover:bg-neutral-50 disabled:opacity-50"
                  >
                    <Upload size={16} />
                    Replace photo
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setForm((current) => ({ ...current, image_url: '' }))
                    }
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-neutral-300 px-5 py-3 text-sm font-medium text-neutral-700 transition hover:border-red-300 hover:bg-red-50 hover:text-red-600"
                  >
                    <X size={16} />
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <div
                role="button"
                tabIndex={0}
                onClick={openMainPicker}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    openMainPicker()
                  }
                }}
                {...dropHandlers('main', handleMainFiles)}
                className={`mt-2 flex min-h-[176px] cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 py-8 text-center transition ${
                  dragging === 'main'
                    ? 'border-black bg-neutral-100'
                    : 'border-neutral-300 bg-neutral-50 hover:border-black hover:bg-neutral-100'
                } ${uploading ? 'pointer-events-none opacity-60' : ''}`}
              >
                {uploading ? (
                  <LoaderCircle size={30} className="animate-spin text-neutral-600" />
                ) : (
                  <Upload size={30} className="text-neutral-600" />
                )}

                <span className="inline-flex min-h-11 items-center justify-center rounded-lg bg-black px-6 py-3 text-sm font-semibold text-white">
                  {uploading ? progress || 'Uploading...' : 'Choose main photo'}
                </span>

                {!uploading && (
                  <span className="text-xs text-neutral-500">
                    or drag and drop it here · JPG, PNG or WebP
                  </span>
                )}
              </div>
            )}
          </Field>
        </div>

        {/* GALLERY */}
        <div className="sm:col-span-2">
          <Field label="More photos (gallery)">
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {form.gallery.map((src, index) => (
                <div
                  key={`${src}-${index}`}
                  className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-neutral-200 bg-neutral-100"
                >
                  <img
                    src={src}
                    alt={`Gallery ${index + 1}`}
                    className="h-full w-full object-cover"
                  />

                  <button
                    type="button"
                    onClick={() => removeGalleryImage(src)}
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white text-black opacity-100 shadow transition hover:bg-red-50 hover:text-red-600 sm:opacity-0 sm:group-hover:opacity-100"
                    aria-label="Remove gallery image"
                  >
                    <X size={14} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setAsMain(src)}
                    className="absolute inset-x-2 bottom-2 inline-flex items-center justify-center gap-1 rounded-md bg-white/95 px-2 py-1.5 text-[11px] font-semibold text-black opacity-100 shadow transition hover:bg-black hover:text-white sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <Star size={12} />
                    Set as main
                  </button>
                </div>
              ))}

              <div
                role="button"
                tabIndex={0}
                onClick={openGalleryPicker}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    openGalleryPicker()
                  }
                }}
                {...dropHandlers('gallery', handleGalleryFiles)}
                className={`flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed text-neutral-600 transition ${
                  dragging === 'gallery'
                    ? 'border-black bg-neutral-100'
                    : 'border-neutral-300 bg-neutral-50 hover:border-black hover:bg-neutral-100'
                } ${uploading ? 'pointer-events-none opacity-60' : ''}`}
              >
                {uploading ? (
                  <LoaderCircle size={23} className="animate-spin" />
                ) : (
                  <ImagePlus size={23} />
                )}
                <span className="px-2 text-center text-xs font-semibold">
                  {uploading ? progress || 'Uploading...' : 'Add more photos'}
                </span>
              </div>
            </div>

            <p className="mt-2 text-xs text-neutral-500">
              You can select many photos at once. Big photos are reduced automatically.
              Hover a photo and press "Set as main" to make it the main photo.
            </p>
          </Field>
        </div>
      </Section>

      <Section
        title="Apartment details"
        description="Provide accommodation information for visitors."
      >
        <Field label="Bedrooms (0 = Studio)">
          <input
            type="number"
            min="0"
            className="admin-field"
            value={form.bedrooms}
            onChange={set('bedrooms')}
          />
        </Field>

        <Field label="Bathrooms">
          <input
            type="number"
            min="1"
            className="admin-field"
            value={form.bathrooms}
            onChange={set('bathrooms')}
          />
        </Field>

        <Field label="Maximum guests">
          <input
            type="number"
            min="1"
            className="admin-field"
            value={form.guests}
            onChange={set('guests')}
          />
        </Field>

        <Field label="Area (sq. ft.)">
          <input
            type="number"
            min="0"
            className="admin-field"
            value={form.area_sqft}
            onChange={set('area_sqft')}
            placeholder="e.g. 1200"
          />
        </Field>

        <Field label="Amenities (one per line)" className="sm:col-span-2">
          <textarea
            rows={5}
            className="admin-field resize-y"
            value={form.amenities}
            onChange={set('amenities')}
            placeholder={'Air conditioning\nHigh-speed Wi-Fi\nEquipped kitchen\nFree parking'}
          />
        </Field>
      </Section>

      <Section
        title="Inquiry and visibility"
        description="Control how customers contact you and where it appears."
      >
        <Field label="WhatsApp number" className="sm:col-span-2">
          <input
            className="admin-field"
            value={form.whatsapp_number}
            onChange={set('whatsapp_number')}
            placeholder="923282626261"
          />
          <p className="mt-1.5 text-xs text-neutral-500">
            Leave empty to use your website's default WhatsApp number.
          </p>
        </Field>

        <div className="space-y-4 sm:col-span-2">
          <Toggle
            checked={form.is_published}
            onChange={set('is_published')}
            title="Publish on website"
            description="When enabled, this appears on your website. At least one photo is required."
          />

          <Toggle
            checked={form.featured}
            onChange={set('featured')}
            title="Featured"
            description="Show this on the home page in the featured section."
          />
        </div>
      </Section>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-3 border-t border-neutral-200 bg-white/95 px-4 py-4 backdrop-blur sm:mx-0 sm:flex-row sm:items-center sm:justify-between sm:rounded-xl sm:border sm:px-5">
        <p className="hidden text-xs text-neutral-500 sm:block">
          {uploading ? progress || 'Uploading photos...' : 'Review your information before saving.'}
        </p>

        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Link
            to="/admin"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-neutral-300 px-5 py-3 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={saving || uploading}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-black px-6 py-3 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <>
                <LoaderCircle size={17} className="animate-spin" />
                Saving...
              </>
            ) : uploading ? (
              <>
                <LoaderCircle size={17} className="animate-spin" />
                Uploading photos...
              </>
            ) : (
              <>
                <Save size={17} />
                {isNew ? 'Create' : 'Save changes'}
              </>
            )}
          </button>
        </div>
      </div>

      <style>{`
        .admin-field {
          display: block;
          width: 100%;
          min-height: 44px;
          border: 1px solid #e5e5e5;
          border-radius: 8px;
          background: #fff;
          padding: 10px 12px;
          color: #171717;
          font-size: 14px;
          outline: none;
          transition: border-color .2s, box-shadow .2s;
        }
        .admin-field:focus {
          border-color: #171717;
          box-shadow: 0 0 0 2px rgba(0,0,0,.06);
        }
        .admin-field::placeholder {
          color: #a3a3a3;
        }
      `}</style>
    </form>
  )
}

function Section({ title, description, children }) {
  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
      <div className="border-b border-neutral-100 pb-4">
        <h2 className="text-base font-semibold">{title}</h2>
        {description && (
          <p className="mt-1 text-sm text-neutral-500">{description}</p>
        )}
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {children}
      </div>
    </section>
  )
}

function Field({ label, children, className = '' }) {
  return (
    <div className={className}>
      <span className="mb-2 block text-sm font-medium text-neutral-700">
        {label}
      </span>
      {children}
    </div>
  )
}

function Toggle({ checked, onChange, title, description }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-neutral-200 p-4 transition hover:bg-neutral-50">
      <div>
        <p className="text-sm font-semibold text-neutral-900">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-neutral-500">
          {description}
        </p>
      </div>

      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-black"
      />
    </label>
  )
}