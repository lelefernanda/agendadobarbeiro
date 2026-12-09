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
    throw createError({ statusCode: 401, statusMessage: 'Não autorizado.' })
  }

  const body = await readBody<{ appointment_id: string }>(event)
  if (!body?.appointment_id) {
    throw createError({ statusCode: 400, statusMessage: 'Agendamento não informado.' })
  }

  const adminClient = createClient<Database>(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { data: userData, error: userErr } = await adminClient.auth.getUser(token)
  if (userErr || !userData.user) {
    throw createError({ statusCode: 401, statusMessage: 'Sessão inválida.' })
  }

  // Confirma que o agendamento pertence a este cliente e ainda pode ser cancelado
  const { data: appt } = await adminClient
    .from('appointments')
    .select('id, client_id, status')
    .eq('id', body.appointment_id)
    .maybeSingle()

  if (!appt) {
    throw createError({ statusCode: 404, statusMessage: 'Agendamento não encontrado.' })
  }

  const { data: cli } = await adminClient
    .from('clients')
    .select('id')
    .eq('id', appt.client_id)
    .eq('auth_user_id', userData.user.id)
    .maybeSingle()

  if (!cli) {
    throw createError({ statusCode: 403, statusMessage: 'Sem permissão para alterar este agendamento.' })
  }

  if (appt.status !== 'pending' && appt.status !== 'confirmed') {
    throw createError({ statusCode: 400, statusMessage: 'Este agendamento não pode mais ser cancelado.' })
  }

  const { error: updErr } = await adminClient
    .from('appointments')
    .update({ status: 'cancelled', rejection_reason: 'Cancelado pelo cliente' })
    .eq('id', appt.id)

  if (updErr) {
    throw createError({ statusCode: 400, statusMessage: updErr.message })
  }

  return { ok: true }
})
