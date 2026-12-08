<script setup lang="ts">
import {
  Building2,
  CheckCircle2,
  Copy,
  Inbox,
  Loader2,
  LogOut,
  MessageCircle,
  PauseCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldBan,
  Store,
  UserPlus,
  Users,
} from 'lucide-vue-next'
import { computed, onMounted, reactive, ref } from 'vue'
import { useAuth } from '~/composables/useAuth'
import { useSupabase } from '~/composables/useSupabase'
import type { Database } from '~/types/database.types'

type AccessStatus = Database['public']['Enums']['access_status']
type RequestRow = Database['public']['Tables']['access_requests']['Row']
type ProfileRow = Database['public']['Tables']['profiles']['Row']
type BarbershopRow = Database['public']['Tables']['barbershops']['Row']
type BarberLinkRow = Database['public']['Tables']['barbershop_barbers']['Row']

const { profile, resolveSessionContext, signOut } = useAuth()

const authorized = ref(false)
const loadingData = ref(true)
const activeTab = ref<'requests' | 'shops' | 'users' | 'create'>('requests')

const requests = ref<RequestRow[]>([])
const shops = ref<BarbershopRow[]>([])
const profiles = ref<ProfileRow[]>([])
const barberLinks = ref<BarberLinkRow[]>([])

const requestFilter = ref<'all' | 'pending' | 'approved' | 'rejected'>('pending')
const shopSearch = ref('')
const shopStatusFilter = ref<'all' | AccessStatus>('all')
const userSearch = ref('')
const userRoleFilter = ref<'all' | 'owner' | 'barber'>('all')
const userStatusFilter = ref<'all' | AccessStatus>('all')

const toastMsg = ref('')
const copiedSlug = ref('')

// Formulário de nova unidade para dono já existente
const showAddShopForm = ref(false)
const savingShop = ref(false)
const newShopForm = reactive({
  owner_id: '',
  name: '',
  slug: '',
  city: '',
  address: '',
  phone_whatsapp: '',
  email: '',
})

// Formulário de novo login (Dono + Barbearia OU Barbeiro)
const creatingAccount = ref(false)
const createError = ref('')
const createSuccess = ref('')
const activeRequestIdForCreation = ref<string | null>(null)
const accountForm = reactive({
  role: 'owner' as 'owner' | 'barber',
  full_name: '',
  email: '',
  password: '',
  phone: '',
  barbershop_id: '',
  specialty: '',
  shop_name: '',
  shop_slug: '',
  shop_city: '',
  shop_address: '',
  shop_whatsapp: '',
})

function notify(msg: string) {
  toastMsg.value = msg
  setTimeout(() => {
    if (toastMsg.value === msg) toastMsg.value = ''
  }, 3500)
}

function slugify(val: string): string {
  return val
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function statusLabel(status: AccessStatus): string {
  if (status === 'active') return 'Ativo'
  if (status === 'pending') return 'Pendente'
  if (status === 'blocked_temp') return 'Bloqueio Temp.'
  return 'Bloqueio Def.'
}

function parseRequestedBarbers(raw: unknown): Array<{ name?: string; contact?: string }> {
  if (Array.isArray(raw)) return raw as Array<{ name?: string; contact?: string }>
  return []
}

async function fetchAll() {
  loadingData.value = true
  try {
    const supabase = useSupabase()
    const [reqRes, shopRes, profRes, linkRes] = await Promise.all([
      supabase.from('access_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('barbershops').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('*').neq('role', 'master').order('created_at', { ascending: false }),
      supabase.from('barbershop_barbers').select('*').order('created_at', { ascending: false }),
    ])

    requests.value = reqRes.data ?? []
    shops.value = shopRes.data ?? []
    profiles.value = profRes.data ?? []
    barberLinks.value = linkRes.data ?? []
  } finally {
    loadingData.value = false
  }
}

onMounted(async () => {
  const res = await resolveSessionContext()
  if (!res.ok || res.destination !== '/console') {
    await navigateTo('/login', { replace: true })
    return
  }
  authorized.value = true
  await fetchAll()
})

// Métricas
const pendingRequestsCount = computed(() => requests.value.filter((r) => r.status === 'pending').length)
const activeShopsCount = computed(() => shops.value.filter((s) => s.access_status === 'active').length)
const activeUsersCount = computed(() => profiles.value.filter((p) => p.access_status === 'active').length)
const blockedCount = computed(
  () =>
    profiles.value.filter((p) => p.access_status === 'blocked_temp' || p.access_status === 'blocked_permanent').length +
    shops.value.filter((s) => s.access_status === 'blocked_temp' || s.access_status === 'blocked_permanent').length,
)

const ownersList = computed(() => profiles.value.filter((p) => p.role === 'owner'))

function ownerNameById(ownerId: string): string {
  return profiles.value.find((p) => p.id === ownerId)?.full_name ?? 'Dono'
}

function shopById(shopId: string): BarbershopRow | undefined {
  return shops.value.find((s) => s.id === shopId)
}

function shopsForOwner(ownerId: string): BarbershopRow[] {
  return shops.value.filter((s) => s.owner_id === ownerId)
}

function linksForBarber(barberId: string): BarberLinkRow[] {
  return barberLinks.value.filter((l) => l.barber_id === barberId)
}

// Filtros
const filteredRequests = computed(() => {
  if (requestFilter.value === 'all') return requests.value
  return requests.value.filter((r) => r.status === requestFilter.value)
})

const filteredShops = computed(() => {
  const q = shopSearch.value.trim().toLowerCase()
  return shops.value.filter((s) => {
    if (shopStatusFilter.value !== 'all' && s.access_status !== shopStatusFilter.value) return false
    if (!q) return true
    return (
      s.name.toLowerCase().includes(q) ||
      s.city.toLowerCase().includes(q) ||
      s.slug.toLowerCase().includes(q) ||
      s.identification_code.toLowerCase().includes(q) ||
      ownerNameById(s.owner_id).toLowerCase().includes(q)
    )
  })
})

const filteredUsers = computed(() => {
  const q = userSearch.value.trim().toLowerCase()
  return profiles.value.filter((u) => {
    if (userRoleFilter.value !== 'all' && u.role !== userRoleFilter.value) return false
    if (userStatusFilter.value !== 'all' && u.access_status !== userStatusFilter.value) return false
    if (!q) return true
    return (
      u.full_name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.identification_code.toLowerCase().includes(q)
    )
  })
})

// Ações em Solicitações
async function setRequestStatus(req: RequestRow, status: 'approved' | 'rejected') {
  const supabase = useSupabase()
  const { error } = await supabase.from('access_requests').update({ status }).eq('id', req.id)
  if (!error) {
    req.status = status
    notify(status === 'approved' ? `Solicitação ${req.protocol_code} marcada como aprovada.` : 'Solicitação rejeitada.')
  }
}

function prefillFromRequest(req: RequestRow) {
  activeRequestIdForCreation.value = req.id
  accountForm.role = 'owner'
  accountForm.full_name = req.owner_name
  accountForm.email = req.email
  accountForm.phone = req.phone
  accountForm.password = ''
  accountForm.shop_name = req.barbershop_name
  accountForm.shop_slug = slugify(req.barbershop_name)
  accountForm.shop_address = req.address
  accountForm.shop_city = req.address.split('—').pop()?.trim() || ''
  accountForm.shop_whatsapp = req.phone
  activeTab.value = 'create'
}

// Ações de Status em Barbearias
async function updateShopStatus(shop: BarbershopRow, nextStatus: AccessStatus) {
  let reason: string | null = null
  if (nextStatus === 'blocked_temp' || nextStatus === 'blocked_permanent') {
    const promptText =
      nextStatus === 'blocked_temp'
        ? 'Motivo do bloqueio temporário (opcional, ex.: Férias / Mensalidade pendente):'
        : 'Motivo do bloqueio definitivo (opcional):'
    const input = window.prompt(promptText, shop.block_reason || '')
    if (input === null) return
    reason = input.trim() || null
  }

  const supabase = useSupabase()
  const { error } = await supabase
    .from('barbershops')
    .update({ access_status: nextStatus, block_reason: reason })
    .eq('id', shop.id)

  if (!error) {
    shop.access_status = nextStatus
    shop.block_reason = reason
    notify(`${shop.name}: status alterado para ${statusLabel(nextStatus)}.`)
  }
}

// Ações de Status em Usuários (Dono ou Barbeiro)
async function updateUserStatus(user: ProfileRow, nextStatus: AccessStatus) {
  let reason: string | null = null
  if (nextStatus === 'blocked_temp' || nextStatus === 'blocked_permanent') {
    const promptText =
      nextStatus === 'blocked_temp'
        ? 'Motivo do bloqueio temporário (opcional, ex.: Férias / Pausa):'
        : 'Motivo do bloqueio definitivo (opcional, ex.: Desligamento):'
    const input = window.prompt(promptText, user.block_reason || '')
    if (input === null) return
    reason = input.trim() || null
  }

  const supabase = useSupabase()
  const { error } = await supabase
    .from('profiles')
    .update({ access_status: nextStatus, block_reason: reason })
    .eq('id', user.id)

  if (!error) {
    user.access_status = nextStatus
    user.block_reason = reason

    // Se for barbeiro, sincroniza o status do vínculo da unidade também
    if (user.role === 'barber') {
      await supabase
        .from('barbershop_barbers')
        .update({ access_status: nextStatus, block_reason: reason })
        .eq('barber_id', user.id)
      barberLinks.value
        .filter((l) => l.barber_id === user.id)
        .forEach((l) => {
          l.access_status = nextStatus
          l.block_reason = reason
        })
    }

    notify(`${user.full_name}: ${statusLabel(nextStatus)}.`)
  }
}

// Adicionar nova unidade para dono já existente
async function handleCreateExtraShop() {
  if (!newShopForm.owner_id || !newShopForm.name.trim() || savingShop.value) return
  savingShop.value = true
  try {
    const supabase = useSupabase()
    const cleanSlug = slugify(newShopForm.slug || newShopForm.name)
    const { data, error } = await supabase
      .from('barbershops')
      .insert({
        owner_id: newShopForm.owner_id,
        name: newShopForm.name.trim(),
        slug: cleanSlug || `barbearia-${Date.now()}`,
        city: newShopForm.city.trim(),
        address: newShopForm.address.trim(),
        phone_whatsapp: newShopForm.phone_whatsapp.trim(),
        email: newShopForm.email.trim() || null,
        access_status: 'active',
      })
      .select('*')
      .single()

    if (error) {
      notify(`Erro ao cadastrar unidade: ${error.message}`)
      return
    }
    if (data) shops.value.unshift(data)
    showAddShopForm.value = false
    Object.assign(newShopForm, { owner_id: '', name: '', slug: '', city: '', address: '', phone_whatsapp: '', email: '' })
    notify('Nova unidade cadastrada e ativada!')
  } finally {
    savingShop.value = false
  }
}

// Criar novo usuário de login via Nitro API
async function handleCreateAccount() {
  if (creatingAccount.value) return
  creatingAccount.value = true
  createError.value = ''
  createSuccess.value = ''

  try {
    const supabase = useSupabase()
    const { data: sess } = await supabase.auth.getSession()
    const token = sess.session?.access_token
    if (!token) {
      createError.value = 'Sessão expirada. Faça login novamente.'
      return
    }

    const payload: Record<string, unknown> = {
      role: accountForm.role,
      full_name: accountForm.full_name,
      email: accountForm.email,
      password: accountForm.password,
      phone: accountForm.phone,
    }

    if (accountForm.role === 'owner' && accountForm.shop_name.trim()) {
      payload.barbershop = {
        name: accountForm.shop_name,
        slug: accountForm.shop_slug || slugify(accountForm.shop_name),
        city: accountForm.shop_city,
        address: accountForm.shop_address,
        phone_whatsapp: accountForm.shop_whatsapp || accountForm.phone,
      }
    }

    if (accountForm.role === 'barber') {
      payload.barbershop_id = accountForm.barbershop_id
      payload.specialty = accountForm.specialty
    }

    const res = await $fetch<{ profile: ProfileRow; barbershop?: BarbershopRow | null }>('/api/console/create-account', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: payload,
    })

    if (activeRequestIdForCreation.value) {
      await supabase
        .from('access_requests')
        .update({ status: 'approved' })
        .eq('id', activeRequestIdForCreation.value)
      activeRequestIdForCreation.value = null
    }

    createSuccess.value = `Acesso criado (${res.profile.identification_code}) para ${res.profile.full_name}!`
    Object.assign(accountForm, {
      full_name: '',
      email: '',
      password: '',
      phone: '',
      specialty: '',
      shop_name: '',
      shop_slug: '',
      shop_city: '',
      shop_address: '',
      shop_whatsapp: '',
    })
    await fetchAll()
  } catch (err: unknown) {
    const msg =
      (err as { data?: { statusMessage?: string }; statusMessage?: string })?.data?.statusMessage ||
      (err as { statusMessage?: string })?.statusMessage ||
      'Erro ao criar conta.'
    createError.value = msg
  } finally {
    creatingAccount.value = false
  }
}

async function copyShopLink(slug: string) {
  if (!navigator?.clipboard) return
  await navigator.clipboard.writeText(`${window.location.origin}/b/${slug}`)
  copiedSlug.value = slug
  setTimeout(() => {
    copiedSlug.value = ''
  }, 1800)
}

function waDirectUrl(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '')
  const withCountry = digits.startsWith('55') ? digits : `55${digits}`
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}`
}
</script>

<template>
  <div v-if="authorized" class="console-root">
    <header class="console-header">
      <div class="container-page header-row">
        <div class="brand-area">
          <img src="/imagens/logo-agenda.png" alt="Logo" class="brand-logo" />
          <div>
            <strong>Console Administrativo</strong>
            <small>{{ profile?.full_name }} · {{ profile?.identification_code }}</small>
          </div>
        </div>

        <div class="header-actions">
          <button type="button" class="icon-btn" :disabled="loadingData" @click="fetchAll">
            <RefreshCw :size="15" :class="{ spin: loadingData }" />
            <span>Atualizar</span>
          </button>
          <button type="button" class="icon-btn danger" @click="signOut">
            <LogOut :size="15" />
            <span>Sair</span>
          </button>
        </div>
      </div>
    </header>

    <main class="container-page console-main">
      <div v-if="toastMsg" class="toast-bar">
        <CheckCircle2 :size="15" />
        <span>{{ toastMsg }}</span>
      </div>

      <!-- Cards de resumo -->
      <section class="stats-grid">
        <div class="stat-card">
          <span class="stat-label"><Inbox :size="14" /> Solicitações Pendentes</span>
          <strong class="stat-num gold">{{ pendingRequestsCount }}</strong>
        </div>
        <div class="stat-card">
          <span class="stat-label"><Store :size="14" /> Barbearias Ativas</span>
          <strong class="stat-num">{{ activeShopsCount }} <small>/ {{ shops.length }}</small></strong>
        </div>
        <div class="stat-card">
          <span class="stat-label"><Users :size="14" /> Usuários Ativos</span>
          <strong class="stat-num">{{ activeUsersCount }} <small>/ {{ profiles.length }}</small></strong>
        </div>
        <div class="stat-card">
          <span class="stat-label"><ShieldBan :size="14" /> Bloqueios Atuais</span>
          <strong class="stat-num warn">{{ blockedCount }}</strong>
        </div>
      </section>

      <!-- Navegação entre abas -->
      <nav class="console-tabs" role="tablist">
        <button type="button" :class="{ active: activeTab === 'requests' }" @click="activeTab = 'requests'">
          <Inbox :size="15" />
          <span>Solicitações ({{ pendingRequestsCount }})</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'shops' }" @click="activeTab = 'shops'">
          <Building2 :size="15" />
          <span>Barbearias ({{ shops.length }})</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'users' }" @click="activeTab = 'users'">
          <Users :size="15" />
          <span>Donos &amp; Barbeiros ({{ profiles.length }})</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'create' }" @click="activeTab = 'create'">
          <UserPlus :size="15" />
          <span>Novo Acesso</span>
        </button>
      </nav>

      <!-- ABA 1: SOLICITAÇÕES -->
      <section v-if="activeTab === 'requests'" class="panel-box">
        <div class="toolbar">
          <h2>Solicitações da Página Inicial</h2>
          <div class="filter-pills">
            <button type="button" :class="{ active: requestFilter === 'pending' }" @click="requestFilter = 'pending'">Pendentes</button>
            <button type="button" :class="{ active: requestFilter === 'approved' }" @click="requestFilter = 'approved'">Aprovadas</button>
            <button type="button" :class="{ active: requestFilter === 'rejected' }" @click="requestFilter = 'rejected'">Rejeitadas</button>
            <button type="button" :class="{ active: requestFilter === 'all' }" @click="requestFilter = 'all'">Todas</button>
          </div>
        </div>

        <div v-if="filteredRequests.length === 0" class="empty-state">
          Nenhuma solicitação encontrada neste filtro.
        </div>

        <div v-else class="cards-stack">
          <article v-for="req in filteredRequests" :key="req.id" class="row-card">
            <div class="row-top">
              <div>
                <span class="code-tag">{{ req.protocol_code }}</span>
                <h3>{{ req.barbershop_name }}</h3>
                <p class="row-sub">
                  Dono: <strong>{{ req.owner_name }}</strong> · {{ req.email }} · {{ req.phone }}
                </p>
                <p class="row-sub">Endereço: {{ req.address }}</p>
              </div>
              <span class="status-pill" :class="req.status">{{ req.status }}</span>
            </div>

            <div v-if="parseRequestedBarbers(req.requested_barbers).length > 0" class="barber-chips">
              <span class="chips-label">Barbeiros informados:</span>
              <span
                v-for="(b, idx) in parseRequestedBarbers(req.requested_barbers)"
                :key="idx"
                class="chip"
              >
                {{ b.name }}{{ b.contact ? ` · ${b.contact}` : '' }}
              </span>
            </div>

            <div class="row-actions">
              <button type="button" class="act-btn gold" @click="prefillFromRequest(req)">
                <UserPlus :size="14" />
                <span>Criar Acesso com estes dados</span>
              </button>
              <a
                :href="waDirectUrl(req.phone, `Olá ${req.owner_name}, recebemos sua solicitação ${req.protocol_code} para a ${req.barbershop_name}!`)"
                target="_blank"
                rel="noopener noreferrer"
                class="act-btn"
              >
                <MessageCircle :size="14" />
                <span>WhatsApp</span>
              </a>
              <button
                v-if="req.status !== 'approved'"
                type="button"
                class="act-btn ok"
                @click="setRequestStatus(req, 'approved')"
              >
                <CheckCircle2 :size="14" />
                <span>Marcar Aprovada</span>
              </button>
              <button
                v-if="req.status !== 'rejected'"
                type="button"
                class="act-btn danger"
                @click="setRequestStatus(req, 'rejected')"
              >
                <ShieldBan :size="14" />
                <span>Rejeitar</span>
              </button>
            </div>
          </article>
        </div>
      </section>

      <!-- ABA 2: BARBEARIAS -->
      <section v-else-if="activeTab === 'shops'" class="panel-box">
        <div class="toolbar">
          <div class="search-wrap">
            <Search :size="15" />
            <input v-model="shopSearch" type="text" placeholder="Buscar barbearia, cidade, dono ou BRB-..." />
          </div>
          <div class="toolbar-right">
            <select v-model="shopStatusFilter" class="select-input">
              <option value="all">Todos os status</option>
              <option value="active">Ativas</option>
              <option value="pending">Pendentes</option>
              <option value="blocked_temp">Bloqueio Temporário</option>
              <option value="blocked_permanent">Bloqueio Definitivo</option>
            </select>
            <button type="button" class="pill-primary sm" @click="showAddShopForm = !showAddShopForm">
              <Plus :size="15" />
              <span>Nova Unidade</span>
            </button>
          </div>
        </div>

        <form v-if="showAddShopForm" class="inline-form" @submit.prevent="handleCreateExtraShop">
          <h4>Cadastrar nova unidade para um dono existente</h4>
          <div class="inline-grid">
            <select v-model="newShopForm.owner_id" required>
              <option value="" disabled>Selecione o dono...</option>
              <option v-for="o in ownersList" :key="o.id" :value="o.id">
                {{ o.full_name }} ({{ o.identification_code }})
              </option>
            </select>
            <input v-model="newShopForm.name" type="text" required placeholder="Nome da barbearia" @input="newShopForm.slug = slugify(newShopForm.name)" />
            <input v-model="newShopForm.slug" type="text" required placeholder="slug-url (ex.: barbearia-centro)" />
            <input v-model="newShopForm.city" type="text" required placeholder="Cidade / Estado" />
            <input v-model="newShopForm.address" type="text" required placeholder="Endereço completo" />
            <input v-model="newShopForm.phone_whatsapp" type="text" required placeholder="WhatsApp da unidade" />
          </div>
          <div class="row-actions">
            <button type="submit" class="pill-primary sm" :disabled="savingShop">Salvar unidade</button>
            <button type="button" class="act-btn" @click="showAddShopForm = false">Cancelar</button>
          </div>
        </form>

        <div v-if="filteredShops.length === 0" class="empty-state">
          Nenhuma barbearia cadastrada ainda. Crie o primeiro acesso na aba "Novo Acesso".
        </div>

        <div v-else class="cards-stack">
          <article v-for="shop in filteredShops" :key="shop.id" class="row-card">
            <div class="row-top">
              <div>
                <span class="code-tag">{{ shop.identification_code }}</span>
                <h3>{{ shop.name }}</h3>
                <p class="row-sub">
                  Dono: <strong>{{ ownerNameById(shop.owner_id) }}</strong> · {{ shop.city }} · {{ shop.address }}
                </p>
                <p class="row-sub">
                  Link do cliente: <code>/b/{{ shop.slug }}</code> · WhatsApp: {{ shop.phone_whatsapp }}
                </p>
                <p v-if="shop.block_reason" class="reason-note">Motivo: {{ shop.block_reason }}</p>
              </div>
              <span class="status-pill" :class="shop.access_status">{{ statusLabel(shop.access_status) }}</span>
            </div>

            <div class="row-actions">
              <button type="button" class="act-btn" @click="copyShopLink(shop.slug)">
                <Copy :size="14" />
                <span>{{ copiedSlug === shop.slug ? 'Link copiado!' : 'Copiar link /b/' + shop.slug }}</span>
              </button>
              <button
                v-if="shop.access_status !== 'active'"
                type="button"
                class="act-btn ok"
                @click="updateShopStatus(shop, 'active')"
              >
                <CheckCircle2 :size="14" />
                <span>Ativar</span>
              </button>
              <button
                v-if="shop.access_status !== 'blocked_temp'"
                type="button"
                class="act-btn warn"
                @click="updateShopStatus(shop, 'blocked_temp')"
              >
                <PauseCircle :size="14" />
                <span>Bloqueio Temporário</span>
              </button>
              <button
                v-if="shop.access_status !== 'blocked_permanent'"
                type="button"
                class="act-btn danger"
                @click="updateShopStatus(shop, 'blocked_permanent')"
              >
                <ShieldBan :size="14" />
                <span>Bloqueio Definitivo</span>
              </button>
            </div>
          </article>
        </div>
      </section>

      <!-- ABA 3: DONOS & BARBEIROS -->
      <section v-else-if="activeTab === 'users'" class="panel-box">
        <div class="toolbar">
          <div class="search-wrap">
            <Search :size="15" />
            <input v-model="userSearch" type="text" placeholder="Buscar por nome, e-mail ou USR-..." />
          </div>
          <div class="toolbar-right">
            <select v-model="userRoleFilter" class="select-input">
              <option value="all">Donos e Barbeiros</option>
              <option value="owner">Somente Donos</option>
              <option value="barber">Somente Barbeiros</option>
            </select>
            <select v-model="userStatusFilter" class="select-input">
              <option value="all">Todos os status</option>
              <option value="active">Ativos</option>
              <option value="pending">Pendentes</option>
              <option value="blocked_temp">Bloqueio Temporário</option>
              <option value="blocked_permanent">Bloqueio Definitivo</option>
            </select>
          </div>
        </div>

        <div v-if="filteredUsers.length === 0" class="empty-state">
          Nenhum dono ou barbeiro cadastrado ainda.
        </div>

        <div v-else class="cards-stack">
          <article v-for="u in filteredUsers" :key="u.id" class="row-card">
            <div class="row-top">
              <div>
                <div class="tags-inline">
                  <span class="code-tag">{{ u.identification_code }}</span>
                  <span class="role-badge" :class="u.role">{{ u.role === 'owner' ? 'Dono' : 'Barbeiro' }}</span>
                </div>
                <h3>{{ u.full_name }}</h3>
                <p class="row-sub">{{ u.email }}{{ u.phone ? ` · ${u.phone}` : '' }}</p>

                <p v-if="u.role === 'owner'" class="row-sub">
                  Unidades:
                  <strong>
                    {{ shopsForOwner(u.id).map((s) => `${s.name} (${s.city})`).join(', ') || 'Nenhuma vinculada' }}
                  </strong>
                </p>
                <p v-else class="row-sub">
                  Barbearia vinculada:
                  <strong>
                    {{
                      linksForBarber(u.id)
                        .map((l) => shopById(l.barbershop_id)?.name || l.barbershop_id)
                        .join(', ') || 'Sem vínculo'
                    }}
                  </strong>
                </p>

                <p v-if="u.block_reason" class="reason-note">Motivo: {{ u.block_reason }}</p>
              </div>
              <span class="status-pill" :class="u.access_status">{{ statusLabel(u.access_status) }}</span>
            </div>

            <div class="row-actions">
              <button
                v-if="u.access_status !== 'active'"
                type="button"
                class="act-btn ok"
                @click="updateUserStatus(u, 'active')"
              >
                <CheckCircle2 :size="14" />
                <span>Liberar Acesso</span>
              </button>
              <button
                v-if="u.access_status !== 'blocked_temp'"
                type="button"
                class="act-btn warn"
                @click="updateUserStatus(u, 'blocked_temp')"
              >
                <PauseCircle :size="14" />
                <span>Bloqueio Temp. (Férias/Pausa)</span>
              </button>
              <button
                v-if="u.access_status !== 'blocked_permanent'"
                type="button"
                class="act-btn danger"
                @click="updateUserStatus(u, 'blocked_permanent')"
              >
                <ShieldBan :size="14" />
                <span>Bloqueio Definitivo</span>
              </button>
            </div>
          </article>
        </div>
      </section>

      <!-- ABA 4: CRIAR NOVO ACESSO (DONO + BARBEARIA OU BARBEIRO) -->
      <section v-else class="panel-box">
        <div class="toolbar">
          <h2>Criar Novo Acesso (Login e Senha)</h2>
        </div>

        <form class="create-form" @submit.prevent="handleCreateAccount">
          <div class="role-toggle">
            <button type="button" :class="{ active: accountForm.role === 'owner' }" @click="accountForm.role = 'owner'">
              Novo Dono + Barbearia
            </button>
            <button type="button" :class="{ active: accountForm.role === 'barber' }" @click="accountForm.role = 'barber'">
              Novo Barbeiro (vinculado a uma loja)
            </button>
          </div>

          <div class="inline-grid">
            <label class="field">
              <span>Nome completo *</span>
              <input v-model="accountForm.full_name" type="text" required placeholder="Ex.: Roberto Alves" />
            </label>
            <label class="field">
              <span>Telefone / WhatsApp</span>
              <input v-model="accountForm.phone" type="tel" placeholder="(19) 99999-9999" />
            </label>
            <label class="field">
              <span>E-mail de login *</span>
              <input v-model="accountForm.email" type="email" required placeholder="dono@barbearia.com" />
            </label>
            <label class="field">
              <span>Senha inicial (mín. 6 caracteres) *</span>
              <input v-model="accountForm.password" type="text" minlength="6" required placeholder="Defina a senha inicial" />
            </label>
          </div>

          <!-- Campos da Barbearia se for Dono -->
          <div v-if="accountForm.role === 'owner'" class="sub-block">
            <h4>Dados da primeira barbearia deste dono</h4>
            <div class="inline-grid">
              <label class="field">
                <span>Nome da barbearia *</span>
                <input
                  v-model="accountForm.shop_name"
                  type="text"
                  required
                  placeholder="Ex.: Barbearia Imperial"
                  @input="accountForm.shop_slug = slugify(accountForm.shop_name)"
                />
              </label>
              <label class="field">
                <span>Slug do link (/b/...) *</span>
                <input v-model="accountForm.shop_slug" type="text" required placeholder="barbearia-imperial" />
              </label>
              <label class="field">
                <span>Cidade / Estado *</span>
                <input v-model="accountForm.shop_city" type="text" required placeholder="Campinas/SP" />
              </label>
              <label class="field">
                <span>WhatsApp da barbearia *</span>
                <input v-model="accountForm.shop_whatsapp" type="text" required placeholder="(19) 99999-9999" />
              </label>
              <label class="field full">
                <span>Endereço completo *</span>
                <input v-model="accountForm.shop_address" type="text" required placeholder="Av. Brasil, 450 - Centro" />
              </label>
            </div>
          </div>

          <!-- Campos de vínculo se for Barbeiro -->
          <div v-else class="sub-block">
            <h4>Barbearia onde este barbeiro trabalha</h4>
            <div class="inline-grid">
              <label class="field">
                <span>Selecione a barbearia *</span>
                <select v-model="accountForm.barbershop_id" required>
                  <option value="" disabled>Escolha a unidade...</option>
                  <option v-for="s in shops" :key="s.id" :value="s.id">
                    {{ s.name }} — {{ s.city }} ({{ s.identification_code }})
                  </option>
                </select>
              </label>
              <label class="field">
                <span>Especialidade (opcional)</span>
                <input v-model="accountForm.specialty" type="text" placeholder="Ex.: Degradê e Navalha" />
              </label>
            </div>
          </div>

          <p v-if="createError" class="msg-err">{{ createError }}</p>
          <p v-if="createSuccess" class="msg-ok">{{ createSuccess }}</p>

          <div>
            <button type="submit" class="pill-primary" :disabled="creatingAccount">
              <Loader2 v-if="creatingAccount" :size="16" class="spin" />
              <span>{{ creatingAccount ? 'Criando acesso...' : 'Criar e Liberar Acesso' }}</span>
            </button>
          </div>
        </form>
      </section>
    </main>
  </div>
</template>

<style scoped>
.console-root {
  min-height: 100vh;
  background: #060608;
  color: var(--ink);
}

.console-header {
  border-bottom: 1px solid var(--line);
  background: #09090c;
  padding: 1rem 0;
}

.header-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.brand-area {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.brand-logo {
  width: 32px;
  height: 32px;
  object-fit: contain;
}

.brand-area strong {
  display: block;
  font-size: 0.95rem;
}

.brand-area small {
  font-size: 0.75rem;
  color: var(--gold-light);
}

.header-actions {
  display: flex;
  gap: 0.6rem;
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.5rem 0.9rem;
  border-radius: 999px;
  border: 1px solid var(--line-strong);
  background: transparent;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.icon-btn.danger:hover {
  border-color: rgba(226, 114, 114, 0.5);
  color: #f39a9a;
}

.console-main {
  padding-top: 2rem;
  padding-bottom: 4rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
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

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.9rem;
}

@media (min-width: 820px) {
  .stats-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}

.stat-card {
  padding: 1.15rem 1.25rem;
  border-radius: 14px;
  background: #0d0d11;
  border: 1px solid var(--line);
}

.stat-label {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.74rem;
  color: var(--ink-muted);
  margin-bottom: 0.45rem;
}

.stat-num {
  display: block;
  font-size: 1.55rem;
  font-weight: 800;
}

.stat-num small {
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--ink-muted);
}

.stat-num.gold {
  color: var(--gold-light);
}

.stat-num.warn {
  color: #f2a2a2;
}

.console-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.console-tabs button {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.65rem 1.1rem;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: #0d0d11;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.console-tabs button.active {
  border-color: var(--gold);
  background: rgba(212, 173, 85, 0.14);
  color: var(--gold-light);
}

.panel-box {
  padding: 1.5rem;
  border-radius: 16px;
  background: #0c0c10;
  border: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
}

.toolbar h2 {
  margin: 0;
  font-size: 1.12rem;
}

.toolbar-right {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  align-items: center;
}

.search-wrap {
  flex: 1;
  min-width: 0;
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.62rem 0.9rem;
  border-radius: 10px;
  background: #050507;
  border: 1px solid var(--line-strong);
  color: var(--ink-muted);
}

.search-wrap input {
  flex: 1;
  border: 0;
  background: transparent;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.85rem;
  outline: none;
}

.select-input {
  padding: 0.6rem 0.85rem;
  border-radius: 10px;
  border: 1px solid var(--line-strong);
  background: #050507;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.82rem;
}

.filter-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.filter-pills button {
  padding: 0.42rem 0.8rem;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
}

.filter-pills button.active {
  border-color: var(--gold);
  color: var(--gold-light);
  background: rgba(212, 173, 85, 0.12);
}

.cards-stack {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.row-card {
  padding: 1.15rem 1.25rem;
  border-radius: 12px;
  background: #070709;
  border: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.row-top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
}

.tags-inline {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin-bottom: 0.2rem;
}

.code-tag {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--gold-light);
}

.role-badge {
  padding: 0.14rem 0.5rem;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.08);
}

.role-badge.owner {
  color: var(--gold-light);
  background: rgba(212, 173, 85, 0.15);
}

.row-card h3 {
  margin: 0.15rem 0 0.3rem;
  font-size: 1rem;
}

.row-sub {
  margin: 0.18rem 0 0;
  font-size: 0.82rem;
  color: var(--ink-muted);
}

.row-sub code {
  color: var(--gold-light);
}

.reason-note {
  margin: 0.4rem 0 0;
  font-size: 0.78rem;
  color: #f0b96b;
}

.status-pill {
  padding: 0.28rem 0.7rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  border: 1px solid var(--line);
  text-transform: capitalize;
}

.status-pill.active,
.status-pill.approved {
  color: #5ee0a4;
  border-color: rgba(82, 209, 152, 0.38);
  background: rgba(82, 209, 152, 0.1);
}

.status-pill.pending,
.status-pill.blocked_temp {
  color: #f0c26b;
  border-color: rgba(240, 194, 107, 0.38);
  background: rgba(240, 194, 107, 0.1);
}

.status-pill.blocked_permanent,
.status-pill.rejected {
  color: #f39595;
  border-color: rgba(243, 149, 149, 0.38);
  background: rgba(243, 149, 149, 0.1);
}

.barber-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.chips-label {
  font-size: 0.75rem;
  color: var(--ink-muted);
}

.chip {
  padding: 0.24rem 0.62rem;
  border-radius: 999px;
  background: rgba(212, 173, 85, 0.1);
  border: 1px solid rgba(212, 173, 85, 0.28);
  font-size: 0.75rem;
  color: var(--gold-light);
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.act-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  padding: 0.45rem 0.85rem;
  border-radius: 8px;
  border: 1px solid var(--line-strong);
  background: transparent;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}

.act-btn.gold {
  border-color: rgba(212, 173, 85, 0.5);
  background: rgba(212, 173, 85, 0.14);
  color: var(--gold-light);
}

.act-btn.ok {
  border-color: rgba(82, 209, 152, 0.4);
  color: #5ee0a4;
}

.act-btn.warn {
  border-color: rgba(240, 194, 107, 0.4);
  color: #f0c26b;
}

.act-btn.danger {
  border-color: rgba(243, 149, 149, 0.4);
  color: #f39595;
}

.pill-primary.sm {
  padding: 0.55rem 1rem;
  font-size: 0.8rem;
}

.empty-state {
  padding: 2.25rem;
  text-align: center;
  color: var(--ink-muted);
  font-size: 0.88rem;
  border: 1px dashed var(--line);
  border-radius: 12px;
}

.inline-form,
.create-form {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.inline-form {
  padding: 1.2rem;
  border-radius: 12px;
  background: #070709;
  border: 1px solid var(--line-gold);
}

.inline-form h4,
.sub-block h4 {
  margin: 0 0 0.75rem;
  font-size: 0.9rem;
  color: var(--gold-light);
}

.role-toggle {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.5rem;
  max-width: 520px;
}

@media (min-width: 540px) {
  .role-toggle {
    grid-template-columns: 1fr 1fr;
  }
}

.role-toggle button {
  padding: 0.65rem 1rem;
  border-radius: 10px;
  border: 1px solid var(--line-strong);
  background: #070709;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.role-toggle button.active {
  border-color: var(--gold);
  background: rgba(212, 173, 85, 0.14);
  color: var(--gold-light);
}

.inline-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.85rem;
}

@media (min-width: 680px) {
  .inline-grid {
    grid-template-columns: 1fr 1fr;
  }
  .field.full {
    grid-column: span 2;
  }
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.field span {
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.inline-grid input,
.inline-grid select {
  width: 100%;
  padding: 0.72rem 0.85rem;
  border-radius: 9px;
  border: 1px solid var(--line-strong);
  background: #040406;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.86rem;
  outline: none;
}

.inline-grid input:focus,
.inline-grid select:focus {
  border-color: var(--gold);
}

.sub-block {
  padding: 1.1rem;
  border-radius: 12px;
  background: #070709;
  border: 1px solid var(--line);
}

.msg-err {
  margin: 0;
  padding: 0.75rem 0.9rem;
  border-radius: 10px;
  background: rgba(226, 114, 114, 0.12);
  border: 1px solid rgba(226, 114, 114, 0.4);
  color: #f6b0b0;
  font-size: 0.84rem;
}

.msg-ok {
  margin: 0;
  padding: 0.75rem 0.9rem;
  border-radius: 10px;
  background: rgba(82, 209, 152, 0.12);
  border: 1px solid rgba(82, 209, 152, 0.4);
  color: #8ceec0;
  font-size: 0.84rem;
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
