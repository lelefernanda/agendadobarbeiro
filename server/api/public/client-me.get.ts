import { createClient } from '@supabase/supabase-js'
import type { Database } from '~/types/database.types'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const supabaseUrl = config.public.supabaseUrl
  const secretKey = config.supabaseSecretKey

  if (!supabaseUrl || !secretKey) {
    throw createError({ statusCode: 503, statusMessage: 'Serviço indisponível.' })
  }

  const authHeader = getHeader(event, 'authorization') || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!token) {
    throw createError({ statusCode: 401, statusMessage: 'Não autenticado.' })
  }

  const query = getQuery(event)
  const slug = String(query.slug || '').trim().toLowerCase()
  if (!slug) {
    throw createError({ statusCode: 400, statusMessage: 'Barbearia não informada.' })
  }

  const adminClient = createClient<Database>(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { data: userData, error: userErr } = await adminClient.auth.getUser(token)
  if (userErr || !userData.user) {
    throw createError({ statusCode: 401, statusMessage: 'Sessão inválida.' })
  }
  const authUser = userData.user

  const { data: shop } = await adminClient
    .from('barbershops')
    .select('id, name')
    .eq('slug', slug)
    .maybeSingle()

  if (!shop) {
    throw createError({ statusCode: 404, statusMessage: 'Barbearia não encontrada.' })
  }

  // Busca cadastro do cliente nesta barbearia
  const { data: clientRow } = await adminClient
    .from('clients')
    .select('id, full_name, phone_whatsapp, email')
    .eq('barbershop_id', shop.id)
    .eq('auth_user_id', authUser.id)
    .maybeSingle()

  const meta = (authUser.user_metadata || {}) as Record<string, string | undefined>
  const clientInfo = {
    id: clientRow?.id ?? null,
    full_name: clientRow?.full_name || meta.full_name || meta.name || '',
    phone_whatsapp: clientRow?.phone_whatsapp || meta.phone_whatsapp || '',
    email: clientRow?.email || authUser.email || '',
    avatar_url: meta.avatar_url || meta.picture || null,
  }

  if (!clientRow) {
    return {
      client: clientInfo,
      appointments: [],
      stats: { totalCount: 0, completedCount: 0, totalSpentCents: 0 },
    }
  }

  // Busca todos os agendamentos deste cliente nesta barbearia
  const [apptsRes, servicesRes, barbersRes] = await Promise.all([
    adminClient
      .from('appointments')
      .select('id, barber_id, service_id, scheduled_at, duration_minutes, price_cents, status, notes, rejection_reason, created_at')
      .eq('barbershop_id', shop.id)
      .eq('client_id', clientRow.id)
      .order('scheduled_at', { ascending: false }),
    adminClient
      .from('services')
      .select('id, name, image_url')
      .eq('barbershop_id', shop.id),
    adminClient
      .from('barbershop_barbers')
      .select('barber_id, display_name, avatar_url')
      .eq('barbershop_id', shop.id),
  ])

  const srvs = servicesRes.data ?? []
  const brbs = barbersRes.data ?? []
  const rawAppts = apptsRes.data ?? []

  const enriched = rawAppts.map((a) => {
    const srv = srvs.find((s) => s.id === a.service_id)
    const brb = brbs.find((b) => b.barber_id === a.barber_id)
    return {
      ...a,
      service_name: srv?.name || 'Serviço',
      service_image: srv?.image_url || null,
      barber_name: brb?.display_name || 'Barbeiro',
      barber_avatar: brb?.avatar_url || null,
    }
  })

  const completed = enriched.filter((a) => a.status === 'completed')
  const totalSpentCents = completed.reduce((acc, a) => acc + a.price_cents, 0)

  return {
    client: clientInfo,
    appointments: enriched,
    stats: {
      totalCount: enriched.length,
      completedCount: completed.length,
      totalSpentCents,
    },
  }
})
