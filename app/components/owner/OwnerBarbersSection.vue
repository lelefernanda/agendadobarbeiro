<script setup lang="ts">
import {
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  LayoutGrid,
  List,
  Loader2,
  MessageCircle,
  Plus,
  Save,
  Scissors,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-vue-next'
import { computed, reactive, ref, watch } from 'vue'
import OwnerRequestBarberModal from '~/components/owner/OwnerRequestBarberModal.vue'
import { useAuth } from '~/composables/useAuth'
import { useSupabase } from '~/composables/useSupabase'
import type { Database } from '~/types/database.types'

type BarbershopRow = Database['public']['Tables']['barbershops']['Row']
type BarberLinkRow = Database['public']['Tables']['barbershop_barbers']['Row']
type ProfileRow = Database['public']['Tables']['profiles']['Row']
type AppointmentRow = Database['public']['Tables']['appointments']['Row']

const PAGE_SIZE = 10

const props = defineProps<{
  shop: BarbershopRow
  barbers: BarberLinkRow[]
  barberProfiles: ProfileRow[]
  appointments: AppointmentRow[]
}>()

const emit = defineEmits<{
  (e: 'changed', message: string): void
}>()

const { profile: ownerProfile } = useAuth()
const activatingSelf = ref(false)
const ownerAlreadyBarber = computed(
  () => !!ownerProfile.value && props.barbers.some((b) => b.barber_id === ownerProfile.value!.id),
)

async function activateOwnerAsBarber() {
  if (!ownerProfile.value || ownerAlreadyBarber.value || activatingSelf.value) return
  activatingSelf.value = true
  try {
    const supabase = useSupabase()
    const { error } = await supabase.from('barbershop_barbers').insert({
      barbershop_id: props.shop.id,
      barber_id: ownerProfile.value.id,
      display_name: ownerProfile.value.full_name,
      avatar_url: ownerProfile.value.avatar_url,
      specialty: 'Proprietário & Barbeiro',
      access_status: 'active',
    })
    if (!error) {
      emit('changed', 'Sua cadeira de atendimento foi ativada! Agora os clientes podem agendar com você também.')
    }
  } finally {
    activatingSelf.value = false
  }
}

const dayOptions = [
  { id: 1, label: 'Seg' },
  { id: 2, label: 'Ter' },
  { id: 3, label: 'Qua' },
  { id: 4, label: 'Qui' },
  { id: 5, label: 'Sex' },
  { id: 6, label: 'Sáb' },
  { id: 0, label: 'Dom' },
]

const search = ref('')
const statusFilter = ref<'all' | 'active' | 'blocked'>('all')
const dayFilter = ref<'all' | number>('all')
const sortBy = ref<'name' | 'appointments' | 'revenue'>('name')
const viewMode = ref<'table' | 'cards'>('table')
const currentPage = ref(1)
const requestModalOpen = ref(false)

const editingBarber = ref<BarberLinkRow | null>(null)
const savingSchedule = ref(false)
const newBlockedDate = ref('')
const editForm = reactive({
  specialty: '',
  work_days: [] as number[],
  work_start: '09:00',
  work_end: '19:00',
  lunch_start: '12:00',
  lunch_end: '13:00',
  blocked_dates: [] as string[],
})

watch([search, statusFilter, dayFilter, sortBy, () => props.shop.id], () => {
  currentPage.value = 1
})

function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase() || 'B'
}

function formatWorkDays(days: number[]): string {
  if (!days || days.length === 0) return 'Sem dias'
  return days
    .slice()
    .sort((a, b) => a - b)
    .map((d) => dayOptions.find((o) => o.id === d)?.label || '')
    .filter(Boolean)
    .join(', ')
}

function profileFor(barberId: string): ProfileRow | undefined {
  return props.barberProfiles.find((p) => p.id === barberId)
}

const enrichedBarbers = computed(() => {
  return props.barbers.map((barber) => {
    const profile = profileFor(barber.barber_id)
    const list = props.appointments.filter((a) => a.barber_id === barber.barber_id && a.status !== 'cancelled')
    const completed = list.filter((a) => a.status === 'completed')
    const revenue = completed.reduce((acc, a) => acc + a.price_cents, 0)
    return {
      barber,
      profile,
      avatar: barber.avatar_url || profile?.avatar_url || null,
      total: list.length,
      completed: completed.length,
      revenue,
    }
  })
})

const filteredBarbers = computed(() => {
  const q = search.value.trim().toLowerCase()
  const filtered = enrichedBarbers.value.filter(({ barber, profile }) => {
    if (statusFilter.value === 'active' && barber.access_status !== 'active') return false
    if (statusFilter.value === 'blocked' && barber.access_status === 'active') return false
    if (dayFilter.value !== 'all' && !(barber.work_days || []).includes(dayFilter.value)) return false
    if (!q) return true
    return (
      barber.display_name.toLowerCase().includes(q) ||
      (barber.specialty?.toLowerCase().includes(q) ?? false) ||
      (profile?.email.toLowerCase().includes(q) ?? false) ||
      (profile?.phone?.toLowerCase().includes(q) ?? false)
    )
  })

  return filtered.slice().sort((a, b) => {
    if (sortBy.value === 'appointments') return b.total - a.total || a.barber.display_name.localeCompare(b.barber.display_name)
    if (sortBy.value === 'revenue') return b.revenue - a.revenue || a.barber.display_name.localeCompare(b.barber.display_name)
    return a.barber.display_name.localeCompare(b.barber.display_name)
  })
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredBarbers.value.length / PAGE_SIZE)))

const paginatedBarbers = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return filteredBarbers.value.slice(start, start + PAGE_SIZE)
})

const pageRangeText = computed(() => {
  if (filteredBarbers.value.length === 0) return '0 barbeiros'
  const start = (currentPage.value - 1) * PAGE_SIZE + 1
  const end = Math.min(currentPage.value * PAGE_SIZE, filteredBarbers.value.length)
  return `Mostrando ${start}–${end} de ${filteredBarbers.value.length} barbeiro(s)`
})

const activeCount = computed(() => props.barbers.filter((b) => b.access_status === 'active').length)
const todayWeekday = new Date().getDay()
const workingTodayCount = computed(
  () => props.barbers.filter((b) => b.access_status === 'active' && (b.work_days || []).includes(todayWeekday)).length,
)

function openEditModal(barber: BarberLinkRow) {
  editingBarber.value = barber
  editForm.specialty = barber.specialty || ''
  editForm.work_days = [...(barber.work_days || [])]
  editForm.work_start = barber.work_start.slice(0, 5)
  editForm.work_end = barber.work_end.slice(0, 5)
  editForm.lunch_start = (barber.lunch_start || '12:00').slice(0, 5)
  editForm.lunch_end = (barber.lunch_end || '13:00').slice(0, 5)
  editForm.blocked_dates = [...(barber.blocked_dates || [])].sort()
  newBlockedDate.value = ''
}

function addBlockedDate() {
  if (!newBlockedDate.value) return
  if (!editForm.blocked_dates.includes(newBlockedDate.value)) {
    editForm.blocked_dates = [...editForm.blocked_dates, newBlockedDate.value].sort()
  }
  newBlockedDate.value = ''
}

function removeBlockedDate(dateStr: string) {
  editForm.blocked_dates = editForm.blocked_dates.filter((d) => d !== dateStr)
}

function formatBrDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-')
  return d && m && y ? `${d}/${m}/${y}` : isoDate
}

function toggleDay(dayId: number) {
  if (editForm.work_days.includes(dayId)) {
    editForm.work_days = editForm.work_days.filter((d) => d !== dayId)
  } else {
    editForm.work_days = [...editForm.work_days, dayId].sort((a, b) => a - b)
  }
}

async function handleSaveSchedule() {
  if (!editingBarber.value || savingSchedule.value) return
  savingSchedule.value = true
  try {
    const supabase = useSupabase()
    const { error } = await supabase
      .from('barbershop_barbers')
      .update({
        specialty: editForm.specialty.trim() || null,
        work_days: editForm.work_days,
        work_start: editForm.work_start,
        work_end: editForm.work_end,
        lunch_start: editForm.lunch_start || null,
        lunch_end: editForm.lunch_end || null,
        blocked_dates: editForm.blocked_dates,
      })
      .eq('id', editingBarber.value.id)

    if (!error) {
      const name = editingBarber.value.display_name
      editingBarber.value = null
      emit('changed', `Escala e especialidade de ${name} atualizadas!`)
    }
  } finally {
    savingSchedule.value = false
  }
}

function waDirect(phone: string, text = ''): string {
  const digits = phone.replace(/\D/g, '')
  const withCountry = digits.startsWith('55') ? digits : `55${digits}`
  return text ? `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}` : `https://wa.me/${withCountry}`
}
</script>

<template>
  <div class="barbers-root">
    <!-- Faixa de resumo rápido da equipe (escala para 30+ barbeiros) -->
    <section class="summary-strip">
      <div class="sum-pill">
        <span>Total na unidade</span>
        <strong>{{ barbers.length }}</strong>
      </div>
      <div class="sum-pill">
        <span>Ativos</span>
        <strong class="ok">{{ activeCount }}</strong>
      </div>
      <div class="sum-pill">
        <span>Na escala hoje</span>
        <strong class="gold">{{ workingTodayCount }}</strong>
      </div>
    </section>

    <!-- Banner opcional para o Dono que também corta cabelo nesta unidade -->
    <div v-if="!ownerAlreadyBarber" class="owner-chair-banner">
      <div>
        <strong><Scissors :size="14" /> Você também corta cabelo nesta barbearia?</strong>
        <p>Ative sua própria cadeira para aparecer como profissional disponível na página de agendamento desta unidade.</p>
      </div>
      <button type="button" class="act-btn gold" :disabled="activatingSelf" @click="activateOwnerAsBarber">
        <Loader2 v-if="activatingSelf" :size="14" class="spin" />
        <Plus v-else :size="14" />
        <span>{{ activatingSelf ? 'Ativando...' : 'Ativar minha cadeira' }}</span>
      </button>
    </div>

    <section class="panel-box">
      <div class="toolbar">
        <div class="search-wrap">
          <Search :size="15" />
          <input v-model="search" type="text" placeholder="Buscar barbeiro por nome, especialidade, e-mail ou telefone..." />
        </div>

        <div class="toolbar-right">
          <select v-model="statusFilter" class="select-input">
            <option value="all">Todos os status</option>
            <option value="active">Somente ativos</option>
            <option value="blocked">Pausados / Bloqueados</option>
          </select>

          <select v-model="dayFilter" class="select-input">
            <option value="all">Qualquer dia</option>
            <option :value="todayWeekday">Na escala hoje</option>
            <option v-for="d in dayOptions" :key="d.id" :value="d.id">Trabalha {{ d.label }}</option>
          </select>

          <select v-model="sortBy" class="select-input">
            <option value="name">Ordem: Nome A–Z</option>
            <option value="appointments">Ordem: Mais cortes</option>
            <option value="revenue">Ordem: Maior receita</option>
          </select>

          <div class="view-toggle" role="group" aria-label="Modo de visualização">
            <button type="button" :class="{ active: viewMode === 'table' }" title="Lista organizada (ideal para equipes grandes)" @click="viewMode = 'table'">
              <List :size="15" />
            </button>
            <button type="button" :class="{ active: viewMode === 'cards' }" title="Cards detalhados" @click="viewMode = 'cards'">
              <LayoutGrid :size="15" />
            </button>
          </div>

          <button type="button" class="pill-primary sm" @click="requestModalOpen = true">
            <UserPlus :size="14" />
            <span>Solicitar Barbeiro</span>
          </button>
        </div>
      </div>

      <div v-if="filteredBarbers.length === 0" class="empty-state">
        <Users :size="20" />
        <span>Nenhum barbeiro encontrado com os filtros atuais.</span>
      </div>

      <!-- MODO 1: TABELA COMPACTA E ORGANIZADA (perfeita para 10, 20, 30+ barbeiros) -->
      <div v-else-if="viewMode === 'table'" class="table-scroll">
        <table class="team-table">
          <thead>
            <tr>
              <th>Profissional</th>
              <th>Especialidade</th>
              <th>Escala &amp; Horário</th>
              <th>Cortes</th>
              <th>Gerado</th>
              <th>Status</th>
              <th class="align-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in paginatedBarbers" :key="item.barber.id">
              <td>
                <div class="cell-user">
                  <span class="avatar-sm">
                    <img v-if="item.avatar" :src="item.avatar" :alt="item.barber.display_name" />
                    <template v-else>{{ initialsOf(item.barber.display_name) }}</template>
                  </span>
                  <div class="cell-user-meta">
                    <strong>{{ item.barber.display_name }}</strong>
                    <small>{{ item.profile?.email || '—' }}</small>
                  </div>
                </div>
              </td>
              <td>{{ item.barber.specialty || 'Barbeiro' }}</td>
              <td>
                <span class="sched-main">{{ formatWorkDays(item.barber.work_days) }}</span>
                <small class="sched-sub">{{ item.barber.work_start.slice(0, 5) }} às {{ item.barber.work_end.slice(0, 5) }}</small>
              </td>
              <td>
                <strong>{{ item.total }}</strong>
                <small class="sched-sub">{{ item.completed }} concl.</small>
              </td>
              <td class="money-cell">{{ formatMoney(item.revenue) }}</td>
              <td>
                <span class="status-pill" :class="item.barber.access_status">
                  {{ item.barber.access_status === 'active' ? 'Ativo' : item.barber.access_status === 'blocked_temp' ? 'Pausado' : 'Bloqueado' }}
                </span>
              </td>
              <td>
                <div class="table-actions">
                  <button type="button" class="mini-act gold" @click="openEditModal(item.barber)">
                    <Edit3 :size="13" /> Escala
                  </button>
                  <a
                    v-if="item.profile?.phone"
                    :href="waDirect(item.profile.phone)"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="mini-act ok"
                    title="Abrir WhatsApp"
                  >
                    <MessageCircle :size="13" />
                  </a>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- MODO 2: CARDS COMPACTOS -->
      <div v-else class="barbers-grid">
        <article v-for="item in paginatedBarbers" :key="item.barber.id" class="barber-card">
          <div class="barber-head">
            <span class="avatar-circle">
              <img v-if="item.avatar" :src="item.avatar" :alt="item.barber.display_name" />
              <template v-else>{{ initialsOf(item.barber.display_name) }}</template>
            </span>
            <div class="barber-title">
              <div class="name-row">
                <h3>{{ item.barber.display_name }}</h3>
                <span class="status-pill" :class="item.barber.access_status">
                  {{ item.barber.access_status === 'active' ? 'Ativo' : item.barber.access_status === 'blocked_temp' ? 'Pausado' : 'Bloqueado' }}
                </span>
              </div>
              <p class="spec">{{ item.barber.specialty || 'Barbeiro profissional' }}</p>
              <small v-if="item.profile?.email" class="email-sub">{{ item.profile.email }}</small>
            </div>
          </div>

          <div class="schedule-box">
            <span><Clock :size="13" /> {{ formatWorkDays(item.barber.work_days) }}</span>
            <small>{{ item.barber.work_start.slice(0, 5) }} às {{ item.barber.work_end.slice(0, 5) }}</small>
          </div>

          <div class="stats-strip">
            <div>
              <span>Atendimentos</span>
              <strong>{{ item.total }}</strong>
            </div>
            <div>
              <span>Concluídos</span>
              <strong>{{ item.completed }}</strong>
            </div>
            <div>
              <span>Gerado</span>
              <strong class="ok">{{ formatMoney(item.revenue) }}</strong>
            </div>
          </div>

          <div class="row-actions">
            <button type="button" class="act-btn gold" @click="openEditModal(item.barber)">
              <Edit3 :size="13" /> Escala &amp; Especialidade
            </button>
            <a
              v-if="item.profile?.phone"
              :href="waDirect(item.profile.phone)"
              target="_blank"
              rel="noopener noreferrer"
              class="act-btn ok"
            >
              <MessageCircle :size="13" /> WhatsApp
            </a>
          </div>
        </article>
      </div>

      <!-- Paginação limpa para equipes grandes (10 por página) -->
      <div v-if="filteredBarbers.length > 0" class="pagination-bar">
        <span class="page-info">{{ pageRangeText }}</span>
        <div v-if="totalPages > 1" class="page-controls">
          <button type="button" class="page-btn" :disabled="currentPage <= 1" @click="currentPage--">
            <ChevronLeft :size="14" /> Anterior
          </button>
          <span class="page-num">{{ currentPage }} / {{ totalPages }}</span>
          <button type="button" class="page-btn" :disabled="currentPage >= totalPages" @click="currentPage++">
            Próxima <ChevronRight :size="14" />
          </button>
        </div>
      </div>
    </section>

    <!-- Modal de Edição de Escala/Especialidade -->
    <Teleport to="body">
      <div v-if="editingBarber" class="modal-backdrop" role="dialog" aria-modal="true" @click.self="editingBarber = null">
        <div class="modal-card">
          <div class="modal-head">
            <div>
              <h3>Escala de {{ editingBarber.display_name }}</h3>
              <p>Defina a especialidade, dias da semana e horários de atendimento.</p>
            </div>
            <button type="button" class="close-mini" @click="editingBarber = null">
              <X :size="16" />
            </button>
          </div>

          <form class="modal-body" @submit.prevent="handleSaveSchedule">
            <label class="field">
              <span>Especialidade exibida na vitrine</span>
              <input v-model="editForm.specialty" type="text" placeholder="Ex.: Degradê, Navalha e Barba Clássica" />
            </label>

            <div class="field">
              <span>Dias de atendimento</span>
              <div class="days-row">
                <button
                  v-for="d in dayOptions"
                  :key="d.id"
                  type="button"
                  class="day-pill"
                  :class="{ active: editForm.work_days.includes(d.id) }"
                  @click="toggleDay(d.id)"
                >
                  {{ d.label }}
                </button>
              </div>
            </div>

            <div class="time-grid">
              <label class="field">
                <span>Entrada</span>
                <input v-model="editForm.work_start" type="time" required />
              </label>
              <label class="field">
                <span>Saída</span>
                <input v-model="editForm.work_end" type="time" required />
              </label>
              <label class="field">
                <span>Início almoço</span>
                <input v-model="editForm.lunch_start" type="time" />
              </label>
              <label class="field">
                <span>Fim almoço</span>
                <input v-model="editForm.lunch_end" type="time" />
              </label>
            </div>

            <div class="field">
              <span><CalendarOff :size="13" /> Datas específicas de folga / indisponíveis</span>
              <div class="date-add-row">
                <input v-model="newBlockedDate" type="date" />
                <button type="button" class="act-btn gold" @click="addBlockedDate">
                  <Plus :size="13" /> Bloquear data
                </button>
              </div>
              <div v-if="editForm.blocked_dates.length > 0" class="blocked-chips">
                <span v-for="dt in editForm.blocked_dates" :key="dt" class="blocked-chip">
                  {{ formatBrDate(dt) }}
                  <button type="button" aria-label="Remover data" @click="removeBlockedDate(dt)"><X :size="11" /></button>
                </span>
              </div>
            </div>

            <div class="row-actions">
              <button type="submit" class="pill-primary sm" :disabled="savingSchedule">
                <Loader2 v-if="savingSchedule" :size="14" class="spin" />
                <Save v-else :size="14" />
                <span>{{ savingSchedule ? 'Salvando...' : 'Salvar Escala' }}</span>
              </button>
              <button type="button" class="act-btn" @click="editingBarber = null">Cancelar</button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
    <!-- Modal interno de Solicitação de Novos Barbeiros (envia direto para aprovação) -->
    <OwnerRequestBarberModal
      :open="requestModalOpen"
      :shop="shop"
      @close="requestModalOpen = false"
      @submitted="(code) => emit('changed', `Solicitação ${code} enviada com sucesso!`)"
    />
  </div>
</template>

<style scoped>
.barbers-root {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.summary-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.7rem;
}

.sum-pill {
  padding: 0.85rem 1rem;
  border-radius: 13px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.sum-pill span {
  font-size: 0.72rem;
  color: var(--ink-muted);
}

.sum-pill strong {
  font-size: 1.25rem;
  font-weight: 800;
}

.ok {
  color: #5ee0a4;
}

.gold {
  color: var(--gold-light);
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
  gap: 0.65rem;
  align-items: center;
  justify-content: space-between;
}

.search-wrap {
  flex: 1;
  min-width: 210px;
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.58rem 0.88rem;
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
  font-size: 0.84rem;
  outline: none;
}

.toolbar-right {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}

.select-input {
  padding: 0.56rem 0.78rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #050505;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.78rem;
  color-scheme: dark;
}

.view-toggle {
  display: inline-flex;
  padding: 0.18rem;
  border-radius: 10px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.view-toggle button {
  width: 32px;
  height: 30px;
  border-radius: 7px;
  border: 0;
  background: transparent;
  color: var(--ink-muted);
  display: grid;
  place-items: center;
  cursor: pointer;
}

.view-toggle button.active {
  background: rgba(212, 173, 85, 0.18);
  color: var(--gold-light);
}

.pill-primary.sm {
  padding: 0.54rem 0.95rem;
  font-size: 0.78rem;
  text-decoration: none;
}

/* Tabela Compacta */
.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.team-table {
  width: 100%;
  border-collapse: collapse;
  min-width: 720px;
  font-size: 0.82rem;
}

.team-table th {
  text-align: left;
  padding: 0.65rem 0.75rem;
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--ink-dim);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.team-table th.align-right {
  text-align: right;
}

.team-table td {
  padding: 0.75rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  color: var(--ink-muted);
  vertical-align: middle;
}

.team-table tr:hover td {
  background: rgba(255, 255, 255, 0.02);
}

.cell-user {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.avatar-sm {
  width: 36px;
  height: 36px;
  border-radius: 999px;
  overflow: hidden;
  border: 1px solid rgba(212, 173, 85, 0.42);
  background: #141414;
  color: var(--gold-light);
  display: grid;
  place-items: center;
  font-size: 0.74rem;
  font-weight: 800;
  flex-shrink: 0;
}

.avatar-sm img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cell-user-meta strong {
  display: block;
  color: var(--ink);
  font-size: 0.85rem;
}

.cell-user-meta small {
  display: block;
  font-size: 0.72rem;
  color: var(--ink-dim);
}

.sched-main {
  display: block;
  color: var(--ink);
  font-size: 0.8rem;
}

.sched-sub {
  display: block;
  font-size: 0.72rem;
  color: var(--ink-dim);
}

.money-cell {
  color: #5ee0a4 !important;
  font-weight: 700;
  white-space: nowrap;
}

.table-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.4rem;
}

.mini-act {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.36rem 0.68rem;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.74rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}

.mini-act.gold {
  border-color: rgba(212, 173, 85, 0.45);
  color: var(--gold-light);
}

.mini-act.ok {
  border-color: rgba(82, 209, 152, 0.4);
  color: #5ee0a4;
}

/* Cards */
.barbers-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.85rem;
}

@media (min-width: 780px) {
  .barbers-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.barber-card {
  padding: 1.05rem;
  border-radius: 13px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.barber-head {
  display: flex;
  align-items: flex-start;
  gap: 0.8rem;
}

.avatar-circle {
  width: 46px;
  height: 46px;
  border-radius: 999px;
  overflow: hidden;
  border: 1px solid rgba(212, 173, 85, 0.45);
  background: #141414;
  color: var(--gold-light);
  display: grid;
  place-items: center;
  font-size: 0.86rem;
  font-weight: 800;
  flex-shrink: 0;
}

.avatar-circle img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.barber-title {
  flex: 1;
  min-width: 0;
}

.name-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.barber-title h3 {
  margin: 0;
  font-size: 0.94rem;
}

.spec {
  margin: 0.18rem 0 0;
  font-size: 0.78rem;
  color: var(--gold-light);
}

.email-sub {
  display: block;
  margin-top: 0.12rem;
  font-size: 0.72rem;
  color: var(--ink-dim);
  word-break: break-word;
}

.schedule-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  border-radius: 9px;
  background: #0c0c0c;
  font-size: 0.75rem;
  color: var(--ink-muted);
}

.schedule-box span {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.stats-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.5rem;
}

.stats-strip > div {
  padding: 0.52rem 0.62rem;
  border-radius: 9px;
  background: #0c0c0c;
  display: flex;
  flex-direction: column;
  gap: 0.18rem;
}

.stats-strip span {
  font-size: 0.68rem;
  color: var(--ink-dim);
}

.stats-strip strong {
  font-size: 0.85rem;
}

.status-pill {
  display: inline-block;
  padding: 0.18rem 0.56rem;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
  white-space: nowrap;
}

.status-pill.active {
  color: #5ee0a4;
  background: rgba(82, 209, 152, 0.1);
  border: 1px solid rgba(82, 209, 152, 0.36);
}

.status-pill.blocked_temp,
.status-pill.pending {
  color: #f0c26b;
  background: rgba(240, 194, 107, 0.1);
  border: 1px solid rgba(240, 194, 107, 0.36);
}

.status-pill.blocked_permanent {
  color: #f39595;
  background: rgba(243, 149, 149, 0.1);
  border: 1px solid rgba(243, 149, 149, 0.36);
}

/* Paginação */
.pagination-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding-top: 0.75rem;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
}

.page-info {
  font-size: 0.76rem;
  color: var(--ink-muted);
}

.page-controls {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.page-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.28rem;
  padding: 0.38rem 0.72rem;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #050505;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
}

.page-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.page-num {
  font-size: 0.76rem;
  color: var(--gold-light);
  font-weight: 700;
  padding: 0 0.25rem;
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

/* Modal */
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
  max-width: 500px;
  border-radius: 18px;
  background: #0c0c0c;
  border: 1px solid rgba(212, 173, 85, 0.42);
  overflow: hidden;
}

.modal-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1.15rem 1.3rem;
  background: #111111;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.modal-head h3 {
  margin: 0;
  font-size: 1.02rem;
}

.modal-head p {
  margin: 0.25rem 0 0;
  font-size: 0.78rem;
  color: var(--ink-muted);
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
}

.modal-body {
  padding: 1.25rem 1.3rem 1.45rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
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
  padding: 0.7rem 0.85rem;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #050505;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.85rem;
  outline: none;
  color-scheme: dark;
}

.field input:focus {
  border-color: var(--gold);
}

.days-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.day-pill {
  padding: 0.42rem 0.72rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #050505;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
}

.day-pill.active {
  border-color: var(--gold);
  background: rgba(212, 173, 85, 0.16);
  color: var(--gold-light);
}

.time-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

.owner-chair-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  padding: 0.95rem 1.1rem;
  border-radius: 13px;
  background: rgba(212, 173, 85, 0.08);
  border: 1px solid rgba(212, 173, 85, 0.35);
}

.owner-chair-banner strong {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.86rem;
  color: var(--gold-light);
}

.owner-chair-banner p {
  margin: 0.2rem 0 0;
  font-size: 0.76rem;
  color: var(--ink-muted);
}

.date-add-row {
  display: flex;
  gap: 0.5rem;
  align-items: center;
}

.date-add-row input {
  flex: 1;
}

.blocked-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.35rem;
}

.blocked-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.26rem 0.58rem;
  border-radius: 999px;
  background: rgba(243, 149, 149, 0.12);
  border: 1px solid rgba(243, 149, 149, 0.38);
  color: #f39595;
  font-size: 0.72rem;
  font-weight: 600;
}

.blocked-chip button {
  background: transparent;
  border: 0;
  color: inherit;
  display: grid;
  place-items: center;
  padding: 0;
  cursor: pointer;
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
