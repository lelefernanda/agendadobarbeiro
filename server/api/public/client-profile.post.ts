import { createClient } from '@supabase/supabase-js'
import type { Database } from '~/types/database.types'

interface UpdateProfileBody {
  slug?: string
  full_name?: string
  phone_whatsapp?: string
  notes?: string
  avatar_url?: string | null
  remove_avatar?: boolean
}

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

  const body = (await readBody<UpdateProfileBody>(event)) || {}
  const slug = (body.slug || '').trim().toLowerCase()
  const fullName = (body.full_name || '').trim()
  const phoneWhatsapp = (body.phone_whatsapp || '').trim()
  const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 400) : undefined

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
    .select('id')
    .eq('slug', slug)
    .maybeSingle()

  if (!shop) {
    throw createError({ statusCode: 404, statusMessage: 'Barbearia não encontrada.' })
  }

  const currentMeta = (authUser.user_metadata || {}) as Record<string, unknown>
  const nextMeta: Record<string, unknown> = { ...currentMeta }

  if (fullName) nextMeta.full_name = fullName
  if (phoneWhatsapp !== undefined && body.phone_whatsapp !== undefined) {
    nextMeta.phone_whatsapp = phoneWhatsapp
  }
  if (notes !== undefined) nextMeta.cut_notes = notes

  let nextAvatarUrl: string | null | undefined = undefined
  if (body.remove_avatar) {
    nextMeta.custom_avatar_url = null
    nextMeta.avatar_removed = true
    nextAvatarUrl = null
  } else if (typeof body.avatar_url === 'string' && body.avatar_url.trim()) {
    nextMeta.custom_avatar_url = body.avatar_url.trim()
    nextMeta.avatar_removed = false
    nextAvatarUrl = body.avatar_url.trim()
  }

  // 1. Atualiza user_metadata no Auth
  const { error: metaErr } = await adminClient.auth.admin.updateUserById(authUser.id, {
    user_metadata: nextMeta,
  })
  if (metaErr) {
    throw createError({ statusCode: 500, statusMessage: 'Não foi possível salvar os dados na sua conta.' })
  }

  // 2. Sincroniza ou cria o registro do cliente na barbearia atual
  const { data: existingClient } = await adminClient
    .from('clients')
    .select('id, full_name, phone_whatsapp, notes, avatar_url')
    .eq('barbershop_id', shop.id)
    .eq('auth_user_id', authUser.id)
    .maybeSingle()

  const resolvedName =
    fullName ||
    existingClient?.full_name ||
    (typeof nextMeta.full_name === 'string' ? nextMeta.full_name : '') ||
    (typeof nextMeta.name === 'string' ? nextMeta.name : '') ||
    'Cliente'

  const resolvedPhone =
    body.phone_whatsapp !== undefined
      ? phoneWhatsapp
      : existingClient?.phone_whatsapp ||
        (typeof nextMeta.phone_whatsapp === 'string' ? nextMeta.phone_whatsapp : '') ||
        ''

  if (existingClient) {
    const updatePayload: Database['public']['Tables']['clients']['Update'] = {
      full_name: resolvedName,
      phone_whatsapp: resolvedPhone,
      email: authUser.email ?? null,
    }
    if (notes !== undefined) updatePayload.notes = notes || null
    if (nextAvatarUrl !== undefined) updatePayload.avatar_url = nextAvatarUrl

    await adminClient.from('clients').update(updatePayload).eq('id', existingClient.id)
  } else {
    const initialAvatar =
      nextAvatarUrl !== undefined
        ? nextAvatarUrl
        : (typeof nextMeta.custom_avatar_url === 'string' && nextMeta.custom_avatar_url) ||
          (typeof nextMeta.avatar_url === 'string' && nextMeta.avatar_url) ||
          (typeof nextMeta.picture === 'string' && nextMeta.picture) ||
          null

    await adminClient.from('clients').insert({
      barbershop_id: shop.id,
      auth_user_id: authUser.id,
      full_name: resolvedName,
      phone_whatsapp: resolvedPhone,
      email: authUser.email ?? null,
      notes: notes || null,
      avatar_url: initialAvatar,
    })
  }

  return { ok: true }
})
