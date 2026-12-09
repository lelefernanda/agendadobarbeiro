<script setup lang="ts">
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Loader2,
  MapPin,
  MessageCircle,
  Scissors,
  Search,
  Sparkles,
  Store,
  User,
  X,
} from 'lucide-vue-next'
import { computed, reactive, ref, watch } from 'vue'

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
  service_name: string
  barber_name: string
  client_name: string
  shop_name: string
  shop_whatsapp: string
  shop_address: string
  shop_city: string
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

// Estado do fluxo em 4 passos
const step = ref<1 | 2 | 3 | 4>(1)
const selectedServiceId = ref('')
const selectedBarberId = ref('')
const selectedDateKey = ref('') // YYYY-MM-DD
const selectedSlotIso = ref('')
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

const selectedService = computed(() => services.value.find((s) => s.id === selectedServiceId.value) ?? null)
const selectedBarber = computed(() => barbers.value.find((b) => b.barber_id === selectedBarberId.value) ?? null)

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
  if (!days || days.length === 0) return 'Consulte disponibilidade'
  return dayOrderMonSun
    .filter((d) => days.includes(d))
    .map((d) => dayLabelByNum[d])
    .join(', ')
}

function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase() || 'B'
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

// Próximos 14 dias para o seletor de data
const next14Days = computed(() => {
  const barberDays = selectedBarber.value?.work_days ?? [1, 2, 3, 4, 5, 6]
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  return Array.from({ length: 14 }, (_, idx) => {
    const d = new Date(today)
    d.setDate(today.getDate() + idx)
    const weekday = d.getDay()
    const works = barberDays.includes(weekday)
    return {
      key: toDateKey(d),
      date: d,
      weekdayLabel: idx === 0 ? 'Hoje' : idx === 1 ? 'Amanhã' : dayLabelByNum[weekday],
      dayNum: String(d.getDate()).padStart(2, '0'),
      monthLabel: d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''),
      works,
    }
  })
})

// Quando escolher barbeiro, já pré-seleciona o primeiro dia disponível dele
watch(selectedBarber, (b) => {
  if (!b) return
  selectedSlotIso.value = ''
  const firstOpen = next14Days.value.find((d) => d.works)
  selectedDateKey.value = firstOpen?.key ?? next14Days.value[0]?.key ?? ''
})

// Calcula horários livres de 30 em 30 min para o barbeiro + data selecionados
const availableSlots = computed(() => {
  const barber = selectedBarber.value
  const srv = selectedService.value
  if (!barber || !srv || !selectedDateKey.value) return []

  const dayObj = next14Days.value.find((d) => d.key === selectedDateKey.value)
  if (!dayObj || !dayObj.works) return []

  const startMin = parseMinutes(barber.work_start) ?? 9 * 60
  const endMin = parseMinutes(barber.work_end) ?? 19 * 60
  const lunchStart = parseMinutes(barber.lunch_start)
  const lunchEnd = parseMinutes(barber.lunch_end)
  const dur = srv.duration_minutes || 30

  const [y, m, day] = selectedDateKey.value.split('-').map((n) => Number.parseInt(n, 10))
  const nowMs = Date.now() + 10 * 60 * 1000 // exige ao menos 10 min de antecedência para hoje

  const barberBusy = busySlots.value
    .filter((slot) => slot.barber_id === barber.barber_id)
    .map((slot) => {
      const s = new Date(slot.scheduled_at).getTime()
      return { start: s, end: s + (slot.duration_minutes || 30) * 60 * 1000 }
    })

  const slots: Array<{ label: string; iso: string; busy: boolean }> = []

  for (let min = startMin; min + dur <= endMin; min += 30) {
    // Pula intervalo de almoço
    if (lunchStart !== null && lunchEnd !== null && min < lunchEnd && min + dur > lunchStart) {
      continue
    }

    const slotDate = new Date(y!, m! - 1, day!, Math.floor(min / 60), min % 60, 0, 0)
    const slotStartMs = slotDate.getTime()
    const slotEndMs = slotStartMs + dur * 60 * 1000

    // Pula horários que já passaram no dia de hoje
    if (slotStartMs < nowMs) continue

    const isBusy = barberBusy.some((b) => slotStartMs < b.end && slotEndMs > b.start)
    const hh = String(Math.floor(min / 60)).padStart(2, '0')
    const mm = String(min % 60).padStart(2, '0')

    slots.push({
      label: `${hh}:${mm}`,
      iso: slotDate.toISOString(),
      busy: isBusy,
    })
  }

  return slots
})

function chooseService(id: string) {
  selectedServiceId.value = id
  selectedSlotIso.value = ''
  step.value = 2
}

function chooseBarber(barberId: string) {
  selectedBarberId.value = barberId
  selectedSlotIso.value = ''
  step.value = 3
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

async function handleConfirmBooking() {
  if (booking.value || !shop.value || !selectedService.value || !selectedBarber.value || !selectedSlotIso.value) return
  bookingErr.value = ''

  if (clientForm.name.trim().length < 2 || clientForm.phone.replace(/\D/g, '').length < 8) {
    bookingErr.value = 'Preencha seu nome completo e um WhatsApp válido.'
    return
  }

  booking.value = true
  try {
    const res = await $fetch<{ ok: boolean; booking: ConfirmedBooking }>('/api/public/book', {
      method: 'POST',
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
    await refresh()
  } catch (err: unknown) {
    bookingErr.value =
      (err as { data?: { statusMessage?: string }; statusMessage?: string })?.data?.statusMessage ||
      (err as { statusMessage?: string })?.statusMessage ||
      'Não foi possível confirmar este horário. Tente escolher outro horário.'
  } finally {
    booking.value = false
  }
}

const confirmWhatsappUrl = computed(() => {
  const b = confirmedBooking.value
  if (!b) return ''
  const msg = [
    `Olá, ${b.shop_name}! Acabei de agendar pelo site:`,
    '',
    `Cliente: ${b.client_name}`,
    `Serviço: ${b.service_name} (${formatMoney(b.price_cents)})`,
    `Profissional: ${b.barber_name}`,
    `Data e horário: ${formatFullDateTime(b.scheduled_at)}`,
    '',
    'Tudo certo por aí?',
  ].join('\n')
  return waUrl(b.shop_whatsapp, msg)
})

function resetForNewBooking() {
  confirmedBooking.value = null
  selectedServiceId.value = ''
  selectedBarberId.value = ''
  selectedSlotIso.value = ''
  clientForm.notes = ''
  bookingErr.value = ''
  step.value = 1
}
</script>

<template>
  <div class="storefront-root" :style="{ '--brand': shop?.accent_color || '#D4AD55' }">
    <!-- Carregando -->
    <div v-if="pending" class="state-screen">
      <Loader2 :size="26" class="spin brand-txt" />
      <p>Carregando barbearia...</p>
    </div>

    <!-- Barbearia não encontrada -->
    <div v-else-if="!pageData || pageData.status === 'not_found'" class="state-screen">
      <div class="state-card">
        <Store :size="28" class="brand-txt" />
        <h1>Barbearia não encontrada</h1>
        <p>Verifique se o link foi copiado corretamente ou peça o link atualizado diretamente para a sua barbearia.</p>
      </div>
    </div>

    <!-- Barbearia pausada / bloqueada -->
    <div v-else-if="pageData.status === 'unavailable'" class="state-screen">
      <div class="state-card">
        <Store :size="28" class="brand-txt" />
        <h1>{{ pageData.shopName || 'Agendamento indisponível' }}</h1>
        <p>O agendamento online desta barbearia está temporariamente pausado. Entre em contato diretamente com a unidade.</p>
      </div>
    </div>

    <!-- PÁGINA EXCLUSIVA DA BARBEARIA -->
    <template v-else-if="shop">
      <!-- HERO / CAPA COM IDENTIDADE DA MARCA -->
      <header class="shop-hero">
        <img v-if="shop.cover_url" :src="shop.cover_url" :alt="shop.name" class="hero-cover" />
        <div v-else class="hero-fallback" />
        <div class="hero-scrim" />

        <div class="sf-container hero-inner">
          <div class="hero-brand-row">
            <div class="shop-logo">
              <img v-if="shop.logo_url" :src="shop.logo_url" :alt="shop.name" />
              <span v-else>{{ shop.name.slice(0, 2).toUpperCase() }}</span>
            </div>

            <div class="hero-titles">
              <span class="open-badge"><Sparkles :size="11" /> Agendamento Online</span>
              <h1>{{ shop.name }}</h1>
              <p v-if="shop.tagline" class="hero-tagline">{{ shop.tagline }}</p>
              <p class="hero-address">
                <MapPin :size="13" />
                <span>{{ shop.address }} · {{ shop.city }}</span>
              </p>
            </div>
          </div>

          <a
            :href="waUrl(shop.phone_whatsapp, `Olá ${shop.name}, vim pelo link de agendamento!`)"
            target="_blank"
            rel="noopener noreferrer"
            class="hero-wa-btn"
          >
            <MessageCircle :size="15" />
            <span>Falar no WhatsApp</span>
          </a>
        </div>
      </header>

      <main class="sf-container sf-main">
        <!-- GALERIA DO ESPAÇO (quando a barbearia tiver fotos) -->
        <section v-if="shop.gallery_urls.length > 0 && !confirmedBooking" class="gallery-section">
          <div class="sec-mini-head">
            <ImageIcon :size="14" class="brand-txt" />
            <span>Nosso Espaço &amp; Trabalhos</span>
          </div>
          <div class="gallery-strip">
            <button
              v-for="(url, idx) in shop.gallery_urls"
              :key="url"
              type="button"
              class="gal-thumb"
              @click="lightboxUrl = url"
            >
              <img :src="url" :alt="`${shop.name} foto ${idx + 1}`" loading="lazy" />
            </button>
          </div>
        </section>

        <!-- COMPROVANTE DE AGENDAMENTO CONFIRMADO -->
        <section v-if="confirmedBooking" class="receipt-card">
          <div class="receipt-ico"><CheckCircle2 :size="36" /></div>
          <span class="receipt-eyebrow">HORÁRIO CONFIRMADO</span>
          <h2>Seu corte está agendado!</h2>
          <p class="receipt-sub">
            Tudo registrado na agenda de <strong>{{ confirmedBooking.barber_name }}</strong>. Envie a confirmação rápida no
            WhatsApp da barbearia abaixo.
          </p>

          <dl class="receipt-details">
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
              <dt>Valor</dt>
              <dd class="ok-txt">{{ formatMoney(confirmedBooking.price_cents) }}</dd>
            </div>
          </dl>

          <div class="receipt-actions">
            <a :href="confirmWhatsappUrl" target="_blank" rel="noopener noreferrer" class="brand-btn">
              <MessageCircle :size="16" />
              <span>Enviar confirmação no WhatsApp</span>
            </a>
            <button type="button" class="ghost-btn" @click="resetForNewBooking">Fazer outro agendamento</button>
          </div>
        </section>

        <!-- FLUXO INTERATIVO DE AGENDAMENTO EM 4 PASSOS -->
        <section v-else class="booking-shell">
          <!-- Barra de Progresso -->
          <nav class="steps-nav" aria-label="Etapas do agendamento">
            <button type="button" :class="{ active: step === 1, done: step > 1 }" @click="step = 1">
              <span class="step-num"><Check v-if="step > 1" :size="12" /><template v-else>1</template></span>
              <span>Serviço</span>
            </button>
            <button
              type="button"
              :class="{ active: step === 2, done: step > 2 }"
              :disabled="!selectedService"
              @click="selectedService && (step = 2)"
            >
              <span class="step-num"><Check v-if="step > 2" :size="12" /><template v-else>2</template></span>
              <span>Barbeiro</span>
            </button>
            <button
              type="button"
              :class="{ active: step === 3, done: step > 3 }"
              :disabled="!selectedBarber"
              @click="selectedBarber && (step = 3)"
            >
              <span class="step-num"><Check v-if="step > 3" :size="12" /><template v-else>3</template></span>
              <span>Horário</span>
            </button>
            <button
              type="button"
              :class="{ active: step === 4 }"
              :disabled="!selectedSlotIso"
              @click="selectedSlotIso && (step = 4)"
            >
              <span class="step-num">4</span>
              <span>Confirmar</span>
            </button>
          </nav>

          <!-- PASSO 1: SERVIÇOS -->
          <div v-if="step === 1" class="step-body">
            <div class="step-head">
              <h2><Scissors :size="17" class="brand-txt" /> Escolha o corte ou serviço</h2>
              <p>Toque no serviço desejado para ver os profissionais disponíveis.</p>
            </div>

            <div v-if="services.length === 0" class="empty-box">
              Esta barbearia ainda está cadastrando sua tabela de serviços. Fale diretamente no WhatsApp acima.
            </div>

            <div v-else class="services-grid">
              <button
                v-for="srv in services"
                :key="srv.id"
                type="button"
                class="srv-card"
                :class="{ selected: selectedServiceId === srv.id }"
                @click="chooseService(srv.id)"
              >
                <div v-if="srv.image_url" class="srv-photo">
                  <img :src="srv.image_url" :alt="srv.name" loading="lazy" />
                </div>
                <div class="srv-info">
                  <strong>{{ srv.name }}</strong>
                  <p v-if="srv.description">{{ srv.description }}</p>
                  <div class="srv-footer">
                    <span class="srv-price">{{ formatMoney(srv.price_cents) }}</span>
                    <span class="srv-dur"><Clock :size="12" /> {{ srv.duration_minutes }} min</span>
                  </div>
                </div>
              </button>
            </div>
          </div>

          <!-- PASSO 2: BARBEIROS -->
          <div v-else-if="step === 2" class="step-body">
            <div class="step-head-row">
              <div>
                <h2><User :size="17" class="brand-txt" /> Escolha o profissional</h2>
                <p>Serviço escolhido: <strong>{{ selectedService?.name }}</strong> ({{ formatMoney(selectedService?.price_cents || 0) }})</p>
              </div>
              <button type="button" class="back-step-btn" @click="step = 1">
                <ArrowLeft :size="14" /> Trocar serviço
              </button>
            </div>

            <div v-if="barbers.length > 5" class="search-wrap">
              <Search :size="15" />
              <input v-model="barberSearch" type="text" placeholder="Buscar barbeiro pelo nome ou especialidade..." />
            </div>

            <div v-if="filteredBarbers.length === 0" class="empty-box">
              Nenhum profissional disponível encontrado.
            </div>

            <div v-else class="barbers-grid">
              <button
                v-for="b in filteredBarbers"
                :key="b.id"
                type="button"
                class="barber-card"
                :class="{ selected: selectedBarberId === b.barber_id }"
                @click="chooseBarber(b.barber_id)"
              >
                <span class="barber-avatar">
                  <img v-if="b.avatar_url" :src="b.avatar_url" :alt="b.display_name" />
                  <template v-else>{{ initialsOf(b.display_name) }}</template>
                </span>
                <div class="barber-meta">
                  <strong>{{ b.display_name }}</strong>
                  <span class="barber-spec">{{ b.specialty || 'Barbeiro profissional' }}</span>
                  <small>{{ formatWorkDays(b.work_days) }}</small>
                </div>
              </button>
            </div>
          </div>

          <!-- PASSO 3: DATA E HORÁRIO -->
          <div v-else-if="step === 3" class="step-body">
            <div class="step-head-row">
              <div>
                <h2><Calendar :size="17" class="brand-txt" /> Escolha o dia e o horário</h2>
                <p>
                  <strong>{{ selectedService?.name }}</strong> com <strong>{{ selectedBarber?.display_name }}</strong>
                </p>
              </div>
              <button type="button" class="back-step-btn" @click="step = 2">
                <ArrowLeft :size="14" /> Trocar barbeiro
              </button>
            </div>

            <!-- Seletor horizontal de 14 dias -->
            <div class="dates-strip">
              <button
                v-for="d in next14Days"
                :key="d.key"
                type="button"
                class="date-pill"
                :class="{ active: selectedDateKey === d.key, off: !d.works }"
                :disabled="!d.works"
                @click="
                  () => {
                    selectedDateKey = d.key
                    selectedSlotIso = ''
                  }
                "
              >
                <span class="dp-week">{{ d.weekdayLabel }}</span>
                <strong class="dp-day">{{ d.dayNum }}</strong>
                <span class="dp-month">{{ d.works ? d.monthLabel : 'Folga' }}</span>
              </button>
            </div>

            <!-- Grade de horários livres -->
            <div v-if="availableSlots.length === 0" class="empty-box">
              Nenhum horário livre disponível nesta data. Selecione outro dia acima.
            </div>

            <div v-else class="slots-grid">
              <button
                v-for="slot in availableSlots"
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

          <!-- PASSO 4: DADOS DO CLIENTE & CONFIRMAÇÃO -->
          <div v-else class="step-body">
            <div class="step-head-row">
              <div>
                <h2><CheckCircle2 :size="17" class="brand-txt" /> Finalizar Agendamento</h2>
                <p>Revise seu horário e informe seu nome e WhatsApp (não precisa criar senha).</p>
              </div>
              <button type="button" class="back-step-btn" @click="step = 3">
                <ArrowLeft :size="14" /> Trocar horário
              </button>
            </div>

            <div class="summary-pill-box">
              <div>
                <span>Serviço</span>
                <strong>{{ selectedService?.name }} · {{ formatMoney(selectedService?.price_cents || 0) }}</strong>
              </div>
              <div>
                <span>Profissional</span>
                <strong>{{ selectedBarber?.display_name }}</strong>
              </div>
              <div>
                <span>Data e Horário</span>
                <strong class="brand-txt">{{ formatFullDateTime(selectedSlotIso) }}</strong>
              </div>
            </div>

            <form class="client-form" @submit.prevent="handleConfirmBooking">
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
                  <span>Alguma observação? (opcional)</span>
                  <input v-model="clientForm.notes" type="text" placeholder="Ex.: Preferência de máquina ou detalhe do corte" />
                </label>
              </div>

              <p v-if="bookingErr" class="msg-err">{{ bookingErr }}</p>

              <button type="submit" class="brand-btn full" :disabled="booking">
                <Loader2 v-if="booking" :size="16" class="spin" />
                <Check v-else :size="16" />
                <span>{{ booking ? 'Confirmando horário...' : 'Confirmar Agendamento' }}</span>
              </button>
            </form>
          </div>
        </section>
      </main>

      <footer class="sf-footer">
        <div class="sf-container">
          <span>{{ shop.name }} · {{ shop.city }}</span>
        </div>
      </footer>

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
  min-height: 100vh;
  background: #000000;
  color: var(--ink);
  display: flex;
  flex-direction: column;
}

.sf-container {
  width: 100%;
  max-width: 960px;
  margin: 0 auto;
  padding: 0 1.1rem;
}

.brand-txt {
  color: var(--brand);
}

.ok-txt {
  color: #5ee0a4;
}

/* Estados de carregamento / indisponível */
.state-screen {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.8rem;
  padding: 1.5rem;
  text-align: center;
}

.state-card {
  max-width: 440px;
  padding: 2rem 1.6rem;
  border-radius: 18px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.65rem;
}

.state-card h1 {
  margin: 0;
  font-size: 1.25rem;
}

.state-card p {
  margin: 0;
  font-size: 0.88rem;
  color: var(--ink-muted);
  line-height: 1.55;
}

/* Hero da Barbearia */
.shop-hero {
  position: relative;
  min-height: 250px;
  display: flex;
  align-items: flex-end;
  padding: 2.2rem 0 1.75rem;
  overflow: hidden;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.hero-cover,
.hero-fallback,
.hero-scrim {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.hero-cover {
  object-fit: cover;
}

.hero-fallback {
  background: radial-gradient(circle at top right, color-mix(in srgb, var(--brand) 28%, #050505), #000000 72%);
}

.hero-scrim {
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.35) 0%, rgba(0, 0, 0, 0.92) 100%);
}

.hero-inner {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.15rem;
}

.hero-brand-row {
  display: flex;
  align-items: center;
  gap: 1rem;
  min-width: 0;
}

.shop-logo {
  width: 72px;
  height: 72px;
  border-radius: 18px;
  overflow: hidden;
  background: #0c0c0c;
  border: 2px solid var(--brand);
  color: var(--brand);
  display: grid;
  place-items: center;
  font-size: 1.35rem;
  font-weight: 800;
  flex-shrink: 0;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.65);
}

.shop-logo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.hero-titles {
  min-width: 0;
}

.open-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.22rem 0.62rem;
  border-radius: 999px;
  background: color-mix(in srgb, var(--brand) 16%, transparent);
  border: 1px solid color-mix(in srgb, var(--brand) 48%, transparent);
  color: var(--brand);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.hero-titles h1 {
  margin: 0.32rem 0 0;
  font-size: clamp(1.38rem, 4vw, 2rem);
  font-weight: 800;
  line-height: 1.15;
}

.hero-tagline {
  margin: 0.25rem 0 0;
  font-size: 0.86rem;
  color: #d6d6d6;
}

.hero-address {
  margin: 0.35rem 0 0;
  display: inline-flex;
  align-items: center;
  gap: 0.32rem;
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.hero-wa-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.6rem 1.05rem;
  border-radius: 999px;
  border: 1px solid rgba(82, 209, 152, 0.48);
  background: rgba(82, 209, 152, 0.14);
  color: #79e6b4;
  font-size: 0.8rem;
  font-weight: 700;
  text-decoration: none;
  flex-shrink: 0;
}

/* Principal */
.sf-main {
  flex: 1;
  padding-top: 1.5rem;
  padding-bottom: 3.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
}

/* Galeria */
.gallery-section {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.sec-mini-head {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--ink-muted);
  text-transform: uppercase;
  letter-spacing: 0.07em;
}

.gallery-strip {
  display: flex;
  gap: 0.65rem;
  overflow-x: auto;
  padding-bottom: 0.25rem;
}

.gal-thumb {
  width: 144px;
  height: 98px;
  border-radius: 12px;
  overflow: hidden;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #0c0c0c;
  cursor: pointer;
  flex-shrink: 0;
}

.gal-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* Shell de Agendamento */
.booking-shell {
  border-radius: 20px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.09);
  overflow: hidden;
}

.steps-nav {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: #111111;
}

.steps-nav button {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.42rem;
  padding: 0.88rem 0.35rem;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--ink-dim);
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}

.steps-nav button:disabled {
  cursor: default;
  opacity: 0.5;
}

.steps-nav button.active {
  color: var(--ink);
  border-bottom-color: var(--brand);
}

.steps-nav button.done {
  color: var(--brand);
}

.step-num {
  width: 20px;
  height: 20px;
  border-radius: 999px;
  border: 1px solid currentColor;
  display: grid;
  place-items: center;
  font-size: 0.68rem;
  flex-shrink: 0;
}

.steps-nav button.active .step-num {
  background: var(--brand);
  border-color: var(--brand);
  color: #090909;
}

.step-body {
  padding: clamp(1.1rem, 3vw, 1.65rem);
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.step-head h2,
.step-head-row h2 {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.48rem;
  font-size: 1.08rem;
}

.step-head p,
.step-head-row p {
  margin: 0.25rem 0 0;
  font-size: 0.8rem;
  color: var(--ink-muted);
}

.step-head-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.back-step-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.42rem 0.78rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
}

.back-step-btn:hover {
  color: var(--ink);
  border-color: var(--brand);
}

/* Passo 1: Serviços */
.services-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.8rem;
}

@media (min-width: 640px) {
  .services-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.srv-card {
  width: 100%;
  text-align: left;
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  padding: 0.95rem;
  border-radius: 14px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.09);
  color: var(--ink);
  font-family: inherit;
  cursor: pointer;
  transition: border-color 0.18s ease, transform 0.18s ease;
}

.srv-card:hover,
.srv-card.selected {
  border-color: var(--brand);
  background: color-mix(in srgb, var(--brand) 7%, #050505);
}

.srv-photo {
  width: 72px;
  height: 72px;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.1);
  flex-shrink: 0;
}

.srv-photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.srv-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.srv-info strong {
  font-size: 0.94rem;
}

.srv-info p {
  margin: 0;
  font-size: 0.76rem;
  color: var(--ink-muted);
  line-height: 1.4;
}

.srv-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  margin-top: 0.25rem;
}

.srv-price {
  font-size: 0.98rem;
  font-weight: 800;
  color: var(--brand);
}

.srv-dur {
  display: inline-flex;
  align-items: center;
  gap: 0.28rem;
  font-size: 0.74rem;
  color: var(--ink-muted);
}

/* Passo 2: Barbeiros */
.search-wrap {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.62rem 0.9rem;
  border-radius: 10px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.14);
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

.barbers-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.8rem;
}

@media (min-width: 600px) {
  .barbers-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.barber-card {
  width: 100%;
  text-align: left;
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding: 0.95rem 1rem;
  border-radius: 14px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.09);
  color: var(--ink);
  font-family: inherit;
  cursor: pointer;
}

.barber-card:hover,
.barber-card.selected {
  border-color: var(--brand);
  background: color-mix(in srgb, var(--brand) 7%, #050505);
}

.barber-avatar {
  width: 56px;
  height: 56px;
  border-radius: 999px;
  overflow: hidden;
  border: 2px solid color-mix(in srgb, var(--brand) 65%, transparent);
  background: #141414;
  color: var(--brand);
  display: grid;
  place-items: center;
  font-size: 1rem;
  font-weight: 800;
  flex-shrink: 0;
}

.barber-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.barber-meta {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.16rem;
}

.barber-meta strong {
  font-size: 0.95rem;
}

.barber-spec {
  font-size: 0.78rem;
  color: var(--brand);
}

.barber-meta small {
  font-size: 0.72rem;
  color: var(--ink-muted);
}

/* Passo 3: Datas e Horários */
.dates-strip {
  display: flex;
  gap: 0.5rem;
  overflow-x: auto;
  padding-bottom: 0.35rem;
}

.date-pill {
  min-width: 68px;
  padding: 0.65rem 0.5rem;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #050505;
  color: var(--ink);
  font-family: inherit;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.14rem;
  cursor: pointer;
  flex-shrink: 0;
}

.date-pill.active {
  border-color: var(--brand);
  background: var(--brand);
  color: #090909;
}

.date-pill.off {
  opacity: 0.36;
  cursor: not-allowed;
}

.dp-week,
.dp-month {
  font-size: 0.68rem;
  text-transform: capitalize;
  opacity: 0.85;
}

.dp-day {
  font-size: 1.05rem;
  font-weight: 800;
}

.slots-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.55rem;
}

@media (min-width: 560px) {
  .slots-grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}

.slot-btn {
  padding: 0.72rem 0.4rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #050505;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.1rem;
}

.slot-btn:hover:not(:disabled),
.slot-btn.active {
  border-color: var(--brand);
  background: color-mix(in srgb, var(--brand) 18%, #050505);
  color: var(--brand);
}

.slot-btn.busy {
  opacity: 0.35;
  cursor: not-allowed;
  text-decoration: line-through;
}

.slot-btn small {
  font-size: 0.62rem;
  font-weight: 500;
  text-decoration: none;
}

/* Passo 4: Confirmação */
.summary-pill-box {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.75rem;
  padding: 1rem;
  border-radius: 12px;
  background: #050505;
  border: 1px solid color-mix(in srgb, var(--brand) 38%, transparent);
}

@media (min-width: 600px) {
  .summary-pill-box {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.summary-pill-box > div {
  display: flex;
  flex-direction: column;
  gap: 0.18rem;
}

.summary-pill-box span {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--ink-dim);
}

.summary-pill-box strong {
  font-size: 0.88rem;
}

.client-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.form-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.85rem;
}

@media (min-width: 600px) {
  .form-grid {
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
}

.field span {
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.field input {
  width: 100%;
  min-width: 0;
  padding: 0.78rem 0.92rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #050505;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.88rem;
  outline: none;
}

.field input:focus {
  border-color: var(--brand);
}

.brand-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.85rem 1.35rem;
  border-radius: 999px;
  border: 0;
  background: var(--brand);
  color: #090909;
  font-family: inherit;
  font-size: 0.9rem;
  font-weight: 800;
  text-decoration: none;
  cursor: pointer;
}

.brand-btn.full {
  width: 100%;
}

.brand-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.ghost-btn {
  padding: 0.78rem 1.2rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: transparent;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
}

/* Comprovante */
.receipt-card {
  padding: clamp(1.4rem, 4vw, 2.2rem);
  border-radius: 20px;
  background: #0c0c0c;
  border: 1px solid color-mix(in srgb, var(--brand) 48%, transparent);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.9rem;
}

.receipt-ico {
  color: #5ee0a4;
}

.receipt-eyebrow {
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.14em;
  color: var(--brand);
}

.receipt-card h2 {
  margin: 0;
  font-size: 1.4rem;
}

.receipt-sub {
  margin: 0;
  font-size: 0.86rem;
  color: var(--ink-muted);
  max-width: 480px;
  line-height: 1.5;
}

.receipt-details {
  width: 100%;
  max-width: 520px;
  margin: 0.4rem 0;
  padding: 1rem 1.15rem;
  border-radius: 14px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  font-size: 0.85rem;
}

.receipt-details > div {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  text-align: left;
}

.receipt-details dt {
  color: var(--ink-muted);
}

.receipt-details dd {
  margin: 0;
  font-weight: 600;
  text-align: right;
}

.receipt-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.7rem;
  margin-top: 0.4rem;
  width: 100%;
}

.empty-box {
  padding: 1.65rem;
  text-align: center;
  border-radius: 12px;
  background: #050505;
  border: 1px dashed rgba(255, 255, 255, 0.12);
  color: var(--ink-muted);
  font-size: 0.84rem;
}

.msg-err {
  margin: 0;
  padding: 0.75rem 0.95rem;
  border-radius: 10px;
  background: rgba(226, 114, 114, 0.12);
  border: 1px solid rgba(226, 114, 114, 0.4);
  color: #f6b0b0;
  font-size: 0.84rem;
}

.sf-footer {
  border-top: 1px solid rgba(255, 255, 255, 0.07);
  padding: 1.25rem 0;
  text-align: center;
  font-size: 0.76rem;
  color: var(--ink-dim);
}

/* Lightbox */
.lightbox-backdrop {
  position: fixed;
  inset: 0;
  z-index: 160;
  background: rgba(0, 0, 0, 0.92);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
}

.lightbox-close {
  position: fixed;
  top: 1.15rem;
  right: 1.15rem;
  width: 40px;
  height: 40px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(0, 0, 0, 0.7);
  color: #ffffff;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.lightbox-img {
  max-width: 100%;
  max-height: 88vh;
  border-radius: 14px;
  object-fit: contain;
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
