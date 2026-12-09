<script setup lang="ts">
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  History,
  Image as ImageIcon,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Scissors,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  User,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-vue-next'
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import ClientAuthModal from '~/components/client/ClientAuthModal.vue'
import ClientSettingsSection, { type ClientProfileData } from '~/components/client/ClientSettingsSection.vue'
import GoldSparklesBackground from '~/components/landing/GoldSparklesBackground.vue'
import { useActionDialog } from '~/composables/useActionDialog'
import { useSupabase } from '~/composables/useSupabase'

interface PublicShop {
  id: string
  slug: string
  name: string
  tagline: string | null
  address: string
  city: string
  phone_whatsapp: string
  logo_url: string | null
  cover_url: string | null
  gallery_urls: string[]
  accent_color: string
}

interface PublicService {
  id: string
  name: string
  description: string | null
  duration_minutes: number
  price_cents: number
  image_url: string | null
}

interface PublicBarber {
  id: string
  barber_id: string
  display_name: string
  avatar_url: string | null
  specialty: string | null
  work_days: number[]
  work_start: string
  work_end: string
  lunch_start: string | null
  lunch_end: string | null
  blocked_dates: string[]
}

interface BusySlot {
  barber_id: string
  scheduled_at: string
  duration_minutes: number
}

interface ShopApiResponse {
  status: 'active' | 'unavailable' | 'not_found'
  shopName?: string
  shop?: PublicShop
  services?: PublicService[]
  barbers?: PublicBarber[]
  busySlots?: BusySlot[]
}

interface ConfirmedBooking {
  id: string
  scheduled_at: string
  duration_minutes: number
  price_cents: number
  status: string
  service_name: string
  barber_name: string
  client_name: string
  shop_name: string
  shop_whatsapp: string
  shop_address: string
  shop_city: string
}

interface ClientMeResponse {
  client: ClientProfileData
  appointments: Array<{
    id: string
    barber_id: string
    service_id: string
    scheduled_at: string
    duration_minutes: number
    price_cents: number
    status: 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show'
    notes: string | null
    rejection_reason: string | null
    service_name: string
    service_image: string | null
    barber_name: string
    barber_avatar: string | null
  }>
  stats: {
    totalCount: number
    pendingCount: number
    confirmedCount: number
    completedCount: number
    totalSpentCents: number
    favoriteBarber: { name: string; avatar_url: string | null; count: number } | null
    favoriteService: { name: string; count: number } | null
  }
}

const route = useRoute()
const slug = computed(() => String(route.params.slug || '').trim().toLowerCase())

const { data: pageData, pending, refresh } = await useAsyncData<ShopApiResponse>(
  () => `public-shop-${slug.value}`,
  () => $fetch<ShopApiResponse>(`/api/public/shop/${encodeURIComponent(slug.value)}`),
  { watch: [slug] },
)

const shop = computed(() => pageData.value?.shop ?? null)
const services = computed(() => pageData.value?.services ?? [])
const barbers = computed(() => pageData.value?.barbers ?? [])
const busySlots = computed(() => pageData.value?.busySlots ?? [])

useHead(() => ({
  title: shop.value ? `${shop.value.name} — Agendamento Online` : 'Agendamento Online',
}))

// Sessão & Conta do Cliente (E-mail/Senha ou Google)
const isHydrated = ref(false)
const activeView = ref<'book' | 'account' | 'settings'>('book')
const historyFilter = ref<'all' | 'upcoming' | 'completed' | 'cancelled'>('all')
const authModalOpen = ref(false)
const clientSessionToken = ref<string | null>(null)
const clientAccount = ref<ClientMeResponse | null>(null)
const loadingAccount = ref(false)
const cancellingId = ref<string | null>(null)

// Estado do fluxo de agendamento
const step = ref<1 | 2 | 3 | 4>(1)
const selectedServiceId = ref('')
const selectedBarberId = ref('')
const selectedDateKey = ref('')
const selectedSlotIso = ref('')
const serviceSearch = ref('')
const barberSearch = ref('')
const lightboxUrl = ref<string | null>(null)

const clientForm = reactive({
  name: '',
  phone: '',
  notes: '',
})

const booking = ref(false)
const bookingErr = ref('')
const confirmedBooking = ref<ConfirmedBooking | null>(null)

const isClientLoggedIn = computed(() => !!clientSessionToken.value)
const selectedService = computed(() => services.value.find((s) => s.id === selectedServiceId.value) ?? null)
const selectedBarber = computed(() => barbers.value.find((b) => b.barber_id === selectedBarberId.value) ?? null)

const filteredServices = computed(() => {
  const q = serviceSearch.value.trim().toLowerCase()
  if (!q) return services.value
  return services.value.filter(
    (s) =>
      s.name.toLowerCase().includes(q) ||
      (s.description?.toLowerCase().includes(q) ?? false),
  )
})

const filteredBarbers = computed(() => {
  const q = barberSearch.value.trim().toLowerCase()
  if (!q) return barbers.value
  return barbers.value.filter(
    (b) =>
      b.display_name.toLowerCase().includes(q) ||
      (b.specialty?.toLowerCase().includes(q) ?? false),
  )
})

const dayLabelByNum: Record<number, string> = {
  1: 'Seg',
  2: 'Ter',
  3: 'Qua',
  4: 'Qui',
  5: 'Sex',
  6: 'Sáb',
  0: 'Dom',
}
const dayOrderMonSun = [1, 2, 3, 4, 5, 6, 0]

function formatWorkDays(days: number[]): string {
  if (!days || days.length === 0) return 'Consulte horários'
  return dayOrderMonSun
    .filter((d) => days.includes(d))
    .map((d) => dayLabelByNum[d])
    .join(', ')
}

function formatWorkRange(days: number[]): string {
  if (!days || days.length === 0) return 'Horário flexível'
  const ordered = dayOrderMonSun.filter((d) => days.includes(d))
  if (ordered.length === 7) return 'Todos os dias'
  if (ordered.length >= 3) {
    const first = ordered[0]!
    const last = ordered[ordered.length - 1]!
    const firstIdx = dayOrderMonSun.indexOf(first)
    const lastIdx = dayOrderMonSun.indexOf(last)
    if (lastIdx - firstIdx + 1 === ordered.length) {
      return `${dayLabelByNum[first]} a ${dayLabelByNum[last]}`
    }
  }
  return ordered.map((d) => dayLabelByNum[d]).join(', ')
}

function trimSeconds(hhmm: string | null | undefined): string {
  if (!hhmm) return '09:00'
  return hhmm.slice(0, 5)
}

function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase() || 'C'
}

function shopMonogram(name: string): string {
  const cleaned = name
    .trim()
    .replace(/^(barbearia|studio|sal[aã]o|espa[cç]o)\s+/i, '')
    .trim()
  const parts = (cleaned || name).split(/\s+/).filter((p) => p !== '&' && p.length > 1)
  if (parts.length >= 2) {
    return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase()
  }
  return (cleaned || name).slice(0, 2).toUpperCase()
}

function firstNameOf(name: string): string {
  return name.trim().split(/\s+/)[0] || name
}

function toDateKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parseMinutes(hhmm: string | null | undefined): number | null {
  if (!hhmm) return null
  const [h, m] = hhmm.split(':').map((x) => Number.parseInt(x, 10))
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null
  return h * 60 + m
}

function waUrl(phone: string, text = ''): string {
  const digits = phone.replace(/\D/g, '')
  const withCountry = digits.startsWith('55') ? digits : `55${digits}`
  return text ? `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}` : `https://wa.me/${withCountry}`
}

const mapsUrl = computed(() => {
  if (!shop.value) return '#'
  const q = [shop.value.name, shop.value.address, shop.value.city].filter(Boolean).join(', ')
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
})

// Informações agregadas da barbearia para chamar a atenção do cliente
const lowestPriceCents = computed(() => {
  if (services.value.length === 0) return null
  return Math.min(...services.value.map((s) => s.price_cents))
})

const shopHoursInfo = computed(() => {
  if (barbers.value.length === 0) {
    return {
      daysLabel: 'Agendamento Online',
      hoursLabel: '24 horas pelo site',
      isOpenNow: false,
      closingAt: '',
    }
  }

  const allDaysSet = new Set<number>()
  let earliestStart = 24 * 60
  let latestEnd = 0

  for (const b of barbers.value) {
    for (const d of b.work_days ?? []) allDaysSet.add(d)
    const s = parseMinutes(b.work_start)
    const e = parseMinutes(b.work_end)
    if (s !== null && s < earliestStart) earliestStart = s
    if (e !== null && e > latestEnd) latestEnd = e
  }

  if (earliestStart === 24 * 60) earliestStart = 9 * 60
  if (latestEnd === 0) latestEnd = 19 * 60

  const toHHMM = (min: number) =>
    `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

  if (!isHydrated.value) {
    return {
      daysLabel: formatWorkRange(Array.from(allDaysSet)),
      hoursLabel: `${toHHMM(earliestStart)} às ${toHHMM(latestEnd)}`,
      isOpenNow: false,
      closingAt: '',
    }
  }

  const now = new Date()
  const todayWeekday = now.getDay()
  const todayKey = toDateKey(now)
  const nowMin = now.getHours() * 60 + now.getMinutes()

  const activeToday = barbers.value.filter(
    (b) => (b.work_days ?? []).includes(todayWeekday) && !(b.blocked_dates ?? []).includes(todayKey),
  )

  const openBarbersNow = activeToday.filter((b) => {
    const s = parseMinutes(b.work_start) ?? 9 * 60
    const e = parseMinutes(b.work_end) ?? 19 * 60
    return nowMin >= s && nowMin < e
  })

  const closingMin = openBarbersNow.reduce((max, b) => Math.max(max, parseMinutes(b.work_end) ?? 19 * 60), 0)

  return {
    daysLabel: formatWorkRange(Array.from(allDaysSet)),
    hoursLabel: `${toHHMM(earliestStart)} às ${toHHMM(latestEnd)}`,
    isOpenNow: openBarbersNow.length > 0,
    closingAt: closingMin > 0 ? toHHMM(closingMin) : '',
  }
})

// Verifica próximo dia disponível de um barbeiro (para mostrar badge nos cards da equipe)
function nextAvailabilityLabel(barber: PublicBarber): { text: string; tone: 'now' | 'soon' | 'off' } {
  if (!isHydrated.value) {
    return { text: 'Ver agenda', tone: 'soon' }
  }
  const days = barber.work_days ?? []
  const blocked = new Set(barber.blocked_dates ?? [])
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const sampleSrv: PublicService = selectedService.value ??
    services.value[0] ?? {
      id: 'default',
      name: 'Corte',
      description: null,
      duration_minutes: 30,
      price_cents: 0,
      image_url: null,
    }

  for (let i = 0; i < 10; i++) {
    const d = new Date(today)
    d.setDate(today.getDate() + i)
    const key = toDateKey(d)
    if (!days.includes(d.getDay()) || blocked.has(key)) continue
    const free = computeSlotsForDay(barber, sampleSrv, key).some((s) => !s.busy)
    if (free) {
      if (i === 0) return { text: 'Disponível hoje', tone: 'now' }
      if (i === 1) return { text: 'Próximo: Amanhã', tone: 'soon' }
      return { text: `Próximo: ${dayLabelByNum[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}`, tone: 'soon' }
    }
  }
  return { text: 'Agenda cheia', tone: 'off' }
}

async function loadClientSession() {
  if (!import.meta.client || loadingAccount.value) return
  const supabase = useSupabase()
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token ?? null
  clientSessionToken.value = token

  if (!token) {
    clientAccount.value = null
    return
  }

  loadingAccount.value = true
  try {
    const me = await $fetch<ClientMeResponse>(`/api/public/client-me?slug=${encodeURIComponent(slug.value)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    clientAccount.value = me
    if (me.client.full_name) clientForm.name = me.client.full_name
    if (me.client.phone_whatsapp) clientForm.phone = me.client.phone_whatsapp
    if (me.client.notes && !clientForm.notes) clientForm.notes = me.client.notes
  } catch {
    clientAccount.value = null
  } finally {
    loadingAccount.value = false
  }
}

async function handleClientSignOut() {
  const supabase = useSupabase()
  await supabase.auth.signOut()
  clientSessionToken.value = null
  clientAccount.value = null
  clientForm.name = ''
  clientForm.phone = ''
  activeView.value = 'book'
}

const { askConfirm } = useActionDialog()

async function handleCancelOwnAppointment(id: string) {
  if (!clientSessionToken.value || cancellingId.value) return
  const ok = await askConfirm({
    title: 'Cancelar Agendamento',
    description: 'Deseja realmente cancelar este horário? O espaço ficará livre novamente na agenda do barbeiro.',
    confirmLabel: 'Confirmar Cancelamento',
    tone: 'danger',
  })
  if (!ok) return
  cancellingId.value = id
  try {
    await $fetch('/api/public/client-cancel', {
      method: 'POST',
      headers: { Authorization: `Bearer ${clientSessionToken.value}` },
      body: { appointment_id: id },
    })
    await Promise.all([loadClientSession(), refresh()])
  } finally {
    cancellingId.value = null
  }
}

let authSub: { unsubscribe: () => void } | null = null

onMounted(async () => {
  isHydrated.value = true
  await loadClientSession()
  const supabase = useSupabase()
  const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
    if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
      if (session?.access_token && session.access_token !== clientSessionToken.value) {
        await loadClientSession()
      }
      authModalOpen.value = false
    } else if (event === 'SIGNED_OUT') {
      clientSessionToken.value = null
      clientAccount.value = null
    }
  })
  authSub = data.subscription
})

onUnmounted(() => {
  authSub?.unsubscribe()
  authSub = null
})

function computeSlotsForDay(barber: PublicBarber, srv: PublicService, dateKey: string) {
  const startMin = parseMinutes(barber.work_start) ?? 9 * 60
  const endMin = parseMinutes(barber.work_end) ?? 19 * 60
  const lunchStart = parseMinutes(barber.lunch_start)
  const lunchEnd = parseMinutes(barber.lunch_end)
  const dur = srv.duration_minutes || 30

  const [y, m, day] = dateKey.split('-').map((n) => Number.parseInt(n, 10))
  const nowMs = Date.now() + 10 * 60 * 1000

  const barberBusy = busySlots.value
    .filter((slot) => slot.barber_id === barber.barber_id)
    .map((slot) => {
      const s = new Date(slot.scheduled_at).getTime()
      return { start: s, end: s + (slot.duration_minutes || 30) * 60 * 1000 }
    })

  const slots: Array<{ label: string; iso: string; busy: boolean; hour: number }> = []
  for (let min = startMin; min + dur <= endMin; min += 30) {
    if (lunchStart !== null && lunchEnd !== null && min < lunchEnd && min + dur > lunchStart) continue
    const slotDate = new Date(y!, m! - 1, day!, Math.floor(min / 60), min % 60, 0, 0)
    const slotStartMs = slotDate.getTime()
    const slotEndMs = slotStartMs + dur * 60 * 1000
    if (slotStartMs < nowMs) continue

    const isBusy = barberBusy.some((b) => slotStartMs < b.end && slotEndMs > b.start)
    const hour = Math.floor(min / 60)
    const hh = String(hour).padStart(2, '0')
    const mm = String(min % 60).padStart(2, '0')
    slots.push({ label: `${hh}:${mm}`, iso: slotDate.toISOString(), busy: isBusy, hour })
  }
  return slots
}

const next14Days = computed(() => {
  const barber = selectedBarber.value
  const srv = selectedService.value
  const barberDays = barber?.work_days ?? [1, 2, 3, 4, 5, 6]
  const blocked = new Set(barber?.blocked_dates ?? [])
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  return Array.from({ length: 14 }, (_, idx) => {
    const d = new Date(today)
    d.setDate(today.getDate() + idx)
    const key = toDateKey(d)
    const weekday = d.getDay()
    const isOffDay = !barberDays.includes(weekday)
    const isBlockedDate = blocked.has(key)

    let isFull = false
    if (!isOffDay && !isBlockedDate && barber && srv) {
      const daySlots = computeSlotsForDay(barber, srv, key)
      isFull = daySlots.length === 0 || daySlots.every((s) => s.busy)
    }

    const available = !isOffDay && !isBlockedDate && !isFull
    const statusText = isBlockedDate
      ? 'Indisponível'
      : isOffDay
        ? 'Não trabalha'
        : isFull
          ? 'Lotado'
          : d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')

    return {
      key,
      weekdayLabel: idx === 0 ? 'Hoje' : idx === 1 ? 'Amanhã' : dayLabelByNum[weekday],
      dayNum: String(d.getDate()).padStart(2, '0'),
      statusText,
      available,
      isBlockedDate,
      isOffDay,
      isFull,
    }
  })
})

watch(selectedBarber, (b) => {
  if (!b) return
  selectedSlotIso.value = ''
  const firstOpen = next14Days.value.find((d) => d.available)
  selectedDateKey.value = firstOpen?.key ?? next14Days.value[0]?.key ?? ''
})

const availableSlots = computed(() => {
  const barber = selectedBarber.value
  const srv = selectedService.value
  if (!barber || !srv || !selectedDateKey.value) return []
  const dayObj = next14Days.value.find((d) => d.key === selectedDateKey.value)
  if (!dayObj || dayObj.isOffDay || dayObj.isBlockedDate) return []
  return computeSlotsForDay(barber, srv, selectedDateKey.value)
})

const groupedSlots = computed(() => {
  const groups = [
    { key: 'morning', label: 'Manhã', items: availableSlots.value.filter((s) => s.hour < 12) },
    { key: 'afternoon', label: 'Tarde', items: availableSlots.value.filter((s) => s.hour >= 12 && s.hour < 18) },
    { key: 'evening', label: 'Noite', items: availableSlots.value.filter((s) => s.hour >= 18) },
  ]
  return groups.filter((g) => g.items.length > 0)
})

function scrollToSection(id: string) {
  activeView.value = 'book'
  if (import.meta.client) {
    requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }
}

function chooseService(id: string) {
  selectedServiceId.value = id
  selectedSlotIso.value = ''
  step.value = selectedBarberId.value ? 3 : 2
}

function chooseBarber(barberId: string) {
  selectedBarberId.value = barberId
  selectedSlotIso.value = ''
  step.value = 3
}

function startBookingWithBarber(barberId: string) {
  selectedBarberId.value = barberId
  selectedSlotIso.value = ''
  step.value = selectedServiceId.value ? 3 : 1
  scrollToSection('agendar')
}

function chooseSlot(iso: string) {
  selectedSlotIso.value = iso
  bookingErr.value = ''
  step.value = 4
}

function formatFullDateTime(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function apptStatusLabel(status: string): string {
  if (status === 'pending') return 'Aguardando confirmação'
  if (status === 'confirmed') return 'Confirmado'
  if (status === 'completed') return 'Concluído'
  if (status === 'no_show') return 'Não compareceu'
  return 'Recusado / Cancelado'
}

async function handleConfirmBooking() {
  if (booking.value || !shop.value || !selectedService.value || !selectedBarber.value || !selectedSlotIso.value) return
  bookingErr.value = ''

  if (!clientSessionToken.value) {
    authModalOpen.value = true
    return
  }

  if (clientForm.name.trim().length < 2 || clientForm.phone.replace(/\D/g, '').length < 8) {
    bookingErr.value = 'Preencha seu nome completo e um WhatsApp válido.'
    return
  }

  booking.value = true
  try {
    const res = await $fetch<{ ok: boolean; booking: ConfirmedBooking }>('/api/public/book', {
      method: 'POST',
      headers: { Authorization: `Bearer ${clientSessionToken.value}` },
      body: {
        slug: shop.value.slug,
        service_id: selectedService.value.id,
        barber_id: selectedBarber.value.barber_id,
        scheduled_at: selectedSlotIso.value,
        client_name: clientForm.name.trim(),
        client_phone: clientForm.phone.trim(),
        notes: clientForm.notes.trim() || undefined,
      },
    })

    confirmedBooking.value = res.booking
    await Promise.all([refresh(), loadClientSession()])
    scrollToSection('topo')
  } catch (err: unknown) {
    bookingErr.value =
      (err as { data?: { statusMessage?: string }; statusMessage?: string })?.data?.statusMessage ||
      (err as { statusMessage?: string })?.statusMessage ||
      'Não foi possível enviar sua solicitação. Tente escolher outro horário.'
  } finally {
    booking.value = false
  }
}

const confirmWhatsappUrl = computed(() => {
  const b = confirmedBooking.value
  if (!b) return ''
  const msg = [
    `Olá, ${b.shop_name}! Solicitei um agendamento pelo site e estou aguardando a confirmação:`,
    '',
    `Cliente: ${b.client_name}`,
    `Serviço: ${b.service_name} (${formatMoney(b.price_cents)})`,
    `Profissional: ${b.barber_name}`,
    `Data e horário: ${formatFullDateTime(b.scheduled_at)}`,
  ].join('\n')
  return waUrl(b.shop_whatsapp, msg)
})

function resetForNewBooking() {
  confirmedBooking.value = null
  selectedServiceId.value = ''
  selectedBarberId.value = ''
  selectedSlotIso.value = ''
  clientForm.notes = clientAccount.value?.client.notes || ''
  bookingErr.value = ''
  step.value = 1
  activeView.value = 'book'
  scrollToSection('agendar')
}

function quickBookService(serviceId: string) {
  confirmedBooking.value = null
  selectedServiceId.value = serviceId
  selectedBarberId.value = ''
  selectedSlotIso.value = ''
  step.value = 2
  activeView.value = 'book'
  scrollToSection('agendar')
}

const nextUpcomingAppointment = computed(() => {
  const list = clientAccount.value?.appointments ?? []
  const now = Date.now() - 30 * 60 * 1000
  const upcoming = list
    .filter((a) => (a.status === 'pending' || a.status === 'confirmed') && new Date(a.scheduled_at).getTime() >= now)
    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())
  return upcoming[0] ?? null
})

const filteredClientAppointments = computed(() => {
  const list = clientAccount.value?.appointments ?? []
  if (historyFilter.value === 'upcoming') {
    return list.filter((a) => a.status === 'pending' || a.status === 'confirmed')
  }
  if (historyFilter.value === 'completed') {
    return list.filter((a) => a.status === 'completed')
  }
  if (historyFilter.value === 'cancelled') {
    return list.filter((a) => a.status === 'cancelled' || a.status === 'no_show')
  }
  return list
})

const averageTicketCents = computed(() => {
  const stats = clientAccount.value?.stats
  if (!stats || stats.completedCount <= 0) return 0
  return Math.round(stats.totalSpentCents / stats.completedCount)
})
</script>

<template>
  <div id="topo" class="storefront-root" :style="{ '--brand': shop?.accent_color || '#D4AD55' }">
    <!-- Animação de brilhos dourados flutuantes no fundo -->
    <GoldSparklesBackground />

    <!-- Carregando -->
    <div v-if="pending" class="state-screen">
      <Loader2 :size="28" class="spin brand-txt" />
      <p>Carregando barbearia...</p>
    </div>

    <!-- Barbearia não encontrada -->
    <div v-else-if="!pageData || pageData.status === 'not_found'" class="state-screen">
      <div class="state-card">
        <Store :size="30" class="brand-txt" />
        <h1>Barbearia não encontrada</h1>
        <p>Verifique se o link foi copiado corretamente ou peça o link atualizado diretamente para a sua barbearia.</p>
      </div>
    </div>

    <!-- Barbearia pausada / bloqueada -->
    <div v-else-if="pageData.status === 'unavailable'" class="state-screen">
      <div class="state-card">
        <Store :size="30" class="brand-txt" />
        <h1>{{ pageData.shopName || 'Agendamento indisponível' }}</h1>
        <p>O agendamento online desta barbearia está temporariamente pausado. Entre em contato diretamente com a unidade.</p>
      </div>
    </div>

    <!-- PÁGINA EXCLUSIVA DA BARBEARIA -->
    <template v-else-if="shop">
      <!-- NAVBAR GLASS MINIMALISTA FIXA -->
      <header class="sf-navbar">
        <div class="sf-container nav-row">
          <button type="button" class="nav-brand" @click="scrollToSection('topo')">
            <span class="nav-logo">
              <img v-if="shop.logo_url" :src="shop.logo_url" :alt="shop.name" />
              <template v-else>{{ shopMonogram(shop.name) }}</template>
            </span>
            <span class="nav-brand-txt">
              <strong>{{ shop.name }}</strong>
              <small>{{ shop.city }}</small>
            </span>
          </button>

          <nav class="nav-links" aria-label="Navegação da barbearia">
            <button
              type="button"
              :class="{ active: activeView === 'book' }"
              @click="scrollToSection('agendar')"
            >
              Agendar
            </button>
            <button
              v-if="barbers.length > 0 && activeView === 'book'"
              type="button"
              class="hide-sm"
              @click="scrollToSection('equipe')"
            >
              Equipe
            </button>
            <button
              v-if="shop.gallery_urls.length > 0 && activeView === 'book'"
              type="button"
              class="hide-sm"
              @click="scrollToSection('espaco')"
            >
              Espaço
            </button>
            <button
              type="button"
              :class="{ active: activeView === 'account' }"
              @click="isClientLoggedIn ? (activeView = 'account') : (authModalOpen = true)"
            >
              <History :size="13" />
              <span>Meus Horários{{ clientAccount?.stats.totalCount ? ` (${clientAccount.stats.totalCount})` : '' }}</span>
            </button>
            <button
              v-if="isClientLoggedIn"
              type="button"
              aria-label="Configurações"
              :class="{ active: activeView === 'settings' }"
              @click="activeView = 'settings'"
            >
              <Settings :size="13" />
              <span>Configurações</span>
            </button>
          </nav>

          <div class="nav-auth">
            <button v-if="!isClientLoggedIn" type="button" class="auth-pill" @click="authModalOpen = true">
              <LogIn :size="13" />
              <span>Entrar</span>
            </button>
            <div v-else class="logged-pill">
              <button
                type="button"
                class="logged-profile-btn"
                title="Abrir Configurações da Conta"
                @click="activeView = 'settings'"
              >
                <span class="mini-av">
                  <img v-if="clientAccount?.client.avatar_url" :src="clientAccount.client.avatar_url" alt="" />
                  <template v-else>{{ initialsOf(clientAccount?.client.full_name || 'C') }}</template>
                </span>
                <span class="logged-name">{{ firstNameOf(clientAccount?.client.full_name || 'Conta') }}</span>
              </button>
              <button type="button" class="out-ico" title="Sair da conta" @click="handleClientSignOut">
                <LogOut :size="13" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main class="sf-main">
        <!-- ======================================================= -->
        <!-- VISÃO 1A: CONFIGURAÇÕES DA CONTA DO CLIENTE             -->
        <!-- ======================================================= -->
        <div v-if="activeView === 'settings' && clientAccount && clientSessionToken" class="sf-container section-block">
          <ClientSettingsSection
            :slug="shop.slug"
            :shop-name="shop.name"
            :session-token="clientSessionToken"
            :client="clientAccount.client"
            @updated="loadClientSession"
            @back="activeView = 'account'"
            @signout="handleClientSignOut"
          />
        </div>

        <!-- ======================================================= -->
        <!-- VISÃO 1B: CONTA & HISTÓRICO DO CLIENTE                  -->
        <!-- ======================================================= -->
        <section v-else-if="activeView === 'account'" class="sf-container section-block account-view">
          <div class="acc-header">
            <div>
              <span class="kicker-pill"><History :size="12" /> Minha Conta</span>
              <h1>Meus Agendamentos</h1>
              <p class="muted-lead">
                Acompanhe seus horários, histórico de cortes, valores pagos e dados do seu perfil na {{ shop.name }}.
              </p>
            </div>
            <div class="acc-header-actions">
              <button type="button" class="btn-glass" @click="activeView = 'settings'">
                <Settings :size="15" />
                <span>Configurações</span>
              </button>
              <button type="button" class="cta-gold" @click="resetForNewBooking">
                <CalendarPlus :size="15" />
                <span>Novo Agendamento</span>
              </button>
            </div>
          </div>

          <div v-if="loadingAccount" class="glass-card empty-box">
            <Loader2 :size="20" class="spin brand-txt" />
          </div>

          <template v-else-if="clientAccount">
            <!-- CARD DE PERFIL DO CLIENTE -->
            <article class="glass-card client-profile-banner">
              <div class="cpb-left">
                <button type="button" class="cpb-avatar" title="Alterar foto nas Configurações" @click="activeView = 'settings'">
                  <img v-if="clientAccount.client.avatar_url" :src="clientAccount.client.avatar_url" :alt="clientAccount.client.full_name" />
                  <span v-else>{{ initialsOf(clientAccount.client.full_name || 'C') }}</span>
                </button>
                <div class="cpb-info">
                  <div class="cpb-title-row">
                    <h2>{{ clientAccount.client.full_name || 'Cliente' }}</h2>
                    <span class="provider-badge">
                      {{
                        clientAccount.client.provider === 'google' || clientAccount.client.providers?.includes('google')
                          ? 'Conta Google'
                          : 'E-mail e Senha'
                      }}
                    </span>
                  </div>
                  <div class="cpb-meta-row">
                    <span>{{ clientAccount.client.email }}</span>
                    <span v-if="clientAccount.client.phone_whatsapp" class="cpb-phone">
                      <Phone :size="12" class="brand-txt" /> {{ clientAccount.client.phone_whatsapp }}
                    </span>
                    <button v-else type="button" class="cpb-nudge" @click="activeView = 'settings'">
                      + Adicionar WhatsApp
                    </button>
                  </div>
                  <p v-if="clientAccount.client.notes" class="cpb-notes">
                    Preferência salva: <em>"{{ clientAccount.client.notes }}"</em>
                  </p>
                </div>
              </div>

              <button type="button" class="btn-glass sm" @click="activeView = 'settings'">
                <Settings :size="13" />
                <span>Editar foto, nome ou senha</span>
              </button>
            </article>

            <!-- DESTAQUE DO PRÓXIMO AGENDAMENTO (SE HOUVER) -->
            <article v-if="nextUpcomingAppointment" class="glass-card next-appt-spotlight">
              <div class="nas-head">
                <span class="kicker-pill"><Sparkles :size="11" /> Próximo Horário</span>
                <span class="status-pill" :class="nextUpcomingAppointment.status">
                  {{ apptStatusLabel(nextUpcomingAppointment.status) }}
                </span>
              </div>
              <div class="nas-body">
                <div>
                  <h3>{{ nextUpcomingAppointment.service_name }}</h3>
                  <p>
                    <strong class="brand-txt">{{ formatFullDateTime(nextUpcomingAppointment.scheduled_at) }}</strong>
                    · Com <strong>{{ nextUpcomingAppointment.barber_name }}</strong> ·
                    {{ formatMoney(nextUpcomingAppointment.price_cents) }}
                  </p>
                </div>
                <div class="nas-actions">
                  <a :href="mapsUrl" target="_blank" rel="noopener noreferrer" class="btn-glass sm">
                    <Navigation :size="13" /> Como chegar
                  </a>
                  <a
                    :href="waUrl(shop.phone_whatsapp, `Olá ${shop.name}, sobre meu horário de ${formatFullDateTime(nextUpcomingAppointment.scheduled_at)}!`)"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="btn-glass sm"
                  >
                    <MessageCircle :size="13" /> WhatsApp
                  </a>
                </div>
              </div>
            </article>

            <!-- 4 KPIS INFORMATIVOS -->
            <div class="acc-kpis">
              <article class="glass-card acc-kpi">
                <span><Calendar :size="13" class="brand-txt" /> Agendamentos</span>
                <strong>{{ clientAccount.stats.totalCount }}</strong>
                <small v-if="clientAccount.stats.pendingCount || clientAccount.stats.confirmedCount">
                  {{ clientAccount.stats.pendingCount }} aguardando · {{ clientAccount.stats.confirmedCount }}
                  {{ clientAccount.stats.confirmedCount === 1 ? 'confirmado' : 'confirmados' }}
                </small>
                <small v-else>Nenhum horário ativo agora</small>
              </article>

              <article class="glass-card acc-kpi">
                <span><CheckCircle2 :size="13" class="ok-txt" /> Cortes concluídos</span>
                <strong class="ok-txt">{{ clientAccount.stats.completedCount }}</strong>
                <small v-if="clientAccount.stats.favoriteService">
                  Mais feito: {{ clientAccount.stats.favoriteService.name }}
                </small>
                <small v-else>Seu histórico aparece aqui</small>
              </article>

              <article class="glass-card acc-kpi">
                <span><Star :size="13" class="brand-txt" /> Barbeiro favorito</span>
                <div v-if="clientAccount.stats.favoriteBarber" class="fav-barber-row">
                  <span class="fav-av">
                    <img
                      v-if="clientAccount.stats.favoriteBarber.avatar_url"
                      :src="clientAccount.stats.favoriteBarber.avatar_url"
                      alt=""
                    />
                    <template v-else>{{ initialsOf(clientAccount.stats.favoriteBarber.name) }}</template>
                  </span>
                  <strong>{{ firstNameOf(clientAccount.stats.favoriteBarber.name) }}</strong>
                </div>
                <strong v-else class="kpi-muted-val">—</strong>
                <small v-if="clientAccount.stats.favoriteBarber">
                  {{ clientAccount.stats.favoriteBarber.count }}
                  {{ clientAccount.stats.favoriteBarber.count === 1 ? 'agendamento' : 'agendamentos' }}
                </small>
                <small v-else>Escolha no 1º corte</small>
              </article>

              <article class="glass-card acc-kpi gold-accent">
                <span><Wallet :size="13" class="brand-txt" /> Total investido</span>
                <strong class="brand-txt">{{ formatMoney(clientAccount.stats.totalSpentCents) }}</strong>
                <small v-if="averageTicketCents > 0">Ticket médio: {{ formatMoney(averageTicketCents) }}</small>
                <small v-else>Valores pagos na unidade</small>
              </article>
            </div>

            <!-- HISTÓRICO OU SUGESTÕES PARA O PRIMEIRO AGENDAMENTO -->
            <div v-if="clientAccount.appointments.length === 0" class="glass-card onboarding-empty">
              <div class="oe-head">
                <div>
                  <h3>Comece seu histórico na {{ shop.name }}</h3>
                  <p>
                    Você ainda não reservou nenhum horário por aqui. Escolha um dos serviços abaixo para agendar em segundos:
                  </p>
                </div>
                <button type="button" class="cta-gold" @click="resetForNewBooking">
                  <CalendarPlus :size="14" /> Ver agenda completa
                </button>
              </div>

              <div v-if="services.length > 0" class="quick-srv-grid">
                <button
                  v-for="srv in services.slice(0, 4)"
                  :key="srv.id"
                  type="button"
                  class="quick-srv-card"
                  @click="quickBookService(srv.id)"
                >
                  <div class="qsc-thumb">
                    <img v-if="srv.image_url" :src="srv.image_url" :alt="srv.name" />
                    <Scissors v-else :size="16" class="brand-txt" />
                  </div>
                  <div class="qsc-info">
                    <strong>{{ srv.name }}</strong>
                    <span>{{ srv.duration_minutes }} min · <b class="brand-txt">{{ formatMoney(srv.price_cents) }}</b></span>
                  </div>
                  <ArrowRight :size="15" class="brand-txt" />
                </button>
              </div>
            </div>

            <template v-else>
              <div class="hist-toolbar">
                <h3>Histórico Completo</h3>
                <div class="hist-filters">
                  <button type="button" :class="{ active: historyFilter === 'all' }" @click="historyFilter = 'all'">
                    Todos ({{ clientAccount.appointments.length }})
                  </button>
                  <button type="button" :class="{ active: historyFilter === 'upcoming' }" @click="historyFilter = 'upcoming'">
                    Próximos
                  </button>
                  <button type="button" :class="{ active: historyFilter === 'completed' }" @click="historyFilter = 'completed'">
                    Concluídos
                  </button>
                  <button type="button" :class="{ active: historyFilter === 'cancelled' }" @click="historyFilter = 'cancelled'">
                    Cancelados
                  </button>
                </div>
              </div>

              <div v-if="filteredClientAppointments.length === 0" class="glass-card empty-box">
                Nenhum agendamento encontrado nesse filtro.
              </div>

              <div v-else class="hist-list">
                <article v-for="a in filteredClientAppointments" :key="a.id" class="glass-card hist-card">
                  <div class="hist-main">
                    <div v-if="a.service_image" class="hist-thumb">
                      <img :src="a.service_image" :alt="a.service_name" />
                    </div>
                    <div v-else class="hist-thumb placeholder">
                      <Scissors :size="18" class="brand-txt" />
                    </div>
                    <div class="hist-info">
                      <div class="hist-top">
                        <span class="hist-date">{{ formatFullDateTime(a.scheduled_at) }}</span>
                        <span class="status-pill" :class="a.status">{{ apptStatusLabel(a.status) }}</span>
                      </div>
                      <h3>{{ a.service_name }}</h3>
                      <p class="hist-sub">
                        Com <strong>{{ a.barber_name }}</strong> · {{ a.duration_minutes }} min ·
                        <strong class="brand-txt">{{ formatMoney(a.price_cents) }}</strong>
                      </p>
                      <p v-if="a.notes" class="hist-note">Obs.: {{ a.notes }}</p>
                      <p v-if="a.rejection_reason" class="reject-note">Motivo informado: {{ a.rejection_reason }}</p>
                    </div>
                  </div>

                  <div class="hist-actions">
                    <button
                      v-if="a.status === 'pending' || a.status === 'confirmed'"
                      type="button"
                      class="btn-danger-ghost"
                      :disabled="cancellingId === a.id"
                      @click="handleCancelOwnAppointment(a.id)"
                    >
                      <XCircle :size="13" />
                      <span>{{ cancellingId === a.id ? 'Cancelando...' : 'Cancelar' }}</span>
                    </button>
                    <button
                      type="button"
                      class="btn-glass sm"
                      @click="
                        () => {
                          selectedServiceId = a.service_id
                          selectedBarberId = a.barber_id
                          step = 3
                          activeView = 'book'
                          scrollToSection('agendar')
                        }
                      "
                    >
                      <CalendarPlus :size="13" />
                      <span>Repetir</span>
                    </button>
                  </div>
                </article>
              </div>
            </template>
          </template>
        </section>

        <!-- ======================================================= -->
        <!-- VISÃO 2: VITRINE EDITORIAL + ESTÚDIO DE AGENDAMENTO     -->
        <!-- ======================================================= -->
        <template v-else>
          <!-- HERO EDITORIAL CINEMATOGRÁFICO -->
          <section class="sf-container hero-wrap">
            <div class="hero-card">
              <img v-if="shop.cover_url" :src="shop.cover_url" :alt="shop.name" class="hero-cover-img" />
              <div v-else class="hero-ambient-fallback" />
              <div class="hero-vignette" />

              <div class="hero-top-pills">
                <span class="live-status-pill" :class="{ open: shopHoursInfo.isOpenNow }">
                  <span class="status-dot" />
                  <template v-if="shopHoursInfo.isOpenNow">
                    Aberto agora · até {{ shopHoursInfo.closingAt }}
                  </template>
                  <template v-else>
                    Agendamento Online 24h
                  </template>
                </span>
                <span class="city-pill">
                  <MapPin :size="12" />
                  <span>{{ shop.city }}</span>
                </span>
              </div>

              <div class="hero-body">
                <div class="hero-identity">
                  <div class="hero-emblem">
                    <img v-if="shop.logo_url" :src="shop.logo_url" :alt="shop.name" />
                    <span v-else>{{ shopMonogram(shop.name) }}</span>
                  </div>

                  <div class="hero-copy">
                    <h1>{{ shop.name }}</h1>
                    <p class="hero-tagline">
                      {{
                        shop.tagline ||
                        'Corte preciso, barba impecável e atendimento com hora marcada sem fila.'
                      }}
                    </p>
                    <p class="hero-addr-line">
                      <MapPin :size="14" class="brand-txt" />
                      <span>{{ shop.address }} · {{ shop.city }}</span>
                    </p>
                  </div>
                </div>

                <div class="hero-actions">
                  <button type="button" class="cta-gold lg" @click="scrollToSection('agendar')">
                    <span>Agendar meu horário</span>
                    <ArrowRight :size="16" />
                  </button>
                  <div class="hero-secondary-row">
                    <a
                      :href="waUrl(shop.phone_whatsapp, `Olá ${shop.name}, vim pela página de agendamento!`)"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="btn-glass"
                    >
                      <MessageCircle :size="15" />
                      <span>WhatsApp</span>
                    </a>
                    <a :href="mapsUrl" target="_blank" rel="noopener noreferrer" class="btn-glass">
                      <Navigation :size="14" />
                      <span>Como chegar</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>

            <!-- FAIXA BENTO DE INFORMAÇÕES ESSENCIAIS -->
            <div class="info-bento">
              <article class="glass-card bento-item">
                <span class="bento-ico"><Clock :size="16" /></span>
                <div class="bento-txt">
                  <small>FUNCIONAMENTO</small>
                  <strong>{{ shopHoursInfo.daysLabel }}</strong>
                  <span>{{ shopHoursInfo.hoursLabel }}</span>
                </div>
              </article>

              <article class="glass-card bento-item">
                <span class="bento-ico"><Scissors :size="16" /></span>
                <div class="bento-txt">
                  <small>CATÁLOGO DE CORTES</small>
                  <strong>{{ services.length }} {{ services.length === 1 ? 'serviço' : 'serviços' }}</strong>
                  <span v-if="lowestPriceCents !== null">A partir de {{ formatMoney(lowestPriceCents) }}</span>
                  <span v-else>Consulte pelo WhatsApp</span>
                </div>
              </article>

              <button type="button" class="glass-card bento-item interactive" @click="scrollToSection('equipe')">
                <span class="bento-ico"><Users :size="16" /></span>
                <div class="bento-txt">
                  <small>NOSSA EQUIPE</small>
                  <strong>{{ barbers.length }} {{ barbers.length === 1 ? 'profissional' : 'profissionais' }}</strong>
                  <div v-if="barbers.length > 0" class="avatar-stack">
                    <span v-for="b in barbers.slice(0, 4)" :key="b.id" class="stack-av">
                      <img v-if="b.avatar_url" :src="b.avatar_url" :alt="b.display_name" />
                      <template v-else>{{ initialsOf(b.display_name) }}</template>
                    </span>
                    <span v-if="barbers.length > 4" class="stack-more">+{{ barbers.length - 4 }}</span>
                  </div>
                  <span v-else>Em atualização</span>
                </div>
              </button>

              <a :href="mapsUrl" target="_blank" rel="noopener noreferrer" class="glass-card bento-item interactive">
                <span class="bento-ico"><MapPin :size="16" /></span>
                <div class="bento-txt">
                  <small>LOCALIZAÇÃO</small>
                  <strong class="truncate">{{ shop.city }}</strong>
                  <span class="map-cta">Abrir rota no mapa <ArrowUpRight :size="12" /></span>
                </div>
              </a>
            </div>
          </section>

          <!-- COMPROVANTE DE SOLICITAÇÃO ENVIADA -->
          <section v-if="confirmedBooking" class="sf-container section-block">
            <div class="glass-card receipt-card">
              <div class="receipt-ico"><Clock :size="34" /></div>
              <span class="kicker-pill"><Sparkles :size="12" /> Solicitação Enviada</span>
              <h2>Aguardando confirmação!</h2>
              <p class="receipt-sub">
                Seu pedido chegou para <strong>{{ confirmedBooking.barber_name }}</strong> e para a barbearia aceitarem.
                Acompanhe o status ao vivo na aba <strong>Meus Horários</strong>.
              </p>

              <dl class="receipt-details">
                <div>
                  <dt>Status atual</dt>
                  <dd class="brand-txt">Aguardando confirmação</dd>
                </div>
                <div>
                  <dt>Barbearia</dt>
                  <dd>{{ confirmedBooking.shop_name }}</dd>
                </div>
                <div>
                  <dt>Endereço</dt>
                  <dd>{{ confirmedBooking.shop_address }} · {{ confirmedBooking.shop_city }}</dd>
                </div>
                <div>
                  <dt>Serviço</dt>
                  <dd>{{ confirmedBooking.service_name }} ({{ confirmedBooking.duration_minutes }} min)</dd>
                </div>
                <div>
                  <dt>Profissional</dt>
                  <dd>{{ confirmedBooking.barber_name }}</dd>
                </div>
                <div>
                  <dt>Data e horário</dt>
                  <dd class="brand-txt">{{ formatFullDateTime(confirmedBooking.scheduled_at) }}</dd>
                </div>
                <div>
                  <dt>Valor previsto</dt>
                  <dd class="ok-txt">{{ formatMoney(confirmedBooking.price_cents) }}</dd>
                </div>
              </dl>

              <div class="receipt-actions">
                <a :href="confirmWhatsappUrl" target="_blank" rel="noopener noreferrer" class="cta-gold">
                  <MessageCircle :size="15" />
                  <span>Avisar no WhatsApp da Barbearia</span>
                </a>
                <button type="button" class="btn-glass" @click="activeView = 'account'">Ver Meus Horários</button>
                <button type="button" class="btn-glass" @click="resetForNewBooking">Fazer outro agendamento</button>
              </div>
            </div>
          </section>

          <!-- ESTÚDIO DE AGENDAMENTO (2 COLUNAS NO DESKTOP) -->
          <section v-else id="agendar" class="sf-container section-block">
            <div class="section-heading">
              <span class="kicker-pill"><Sparkles :size="12" /> Reserve Online</span>
              <h2>Escolha seu serviço e garanta seu horário</h2>
              <p>Selecione o corte, o barbeiro de sua preferência e o melhor horário disponível na agenda.</p>
            </div>

            <div class="booking-layout">
              <!-- COLUNA PRINCIPAL: PASSOS INTERATIVOS -->
              <div class="glass-card booking-stage">
                <nav class="steps-bar" aria-label="Etapas do agendamento">
                  <button type="button" :class="{ active: step === 1, done: step > 1 }" @click="step = 1">
                    <span class="step-badge"><Check v-if="step > 1" :size="12" /><template v-else>01</template></span>
                    <span>Serviço</span>
                  </button>
                  <button
                    type="button"
                    :class="{ active: step === 2, done: step > 2 }"
                    :disabled="!selectedService"
                    @click="selectedService && (step = 2)"
                  >
                    <span class="step-badge"><Check v-if="step > 2" :size="12" /><template v-else>02</template></span>
                    <span>Barbeiro</span>
                  </button>
                  <button
                    type="button"
                    :class="{ active: step === 3, done: step > 3 }"
                    :disabled="!selectedBarber"
                    @click="selectedBarber && (step = 3)"
                  >
                    <span class="step-badge"><Check v-if="step > 3" :size="12" /><template v-else>03</template></span>
                    <span>Horário</span>
                  </button>
                  <button
                    type="button"
                    :class="{ active: step === 4 }"
                    :disabled="!selectedSlotIso"
                    @click="selectedSlotIso && (step = 4)"
                  >
                    <span class="step-badge">04</span>
                    <span>Confirmar</span>
                  </button>
                </nav>

                <!-- PASSO 1: SERVIÇOS -->
                <div v-if="step === 1" class="step-panel">
                  <div class="step-top">
                    <div>
                      <h3>Qual serviço você deseja fazer?</h3>
                      <p>Toque no corte ou combo abaixo para continuar.</p>
                    </div>
                  </div>

                  <div v-if="services.length >= 6" class="search-field">
                    <Search :size="15" />
                    <input v-model="serviceSearch" type="text" placeholder="Buscar corte, barba ou combo..." />
                  </div>

                  <div v-if="filteredServices.length === 0" class="empty-box inner">
                    Esta barbearia ainda está cadastrando sua tabela de serviços. Fale diretamente no WhatsApp.
                  </div>

                  <div v-else class="services-list">
                    <button
                      v-for="srv in filteredServices"
                      :key="srv.id"
                      type="button"
                      class="srv-item"
                      :class="{ selected: selectedServiceId === srv.id }"
                      @click="chooseService(srv.id)"
                    >
                      <div class="srv-visual">
                        <img v-if="srv.image_url" :src="srv.image_url" :alt="srv.name" loading="lazy" />
                        <div v-else class="srv-visual-fallback">
                          <Scissors :size="20" />
                        </div>
                      </div>

                      <div class="srv-content">
                        <div class="srv-title-line">
                          <strong>{{ srv.name }}</strong>
                          <span class="srv-price">{{ formatMoney(srv.price_cents) }}</span>
                        </div>
                        <p v-if="srv.description" class="srv-desc">{{ srv.description }}</p>
                        <div class="srv-meta">
                          <span class="dur-tag"><Clock :size="12" /> {{ srv.duration_minutes }} min</span>
                          <span class="pick-cue">Selecionar <ArrowRight :size="13" /></span>
                        </div>
                      </div>
                    </button>
                  </div>
                </div>

                <!-- PASSO 2: BARBEIROS -->
                <div v-else-if="step === 2" class="step-panel">
                  <div class="step-top row">
                    <div>
                      <h3>Escolha o profissional</h3>
                      <p>
                        Para <strong>{{ selectedService?.name }}</strong> · {{ formatMoney(selectedService?.price_cents || 0) }}
                      </p>
                    </div>
                    <button type="button" class="btn-back" @click="step = 1">
                      <ArrowLeft :size="13" /> Trocar serviço
                    </button>
                  </div>

                  <div v-if="barbers.length >= 6" class="search-field">
                    <Search :size="15" />
                    <input v-model="barberSearch" type="text" placeholder="Buscar profissional pelo nome ou estilo..." />
                  </div>

                  <div v-if="filteredBarbers.length === 0" class="empty-box inner">
                    Nenhum profissional disponível encontrado.
                  </div>

                  <div v-else class="barbers-pick-grid">
                    <button
                      v-for="b in filteredBarbers"
                      :key="b.id"
                      type="button"
                      class="barber-pick-card"
                      :class="{ selected: selectedBarberId === b.barber_id }"
                      @click="chooseBarber(b.barber_id)"
                    >
                      <span class="bp-avatar">
                        <img v-if="b.avatar_url" :src="b.avatar_url" :alt="b.display_name" />
                        <template v-else>{{ initialsOf(b.display_name) }}</template>
                      </span>
                      <div class="bp-info">
                        <div class="bp-name-row">
                          <strong>{{ b.display_name }}</strong>
                          <span class="avail-chip" :class="nextAvailabilityLabel(b).tone">
                            {{ nextAvailabilityLabel(b).text }}
                          </span>
                        </div>
                        <span class="bp-spec">{{ b.specialty || 'Barbeiro profissional' }}</span>
                        <small class="bp-days">
                          {{ formatWorkDays(b.work_days) }} · {{ trimSeconds(b.work_start) }}–{{ trimSeconds(b.work_end) }}
                        </small>
                      </div>
                    </button>
                  </div>
                </div>

                <!-- PASSO 3: DATA E HORÁRIO (AGRUPADOS POR PERÍODO) -->
                <div v-else-if="step === 3" class="step-panel">
                  <div class="step-top row">
                    <div>
                      <h3>Escolha a data e o horário</h3>
                      <p>
                        <strong>{{ selectedService?.name }}</strong> com <strong>{{ selectedBarber?.display_name }}</strong>
                      </p>
                    </div>
                    <button type="button" class="btn-back" @click="step = 2">
                      <ArrowLeft :size="13" /> Trocar barbeiro
                    </button>
                  </div>

                  <div class="dates-strip">
                    <button
                      v-for="d in next14Days"
                      :key="d.key"
                      type="button"
                      class="date-pill"
                      :class="{ active: selectedDateKey === d.key, off: !d.available }"
                      :disabled="!d.available"
                      @click="
                        () => {
                          selectedDateKey = d.key
                          selectedSlotIso = ''
                        }
                      "
                    >
                      <span class="dp-week">{{ d.weekdayLabel }}</span>
                      <strong class="dp-day">{{ d.dayNum }}</strong>
                      <span class="dp-status">{{ d.statusText }}</span>
                    </button>
                  </div>

                  <div v-if="groupedSlots.length === 0" class="empty-box inner">
                    Sem horários livres nesta data para {{ selectedBarber?.display_name }}. Escolha outro dia disponível acima.
                  </div>

                  <div v-else class="slot-groups">
                    <div v-for="group in groupedSlots" :key="group.key" class="slot-group">
                      <span class="slot-group-label">{{ group.label }}</span>
                      <div class="slots-grid">
                        <button
                          v-for="slot in group.items"
                          :key="slot.iso"
                          type="button"
                          class="slot-btn"
                          :class="{ active: selectedSlotIso === slot.iso, busy: slot.busy }"
                          :disabled="slot.busy"
                          @click="chooseSlot(slot.iso)"
                        >
                          <span>{{ slot.label }}</span>
                          <small v-if="slot.busy">Ocupado</small>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- PASSO 4: LOGIN / CONFIRMAÇÃO -->
                <div v-else class="step-panel">
                  <div class="step-top row">
                    <div>
                      <h3>Finalizar solicitação</h3>
                      <p>
                        Seu pedido será enviado para <strong>{{ selectedBarber?.display_name }}</strong> aprovar e confirmar.
                      </p>
                    </div>
                    <button type="button" class="btn-back" @click="step = 3">
                      <ArrowLeft :size="13" /> Trocar horário
                    </button>
                  </div>

                  <div v-if="!isClientLoggedIn" class="auth-gate-box">
                    <span class="gate-ico"><User :size="22" /></span>
                    <h4>Entre ou crie sua conta para confirmar</h4>
                    <p>
                      Use sua conta <strong>Google</strong> ou <strong>E-mail e Senha</strong> para acompanhar a confirmação do
                      barbeiro em tempo real e salvar seu histórico de cortes e valores.
                    </p>
                    <button type="button" class="cta-gold" @click="authModalOpen = true">
                      <LogIn :size="15" />
                      <span>Entrar com Google ou E-mail</span>
                    </button>
                  </div>

                  <form v-else class="client-form" @submit.prevent="handleConfirmBooking">
                    <div class="form-grid">
                      <label class="field">
                        <span>Seu nome completo *</span>
                        <input v-model="clientForm.name" type="text" required placeholder="Ex.: Rafael Oliveira" />
                      </label>
                      <label class="field">
                        <span>Seu WhatsApp *</span>
                        <input v-model="clientForm.phone" type="tel" required placeholder="(19) 99999-9999" />
                      </label>
                      <label class="field full">
                        <span>Observação para o barbeiro (opcional)</span>
                        <input v-model="clientForm.notes" type="text" placeholder="Ex.: Degradê navalhado mais baixo nas laterais" />
                      </label>
                    </div>

                    <p v-if="bookingErr" class="msg-err">{{ bookingErr }}</p>

                    <button type="submit" class="cta-gold full" :disabled="booking">
                      <Loader2 v-if="booking" :size="16" class="spin" />
                      <CheckCircle2 v-else :size="16" />
                      <span>{{ booking ? 'Enviando solicitação...' : 'Solicitar Agendamento' }}</span>
                    </button>
                  </form>
                </div>
              </div>

              <!-- COLUNA LATERAL: RESUMO AO VIVO DA RESERVA -->
              <aside class="booking-aside">
                <div class="glass-card summary-card">
                  <div class="summary-head">
                    <span>RESUMO DA RESERVA</span>
                    <strong>{{ shop.name }}</strong>
                  </div>

                  <div class="summary-rows">
                    <button type="button" class="sum-row" :class="{ filled: !!selectedService }" @click="step = 1">
                      <small>01 · Serviço</small>
                      <div v-if="selectedService" class="sum-val">
                        <strong>{{ selectedService.name }}</strong>
                        <span>{{ selectedService.duration_minutes }} min · {{ formatMoney(selectedService.price_cents) }}</span>
                      </div>
                      <span v-else class="sum-empty">Escolha um corte ou serviço</span>
                    </button>

                    <button
                      type="button"
                      class="sum-row"
                      :class="{ filled: !!selectedBarber }"
                      :disabled="!selectedService"
                      @click="selectedService && (step = 2)"
                    >
                      <small>02 · Profissional</small>
                      <div v-if="selectedBarber" class="sum-val inline-av">
                        <span class="sum-av">
                          <img v-if="selectedBarber.avatar_url" :src="selectedBarber.avatar_url" :alt="selectedBarber.display_name" />
                          <template v-else>{{ initialsOf(selectedBarber.display_name) }}</template>
                        </span>
                        <div>
                          <strong>{{ selectedBarber.display_name }}</strong>
                          <span>{{ selectedBarber.specialty || 'Barbeiro profissional' }}</span>
                        </div>
                      </div>
                      <span v-else class="sum-empty">Selecione o barbeiro</span>
                    </button>

                    <button
                      type="button"
                      class="sum-row"
                      :class="{ filled: !!selectedSlotIso }"
                      :disabled="!selectedBarber"
                      @click="selectedBarber && (step = 3)"
                    >
                      <small>03 · Data e horário</small>
                      <div v-if="selectedSlotIso" class="sum-val">
                        <strong class="brand-txt">{{ formatFullDateTime(selectedSlotIso) }}</strong>
                      </div>
                      <span v-else class="sum-empty">Defina o dia e a hora</span>
                    </button>
                  </div>

                  <div class="summary-total">
                    <span>Total estimado</span>
                    <strong>{{ selectedService ? formatMoney(selectedService.price_cents) : 'R$ 0,00' }}</strong>
                  </div>

                  <ul class="trust-list">
                    <li><ShieldCheck :size="14" class="brand-txt" /> Confirmação direta pelo barbeiro</li>
                    <li><Clock :size="14" class="brand-txt" /> Horários reais sem fila de espera</li>
                    <li><History :size="14" class="brand-txt" /> Histórico salvo na sua conta</li>
                  </ul>
                </div>
              </aside>
            </div>
          </section>

          <!-- CONHEÇA A EQUIPE (VITRINE DE PROFISSIONAIS) -->
          <section v-if="barbers.length > 0 && !confirmedBooking" id="equipe" class="sf-container section-block">
            <div class="section-heading">
              <span class="kicker-pill"><Users :size="12" /> Profissionais</span>
              <h2>Conheça a nossa equipe</h2>
              <p>Escolha diretamente o seu barbeiro favorito e veja a disponibilidade real de cada cadeira.</p>
            </div>

            <div class="team-showcase-grid">
              <article v-for="b in barbers" :key="b.id" class="glass-card team-card">
                <div class="team-card-top">
                  <div class="team-portrait">
                    <img v-if="b.avatar_url" :src="b.avatar_url" :alt="b.display_name" loading="lazy" />
                    <span v-else>{{ initialsOf(b.display_name) }}</span>
                  </div>
                  <span class="avail-chip" :class="nextAvailabilityLabel(b).tone">
                    {{ nextAvailabilityLabel(b).text }}
                  </span>
                </div>

                <div class="team-card-body">
                  <h3>{{ b.display_name }}</h3>
                  <p class="team-spec">{{ b.specialty || 'Especialista em corte e barba' }}</p>
                  <div class="team-schedule-line">
                    <Calendar :size="13" class="brand-txt" />
                    <span>{{ formatWorkRange(b.work_days) }} · {{ trimSeconds(b.work_start) }} às {{ trimSeconds(b.work_end) }}</span>
                  </div>
                </div>

                <button type="button" class="team-book-btn" @click="startBookingWithBarber(b.barber_id)">
                  <span>Agendar com {{ firstNameOf(b.display_name) }}</span>
                  <ArrowRight :size="14" />
                </button>
              </article>
            </div>
          </section>

          <!-- GALERIA DO ESPAÇO & TRABALHOS -->
          <section v-if="shop.gallery_urls.length > 0 && !confirmedBooking" id="espaco" class="sf-container section-block">
            <div class="section-heading">
              <span class="kicker-pill"><ImageIcon :size="12" /> Galeria</span>
              <h2>Nosso espaço e trabalhos</h2>
              <p>Conheça o ambiente da {{ shop.name }} e toque em qualquer foto para ampliar.</p>
            </div>

            <div class="gallery-bento">
              <button
                v-for="(url, idx) in shop.gallery_urls"
                :key="url"
                type="button"
                class="gal-card"
                :class="{ featured: idx === 0 && shop.gallery_urls.length >= 3 }"
                @click="lightboxUrl = url"
              >
                <img :src="url" :alt="`${shop.name} foto ${idx + 1}`" loading="lazy" />
              </button>
            </div>
          </section>

          <!-- COMO FUNCIONA + LOCALIZAÇÃO E CONTATO -->
          <section v-if="!confirmedBooking" id="localizacao" class="sf-container section-block">
            <div class="closing-grid">
              <article class="glass-card closing-card">
                <span class="kicker-pill"><Sparkles :size="12" /> Simples e Rápido</span>
                <h3>Como funciona o agendamento</h3>
                <ol class="how-list">
                  <li>
                    <span class="how-num">01</span>
                    <div>
                      <strong>Escolha serviço e barbeiro</strong>
                      <p>Veja valores, tempo de cada atendimento e os horários livres em tempo real.</p>
                    </div>
                  </li>
                  <li>
                    <span class="how-num">02</span>
                    <div>
                      <strong>Envie sua solicitação</strong>
                      <p>Entre com Google ou e-mail e solicite o horário sem pagar nada antecipado.</p>
                    </div>
                  </li>
                  <li>
                    <span class="how-num">03</span>
                    <div>
                      <strong>Acompanhe a confirmação</strong>
                      <p>O barbeiro confirma direto pelo sistema e tudo fica salvo no seu histórico.</p>
                    </div>
                  </li>
                </ol>
              </article>

              <article class="glass-card closing-card location-card">
                <span class="kicker-pill"><MapPin :size="12" /> Onde Estamos</span>
                <h3>{{ shop.name }}</h3>
                <p class="loc-address">{{ shop.address }}<br />{{ shop.city }}</p>

                <div class="loc-meta-box">
                  <div>
                    <small>HORÁRIO DE ATENDIMENTO</small>
                    <strong>{{ shopHoursInfo.daysLabel }} · {{ shopHoursInfo.hoursLabel }}</strong>
                  </div>
                </div>

                <div class="loc-actions">
                  <a :href="mapsUrl" target="_blank" rel="noopener noreferrer" class="cta-gold">
                    <Navigation :size="15" />
                    <span>Abrir rota no Google Maps</span>
                  </a>
                  <a
                    :href="waUrl(shop.phone_whatsapp, `Olá ${shop.name}, gostaria de tirar uma dúvida!`)"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="btn-glass"
                  >
                    <MessageCircle :size="15" />
                    <span>Chamar no WhatsApp</span>
                  </a>
                </div>
              </article>
            </div>
          </section>
        </template>
      </main>

      <footer class="sf-footer">
        <div class="sf-container footer-row">
          <span>{{ shop.name }} · {{ shop.city }}</span>
          <span>Agendamento online exclusivo</span>
        </div>
      </footer>

      <!-- Modal de Login / Cadastro do Cliente (E-mail/Senha + Google) -->
      <ClientAuthModal
        :open="authModalOpen"
        :slug="shop.slug"
        :shop-name="shop.name"
        :accent-color="shop.accent_color"
        @close="authModalOpen = false"
        @authenticated="loadClientSession"
      />

      <!-- Lightbox de foto da galeria -->
      <Teleport to="body">
        <div v-if="lightboxUrl" class="lightbox-backdrop" @click.self="lightboxUrl = null">
          <button type="button" class="lightbox-close" aria-label="Fechar foto" @click="lightboxUrl = null">
            <X :size="20" />
          </button>
          <img :src="lightboxUrl" :alt="shop.name" class="lightbox-img" />
        </div>
      </Teleport>
    </template>
  </div>
</template>

<style scoped>
.storefront-root {
  --brand: #d4ad55;
  position: relative;
  min-height: 100vh;
  color: var(--ink);
  display: flex;
  flex-direction: column;
}

.sf-container {
  width: 100%;
  max-width: 1120px;
  margin: 0 auto;
  padding: 0 1.15rem;
}

.brand-txt {
  color: var(--brand);
}

.ok-txt {
  color: #5ee0a4;
}

.muted-lead {
  margin: 0.35rem 0 0;
  color: var(--ink-muted);
  font-size: 0.9rem;
}

.truncate {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Superfície translúcida pura preta que deixa os brilhos dourados aparecerem atrás */
.glass-card {
  background: rgba(10, 10, 10, 0.88);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 22px;
}

/* Botões principais */
.cta-gold {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.8rem 1.35rem;
  border-radius: 999px;
  border: 0;
  background: linear-gradient(135deg, color-mix(in srgb, var(--brand) 95%, #fff 12%), var(--brand));
  color: #080808;
  font-family: inherit;
  font-size: 0.88rem;
  font-weight: 800;
  letter-spacing: -0.01em;
  text-decoration: none;
  cursor: pointer;
  box-shadow: 0 10px 28px color-mix(in srgb, var(--brand) 24%, transparent);
  transition: transform 0.18s ease, filter 0.18s ease, box-shadow 0.18s ease;
}

.cta-gold:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.06);
  box-shadow: 0 14px 34px color-mix(in srgb, var(--brand) 34%, transparent);
}

.cta-gold:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.cta-gold.lg {
  padding: 0.92rem 1.6rem;
  font-size: 0.93rem;
}

.cta-gold.full {
  width: 100%;
}

.btn-glass {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.78rem 1.15rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(14, 14, 14, 0.74);
  backdrop-filter: blur(12px);
  color: #f4f1ea;
  font-family: inherit;
  font-size: 0.84rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: border-color 0.18s ease, background 0.18s ease, color 0.18s ease;
}

.btn-glass:hover {
  border-color: color-mix(in srgb, var(--brand) 60%, transparent);
  color: var(--brand);
  background: rgba(18, 18, 18, 0.88);
}

.btn-glass.sm {
  padding: 0.52rem 0.9rem;
  font-size: 0.78rem;
}

.btn-danger-ghost {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.52rem 0.9rem;
  border-radius: 999px;
  border: 1px solid rgba(243, 149, 149, 0.28);
  background: rgba(243, 149, 149, 0.08);
  color: #f39595;
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.kicker-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.32rem 0.78rem;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--brand) 38%, transparent);
  background: color-mix(in srgb, var(--brand) 10%, rgba(10, 10, 10, 0.8));
  color: var(--brand);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

/* Estados de carregamento / erro */
.state-screen {
  position: relative;
  z-index: 2;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.85rem;
  padding: 1.5rem;
  text-align: center;
}

.state-card {
  max-width: 440px;
  padding: 2.2rem 1.7rem;
  border-radius: 22px;
  background: rgba(12, 12, 12, 0.85);
  backdrop-filter: blur(14px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.65rem;
}

.state-card h1 {
  margin: 0;
  font-size: 1.3rem;
}

.state-card p {
  margin: 0;
  font-size: 0.88rem;
  color: var(--ink-muted);
  line-height: 1.55;
}

/* NAVBAR FIXA MINIMALISTA */
.sf-navbar {
  position: sticky;
  top: 0;
  z-index: 30;
  background: rgba(5, 5, 5, 0.76);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
}

.nav-row {
  min-height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
}

.nav-brand {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  background: transparent;
  border: 0;
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  min-width: 0;
  padding: 0;
}

.nav-logo {
  width: 36px;
  height: 36px;
  border-radius: 11px;
  overflow: hidden;
  background: #0d0d0d;
  border: 1.5px solid color-mix(in srgb, var(--brand) 65%, transparent);
  color: var(--brand);
  display: grid;
  place-items: center;
  font-size: 0.78rem;
  font-weight: 800;
  flex-shrink: 0;
}

.nav-logo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.nav-brand-txt {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.nav-brand-txt strong {
  font-size: 0.9rem;
  line-height: 1.15;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 170px;
}

.nav-brand-txt small {
  font-size: 0.72rem;
  color: var(--ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 170px;
}

.nav-links {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  background: rgba(15, 15, 15, 0.75);
  border: 1px solid rgba(255, 255, 255, 0.08);
  padding: 0.25rem;
  border-radius: 999px;
}

.nav-links button {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.42rem 0.85rem;
  border-radius: 999px;
  border: 0;
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  transition: color 0.16s ease, background 0.16s ease;
}

.nav-links button:hover {
  color: #f4f1ea;
}

.nav-links button.active {
  background: color-mix(in srgb, var(--brand) 18%, #121212);
  color: var(--brand);
}

.auth-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  padding: 0.48rem 0.95rem;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--brand) 50%, transparent);
  background: color-mix(in srgb, var(--brand) 12%, rgba(12, 12, 12, 0.85));
  color: var(--brand);
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}

.logged-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.24rem 0.55rem 0.24rem 0.28rem;
  border-radius: 999px;
  background: rgba(18, 18, 18, 0.9);
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.logged-profile-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  background: transparent;
  border: 0;
  color: inherit;
  font-family: inherit;
  cursor: pointer;
  padding: 0;
  border-radius: 999px;
  outline: none;
}

.logged-profile-btn:focus-visible,
.out-ico:focus-visible {
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--brand) 60%, transparent);
}

.mini-av {
  width: 26px;
  height: 26px;
  border-radius: 999px;
  overflow: hidden;
  background: color-mix(in srgb, var(--brand) 22%, #111);
  color: var(--brand);
  display: grid;
  place-items: center;
  font-size: 0.66rem;
  font-weight: 800;
}

.mini-av img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.logged-name {
  font-size: 0.76rem;
  font-weight: 600;
  max-width: 100px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.out-ico {
  background: transparent;
  border: 0;
  color: var(--ink-muted);
  cursor: pointer;
  display: grid;
  place-items: center;
  padding: 0.2rem;
}

.out-ico:hover {
  color: #f39595;
}

/* MAIN WRAPPER ACIMA DOS BRILHOS */
.sf-main {
  position: relative;
  z-index: 2;
  flex: 1;
  padding: 1.5rem 0 4rem;
  display: flex;
  flex-direction: column;
  gap: 3.25rem;
}

/* HERO EDITORIAL */
.hero-wrap {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.hero-card {
  position: relative;
  min-height: 360px;
  border-radius: 28px;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--brand) 24%, rgba(255, 255, 255, 0.1));
  background: rgba(8, 8, 8, 0.8);
  padding: 1.6rem 2rem 2.1rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 2.4rem;
  box-shadow: 0 28px 64px rgba(0, 0, 0, 0.55);
}

.hero-cover-img,
.hero-ambient-fallback,
.hero-vignette {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.hero-cover-img {
  object-fit: cover;
  filter: brightness(0.75) saturate(0.95);
}

.hero-ambient-fallback {
  background:
    radial-gradient(circle at 82% 18%, color-mix(in srgb, var(--brand) 22%, transparent) 0%, transparent 52%),
    radial-gradient(circle at 12% 90%, color-mix(in srgb, var(--brand) 12%, transparent) 0%, transparent 48%),
    linear-gradient(150deg, rgba(16, 16, 16, 0.84) 0%, rgba(5, 5, 5, 0.92) 100%);
}

.hero-vignette {
  background: linear-gradient(
    180deg,
    rgba(0, 0, 0, 0.32) 0%,
    rgba(0, 0, 0, 0.65) 52%,
    rgba(0, 0, 0, 0.94) 100%
  );
}

.hero-top-pills {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
}

.live-status-pill,
.city-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.38rem 0.85rem;
  border-radius: 999px;
  font-size: 0.74rem;
  font-weight: 600;
  background: rgba(8, 8, 8, 0.72);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #e9e4da;
}

.live-status-pill.open {
  border-color: rgba(94, 224, 164, 0.38);
  color: #8df0c1;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--brand);
  box-shadow: 0 0 10px var(--brand);
}

.live-status-pill.open .status-dot {
  background: #5ee0a4;
  box-shadow: 0 0 10px #5ee0a4;
}

.hero-body {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.6rem;
}

.hero-identity {
  display: flex;
  align-items: flex-end;
  gap: 1.25rem;
  max-width: 660px;
  min-width: 0;
}

.hero-emblem {
  width: 82px;
  height: 82px;
  border-radius: 22px;
  overflow: hidden;
  background: #0b0b0b;
  border: 2px solid color-mix(in srgb, var(--brand) 85%, transparent);
  color: var(--brand);
  display: grid;
  place-items: center;
  font-size: 1.5rem;
  font-weight: 800;
  flex-shrink: 0;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
}

.hero-emblem img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.hero-copy {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  min-width: 0;
}

.hero-copy h1 {
  margin: 0;
  font-size: clamp(1.85rem, 4.2vw, 3.1rem);
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.035em;
  color: #ffffff;
}

.hero-tagline {
  margin: 0;
  font-size: 0.96rem;
  color: rgba(242, 238, 230, 0.82);
  line-height: 1.48;
  max-width: 520px;
}

.hero-addr-line {
  margin: 0.15rem 0 0;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.82rem;
  color: var(--ink-muted);
}

.hero-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.6rem;
}

.hero-secondary-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

/* FAIXA BENTO DE 4 INFORMAÇÕES */
.info-bento {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.85rem;
}

.bento-item {
  padding: 1.05rem 1.15rem;
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  text-align: left;
  text-decoration: none;
  color: inherit;
  font-family: inherit;
  transition: border-color 0.18s ease, transform 0.18s ease;
}

.bento-item.interactive {
  cursor: pointer;
}

.bento-item.interactive:hover {
  border-color: color-mix(in srgb, var(--brand) 50%, transparent);
  transform: translateY(-2px);
}

.bento-ico {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--brand) 12%, #0c0c0c);
  border: 1px solid color-mix(in srgb, var(--brand) 28%, transparent);
  color: var(--brand);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.bento-txt {
  display: flex;
  flex-direction: column;
  gap: 0.16rem;
  min-width: 0;
}

.bento-txt small {
  font-size: 0.64rem;
  font-weight: 700;
  letter-spacing: 0.09em;
  color: var(--ink-muted);
}

.bento-txt strong {
  font-size: 0.92rem;
  font-weight: 700;
  color: #f6f3ec;
}

.bento-txt > span {
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.map-cta {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  color: var(--brand) !important;
  font-weight: 600;
}

.avatar-stack {
  display: flex;
  align-items: center;
  margin-top: 0.2rem;
}

.stack-av,
.stack-more {
  width: 24px;
  height: 24px;
  border-radius: 999px;
  border: 1.5px solid #0b0b0b;
  overflow: hidden;
  background: color-mix(in srgb, var(--brand) 20%, #141414);
  color: var(--brand);
  display: grid;
  place-items: center;
  font-size: 0.6rem;
  font-weight: 800;
  margin-left: -6px;
}

.stack-av:first-child {
  margin-left: 0;
}

.stack-av img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.stack-more {
  background: #1a1a1a;
  color: #e6e0d4;
}

/* CABEÇALHO DE SEÇÃO */
.section-block {
  scroll-margin-top: 84px;
}

.section-heading {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.55rem;
  margin-bottom: 1.5rem;
}

.section-heading h2 {
  margin: 0;
  font-size: clamp(1.45rem, 3vw, 2.05rem);
  font-weight: 800;
  letter-spacing: -0.03em;
  line-height: 1.12;
}

.section-heading p {
  margin: 0;
  color: var(--ink-muted);
  font-size: 0.92rem;
  max-width: 600px;
}

/* ESTÚDIO DE AGENDAMENTO (2 COLUNAS) */
.booking-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 330px;
  gap: 1.25rem;
  align-items: start;
}

.booking-stage {
  padding: 1.45rem;
}

.steps-bar {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.45rem;
  padding-bottom: 1.25rem;
  margin-bottom: 1.35rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.steps-bar button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.62rem 0.65rem;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.07);
  background: rgba(16, 16, 16, 0.7);
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.16s ease;
}

.steps-bar button:disabled {
  opacity: 0.56;
  cursor: not-allowed;
}

.steps-bar button.active {
  border-color: color-mix(in srgb, var(--brand) 65%, transparent);
  background: color-mix(in srgb, var(--brand) 14%, rgba(14, 14, 14, 0.92));
  color: #ffffff;
}

.steps-bar button.done {
  border-color: rgba(94, 224, 164, 0.32);
  color: #8df0c1;
}

.step-badge {
  width: 22px;
  height: 22px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  display: grid;
  place-items: center;
  font-size: 0.66rem;
  font-weight: 800;
  flex-shrink: 0;
}

.steps-bar button.active .step-badge {
  background: var(--brand);
  color: #080808;
}

.steps-bar button.done .step-badge {
  background: rgba(94, 224, 164, 0.2);
  color: #5ee0a4;
}

.step-panel {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.step-top h3 {
  margin: 0;
  font-size: 1.12rem;
  font-weight: 700;
}

.step-top p {
  margin: 0.25rem 0 0;
  font-size: 0.84rem;
  color: var(--ink-muted);
}

.step-top.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.btn-back {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.82rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #0d0d0d;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-back:hover {
  border-color: var(--brand);
  color: var(--brand);
}

.search-field {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.62rem 0.9rem;
  border-radius: 14px;
  background: #080808;
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: var(--ink-muted);
}

.search-field input {
  flex: 1;
  background: transparent;
  border: 0;
  outline: none;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.86rem;
}

/* LISTA DE SERVIÇOS */
.services-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem;
}

.srv-item {
  display: flex;
  gap: 0.9rem;
  padding: 0.85rem;
  border-radius: 18px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(14, 14, 14, 0.82);
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.18s ease, transform 0.18s ease, background 0.18s ease;
}

.srv-item:hover,
.srv-item.selected {
  border-color: color-mix(in srgb, var(--brand) 72%, transparent);
  background: color-mix(in srgb, var(--brand) 8%, rgba(16, 16, 16, 0.94));
  transform: translateY(-2px);
}

.srv-visual {
  width: 78px;
  height: 78px;
  border-radius: 14px;
  overflow: hidden;
  flex-shrink: 0;
  background: #080808;
  border: 1px solid rgba(255, 255, 255, 0.07);
}

.srv-visual img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.srv-visual-fallback {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  color: var(--brand);
  background: radial-gradient(circle at center, color-mix(in srgb, var(--brand) 16%, #0c0c0c), #070707);
}

.srv-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.35rem;
}

.srv-title-line {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem;
}

.srv-title-line strong {
  font-size: 0.94rem;
  font-weight: 700;
  line-height: 1.25;
}

.srv-price {
  color: var(--brand);
  font-size: 0.94rem;
  font-weight: 800;
  white-space: nowrap;
}

.srv-desc {
  margin: 0;
  font-size: 0.77rem;
  color: var(--ink-muted);
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.srv-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: 0.2rem;
}

.dur-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.28rem;
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.pick-cue {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--brand);
}

/* PASSO 2: BARBEIROS */
.barbers-pick-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem;
}

.barber-pick-card {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding: 0.95rem;
  border-radius: 18px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(14, 14, 14, 0.84);
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.18s ease, transform 0.18s ease;
}

.barber-pick-card:hover,
.barber-pick-card.selected {
  border-color: color-mix(in srgb, var(--brand) 75%, transparent);
  background: color-mix(in srgb, var(--brand) 8%, rgba(16, 16, 16, 0.95));
  transform: translateY(-2px);
}

.bp-avatar {
  width: 60px;
  height: 60px;
  border-radius: 999px;
  overflow: hidden;
  border: 2px solid color-mix(in srgb, var(--brand) 55%, transparent);
  background: #111;
  color: var(--brand);
  display: grid;
  place-items: center;
  font-size: 1rem;
  font-weight: 800;
  flex-shrink: 0;
}

.bp-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.bp-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.22rem;
}

.bp-name-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
}

.bp-name-row strong {
  font-size: 0.94rem;
}

.bp-spec {
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.bp-days {
  font-size: 0.72rem;
  color: rgba(255, 255, 255, 0.46);
}

.avail-chip {
  font-size: 0.66rem;
  font-weight: 700;
  padding: 0.18rem 0.55rem;
  border-radius: 999px;
  white-space: nowrap;
}

.avail-chip.now {
  background: rgba(94, 224, 164, 0.14);
  color: #79ebb4;
  border: 1px solid rgba(94, 224, 164, 0.3);
}

.avail-chip.soon {
  background: color-mix(in srgb, var(--brand) 14%, transparent);
  color: var(--brand);
  border: 1px solid color-mix(in srgb, var(--brand) 34%, transparent);
}

.avail-chip.off {
  background: rgba(255, 255, 255, 0.06);
  color: var(--ink-muted);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

/* PASSO 3: DATAS E HORÁRIOS POR PERÍODO */
.dates-strip {
  display: flex;
  gap: 0.55rem;
  overflow-x: auto;
  padding-bottom: 0.35rem;
  scrollbar-width: thin;
}

.date-pill {
  min-width: 82px;
  padding: 0.72rem 0.55rem;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.09);
  background: rgba(14, 14, 14, 0.86);
  color: inherit;
  font-family: inherit;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.15rem;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.16s ease;
}

.date-pill:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--brand) 65%, transparent);
}

.date-pill.active {
  border-color: var(--brand);
  background: color-mix(in srgb, var(--brand) 18%, #101010);
}

.date-pill.off {
  opacity: 0.42;
  cursor: not-allowed;
}

.dp-week {
  font-size: 0.7rem;
  color: var(--ink-muted);
}

.dp-day {
  font-size: 1.12rem;
  font-weight: 800;
}

.dp-status {
  font-size: 0.65rem;
  color: var(--ink-muted);
  text-transform: capitalize;
  text-align: center;
}

.date-pill.active .dp-week,
.date-pill.active .dp-day,
.date-pill.active .dp-status {
  color: var(--brand);
}

.slot-groups {
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.slot-group {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.slot-group-label {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-muted);
}

.slots-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
  gap: 0.55rem;
}

.slot-btn {
  padding: 0.72rem 0.5rem;
  border-radius: 13px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(14, 14, 14, 0.88);
  color: #f4f1ea;
  font-family: inherit;
  font-size: 0.88rem;
  font-weight: 700;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.12rem;
  cursor: pointer;
  transition: all 0.15s ease;
}

.slot-btn:hover:not(:disabled) {
  border-color: var(--brand);
  color: var(--brand);
  transform: translateY(-1px);
}

.slot-btn.active {
  border-color: var(--brand);
  background: var(--brand);
  color: #080808;
}

.slot-btn.busy {
  opacity: 0.34;
  text-decoration: line-through;
  cursor: not-allowed;
}

.slot-btn small {
  font-size: 0.62rem;
  font-weight: 600;
}

/* PASSO 4: AUTH GATE & FORMULÁRIO */
.auth-gate-box {
  padding: 1.8rem 1.4rem;
  border-radius: 18px;
  border: 1px dashed color-mix(in srgb, var(--brand) 42%, transparent);
  background: rgba(12, 12, 12, 0.85);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.7rem;
}

.gate-ico {
  width: 48px;
  height: 48px;
  border-radius: 16px;
  background: color-mix(in srgb, var(--brand) 14%, #101010);
  color: var(--brand);
  display: grid;
  place-items: center;
}

.auth-gate-box h4 {
  margin: 0;
  font-size: 1.05rem;
}

.auth-gate-box p {
  margin: 0;
  max-width: 440px;
  font-size: 0.85rem;
  color: var(--ink-muted);
  line-height: 1.5;
}

.client-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.38rem;
}

.field.full {
  grid-column: 1 / -1;
}

.field span {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--ink-muted);
}

.field input {
  padding: 0.78rem 0.92rem;
  border-radius: 13px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #070707;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.88rem;
  outline: none;
}

.field input:focus {
  border-color: var(--brand);
}

.msg-err {
  margin: 0;
  padding: 0.7rem 0.9rem;
  border-radius: 12px;
  background: rgba(243, 149, 149, 0.1);
  border: 1px solid rgba(243, 149, 149, 0.28);
  color: #f39595;
  font-size: 0.82rem;
}

/* RESUMO LATERAL STICKY */
.booking-aside {
  position: sticky;
  top: 84px;
}

.summary-card {
  padding: 1.3rem;
  display: flex;
  flex-direction: column;
  gap: 1.05rem;
}

.summary-head {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding-bottom: 0.85rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.summary-head span {
  font-size: 0.66rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--brand);
}

.summary-head strong {
  font-size: 1rem;
}

.summary-rows {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.sum-row {
  width: 100%;
  padding: 0.72rem 0.82rem;
  border-radius: 14px;
  border: 1px dashed rgba(255, 255, 255, 0.12);
  background: rgba(15, 15, 15, 0.65);
  color: inherit;
  font-family: inherit;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 0.28rem;
  cursor: pointer;
}

.sum-row:disabled {
  cursor: default;
  opacity: 0.65;
}

.sum-row.filled {
  border-style: solid;
  border-color: color-mix(in srgb, var(--brand) 36%, rgba(255, 255, 255, 0.12));
  background: rgba(18, 18, 18, 0.9);
}

.sum-row small {
  font-size: 0.67rem;
  font-weight: 700;
  color: var(--ink-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.sum-val {
  display: flex;
  flex-direction: column;
  gap: 0.12rem;
}

.sum-val.inline-av {
  flex-direction: row;
  align-items: center;
  gap: 0.55rem;
}

.sum-av {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  overflow: hidden;
  background: #141414;
  color: var(--brand);
  display: grid;
  place-items: center;
  font-size: 0.7rem;
  font-weight: 800;
  flex-shrink: 0;
}

.sum-av img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.sum-val strong {
  font-size: 0.85rem;
  display: block;
}

.sum-val span {
  font-size: 0.75rem;
  color: var(--ink-muted);
}

.sum-empty {
  font-size: 0.78rem;
  color: rgba(255, 255, 255, 0.36);
}

.summary-total {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.85rem 0;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.summary-total span {
  font-size: 0.82rem;
  color: var(--ink-muted);
}

.summary-total strong {
  font-size: 1.2rem;
  font-weight: 800;
  color: var(--brand);
}

.trust-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.trust-list li {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.77rem;
  color: var(--ink-muted);
}

/* VITRINE DA EQUIPE */
.team-showcase-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 1rem;
}

.team-card {
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 1rem;
  transition: border-color 0.2s ease, transform 0.2s ease;
}

.team-card:hover {
  border-color: color-mix(in srgb, var(--brand) 48%, transparent);
  transform: translateY(-2px);
}

.team-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.6rem;
}

.team-portrait {
  width: 68px;
  height: 68px;
  border-radius: 20px;
  overflow: hidden;
  border: 2px solid color-mix(in srgb, var(--brand) 60%, transparent);
  background: #101010;
  color: var(--brand);
  display: grid;
  place-items: center;
  font-size: 1.15rem;
  font-weight: 800;
}

.team-portrait img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.team-card-body h3 {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
}

.team-spec {
  margin: 0.2rem 0 0.65rem;
  font-size: 0.82rem;
  color: var(--ink-muted);
}

.team-schedule-line {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.76rem;
  color: rgba(242, 238, 230, 0.76);
}

.team-book-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 0.68rem 0.95rem;
  border-radius: 13px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(16, 16, 16, 0.86);
  color: #f4f1ea;
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.16s ease;
}

.team-book-btn:hover {
  border-color: var(--brand);
  background: color-mix(in srgb, var(--brand) 14%, #101010);
  color: var(--brand);
}

/* GALERIA BENTO */
.gallery-bento {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-auto-rows: 190px;
  gap: 0.85rem;
}

.gal-card {
  padding: 0;
  border-radius: 20px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: #0c0c0c;
  cursor: pointer;
  position: relative;
}

.gal-card.featured {
  grid-column: span 2;
  grid-row: span 2;
}

.gal-card img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.35s ease;
}

.gal-card:hover img {
  transform: scale(1.05);
}

/* COMO FUNCIONA + LOCALIZAÇÃO */
.closing-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.15rem;
}

.closing-card {
  padding: 1.7rem;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1rem;
}

.closing-card h3 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.how-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  width: 100%;
}

.how-list li {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
}

.how-num {
  width: 30px;
  height: 30px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--brand) 14%, #0f0f0f);
  border: 1px solid color-mix(in srgb, var(--brand) 36%, transparent);
  color: var(--brand);
  display: grid;
  place-items: center;
  font-size: 0.72rem;
  font-weight: 800;
  flex-shrink: 0;
}

.how-list strong {
  font-size: 0.92rem;
  display: block;
}

.how-list p {
  margin: 0.2rem 0 0;
  font-size: 0.82rem;
  color: var(--ink-muted);
  line-height: 1.48;
}

.loc-address {
  margin: 0;
  font-size: 0.94rem;
  color: rgba(242, 238, 230, 0.82);
  line-height: 1.55;
}

.loc-meta-box {
  width: 100%;
  padding: 0.9rem 1rem;
  border-radius: 14px;
  background: rgba(16, 16, 16, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.loc-meta-box small {
  display: block;
  font-size: 0.66rem;
  font-weight: 700;
  letter-spacing: 0.09em;
  color: var(--ink-muted);
  margin-bottom: 0.2rem;
}

.loc-meta-box strong {
  font-size: 0.9rem;
}

.loc-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-top: auto;
}

/* COMPROVANTE */
.receipt-card {
  max-width: 640px;
  margin: 0 auto;
  padding: 2.2rem 1.8rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.85rem;
}

.receipt-ico {
  width: 66px;
  height: 66px;
  border-radius: 22px;
  background: color-mix(in srgb, var(--brand) 16%, #111);
  border: 1px solid color-mix(in srgb, var(--brand) 44%, transparent);
  color: var(--brand);
  display: grid;
  place-items: center;
}

.receipt-card h2 {
  margin: 0;
  font-size: 1.55rem;
}

.receipt-sub {
  margin: 0;
  color: var(--ink-muted);
  font-size: 0.9rem;
  line-height: 1.55;
  max-width: 480px;
}

.receipt-details {
  width: 100%;
  margin: 0.65rem 0;
  padding: 1rem 1.15rem;
  border-radius: 16px;
  background: rgba(8, 8, 8, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  text-align: left;
}

.receipt-details > div {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  font-size: 0.84rem;
}

.receipt-details dt {
  color: var(--ink-muted);
}

.receipt-details dd {
  margin: 0;
  font-weight: 700;
  text-align: right;
}

.receipt-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.65rem;
  margin-top: 0.4rem;
}

/* CONTA & HISTÓRICO DO CLIENTE */
.account-view {
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
}

.acc-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
}

.acc-header h1 {
  margin: 0.5rem 0 0;
  font-size: clamp(1.55rem, 3.2vw, 2.2rem);
  font-weight: 800;
}

.acc-header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
}

.client-profile-banner {
  padding: 1.2rem 1.35rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.cpb-left {
  display: flex;
  align-items: center;
  gap: 1rem;
  min-width: 0;
}

.cpb-avatar {
  width: 62px;
  height: 62px;
  border-radius: 999px;
  overflow: hidden;
  padding: 0;
  border: 2px solid color-mix(in srgb, var(--brand) 70%, transparent);
  background: color-mix(in srgb, var(--brand) 18%, #101010);
  color: var(--brand);
  display: grid;
  place-items: center;
  font-size: 1.15rem;
  font-weight: 800;
  flex-shrink: 0;
  cursor: pointer;
}

.cpb-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cpb-info {
  display: flex;
  flex-direction: column;
  gap: 0.28rem;
  min-width: 0;
}

.cpb-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
}

.cpb-title-row h2 {
  margin: 0;
  font-size: 1.12rem;
  font-weight: 800;
}

.provider-badge {
  font-size: 0.66rem;
  font-weight: 700;
  padding: 0.18rem 0.55rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.05);
  color: var(--ink-muted);
}

.cpb-meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.7rem;
  font-size: 0.82rem;
  color: var(--ink-muted);
}

.cpb-phone {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  color: #e9e4da;
}

.cpb-nudge {
  background: transparent;
  border: 0;
  padding: 0;
  color: var(--brand);
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}

.cpb-notes {
  margin: 0.1rem 0 0;
  font-size: 0.78rem;
  color: rgba(242, 238, 230, 0.72);
}

.next-appt-spotlight {
  padding: 1.2rem 1.35rem;
  border-color: color-mix(in srgb, var(--brand) 44%, transparent);
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.nas-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
}

.nas-body {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.nas-body h3 {
  margin: 0;
  font-size: 1.15rem;
}

.nas-body p {
  margin: 0.25rem 0 0;
  font-size: 0.86rem;
  color: var(--ink-muted);
}

.nas-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.acc-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.85rem;
}

.acc-kpi {
  padding: 1.1rem 1.2rem;
  display: flex;
  flex-direction: column;
  gap: 0.32rem;
}

.acc-kpi.gold-accent {
  border-color: color-mix(in srgb, var(--brand) 42%, transparent);
}

.acc-kpi span {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.76rem;
  color: var(--ink-muted);
}

.acc-kpi strong {
  font-size: 1.42rem;
  font-weight: 800;
  line-height: 1.15;
}

.acc-kpi small {
  font-size: 0.73rem;
  color: rgba(255, 255, 255, 0.48);
}

.kpi-muted-val {
  color: var(--ink-muted);
}

.fav-barber-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.fav-av {
  width: 28px;
  height: 28px;
  border-radius: 999px;
  overflow: hidden;
  background: color-mix(in srgb, var(--brand) 20%, #111);
  color: var(--brand);
  display: grid;
  place-items: center;
  font-size: 0.68rem;
  font-weight: 800;
  flex-shrink: 0;
}

.fav-av img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.onboarding-empty {
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.oe-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.oe-head h3 {
  margin: 0;
  font-size: 1.12rem;
}

.oe-head p {
  margin: 0.3rem 0 0;
  font-size: 0.85rem;
  color: var(--ink-muted);
  max-width: 560px;
}

.quick-srv-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

.quick-srv-card {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 0.8rem 0.95rem;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.09);
  background: rgba(16, 16, 16, 0.82);
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.16s ease, transform 0.16s ease;
}

.quick-srv-card:hover {
  border-color: color-mix(in srgb, var(--brand) 65%, transparent);
  transform: translateY(-2px);
}

.qsc-thumb {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  overflow: hidden;
  background: #0b0b0b;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.qsc-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.qsc-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.16rem;
}

.qsc-info strong {
  font-size: 0.9rem;
}

.qsc-info span {
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.hist-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.hist-toolbar h3 {
  margin: 0;
  font-size: 1.05rem;
}

.hist-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.hist-filters button {
  padding: 0.38rem 0.78rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(14, 14, 14, 0.78);
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
}

.hist-filters button.active {
  border-color: var(--brand);
  background: color-mix(in srgb, var(--brand) 16%, #101010);
  color: var(--brand);
}

.hist-note {
  margin: 0.15rem 0 0;
  font-size: 0.76rem;
  color: rgba(242, 238, 230, 0.62);
}

.hist-list {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.hist-card {
  padding: 1.15rem 1.25rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.hist-main {
  display: flex;
  align-items: center;
  gap: 0.95rem;
  min-width: 0;
}

.hist-thumb {
  width: 60px;
  height: 60px;
  border-radius: 14px;
  overflow: hidden;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  flex-shrink: 0;
}

.hist-thumb.placeholder {
  display: grid;
  place-items: center;
}

.hist-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.hist-info {
  display: flex;
  flex-direction: column;
  gap: 0.22rem;
}

.hist-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.hist-date {
  font-size: 0.78rem;
  color: var(--ink-muted);
  text-transform: capitalize;
}

.status-pill {
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
}

.status-pill.pending {
  background: color-mix(in srgb, var(--brand) 16%, transparent);
  color: var(--brand);
}

.status-pill.confirmed {
  background: rgba(94, 224, 164, 0.14);
  color: #79ebb4;
}

.status-pill.completed {
  background: rgba(94, 224, 164, 0.22);
  color: #5ee0a4;
}

.status-pill.cancelled,
.status-pill.no_show {
  background: rgba(243, 149, 149, 0.14);
  color: #f39595;
}

.hist-info h3 {
  margin: 0;
  font-size: 1rem;
}

.hist-sub {
  margin: 0;
  font-size: 0.82rem;
  color: var(--ink-muted);
}

.reject-note {
  margin: 0.2rem 0 0;
  font-size: 0.78rem;
  color: #f39595;
}

.hist-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.empty-box {
  padding: 2rem 1.3rem;
  text-align: center;
  color: var(--ink-muted);
  font-size: 0.88rem;
  line-height: 1.5;
}

.empty-box.inner {
  border-radius: 16px;
  background: rgba(8, 8, 8, 0.65);
  border: 1px dashed rgba(255, 255, 255, 0.1);
}

/* FOOTER */
.sf-footer {
  position: relative;
  z-index: 2;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
  background: rgba(5, 5, 5, 0.76);
  backdrop-filter: blur(12px);
  padding: 1.25rem 0;
}

.footer-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  font-size: 0.78rem;
  color: var(--ink-muted);
}

/* LIGHTBOX */
.lightbox-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(0, 0, 0, 0.92);
  backdrop-filter: blur(10px);
  display: grid;
  place-items: center;
  padding: 1.5rem;
}

.lightbox-close {
  position: absolute;
  top: 1.2rem;
  right: 1.2rem;
  width: 42px;
  height: 42px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: #101010;
  color: #ffffff;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.lightbox-img {
  max-width: min(94vw, 960px);
  max-height: 85vh;
  border-radius: 18px;
  object-fit: contain;
}

.spin {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* RESPONSIVIDADE */
@media (max-width: 980px) {
  .info-bento {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .booking-layout {
    grid-template-columns: 1fr;
  }

  .booking-aside {
    position: static;
  }

  .gallery-bento {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-auto-rows: 170px;
  }

  .closing-grid {
    grid-template-columns: 1fr;
  }

  .acc-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .hide-sm {
    display: none !important;
  }

  .nav-row {
    flex-wrap: wrap;
    row-gap: 0.55rem;
    padding-top: 0.65rem;
    padding-bottom: 0.65rem;
  }

  .nav-brand {
    flex: 1 1 auto;
  }

  .nav-auth {
    flex-shrink: 0;
  }

  .nav-links {
    order: 3;
    width: 100%;
    justify-content: space-between;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .nav-links::-webkit-scrollbar {
    display: none;
  }

  .nav-brand-txt small {
    display: none;
  }

  .nav-brand-txt strong {
    max-width: 160px;
    font-size: 0.88rem;
  }

  .nav-links button {
    flex: 1 1 auto;
    justify-content: center;
    white-space: nowrap;
    padding: 0.42rem 0.6rem;
    font-size: 0.73rem;
  }

  .hero-card {
    min-height: 310px;
    padding: 1.2rem 1.15rem 1.4rem;
    border-radius: 22px;
  }

  .hero-identity {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.9rem;
  }

  .hero-emblem {
    width: 64px;
    height: 64px;
    border-radius: 16px;
  }

  .hero-actions {
    width: 100%;
    align-items: stretch;
  }

  .hero-secondary-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .info-bento {
    grid-template-columns: 1fr;
  }

  .booking-stage {
    padding: 1.05rem;
  }

  .steps-bar {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .services-list,
  .barbers-pick-grid,
  .form-grid,
  .acc-kpis,
  .quick-srv-grid {
    grid-template-columns: 1fr;
  }

  .gal-card.featured {
    grid-column: span 2;
    grid-row: span 1;
  }
}
</style>
