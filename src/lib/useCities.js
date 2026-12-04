import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { CITY_ORDER } from './cityThemes'

/* ───────── CONFIG: apne table ke hisab se badlo ───────── */
const TABLE = 'locations'
const NAME_COLUMN = 'name'
const SLUG_COLUMN = 'slug'
const ORDER_COLUMN = null // e.g. 'sort_order' ya 'created_at', warna null

const slugify = (s) =>
  String(s || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')

/* Fallback: purani static list, {name, slug} format mai */
const FALLBACK = CITY_ORDER.map((name) => ({ name, slug: slugify(name) }))

/* Returns: [{ name: 'Lahore', slug: 'lahore' }, ...] */
export default function useCities() {
  const [cities, setCities] = useState(FALLBACK)

  useEffect(() => {
    let active = true

    const load = async () => {
      try {
        let query = supabase
          .from(TABLE)
          .select(`${NAME_COLUMN}, ${SLUG_COLUMN}`)

        if (ORDER_COLUMN) query = query.order(ORDER_COLUMN, { ascending: true })

        const { data, error } = await query
        if (error) throw error
        if (!active) return

        const list = (data || [])
          .map((row) => {
            const name = String(row[NAME_COLUMN] || '').trim()
            const slug = String(row[SLUG_COLUMN] || '').trim().toLowerCase() || slugify(name)
            return { name, slug }
          })
          .filter((c) => c.name && c.slug)

        // duplicates hatao (slug ke hisab se)
        const unique = list.filter(
          (c, i) => list.findIndex((x) => x.slug === c.slug) === i
        )

        if (unique.length) setCities(unique)
      } catch (err) {
        console.error('Cities load failed:', err)
        /* fallback already set */
      }
    }

    load()

    /* Realtime: admin mai add/edit/delete hote hi navbar update */
    const channel = supabase
      .channel('navbar-cities')
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLE }, load)
      .subscribe()

    return () => {
      active = false
      supabase.removeChannel(channel)
    }
  }, [])

  return cities
}