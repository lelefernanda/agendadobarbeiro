<script setup lang="ts">
import {
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Scissors,
  Settings,
  Store,
  UserCheck,
} from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import BarberAgendaSection from '~/components/barber/BarberAgendaSection.vue'
import BarberClientsSection from '~/components/barber/BarberClientsSection.vue'
import BarberCutsSection from '~/components/barber/BarberCutsSection.vue'
import BarberScheduleSection from '~/components/barber/BarberScheduleSection.vue'
import ProfileSettingsCard from '~/components/shared/ProfileSettingsCard.vue'
import { useAuth, type BarberLinkRow } from '~/composables/useAuth'
import { usePublicUrl } from '~/composables/usePublicUrl'
import { useSupabase } from '~/composables/useSupabase'
import type { Database } from '~/types/database.types'

type ServiceRow = Database['public']['Tables']['services']['Row']
type ClientRow = Database['public']['Tables']['clients']['Row']
type AppointmentRow = Database['public']['Tables']['appointments']['Row']

type BarberTab = 'agenda' | 'cuts' | 'clients' | 'schedule' | 'settings'

const { profile, barberAssignment, resolveSessionContext, signOut } = useAuth()
const { getBaseUrl } = usePublicUrl()

const authorized = ref(false)
const loadingData = ref(true)
const activeTab = ref<BarberTab>('agenda')
const preselectClientId = ref<string | null>(null)
const copied = ref(false)
const toastMsg = ref('')

// Dados 100% isolados para ESTE barbeiro
const myAppointments = ref<AppointmentRow[]>([])
const myClients = ref<ClientRow[]>([])
const shopServices = ref<ServiceRow[]>([])

let syncInterval: ReturnType<typeof setInterval> | null = null
let realtimeChannel: ReturnType<ReturnType<typeof useSupabase>['channel']> | null = null
let isFetching = false

const pendingApptsCount = computed(() => myAppointments.value.filter((a) => a.status === 'pending').length)

function notify(msg: string) {
  toastMsg.value = msg
  setTimeout(() => {
    if (toastMsg.value === msg) toastMsg.value = ''
  }, 3800)
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase() || 'B'
}

async function fetchBarberData(silent = false) {
  if (!profile.value || !barberAssignment.value || isFetching) return
  isFetching = true
  if (!silent) loadingData.value = true

  try {
    const supabase = useSupabase()
    const barberId = profile.value.id
    const shopId = barberAssignment.value.shop.id

    const [apptsRes, clientsRes, servicesRes] = await Promise.all([
      supabase
        .from('appointments')
        .select('*')
        .eq('barbershop_id', shopId)
        .eq('barber_id', barberId)
        .order('scheduled_at', { ascending: false }),
      supabase.from('clients').select('*').eq('barbershop_id', shopId).order('full_name', { ascending: true }),
      supabase.from('services').select('*').eq('barbershop_id', shopId).order('name', { ascending: true }),
    ])

    myAppointments.value = apptsRes.data ?? []
    myClients.value = clientsRes.data ?? []
    shopServices.value = servicesRes.data ?? []
  } finally {
    loadingData.value = false
    isFetching = false
  }
}

function handleChanged(message: string) {
  notify(message)
  fetchBarberData(true)
}

function handleScheduleUpdated(nextLink: BarberLinkRow, message: string) {
  if (barberAssignment.value) {
    barberAssignment.value = { ...barberAssignment.value, link: nextLink }
  }
  notify(message)
}

function handleBookClient(clientId: string) {
  preselectClientId.value = clientId
  activeTab.value = 'agenda'
}

function handleVisibilityOrFocus() {
  if (document.visibilityState === 'visible') {
    fetchBarberData(true)
  }
}

onMounted(async () => {
  const res = await resolveSessionContext()
  if (!res.ok || res.destination !== '/barbeiro') {
    await navigateTo('/login', { replace: true })
    return
  }
  authorized.value = true
  await fetchBarberData(false)

  if (import.meta.client) {
    window.addEventListener('focus', handleVisibilityOrFocus)
    document.addEventListener('visibilitychange', handleVisibilityOrFocus)
    syncInterval = setInterval(() => {
      if (document.visibilityState === 'visible') fetchBarberData(true)
    }, 30000)

    if (profile.value) {
      const supabase = useSupabase()
      realtimeChannel = supabase
        .channel(`barber-appts-${profile.value.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'appointments',
            filter: `barber_id=eq.${profile.value.id}`,
          },
          () => {
            fetchBarberData(true)
          },
        )
        .subscribe()
    }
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

async function copyShopBookingLink() {
  if (!barberAssignment.value || !navigator?.clipboard) return
  await navigator.clipboard.writeText(`${getBaseUrl()}/b/${barberAssignment.value.shop.slug}`)
  copied.value = true
  setTimeout(() => {
    copied.value = false
  }, 2000)
}

const sectionHeading = computed(() => {
  if (activeTab.value === 'agenda') return { title: 'Minha Agenda', sub: 'Somente os seus agendamentos e encaixes — nenhum outro profissional vê esta tela' }
  if (activeTab.value === 'cuts') return { title: 'Meus Cortes & Produção', sub: 'Histórico individual dos seus cortes concluídos e tabela de serviços' }
  if (activeTab.value === 'clients') return { title: 'Meus Clientes', sub: 'Clientes atendidos por você com contato direto no WhatsApp' }
  if (activeTab.value === 'schedule') return { title: 'Minha Escala & Horários', sub: 'Defina seus dias de atendimento, expediente, almoço e especialidade' }
  return { title: 'Configurações do Perfil', sub: 'Sua foto de perfil, nome e apresentação (atualizados automaticamente na vitrine)' }
})
</script>

<template>
  <div v-if="authorized && profile && barberAssignment" class="barber-layout">
    <!-- SIDEBAR DESKTOP -->
    <aside class="sidebar">
      <div class="sb-brand">
        <img
          v-if="barberAssignment.shop.logo_url"
          :src="barberAssignment.shop.logo_url"
          :alt="barberAssignment.shop.name"
          class="shop-logo-sb"
        />
        <img v-else src="/imagens/logo-agenda.png" alt="Agenda do Barbeiro" class="brand-logo" />
        <div class="sb-brand-text">
          <strong>{{ barberAssignment.shop.name }}</strong>
          <small>{{ barberAssignment.shop.city }}</small>
        </div>
      </div>

      <div class="sb-badges">
        <span class="private-pill"><Lock :size="11" /> Área Individual</span>
      </div>

      <nav class="sb-nav" role="tablist">
        <button type="button" :class="{ active: activeTab === 'agenda' }" @click="activeTab = 'agenda'">
          <CalendarCheck :size="16" />
          <span>Minha Agenda</span>
          <span v-if="pendingApptsCount > 0" class="nav-pill gold-pill">{{ pendingApptsCount }}</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'cuts' }" @click="activeTab = 'cuts'">
          <Scissors :size="16" />
          <span>Meus Cortes</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'clients' }" @click="activeTab = 'clients'">
          <UserCheck :size="16" />
          <span>Meus Clientes</span>
          <span class="nav-pill">{{ myClients.length }}</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'schedule' }" @click="activeTab = 'schedule'">
          <Clock :size="16" />
          <span>Minha Escala</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'settings' }" @click="activeTab = 'settings'">
          <Settings :size="16" />
          <span>Configurações</span>
        </button>
      </nav>

      <div class="sb-footer">
        <button type="button" class="barber-me" title="Abrir meu perfil" @click="activeTab = 'settings'">
          <span class="avatar-circle">
            <img v-if="profile.avatar_url" :src="profile.avatar_url" :alt="profile.full_name" class="avatar-fill" />
            <template v-else>{{ initialsOf(profile.full_name) }}</template>
          </span>
          <div class="me-meta">
            <strong>{{ profile.full_name }}</strong>
            <small>{{ barberAssignment.link.specialty || 'Barbeiro' }}</small>
          </div>
        </button>
        <button type="button" class="signout-btn" @click="signOut">
          <LogOut :size="15" />
          <span>Sair</span>
        </button>
      </div>
    </aside>

    <!-- ÁREA PRINCIPAL -->
    <div class="barber-content">
      <!-- TOPBAR MOBILE -->
      <header class="mobile-header">
        <div class="mobile-head-row">
          <div class="sb-brand">
            <span class="avatar-circle sm" @click="activeTab = 'settings'">
              <img v-if="profile.avatar_url" :src="profile.avatar_url" :alt="profile.full_name" class="avatar-fill" />
              <template v-else>{{ initialsOf(profile.full_name) }}</template>
            </span>
            <div class="sb-brand-text">
              <strong>{{ profile.full_name }}</strong>
              <small>{{ barberAssignment.shop.name }} · {{ barberAssignment.shop.city }}</small>
            </div>
          </div>
          <button type="button" class="signout-mini" @click="signOut">
            <LogOut :size="14" /> Sair
          </button>
        </div>

        <nav class="mobile-tabs" role="tablist">
          <button type="button" :class="{ active: activeTab === 'agenda' }" @click="activeTab = 'agenda'">
            <CalendarCheck :size="14" /> Agenda{{ pendingApptsCount > 0 ? ` (${pendingApptsCount})` : '' }}
          </button>
          <button type="button" :class="{ active: activeTab === 'cuts' }" @click="activeTab = 'cuts'">
            <Scissors :size="14" /> Cortes
          </button>
          <button type="button" :class="{ active: activeTab === 'clients' }" @click="activeTab = 'clients'">
            <UserCheck :size="14" /> Clientes
          </button>
          <button type="button" :class="{ active: activeTab === 'schedule' }" @click="activeTab = 'schedule'">
            <Clock :size="14" /> Escala
          </button>
          <button type="button" :class="{ active: activeTab === 'settings' }" @click="activeTab = 'settings'">
            <Settings :size="14" /> Perfil
          </button>
        </nav>
      </header>

      <main class="main-wrap">
        <div class="page-heading">
          <div>
            <div class="unit-crumbs">
              <span class="shop-tag"><Store :size="12" /> {{ barberAssignment.shop.name }}</span>
              <span class="city-tag"><MapPin :size="12" /> {{ barberAssignment.shop.city }}</span>
            </div>
            <h1>{{ sectionHeading.title }}</h1>
            <p>{{ sectionHeading.sub }}</p>
          </div>

          <button type="button" class="btn-link-copy" @click="copyShopBookingLink">
            <Check v-if="copied" :size="14" />
            <Copy v-else :size="14" />
            <span>{{ copied ? 'Link copiado!' : 'Copiar link de agendamento' }}</span>
          </button>
        </div>

        <div v-if="toastMsg" class="toast-bar">
          <CheckCircle2 :size="15" />
          <span>{{ toastMsg }}</span>
        </div>

        <div v-if="loadingData" class="loading-box">
          <Loader2 :size="19" class="spin" />
          <span>Carregando sua agenda...</span>
        </div>

        <template v-else>
          <BarberAgendaSection
            v-if="activeTab === 'agenda'"
            :appointments="myAppointments"
            :clients="myClients"
            :services="shopServices"
            :preselect-client-id="preselectClientId"
            @changed="handleChanged"
            @clear-preselect="preselectClientId = null"
          />

          <BarberCutsSection
            v-else-if="activeTab === 'cuts'"
            :appointments="myAppointments"
            :clients="myClients"
            :services="shopServices"
          />

          <BarberClientsSection
            v-else-if="activeTab === 'clients'"
            :clients="myClients"
            :appointments="myAppointments"
            @book-client="handleBookClient"
          />

          <BarberScheduleSection
            v-else-if="activeTab === 'schedule'"
            :link="barberAssignment.link"
            @updated="handleScheduleUpdated"
          />

          <ProfileSettingsCard
            v-else
            :allow-self-password-change="false"
            bio-placeholder="Ex.: Especialista em degradê e barba clássica"
            @updated="
              (updated) => {
                if (barberAssignment) {
                  barberAssignment = {
                    ...barberAssignment,
                    link: {
                      ...barberAssignment.link,
                      display_name: updated.full_name,
                      avatar_url: updated.avatar_url,
                    },
                  }
                }
                notify('Perfil e foto atualizados na sua vitrine!')
              }
            "
          />
        </template>
      </main>
    </div>
  </div>
</template>

<style scoped>
.barber-layout {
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
  .barber-layout {
    flex-direction: row;
  }

  .sidebar {
    position: sticky;
    top: 0;
    height: 100vh;
    width: 262px;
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
  font-size: 0.92rem;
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

.sb-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  padding: 0 0.25rem;
}

.private-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.28rem 0.62rem;
  border-radius: 999px;
  border: 1px solid rgba(212, 173, 85, 0.36);
  background: rgba(212, 173, 85, 0.1);
  color: var(--gold-light);
  font-size: 0.69rem;
  font-weight: 600;
}

.live-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.36rem;
  padding: 0.28rem 0.62rem;
  border-radius: 999px;
  border: 1px solid rgba(82, 209, 152, 0.24);
  background: rgba(82, 209, 152, 0.08);
  color: #79e6b4;
  font-size: 0.69rem;
  font-weight: 600;
}

.live-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #5ee0a4;
  box-shadow: 0 0 8px rgba(94, 224, 164, 0.8);
}

.sb-nav {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  flex: 1;
}

.sb-nav button {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  width: 100%;
  padding: 0.7rem 0.84rem;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.84rem;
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

.barber-me {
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

.barber-me:hover {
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
.barber-content {
  flex: 1;
  min-width: 0;
}

.main-wrap {
  max-width: 1220px;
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
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
  margin-bottom: 0.25rem;
}

.shop-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.28rem;
  font-size: 0.74rem;
  font-weight: 700;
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
