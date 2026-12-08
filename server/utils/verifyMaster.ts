import { randomInt } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { H3Event } from 'h3'
import type { Database } from '~/types/database.types'

const PASS_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const PASS_DIGITS = '23456789'

export function generateSystemPassword(prefix = 'BRB'): string {
  const digits = Array.from({ length: 4 }, () => PASS_DIGITS[randomInt(PASS_DIGITS.length)]).join('')
  const tail =
    PASS_LETTERS[randomInt(PASS_LETTERS.length)] +
    PASS_DIGITS[randomInt(PASS_DIGITS.length)] +
    PASS_LETTERS[randomInt(PASS_LETTERS.length)]
  return `${prefix}-${digits}-${tail}`
}

export async function verifyMasterRequest(event: H3Event): Promise<{
  adminClient: SupabaseClient<Database>
  masterUserId: string
}> {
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
        'Configure NUXT_SUPABASE_SECRET_KEY nas variáveis de ambiente (.env local e Vercel) para gerenciar contas pelo painel.',
    })
  }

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

  return {
    adminClient,
    masterUserId: callerAuth.user.id,
  }
}
