import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '~/types/database.types'

let clientInstance: SupabaseClient<Database> | null = null

export function useSupabase(): SupabaseClient<Database> {
  if (clientInstance) return clientInstance

  const config = useRuntimeConfig()
  const url = config.public.supabaseUrl
  const key = config.public.supabasePublishableKey

  if (!url || !key) {
    throw new Error('Variáveis NUXT_PUBLIC_SUPABASE_URL e NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY não configuradas.')
  }

  clientInstance = createClient<Database>(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  })

  return clientInstance
}
