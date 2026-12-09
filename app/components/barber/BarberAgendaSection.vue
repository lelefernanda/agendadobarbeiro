<script setup lang="ts">
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  Loader2,
  MessageCircle,
  Plus,
  Scissors,
  UserCheck,
  Wallet,
  XCircle,
} from 'lucide-vue-next'
import { computed, reactive, ref, watch } from 'vue'
import { useActionDialog } from '~/composables/useActionDialog'
import { useSupabase } from '~/composables/useSupabase'
import type { Database } from '~/types/database.types'

type ServiceRow = Database['public']['Tables']['services']['Row']
type ClientRow = Database['public']['Tables']['clients']['Row']
type AppointmentRow = Database['public']['Tables']['appointments']['Row']

const props = defineProps<{
  appointments: AppointmentRow[]
  clients: ClientRow[]
  services: ServiceRow[]
  preselectClientId?: string | null
}>()

const emit = defineEmits<{
  (e: 'changed', message: string): void
  (e: 'clearPreselect'): void
}>()

const filterMode = ref<'pending' | 'today' | 'upcoming' | 'week' | 'completed' | 'all'>('today')
const showNewForm = ref(false)
const clientMode = ref<'existing' | 'new'>('new')
const saving = ref(false)
const formErr = ref('')

const form = reactive({
  client_id: '',
  new_name: '',
  new_phone: '',
  service_id: '',
  scheduled_at: new Date().toISOString().slice(0, 16),
  notes: '',
})

function openNewAppointment(clientId?: string) {
  formErr.value = ''
  if (clientId) {
    clientMode.value = 'existing'
    form.client_id = clientId
  } else {
    clientMode.value = props.clients.length > 0 ? 'existing' : 'new'
    form.client_id = ''
  }
  form.new_name = ''
  form.new_phone = ''
  form.scheduled_at = new Date().toISOString().slice(0, 16)
  form.notes = ''
  showNewForm.value = true
}

// Se veio de "Agendar" na aba Clientes
watch(
  () => props.preselectClientId,
  (cid) => {
    if (cid) {
      openNewAppointment(cid)
      emit('clearPreselect')
    }
  },
  { immediate: true },
)

function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })
}

function waUrl(phone: string, text = ''): string {
  const digits = phone.replace(/\D/g, '')
  const withCountry = digits.startsWith('55') ? digits : `55${digits}`
  return text ? `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}` : `https://wa.me/${withCountry}`
}

function clientById(id: string) {
  return props.clients.find((c) => c.id === id)
}

function serviceById(id: string) {
  return props.services.find((s) => s.id === id)
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

const todayCount = computed(() => {
  const now = new Date()
  return props.appointments.filter((a) => a.status !== 'cancelled' && isSameDay(new Date(a.scheduled_at), now)).length
})

const monthStats = computed(() => {
  const now = new Date()
  const completed = props.appointments.filter((a) => {
    const d = new Date(a.updated_at || a.scheduled_at)
    return a.status === 'completed' && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
  })
  const revenue = completed.reduce((acc, a) => acc + a.price_cents, 0)
  const scheduledCents = props.appointments
    .filter((a) => a.status === 'confirmed' || a.status === 'pending')
    .reduce((acc, a) => acc + a.price_cents, 0)
  return { count: completed.length, revenue, scheduledCents }
})

const pendingApptsCount = computed(() => props.appointments.filter((a) => a.status === 'pending').length)

const userPickedFilter = ref(false)
function selectFilter(next: 'pending' | 'today' | 'upcoming' | 'week' | 'completed' | 'all') {
  userPickedFilter.value = true
  filterMode.value = next
}

watch(
  pendingApptsCount,
  (count) => {
    if (count > 0 && !userPickedFilter.value) {
      filterMode.value = 'pending'
    } else if (count === 0 && filterMode.value === 'pending') {
      filterMode.value = 'upcoming'
    }
  },
  { immediate: true },
)

const filteredAppointments = computed(() => {
  const now = new Date()
  const startOfToday = new Date(now)
  startOfToday.setHours(0, 0, 0, 0)
  const endOfWeek = new Date(startOfToday)
  endOfWeek.setDate(startOfToday.getDate() + 7)

  const list = props.appointments.filter((a) => {
    const d = new Date(a.scheduled_at)
    if (filterMode.value === 'pending') return a.status === 'pending'
    if (filterMode.value === 'today') return isSameDay(d, now)
    if (filterMode.value === 'upcoming') return d >= startOfToday && a.status !== 'cancelled' && a.status !== 'completed'
    if (filterMode.value === 'week') return d >= startOfToday && d <= endOfWeek && a.status !== 'cancelled'
    if (filterMode.value === 'completed') return a.status === 'completed'
    return true
  })

  return list.slice().sort((a, b) => {
    const diff = new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
    return filterMode.value === 'completed' || filterMode.value === 'all' ? -diff : diff
  })
})

function statusLabel(status: AppointmentRow['status']): string {
  if (status === 'completed') return 'Concluído'
  if (status === 'confirmed') return 'Confirmado'
  if (status === 'pending') return 'Aguardando confirmação'
  if (status === 'no_show') return 'Faltou'
  return 'Recusado / Cancelado'
}

const { askPrompt } = useActionDialog()

async function updateStatus(appt: AppointmentRow, next: AppointmentRow['status']) {
  let reason: string | null | undefined = undefined
  if (next === 'cancelled' && appt.status === 'pending') {
    const cliName = clientById(appt.client_id)?.full_name || 'Cliente'
    const input = await askPrompt({
      title: 'Recusar Solicitação de Horário',
      subtitle: `${cliName} · ${formatDate(appt.scheduled_at)} às ${formatTime(appt.scheduled_at)}`,
      description: 'O cliente verá o status como recusado e o motivo informado (se você preencher) no histórico dele.',
      placeholder: 'Ex.: Horário indisponível, sugiro remarcar para outro período...',
      suggestions: ['Horário indisponível', 'Imprevisto na agenda', 'Por favor, escolha outro horário'],
      confirmLabel: 'Confirmar Recusa',
      tone: 'danger',
    })
    if (input === null) return
    reason = input.trim() || null
  }
  const patch: Record<string, unknown> = { status: next }
  if (reason !== undefined) patch.rejection_reason = reason

  const supabase = useSupabase()
  const { error } = await supabase.from('appointments').update(patch).eq('id', appt.id)
  if (!error) {
    emit('changed', next === 'confirmed' ? 'Agendamento aceito e confirmado!' : `Horário marcado como ${statusLabel(next)}.`)
  }
}

async function handleCreateWalkIn() {
  if (saving.value) return
  formErr.value = ''

  if (!form.service_id || !form.scheduled_at) {
    formErr.value = 'Selecione o serviço e a data/hora.'
    return
  }
  if (clientMode.value === 'existing' && !form.client_id) {
    formErr.value = 'Selecione um cliente da lista ou clique em "Novo cliente".'
    return
  }
  if (clientMode.value === 'new' && (!form.new_name.trim() || !form.new_phone.trim())) {
    formErr.value = 'Informe o nome e o WhatsApp do cliente.'
    return
  }

  saving.value = true
  try {
    const supabase = useSupabase()
    const { data: sess } = await supabase.auth.getSession()
    const token = sess.session?.access_token
    if (!token) {
      formErr.value = 'Sessão expirada. Entre novamente.'
      return
    }

    const body: Record<string, unknown> = {
      service_id: form.service_id,
      scheduled_at: form.scheduled_at,
      notes: form.notes.trim(),
    }

    if (clientMode.value === 'existing') {
      body.client_id = form.client_id
    } else {
      body.new_client = {
        full_name: form.new_name.trim(),
        phone_whatsapp: form.new_phone.trim(),
      }
    }

    await $fetch('/api/barber/create-appointment', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body,
    })

    showNewForm.value = false
    emit('changed', 'Novo horário registrado na sua agenda!')
  } catch (err: unknown) {
    formErr.value =
      (err as { data?: { statusMessage?: string }; statusMessage?: string })?.data?.statusMessage ||
      (err as { statusMessage?: string })?.statusMessage ||
      'Erro ao registrar agendamento.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="agenda-root">
    <!-- 4 KPIs Privados do Barbeiro -->
    <section class="kpi-grid">
      <div class="kpi-card gold-card">
        <span><Clock :size="14" class="gold" /> Hoje</span>
        <strong class="gold">{{ todayCount }}</strong>
        <small>Agendamento(s) para hoje</small>
      </div>
      <div class="kpi-card">
        <span><Scissors :size="14" /> Cortes no Mês</span>
        <strong>{{ monthStats.count }}</strong>
        <small>Atendimentos concluídos</small>
      </div>
      <div class="kpi-card">
        <span><Wallet :size="14" class="ok" /> Minha Produção (Mês)</span>
        <strong class="ok">{{ formatMoney(monthStats.revenue) }}</strong>
        <small v-if="monthStats.scheduledCents > 0">Previsto na agenda: {{ formatMoney(monthStats.scheduledCents) }}</small>
        <small v-else>Somente seus cortes concluídos</small>
      </div>
      <div class="kpi-card">
        <span><UserCheck :size="14" /> Meus Clientes</span>
        <strong>{{ clients.length }}</strong>
        <small>Atendidos por você</small>
      </div>
    </section>

    <section class="panel-box">
      <div v-if="pendingApptsCount > 0" class="pending-alert">
        <span><strong>{{ pendingApptsCount }} novo(s) pedido(s)</strong> de agendamento aguardando você aceitar ou recusar!</span>
        <button type="button" class="act-btn gold" @click="filterMode = 'pending'">Ver pendentes</button>
      </div>

      <div class="toolbar">
        <div class="filter-pills">
          <button
            v-if="pendingApptsCount > 0"
            type="button"
            :class="{ active: filterMode === 'pending' }"
            @click="selectFilter('pending')"
          >
            Pendentes ({{ pendingApptsCount }})
          </button>
          <button type="button" :class="{ active: filterMode === 'today' }" @click="selectFilter('today')">Hoje</button>
          <button type="button" :class="{ active: filterMode === 'upcoming' }" @click="selectFilter('upcoming')">Próximos</button>
          <button type="button" :class="{ active: filterMode === 'week' }" @click="selectFilter('week')">7 dias</button>
          <button type="button" :class="{ active: filterMode === 'completed' }" @click="selectFilter('completed')">Concluídos</button>
          <button type="button" :class="{ active: filterMode === 'all' }" @click="selectFilter('all')">Todos</button>
        </div>

        <button type="button" class="pill-primary sm" @click="openNewAppointment()">
          <Plus :size="14" />
          <span>Novo Encaixe / Horário</span>
        </button>
      </div>

      <!-- Formulário de Novo Agendamento / Encaixe -->
      <form v-if="showNewForm" class="inline-form" @submit.prevent="handleCreateWalkIn">
        <h4>Registrar horário na minha agenda</h4>

        <div class="client-mode-toggle">
          <button type="button" :class="{ active: clientMode === 'new' }" @click="clientMode = 'new'">
            Novo Cliente (Encaixe)
          </button>
          <button
            type="button"
            :class="{ active: clientMode === 'existing' }"
            :disabled="clients.length === 0"
            @click="clientMode = 'existing'"
          >
            Cliente Já Atendido ({{ clients.length }})
          </button>
        </div>

        <div class="form-grid">
          <template v-if="clientMode === 'new'">
            <label class="field">
              <span>Nome do cliente *</span>
              <input v-model="form.new_name" type="text" required placeholder="Ex.: João Pedro" />
            </label>
            <label class="field">
              <span>WhatsApp do cliente *</span>
              <input v-model="form.new_phone" type="tel" required placeholder="(19) 99999-9999" />
            </label>
          </template>
          <label v-else class="field full">
            <span>Selecione o cliente *</span>
            <select v-model="form.client_id" required>
              <option value="" disabled>Escolha um cliente...</option>
              <option v-for="c in clients" :key="c.id" :value="c.id">{{ c.full_name }} · {{ c.phone_whatsapp }}</option>
            </select>
          </label>

          <label class="field">
            <span>Corte / Serviço *</span>
            <select v-model="form.service_id" required>
              <option value="" disabled>Escolha o serviço...</option>
              <option v-for="s in services.filter((x) => x.active)" :key="s.id" :value="s.id">
                {{ s.name }} — {{ formatMoney(s.price_cents) }} ({{ s.duration_minutes }} min)
              </option>
            </select>
          </label>

          <label class="field">
            <span>Data e hora *</span>
            <input v-model="form.scheduled_at" type="datetime-local" required />
          </label>

          <label class="field full">
            <span>Observação do corte (opcional)</span>
            <input v-model="form.notes" type="text" placeholder="Ex.: Degradê navalhado na zero, barba desenhada" />
          </label>
        </div>

        <p v-if="formErr" class="msg-err">{{ formErr }}</p>

        <div class="row-actions">
          <button type="submit" class="pill-primary sm" :disabled="saving">
            <Loader2 v-if="saving" :size="14" class="spin" />
            <span>{{ saving ? 'Salvando...' : 'Confirmar Horário' }}</span>
          </button>
          <button type="button" class="act-btn" @click="showNewForm = false">Cancelar</button>
        </div>
      </form>

      <!-- Lista de Agendamentos -->
      <div v-if="filteredAppointments.length === 0" class="empty-state">
        <CalendarCheck :size="22" />
        <span>Nenhum horário neste filtro. Quando clientes agendarem com você ou você lançar um encaixe, eles aparecem aqui.</span>
      </div>

      <div v-else class="timeline-list">
        <article v-for="appt in filteredAppointments" :key="appt.id" class="appt-card">
          <div class="appt-main">
            <div class="time-badge">
              <strong>{{ formatTime(appt.scheduled_at) }}</strong>
              <span>{{ formatDate(appt.scheduled_at) }}</span>
            </div>

            <div v-if="serviceById(appt.service_id)?.image_url" class="srv-mini-img">
              <img :src="serviceById(appt.service_id)!.image_url!" :alt="serviceById(appt.service_id)?.name" />
            </div>

            <div class="appt-body">
              <div class="appt-top-line">
                <h3>{{ clientById(appt.client_id)?.full_name || 'Cliente' }}</h3>
                <span class="status-pill" :class="appt.status">{{ statusLabel(appt.status) }}</span>
              </div>
              <p class="appt-sub">
                <strong>{{ serviceById(appt.service_id)?.name || 'Corte / Serviço' }}</strong>
                · {{ formatMoney(appt.price_cents) }} · {{ appt.duration_minutes }} min
              </p>
              <p v-if="appt.notes" class="appt-notes">Obs.: {{ appt.notes }}</p>
            </div>
          </div>

          <div class="row-actions">
            <button
              v-if="appt.status === 'pending'"
              type="button"
              class="act-btn ok"
              @click="updateStatus(appt, 'confirmed')"
            >
              <CheckCircle2 :size="13" /> Aceitar Horário
            </button>
            <button
              v-if="appt.status === 'pending'"
              type="button"
              class="act-btn danger"
              @click="updateStatus(appt, 'cancelled')"
            >
              <XCircle :size="13" /> Recusar
            </button>
            <button
              v-if="appt.status === 'confirmed'"
              type="button"
              class="act-btn ok"
              @click="updateStatus(appt, 'completed')"
            >
              <CheckCircle2 :size="13" /> Concluir Corte
            </button>
            <button
              v-if="appt.status === 'confirmed'"
              type="button"
              class="act-btn warn"
              @click="updateStatus(appt, 'no_show')"
            >
              Faltou
            </button>
            <button
              v-if="appt.status === 'confirmed'"
              type="button"
              class="act-btn danger"
              @click="updateStatus(appt, 'cancelled')"
            >
              <XCircle :size="13" /> Cancelar
            </button>
            <a
              v-if="clientById(appt.client_id)?.phone_whatsapp"
              :href="
                waUrl(
                  clientById(appt.client_id)!.phone_whatsapp,
                  `Olá ${clientById(appt.client_id)!.full_name}, confirmando seu horário comigo às ${formatTime(appt.scheduled_at)}!`,
                )
              "
              target="_blank"
              rel="noopener noreferrer"
              class="act-btn"
            >
              <MessageCircle :size="13" /> WhatsApp
            </a>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<style scoped>
.agenda-root {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

@media (min-width: 900px) {
  .kpi-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.kpi-card {
  padding: 1rem 1.1rem;
  border-radius: 14px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.kpi-card.gold-card {
  border-color: rgba(212, 173, 85, 0.38);
  background: linear-gradient(155deg, rgba(212, 173, 85, 0.09), #0c0c0c 60%);
}

.kpi-card span {
  display: inline-flex;
  align-items: center;
  gap: 0.36rem;
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.kpi-card strong {
  font-size: 1.35rem;
  font-weight: 800;
}

.kpi-card small {
  font-size: 0.72rem;
  color: var(--ink-dim);
}

.gold {
  color: var(--gold-light);
}

.ok {
  color: #5ee0a4;
}

.panel-box {
  padding: clamp(1rem, 3vw, 1.45rem);
  border-radius: 16px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.filter-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.filter-pills button {
  padding: 0.44rem 0.85rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: #050505;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
}

.filter-pills button.active {
  border-color: var(--gold);
  background: rgba(212, 173, 85, 0.14);
  color: var(--gold-light);
}

.pill-primary.sm {
  padding: 0.56rem 1rem;
  font-size: 0.8rem;
}

.inline-form {
  padding: 1.15rem;
  border-radius: 12px;
  background: #050505;
  border: 1px solid rgba(212, 173, 85, 0.4);
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
}

.inline-form h4 {
  margin: 0;
  font-size: 0.92rem;
  color: var(--gold-light);
}

.client-mode-toggle {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.45rem;
  max-width: 440px;
}

.client-mode-toggle button {
  padding: 0.54rem 0.75rem;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #0c0c0c;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
}

.client-mode-toggle button.active {
  border-color: var(--gold);
  background: rgba(212, 173, 85, 0.14);
  color: var(--gold-light);
}

.client-mode-toggle button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.form-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.85rem;
}

@media (min-width: 640px) {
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

.field input,
.field select {
  width: 100%;
  min-width: 0;
  padding: 0.7rem 0.85rem;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #0c0c0c;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.85rem;
  outline: none;
  color-scheme: dark;
}

.field input:focus,
.field select:focus {
  border-color: var(--gold);
}

.timeline-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.appt-card {
  padding: 1.05rem 1.15rem;
  border-radius: 13px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.appt-main {
  display: flex;
  align-items: flex-start;
  gap: 0.9rem;
}

.time-badge {
  min-width: 68px;
  padding: 0.5rem 0.55rem;
  border-radius: 10px;
  background: #0c0c0c;
  border: 1px solid rgba(212, 173, 85, 0.32);
  text-align: center;
  flex-shrink: 0;
}

.time-badge strong {
  display: block;
  font-size: 0.96rem;
  color: var(--gold-light);
}

.time-badge span {
  display: block;
  font-size: 0.68rem;
  color: var(--ink-muted);
  text-transform: capitalize;
}

.srv-mini-img {
  width: 52px;
  height: 52px;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.1);
  flex-shrink: 0;
}

.srv-mini-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.appt-body {
  flex: 1;
  min-width: 0;
}

.appt-top-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.appt-top-line h3 {
  margin: 0;
  font-size: 0.98rem;
}

.appt-sub {
  margin: 0.25rem 0 0;
  font-size: 0.82rem;
  color: var(--ink-muted);
}

.appt-sub strong {
  color: var(--ink);
}

.appt-notes {
  margin: 0.28rem 0 0;
  font-size: 0.76rem;
  color: var(--ink-dim);
}

.status-pill {
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
}

.status-pill.completed {
  color: #5ee0a4;
  background: rgba(82, 209, 152, 0.12);
  border: 1px solid rgba(82, 209, 152, 0.36);
}

.status-pill.confirmed {
  color: var(--gold-light);
  background: rgba(212, 173, 85, 0.12);
  border: 1px solid rgba(212, 173, 85, 0.4);
}

.status-pill.pending {
  color: #f0c26b;
  border: 1px solid rgba(240, 194, 107, 0.4);
}

.status-pill.cancelled,
.status-pill.no_show {
  color: #f39595;
  background: rgba(243, 149, 149, 0.1);
  border: 1px solid rgba(243, 149, 149, 0.36);
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.act-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.32rem;
  padding: 0.44rem 0.78rem;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.13);
  background: transparent;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}

.act-btn.gold {
  border-color: rgba(212, 173, 85, 0.45);
  color: var(--gold-light);
}

.act-btn.ok {
  border-color: rgba(82, 209, 152, 0.45);
  background: rgba(82, 209, 152, 0.08);
  color: #5ee0a4;
}

.act-btn.warn {
  border-color: rgba(240, 194, 107, 0.42);
  color: #f0c26b;
}

.act-btn.danger {
  border-color: rgba(243, 149, 149, 0.38);
  color: #f39595;
}

.msg-err {
  margin: 0;
  padding: 0.7rem 0.9rem;
  border-radius: 9px;
  background: rgba(226, 114, 114, 0.12);
  border: 1px solid rgba(226, 114, 114, 0.4);
  color: #f6b0b0;
  font-size: 0.82rem;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.55rem;
  padding: 2.2rem;
  text-align: center;
  color: var(--ink-muted);
  font-size: 0.85rem;
  border: 1px dashed rgba(255, 255, 255, 0.1);
  border-radius: 12px;
}

.pending-alert {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  padding: 0.82rem 1rem;
  border-radius: 11px;
  background: rgba(240, 194, 107, 0.1);
  border: 1px solid rgba(240, 194, 107, 0.42);
  color: #f0c26b;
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
