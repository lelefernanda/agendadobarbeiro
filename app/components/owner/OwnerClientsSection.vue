<script setup lang="ts">
import {
  CalendarCheck,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-vue-next'
import { computed, reactive, ref } from 'vue'
import { useActionDialog } from '~/composables/useActionDialog'
import { useAuth } from '~/composables/useAuth'
import { useSupabase } from '~/composables/useSupabase'
import type { Database } from '~/types/database.types'

type BarberLinkRow = Database['public']['Tables']['barbershop_barbers']['Row']
type ServiceRow = Database['public']['Tables']['services']['Row']
type ClientRow = Database['public']['Tables']['clients']['Row']
type AppointmentRow = Database['public']['Tables']['appointments']['Row']

const props = defineProps<{
  barbershopId: string
  barbers: BarberLinkRow[]
  services: ServiceRow[]
  clients: ClientRow[]
  appointments: AppointmentRow[]
}>()

const emit = defineEmits<{
  (e: 'changed', message: string): void
}>()

const { profile } = useAuth()
const { askConfirm, askPrompt, showAlert } = useActionDialog()

const subTab = ref<'appointments' | 'clients'>('appointments')
const clientSearch = ref('')
const apptStatusFilter = ref<'all' | AppointmentRow['status']>('all')
const apptBarberFilter = ref<string>('all')

// Novo Cliente
const showClientForm = ref(false)
const savingClient = ref(false)
const clientErr = ref('')
const clientForm = reactive({
  full_name: '',
  phone_whatsapp: '',
  email: '',
  notes: '',
})

// Novo Agendamento Manual
const showApptForm = ref(false)
const savingAppt = ref(false)
const apptErr = ref('')
const apptForm = reactive({
  client_id: '',
  barber_id: '',
  service_id: '',
  scheduled_at: new Date().toISOString().slice(0, 16),
  notes: '',
})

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

function waUrl(phone: string, text = ''): string {
  const digits = phone.replace(/\D/g, '')
  const withCountry = digits.startsWith('55') ? digits : `55${digits}`
  return text ? `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}` : `https://wa.me/${withCountry}`
}

function clientById(id: string) {
  return props.clients.find((c) => c.id === id)
}

function barberById(barberId: string) {
  return props.barbers.find((b) => b.barber_id === barberId)
}

function serviceById(id: string) {
  return props.services.find((s) => s.id === id)
}

function clientApptsCount(clientId: string): number {
  return props.appointments.filter((a) => a.client_id === clientId).length
}

const filteredClients = computed(() => {
  const q = clientSearch.value.trim().toLowerCase()
  if (!q) return props.clients
  return props.clients.filter(
    (c) =>
      c.full_name.toLowerCase().includes(q) ||
      c.phone_whatsapp.toLowerCase().includes(q) ||
      (c.email?.toLowerCase().includes(q) ?? false),
  )
})

const filteredAppts = computed(() => {
  return props.appointments.filter((a) => {
    if (apptStatusFilter.value !== 'all' && a.status !== apptStatusFilter.value) return false
    if (apptBarberFilter.value !== 'all' && a.barber_id !== apptBarberFilter.value) return false
    return true
  })
})

const pendingCount = computed(() => props.appointments.filter((a) => a.status === 'pending').length)

function statusLabel(status: AppointmentRow['status']): string {
  if (status === 'completed') return 'Concluído'
  if (status === 'confirmed') return 'Confirmado'
  if (status === 'pending') return 'Aguardando confirmação'
  if (status === 'no_show') return 'Faltou'
  return 'Recusado / Cancelado'
}

async function handleCreateClient() {
  if (savingClient.value) return
  clientErr.value = ''
  if (!clientForm.full_name.trim() || !clientForm.phone_whatsapp.trim()) {
    clientErr.value = 'Informe o nome e o WhatsApp do cliente.'
    return
  }

  savingClient.value = true
  try {
    const supabase = useSupabase()
    const { error } = await supabase.from('clients').insert({
      barbershop_id: props.barbershopId,
      full_name: clientForm.full_name.trim(),
      phone_whatsapp: clientForm.phone_whatsapp.trim(),
      email: clientForm.email.trim() || null,
      notes: clientForm.notes.trim() || null,
    })

    if (error) {
      clientErr.value = error.message
      return
    }
    Object.assign(clientForm, { full_name: '', phone_whatsapp: '', email: '', notes: '' })
    showClientForm.value = false
    emit('changed', 'Cliente cadastrado com sucesso!')
  } finally {
    savingClient.value = false
  }
}

async function handleDeleteClient(client: ClientRow) {
  const ok = await askConfirm({
    title: 'Excluir Cliente',
    subtitle: client.full_name,
    description: 'Tem certeza que deseja remover este cadastro de cliente da unidade?',
    confirmLabel: 'Excluir Cliente',
    tone: 'danger',
  })
  if (!ok) return
  const supabase = useSupabase()
  const { error } = await supabase.from('clients').delete().eq('id', client.id)
  if (error) {
    await showAlert({
      title: 'Não foi possível excluir',
      description: 'Este cliente possui agendamentos vinculados ao histórico da barbearia e não pode ser removido.',
      tone: 'warn',
    })
    return
  }
  emit('changed', `Cliente "${client.full_name}" removido.`)
}

async function handleCreateAppointment() {
  if (savingAppt.value) return
  apptErr.value = ''
  if (!apptForm.client_id || !apptForm.barber_id || !apptForm.service_id || !apptForm.scheduled_at) {
    apptErr.value = 'Selecione cliente, barbeiro, serviço e data/hora.'
    return
  }

  const srv = serviceById(apptForm.service_id)
  savingAppt.value = true
  try {
    const supabase = useSupabase()
    const { error } = await supabase.from('appointments').insert({
      barbershop_id: props.barbershopId,
      client_id: apptForm.client_id,
      barber_id: apptForm.barber_id,
      service_id: apptForm.service_id,
      scheduled_at: new Date(apptForm.scheduled_at).toISOString(),
      duration_minutes: srv?.duration_minutes ?? 40,
      price_cents: srv?.price_cents ?? 0,
      status: 'confirmed',
      notes: apptForm.notes.trim() || null,
    })

    if (error) {
      apptErr.value = error.message
      return
    }
    apptForm.notes = ''
    showApptForm.value = false
    emit('changed', 'Agendamento registrado!')
  } finally {
    savingAppt.value = false
  }
}

async function updateApptStatus(appt: AppointmentRow, nextStatus: AppointmentRow['status'], alsoPostCash = false) {
  let reason: string | null | undefined = undefined
  if (nextStatus === 'cancelled' && appt.status === 'pending') {
    const cliName = clientById(appt.client_id)?.full_name || 'Cliente'
    const input = await askPrompt({
      title: 'Recusar Solicitação de Horário',
      subtitle: `${cliName} · ${formatDateTime(appt.scheduled_at)}`,
      description: 'O cliente verá o motivo informado no histórico da conta dele.',
      placeholder: 'Ex.: Horário indisponível, escolha outro horário...',
      suggestions: ['Horário indisponível', 'Barbeiro em folga', 'Por favor, reagende para outro horário'],
      confirmLabel: 'Confirmar Recusa',
      tone: 'danger',
    })
    if (input === null) return
    reason = input.trim() || null
  }

  const patch: Record<string, unknown> = { status: nextStatus }
  if (reason !== undefined) patch.rejection_reason = reason

  const supabase = useSupabase()
  const { error } = await supabase.from('appointments').update(patch).eq('id', appt.id)
  if (error) return

  if (alsoPostCash && nextStatus === 'completed' && appt.price_cents > 0) {
    const cliName = clientById(appt.client_id)?.full_name || 'Cliente'
    const srvName = serviceById(appt.service_id)?.name || 'Serviço'
    await supabase.from('cash_transactions').insert({
      barbershop_id: props.barbershopId,
      appointment_id: appt.id,
      type: 'income',
      category: 'Corte / Serviço',
      description: `${srvName} — ${cliName}`,
      amount_cents: appt.price_cents,
      occurred_at: new Date().toISOString(),
      created_by: profile.value?.id ?? null,
    })
    emit('changed', 'Atendimento concluído e valor lançado no caixa automaticamente!')
    return
  }

  emit('changed', nextStatus === 'confirmed' ? 'Agendamento aceito e confirmado!' : `Agendamento atualizado para ${statusLabel(nextStatus)}.`)
}
</script>

<template>
  <section class="panel-box">
    <!-- Alternador interno: Agendamentos | Clientes -->
    <div class="sub-tabs">
      <button type="button" :class="{ active: subTab === 'appointments' }" @click="subTab = 'appointments'">
        <CalendarCheck :size="15" />
        <span>Agendamentos ({{ appointments.length }})</span>
      </button>
      <button type="button" :class="{ active: subTab === 'clients' }" @click="subTab = 'clients'">
        <UserCheck :size="15" />
        <span>Clientes ({{ clients.length }})</span>
      </button>
    </div>

    <!-- SUB-ABA 1: AGENDAMENTOS -->
    <template v-if="subTab === 'appointments'">
      <div v-if="pendingCount > 0" class="pending-alert">
        <span><strong>{{ pendingCount }} agendamento(s)</strong> aguardando aceitação nesta unidade!</span>
        <button type="button" class="act-btn gold" @click="apptStatusFilter = 'pending'">Ver pendentes</button>
      </div>

      <div class="toolbar">
        <div class="toolbar-filters">
          <select v-model="apptStatusFilter" class="select-input">
            <option value="all">Todos os status</option>
            <option value="confirmed">Confirmados</option>
            <option value="pending">Pendentes</option>
            <option value="completed">Concluídos</option>
            <option value="cancelled">Cancelados</option>
            <option value="no_show">Faltou</option>
          </select>

          <select v-model="apptBarberFilter" class="select-input">
            <option value="all">Todos os barbeiros</option>
            <option v-for="b in barbers" :key="b.id" :value="b.barber_id">{{ b.display_name }}</option>
          </select>
        </div>

        <button type="button" class="pill-primary sm" @click="showApptForm = !showApptForm">
          <Plus :size="14" />
          <span>Novo Agendamento</span>
        </button>
      </div>

      <form v-if="showApptForm" class="inline-form" @submit.prevent="handleCreateAppointment">
        <h4>Registrar novo horário na agenda</h4>
        <div class="form-grid">
          <label class="field">
            <span>Cliente *</span>
            <select v-model="apptForm.client_id" required>
              <option value="" disabled>Selecione o cliente...</option>
              <option v-for="c in clients" :key="c.id" :value="c.id">{{ c.full_name }} ({{ c.phone_whatsapp }})</option>
            </select>
          </label>
          <label class="field">
            <span>Barbeiro *</span>
            <select v-model="apptForm.barber_id" required>
              <option value="" disabled>Selecione o barbeiro...</option>
              <option v-for="b in barbers.filter((x) => x.access_status === 'active')" :key="b.id" :value="b.barber_id">
                {{ b.display_name }}
              </option>
            </select>
          </label>
          <label class="field">
            <span>Serviço *</span>
            <select v-model="apptForm.service_id" required>
              <option value="" disabled>Selecione o corte/serviço...</option>
              <option v-for="s in services.filter((x) => x.active)" :key="s.id" :value="s.id">
                {{ s.name }} — {{ formatMoney(s.price_cents) }} ({{ s.duration_minutes }} min)
              </option>
            </select>
          </label>
          <label class="field">
            <span>Data e hora *</span>
            <input v-model="apptForm.scheduled_at" type="datetime-local" required />
          </label>
          <label class="field full">
            <span>Observações (opcional)</span>
            <input v-model="apptForm.notes" type="text" placeholder="Ex.: Preferência de máquina ou observação do corte" />
          </label>
        </div>

        <p v-if="clients.length === 0 || services.length === 0 || barbers.length === 0" class="hint-warn">
          Dica: para agendar manualmente, certifique-se de ter ao menos 1 cliente, 1 serviço ativo e 1 barbeiro ativo cadastrados.
        </p>

        <p v-if="apptErr" class="msg-err">{{ apptErr }}</p>

        <div class="row-actions">
          <button type="submit" class="pill-primary sm" :disabled="savingAppt">
            <Loader2 v-if="savingAppt" :size="14" class="spin" />
            <span>{{ savingAppt ? 'Salvando...' : 'Confirmar Agendamento' }}</span>
          </button>
          <button type="button" class="act-btn" @click="showApptForm = false">Cancelar</button>
        </div>
      </form>

      <div v-if="filteredAppts.length === 0" class="empty-state">
        Nenhum agendamento encontrado neste filtro.
      </div>

      <div v-else class="cards-stack">
        <article v-for="appt in filteredAppts" :key="appt.id" class="row-card">
          <div class="row-top">
            <div>
              <span class="time-tag">{{ formatDateTime(appt.scheduled_at) }}</span>
              <h3>{{ clientById(appt.client_id)?.full_name || 'Cliente' }}</h3>
              <p class="row-sub">
                <strong>{{ serviceById(appt.service_id)?.name || 'Serviço' }}</strong>
                · {{ formatMoney(appt.price_cents) }} ({{ appt.duration_minutes }} min)
                · Barbeiro: <strong>{{ barberById(appt.barber_id)?.display_name || '—' }}</strong>
              </p>
              <p v-if="appt.notes" class="row-sub">Obs.: {{ appt.notes }}</p>
            </div>
            <span class="status-pill" :class="appt.status">{{ statusLabel(appt.status) }}</span>
          </div>

          <div class="row-actions">
            <button
              v-if="appt.status === 'pending'"
              type="button"
              class="act-btn ok"
              @click="updateApptStatus(appt, 'confirmed')"
            >
              <CheckCircle2 :size="13" /> Aceitar Horário
            </button>
            <button
              v-if="appt.status === 'pending'"
              type="button"
              class="act-btn danger"
              @click="updateApptStatus(appt, 'cancelled')"
            >
              <XCircle :size="13" /> Recusar
            </button>
            <button
              v-if="appt.status === 'confirmed'"
              type="button"
              class="act-btn ok"
              @click="updateApptStatus(appt, 'completed', true)"
            >
              <CheckCircle2 :size="13" /> Concluir + Lançar no Caixa
            </button>
            <button
              v-if="appt.status === 'confirmed'"
              type="button"
              class="act-btn danger"
              @click="updateApptStatus(appt, 'cancelled')"
            >
              <XCircle :size="13" /> Cancelar
            </button>
            <a
              v-if="clientById(appt.client_id)?.phone_whatsapp"
              :href="
                waUrl(
                  clientById(appt.client_id)!.phone_whatsapp,
                  `Olá ${clientById(appt.client_id)!.full_name}, passando para confirmar seu horário em ${formatDateTime(appt.scheduled_at)}!`,
                )
              "
              target="_blank"
              rel="noopener noreferrer"
              class="act-btn gold"
            >
              <MessageCircle :size="13" /> WhatsApp do Cliente
            </a>
          </div>
        </article>
      </div>
    </template>

    <!-- SUB-ABA 2: CLIENTES -->
    <template v-else>
      <div class="toolbar">
        <div class="search-wrap">
          <Search :size="15" />
          <input v-model="clientSearch" type="text" placeholder="Buscar cliente por nome, WhatsApp ou e-mail..." />
        </div>
        <button type="button" class="pill-primary sm" @click="showClientForm = !showClientForm">
          <Plus :size="14" />
          <span>Novo Cliente</span>
        </button>
      </div>

      <form v-if="showClientForm" class="inline-form" @submit.prevent="handleCreateClient">
        <h4>Cadastrar cliente na unidade</h4>
        <div class="form-grid">
          <label class="field">
            <span>Nome completo *</span>
            <input v-model="clientForm.full_name" type="text" required placeholder="Ex.: Marcos Pereira" />
          </label>
          <label class="field">
            <span>WhatsApp *</span>
            <input v-model="clientForm.phone_whatsapp" type="tel" required placeholder="(19) 99999-9999" />
          </label>
          <label class="field">
            <span>E-mail (opcional)</span>
            <input v-model="clientForm.email" type="email" placeholder="cliente@email.com" />
          </label>
          <label class="field">
            <span>Observações (opcional)</span>
            <input v-model="clientForm.notes" type="text" placeholder="Ex.: Gosta de degradê baixo" />
          </label>
        </div>

        <p v-if="clientErr" class="msg-err">{{ clientErr }}</p>

        <div class="row-actions">
          <button type="submit" class="pill-primary sm" :disabled="savingClient">
            <Loader2 v-if="savingClient" :size="14" class="spin" />
            <span>{{ savingClient ? 'Salvando...' : 'Salvar Cliente' }}</span>
          </button>
          <button type="button" class="act-btn" @click="showClientForm = false">Cancelar</button>
        </div>
      </form>

      <div v-if="filteredClients.length === 0" class="empty-state">
        Nenhum cliente cadastrado nesta unidade ainda.
      </div>

      <div v-else class="cards-stack">
        <article v-for="c in filteredClients" :key="c.id" class="row-card">
          <div class="row-top">
            <div>
              <h3>{{ c.full_name }}</h3>
              <p class="row-sub">{{ c.phone_whatsapp }}{{ c.email ? ` · ${c.email}` : '' }}</p>
              <p v-if="c.notes" class="row-sub">Obs.: {{ c.notes }}</p>
            </div>
            <span class="count-pill">{{ clientApptsCount(c.id) }} agendamento(s)</span>
          </div>

          <div class="row-actions">
            <a :href="waUrl(c.phone_whatsapp)" target="_blank" rel="noopener noreferrer" class="act-btn ok">
              <MessageCircle :size="13" /> Falar no WhatsApp
            </a>
            <button type="button" class="act-btn danger" @click="handleDeleteClient(c)">
              <Trash2 :size="13" /> Excluir
            </button>
          </div>
        </article>
      </div>
    </template>
  </section>
</template>

<style scoped>
.panel-box {
  padding: clamp(1rem, 3vw, 1.45rem);
  border-radius: 16px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.sub-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  padding-bottom: 0.85rem;
}

.sub-tabs button {
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  padding: 0.55rem 0.95rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #050505;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.sub-tabs button.active {
  border-color: var(--gold);
  background: rgba(212, 173, 85, 0.14);
  color: var(--gold-light);
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
  justify-content: space-between;
}

.toolbar-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.search-wrap {
  flex: 1;
  min-width: 200px;
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.6rem 0.88rem;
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
  padding: 0.58rem 0.82rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #050505;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.8rem;
}

.pill-primary.sm {
  padding: 0.56rem 1rem;
  font-size: 0.8rem;
}

.inline-form {
  padding: 1.15rem;
  border-radius: 12px;
  background: #050505;
  border: 1px solid rgba(212, 173, 85, 0.38);
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
}

.inline-form h4 {
  margin: 0;
  font-size: 0.9rem;
  color: var(--gold-light);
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
}

.field input:focus,
.field select:focus {
  border-color: var(--gold);
}

.hint-warn {
  margin: 0;
  font-size: 0.76rem;
  color: #f0c26b;
}

.pending-alert {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
  padding: 0.8rem 1rem;
  border-radius: 11px;
  background: rgba(240, 194, 107, 0.1);
  border: 1px solid rgba(240, 194, 107, 0.42);
  color: #f0c26b;
  font-size: 0.84rem;
}

.cards-stack {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.row-card {
  padding: 1.05rem 1.15rem;
  border-radius: 12px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.row-top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.65rem;
}

.time-tag {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--gold-light);
}

.row-card h3 {
  margin: 0.12rem 0 0.2rem;
  font-size: 0.96rem;
}

.row-sub {
  margin: 0.16rem 0 0;
  font-size: 0.8rem;
  color: var(--ink-muted);
}

.count-pill {
  padding: 0.24rem 0.62rem;
  border-radius: 999px;
  background: #0f0f0f;
  border: 1px solid rgba(255, 255, 255, 0.1);
  font-size: 0.72rem;
  color: var(--ink-muted);
}

.status-pill {
  padding: 0.22rem 0.62rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
}

.status-pill.completed {
  color: #5ee0a4;
  background: rgba(82, 209, 152, 0.1);
  border: 1px solid rgba(82, 209, 152, 0.36);
}

.status-pill.confirmed {
  color: var(--gold-light);
  background: rgba(212, 173, 85, 0.12);
  border: 1px solid rgba(212, 173, 85, 0.4);
}

.status-pill.pending {
  color: #f0c26b;
  border: 1px solid rgba(240, 194, 107, 0.36);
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
  border-color: rgba(82, 209, 152, 0.4);
  color: #5ee0a4;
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
  padding: 2rem;
  text-align: center;
  color: var(--ink-muted);
  font-size: 0.86rem;
  border: 1px dashed rgba(255, 255, 255, 0.1);
  border-radius: 12px;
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
