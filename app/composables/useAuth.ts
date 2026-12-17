import type { Database } from '~/types/database.types'
import { useSupabase } from '~/composables/useSupabase'

export type ProfileRow = Database['public']['Tables']['profiles']['Row']
export type BarbershopRow = Database['public']['Tables']['barbershops']['Row']
export type BarberLinkRow = Database['public']['Tables']['barbershop_barbers']['Row']

export interface BarberAssignment {
  link: BarberLinkRow
  shop: BarbershopRow
}

export type AuthFailCode =
  | 'invalid_credentials'
  | 'no_profile'
  | 'pending'
  | 'blocked_temp'
  | 'blocked_permanent'
  | 'no_shop'
  | 'generic'

export interface AuthResult {
  ok: boolean
  destination?: '/console' | '/dono' | '/barbeiro'
  failCode?: AuthFailCode
  blockReason?: string | null
}

export function useAuth() {
  const profile = useState<ProfileRow | null>('auth-profile', () => null)
  const ownedShops = useState<BarbershopRow[]>('auth-owned-shops', () => [])
  const activeOwnerShopId = useState<string | null>('auth-active-owner-shop-id', () => null)
  const barberAssignment = useState<BarberAssignment | null>('auth-barber-assignment', () => null)
  const loading = useState<boolean>('auth-loading', () => false)

  function clearState() {
    profile.value = null
    ownedShops.value = []
    activeOwnerShopId.value = null
    barberAssignment.value = null
  }

  async function resolveSessionContext(): Promise<AuthResult> {
    const supabase = useSupabase()
    const { data: userData, error: userErr } = await supabase.auth.getUser()

    if (userErr || !userData.user) {
      clearState()
      return { ok: false, failCode: 'no_profile' }
    }

    const userId = userData.user.id

    const { data: prof, error: profErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()

    if (profErr || !prof) {
      await supabase.auth.signOut()
      clearState()
      return { ok: false, failCode: 'no_profile' }
    }

    if (prof.access_status !== 'active') {
      await supabase.auth.signOut()
      clearState()
      return {
        ok: false,
        failCode: prof.access_status,
        blockReason: prof.block_reason,
      }
    }

    profile.value = prof

    // 1. Master (redireciona silenciosamente ao painel oculto /console)
    if (prof.role === 'master') {
      ownedShops.value = []
      barberAssignment.value = null
      return { ok: true, destination: '/console' }
    }

    // 2. Dono de Barbearia (carrega 1 ou N barbearias dele)
    if (prof.role === 'owner') {
      const { data: shops } = await supabase
        .from('barbershops')
        .select('*')
        .eq('owner_id', userId)
        .order('created_at', { ascending: true })

      const list = shops ?? []
      const activeShops = list.filter((s) => s.access_status === 'active')

      if (list.length === 0) {
        await supabase.auth.signOut()
        clearState()
        return { ok: false, failCode: 'no_shop' }
      }

      if (activeShops.length === 0) {
        const firstStatus = list[0]?.access_status ?? 'blocked_temp'
        const firstReason = list[0]?.block_reason ?? null
        await supabase.auth.signOut()
        clearState()
        return {
          ok: false,
          failCode: firstStatus === 'active' ? 'no_shop' : firstStatus,
          blockReason: firstReason,
        }
      }

      ownedShops.value = activeShops
      activeOwnerShopId.value = activeShops[0]?.id ?? null
      barberAssignment.value = null
      return { ok: true, destination: '/dono' }
    }

    // 3. Barbeiro (identifica exatamente a qual barbearia ele pertence)
    const { data: links } = await supabase
      .from('barbershop_barbers')
      .select('*')
      .eq('barber_id', userId)
      .order('created_at', { ascending: true })

    const primaryLink = links?.find((l) => l.access_status === 'active') ?? links?.[0] ?? null
    if (!primaryLink) {
      await supabase.auth.signOut()
      clearState()
      return { ok: false, failCode: 'no_shop' }
    }

    if (primaryLink.access_status !== 'active') {
      await supabase.auth.signOut()
      clearState()
      return {
        ok: false,
        failCode: primaryLink.access_status,
        blockReason: primaryLink.block_reason,
      }
    }

    const { data: shop } = await supabase
      .from('barbershops')
      .select('*')
      .eq('id', primaryLink.barbershop_id)
      .maybeSingle()

    if (!shop) {
      await supabase.auth.signOut()
      clearState()
      return { ok: false, failCode: 'no_shop' }
    }

    if (shop.access_status !== 'active') {
      await supabase.auth.signOut()
      clearState()
      return {
        ok: false,
        failCode: shop.access_status,
        blockReason: shop.block_reason,
      }
    }

    barberAssignment.value = { link: primaryLink, shop }
    ownedShops.value = []
    return { ok: true, destination: '/barbeiro' }
  }

  async function signIn(email: string, password: string): Promise<AuthResult> {
    loading.value = true
    try {
      const supabase = useSupabase()
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (error) {
        const status = (error as { status?: number }).status ?? 0
        const msg = (error.message || '').toLowerCase()
        const isServerOrNetwork =
          status === 0 ||
          status >= 500 ||
          msg.includes('failed to fetch') ||
          msg.includes('network') ||
          msg.includes('timeout')
        return { ok: false, failCode: isServerOrNetwork ? 'generic' : 'invalid_credentials' }
      }

      return await resolveSessionContext()
    } catch {
      return { ok: false, failCode: 'generic' }
    } finally {
      loading.value = false
    }
  }

  async function signOut() {
    const supabase = useSupabase()
    await supabase.auth.signOut()
    clearState()
    await navigateTo('/login')
  }

  return {
    profile,
    ownedShops,
    activeOwnerShopId,
    barberAssignment,
    loading,
    resolveSessionContext,
    signIn,
    signOut,
  }
}
