<script setup lang="ts">
import {
  Building2,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronsUpDown,
  Copy,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Palette,
  Scissors,
  Settings,
  Users,
  Wallet,
} from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import OwnerBarbersSection from '~/components/owner/OwnerBarbersSection.vue'
import OwnerBrandingSection from '~/components/owner/OwnerBrandingSection.vue'
import OwnerCashSection from '~/components/owner/OwnerCashSection.vue'
import OwnerClientsSection from '~/components/owner/OwnerClientsSection.vue'
import OwnerOverviewSection from '~/components/owner/OwnerOverviewSection.vue'
import OwnerServicesSection from '~/components/owner/OwnerServicesSection.vue'
import OwnerUnitsSection from '~/components/owner/OwnerUnitsSection.vue'
import OwnerUnitSwitcherModal from '~/components/owner/OwnerUnitSwitcherModal.vue'
import ProfileSettingsCard from '~/components/shared/ProfileSettingsCard.vue'
import { useAuth, type BarbershopRow } from '~/composables/useAuth'
import { usePublicUrl } from '~/composables/usePublicUrl'
import { useSupabase } from '~/composables/useSupabase'
import type { Database } from '~/types/database.types'

type BarberLinkRow = Database['public']['Tables']['barbershop_barbers']['Row']
type ProfileRow = Database['public']['Tables']['profiles']['Row']
type ServiceRow = Database['public']['Tables']['services']['Row']
type ClientRow = Database['public']['Tables']['clients']['Row']
type AppointmentRow = Database['public']['Tables']['appointments']['Row']
type CashRow = Database['public']['Tables']['cash_transactions']['Row']

type OwnerTab = 'overview' | 'units' | 'cash' | 'services' | 'barbers' | 'clients' | 'branding' | 'settings'

const { profile, ownedShops, activeOwnerShopId, resolveSessionContext, signOut } = useAuth()
const { getBaseUrl } = usePublicUrl()

const authorized = ref(false)
const loadingUnit = ref(true)
const activeTab = ref<OwnerTab>('overview')
const unitPickerOpen = ref(false)
const copied = ref(false)
const toastMsg = ref('')

// Dados isolados estritamente à unidade selecionada
const unitBarbers = ref<BarberLinkRow[]>([])
const unitBarberProfiles = ref<ProfileRow[]>([])
const unitServices = ref<ServiceRow[]>([])
const unitClients = ref<ClientRow[]>([])
const unitAppointments = ref<AppointmentRow[]>([])
const unitCash = ref<CashRow[]>([])

let syncInterval: ReturnType<typeof setInterval> | null = null
let isFetching = false

const activeShop = computed<BarbershopRow | null>(
  () => ownedShops.value.find((s) => s.id === activeOwnerShopId.value) ?? ownedShops.value[0] ?? null,
)

function notify(msg: string) {
  toastMsg.value = msg
  setTimeout(() => {
    if (toastMsg.value === msg) toastMsg.value = ''
  }, 3800)
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase() || 'D'
}

async function fetchUnitData(silent = false) {
  const shop = activeShop.value
  if (!shop || isFetching) return
  isFetching = true
  if (!silent) loadingUnit.value = true

  try {
    const supabase = useSupabase()
    const [barbersRes, servicesRes, clientsRes, apptsRes, cashRes] = await Promise.all([
      supabase.from('barbershop_barbers').select('*').eq('barbershop_id', shop.id).order('display_name', { ascending: true }),
      supabase.from('services').select('*').eq('barbershop_id', shop.id).order('name', { ascending: true }),
      supabase.from('clients').select('*').eq('barbershop_id', shop.id).order('full_name', { ascending: true }),
      supabase.from('appointments').select('*').eq('barbershop_id', shop.id).order('scheduled_at', { ascending: false }),
      supabase.from('cash_transactions').select('*').eq('barbershop_id', shop.id).order('occurred_at', { ascending: false }),
    ])

    const links = barbersRes.data ?? []
    unitBarbers.value = links
    unitServices.value = servicesRes.data ?? []
    unitClients.value = clientsRes.data ?? []
    unitAppointments.value = apptsRes.data ?? []
    unitCash.value = cashRes.data ?? []

    // Busca perfis privados (foto/telefone/email) dos barbeiros desta unidade
    const barberIds = links.map((l) => l.barber_id)
    if (barberIds.length > 0) {
      const { data: profs } = await supabase.from('profiles').select('*').in('id', barberIds)
      unitBarberProfiles.value = profs ?? []
    } else {
      unitBarberProfiles.value = []
    }
  } finally {
    loadingUnit.value = false
    isFetching = false
  }
}

function handleUnitChanged(message: string) {
  notify(message)
  fetchUnitData(true)
}

function handleBrandingUpdated(updatedShop: BarbershopRow, message: string) {
  ownedShops.value = ownedShops.value.map((s) => (s.id === updatedShop.id ? updatedShop : s))
  notify(message)
}

function handleVisibilityOrFocus() {
  if (document.visibilityState === 'visible') {
    fetchUnitData(true)
  }
}

const pendingApptsCount = computed(() => unitAppointments.value.filter((a) => a.status === 'pending').length)

let realtimeChannel: ReturnType<ReturnType<typeof useSupabase>['channel']> | null = null

function subscribeShopRealtime(shopId: string | null) {
  const supabase = useSupabase()
  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel)
    realtimeChannel = null
  }
  if (!shopId || !import.meta.client) return

  realtimeChannel = supabase
    .channel(`owner-live-${shopId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'appointments',
        filter: `barbershop_id=eq.${shopId}`,
      },
      () => {
        fetchUnitData(true)
      },
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'cash_transactions',
        filter: `barbershop_id=eq.${shopId}`,
      },
      () => {
        fetchUnitData(true)
      },
    )
    .subscribe()
}

watch(
  () => activeOwnerShopId.value,
  (shopId) => {
    if (authorized.value) {
      fetchUnitData(false)
      subscribeShopRealtime(shopId)
    }
  },
)

onMounted(async () => {
  const res = await resolveSessionContext()
  if (!res.ok || res.destination !== '/dono') {
    await navigateTo('/login', { replace: true })
    return
  }
  authorized.value = true
  await fetchUnitData(false)
  subscribeShopRealtime(activeOwnerShopId.value)

  if (import.meta.client) {
    window.addEventListener('focus', handleVisibilityOrFocus)
    document.addEventListener('visibilitychange', handleVisibilityOrFocus)
    syncInterval = setInterval(() => {
      if (document.visibilityState === 'visible') fetchUnitData(true)
    }, 30000)
  }
})

onBeforeUnmount(() => {
  if (import.meta.client) {
    window.removeEventListener('focus', handleVisibilityOrFocus)
    document.removeEventListener('visibilitychange', handleVisibilityOrFocus)
  }
  if (syncInterval) clearInterval(syncInterval)
  if (realtimeChannel) {
    useSupabase().removeChannel(realtimeChannel)
    realtimeChannel = null
  }
})

async function copyPublicLink() {
  if (!activeShop.value || !navigator?.clipboard) return
  await navigator.clipboard.writeText(`${getBaseUrl()}/b/${activeShop.value.slug}`)
  copied.value = true
  setTimeout(() => {
    copied.value = false
  }, 2000)
}

function selectUnitAndOpenOverview(shopId: string) {
  activeOwnerShopId.value = shopId
  if (activeTab.value === 'units') {
    activeTab.value = 'overview'
  }
}

const sectionHeading = computed(() => {
  if (activeTab.value === 'overview') return { title: 'Visão Geral da Unidade', sub: 'Resumo financeiro, agendamentos e desempenho da equipe' }
  if (activeTab.value === 'units') return { title: 'Minhas Unidades', sub: 'Todas as suas barbearias organizadas por cidade — clique para alternar' }
  if (activeTab.value === 'cash') return { title: 'Fluxo de Caixa', sub: 'Entradas, saídas e saldo líquido isolados desta unidade' }
  if (activeTab.value === 'services') return { title: 'Cortes & Serviços', sub: 'Tabela de serviços, duração e preços exibidos aos seus clientes' }
  if (activeTab.value === 'barbers') return { title: 'Equipe de Barbeiros', sub: 'Acompanhe atendimentos, escalas de trabalho e especialidades' }
  if (activeTab.value === 'clients') return { title: 'Clientes & Agenda', sub: 'Gerencie horários, conclua atendimentos e fale direto no WhatsApp' }
  if (activeTab.value === 'branding') return { title: 'Identidade da Barbearia', sub: 'Logo, foto de capa, galeria e informações da sua página exclusiva' }
  return { title: 'Configurações do Perfil', sub: 'Atualize sua foto de perfil, nome, telefone e apresentação' }
})
</script>

<template>
  <div v-if="authorized && profile" class="owner-layout">
    <!-- SIDEBAR DESKTOP -->
    <aside class="sidebar">
      <div class="sb-brand">
        <img
          v-if="activeShop?.logo_url"
          :src="activeShop.logo_url"
          :alt="activeShop.name"
          class="shop-logo-sb"
        />
        <img v-else src="/imagens/logo-agenda.png" alt="Agenda do Barbeiro" class="brand-logo" />
        <div class="sb-brand-text">
          <strong>{{ activeShop?.name || 'Minha Barbearia' }}</strong>
          <small>{{ activeShop?.city || 'Painel do Proprietário' }}</small>
        </div>
      </div>

      <!-- Seletor customizado de Unidades (preto + busca — escala para 10+ unidades) -->
      <button
        v-if="ownedShops.length > 1"
        type="button"
        class="unit-trigger-btn"
        @click="unitPickerOpen = true"
      >
        <div class="unit-trigger-top">
          <span class="unit-label"><Building2 :size="12" /> Trocar unidade</span>
          <span class="unit-count-pill">{{ ownedShops.length }} lojas</span>
        </div>
        <div class="unit-trigger-main">
          <div class="unit-trigger-text">
            <strong>{{ activeShop?.name }}</strong>
            <small>{{ activeShop?.city }}</small>
          </div>
          <ChevronsUpDown :size="15" class="unit-chev" />
        </div>
      </button>

      <nav class="sb-nav" role="tablist">
        <button type="button" :class="{ active: activeTab === 'overview' }" @click="activeTab = 'overview'">
          <LayoutDashboard :size="16" />
          <span>Visão Geral</span>
        </button>
        <button
          v-if="ownedShops.length > 1"
          type="button"
          :class="{ active: activeTab === 'units' }"
          @click="activeTab = 'units'"
        >
          <Building2 :size="16" />
          <span>Minhas Unidades</span>
          <span class="nav-pill">{{ ownedShops.length }}</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'cash' }" @click="activeTab = 'cash'">
          <Wallet :size="16" />
          <span>Fluxo de Caixa</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'services' }" @click="activeTab = 'services'">
          <Scissors :size="16" />
          <span>Serviços</span>
          <span class="nav-pill">{{ unitServices.length }}</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'barbers' }" @click="activeTab = 'barbers'">
          <Users :size="16" />
          <span>Barbeiros</span>
          <span class="nav-pill">{{ unitBarbers.length }}</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'clients' }" @click="activeTab = 'clients'">
          <CalendarCheck :size="16" />
          <span>Clientes &amp; Agenda</span>
          <span v-if="pendingApptsCount > 0" class="nav-pill gold-pill">{{ pendingApptsCount }}</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'branding' }" @click="activeTab = 'branding'">
          <Palette :size="16" />
          <span>Minha Vitrine</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'settings' }" @click="activeTab = 'settings'">
          <Settings :size="16" />
          <span>Configurações</span>
        </button>
      </nav>

      <div class="sb-footer">
        <button type="button" class="owner-me" title="Abrir configurações do perfil" @click="activeTab = 'settings'">
          <span class="avatar-circle">
            <img v-if="profile.avatar_url" :src="profile.avatar_url" :alt="profile.full_name" class="avatar-fill" />
            <template v-else>{{ initialsOf(profile.full_name) }}</template>
          </span>
          <div class="me-meta">
            <strong>{{ profile.full_name }}</strong>
            <small>{{ profile.bio || 'Proprietário' }}</small>
          </div>
        </button>
        <button type="button" class="signout-btn" @click="signOut">
          <LogOut :size="15" />
          <span>Sair</span>
        </button>
      </div>
    </aside>

    <!-- ÁREA PRINCIPAL -->
    <div class="owner-content">
      <!-- TOPBAR MOBILE -->
      <header class="mobile-header">
        <div class="mobile-head-row">
          <div class="sb-brand">
            <span class="avatar-circle sm" @click="activeTab = 'settings'">
              <img v-if="profile.avatar_url" :src="profile.avatar_url" :alt="profile.full_name" class="avatar-fill" />
              <template v-else>{{ initialsOf(profile.full_name) }}</template>
            </span>
            <div class="sb-brand-text">
              <strong>{{ activeShop?.name || profile.full_name }}</strong>
              <small>{{ activeShop?.city }}</small>
            </div>
          </div>
          <button type="button" class="signout-mini" @click="signOut">
            <LogOut :size="14" /> Sair
          </button>
        </div>

        <button
          v-if="ownedShops.length > 1"
          type="button"
          class="mobile-unit-trigger"
          @click="unitPickerOpen = true"
        >
          <span class="mut-left">
            <Building2 :size="14" />
            <strong>{{ activeShop?.name }}</strong>
            <small>· {{ activeShop?.city }}</small>
          </span>
          <span class="mut-right">
            <span>{{ ownedShops.length }}</span>
            <ChevronsUpDown :size="14" />
          </span>
        </button>

        <nav class="mobile-tabs" role="tablist">
          <button type="button" :class="{ active: activeTab === 'overview' }" @click="activeTab = 'overview'">
            <LayoutDashboard :size="14" /> Visão Geral
          </button>
          <button
            v-if="ownedShops.length > 1"
            type="button"
            :class="{ active: activeTab === 'units' }"
            @click="activeTab = 'units'"
          >
            <Building2 :size="14" /> Unidades ({{ ownedShops.length }})
          </button>
          <button type="button" :class="{ active: activeTab === 'cash' }" @click="activeTab = 'cash'">
            <Wallet :size="14" /> Caixa
          </button>
          <button type="button" :class="{ active: activeTab === 'services' }" @click="activeTab = 'services'">
            <Scissors :size="14" /> Serviços
          </button>
          <button type="button" :class="{ active: activeTab === 'barbers' }" @click="activeTab = 'barbers'">
            <Users :size="14" /> Equipe
          </button>
          <button type="button" :class="{ active: activeTab === 'clients' }" @click="activeTab = 'clients'">
            <CalendarCheck :size="14" /> Agenda &amp; Clientes
          </button>
          <button type="button" :class="{ active: activeTab === 'branding' }" @click="activeTab = 'branding'">
            <Palette :size="14" /> Vitrine
          </button>
          <button type="button" :class="{ active: activeTab === 'settings' }" @click="activeTab = 'settings'">
            <Settings :size="14" /> Perfil
          </button>
        </nav>
      </header>

      <main class="main-wrap">
        <!-- Cabeçalho da Unidade & Ação Rápida do Link -->
        <div class="page-heading">
          <div>
            <div v-if="activeShop" class="unit-crumbs">
              <span class="code-tag">{{ activeShop.identification_code }}</span>
              <span class="city-tag"><MapPin :size="12" /> {{ activeShop.city }}</span>
            </div>
            <h1>{{ sectionHeading.title }}</h1>
            <p>{{ sectionHeading.sub }}</p>
          </div>

          <button v-if="activeShop" type="button" class="btn-link-copy" @click="copyPublicLink">
            <Check v-if="copied" :size="14" />
            <Copy v-else :size="14" />
            <span>{{ copied ? 'Link copiado!' : 'Copiar /b/' + activeShop.slug }}</span>
          </button>
        </div>

        <div v-if="toastMsg" class="toast-bar">
          <CheckCircle2 :size="15" />
          <span>{{ toastMsg }}</span>
        </div>

        <div v-if="loadingUnit" class="loading-box">
          <Loader2 :size="19" class="spin" />
          <span>Carregando dados da unidade...</span>
        </div>

        <template v-else-if="activeShop">
          <OwnerOverviewSection
            v-if="activeTab === 'overview'"
            :barbers="unitBarbers"
            :services="unitServices"
            :clients="unitClients"
            :appointments="unitAppointments"
            :cash-transactions="unitCash"
            @navigate-tab="activeTab = $event"
          />

          <OwnerUnitsSection
            v-else-if="activeTab === 'units'"
            :shops="ownedShops"
            :active-shop-id="activeShop.id"
            @select-shop="selectUnitAndOpenOverview"
          />

          <OwnerCashSection
            v-else-if="activeTab === 'cash'"
            :barbershop-id="activeShop.id"
            :transactions="unitCash"
            @changed="handleUnitChanged"
          />

          <OwnerServicesSection
            v-else-if="activeTab === 'services'"
            :barbershop-id="activeShop.id"
            :services="unitServices"
            @changed="handleUnitChanged"
          />

          <OwnerBarbersSection
            v-else-if="activeTab === 'barbers'"
            :shop="activeShop"
            :barbers="unitBarbers"
            :barber-profiles="unitBarberProfiles"
            :appointments="unitAppointments"
            @changed="handleUnitChanged"
          />

          <OwnerClientsSection
            v-else-if="activeTab === 'clients'"
            :barbershop-id="activeShop.id"
            :barbers="unitBarbers"
            :services="unitServices"
            :clients="unitClients"
            :appointments="unitAppointments"
            @changed="handleUnitChanged"
          />

          <OwnerBrandingSection
            v-else-if="activeTab === 'branding'"
            :shop="activeShop"
            @updated="handleBrandingUpdated"
          />

          <ProfileSettingsCard
            v-else
            :allow-self-password-change="false"
            bio-placeholder="Ex.: Proprietário • Barbearia Imperial"
            @updated="notify('Seu perfil foi atualizado!')"
          />
        </template>
      </main>
    </div>

    <!-- Modal pesquisável para trocar entre 2, 10 ou 20+ unidades -->
    <OwnerUnitSwitcherModal
      :open="unitPickerOpen"
      :shops="ownedShops"
      :active-shop-id="activeShop?.id ?? null"
      @close="unitPickerOpen = false"
      @select="selectUnitAndOpenOverview"
    />
  </div>
</template>

<style scoped>
.owner-layout {
  min-height: 100vh;
  background: #000000;
  color: var(--ink);
  display: flex;
  flex-direction: column;
}

.sidebar {
  display: none;
}

@media (min-width: 1024px) {
  .owner-layout {
    flex-direction: row;
  }

  .sidebar {
    position: sticky;
    top: 0;
    height: 100vh;
    width: 266px;
    flex-shrink: 0;
    background: #070707;
    border-right: 1px solid rgba(255, 255, 255, 0.08);
    padding: 1.35rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 1.1rem;
  }
}

.sb-brand {
  display: flex;
  align-items: center;
  gap: 0.72rem;
  padding: 0 0.25rem;
  min-width: 0;
}

.brand-logo,
.shop-logo-sb {
  width: 36px;
  height: 36px;
  object-fit: contain;
  flex-shrink: 0;
}

.shop-logo-sb {
  object-fit: cover;
  border-radius: 10px;
  border: 1px solid rgba(212, 173, 85, 0.45);
}

.sb-brand-text {
  min-width: 0;
}

.sb-brand-text strong {
  display: block;
  font-size: 0.94rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sb-brand-text small {
  display: block;
  font-size: 0.72rem;
  color: var(--gold-light);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.unit-trigger-btn {
  width: 100%;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 0.42rem;
  padding: 0.65rem 0.72rem;
  border-radius: 11px;
  background: #0c0c0c;
  border: 1px solid rgba(212, 173, 85, 0.34);
  color: var(--ink);
  font-family: inherit;
  cursor: pointer;
  transition: border-color 0.18s ease, background-color 0.18s ease;
}

.unit-trigger-btn:hover {
  border-color: var(--gold);
  background: #121212;
}

.unit-trigger-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
}

.unit-label {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.66rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--gold-light);
}

.unit-count-pill {
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  background: rgba(212, 173, 85, 0.16);
  color: var(--gold-light);
  font-size: 0.66rem;
  font-weight: 700;
}

.unit-trigger-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.45rem 0.55rem;
  border-radius: 8px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.unit-trigger-text {
  min-width: 0;
}

.unit-trigger-text strong {
  display: block;
  font-size: 0.8rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.unit-trigger-text small {
  display: block;
  font-size: 0.7rem;
  color: var(--ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.unit-chev {
  color: var(--gold-light);
  flex-shrink: 0;
}

.sb-live {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  margin: 0 0.25rem;
  padding: 0.34rem 0.68rem;
  border-radius: 999px;
  background: rgba(82, 209, 152, 0.08);
  border: 1px solid rgba(82, 209, 152, 0.22);
  font-size: 0.7rem;
  color: #79e6b4;
  width: fit-content;
}

.live-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #5ee0a4;
  box-shadow: 0 0 8px rgba(94, 224, 164, 0.8);
}

.sb-nav {
  display: flex;
  flex-direction: column;
  gap: 0.28rem;
  flex: 1;
  overflow-y: auto;
}

.sb-nav button {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  width: 100%;
  padding: 0.68rem 0.82rem;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.83rem;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.sb-nav button:hover {
  background: rgba(255, 255, 255, 0.04);
  color: var(--ink);
}

.sb-nav button.active {
  background: rgba(212, 173, 85, 0.12);
  border-color: rgba(212, 173, 85, 0.38);
  color: var(--gold-light);
}

.nav-pill.gold-pill {
  background: rgba(212, 173, 85, 0.24);
  color: #f3d284;
  border: 1px solid rgba(212, 173, 85, 0.5);
}

.nav-pill {
  margin-left: auto;
  padding: 0.1rem 0.48rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.08);
  color: var(--ink-muted);
}

.sb-footer {
  padding-top: 0.9rem;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.owner-me {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  width: 100%;
  padding: 0.38rem 0.45rem;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

.owner-me:hover {
  background: rgba(255, 255, 255, 0.04);
  border-color: rgba(212, 173, 85, 0.28);
}

.avatar-circle {
  width: 36px;
  height: 36px;
  border-radius: 999px;
  overflow: hidden;
  background: rgba(212, 173, 85, 0.16);
  border: 1px solid rgba(212, 173, 85, 0.45);
  color: var(--gold-light);
  display: grid;
  place-items: center;
  font-size: 0.75rem;
  font-weight: 700;
  flex-shrink: 0;
}

.avatar-circle.sm {
  cursor: pointer;
}

.avatar-fill {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.me-meta {
  min-width: 0;
}

.me-meta strong {
  display: block;
  font-size: 0.8rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.me-meta small {
  font-size: 0.7rem;
  color: var(--ink-muted);
}

.signout-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  width: 100%;
  padding: 0.56rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #0c0c0c;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.signout-btn:hover {
  border-color: rgba(243, 149, 149, 0.45);
  color: #f39595;
}

/* Header Mobile */
.mobile-header {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.85rem 1rem 0.8rem;
  background: #070707;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

@media (min-width: 1024px) {
  .mobile-header {
    display: none;
  }
}

.mobile-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.mobile-unit-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  padding: 0.55rem 0.78rem;
  border-radius: 10px;
  background: #0c0c0c;
  border: 1px solid rgba(212, 173, 85, 0.35);
  color: var(--ink);
  font-family: inherit;
  cursor: pointer;
}

.mut-left {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
  color: var(--gold-light);
}

.mut-left strong {
  color: var(--ink);
  font-size: 0.82rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mut-left small {
  color: var(--ink-muted);
  font-size: 0.74rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mut-right {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  color: var(--gold-light);
  font-size: 0.74rem;
  font-weight: 700;
  flex-shrink: 0;
}

.signout-mini {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.44rem 0.78rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
}

.mobile-tabs {
  display: flex;
  gap: 0.42rem;
  overflow-x: auto;
  padding-bottom: 0.2rem;
}

.mobile-tabs button {
  display: inline-flex;
  align-items: center;
  gap: 0.36rem;
  padding: 0.48rem 0.82rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: #0c0c0c;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}

.mobile-tabs button.active {
  border-color: var(--gold);
  background: rgba(212, 173, 85, 0.14);
  color: var(--gold-light);
}

/* Conteúdo Principal */
.owner-content {
  flex: 1;
  min-width: 0;
}

.main-wrap {
  max-width: 1280px;
  margin: 0 auto;
  padding: clamp(1.1rem, 3vw, 1.9rem) clamp(1rem, 3vw, 2rem) 4rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.page-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.9rem;
}

.unit-crumbs {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  margin-bottom: 0.25rem;
}

.code-tag {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--gold-light);
}

.city-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.page-heading h1 {
  margin: 0;
  font-size: clamp(1.22rem, 2.5vw, 1.6rem);
  font-weight: 800;
}

.page-heading p {
  margin: 0.25rem 0 0;
  font-size: 0.82rem;
  color: var(--ink-muted);
}

.btn-link-copy {
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  padding: 0.52rem 0.92rem;
  border-radius: 999px;
  border: 1px solid rgba(212, 173, 85, 0.48);
  background: rgba(212, 173, 85, 0.12);
  color: var(--gold-light);
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.toast-bar {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border-radius: 10px;
  background: rgba(82, 209, 152, 0.12);
  border: 1px solid rgba(82, 209, 152, 0.35);
  color: #8ceec0;
  font-size: 0.85rem;
}

.loading-box {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.65rem;
  padding: 3rem;
  border-radius: 16px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: var(--ink-muted);
  font-size: 0.88rem;
}

.spin {
  animation: spinAnim 0.9s linear infinite;
}

@keyframes spinAnim {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
