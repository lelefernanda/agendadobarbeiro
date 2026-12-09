import { createClient } from '@supabase/supabase-js'
import type { Database } from '~/types/database.types'

interface PublicBookBody {
  slug: string
  service_id: string
  barber_id: string
  scheduled_at: string
  client_name: string
  client_phone: string
  notes?: string
}

function onlyDigits(val: string): string {
  return val.replace(/\D/g, '')
}

const BRAZIL_TZ = 'America/Sao_Paulo'

function toBrazilDateKey(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: BRAZIL_TZ }).format(d)
}

function getBrazilWeekday(d: Date): number {
  const short = new Intl.DateTimeFormat('en-US', { timeZone: BRAZIL_TZ, weekday: 'short' }).format(d)
  const map: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }
  return map[short] ?? d.getUTCDay()
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const supabaseUrl = config.public.supabaseUrl
  const secretKey = config.supabaseSecretKey

  if (!supabaseUrl || !secretKey) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Agendamento online temporariamente indisponível. Tente novamente em instantes.',
    })
  }

  const authHeader = getHeader(event, 'authorization') || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!token) {
    throw createError({ statusCode: 401, statusMessage: 'Faça login ou crie sua conta para agendar seu horário.' })
  }

  const adminClient = createClient<Database>(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { data: userData, error: userErr } = await adminClient.auth.getUser(token)
  if (userErr || !userData.user) {
    throw createError({ statusCode: 401, statusMessage: 'Sua sessão expirou. Faça login novamente.' })
  }
  const authUser = userData.user

  const body = await readBody<PublicBookBody>(event)
  const slug = body?.slug?.trim().toLowerCase() || ''
  const clientName = body?.client_name?.trim() || ''
  const clientPhone = body?.client_phone?.trim() || ''
  const phoneDigits = onlyDigits(clientPhone)

  if (!slug || !body?.service_id || !body?.barber_id || !body?.scheduled_at) {
    throw createError({ statusCode: 400, statusMessage: 'Selecione serviço, barbeiro, data e horário.' })
  }
  if (clientName.length < 2 || phoneDigits.length < 8) {
    throw createError({ statusCode: 400, statusMessage: 'Informe seu nome completo e um WhatsApp válido.' })
  }

  const startDate = new Date(body.scheduled_at)
  if (Number.isNaN(startDate.getTime())) {
    throw createError({ statusCode: 400, statusMessage: 'Data e horário inválidos.' })
  }
  if (startDate.getTime() < Date.now() - 5 * 60 * 1000) {
    throw createError({ statusCode: 400, statusMessage: 'Escolha um horário futuro para agendar.' })
  }

  // 1. Confirma barbearia ativa pelo slug
  const { data: shop } = await adminClient
    .from('barbershops')
    .select('id, name, address, city, phone_whatsapp, access_status')
    .eq('slug', slug)
    .maybeSingle()

  if (!shop || shop.access_status !== 'active') {
    throw createError({ statusCode: 404, statusMessage: 'Esta barbearia não está aceitando agendamentos no momento.' })
  }

  // 2. Confirma serviço ativo pertencente a ESTA barbearia
  const { data: srv } = await adminClient
    .from('services')
    .select('id, name, duration_minutes, price_cents, active')
    .eq('id', body.service_id)
    .eq('barbershop_id', shop.id)
    .eq('active', true)
    .maybeSingle()

  if (!srv) {
    throw createError({ statusCode: 400, statusMessage: 'Serviço indisponível nesta barbearia.' })
  }

  // 3. Confirma barbeiro ativo pertencente a ESTA barbearia + verifica dia de folga / data bloqueada
  const { data: barber } = await adminClient
    .from('barbershop_barbers')
    .select('id, barber_id, display_name, work_days, blocked_dates, access_status')
    .eq('barbershop_id', shop.id)
    .eq('barber_id', body.barber_id)
    .eq('access_status', 'active')
    .maybeSingle()

  if (!barber) {
    throw createError({ statusCode: 400, statusMessage: 'Profissional indisponível nesta barbearia.' })
  }

  const dateKey = toBrazilDateKey(startDate)
  if ((barber.blocked_dates ?? []).includes(dateKey)) {
    throw createError({ statusCode: 409, statusMessage: 'Este profissional não está atendendo nesta data.' })
  }

  const weekday = getBrazilWeekday(startDate)
  if (Array.isArray(barber.work_days) && barber.work_days.length > 0 && !barber.work_days.includes(weekday)) {
    throw createError({ statusCode: 409, statusMessage: 'Este profissional não trabalha neste dia da semana.' })
  }

  // 4. Verifica conflito de horário para este barbeiro (janela de ±24h para evitar borda de fuso)
  const endDate = new Date(startDate.getTime() + srv.duration_minutes * 60 * 1000)
  const windowStart = new Date(startDate.getTime() - 24 * 60 * 60 * 1000)
  const windowEnd = new Date(startDate.getTime() + 24 * 60 * 60 * 1000)

  const { data: existingAppts } = await adminClient
    .from('appointments')
    .select('scheduled_at, duration_minutes')
    .eq('barbershop_id', shop.id)
    .eq('barber_id', barber.barber_id)
    .in('status', ['pending', 'confirmed'])
    .gte('scheduled_at', windowStart.toISOString())
    .lt('scheduled_at', windowEnd.toISOString())

  const hasConflict = (existingAppts ?? []).some((a) => {
    const aStart = new Date(a.scheduled_at).getTime()
    const aEnd = aStart + a.duration_minutes * 60 * 1000
    return startDate.getTime() < aEnd && endDate.getTime() > aStart
  })

  if (hasConflict) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Este horário acabou de ser reservado. Por favor, escolha outro horário disponível.',
    })
  }

  // 5. Vincula ou cria o cadastro do cliente dentro DESTA barbearia com auth_user_id
  const { data: byAuth } = await adminClient
    .from('clients')
    .select('id, full_name, phone_whatsapp')
    .eq('barbershop_id', shop.id)
    .eq('auth_user_id', authUser.id)
    .maybeSingle()

  let clientId = byAuth?.id ?? ''

  if (clientId) {
    await adminClient
      .from('clients')
      .update({
        full_name: clientName,
        phone_whatsapp: clientPhone,
        email: authUser.email ?? null,
      })
      .eq('id', clientId)
  } else {
    const { data: shopClients } = await adminClient
      .from('clients')
      .select('id, phone_whatsapp, auth_user_id')
      .eq('barbershop_id', shop.id)

    const matchedByPhone = (shopClients ?? []).find(
      (c) => !c.auth_user_id && onlyDigits(c.phone_whatsapp) === phoneDigits,
    )

    if (matchedByPhone) {
      clientId = matchedByPhone.id
      await adminClient
        .from('clients')
        .update({
          auth_user_id: authUser.id,
          full_name: clientName,
          phone_whatsapp: clientPhone,
          email: authUser.email ?? null,
        })
        .eq('id', clientId)
    } else {
      const { data: createdClient, error: cliErr } = await adminClient
        .from('clients')
        .insert({
          barbershop_id: shop.id,
          auth_user_id: authUser.id,
          full_name: clientName,
          phone_whatsapp: clientPhone,
          email: authUser.email ?? null,
        })
        .select('id')
        .single()

      if (cliErr || !createdClient) {
        throw createError({ statusCode: 400, statusMessage: 'Erro ao registrar seus dados de cliente.' })
      }
      clientId = createdClient.id
    }
  }

  // 6. Grava o agendamento como PENDENTE (aguardando o barbeiro/dono aceitar ou recusar!)
  const { data: appt, error: apptErr } = await adminClient
    .from('appointments')
    .insert({
      barbershop_id: shop.id,
      barber_id: barber.barber_id,
      client_id: clientId,
      service_id: srv.id,
      scheduled_at: startDate.toISOString(),
      duration_minutes: srv.duration_minutes,
      price_cents: srv.price_cents,
      status: 'pending',
      notes: body.notes?.trim() || null,
    })
    .select('id, scheduled_at, duration_minutes, price_cents, status')
    .single()

  if (apptErr || !appt) {
    throw createError({ statusCode: 400, statusMessage: 'Não foi possível concluir o agendamento.' })
  }

  return {
    ok: true,
    booking: {
      id: appt.id,
      scheduled_at: appt.scheduled_at,
      duration_minutes: appt.duration_minutes,
      price_cents: appt.price_cents,
      status: appt.status,
      service_name: srv.name,
      barber_name: barber.display_name,
      client_name: clientName,
      shop_name: shop.name,
      shop_whatsapp: shop.phone_whatsapp,
      shop_address: shop.address,
      shop_city: shop.city,
    },
  }
})
