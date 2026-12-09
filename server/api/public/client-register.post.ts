import { createClient } from '@supabase/supabase-js'
import type { Database } from '~/types/database.types'

interface ClientRegisterBody {
  slug: string
  full_name: string
  phone_whatsapp: string
  email: string
  password: string
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const supabaseUrl = config.public.supabaseUrl
  const secretKey = config.supabaseSecretKey

  if (!supabaseUrl || !secretKey) {
    throw createError({ statusCode: 503, statusMessage: 'Cadastro temporariamente indisponível.' })
  }

  const body = await readBody<ClientRegisterBody>(event)
  const slug = body?.slug?.trim().toLowerCase() || ''
  const fullName = body?.full_name?.trim() || ''
  const phone = body?.phone_whatsapp?.trim() || ''
  const email = body?.email?.trim().toLowerCase() || ''
  const password = body?.password || ''

  if (!fullName || !email || !email.includes('@')) {
    throw createError({ statusCode: 400, statusMessage: 'Informe seu nome completo e um e-mail válido.' })
  }
  if (phone.replace(/\D/g, '').length < 8) {
    throw createError({ statusCode: 400, statusMessage: 'Informe um número de WhatsApp válido.' })
  }
  if (password.length < 6) {
    throw createError({ statusCode: 400, statusMessage: 'A senha precisa ter no mínimo 6 caracteres.' })
  }

  const adminClient = createClient<Database>(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // 1. Cria conta de cliente no Supabase Auth já confirmada
  const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
      phone_whatsapp: phone,
      account_type: 'client',
    },
  })

  if (createErr || !created.user) {
    const rawMsg = createErr?.message || ''
    const friendly = rawMsg.toLowerCase().includes('already')
      ? 'Este e-mail já possui conta. Clique em "Já tenho conta — Entrar".'
      : rawMsg || 'Não foi possível criar sua conta.'
    throw createError({ statusCode: 400, statusMessage: friendly })
  }

  // 2. Se veio de uma barbearia específica, já cria o vínculo inicial em public.clients
  if (slug) {
    const { data: shop } = await adminClient
      .from('barbershops')
      .select('id')
      .eq('slug', slug)
      .eq('access_status', 'active')
      .maybeSingle()

    if (shop) {
      await adminClient.from('clients').insert({
        barbershop_id: shop.id,
        auth_user_id: created.user.id,
        full_name: fullName,
        phone_whatsapp: phone,
        email,
      })
    }
  }

  return { ok: true }
})
