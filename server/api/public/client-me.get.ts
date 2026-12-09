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
    .select('id, full_name, phone_whatsapp, email, notes, avatar_url, created_at')
    .eq('barbershop_id', shop.id)
    .eq('auth_user_id', authUser.id)
    .maybeSingle()

  const meta = (authUser.user_metadata || {}) as Record<string, unknown>
  const appMeta = (authUser.app_metadata || {}) as { provider?: string; providers?: string[] }
  const avatarRemoved = meta.avatar_removed === true

  const resolvedAvatar = avatarRemoved
    ? null
    : clientRow?.avatar_url ||
      (typeof meta.custom_avatar_url === 'string' && meta.custom_avatar_url) ||
      (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
      (typeof meta.picture === 'string' && meta.picture) ||
      null

  const clientInfo = {
    id: clientRow?.id ?? null,
    auth_user_id: authUser.id,
    full_name:
      clientRow?.full_name ||
      (typeof meta.full_name === 'string' ? meta.full_name : '') ||
      (typeof meta.name === 'string' ? meta.name : '') ||
      '',
    phone_whatsapp:
      clientRow?.phone_whatsapp ||
      (typeof meta.phone_whatsapp === 'string' ? meta.phone_whatsapp : '') ||
      '',
    email: authUser.email || clientRow?.email || '',
    notes: clientRow?.notes || (typeof meta.cut_notes === 'string' ? meta.cut_notes : '') || '',
    avatar_url: resolvedAvatar,
    provider: appMeta.provider || 'email',
    providers: Array.isArray(appMeta.providers) ? appMeta.providers : [appMeta.provider || 'email'],
    created_at: clientRow?.created_at || authUser.created_at || null,
  }

  if (!clientRow) {
    return {
      client: clientInfo,
      appointments: [],
      stats: {
        totalCount: 0,
        pendingCount: 0,
        confirmedCount: 0,
        completedCount: 0,
        totalSpentCents: 0,
        favoriteBarber: null,
        favoriteService: null,
      },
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
  const pendingCount = enriched.filter((a) => a.status === 'pending').length
  const confirmedCount = enriched.filter((a) => a.status === 'confirmed').length
  const totalSpentCents = completed.reduce((acc, a) => acc + a.price_cents, 0)

  // Calcula barbeiro e serviço favoritos (entre agendamentos não cancelados)
  const validAppts = enriched.filter((a) => a.status !== 'cancelled' && a.status !== 'no_show')

  const barberCounts = new Map<string, { name: string; avatar_url: string | null; count: number }>()
  const serviceCounts = new Map<string, { name: string; count: number }>()

  for (const a of validAppts) {
    const prevB = barberCounts.get(a.barber_id)
    barberCounts.set(a.barber_id, {
      name: a.barber_name,
      avatar_url: a.barber_avatar,
      count: (prevB?.count ?? 0) + 1,
    })
  }

  // Prioriza serviços já concluídos para "Mais feito" (fallback para válidos se 0 concluídos)
  const servicePool = completed.length > 0 ? completed : validAppts
  for (const a of servicePool) {
    const prevS = serviceCounts.get(a.service_id)
    serviceCounts.set(a.service_id, {
      name: a.service_name,
      count: (prevS?.count ?? 0) + 1,
    })
  }

  let favoriteBarber: { name: string; avatar_url: string | null; count: number } | null = null
  for (const val of barberCounts.values()) {
    if (!favoriteBarber || val.count > favoriteBarber.count) favoriteBarber = val
  }

  let favoriteService: { name: string; count: number } | null = null
  for (const val of serviceCounts.values()) {
    if (!favoriteService || val.count > favoriteService.count) favoriteService = val
  }

  return {
    client: clientInfo,
    appointments: enriched,
    stats: {
      totalCount: enriched.length,
      pendingCount,
      confirmedCount,
      completedCount: completed.length,
      totalSpentCents,
      favoriteBarber,
      favoriteService,
    },
  }
})
