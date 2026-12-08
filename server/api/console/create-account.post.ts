import { createClient } from '@supabase/supabase-js'
import type { Database } from '~/types/database.types'

interface CreateAccountBody {
  role: 'owner' | 'barber'
  full_name: string
  email: string
  password: string
  phone?: string
  // Optional: if creating a barber, link directly to a barbershop
  barbershop_id?: string
  specialty?: string
  // Optional: if creating an owner, optionally create their first barbershop too
  barbershop?: {
    name: string
    slug: string
    address: string
    city: string
    phone_whatsapp: string
  }
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const supabaseUrl = config.public.supabaseUrl
  const publishableKey = config.public.supabasePublishableKey
  const secretKey = config.supabaseSecretKey

  if (!supabaseUrl || !publishableKey) {
    throw createError({ statusCode: 500, statusMessage: 'Supabase URL/key não configurado.' })
  }

  if (!secretKey) {
    throw createError({
      statusCode: 503,
      statusMessage:
        'Configure NUXT_SUPABASE_SECRET_KEY no arquivo .env com a Secret Key do Supabase para criar contas de login direto pelo painel.',
    })
  }

  // 1. Verificar JWT do chamador e confirmar que é Master ativo
  const authHeader = getHeader(event, 'authorization') || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!token) {
    throw createError({ statusCode: 401, statusMessage: 'Não autorizado.' })
  }

  const adminClient = createClient<Database>(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { data: callerAuth, error: callerErr } = await adminClient.auth.getUser(token)
  if (callerErr || !callerAuth.user) {
    throw createError({ statusCode: 401, statusMessage: 'Sessão inválida.' })
  }

  const { data: callerProfile } = await adminClient
    .from('profiles')
    .select('role, access_status')
    .eq('id', callerAuth.user.id)
    .maybeSingle()

  if (!callerProfile || callerProfile.role !== 'master' || callerProfile.access_status !== 'active') {
    throw createError({ statusCode: 403, statusMessage: 'Acesso restrito.' })
  }

  // 2. Validar payload
  const body = await readBody<CreateAccountBody>(event)
  if (!body?.email?.trim() || !body?.password || !body?.full_name?.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'Nome, e-mail e senha são obrigatórios.' })
  }
  if (body.role !== 'owner' && body.role !== 'barber') {
    throw createError({ statusCode: 400, statusMessage: 'Perfil inválido.' })
  }
  if (body.role === 'barber' && !body.barbershop_id) {
    throw createError({ statusCode: 400, statusMessage: 'Selecione a barbearia do barbeiro.' })
  }

  // 3. Criar usuário no Supabase Auth já confirmado
  const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
    email: body.email.trim(),
    password: body.password,
    email_confirm: true,
  })

  if (createErr || !created.user) {
    throw createError({
      statusCode: 400,
      statusMessage: createErr?.message || 'Erro ao criar conta de autenticação.',
    })
  }

  const newUserId = created.user.id

  // 4. Inserir perfil ativo na tabela public.profiles
  const { data: newProfile, error: profErr } = await adminClient
    .from('profiles')
    .insert({
      id: newUserId,
      role: body.role,
      full_name: body.full_name.trim(),
      email: body.email.trim(),
      phone: body.phone?.trim() || null,
      access_status: 'active',
    })
    .select('*')
    .single()

  if (profErr) {
    await adminClient.auth.admin.deleteUser(newUserId)
    throw createError({ statusCode: 400, statusMessage: profErr.message })
  }

  // 5. Se for dono com dados iniciais de barbearia, já cria a unidade
  let createdShop = null
  if (body.role === 'owner' && body.barbershop?.name?.trim()) {
    const cleanSlug = (body.barbershop.slug || body.barbershop.name)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')

    const { data: shopData, error: shopErr } = await adminClient
      .from('barbershops')
      .insert({
        owner_id: newUserId,
        name: body.barbershop.name.trim(),
        slug: cleanSlug || `barbearia-${Date.now()}`,
        address: body.barbershop.address.trim(),
        city: body.barbershop.city.trim(),
        phone_whatsapp: body.barbershop.phone_whatsapp.trim(),
        email: body.email.trim(),
        access_status: 'active',
      })
      .select('*')
      .single()

    if (shopErr) {
      throw createError({ statusCode: 400, statusMessage: `Dono criado, mas erro na barbearia: ${shopErr.message}` })
    }
    createdShop = shopData
  }

  // 6. Se for barbeiro, vincula imediatamente à barbearia escolhida
  let createdLink = null
  if (body.role === 'barber' && body.barbershop_id) {
    const { data: linkData, error: linkErr } = await adminClient
      .from('barbershop_barbers')
      .insert({
        barbershop_id: body.barbershop_id,
        barber_id: newUserId,
        display_name: body.full_name.trim(),
        specialty: body.specialty?.trim() || null,
        access_status: 'active',
      })
      .select('*')
      .single()

    if (linkErr) {
      throw createError({ statusCode: 400, statusMessage: `Barbeiro criado, mas erro no vínculo: ${linkErr.message}` })
    }
    createdLink = linkData
  }

  return {
    profile: newProfile,
    barbershop: createdShop,
    barberLink: createdLink,
  }
})
