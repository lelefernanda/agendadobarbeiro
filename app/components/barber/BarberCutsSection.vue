<script setup lang="ts">
import { Clock, Scissors, TrendingUp, Wallet } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import type { Database } from '~/types/database.types'

type ServiceRow = Database['public']['Tables']['services']['Row']
type ClientRow = Database['public']['Tables']['clients']['Row']
type AppointmentRow = Database['public']['Tables']['appointments']['Row']

const props = defineProps<{
  appointments: AppointmentRow[]
  clients: ClientRow[]
  services: ServiceRow[]
}>()

const period = ref<'today' | 'week' | 'month' | 'all'>('month')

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

const completedInPeriod = computed(() =>
  props.appointments.filter((a) => a.status === 'completed' && isInPeriod(a.updated_at || a.scheduled_at)),
)

const totalRevenue = computed(() => completedInPeriod.value.reduce((acc, a) => acc + a.price_cents, 0))
const averageTicket = computed(() =>
  completedInPeriod.value.length > 0 ? Math.round(totalRevenue.value / completedInPeriod.value.length) : 0,
)
const scheduledPipeline = computed(() => {
  const list = props.appointments.filter((a) => a.status === 'confirmed' || a.status === 'pending')
  return {
    count: list.length,
    cents: list.reduce((acc, a) => acc + a.price_cents, 0),
  }
})

// Gráfico da semana atual em ordem fixa: Seg -> Ter -> Qua -> Qui -> Sex -> Sáb -> Dom
const weekDayLabels = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

const currentWeekDays = computed(() => {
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
    return { key, label, count: 0, cents: 0, isToday: key === todayKey }
  })

  for (const a of props.appointments) {
    if (a.status !== 'completed') continue
    const d = new Date(a.updated_at || a.scheduled_at)
    const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
    const slot = days.find((x) => x.key === key)
    if (!slot) continue
    slot.count += 1
    slot.cents += a.price_cents
  }

  const maxCents = Math.max(1, ...days.map((d) => d.cents))
  return days.map((d) => ({
    ...d,
    heightPct: d.cents > 0 ? Math.max(14, Math.round((d.cents / maxCents) * 100)) : 6,
  }))
})

function clientName(id: string): string {
  return props.clients.find((c) => c.id === id)?.full_name || 'Cliente'
}

function serviceName(id: string): string {
  return props.services.find((s) => s.id === id)?.name || 'Corte / Serviço'
}

const activeServices = computed(() => props.services.filter((s) => s.active))
</script>

<template>
  <div class="cuts-root">
    <!-- Filtro de período -->
    <div class="period-bar">
      <div class="period-pills">
        <button type="button" :class="{ active: period === 'today' }" @click="period = 'today'">Hoje</button>
        <button type="button" :class="{ active: period === 'week' }" @click="period = 'week'">7 dias</button>
        <button type="button" :class="{ active: period === 'month' }" @click="period = 'month'">Este mês</button>
        <button type="button" :class="{ active: period === 'all' }" @click="period = 'all'">Tudo</button>
      </div>
    </div>

    <!-- Resumo Individual -->
    <section class="sum-grid">
      <div class="sum-card">
        <span><Scissors :size="14" class="gold" /> Cortes Concluídos</span>
        <strong>{{ completedInPeriod.length }}</strong>
      </div>
      <div class="sum-card highlight">
        <span><Wallet :size="14" class="ok" /> Produção Concluída</span>
        <strong class="ok">{{ formatMoney(totalRevenue) }}</strong>
      </div>
      <div class="sum-card">
        <span><TrendingUp :size="14" class="gold" /> Ticket Médio</span>
        <strong class="gold">{{ formatMoney(averageTicket) }}</strong>
      </div>
      <div class="sum-card">
        <span><Clock :size="14" class="gold" /> Previsto na Agenda</span>
        <strong class="gold">{{ formatMoney(scheduledPipeline.cents) }}</strong>
        <small class="sum-sub">{{ scheduledPipeline.count }} horário(s) agendado(s)</small>
      </div>
    </section>

    <!-- Gráfico da Semana (Seg a Dom) -->
    <section class="panel-box">
      <div class="box-head">
        <h3>Minha Semana (Seg a Dom)</h3>
        <p>Produção individual (R$) e cortes concluídos por você em cada dia da semana atual</p>
      </div>

      <div class="bars-chart">
        <div v-for="bar in currentWeekDays" :key="bar.key" class="bar-col">
          <span class="bar-val">
            <template v-if="bar.cents > 0">
              {{ formatMoney(bar.cents).replace('R$\u00A0', 'R$') }}
              <small class="bar-cnt">({{ bar.count }}x)</small>
            </template>
            <template v-else>—</template>
          </span>
          <div class="bar-track">
            <div class="bar-fill" :class="{ empty: bar.cents === 0 }" :style="{ height: `${bar.heightPct}%` }" />
          </div>
          <span class="bar-day" :class="{ today: bar.isToday }">{{ bar.label }}</span>
        </div>
      </div>
    </section>

    <!-- Histórico de Cortes Concluídos -->
    <section class="panel-box">
      <div class="box-head">
        <h3>Histórico dos Meus Cortes ({{ completedInPeriod.length }})</h3>
        <p>Somente atendimentos realizados e concluídos por você</p>
      </div>

      <div v-if="completedInPeriod.length === 0" class="empty-box">
        Nenhum corte concluído neste período ainda.
      </div>

      <div v-else class="history-list">
        <div v-for="a in completedInPeriod" :key="a.id" class="hist-row">
          <div>
            <strong>{{ serviceName(a.service_id) }}</strong>
            <small>{{ clientName(a.client_id) }} · {{ formatDateTime(a.scheduled_at) }}</small>
          </div>
          <strong class="ok">{{ formatMoney(a.price_cents) }}</strong>
        </div>
      </div>
    </section>

    <!-- Tabela de Serviços da Barbearia (referência rápida) -->
    <section class="panel-box">
      <div class="box-head">
        <h3>Tabela de Serviços da Barbearia ({{ activeServices.length }})</h3>
        <p>Valores e tempos cadastrados pela sua unidade</p>
      </div>

      <div v-if="activeServices.length === 0" class="empty-box">
        A barbearia ainda não cadastrou serviços.
      </div>

      <div v-else class="srv-ref-grid">
        <div v-for="s in activeServices" :key="s.id" class="srv-ref-card">
          <div v-if="s.image_url" class="srv-img">
            <img :src="s.image_url" :alt="s.name" />
          </div>
          <div class="srv-meta">
            <strong>{{ s.name }}</strong>
            <span>
              <strong class="gold">{{ formatMoney(s.price_cents) }}</strong>
              <small><Clock :size="11" /> {{ s.duration_minutes }} min</small>
            </span>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.cuts-root {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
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

.sum-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

@media (min-width: 720px) {
  .sum-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.sum-sub {
  font-size: 0.72rem;
  color: var(--ink-muted);
}

.bar-cnt {
  display: block;
  font-size: 0.64rem;
  color: var(--ink-muted);
}

.sum-card {
  padding: 1rem 1.15rem;
  border-radius: 14px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

@media (max-width: 639px) {
  .sum-card.highlight {
    grid-column: span 2;
  }
}

.sum-card.highlight {
  border-color: rgba(212, 173, 85, 0.38);
}

.sum-card span {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.sum-card strong {
  font-size: 1.32rem;
  font-weight: 800;
}

.gold {
  color: var(--gold-light);
}

.ok {
  color: #5ee0a4;
}

.panel-box {
  padding: clamp(1rem, 3vw, 1.4rem);
  border-radius: 16px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.box-head h3 {
  margin: 0;
  font-size: 0.96rem;
}

.box-head p {
  margin: 0.2rem 0 0;
  font-size: 0.76rem;
  color: var(--ink-muted);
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
  gap: 0.38rem;
}

.bar-val {
  font-size: 0.68rem;
  color: var(--gold-light);
  font-weight: 700;
}

.bar-track {
  width: 100%;
  max-width: 34px;
  height: 105px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.bar-fill {
  width: 100%;
  border-radius: 6px 6px 2px 2px;
  background: linear-gradient(180deg, var(--gold-light), rgba(212, 173, 85, 0.45));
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

.history-list {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.hist-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  padding: 0.8rem 0.95rem;
  border-radius: 10px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.07);
}

.hist-row strong {
  display: block;
  font-size: 0.88rem;
}

.hist-row small {
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.srv-ref-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.65rem;
}

@media (min-width: 640px) {
  .srv-ref-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.srv-ref-card {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.72rem 0.85rem;
  border-radius: 11px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.07);
}

.srv-img {
  width: 48px;
  height: 48px;
  border-radius: 9px;
  overflow: hidden;
  flex-shrink: 0;
}

.srv-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.srv-meta {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.srv-meta > strong {
  font-size: 0.86rem;
}

.srv-meta > span {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.78rem;
}

.srv-meta small {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  color: var(--ink-muted);
}

.empty-box {
  padding: 1.5rem;
  text-align: center;
  border-radius: 10px;
  background: #050505;
  border: 1px dashed rgba(255, 255, 255, 0.1);
  color: var(--ink-muted);
  font-size: 0.82rem;
}
</style>
