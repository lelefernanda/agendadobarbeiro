import { createClient } from '@supabase/supabase-js'
import type { Database } from '~/types/database.types'

export default defineEventHandler(async (event) => {
  const rawSlug = getRouterParam(event, 'slug') || ''
  const slug = decodeURIComponent(rawSlug).trim().toLowerCase()

  if (!slug) {
    return { status: 'not_found' as const }
  }

  const config = useRuntimeConfig()
  const supabaseUrl = config.public.supabaseUrl
  const key = config.supabaseSecretKey || config.public.supabasePublishableKey

  if (!supabaseUrl || !key) {
    throw createError({ statusCode: 500, statusMessage: 'Configuração do servidor incompleta.' })
  }

  const client = createClient<Database>(supabaseUrl, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // 1. Busca a barbearia exclusivamente pelo slug único
  const { data: shop, error: shopErr } = await client
    .from('barbershops')
    .select(
      'id, slug, name, tagline, address, city, phone_whatsapp, logo_url, cover_url, gallery_urls, accent_color, access_status',
    )
    .eq('slug', slug)
    .maybeSingle()

  if (shopErr || !shop) {
    return { status: 'not_found' as const }
  }

  if (shop.access_status !== 'active') {
    return {
      status: 'unavailable' as const,
      shopName: shop.name,
    }
  }

  // 2. Carrega serviços ativos, barbeiros ativos e intervalos ocupados (SEM dados de clientes)
  const now = new Date()
  const startRange = new Date(now)
  startRange.setHours(0, 0, 0, 0)
  const endRange = new Date(startRange)
  endRange.setDate(startRange.getDate() + 21)

  const [servicesRes, barbersRes, busyRes] = await Promise.all([
    client
      .from('services')
      .select('id, name, description, duration_minutes, price_cents, image_url')
      .eq('barbershop_id', shop.id)
      .eq('active', true)
      .order('name', { ascending: true }),
    client
      .from('barbershop_barbers')
      .select('id, barber_id, display_name, avatar_url, specialty, work_days, work_start, work_end, lunch_start, lunch_end, blocked_dates')
      .eq('barbershop_id', shop.id)
      .eq('access_status', 'active')
      .order('display_name', { ascending: true }),
    client
      .from('appointments')
      .select('barber_id, scheduled_at, duration_minutes')
      .eq('barbershop_id', shop.id)
      .in('status', ['pending', 'confirmed'])
      .gte('scheduled_at', startRange.toISOString())
      .lte('scheduled_at', endRange.toISOString()),
  ])

  return {
    status: 'active' as const,
    shop: {
      id: shop.id,
      slug: shop.slug,
      name: shop.name,
      tagline: shop.tagline,
      address: shop.address,
      city: shop.city,
      phone_whatsapp: shop.phone_whatsapp,
      logo_url: shop.logo_url,
      cover_url: shop.cover_url,
      gallery_urls: shop.gallery_urls ?? [],
      accent_color: shop.accent_color || '#D4AD55',
    },
    services: servicesRes.data ?? [],
    barbers: barbersRes.data ?? [],
    busySlots: busyRes.data ?? [],
  }
})
