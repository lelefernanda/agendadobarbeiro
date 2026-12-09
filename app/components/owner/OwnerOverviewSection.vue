<script setup lang="ts">
import {
  ArrowRight,
  CalendarCheck,
  Clock,
  MessageCircle,
  Scissors,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-vue-next'
import { computed, ref } from 'vue'
import type { Database } from '~/types/database.types'

type BarberLinkRow = Database['public']['Tables']['barbershop_barbers']['Row']
type ServiceRow = Database['public']['Tables']['services']['Row']
type ClientRow = Database['public']['Tables']['clients']['Row']
type AppointmentRow = Database['public']['Tables']['appointments']['Row']
type CashRow = Database['public']['Tables']['cash_transactions']['Row']

const props = defineProps<{
  barbers: BarberLinkRow[]
  services: ServiceRow[]
  clients: ClientRow[]
  appointments: AppointmentRow[]
  cashTransactions: CashRow[]
}>()

const emit = defineEmits<{
  (e: 'navigateTab', tab: 'cash' | 'services' | 'barbers' | 'clients' | 'branding'): void
}>()

const period = ref<'today' | 'week' | 'month' | 'all'>('month')

function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}

function waUrl(phone: string, text = ''): string {
  const digits = phone.replace(/\D/g, '')
  const withCountry = digits.startsWith('55') ? digits : `55${digits}`
  return text ? `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}` : `https://wa.me/${withCountry}`
}

function isInPeriod(iso: string): boolean {
  if (period.value === 'all') return true
  const d = new Date(iso)
  const now = new Date()
  if (period.value === 'today') {
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
  }
  if (period.value === 'week') {
    const start = new Date(now)
    start.setDate(now.getDate() - 6)
    start.setHours(0, 0, 0, 0)
    return d >= start
  }
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
}

const filteredCash = computed(() => props.cashTransactions.filter((t) => isInPeriod(t.occurred_at)))
const filteredAppts = computed(() => props.appointments.filter((a) => isInPeriod(a.scheduled_at)))

const cashSummary = computed(() => {
  const income = filteredCash.value.filter((t) => t.type === 'income').reduce((acc, t) => acc + t.amount_cents, 0)
  const expense = filteredCash.value.filter((t) => t.type === 'expense').reduce((acc, t) => acc + t.amount_cents, 0)
  return { income, expense, net: income - expense }
})

const scheduledRevenueCents = computed(() =>
  props.appointments
    .filter((a) => a.status === 'confirmed' || a.status === 'pending')
    .reduce((acc, a) => acc + a.price_cents, 0),
)

const completedCount = computed(() => filteredAppts.value.filter((a) => a.status === 'completed').length)

// Gráfico da semana atual em ordem fixa: Seg -> Ter -> Qua -> Qui -> Sex -> Sáb -> Dom
const weekDayLabels = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

const currentWeekBars = computed(() => {
  const now = new Date()
  const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`
  const diffToMonday = (now.getDay() + 6) % 7
  const monday = new Date(now)
  monday.setDate(now.getDate() - diffToMonday)
  monday.setHours(0, 0, 0, 0)

  const days = weekDayLabels.map((label, idx) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + idx)
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
    return { key, label, income: 0, expense: 0, isToday: key === todayKey }
  })

  for (const t of props.cashTransactions) {
    const d = new Date(t.occurred_at)
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
    const slot = days.find((x) => x.key === key)
    if (!slot) continue
    if (t.type === 'income') slot.income += t.amount_cents
    else slot.expense += t.amount_cents
  }

  const maxVal = Math.max(1, ...days.map((d) => d.income))
  return days.map((d) => ({
    ...d,
    heightPct: d.income > 0 ? Math.max(12, Math.round((d.income / maxVal) * 100)) : 6,
  }))
})

// Próximos agendamentos (hoje e futuros, somente pendentes ou confirmados)
const upcomingAppts = computed(() => {
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return props.appointments
    .filter((a) => new Date(a.scheduled_at) >= now && (a.status === 'pending' || a.status === 'confirmed'))
    .slice()
    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())
    .slice(0, 5)
    .map((a) => ({
      appt: a,
      client: props.clients.find((c) => c.id === a.client_id),
      barber: props.barbers.find((b) => b.barber_id === a.barber_id),
      service: props.services.find((s) => s.id === a.service_id),
    }))
})

// Ranking de barbeiros na unidade
const teamPerformance = computed(() => {
  return props.barbers
    .map((b) => {
      const list = filteredAppts.value.filter((a) => a.barber_id === b.barber_id && a.status !== 'cancelled')
      const done = list.filter((a) => a.status === 'completed')
      const revenue = done.reduce((acc, a) => acc + a.price_cents, 0)
      return {
        barber: b,
        totalAppts: list.length,
        completed: done.length,
        revenue,
      }
    })
    .sort((a, b) => b.revenue - a.revenue || b.totalAppts - a.totalAppts)
    .slice(0, 6)
})

function statusLabel(status: AppointmentRow['status']): string {
  if (status === 'completed') return 'Concluído'
  if (status === 'confirmed') return 'Confirmado'
  if (status === 'pending') return 'Pendente'
  if (status === 'no_show') return 'Faltou'
  return 'Cancelado'
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase() || 'B'
}
</script>

<template>
  <div class="ov-root">
    <!-- Filtro de período -->
    <div class="period-bar">
      <div class="period-pills">
        <button type="button" :class="{ active: period === 'today' }" @click="period = 'today'">Hoje</button>
        <button type="button" :class="{ active: period === 'week' }" @click="period = 'week'">7 dias</button>
        <button type="button" :class="{ active: period === 'month' }" @click="period = 'month'">Este mês</button>
        <button type="button" :class="{ active: period === 'all' }" @click="period = 'all'">Tudo</button>
      </div>
    </div>

    <!-- KPIs da Unidade -->
    <section class="kpi-grid">
      <button type="button" class="kpi-card" @click="emit('navigateTab', 'cash')">
        <span class="kpi-label"><TrendingUp :size="14" class="ok" /> Entradas</span>
        <strong class="kpi-val ok">{{ formatMoney(cashSummary.income) }}</strong>
        <small v-if="scheduledRevenueCents > 0">Previsto na agenda: {{ formatMoney(scheduledRevenueCents) }}</small>
        <small v-else>Lançamentos de receita</small>
      </button>

      <button type="button" class="kpi-card" @click="emit('navigateTab', 'cash')">
        <span class="kpi-label"><TrendingDown :size="14" class="danger" /> Saídas</span>
        <strong class="kpi-val danger">{{ formatMoney(cashSummary.expense) }}</strong>
        <small>Despesas e custos</small>
      </button>

      <button type="button" class="kpi-card gold-card" @click="emit('navigateTab', 'cash')">
        <span class="kpi-label"><Wallet :size="14" class="gold" /> Saldo Líquido</span>
        <strong class="kpi-val gold">{{ formatMoney(cashSummary.net) }}</strong>
        <small>Entradas menos saídas</small>
      </button>

      <button type="button" class="kpi-card" @click="emit('navigateTab', 'clients')">
        <span class="kpi-label"><CalendarCheck :size="14" /> Agendamentos</span>
        <strong class="kpi-val">{{ filteredAppts.length }}</strong>
        <small>{{ completedCount }} concluído(s) · {{ clients.length }} clientes</small>
      </button>
    </section>

    <!-- Gráfico 7 dias + Resumo da Equipe -->
    <section class="two-col">
      <div class="exec-card">
        <div class="card-head">
          <div>
            <h3>Faturamento da Semana (Seg a Dom)</h3>
            <p>Entradas registradas no fluxo de caixa desta unidade na semana atual</p>
          </div>
          <button type="button" class="link-btn" @click="emit('navigateTab', 'cash')">
            Abrir Caixa <ArrowRight :size="13" />
          </button>
        </div>

        <div class="bars-chart">
          <div v-for="bar in currentWeekBars" :key="bar.key" class="bar-col">
            <span class="bar-val">{{ bar.income > 0 ? formatMoney(bar.income).replace('R$\u00A0', 'R$') : '—' }}</span>
            <div class="bar-track">
              <div class="bar-fill" :class="{ empty: bar.income === 0 }" :style="{ height: `${bar.heightPct}%` }" />
            </div>
            <span class="bar-day" :class="{ today: bar.isToday }">{{ bar.label }}</span>
          </div>
        </div>
      </div>

      <div class="exec-card">
        <div class="card-head">
          <div>
            <h3><Users :size="15" /> Equipe da Unidade ({{ barbers.length }})</h3>
            <p>Desempenho dos barbeiros no período selecionado</p>
          </div>
          <button type="button" class="link-btn" @click="emit('navigateTab', 'barbers')">
            Ver equipe <ArrowRight :size="13" />
          </button>
        </div>

        <div v-if="teamPerformance.length === 0" class="empty-box">
          Nenhum barbeiro vinculado a esta unidade ainda.
        </div>

        <div v-else class="team-stack">
          <div v-for="item in teamPerformance" :key="item.barber.id" class="team-row">
            <div class="team-left">
              <span class="mini-avatar">
                <img v-if="item.barber.avatar_url" :src="item.barber.avatar_url" :alt="item.barber.display_name" />
                <template v-else>{{ initialsOf(item.barber.display_name) }}</template>
              </span>
              <div class="team-meta">
                <strong>{{ item.barber.display_name }}</strong>
                <small>{{ item.barber.specialty || 'Barbeiro' }}</small>
              </div>
            </div>
            <div class="team-right">
              <strong class="gold">{{ item.totalAppts }} corte(s)</strong>
              <small>{{ formatMoney(item.revenue) }}</small>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Próximos Agendamentos + Atalhos Rápidos -->
    <section class="exec-card">
      <div class="card-head">
        <div>
          <h3><Clock :size="15" /> Próximos Agendamentos</h3>
          <p>Horários marcados para hoje e próximos dias nesta unidade</p>
        </div>
        <div class="head-btns">
          <button type="button" class="link-btn" @click="emit('navigateTab', 'services')">
            <Scissors :size="13" /> Serviços ({{ services.length }})
          </button>
          <button type="button" class="link-btn" @click="emit('navigateTab', 'clients')">
            Gerenciar Agenda <ArrowRight :size="13" />
          </button>
        </div>
      </div>

      <div v-if="upcomingAppts.length === 0" class="empty-box">
        Nenhum agendamento futuro registrado ainda. Você pode cadastrar horários em "Clientes &amp; Agenda" ou divulgar o link da barbearia.
      </div>

      <div v-else class="appt-list">
        <div v-for="row in upcomingAppts" :key="row.appt.id" class="appt-row">
          <div class="appt-time">
            <strong>{{ formatTime(row.appt.scheduled_at) }}</strong>
            <span>{{ formatDateShort(row.appt.scheduled_at) }}</span>
          </div>
          <div class="appt-info">
            <strong>{{ row.client?.full_name || 'Cliente' }}</strong>
            <small>
              {{ row.service?.name || 'Serviço' }} · Barbeiro: {{ row.barber?.display_name || '—' }} · {{ formatMoney(row.appt.price_cents) }}
            </small>
          </div>
          <div class="appt-right">
            <span class="status-pill" :class="row.appt.status">{{ statusLabel(row.appt.status) }}</span>
            <a
              v-if="row.client?.phone_whatsapp"
              :href="waUrl(row.client.phone_whatsapp, `Olá ${row.client.full_name}, confirmando seu horário às ${formatTime(row.appt.scheduled_at)}!`)"
              target="_blank"
              rel="noopener noreferrer"
              class="wa-chip"
            >
              <MessageCircle :size="13" /> WhatsApp
            </a>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.ov-root {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.period-bar {
  display: flex;
  justify-content: flex-end;
}

.period-pills {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  padding: 0.28rem;
  border-radius: 999px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.period-pills button {
  padding: 0.42rem 0.9rem;
  border-radius: 999px;
  border: 0;
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.period-pills button.active {
  background: var(--gold);
  color: #0b0b0b;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.8rem;
}

@media (min-width: 900px) {
  .kpi-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.kpi-card {
  text-align: left;
  padding: 1.05rem 1.15rem;
  border-radius: 14px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: var(--ink);
  font-family: inherit;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  cursor: pointer;
  transition: border-color 0.2s ease;
}

.kpi-card:hover {
  border-color: rgba(212, 173, 85, 0.45);
}

.kpi-card.gold-card {
  border-color: rgba(212, 173, 85, 0.36);
  background: linear-gradient(155deg, rgba(212, 173, 85, 0.09), #0c0c0c 60%);
}

.kpi-label {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.kpi-val {
  font-size: clamp(1.1rem, 2.2vw, 1.45rem);
  font-weight: 800;
  white-space: nowrap;
}

.kpi-card small {
  font-size: 0.72rem;
  color: var(--ink-dim);
}

.ok {
  color: #5ee0a4;
}

.danger {
  color: #f39595;
}

.gold {
  color: var(--gold-light);
}

.two-col {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.15rem;
}

@media (min-width: 960px) {
  .two-col {
    grid-template-columns: 1.15fr 1fr;
  }
}

.exec-card {
  padding: clamp(1rem, 2.5vw, 1.35rem);
  border-radius: 16px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
}

.card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.card-head h3 {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.96rem;
}

.card-head p {
  margin: 0.22rem 0 0;
  font-size: 0.76rem;
  color: var(--ink-muted);
}

.head-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.link-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.32rem;
  padding: 0.38rem 0.74rem;
  border-radius: 999px;
  border: 1px solid rgba(212, 173, 85, 0.36);
  background: rgba(212, 173, 85, 0.08);
  color: var(--gold-light);
  font-family: inherit;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
}

.bars-chart {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0.45rem;
  align-items: end;
  padding: 0.9rem 0.65rem 0.65rem;
  border-radius: 12px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.06);
}

.bar-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
}

.bar-val {
  font-size: 0.62rem;
  color: var(--ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.bar-track {
  width: 100%;
  max-width: 36px;
  height: 112px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.bar-fill {
  width: 100%;
  border-radius: 6px 6px 2px 2px;
  background: linear-gradient(180deg, var(--gold-light), rgba(212, 173, 85, 0.45));
  transition: height 0.3s ease;
}

.bar-fill.empty {
  background: rgba(255, 255, 255, 0.08);
}

.bar-day {
  font-size: 0.7rem;
  color: var(--ink-dim);
}

.bar-day.today {
  color: var(--gold-light);
  font-weight: 700;
}

.team-stack,
.appt-list {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.team-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.72rem 0.85rem;
  border-radius: 10px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.07);
}

.team-left {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  min-width: 0;
}

.mini-avatar {
  width: 36px;
  height: 36px;
  border-radius: 999px;
  overflow: hidden;
  background: #141414;
  border: 1px solid rgba(212, 173, 85, 0.38);
  color: var(--gold-light);
  display: grid;
  place-items: center;
  font-size: 0.75rem;
  font-weight: 700;
  flex-shrink: 0;
}

.mini-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.team-meta {
  min-width: 0;
}

.team-meta strong {
  display: block;
  font-size: 0.85rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.team-meta small {
  font-size: 0.73rem;
  color: var(--ink-muted);
}

.team-right {
  text-align: right;
  flex-shrink: 0;
}

.team-right strong {
  display: block;
  font-size: 0.8rem;
}

.team-right small {
  font-size: 0.72rem;
  color: #5ee0a4;
}

.appt-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.8rem 0.95rem;
  border-radius: 10px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.07);
}

.appt-time {
  min-width: 64px;
  display: flex;
  flex-direction: column;
}

.appt-time strong {
  font-size: 0.95rem;
  color: var(--gold-light);
}

.appt-time span {
  font-size: 0.7rem;
  color: var(--ink-dim);
}

.appt-info {
  flex: 1;
  min-width: 180px;
}

.appt-info strong {
  display: block;
  font-size: 0.88rem;
}

.appt-info small {
  font-size: 0.76rem;
  color: var(--ink-muted);
}

.appt-right {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.status-pill {
  padding: 0.22rem 0.6rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.status-pill.completed {
  color: #5ee0a4;
  border-color: rgba(82, 209, 152, 0.4);
  background: rgba(82, 209, 152, 0.1);
}

.status-pill.confirmed {
  color: var(--gold-light);
  border-color: rgba(212, 173, 85, 0.4);
  background: rgba(212, 173, 85, 0.1);
}

.status-pill.pending {
  color: #f0c26b;
  border-color: rgba(240, 194, 107, 0.4);
}

.wa-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.34rem 0.65rem;
  border-radius: 8px;
  border: 1px solid rgba(82, 209, 152, 0.38);
  background: rgba(82, 209, 152, 0.08);
  color: #5ee0a4;
  font-size: 0.74rem;
  font-weight: 600;
  text-decoration: none;
}

.empty-box {
  padding: 1.2rem;
  border-radius: 10px;
  background: #050505;
  border: 1px dashed rgba(255, 255, 255, 0.1);
  color: var(--ink-muted);
  font-size: 0.82rem;
  line-height: 1.45;
}
</style>
