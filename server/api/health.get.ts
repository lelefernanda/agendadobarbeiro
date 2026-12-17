import { createClient } from '@supabase/supabase-js'
import type { Database } from '~/types/database.types'

export default defineEventHandler(async () => {
  const config = useRuntimeConfig()
  const supabaseUrl = config.public.supabaseUrl
  const key = config.public.supabasePublishableKey

  if (!supabaseUrl || !key) {
    return { ok: false, reason: 'missing_config' }
  }

  const client = createClient<Database>(supabaseUrl, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { error } = await client.from('platform_settings').select('id').limit(1)

  return {
    ok: !error,
    ts: new Date().toISOString(),
  }
})
