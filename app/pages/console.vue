<script setup lang="ts">
import {
  Building2,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Dices,
  Eye,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  MessageCircle,
  PauseCircle,
  Plus,
  Save,
  Search,
  Settings,
  ShieldBan,
  Store,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-vue-next'
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import MasterSettingsSection from '~/components/console/MasterSettingsSection.vue'
import OverviewSection from '~/components/console/OverviewSection.vue'
import ShopInspectorModal from '~/components/console/ShopInspectorModal.vue'
import { useActionDialog } from '~/composables/useActionDialog'
import { useAuth } from '~/composables/useAuth'
import { usePublicUrl } from '~/composables/usePublicUrl'
import { useSupabase } from '~/composables/useSupabase'
import type { Database } from '~/types/database.types'

type AccessStatus = Database['public']['Enums']['access_status']
type RequestRow = Database['public']['Tables']['access_requests']['Row']
type ProfileRow = Database['public']['Tables']['profiles']['Row']
type BarbershopRow = Database['public']['Tables']['barbershops']['Row']
type BarberLinkRow = Database['public']['Tables']['barbershop_barbers']['Row']
type ServiceRow = Database['public']['Tables']['services']['Row']
type ClientRow = Database['public']['Tables']['clients']['Row']
type AppointmentRow = Database['public']['Tables']['appointments']['Row']
type CashRow = Database['public']['Tables']['cash_transactions']['Row']
type PlatformSettingsRow = Database['public']['Tables']['platform_settings']['Row']

type ConsoleTab = 'overview' | 'requests' | 'shops' | 'users' | 'create' | 'settings'

interface BatchBarberDraft {
  id: number
  include: boolean
  full_name: string
  email: string
  phone: string
  password: string
  specialty: string
}

interface CreatedCredential {
  role: 'owner' | 'barber'
  full_name: string
  email: string
  password: string
  existingLogin?: boolean
  phone: string | null
  identification_code: string
}

interface FailedBarber {
  full_name: string
  email: string
  reason: string
}

interface CreatedSummary {
  barbershop: BarbershopRow | null
  mainCredential: CreatedCredential
  createdBarbers: CreatedCredential[]
  failedBarbers: FailedBarber[]
}

const PASS_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const PASS_DIGITS = '23456789'
const DAY_NAMES = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function generatePassword(prefix = 'BRB'): string {
  const randomIdx = (max: number) => {
    if (import.meta.client && window.crypto?.getRandomValues) {
      const arr = new Uint32Array(1)
      window.crypto.getRandomValues(arr)
      return (arr[0] ?? 0) % max
    }
    return Math.floor(Math.random() * max)
  }
  const digits = Array.from({ length: 4 }, () => PASS_DIGITS[randomIdx(PASS_DIGITS.length)]).join('')
  const tail =
    PASS_LETTERS[randomIdx(PASS_LETTERS.length)] +
    PASS_DIGITS[randomIdx(PASS_DIGITS.length)] +
    PASS_LETTERS[randomIdx(PASS_LETTERS.length)]
  return `${prefix}-${digits}-${tail}`
}

const { profile, resolveSessionContext, signOut } = useAuth()
const { getBaseUrl } = usePublicUrl()

const authorized = ref(false)
const initialLoading = ref(true)
const activeTab = ref<ConsoleTab>('overview')

// Dados globais da plataforma
const requests = ref<RequestRow[]>([])
const shops = ref<BarbershopRow[]>([])
const profiles = ref<ProfileRow[]>([])
const barberLinks = ref<BarberLinkRow[]>([])
const services = ref<ServiceRow[]>([])
const clients = ref<ClientRow[]>([])
const appointments = ref<AppointmentRow[]>([])
const cashTransactions = ref<CashRow[]>([])
const platformSettings = ref<PlatformSettingsRow | null>(null)

const ownerPassPrefix = computed(() => platformSettings.value?.owner_password_prefix || 'BRB')
const barberPassPrefix = computed(() => platformSettings.value?.barber_password_prefix || 'BAR')

// Filtros
const requestSearch = ref('')
const requestFilter = ref<'all' | 'pending' | 'approved' | 'rejected'>('pending')
const shopSearch = ref('')
const shopStatusFilter = ref<'all' | AccessStatus>('all')
const shopCityFilter = ref<string>('all')
const userSearch = ref('')
const userRoleFilter = ref<'all' | 'owner' | 'barber'>('all')
const userStatusFilter = ref<'all' | AccessStatus>('all')
const userShopFilter = ref<string>('all')

// Anotações privadas por solicitação
const requestNotesDraft = reactive<Record<string, string>>({})
const savingNoteId = ref<string | null>(null)

// Raio-X da Barbearia
const inspectedShopId = ref<string | null>(null)
const inspectedShop = computed(() => shops.value.find((s) => s.id === inspectedShopId.value) ?? null)

const toastMsg = ref('')
const copiedSlug = ref('')
const copiedCredentials = ref(false)
const copiedResetMsg = ref(false)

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

// Formulário de novo login (Dono novo + Barbearia | Nova Unidade de dono existente | Barbeiro avulso)
type CreateAccountMode = 'new_owner' | 'existing_owner' | 'barber'
const createMode = ref<CreateAccountMode>('new_owner')
const creatingAccount = ref(false)
const createError = ref('')
const createdSummary = ref<CreatedSummary | null>(null)
const activeRequestIdForCreation = ref<string | null>(null)
const activeRequestProtocol = ref<string | null>(null)
let nextDraftBarberId = 1

const accountForm = reactive({
  role: 'owner' as 'owner' | 'barber',
  existing_owner_id: '',
  full_name: '',
  email: '',
  password: generatePassword('BRB'),
  phone: '',
  barbershop_id: '',
  specialty: '',
  shop_name: '',
  shop_slug: '',
  shop_city: '',
  shop_address: '',
  shop_whatsapp: '',
  barbers: [] as BatchBarberDraft[],
})

// Modal de troca de senha
const resetModalUser = ref<ProfileRow | null>(null)
const resetNewPassword = ref('')
const resettingPassword = ref(false)
const resetError = ref('')
const resetConfirmedPassword = ref('')

// Controle de sincronização automática silenciosa
let syncInterval: ReturnType<typeof setInterval> | null = null
let realtimeChannel: ReturnType<ReturnType<typeof useSupabase>['channel']> | null = null
let isFetching = false

function notify(msg: string) {
  toastMsg.value = msg
  setTimeout(() => {
    if (toastMsg.value === msg) toastMsg.value = ''
  }, 4000)
}

function slugify(val: string): string {
  return val
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase() || 'U'
}

const DAY_ORDER_MON_SUN = [1, 2, 3, 4, 5, 6, 0]

function formatWorkDays(days: number[]): string {
  if (!days || days.length === 0) return 'Sem dias'
  return DAY_ORDER_MON_SUN
    .filter((d) => days.includes(d))
    .map((d) => DAY_NAMES[d] ?? '')
    .filter(Boolean)
    .join(', ')
}

function requestStatusLabel(status: string): string {
  if (status === 'approved') return 'Aprovada'
  if (status === 'rejected') return 'Rejeitada'
  return 'Pendente'
}

function statusLabel(status: AccessStatus): string {
  if (status === 'active') return 'Ativo'
  if (status === 'pending') return 'Pendente'
  if (status === 'blocked_temp') return 'Bloqueio Temp.'
  return 'Bloqueio Def.'
}

function parseRequestedBarbers(raw: unknown): Array<{ name?: string; contact?: string; phone?: string; specialty?: string }> {
  if (Array.isArray(raw)) return raw as Array<{ name?: string; contact?: string; phone?: string; specialty?: string }>
  return []
}

function switchCreateMode(mode: CreateAccountMode) {
  createMode.value = mode
  accountForm.role = mode === 'barber' ? 'barber' : 'owner'
  if (mode !== 'existing_owner') {
    accountForm.existing_owner_id = ''
  }
  accountForm.password = generatePassword(mode === 'barber' ? barberPassPrefix.value : ownerPassPrefix.value)
  createError.value = ''
}

function buildSmartSlug(name: string, city: string): string {
  const base = slugify(name)
  if (!base) return ''
  const existingSlugs = new Set(shops.value.map((s) => s.slug.toLowerCase()))
  if (!existingSlugs.has(base)) return base
  const citySlug = slugify(city)
  if (citySlug) {
    const withCity = `${base}-${citySlug}`
    if (!existingSlugs.has(withCity)) return withCity
  }
  let idx = 2
  while (existingSlugs.has(`${base}-${idx}`)) idx++
  return `${base}-${idx}`
}

function refreshAccountSlug() {
  accountForm.shop_slug = buildSmartSlug(accountForm.shop_name, accountForm.shop_city)
}

function pickSuggestedShopName(name: string, ownerId?: string) {
  accountForm.shop_name = name
  if (ownerId && createMode.value !== 'existing_owner') {
    createMode.value = 'existing_owner'
    accountForm.role = 'owner'
    accountForm.existing_owner_id = ownerId
  }
  refreshAccountSlug()
}

function linkToExistingOwner(owner: ProfileRow, suggestedShopName?: string) {
  createMode.value = 'existing_owner'
  accountForm.role = 'owner'
  accountForm.existing_owner_id = owner.id
  if (!accountForm.shop_whatsapp && owner.phone) {
    accountForm.shop_whatsapp = owner.phone
  }
  if (suggestedShopName && !accountForm.shop_name.trim()) {
    accountForm.shop_name = suggestedShopName
  }
  refreshAccountSlug()
}

function addDraftBarber() {
  accountForm.barbers.push({
    id: nextDraftBarberId++,
    include: true,
    full_name: '',
    email: '',
    phone: '',
    password: generatePassword(barberPassPrefix.value),
    specialty: '',
  })
}

function removeDraftBarber(id: number) {
  accountForm.barbers = accountForm.barbers.filter((b) => b.id !== id)
}

function regenerateMainPassword() {
  accountForm.password = generatePassword(accountForm.role === 'owner' ? ownerPassPrefix.value : barberPassPrefix.value)
}

function regenerateBarberPassword(barber: BatchBarberDraft) {
  barber.password = generatePassword(barberPassPrefix.value)
}

async function fetchAll(silent = false) {
  if (isFetching) return
  isFetching = true
  if (!silent) initialLoading.value = true
  try {
    const supabase = useSupabase()
    const [reqRes, shopRes, profRes, linkRes, srvRes, cliRes, apptRes, cashRes, setRes] = await Promise.all([
      supabase.from('access_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('barbershops').select('*').order('created_at', { ascending: false }),
      supabase.from('profiles').select('*').neq('role', 'master').order('created_at', { ascending: false }),
      supabase.from('barbershop_barbers').select('*').order('created_at', { ascending: false }),
      supabase.from('services').select('*').order('created_at', { ascending: false }),
      supabase.from('clients').select('*').order('created_at', { ascending: false }),
      supabase.from('appointments').select('*').order('scheduled_at', { ascending: false }),
      supabase.from('cash_transactions').select('*').order('occurred_at', { ascending: false }),
      supabase.from('platform_settings').select('*').eq('id', 1).maybeSingle(),
    ])

    requests.value = reqRes.data ?? []
    shops.value = shopRes.data ?? []
    profiles.value = profRes.data ?? []
    barberLinks.value = linkRes.data ?? []
    services.value = srvRes.data ?? []
    clients.value = cliRes.data ?? []
    appointments.value = apptRes.data ?? []
    cashTransactions.value = cashRes.data ?? []
    if (setRes.data) platformSettings.value = setRes.data

    // Inicializa rascunhos de notas privadas sem sobrescrever o que estiver sendo editado
    for (const r of requests.value) {
      if (!(r.id in requestNotesDraft)) {
        requestNotesDraft[r.id] = r.notes ?? ''
      }
    }
  } finally {
    initialLoading.value = false
    isFetching = false
  }
}

function handleVisibilityOrFocus() {
  if (document.visibilityState === 'visible') {
    fetchAll(true)
  }
}

onMounted(async () => {
  const res = await resolveSessionContext()
  if (!res.ok || res.destination !== '/console') {
    await navigateTo('/login', { replace: true })
    return
  }
  authorized.value = true
  await fetchAll(false)

  // Sincronização automática silenciosa (ao voltar para a aba + Realtime + intervalo leve)
  if (import.meta.client) {
    window.addEventListener('focus', handleVisibilityOrFocus)
    document.addEventListener('visibilitychange', handleVisibilityOrFocus)

    const supabase = useSupabase()
    realtimeChannel = supabase
      .channel('master-console-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'access_requests' }, () => fetchAll(true))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'barbershops' }, () => fetchAll(true))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => fetchAll(true))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'barbershop_barbers' }, () => fetchAll(true))
      .subscribe()

    syncInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchAll(true)
      }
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
    const supabase = useSupabase()
    supabase.removeChannel(realtimeChannel)
  }
})

// Contadores para navegação
const pendingRequestsCount = computed(() => requests.value.filter((r) => r.status === 'pending').length)
const ownersList = computed(() => profiles.value.filter((p) => p.role === 'owner'))
const uniqueShopNames = computed(() => {
  const seen = new Set<string>()
  const list: Array<{ name: string; ownerId: string; ownerName: string; cities: string[] }> = []
  for (const s of shops.value) {
    const key = `${s.owner_id}::${s.name.trim().toLowerCase()}`
    if (seen.has(key)) {
      const found = list.find((x) => `${x.ownerId}::${x.name.trim().toLowerCase()}` === key)
      if (found && s.city && !found.cities.includes(s.city)) found.cities.push(s.city)
      continue
    }
    seen.add(key)
    list.push({
      name: s.name.trim(),
      ownerId: s.owner_id,
      ownerName: ownerNameById(s.owner_id),
      cities: s.city ? [s.city] : [],
    })
  }
  return list
})

const selectedExistingOwner = computed(() =>
  ownersList.value.find((o) => o.id === accountForm.existing_owner_id) ?? null,
)

const selectedExistingOwnerShopNames = computed(() => {
  if (!accountForm.existing_owner_id) return []
  return uniqueShopNames.value.filter((item) => item.ownerId === accountForm.existing_owner_id)
})

const detectedExistingOwner = computed(() => {
  if (createMode.value !== 'new_owner') return null
  const emailQ = accountForm.email.trim().toLowerCase()
  const nameQ = accountForm.full_name.trim().toLowerCase()
  const shopQ = accountForm.shop_name.trim().toLowerCase()

  if (emailQ.length >= 4) {
    const byEmail = ownersList.value.find((o) => o.email.toLowerCase() === emailQ)
    if (byEmail) return { owner: byEmail, reason: 'Mesmo e-mail já cadastrado' }
  }
  if (nameQ.length >= 3) {
    const byName = ownersList.value.find((o) => o.full_name.toLowerCase().includes(nameQ))
    if (byName) return { owner: byName, reason: 'Dono com nome parecido já cadastrado' }
  }
  if (shopQ.length >= 3) {
    const matchingShop = shops.value.find((s) => s.name.toLowerCase().includes(shopQ))
    if (matchingShop) {
      const owner = ownersList.value.find((o) => o.id === matchingShop.owner_id)
      if (owner) return { owner, reason: `Barbearia "${matchingShop.name}" já pertence a este dono` }
    }
  }
  return null
})
const uniqueCities = computed(() => {
  const set = new Set<string>()
  shops.value.forEach((s) => {
    if (s.city?.trim()) set.add(s.city.trim())
  })
  return Array.from(set).sort()
})

function ownerById(ownerId: string): ProfileRow | undefined {
  return profiles.value.find((p) => p.id === ownerId)
}

function ownerNameById(ownerId: string): string {
  return ownerById(ownerId)?.full_name ?? 'Dono'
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

function shopStats(shopId: string) {
  const team = barberLinks.value.filter((l) => l.barbershop_id === shopId).length
  const cli = clients.value.filter((c) => c.barbershop_id === shopId).length
  const appts = appointments.value.filter((a) => a.barbershop_id === shopId).length
  const income = cashTransactions.value
    .filter((t) => t.barbershop_id === shopId && t.type === 'income')
    .reduce((acc, t) => acc + t.amount_cents, 0)
  return { team, cli, appts, income }
}

function appointmentsCountForUser(user: ProfileRow): number {
  if (user.role === 'barber') {
    return appointments.value.filter((a) => a.barber_id === user.id).length
  }
  const ownedIds = new Set(shopsForOwner(user.id).map((s) => s.id))
  return appointments.value.filter((a) => ownedIds.has(a.barbershop_id)).length
}

// Listas filtradas
const filteredRequests = computed(() => {
  const q = requestSearch.value.trim().toLowerCase()
  return requests.value.filter((r) => {
    if (requestFilter.value !== 'all' && r.status !== requestFilter.value) return false
    if (!q) return true
    return (
      r.barbershop_name.toLowerCase().includes(q) ||
      r.owner_name.toLowerCase().includes(q) ||
      r.protocol_code.toLowerCase().includes(q) ||
      r.email.toLowerCase().includes(q) ||
      r.address.toLowerCase().includes(q)
    )
  })
})

const filteredShops = computed(() => {
  const q = shopSearch.value.trim().toLowerCase()
  return shops.value.filter((s) => {
    if (shopStatusFilter.value !== 'all' && s.access_status !== shopStatusFilter.value) return false
    if (shopCityFilter.value !== 'all' && s.city.trim() !== shopCityFilter.value) return false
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
    if (userShopFilter.value !== 'all') {
      const targetShop = userShopFilter.value
      const belongs =
        u.role === 'owner'
          ? shopsForOwner(u.id).some((s) => s.id === targetShop)
          : linksForBarber(u.id).some((l) => l.barbershop_id === targetShop)
      if (!belongs) return false
    }
    if (!q) return true
    return (
      u.full_name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.identification_code.toLowerCase().includes(q) ||
      (u.phone?.toLowerCase().includes(q) ?? false)
    )
  })
})

// Ações em Solicitações
async function saveRequestNote(req: RequestRow) {
  savingNoteId.value = req.id
  try {
    const supabase = useSupabase()
    const noteText = (requestNotesDraft[req.id] ?? '').trim() || null
    const { error } = await supabase.from('access_requests').update({ notes: noteText }).eq('id', req.id)
    if (!error) {
      req.notes = noteText
      notify('Anotação interna salva.')
    }
  } finally {
    savingNoteId.value = null
  }
}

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
  activeRequestProtocol.value = req.protocol_code
  createdSummary.value = null
  createError.value = ''

  const reqBarbers = parseRequestedBarbers(req.requested_barbers)
  const mappedBarbers: BatchBarberDraft[] = reqBarbers
    .filter((b) => (b.name?.trim() || '') !== '' || (b.contact?.trim() || '') !== '')
    .map((b) => {
      const contact = b.contact?.trim() || ''
      const isEmail = contact.includes('@')
      return {
        id: nextDraftBarberId++,
        include: true,
        full_name: b.name?.trim() || '',
        email: isEmail ? contact.toLowerCase() : '',
        phone: b.phone?.trim() || (isEmail ? '' : contact),
        password: generatePassword(barberPassPrefix.value),
        specialty: b.specialty?.trim() || '',
      }
    })

  // Solicitação de novos barbeiros vinda diretamente da tela do Dono (/dono)
  if (req.request_type === 'add_barbers') {
    createMode.value = 'barber'
    accountForm.role = 'barber'
    accountForm.existing_owner_id = ''
    accountForm.barbershop_id = req.barbershop_id || shops.value.find((s) => s.name.toLowerCase() === req.barbershop_name.toLowerCase())?.id || ''
    accountForm.barbers = mappedBarbers
    activeTab.value = 'create'
    return
  }

  const existingOwner = ownersList.value.find((o) => o.email.toLowerCase() === req.email.trim().toLowerCase())
  if (existingOwner) {
    createMode.value = 'existing_owner'
    accountForm.existing_owner_id = existingOwner.id
  } else {
    createMode.value = 'new_owner'
    accountForm.existing_owner_id = ''
  }

  accountForm.role = 'owner'
  accountForm.full_name = req.owner_name
  accountForm.email = req.email
  accountForm.phone = req.phone
  accountForm.password = generatePassword(ownerPassPrefix.value)
  accountForm.shop_name = req.barbershop_name
  accountForm.shop_address = req.address
  accountForm.shop_city = req.address.split('—').pop()?.trim() || ''
  accountForm.shop_slug = buildSmartSlug(req.barbershop_name, accountForm.shop_city)
  accountForm.shop_whatsapp = req.phone
  accountForm.barbers = mappedBarbers

  activeTab.value = 'create'
}

const { askPrompt } = useActionDialog()

// Ações de Status em Barbearias
async function updateShopStatus(shop: BarbershopRow, nextStatus: AccessStatus) {
  let reason: string | null = null
  if (nextStatus === 'blocked_temp' || nextStatus === 'blocked_permanent') {
    const isTemp = nextStatus === 'blocked_temp'
    const input = await askPrompt({
      title: isTemp ? 'Aplicar Bloqueio Temporário' : 'Aplicar Bloqueio Definitivo',
      subtitle: `${shop.name} · ${shop.city}`,
      description: isTemp
        ? 'A página da barbearia e o acesso da equipe ficarão pausados até você reativar.'
        : 'O acesso desta barbearia será bloqueado de forma definitiva no sistema.',
      placeholder: isTemp
        ? 'Ex.: Mensalidade pendente, férias da unidade ou manutenção...'
        : 'Ex.: Encerramento de contrato ou descumprimento dos termos...',
      initialValue: shop.block_reason || '',
      suggestions: isTemp
        ? ['Mensalidade pendente', 'Férias / Pausa programada', 'Manutenção interna']
        : ['Encerramento de contrato', 'Cancelamento definitivo', 'Desativação solicitada'],
      confirmLabel: isTemp ? 'Confirmar Bloqueio Temp.' : 'Confirmar Bloqueio Def.',
      tone: isTemp ? 'warn' : 'danger',
    })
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
    const isTemp = nextStatus === 'blocked_temp'
    const roleTxt = user.role === 'owner' ? 'Dono' : 'Barbeiro'
    const input = await askPrompt({
      title: isTemp ? 'Aplicar Bloqueio Temporário' : 'Aplicar Bloqueio Definitivo',
      subtitle: `${user.full_name} · ${roleTxt}`,
      description: isTemp
        ? 'Este usuário não conseguirá entrar no painel até que o acesso seja liberado novamente.'
        : 'O login deste usuário será bloqueado definitivamente e removido das escalas ativas.',
      placeholder: isTemp
        ? 'Ex.: Férias, afastamento ou pausa temporária...'
        : 'Ex.: Desligamento da barbearia ou encerramento de conta...',
      initialValue: user.block_reason || '',
      suggestions: isTemp
        ? ['Férias / Pausa', 'Afastamento temporário', 'Revisão cadastral']
        : ['Desligamento da equipe', 'Encerramento de conta', 'Bloqueio de segurança'],
      confirmLabel: isTemp ? 'Confirmar Bloqueio Temp.' : 'Confirmar Bloqueio Def.',
      tone: isTemp ? 'warn' : 'danger',
    })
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

// Modal de Troca de Senha pelo Master
function openResetPasswordModal(user: ProfileRow) {
  resetModalUser.value = user
  resetNewPassword.value = generatePassword(user.role === 'owner' ? ownerPassPrefix.value : barberPassPrefix.value)
  resetError.value = ''
  resetConfirmedPassword.value = ''
  copiedResetMsg.value = false
}

function closeResetPasswordModal() {
  resetModalUser.value = null
  resetError.value = ''
  resetConfirmedPassword.value = ''
}

async function handleConfirmPasswordReset() {
  if (!resetModalUser.value || resettingPassword.value) return
  if (resetNewPassword.value.trim().length < 6) {
    resetError.value = 'A senha precisa ter no mínimo 6 caracteres.'
    return
  }

  resettingPassword.value = true
  resetError.value = ''

  try {
    const supabase = useSupabase()
    const { data: sess } = await supabase.auth.getSession()
    const token = sess.session?.access_token
    if (!token) {
      resetError.value = 'Sessão expirada. Faça login novamente.'
      return
    }

    const res = await $fetch<{
      ok: boolean
      password: string
      full_name: string
    }>('/api/console/reset-password', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: {
        user_id: resetModalUser.value.id,
        new_password: resetNewPassword.value.trim(),
      },
    })

    resetConfirmedPassword.value = res.password
    notify(`Senha de ${res.full_name} atualizada com sucesso!`)
  } catch (err: unknown) {
    resetError.value =
      (err as { data?: { statusMessage?: string }; statusMessage?: string })?.data?.statusMessage ||
      (err as { statusMessage?: string })?.statusMessage ||
      'Erro ao alterar a senha.'
  } finally {
    resettingPassword.value = false
  }
}

const resetDeliveryText = computed(() => {
  if (!resetModalUser.value || !resetConfirmedPassword.value) return ''
  const origin = getBaseUrl(platformSettings.value?.public_site_url)
  return [
    `Olá ${resetModalUser.value.full_name}!`,
    'Sua nova senha de acesso ao Agenda do Barbeiro foi definida:',
    '',
    `Link de acesso: ${origin}/login`,
    `E-mail: ${resetModalUser.value.email}`,
    `Nova senha: ${resetConfirmedPassword.value}`,
    '',
    platformSettings.value?.credentials_footer_note ||
      'Sempre que precisar alterar sua senha novamente, basta nos avisar.',
  ].join('\n')
})

async function copyResetDeliveryMessage() {
  if (!resetDeliveryText.value || !navigator?.clipboard) return
  await navigator.clipboard.writeText(resetDeliveryText.value)
  copiedResetMsg.value = true
  setTimeout(() => {
    copiedResetMsg.value = false
  }, 2000)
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

// Criar novo acesso (Dono + Barbearia + Barbeiros em lote OU Barbeiro avulso)
async function handleCreateAccount() {
  if (creatingAccount.value) return
  createError.value = ''
  createdSummary.value = null

  const isBatchBarbersOnly = createMode.value === 'barber' && accountForm.barbers.length > 0
  const includedBarbers =
    accountForm.role === 'owner' || isBatchBarbersOnly ? accountForm.barbers.filter((b) => b.include) : []

  if (isBatchBarbersOnly && includedBarbers.length === 0) {
    createError.value = 'Marque ao menos 1 barbeiro para criar o acesso.'
    return
  }

  for (const b of includedBarbers) {
    if (!b.full_name.trim() || !b.email.trim() || !b.email.includes('@')) {
      createError.value = `Preencha nome e um e-mail de login válido para o barbeiro "${b.full_name || 'sem nome'}" (ou desmarque a caixa dele para criar depois).`
      return
    }
  }

  if (createMode.value === 'existing_owner' && !accountForm.existing_owner_id) {
    createError.value = 'Selecione o dono já cadastrado para vincular esta nova unidade.'
    return
  }

  if (createMode.value === 'barber' && !accountForm.barbershop_id) {
    createError.value = 'Selecione a barbearia onde os barbeiros serão vinculados.'
    return
  }

  creatingAccount.value = true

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
    }

    if (createMode.value === 'existing_owner') {
      payload.existing_owner_id = accountForm.existing_owner_id
    } else if (!isBatchBarbersOnly) {
      payload.full_name = accountForm.full_name
      payload.email = accountForm.email
      payload.password =
        accountForm.password.trim() ||
        generatePassword(accountForm.role === 'owner' ? ownerPassPrefix.value : barberPassPrefix.value)
      payload.phone = accountForm.phone
    }

    if (accountForm.role === 'owner' && accountForm.shop_name.trim()) {
      payload.barbershop = {
        name: accountForm.shop_name,
        slug: accountForm.shop_slug || buildSmartSlug(accountForm.shop_name, accountForm.shop_city),
        city: accountForm.shop_city,
        address: accountForm.shop_address,
        phone_whatsapp: accountForm.shop_whatsapp || selectedExistingOwner.value?.phone || accountForm.phone,
      }
      if (includedBarbers.length > 0) {
        payload.barbers = includedBarbers.map((b) => ({
          full_name: b.full_name.trim(),
          email: b.email.trim().toLowerCase(),
          password: b.password.trim() || generatePassword(barberPassPrefix.value),
          phone: b.phone.trim(),
          specialty: b.specialty.trim(),
        }))
      }
    }

    if (accountForm.role === 'barber') {
      payload.barbershop_id = accountForm.barbershop_id
      if (isBatchBarbersOnly) {
        payload.barbers = includedBarbers.map((b) => ({
          full_name: b.full_name.trim(),
          email: b.email.trim().toLowerCase(),
          password: b.password.trim() || generatePassword(barberPassPrefix.value),
          phone: b.phone.trim(),
          specialty: b.specialty.trim(),
        }))
      } else {
        payload.specialty = accountForm.specialty
      }
    }

    const res = await $fetch<{
      profile: ProfileRow | null
      barbershop: BarbershopRow | null
      mainCredential: CreatedCredential
      createdBarbers: CreatedCredential[]
      failedBarbers: FailedBarber[]
    }>('/api/console/create-account', {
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
      activeRequestProtocol.value = null
    }

    createdSummary.value = {
      barbershop: res.barbershop,
      mainCredential: res.mainCredential,
      createdBarbers: res.createdBarbers ?? [],
      failedBarbers: res.failedBarbers ?? [],
    }
    copiedCredentials.value = false

    const totalBarbers = res.createdBarbers?.length ?? 0
    notify(
      isBatchBarbersOnly
        ? `${totalBarbers} barbeiro(s) criado(s) e vinculado(s) à ${res.barbershop?.name || 'barbearia'}!`
        : res.mainCredential.existingLogin
          ? `Nova unidade vinculada a ${res.profile?.full_name || res.barbershop?.name}${totalBarbers > 0 ? ` (+ ${totalBarbers} barbeiro(s))` : ''}!`
          : totalBarbers > 0
            ? `${1 + totalBarbers} acessos criados e liberados com sucesso!`
            : `Acesso criado (${res.profile?.identification_code || ''}) para ${res.profile?.full_name || ''}!`,
    )

    Object.assign(accountForm, {
      existing_owner_id: '',
      full_name: '',
      email: '',
      password: generatePassword(accountForm.role === 'owner' ? ownerPassPrefix.value : barberPassPrefix.value),
      phone: '',
      specialty: '',
      shop_name: '',
      shop_slug: '',
      shop_city: '',
      shop_address: '',
      shop_whatsapp: '',
      barbers: [],
    })
    await fetchAll(true)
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

const credentialsDeliveryText = computed(() => {
  const s = createdSummary.value
  if (!s) return ''
  const origin = getBaseUrl(platformSettings.value?.public_site_url)
  const lines: string[] = [
    `Olá ${s.mainCredential.full_name}!`,
    s.barbershop
      ? `O acesso da ${s.barbershop.name} no Agenda do Barbeiro foi aprovado e liberado!`
      : 'Seu acesso ao Agenda do Barbeiro foi liberado!',
    '',
    `Link para entrar: ${origin}/login`,
  ]

  if (s.barbershop) {
    lines.push(`Link exclusivo para seus clientes: ${origin}/b/${s.barbershop.slug}`)
  }

  if (s.mainCredential.existingLogin) {
    lines.push(
      '',
      '--- ACESSO DO DONO (MESMO LOGIN ATUAL) ---',
      `E-mail: ${s.mainCredential.email}`,
      'Senha: a mesma que você já utiliza (a nova unidade já aparece no seletor "Trocar unidade" do seu painel).',
    )
  } else {
    lines.push(
      '',
      s.mainCredential.role === 'owner' ? '--- ACESSO DO DONO ---' : '--- ACESSO DO BARBEIRO ---',
      `E-mail: ${s.mainCredential.email}`,
      `Senha: ${s.mainCredential.password}`,
      `Código: ${s.mainCredential.identification_code}`,
    )
  }

  if (s.createdBarbers.length > 0) {
    lines.push('', '--- ACESSOS DOS BARBEIROS ---')
    s.createdBarbers.forEach((b, idx) => {
      lines.push(`${idx + 1}. ${b.full_name}`)
      lines.push(`   E-mail: ${b.email}`)
      lines.push(`   Senha: ${b.password}`)
    })
  }

  lines.push(
    '',
    platformSettings.value?.credentials_footer_note ||
      'Se precisar trocar alguma senha no futuro, basta me avisar que eu atualizo na hora.',
  )
  return lines.join('\n')
})

async function copyCredentialsMessage() {
  if (!credentialsDeliveryText.value || !navigator?.clipboard) return
  await navigator.clipboard.writeText(credentialsDeliveryText.value)
  copiedCredentials.value = true
  setTimeout(() => {
    copiedCredentials.value = false
  }, 2200)
}

function mailtoUrl(email: string, subject: string, body: string): string {
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

async function copyShopLink(slug: string) {
  if (!navigator?.clipboard) return
  const origin = getBaseUrl(platformSettings.value?.public_site_url)
  await navigator.clipboard.writeText(`${origin}/b/${slug}`)
  copiedSlug.value = slug
  setTimeout(() => {
    copiedSlug.value = ''
  }, 1800)
}

function waDirectUrl(phone: string, text = ''): string {
  const digits = phone.replace(/\D/g, '')
  const withCountry = digits.startsWith('55') ? digits : `55${digits}`
  return text ? `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}` : `https://wa.me/${withCountry}`
}

const currentSectionTitle = computed(() => {
  if (activeTab.value === 'overview') return { title: 'Visão Geral da Plataforma', sub: 'Indicadores globais, fila de aprovação, saúde da rede e desempenho por barbearia' }
  if (activeTab.value === 'requests') return { title: 'Solicitações de Acesso', sub: 'Pedidos recebidos pela página inicial com anotações privadas e aprovação em lote' }
  if (activeTab.value === 'shops') return { title: 'Gestão de Barbearias', sub: 'Todas as unidades cadastradas, faturamento, equipe e Raio-X individual' }
  if (activeTab.value === 'users') return { title: 'Donos & Barbeiros', sub: 'Controle de acessos, agendas vinculadas, bloqueios e troca de senhas' }
  if (activeTab.value === 'settings') return { title: 'Configurações', sub: 'Seu perfil, foto, segurança da conta e preferências globais da plataforma' }
  return { title: 'Liberar Novo Acesso', sub: 'Crie dono, barbearia e toda a equipe de barbeiros com senhas geradas automaticamente' }
})
</script>

<template>
  <div v-if="authorized" class="console-layout">
    <!-- SIDEBAR DESKTOP -->
    <aside class="sidebar">
      <div class="sb-brand">
        <img src="/imagens/logo-agenda.png" alt="Agenda do Barbeiro" class="brand-logo" />
        <div>
          <strong>Central Master</strong>
          <small>Agenda do Barbeiro</small>
        </div>
      </div>

      <nav class="sb-nav" role="tablist">
        <button type="button" :class="{ active: activeTab === 'overview' }" @click="activeTab = 'overview'">
          <LayoutDashboard :size="16" />
          <span>Visão Geral</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'requests' }" @click="activeTab = 'requests'">
          <Inbox :size="16" />
          <span>Solicitações</span>
          <span v-if="pendingRequestsCount > 0" class="nav-pill gold">{{ pendingRequestsCount }}</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'shops' }" @click="activeTab = 'shops'">
          <Building2 :size="16" />
          <span>Barbearias</span>
          <span class="nav-pill">{{ shops.length }}</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'users' }" @click="activeTab = 'users'">
          <Users :size="16" />
          <span>Donos &amp; Barbeiros</span>
          <span class="nav-pill">{{ profiles.length }}</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'create' }" @click="activeTab = 'create'">
          <UserPlus :size="16" />
          <span>Novo Acesso</span>
        </button>
        <button type="button" :class="{ active: activeTab === 'settings' }" @click="activeTab = 'settings'">
          <Settings :size="16" />
          <span>Configurações</span>
        </button>
      </nav>

      <div class="sb-footer">
        <button type="button" class="master-me" title="Abrir configurações do perfil" @click="activeTab = 'settings'">
          <span class="avatar-circle">
            <img v-if="profile?.avatar_url" :src="profile.avatar_url" :alt="profile.full_name" class="avatar-img-fill" />
            <template v-else>{{ initialsOf(profile?.full_name || 'M') }}</template>
          </span>
          <div class="me-meta">
            <strong>{{ profile?.full_name }}</strong>
            <small>{{ profile?.bio || profile?.identification_code }}</small>
          </div>
        </button>
        <button type="button" class="signout-btn" @click="signOut">
          <LogOut :size="15" />
          <span>Sair</span>
        </button>
      </div>
    </aside>

    <!-- ÁREA PRINCIPAL -->
    <div class="console-content">
      <!-- TOPBAR MOBILE -->
      <header class="mobile-header">
        <div class="mobile-head-row">
          <div class="sb-brand">
            <img src="/imagens/logo-agenda.png" alt="Logo" class="brand-logo" />
            <div>
              <strong>Central Master</strong>
              <small>{{ profile?.identification_code }}</small>
            </div>
          </div>
          <button type="button" class="signout-mini" @click="signOut">
            <LogOut :size="15" />
            <span>Sair</span>
          </button>
        </div>

        <nav class="mobile-tabs" role="tablist">
          <button type="button" :class="{ active: activeTab === 'overview' }" @click="activeTab = 'overview'">
            <LayoutDashboard :size="14" /> Visão Geral
          </button>
          <button type="button" :class="{ active: activeTab === 'requests' }" @click="activeTab = 'requests'">
            <Inbox :size="14" /> Solicitações ({{ pendingRequestsCount }})
          </button>
          <button type="button" :class="{ active: activeTab === 'shops' }" @click="activeTab = 'shops'">
            <Building2 :size="14" /> Barbearias ({{ shops.length }})
          </button>
          <button type="button" :class="{ active: activeTab === 'users' }" @click="activeTab = 'users'">
            <Users :size="14" /> Equipes ({{ profiles.length }})
          </button>
          <button type="button" :class="{ active: activeTab === 'create' }" @click="activeTab = 'create'">
            <UserPlus :size="14" /> Novo Acesso
          </button>
          <button type="button" :class="{ active: activeTab === 'settings' }" @click="activeTab = 'settings'">
            <Settings :size="14" /> Configurações
          </button>
        </nav>
      </header>

      <main class="main-wrap">
        <!-- Cabeçalho contextual da seção -->
        <div class="page-heading">
          <div>
            <h1>{{ currentSectionTitle.title }}</h1>
            <p>{{ currentSectionTitle.sub }}</p>
          </div>
          <button
            v-if="activeTab !== 'create'"
            type="button"
            class="pill-primary sm"
            @click="activeTab = 'create'"
          >
            <UserPlus :size="14" />
            <span>Novo Acesso</span>
          </button>
        </div>

        <div v-if="toastMsg" class="toast-bar">
          <CheckCircle2 :size="15" />
          <span>{{ toastMsg }}</span>
        </div>

        <div v-if="initialLoading" class="loading-box">
          <Loader2 :size="20" class="spin" />
          <span>Carregando dados completos da plataforma...</span>
        </div>

        <!-- ABA 0: VISÃO GERAL EXECUTIVA -->
        <OverviewSection
          v-else-if="activeTab === 'overview'"
          :requests="requests"
          :shops="shops"
          :profiles="profiles"
          :barber-links="barberLinks"
          :clients="clients"
          :appointments="appointments"
          :cash-transactions="cashTransactions"
          @navigate-tab="activeTab = $event"
          @approve-request="prefillFromRequest"
          @inspect-shop="inspectedShopId = $event.id"
          @reactivate-shop="updateShopStatus($event, 'active')"
          @reactivate-user="updateUserStatus($event, 'active')"
        />

        <!-- ABA 1: SOLICITAÇÕES -->
        <section v-else-if="activeTab === 'requests'" class="panel-box">
          <div class="toolbar">
            <div class="search-wrap">
              <Search :size="15" />
              <input v-model="requestSearch" type="text" placeholder="Buscar por barbearia, dono, protocolo, cidade ou e-mail..." />
            </div>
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
                  <div class="tags-inline">
                    <span class="code-tag">{{ req.protocol_code }}</span>
                    <span class="role-badge" :class="req.request_type === 'add_barbers' ? 'owner' : 'barber'">
                      {{ req.request_type === 'add_barbers' ? 'Novos Barbeiros' : 'Nova Barbearia' }}
                    </span>
                    <span class="time-tag"><Clock :size="11" /> {{ formatDateTime(req.created_at) }}</span>
                  </div>
                  <h3>{{ req.barbershop_name }}</h3>
                  <p class="row-sub">
                    Dono: <strong>{{ req.owner_name }}</strong> · {{ req.email }} · {{ req.phone }}
                  </p>
                  <p class="row-sub">Endereço: {{ req.address }}</p>
                </div>
                <span class="status-pill" :class="req.status">{{ requestStatusLabel(req.status) }}</span>
              </div>

              <div v-if="parseRequestedBarbers(req.requested_barbers).length > 0" class="barber-chips">
                <span class="chips-label">Barbeiros informados ({{ parseRequestedBarbers(req.requested_barbers).length }}):</span>
                <span
                  v-for="(b, idx) in parseRequestedBarbers(req.requested_barbers)"
                  :key="idx"
                  class="chip"
                >
                  {{ b.name }}{{ b.contact ? ` · ${b.contact}` : '' }}
                </span>
              </div>

              <!-- Anotação interna do Master -->
              <div class="note-row">
                <input
                  v-model="requestNotesDraft[req.id]"
                  type="text"
                  placeholder="Anotação privada sua (ex.: Combinei início na segunda, aguardando comprovante...)"
                />
                <button
                  type="button"
                  class="act-btn"
                  :disabled="savingNoteId === req.id"
                  @click="saveRequestNote(req)"
                >
                  <Save :size="13" />
                  <span>{{ savingNoteId === req.id ? 'Salvando...' : 'Salvar nota' }}</span>
                </button>
              </div>

              <div class="row-actions">
                <button v-if="req.status === 'pending'" type="button" class="act-btn gold" @click="prefillFromRequest(req)">
                  <UserPlus :size="14" />
                  <span>
                    {{
                      req.request_type === 'add_barbers'
                        ? 'Aprovar e Criar Barbeiros'
                        : parseRequestedBarbers(req.requested_barbers).length > 0
                          ? 'Aprovar e Criar Acessos (+ Barbeiros)'
                          : 'Aprovar e Criar Acesso'
                    }}
                  </span>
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
                  v-if="req.status === 'pending'"
                  type="button"
                  class="act-btn ok"
                  @click="setRequestStatus(req, 'approved')"
                >
                  <CheckCircle2 :size="14" />
                  <span>Só Marcar Aprovada</span>
                </button>
                <button
                  v-if="req.status === 'pending'"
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
              <select v-model="shopCityFilter" class="select-input">
                <option value="all">Todas as cidades</option>
                <option v-for="c in uniqueCities" :key="c" :value="c">{{ c }}</option>
              </select>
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
            Nenhuma barbearia encontrada. Crie o primeiro acesso em "Novo Acesso" ou aprove uma solicitação.
          </div>

          <div v-else class="cards-stack">
            <article v-for="shop in filteredShops" :key="shop.id" class="row-card">
              <div class="row-top">
                <div>
                  <div class="tags-inline">
                    <span class="code-tag">{{ shop.identification_code }}</span>
                    <span class="time-tag">Desde {{ formatDateShort(shop.created_at) }}</span>
                  </div>
                  <h3>{{ shop.name }}</h3>
                  <p class="row-sub">
                    Dono: <strong>{{ ownerNameById(shop.owner_id) }}</strong> · {{ shop.city }} · {{ shop.address }}
                  </p>
                  <p class="row-sub">
                    Página do cliente: <code>/b/{{ shop.slug }}</code> · WhatsApp: {{ shop.phone_whatsapp }}
                  </p>
                  <p v-if="shop.block_reason" class="reason-note">Motivo: {{ shop.block_reason }}</p>
                </div>
                <span class="status-pill" :class="shop.access_status">{{ statusLabel(shop.access_status) }}</span>
              </div>

              <!-- Métricas rápidas da unidade -->
              <div class="shop-metrics-strip">
                <span><Users :size="12" /> {{ shopStats(shop.id).team }} barbeiro(s)</span>
                <span><Store :size="12" /> {{ shopStats(shop.id).cli }} cliente(s)</span>
                <span><CalendarCheck :size="12" /> {{ shopStats(shop.id).appts }} agendamento(s)</span>
                <span class="money-tag"><Wallet :size="12" /> {{ formatMoney(shopStats(shop.id).income) }}</span>
              </div>

              <div class="row-actions">
                <button type="button" class="act-btn gold" @click="inspectedShopId = shop.id">
                  <Eye :size="14" />
                  <span>Raio-X Completo</span>
                </button>
                <button type="button" class="act-btn" @click="copyShopLink(shop.slug)">
                  <Copy :size="14" />
                  <span>{{ copiedSlug === shop.slug ? 'Link copiado!' : 'Copiar /b/' + shop.slug }}</span>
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
                  <span>Bloqueio Temp.</span>
                </button>
                <button
                  v-if="shop.access_status !== 'blocked_permanent'"
                  type="button"
                  class="act-btn danger"
                  @click="updateShopStatus(shop, 'blocked_permanent')"
                >
                  <ShieldBan :size="14" />
                  <span>Bloqueio Def.</span>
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
              <input v-model="userSearch" type="text" placeholder="Buscar por nome, e-mail, telefone ou USR-..." />
            </div>
            <div class="toolbar-right">
              <select v-model="userShopFilter" class="select-input">
                <option value="all">Todas as barbearias</option>
                <option v-for="s in shops" :key="s.id" :value="s.id">{{ s.name }} · {{ s.city }}</option>
              </select>
              <select v-model="userRoleFilter" class="select-input">
                <option value="all">Donos e Barbeiros</option>
                <option value="owner">Somente Donos</option>
                <option value="barber">Somente Barbeiros</option>
              </select>
              <select v-model="userStatusFilter" class="select-input">
                <option value="all">Todos os status</option>
                <option value="active">Ativos</option>
                <option value="pending">Pendentes</option>
                <option value="blocked_temp">Bloqueio Temp.</option>
                <option value="blocked_permanent">Bloqueio Def.</option>
              </select>
            </div>
          </div>

          <div v-if="filteredUsers.length === 0" class="empty-state">
            Nenhum dono ou barbeiro encontrado neste filtro.
          </div>

          <div v-else class="cards-stack">
            <article v-for="u in filteredUsers" :key="u.id" class="row-card">
              <div class="row-top">
                <div class="user-head">
                  <span class="avatar-circle" :class="u.role">
                    <img v-if="u.avatar_url" :src="u.avatar_url" :alt="u.full_name" class="avatar-img-fill" />
                    <template v-else>{{ initialsOf(u.full_name) }}</template>
                  </span>
                  <div>
                    <div class="tags-inline">
                      <span class="code-tag">{{ u.identification_code }}</span>
                      <span class="role-badge" :class="u.role">{{ u.role === 'owner' ? 'Dono' : 'Barbeiro' }}</span>
                      <span class="time-tag">Desde {{ formatDateShort(u.created_at) }}</span>
                    </div>
                    <h3>{{ u.full_name }}</h3>
                    <p class="row-sub">{{ u.email }}{{ u.phone ? ` · ${u.phone}` : '' }}</p>

                    <p v-if="u.role === 'owner'" class="row-sub">
                      Unidades ({{ shopsForOwner(u.id).length }}):
                      <strong>
                        {{ shopsForOwner(u.id).map((s) => `${s.name} (${s.city})`).join(', ') || 'Nenhuma vinculada' }}
                      </strong>
                    </p>
                    <template v-else>
                      <p v-for="link in linksForBarber(u.id)" :key="link.id" class="row-sub">
                        Barbearia:
                        <strong>
                          {{ shopById(link.barbershop_id)?.name || 'Unidade' }}
                          <template v-if="shopById(link.barbershop_id)?.city"> ({{ shopById(link.barbershop_id)?.city }})</template>
                        </strong>
                        <template v-if="link.specialty"> · {{ link.specialty }}</template>
                        · Escala: {{ formatWorkDays(link.work_days) }} ({{ link.work_start.slice(0, 5) }}–{{ link.work_end.slice(0, 5) }})
                      </p>
                      <p v-if="linksForBarber(u.id).length === 0" class="row-sub">Barbearia vinculada: <strong>Sem vínculo</strong></p>
                    </template>

                    <p class="row-sub">Agendamentos registrados: <strong>{{ appointmentsCountForUser(u) }}</strong></p>
                    <p v-if="u.block_reason" class="reason-note">Motivo: {{ u.block_reason }}</p>
                  </div>
                </div>
                <span class="status-pill" :class="u.access_status">{{ statusLabel(u.access_status) }}</span>
              </div>

              <div class="row-actions">
                <button type="button" class="act-btn gold" @click="openResetPasswordModal(u)">
                  <KeyRound :size="14" />
                  <span>Trocar Senha</span>
                </button>
                <a
                  v-if="u.phone"
                  :href="waDirectUrl(u.phone)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="act-btn"
                >
                  <MessageCircle :size="14" />
                  <span>WhatsApp</span>
                </a>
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
                  <span>Bloqueio Temp.</span>
                </button>
                <button
                  v-if="u.access_status !== 'blocked_permanent'"
                  type="button"
                  class="act-btn danger"
                  @click="updateUserStatus(u, 'blocked_permanent')"
                >
                  <ShieldBan :size="14" />
                  <span>Bloqueio Def.</span>
                </button>
              </div>
            </article>
          </div>
        </section>

        <!-- ABA 5: CONFIGURAÇÕES (PERFIL + FOTO + SENHA + PLATAFORMA) -->
        <MasterSettingsSection
          v-else-if="activeTab === 'settings'"
          :settings="platformSettings"
          @profile-updated="notify('Seu perfil foi atualizado!')"
          @settings-updated="
            (next) => {
              platformSettings = next
              notify('Preferências da plataforma salvas!')
            }
          "
        />

        <!-- ABA 4: CRIAR NOVO ACESSO -->
        <section v-else class="panel-box">
          <p v-if="activeRequestProtocol" class="approval-banner">
            Aprovando solicitação <strong>{{ activeRequestProtocol }}</strong> — revise os dados do dono, da barbearia e dos barbeiros abaixo e clique em criar.
          </p>

          <!-- Cartão de resumo com credenciais geradas pronto para enviar -->
          <div v-if="createdSummary" class="credentials-card">
            <div class="cred-head">
              <div>
                <span class="code-tag">ACESSOS CRIADOS E LIBERADOS</span>
                <h3>
                  {{
                    createdSummary.barbershop
                      ? createdSummary.barbershop.name
                      : createdSummary.mainCredential.full_name
                  }}
                </h3>
              </div>
              <button type="button" class="close-mini" aria-label="Fechar resumo" @click="createdSummary = null">
                <X :size="15" />
              </button>
            </div>

            <div class="cred-list">
              <div class="cred-item">
                <span class="role-badge" :class="createdSummary.mainCredential.role">
                  {{ createdSummary.mainCredential.role === 'owner' ? 'Dono' : 'Barbeiro' }}
                </span>
                <div class="cred-info">
                  <strong>{{ createdSummary.mainCredential.full_name }}</strong>
                  <span>E-mail: <code>{{ createdSummary.mainCredential.email }}</code></span>
                  <span v-if="createdSummary.mainCredential.existingLogin">
                    Login: <code class="pass-highlight">Mesmo e-mail e senha atuais (nova unidade vinculada!)</code>
                  </span>
                  <span v-else>Senha: <code class="pass-highlight">{{ createdSummary.mainCredential.password }}</code></span>
                </div>
              </div>

              <div v-for="b in createdSummary.createdBarbers" :key="b.email" class="cred-item">
                <span class="role-badge barber">Barbeiro</span>
                <div class="cred-info">
                  <strong>{{ b.full_name }}</strong>
                  <span>E-mail: <code>{{ b.email }}</code></span>
                  <span>Senha: <code class="pass-highlight">{{ b.password }}</code></span>
                </div>
              </div>
            </div>

            <div v-if="createdSummary.failedBarbers.length > 0" class="msg-err">
              <strong>Alguns barbeiros não puderam ser criados:</strong>
              <ul class="fail-list">
                <li v-for="f in createdSummary.failedBarbers" :key="f.email">
                  {{ f.full_name }} ({{ f.email }}): {{ f.reason }}
                </li>
              </ul>
            </div>

            <div class="row-actions">
              <button type="button" class="pill-primary sm" @click="copyCredentialsMessage">
                <Check v-if="copiedCredentials" :size="14" />
                <Copy v-else :size="14" />
                <span>{{ copiedCredentials ? 'Mensagem copiada!' : 'Copiar mensagem com senhas' }}</span>
              </button>
              <a
                :href="
                  mailtoUrl(
                    createdSummary.mainCredential.email,
                    `Seu acesso ao Agenda do Barbeiro — ${createdSummary.barbershop?.name || createdSummary.mainCredential.full_name}`,
                    credentialsDeliveryText,
                  )
                "
                class="act-btn gold"
              >
                <Mail :size="14" />
                <span>Enviar por E-mail</span>
              </a>
              <a
                v-if="createdSummary.mainCredential.phone || createdSummary.barbershop?.phone_whatsapp"
                :href="
                  waDirectUrl(
                    createdSummary.barbershop?.phone_whatsapp || createdSummary.mainCredential.phone || '',
                    credentialsDeliveryText,
                  )
                "
                target="_blank"
                rel="noopener noreferrer"
                class="act-btn ok"
              >
                <MessageCircle :size="14" />
                <span>Enviar no WhatsApp</span>
              </a>
            </div>
          </div>

          <form class="create-form" @submit.prevent="handleCreateAccount">
            <datalist id="existing-owners-list">
              <option v-for="o in ownersList" :key="o.id" :value="o.full_name">{{ o.email }}</option>
            </datalist>
            <datalist id="existing-shops-list">
              <option v-for="s in uniqueShopNames" :key="`${s.ownerId}-${s.name}`" :value="s.name">
                {{ s.ownerName }} ({{ s.cities.join(', ') }})
              </option>
            </datalist>

            <div class="role-toggle three-cols">
              <button type="button" :class="{ active: createMode === 'new_owner' }" @click="switchCreateMode('new_owner')">
                Novo Dono + Barbearia
              </button>
              <button
                type="button"
                :class="{ active: createMode === 'existing_owner' }"
                @click="switchCreateMode('existing_owner')"
              >
                Nova Unidade (Dono existente)
              </button>
              <button type="button" :class="{ active: createMode === 'barber' }" @click="switchCreateMode('barber')">
                Novo Barbeiro (avulso)
              </button>
            </div>

            <!-- Alerta inteligente se o dono/barbearia digitado já existir -->
            <div v-if="detectedExistingOwner" class="detect-banner">
              <div>
                <strong>{{ detectedExistingOwner.reason }}:</strong>
                <span>
                  {{ detectedExistingOwner.owner.full_name }} ({{ detectedExistingOwner.owner.email }})
                  <template v-if="shopsForOwner(detectedExistingOwner.owner.id).length > 0">
                    — Unidades: {{ shopsForOwner(detectedExistingOwner.owner.id).map((s) => `${s.name} (${s.city})`).join(', ') }}
                  </template>
                </span>
              </div>
              <button
                type="button"
                class="act-btn gold"
                @click="linkToExistingOwner(detectedExistingOwner.owner, shopsForOwner(detectedExistingOwner.owner.id)[0]?.name)"
              >
                <Building2 :size="14" />
                <span>Vincular como Nova Unidade deste Dono</span>
              </button>
            </div>

            <!-- Seleção de dono existente quando for Nova Unidade -->
            <div v-if="createMode === 'existing_owner'" class="sub-block">
              <h4>Selecione o dono já cadastrado (mantém o mesmo login e senha)</h4>
              <div class="inline-grid">
                <label class="field full">
                  <span>Proprietário *</span>
                  <select
                    v-model="accountForm.existing_owner_id"
                    required
                    @change="
                      () => {
                        if (selectedExistingOwner?.phone && !accountForm.shop_whatsapp) {
                          accountForm.shop_whatsapp = selectedExistingOwner.phone
                        }
                      }
                    "
                  >
                    <option value="" disabled>Escolha um dono já cadastrado...</option>
                    <option v-for="o in ownersList" :key="o.id" :value="o.id">
                      {{ o.full_name }} · {{ o.email }} ({{ shopsForOwner(o.id).length }} unidade{{ shopsForOwner(o.id).length === 1 ? '' : 's' }})
                    </option>
                  </select>
                </label>
              </div>

              <div v-if="selectedExistingOwnerShopNames.length > 0" class="suggest-row">
                <span class="suggest-label">Repetir nome de barbearia deste dono:</span>
                <button
                  v-for="item in selectedExistingOwnerShopNames"
                  :key="item.name"
                  type="button"
                  class="suggest-chip"
                  @click="pickSuggestedShopName(item.name)"
                >
                  {{ item.name }} <small>({{ item.cities.join(', ') }})</small>
                </button>
              </div>
            </div>

            <!-- Dados de login (apenas para Novo Dono ou Barbeiro avulso individual) -->
            <div v-else-if="!(createMode === 'barber' && accountForm.barbers.length > 0)" class="inline-grid">
              <label class="field">
                <span>Nome completo *</span>
                <input
                  v-model="accountForm.full_name"
                  type="text"
                  required
                  :list="createMode === 'new_owner' ? 'existing-owners-list' : undefined"
                  placeholder="Ex.: Roberto Alves"
                />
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
                <span>Senha gerada pelo sistema *</span>
                <div class="pass-gen-row">
                  <input v-model="accountForm.password" type="text" minlength="6" required placeholder="BRB-0000-AA" />
                  <button type="button" class="gen-btn" title="Gerar nova senha" @click="regenerateMainPassword">
                    <Dices :size="15" />
                    <span>Gerar</span>
                  </button>
                </div>
              </label>
            </div>

            <template v-if="accountForm.role === 'owner'">
              <div class="sub-block">
                <h4>{{ createMode === 'existing_owner' ? 'Dados da nova unidade (outra cidade)' : 'Dados da barbearia deste dono' }}</h4>

                <!-- Sugestões rápidas de barbearias já cadastradas -->
                <div v-if="uniqueShopNames.length > 0 && createMode === 'new_owner'" class="suggest-row">
                  <span class="suggest-label">Barbearias já cadastradas (clique para adicionar nova unidade ao mesmo dono):</span>
                  <button
                    v-for="item in uniqueShopNames.slice(0, 8)"
                    :key="`${item.ownerId}-${item.name}`"
                    type="button"
                    class="suggest-chip"
                    @click="pickSuggestedShopName(item.name, item.ownerId)"
                  >
                    {{ item.name }} <small>· {{ item.ownerName }}</small>
                  </button>
                </div>

                <div class="inline-grid">
                  <label class="field">
                    <span>Nome da barbearia *</span>
                    <input
                      v-model="accountForm.shop_name"
                      type="text"
                      required
                      list="existing-shops-list"
                      placeholder="Ex.: Barbearia Imperial"
                      @input="refreshAccountSlug"
                    />
                  </label>
                  <label class="field">
                    <span>Cidade / Estado *</span>
                    <input
                      v-model="accountForm.shop_city"
                      type="text"
                      required
                      placeholder="Campinas/SP"
                      @input="refreshAccountSlug"
                    />
                  </label>
                  <label class="field">
                    <span>Slug do link (/b/...) *</span>
                    <input v-model="accountForm.shop_slug" type="text" required placeholder="barbearia-imperial-campinas" />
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

              <div class="sub-block">
                <div class="sub-block-head">
                  <div>
                    <h4>Barbeiros desta barbearia ({{ accountForm.barbers.filter((b) => b.include).length }})</h4>
                    <p class="sub-hint">
                      Todos os barbeiros marcados serão criados e vinculados automaticamente a esta barbearia com senha própria.
                    </p>
                  </div>
                  <button type="button" class="act-btn gold" @click="addDraftBarber">
                    <Plus :size="14" />
                    <span>Adicionar barbeiro</span>
                  </button>
                </div>

                <div v-if="accountForm.barbers.length === 0" class="empty-mini">
                  Nenhum barbeiro listado. Clique em "Adicionar barbeiro" se quiser criar a equipe já agora.
                </div>

                <div v-else class="batch-barbers">
                  <div
                    v-for="(barber, idx) in accountForm.barbers"
                    :key="barber.id"
                    class="batch-barber-card"
                    :class="{ muted: !barber.include }"
                  >
                    <div class="batch-barber-top">
                      <label class="check-label">
                        <input v-model="barber.include" type="checkbox" />
                        <span>Barbeiro #{{ idx + 1 }} — criar acesso junto</span>
                      </label>
                      <button
                        type="button"
                        class="remove-mini"
                        aria-label="Remover barbeiro"
                        @click="removeDraftBarber(barber.id)"
                      >
                        <Trash2 :size="14" />
                      </button>
                    </div>

                    <div class="inline-grid">
                      <label class="field">
                        <span>Nome do barbeiro *</span>
                        <input v-model="barber.full_name" type="text" :disabled="!barber.include" placeholder="Ex.: Lucas Mendes" />
                      </label>
                      <label class="field">
                        <span>E-mail de login do barbeiro *</span>
                        <input v-model="barber.email" type="email" :disabled="!barber.include" placeholder="Informe o e-mail de acesso" />
                      </label>
                      <label class="field">
                        <span>Telefone / WhatsApp</span>
                        <input v-model="barber.phone" type="tel" :disabled="!barber.include" placeholder="(19) 99999-9999" />
                      </label>
                      <label class="field">
                        <span>Senha gerada pelo sistema *</span>
                        <div class="pass-gen-row">
                          <input v-model="barber.password" type="text" minlength="6" :disabled="!barber.include" />
                          <button
                            type="button"
                            class="gen-btn"
                            :disabled="!barber.include"
                            title="Gerar nova senha"
                            @click="regenerateBarberPassword(barber)"
                          >
                            <Dices :size="15" />
                          </button>
                        </div>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            </template>

            <div v-else class="sub-block">
              <div class="sub-block-head">
                <div>
                  <h4>Barbearia onde {{ accountForm.barbers.length > 0 ? 'estes barbeiros trabalham' : 'este barbeiro trabalha' }}</h4>
                </div>
                <button type="button" class="act-btn gold" @click="addDraftBarber">
                  <Plus :size="14" />
                  <span>{{ accountForm.barbers.length > 0 ? 'Adicionar outro barbeiro' : 'Criar vários em lote' }}</span>
                </button>
              </div>

              <div class="inline-grid">
                <label class="field" :class="{ full: accountForm.barbers.length > 0 }">
                  <span>Selecione a barbearia *</span>
                  <select v-model="accountForm.barbershop_id" required>
                    <option value="" disabled>Escolha a unidade...</option>
                    <option v-for="s in shops" :key="s.id" :value="s.id">
                      {{ s.name }} — {{ s.city }} ({{ s.identification_code }})
                    </option>
                  </select>
                </label>
                <label v-if="accountForm.barbers.length === 0" class="field">
                  <span>Especialidade (opcional)</span>
                  <input v-model="accountForm.specialty" type="text" placeholder="Ex.: Degradê e Navalha" />
                </label>
              </div>

              <div v-if="accountForm.barbers.length > 0" class="batch-barbers">
                <div
                  v-for="(barber, idx) in accountForm.barbers"
                  :key="barber.id"
                  class="batch-barber-card"
                  :class="{ muted: !barber.include }"
                >
                  <div class="batch-barber-top">
                    <label class="check-label">
                      <input v-model="barber.include" type="checkbox" />
                      <span>Barbeiro #{{ idx + 1 }} — liberar acesso nesta unidade</span>
                    </label>
                    <button
                      type="button"
                      class="remove-mini"
                      aria-label="Remover barbeiro"
                      @click="removeDraftBarber(barber.id)"
                    >
                      <Trash2 :size="14" />
                    </button>
                  </div>

                  <div class="inline-grid">
                    <label class="field">
                      <span>Nome do barbeiro *</span>
                      <input v-model="barber.full_name" type="text" :disabled="!barber.include" placeholder="Ex.: Lucas Mendes" />
                    </label>
                    <label class="field">
                      <span>E-mail de login do barbeiro *</span>
                      <input v-model="barber.email" type="email" :disabled="!barber.include" placeholder="Informe o e-mail de acesso" />
                    </label>
                    <label class="field">
                      <span>Telefone / WhatsApp</span>
                      <input v-model="barber.phone" type="tel" :disabled="!barber.include" placeholder="(19) 99999-9999" />
                    </label>
                    <label class="field">
                      <span>Especialidade</span>
                      <input v-model="barber.specialty" type="text" :disabled="!barber.include" placeholder="Ex.: Degradê e Navalha" />
                    </label>
                    <label class="field full">
                      <span>Senha gerada pelo sistema *</span>
                      <div class="pass-gen-row">
                        <input v-model="barber.password" type="text" minlength="6" :disabled="!barber.include" />
                        <button
                          type="button"
                          class="gen-btn"
                          :disabled="!barber.include"
                          title="Gerar nova senha"
                          @click="regenerateBarberPassword(barber)"
                        >
                          <Dices :size="15" />
                        </button>
                      </div>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <p v-if="createError" class="msg-err">{{ createError }}</p>

            <div>
              <button type="submit" class="pill-primary" :disabled="creatingAccount">
                <Loader2 v-if="creatingAccount" :size="16" class="spin" />
                <span>
                  {{
                    creatingAccount
                      ? 'Salvando...'
                      : createMode === 'barber' && accountForm.barbers.length > 0
                        ? `Criar e Vincular ${accountForm.barbers.filter((b) => b.include).length} Barbeiro(s)`
                        : createMode === 'existing_owner'
                          ? accountForm.barbers.some((b) => b.include)
                            ? 'Vincular Nova Unidade + Criar Barbeiros'
                            : 'Vincular Nova Unidade ao Dono'
                          : accountForm.role === 'owner' && accountForm.barbers.some((b) => b.include)
                            ? 'Criar e Liberar Dono + Barbeiros'
                            : 'Criar e Liberar Acesso'
                  }}
                </span>
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>

    <!-- RAIO-X COMPLETO DA BARBEARIA -->
    <ShopInspectorModal
      :shop="inspectedShop"
      :owner="inspectedShop ? ownerById(inspectedShop.owner_id) : undefined"
      :barber-links="barberLinks"
      :profiles="profiles"
      :services="services"
      :clients="clients"
      :appointments="appointments"
      :cash-transactions="cashTransactions"
      :public-site-url="platformSettings?.public_site_url"
      @close="inspectedShopId = null"
      @update-shop-status="updateShopStatus"
      @reset-user-password="openResetPasswordModal"
      @update-user-status="updateUserStatus"
    />

    <!-- MODAL DE TROCA DE SENHA PELO MASTER -->
    <Teleport to="body">
      <div v-if="resetModalUser" class="modal-backdrop" role="dialog" aria-modal="true" @click.self="closeResetPasswordModal">
        <div class="modal-card">
          <div class="modal-head">
            <div>
              <span class="code-tag">{{ resetModalUser.identification_code }}</span>
              <h3>Trocar Senha</h3>
              <p>{{ resetModalUser.full_name }} · {{ resetModalUser.email }}</p>
            </div>
            <button type="button" class="close-mini" aria-label="Fechar" @click="closeResetPasswordModal">
              <X :size="16" />
            </button>
          </div>

          <div class="modal-body">
            <template v-if="!resetConfirmedPassword">
              <label class="field">
                <span>Nova senha gerada (você pode editar ou gerar outra)</span>
                <div class="pass-gen-row">
                  <input v-model="resetNewPassword" type="text" minlength="6" />
                  <button
                    type="button"
                    class="gen-btn"
                    @click="resetNewPassword = generatePassword(resetModalUser.role === 'owner' ? 'BRB' : 'BAR')"
                  >
                    <Dices :size="15" />
                    <span>Gerar</span>
                  </button>
                </div>
              </label>

              <p v-if="resetError" class="msg-err">{{ resetError }}</p>

              <div class="row-actions">
                <button
                  type="button"
                  class="pill-primary sm"
                  :disabled="resettingPassword"
                  @click="handleConfirmPasswordReset"
                >
                  <Loader2 v-if="resettingPassword" :size="14" class="spin" />
                  <span>{{ resettingPassword ? 'Salvando...' : 'Confirmar Nova Senha' }}</span>
                </button>
                <button type="button" class="act-btn" @click="closeResetPasswordModal">Cancelar</button>
              </div>
            </template>

            <template v-else>
              <div class="msg-ok">
                Senha alterada com sucesso! Nova senha: <strong class="pass-highlight">{{ resetConfirmedPassword }}</strong>
              </div>

              <div class="row-actions">
                <button type="button" class="pill-primary sm" @click="copyResetDeliveryMessage">
                  <Check v-if="copiedResetMsg" :size="14" />
                  <Copy v-else :size="14" />
                  <span>{{ copiedResetMsg ? 'Copiado!' : 'Copiar mensagem' }}</span>
                </button>
                <a
                  :href="mailtoUrl(resetModalUser.email, 'Sua nova senha — Agenda do Barbeiro', resetDeliveryText)"
                  class="act-btn gold"
                >
                  <Mail :size="14" />
                  <span>Enviar por E-mail</span>
                </a>
                <a
                  v-if="resetModalUser.phone"
                  :href="waDirectUrl(resetModalUser.phone, resetDeliveryText)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="act-btn ok"
                >
                  <MessageCircle :size="14" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </template>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.console-layout {
  min-height: 100vh;
  background: #000000;
  color: var(--ink);
  display: flex;
  flex-direction: column;
}

/* Sidebar Desktop */
.sidebar {
  display: none;
}

@media (min-width: 1024px) {
  .console-layout {
    flex-direction: row;
  }

  .sidebar {
    position: sticky;
    top: 0;
    height: 100vh;
    width: 264px;
    flex-shrink: 0;
    background: #070707;
    border-right: 1px solid rgba(255, 255, 255, 0.08);
    padding: 1.4rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }
}

.sb-brand {
  display: flex;
  align-items: center;
  gap: 0.72rem;
  padding: 0 0.35rem;
}

.brand-logo {
  width: 34px;
  height: 34px;
  object-fit: contain;
}

.sb-brand strong {
  display: block;
  font-size: 0.96rem;
  line-height: 1.2;
}

.sb-brand small {
  font-size: 0.72rem;
  color: var(--gold-light);
}

.sb-live {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  margin: 0 0.35rem;
  padding: 0.38rem 0.7rem;
  border-radius: 999px;
  background: rgba(82, 209, 152, 0.08);
  border: 1px solid rgba(82, 209, 152, 0.22);
  font-size: 0.71rem;
  color: #79e6b4;
  width: fit-content;
}

.live-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #5ee0a4;
  box-shadow: 0 0 8px rgba(94, 224, 164, 0.8);
}

.sb-nav {
  display: flex;
  flex-direction: column;
  gap: 0.32rem;
  flex: 1;
}

.sb-nav button {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  width: 100%;
  padding: 0.72rem 0.85rem;
  border-radius: 11px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
  text-align: left;
  transition: background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease;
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

.nav-pill {
  margin-left: auto;
  padding: 0.12rem 0.5rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.08);
  color: var(--ink-muted);
}

.nav-pill.gold {
  background: rgba(212, 173, 85, 0.24);
  color: var(--gold-light);
}

.sb-footer {
  padding-top: 1rem;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.master-me {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  width: 100%;
  padding: 0.4rem 0.45rem;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.18s ease, border-color 0.18s ease;
}

.master-me:hover {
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
  font-size: 0.76rem;
  font-weight: 700;
  flex-shrink: 0;
}

.avatar-img-fill {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.avatar-circle.barber {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.18);
  color: var(--ink);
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
  padding: 0.58rem;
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
  gap: 0.85rem;
  padding: 0.9rem 1rem 0.85rem;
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

.mobile-live {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  color: #79e6b4 !important;
}

.signout-mini {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.8rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
}

.mobile-tabs {
  display: flex;
  gap: 0.45rem;
  overflow-x: auto;
  padding-bottom: 0.2rem;
}

.mobile-tabs button {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  padding: 0.5rem 0.85rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: #0c0c0c;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.76rem;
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
.console-content {
  flex: 1;
  min-width: 0;
}

.main-wrap {
  max-width: 1320px;
  margin: 0 auto;
  padding: clamp(1.15rem, 3vw, 2rem) clamp(1rem, 3vw, 2rem) 4rem;
  display: flex;
  flex-direction: column;
  gap: 1.35rem;
}

.page-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
}

.page-heading h1 {
  margin: 0;
  font-size: clamp(1.25rem, 2.5vw, 1.65rem);
  font-weight: 800;
}

.page-heading p {
  margin: 0.28rem 0 0;
  font-size: 0.82rem;
  color: var(--ink-muted);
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

.panel-box {
  padding: clamp(1rem, 3vw, 1.5rem);
  border-radius: 16px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.approval-banner {
  margin: 0;
  padding: 0.8rem 1rem;
  border-radius: 10px;
  background: rgba(212, 173, 85, 0.1);
  border: 1px solid rgba(212, 173, 85, 0.35);
  color: var(--gold-light);
  font-size: 0.84rem;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
}

.sub-hint {
  margin: 0.25rem 0 0;
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.toolbar-right {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  align-items: center;
}

.search-wrap {
  flex: 1;
  min-width: 220px;
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.62rem 0.9rem;
  border-radius: 10px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: var(--ink-muted);
}

.search-wrap input {
  flex: 1;
  min-width: 0;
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
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #050505;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.8rem;
}

.filter-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.filter-pills button {
  padding: 0.42rem 0.8rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.1);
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
  padding: 1.15rem 1.2rem;
  border-radius: 12px;
  background: #060606;
  border: 1px solid rgba(255, 255, 255, 0.08);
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

.user-head {
  display: flex;
  align-items: flex-start;
  gap: 0.8rem;
  min-width: 0;
}

.tags-inline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  margin-bottom: 0.22rem;
}

.code-tag {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--gold-light);
}

.time-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.28rem;
  font-size: 0.72rem;
  color: var(--ink-dim);
}

.role-badge {
  padding: 0.14rem 0.5rem;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.08);
  flex-shrink: 0;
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
  word-break: break-word;
}

.row-sub code {
  color: var(--gold-light);
}

.reason-note {
  margin: 0.4rem 0 0;
  font-size: 0.78rem;
  color: #f0b96b;
}

.shop-metrics-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.shop-metrics-strip span {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.28rem 0.65rem;
  border-radius: 999px;
  background: #0e0e0e;
  border: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.shop-metrics-strip .money-tag {
  color: #5ee0a4;
  border-color: rgba(82, 209, 152, 0.26);
}

.note-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.note-row input {
  flex: 1;
  min-width: 200px;
  padding: 0.55rem 0.8rem;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: #0c0c0c;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.8rem;
  outline: none;
}

.note-row input:focus {
  border-color: var(--gold);
}

.status-pill {
  padding: 0.28rem 0.7rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  border: 1px solid rgba(255, 255, 255, 0.12);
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
  padding: 0.48rem 0.85rem;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.14);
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
  padding: 2rem;
  text-align: center;
  color: var(--ink-muted);
  font-size: 0.88rem;
  border: 1px dashed rgba(255, 255, 255, 0.12);
  border-radius: 12px;
}

.empty-mini {
  padding: 1rem;
  border-radius: 10px;
  border: 1px dashed rgba(255, 255, 255, 0.12);
  color: var(--ink-muted);
  font-size: 0.8rem;
}

.credentials-card {
  padding: 1.2rem;
  border-radius: 14px;
  background: #050505;
  border: 1px solid rgba(212, 173, 85, 0.48);
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.cred-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.cred-head h3 {
  margin: 0.2rem 0 0;
  font-size: 1.05rem;
}

.cred-list {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.cred-item {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 0.65rem;
  padding: 0.75rem 0.9rem;
  border-radius: 10px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.cred-info {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  font-size: 0.82rem;
  color: var(--ink-muted);
}

.cred-info strong {
  color: var(--ink);
  font-size: 0.88rem;
}

.cred-info code {
  color: var(--ink);
}

.pass-highlight {
  color: var(--gold-light) !important;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.fail-list {
  margin: 0.45rem 0 0;
  padding-left: 1.15rem;
}

.close-mini {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: var(--ink-muted);
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.close-mini:hover {
  border-color: var(--gold);
  color: var(--gold-light);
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
  background: #060606;
  border: 1px solid var(--line-gold);
}

.inline-form h4,
.sub-block h4 {
  margin: 0;
  font-size: 0.9rem;
  color: var(--gold-light);
}

.sub-block-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.4rem;
}

.role-toggle {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.5rem;
  max-width: 760px;
}

@media (min-width: 640px) {
  .role-toggle {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .role-toggle.three-cols {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.detect-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  padding: 0.9rem 1.05rem;
  border-radius: 12px;
  background: rgba(212, 173, 85, 0.1);
  border: 1px solid rgba(212, 173, 85, 0.45);
  font-size: 0.82rem;
}

.detect-banner strong {
  display: block;
  color: var(--gold-light);
  margin-bottom: 0.15rem;
}

.detect-banner span {
  color: var(--ink);
}

.suggest-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.suggest-label {
  font-size: 0.74rem;
  color: var(--ink-muted);
  width: 100%;
}

.suggest-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.34rem 0.72rem;
  border-radius: 999px;
  border: 1px solid rgba(212, 173, 85, 0.4);
  background: rgba(212, 173, 85, 0.09);
  color: var(--gold-light);
  font-family: inherit;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
}

.suggest-chip small {
  color: var(--ink-muted);
  font-weight: 500;
}

.suggest-chip:hover {
  background: rgba(212, 173, 85, 0.18);
}

.role-toggle button {
  padding: 0.65rem 1rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #060606;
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
  grid-template-columns: minmax(0, 1fr);
  gap: 0.85rem;
}

@media (min-width: 680px) {
  .inline-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .field.full {
    grid-column: span 2;
  }
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  min-width: 0;
}

.field span {
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.inline-grid input,
.inline-grid select,
.modal-body input {
  width: 100%;
  min-width: 0;
  padding: 0.72rem 0.85rem;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #050505;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.86rem;
  outline: none;
}

.inline-grid input:focus,
.inline-grid select:focus,
.modal-body input:focus {
  border-color: var(--gold);
}

.pass-gen-row {
  display: flex;
  gap: 0.45rem;
  align-items: stretch;
}

.pass-gen-row input {
  flex: 1;
  min-width: 0;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--gold-light);
}

.gen-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0 0.78rem;
  border-radius: 9px;
  border: 1px solid rgba(212, 173, 85, 0.42);
  background: rgba(212, 173, 85, 0.12);
  color: var(--gold-light);
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
}

.gen-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.sub-block {
  padding: 1.1rem;
  border-radius: 12px;
  background: #060606;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.batch-barbers {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.batch-barber-card {
  padding: 0.95rem;
  border-radius: 10px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.12);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.batch-barber-card.muted {
  opacity: 0.55;
}

.batch-barber-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.check-label {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--gold-light);
  cursor: pointer;
}

.check-label input {
  width: 16px;
  height: 16px;
  accent-color: var(--gold);
}

.remove-mini {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: var(--ink-muted);
  display: grid;
  place-items: center;
  cursor: pointer;
}

.remove-mini:hover {
  color: #f39595;
  border-color: rgba(243, 149, 149, 0.45);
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

/* Modal de troca de senha */
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  background: rgba(0, 0, 0, 0.8);
  backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
}

.modal-card {
  width: 100%;
  max-width: 480px;
  border-radius: 18px;
  background: #0c0c0c;
  border: 1px solid rgba(212, 173, 85, 0.42);
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.92);
  overflow: hidden;
}

.modal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1.2rem 1.3rem 1rem;
  background: #111111;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.modal-head h3 {
  margin: 0.15rem 0 0;
  font-size: 1.05rem;
}

.modal-head p {
  margin: 0.25rem 0 0;
  font-size: 0.8rem;
  color: var(--ink-muted);
  word-break: break-word;
}

.modal-body {
  padding: 1.25rem 1.3rem 1.4rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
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
