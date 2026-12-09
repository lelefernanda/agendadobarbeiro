import { createClient } from '@supabase/supabase-js'
import type { Database } from '~/types/database.types'

interface BarberCreateApptBody {
  client_id?: string
  new_client?: {
    full_name: string
    phone_whatsapp: string
    email?: string
    notes?: string
  }
  service_id: string
  scheduled_at: string
  notes?: string
}

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const supabaseUrl = config.public.supabaseUrl
  const secretKey = config.supabaseSecretKey

  if (!supabaseUrl || !secretKey) {
    throw createError({ statusCode: 503, statusMessage: 'Serviço indisponível no momento.' })
  }

  const authHeader = getHeader(event, 'authorization') || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!token) {
    throw createError({ statusCode: 401, statusMessage: 'Não autorizado.' })
  }

  const adminClient = createClient<Database>(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // 1. Verifica sessão e garante que é um barbeiro ativo
  const { data: callerAuth, error: authErr } = await adminClient.auth.getUser(token)
  if (authErr || !callerAuth.user) {
    throw createError({ statusCode: 401, statusMessage: 'Sessão inválida.' })
  }

  const barberId = callerAuth.user.id
  const { data: prof } = await adminClient
    .from('profiles')
    .select('id, role, access_status')
    .eq('id', barberId)
    .maybeSingle()

  if (!prof || prof.role !== 'barber' || prof.access_status !== 'active') {
    throw createError({ statusCode: 403, statusMessage: 'Acesso permitido apenas para barbeiros ativos.' })
  }

  // 2. Identifica a barbearia ativa à qual este barbeiro pertence
  const { data: link } = await adminClient
    .from('barbershop_barbers')
    .select('barbershop_id, access_status')
    .eq('barber_id', barberId)
    .eq('access_status', 'active')
    .maybeSingle()

  if (!link) {
    throw createError({ statusCode: 403, statusMessage: 'Você não possui vínculo ativo com nenhuma barbearia.' })
  }

  const { data: shop } = await adminClient
    .from('barbershops')
    .select('id, access_status')
    .eq('id', link.barbershop_id)
    .maybeSingle()

  if (!shop || shop.access_status !== 'active') {
    throw createError({ statusCode: 403, statusMessage: 'Sua barbearia não está ativa no momento.' })
  }

  // 3. Valida payload e serviço (garantindo que o serviço pertence à barbearia deste barbeiro)
  const body = await readBody<BarberCreateApptBody>(event)
  if (!body?.service_id || !body?.scheduled_at) {
    throw createError({ statusCode: 400, statusMessage: 'Serviço e data/hora são obrigatórios.' })
  }

  const { data: srv } = await adminClient
    .from('services')
    .select('id, duration_minutes, price_cents')
    .eq('id', body.service_id)
    .eq('barbershop_id', shop.id)
    .maybeSingle()

  if (!srv) {
    throw createError({ statusCode: 400, statusMessage: 'Serviço inválido para esta barbearia.' })
  }

  // 4. Resolve cliente (existente desta barbearia OU novo encaixe)
  let clientId = body.client_id?.trim() || ''

  if (!clientId) {
    if (!body.new_client?.full_name?.trim() || !body.new_client?.phone_whatsapp?.trim()) {
      throw createError({ statusCode: 400, statusMessage: 'Selecione um cliente ou informe nome e WhatsApp.' })
    }

    const { data: createdClient, error: cliErr } = await adminClient
      .from('clients')
      .insert({
        barbershop_id: shop.id,
        full_name: body.new_client.full_name.trim(),
        phone_whatsapp: body.new_client.phone_whatsapp.trim(),
        email: body.new_client.email?.trim() || null,
        notes: body.new_client.notes?.trim() || null,
      })
      .select('id')
      .single()

    if (cliErr || !createdClient) {
      throw createError({ statusCode: 400, statusMessage: cliErr?.message || 'Erro ao cadastrar cliente.' })
    }
    clientId = createdClient.id
  } else {
    // Confirma que o cliente pertence à mesma barbearia
    const { data: existingCli } = await adminClient
      .from('clients')
      .select('id')
      .eq('id', clientId)
      .eq('barbershop_id', shop.id)
      .maybeSingle()

    if (!existingCli) {
      throw createError({ statusCode: 400, statusMessage: 'Cliente não encontrado nesta barbearia.' })
    }
  }

  // 5. Cria o agendamento estritamente vinculado a este barbeiro e à sua barbearia
  const { data: appt, error: apptErr } = await adminClient
    .from('appointments')
    .insert({
      barbershop_id: shop.id,
      barber_id: barberId,
      client_id: clientId,
      service_id: srv.id,
      scheduled_at: new Date(body.scheduled_at).toISOString(),
      duration_minutes: srv.duration_minutes,
      price_cents: srv.price_cents,
      status: 'confirmed',
      notes: body.notes?.trim() || null,
    })
    .select('*')
    .single()

  if (apptErr || !appt) {
    throw createError({ statusCode: 400, statusMessage: apptErr?.message || 'Erro ao salvar agendamento.' })
  }

  return { ok: true, appointment: appt }
})
