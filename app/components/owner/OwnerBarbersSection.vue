<script setup lang="ts">
import {
  CalendarCheck,
  Clock,
  Edit3,
  Loader2,
  MessageCircle,
  Save,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-vue-next'
import { computed, reactive, ref } from 'vue'
import { useSupabase } from '~/composables/useSupabase'
import type { Database } from '~/types/database.types'

type BarbershopRow = Database['public']['Tables']['barbershops']['Row']
type BarberLinkRow = Database['public']['Tables']['barbershop_barbers']['Row']
type ProfileRow = Database['public']['Tables']['profiles']['Row']
type AppointmentRow = Database['public']['Tables']['appointments']['Row']

const SUPPORT_WHATSAPP = '5519982659293'

const props = defineProps<{
  shop: BarbershopRow
  barbers: BarberLinkRow[]
  barberProfiles: ProfileRow[]
  appointments: AppointmentRow[]
}>()

const emit = defineEmits<{
  (e: 'changed', message: string): void
}>()

const dayOptions = [
  { id: 0, label: 'Dom' },
  { id: 1, label: 'Seg' },
  { id: 2, label: 'Ter' },
  { id: 3, label: 'Qua' },
  { id: 4, label: 'Qui' },
  { id: 5, label: 'Sex' },
  { id: 6, label: 'Sáb' },
]

const search = ref('')
const statusFilter = ref<'all' | 'active' | 'blocked'>('all')

const editingBarber = ref<BarberLinkRow | null>(null)
const savingSchedule = ref(false)
const editForm = reactive({
  specialty: '',
  work_days: [] as number[],
  work_start: '09:00',
  work_end: '19:00',
  lunch_start: '12:00',
  lunch_end: '13:00',
})

function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase() || 'B'
}

function formatWorkDays(days: number[]): string {
  if (!days || days.length === 0) return 'Sem dias definidos'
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

function statsFor(barberId: string) {
  const list = props.appointments.filter((a) => a.barber_id === barberId && a.status !== 'cancelled')
  const completed = list.filter((a) => a.status === 'completed')
  const revenue = completed.reduce((acc, a) => acc + a.price_cents, 0)
  return { total: list.length, completed: completed.length, revenue }
}

const filteredBarbers = computed(() => {
  const q = search.value.trim().toLowerCase()
  return props.barbers.filter((b) => {
    if (statusFilter.value === 'active' && b.access_status !== 'active') return false
    if (statusFilter.value === 'blocked' && b.access_status === 'active') return false
    if (!q) return true
    const prof = profileFor(b.barber_id)
    return (
      b.display_name.toLowerCase().includes(q) ||
      (b.specialty?.toLowerCase().includes(q) ?? false) ||
      (prof?.email.toLowerCase().includes(q) ?? false)
    )
  })
})

function openEditModal(barber: BarberLinkRow) {
  editingBarber.value = barber
  editForm.specialty = barber.specialty || ''
  editForm.work_days = [...(barber.work_days || [])]
  editForm.work_start = barber.work_start.slice(0, 5)
  editForm.work_end = barber.work_end.slice(0, 5)
  editForm.lunch_start = (barber.lunch_start || '12:00').slice(0, 5)
  editForm.lunch_end = (barber.lunch_end || '13:00').slice(0, 5)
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

const requestNewBarberSupportUrl = computed(() =>
  waDirect(
    SUPPORT_WHATSAPP,
    `Olá! Sou da ${props.shop.name} (${props.shop.identification_code} · ${props.shop.city}) e gostaria de solicitar o cadastro ou bloqueio de um barbeiro na minha equipe.`,
  ),
)
</script>

<template>
  <section class="panel-box">
    <div class="toolbar">
      <div class="search-wrap">
        <Search :size="15" />
        <input v-model="search" type="text" placeholder="Buscar barbeiro pelo nome, especialidade ou e-mail..." />
      </div>

      <div class="toolbar-right">
        <select v-model="statusFilter" class="select-input">
          <option value="all">Toda a equipe ({{ barbers.length }})</option>
          <option value="active">Somente ativos</option>
          <option value="blocked">Pausados / Bloqueados</option>
        </select>

        <a :href="requestNewBarberSupportUrl" target="_blank" rel="noopener noreferrer" class="pill-primary sm">
          <UserPlus :size="14" />
          <span>Solicitar Novo Barbeiro</span>
        </a>
      </div>
    </div>

    <div v-if="filteredBarbers.length === 0" class="empty-state">
      <Users :size="20" />
      <span>Nenhum barbeiro encontrado nesta unidade. Clique em "Solicitar Novo Barbeiro" para liberar novos acessos da sua equipe.</span>
    </div>

    <div v-else class="barbers-grid">
      <article v-for="barber in filteredBarbers" :key="barber.id" class="barber-card">
        <div class="barber-head">
          <span class="avatar-circle">
            <img v-if="barber.avatar_url || profileFor(barber.barber_id)?.avatar_url" :src="barber.avatar_url || profileFor(barber.barber_id)?.avatar_url || ''" :alt="barber.display_name" />
            <template v-else>{{ initialsOf(barber.display_name) }}</template>
          </span>
          <div class="barber-title">
            <div class="name-row">
              <h3>{{ barber.display_name }}</h3>
              <span class="status-pill" :class="barber.access_status">
                {{ barber.access_status === 'active' ? 'Ativo' : barber.access_status === 'blocked_temp' ? 'Pausado' : 'Bloqueado' }}
              </span>
            </div>
            <p class="spec">{{ barber.specialty || 'Barbeiro profissional' }}</p>
            <small v-if="profileFor(barber.barber_id)?.email" class="email-sub">
              {{ profileFor(barber.barber_id)?.email }}
            </small>
          </div>
        </div>

        <div class="schedule-box">
          <span><Clock :size="13" /> {{ formatWorkDays(barber.work_days) }}</span>
          <small>{{ barber.work_start.slice(0, 5) }} às {{ barber.work_end.slice(0, 5) }}</small>
        </div>

        <div class="stats-strip">
          <div>
            <span><CalendarCheck :size="12" /> Atendimentos</span>
            <strong>{{ statsFor(barber.barber_id).total }}</strong>
          </div>
          <div>
            <span>Concluídos</span>
            <strong>{{ statsFor(barber.barber_id).completed }}</strong>
          </div>
          <div>
            <span>Gerado</span>
            <strong class="ok">{{ formatMoney(statsFor(barber.barber_id).revenue) }}</strong>
          </div>
        </div>

        <div class="row-actions">
          <button type="button" class="act-btn gold" @click="openEditModal(barber)">
            <Edit3 :size="13" /> Escala &amp; Especialidade
          </button>
          <a
            v-if="profileFor(barber.barber_id)?.phone"
            :href="waDirect(profileFor(barber.barber_id)!.phone!)"
            target="_blank"
            rel="noopener noreferrer"
            class="act-btn ok"
          >
            <MessageCircle :size="13" /> WhatsApp
          </a>
        </div>
      </article>
    </div>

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

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  align-items: center;
  justify-content: space-between;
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

.toolbar-right {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  align-items: center;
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
  text-decoration: none;
}

.barbers-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.9rem;
}

@media (min-width: 780px) {
  .barbers-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.barber-card {
  padding: 1.15rem;
  border-radius: 13px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.barber-head {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
}

.avatar-circle {
  width: 48px;
  height: 48px;
  border-radius: 999px;
  overflow: hidden;
  border: 1px solid rgba(212, 173, 85, 0.45);
  background: #141414;
  color: var(--gold-light);
  display: grid;
  place-items: center;
  font-size: 0.9rem;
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
  font-size: 0.96rem;
}

.spec {
  margin: 0.2rem 0 0;
  font-size: 0.8rem;
  color: var(--gold-light);
}

.email-sub {
  display: block;
  margin-top: 0.15rem;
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
  padding: 0.55rem 0.78rem;
  border-radius: 9px;
  background: #0c0c0c;
  font-size: 0.76rem;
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
  padding: 0.55rem 0.65rem;
  border-radius: 9px;
  background: #0c0c0c;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.stats-strip span {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.68rem;
  color: var(--ink-dim);
}

.stats-strip strong {
  font-size: 0.86rem;
}

.ok {
  color: #5ee0a4;
}

.status-pill {
  padding: 0.18rem 0.56rem;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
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
