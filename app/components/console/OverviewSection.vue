<script setup lang="ts">
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Eye,
  Inbox,
  MapPin,
  Store,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-vue-next'
import { computed } from 'vue'
import type { Database } from '~/types/database.types'

type AccessStatus = Database['public']['Enums']['access_status']
type RequestRow = Database['public']['Tables']['access_requests']['Row']
type ProfileRow = Database['public']['Tables']['profiles']['Row']
type BarbershopRow = Database['public']['Tables']['barbershops']['Row']
type BarberLinkRow = Database['public']['Tables']['barbershop_barbers']['Row']
type ClientRow = Database['public']['Tables']['clients']['Row']
type AppointmentRow = Database['public']['Tables']['appointments']['Row']
type CashRow = Database['public']['Tables']['cash_transactions']['Row']

const props = defineProps<{
  requests: RequestRow[]
  shops: BarbershopRow[]
  profiles: ProfileRow[]
  barberLinks: BarberLinkRow[]
  clients: ClientRow[]
  appointments: AppointmentRow[]
  cashTransactions: CashRow[]
}>()

const emit = defineEmits<{
  (e: 'navigateTab', tab: 'requests' | 'shops' | 'users' | 'create'): void
  (e: 'approveRequest', req: RequestRow): void
  (e: 'inspectShop', shop: BarbershopRow): void
  (e: 'reactivateShop', shop: BarbershopRow): void
  (e: 'reactivateUser', user: ProfileRow): void
}>()

function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function statusLabel(status: AccessStatus): string {
  if (status === 'active') return 'Ativo'
  if (status === 'pending') return 'Pendente'
  if (status === 'blocked_temp') return 'Bloqueio Temp.'
  return 'Bloqueio Def.'
}

function parseRequestedBarbersCount(raw: unknown): number {
  return Array.isArray(raw) ? raw.length : 0
}

// Métricas executivas globais
const pendingRequests = computed(() => props.requests.filter((r) => r.status === 'pending'))
const activeShops = computed(() => props.shops.filter((s) => s.access_status === 'active'))
const ownersCount = computed(() => props.profiles.filter((p) => p.role === 'owner').length)
const barbersCount = computed(() => props.profiles.filter((p) => p.role === 'barber').length)

const citiesBreakdown = computed(() => {
  const map = new Map<string, number>()
  for (const s of props.shops) {
    const city = s.city?.trim() || 'Não informada'
    map.set(city, (map.get(city) ?? 0) + 1)
  }
  return Array.from(map.entries())
    .map(([city, count]) => ({ city, count }))
    .sort((a, b) => b.count - a.count)
})

const globalCash = computed(() => {
  const income = props.cashTransactions
    .filter((t) => t.type === 'income')
    .reduce((acc, t) => acc + t.amount_cents, 0)
  const expense = props.cashTransactions
    .filter((t) => t.type === 'expense')
    .reduce((acc, t) => acc + t.amount_cents, 0)
  return { income, expense, net: income - expense }
})

const completedAppointments = computed(
  () => props.appointments.filter((a) => a.status === 'completed').length,
)

// Saúde da rede (barras percentuais)
const shopHealth = computed(() => {
  const total = props.shops.length || 1
  const active = props.shops.filter((s) => s.access_status === 'active').length
  const temp = props.shops.filter((s) => s.access_status === 'blocked_temp').length
  const perm = props.shops.filter((s) => s.access_status === 'blocked_permanent').length
  const pend = props.shops.filter((s) => s.access_status === 'pending').length
  return {
    total: props.shops.length,
    active,
    temp,
    perm,
    pend,
    activePct: props.shops.length ? Math.round((active / total) * 100) : 0,
    tempPct: props.shops.length ? Math.round((temp / total) * 100) : 0,
    permPct: props.shops.length ? Math.round((perm / total) * 100) : 0,
  }
})

// Bloqueios ativos (lojas + usuários)
const blockedShops = computed(() =>
  props.shops.filter((s) => s.access_status === 'blocked_temp' || s.access_status === 'blocked_permanent'),
)
const blockedUsers = computed(() =>
  props.profiles.filter((u) => u.access_status === 'blocked_temp' || u.access_status === 'blocked_permanent'),
)

// Feed de atividade recente consolidado
const recentActivity = computed(() => {
  const items: Array<{ id: string; kind: 'request' | 'shop' | 'user'; title: string; meta: string; at: string }> = []

  for (const r of props.requests.slice(0, 6)) {
    items.push({
      id: `req-${r.id}`,
      kind: 'request',
      title: `Solicitação: ${r.barbershop_name}`,
      meta: `${r.owner_name} · ${r.protocol_code} (${r.status})`,
      at: r.created_at,
    })
  }
  for (const s of props.shops.slice(0, 6)) {
    items.push({
      id: `shop-${s.id}`,
      kind: 'shop',
      title: `Unidade cadastrada: ${s.name}`,
      meta: `${s.city} · ${s.identification_code}`,
      at: s.created_at,
    })
  }
  for (const u of props.profiles.slice(0, 6)) {
    items.push({
      id: `usr-${u.id}`,
      kind: 'user',
      title: `${u.role === 'owner' ? 'Dono' : 'Barbeiro'}: ${u.full_name}`,
      meta: `${u.email} · ${u.identification_code}`,
      at: u.created_at,
    })
  }

  return items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 8)
})

// Tabela executiva por barbearia
const shopPerformanceRows = computed(() => {
  return props.shops.map((shop) => {
    const owner = props.profiles.find((p) => p.id === shop.owner_id)
    const teamCount = props.barberLinks.filter((l) => l.barbershop_id === shop.id).length
    const clientsCount = props.clients.filter((c) => c.barbershop_id === shop.id).length
    const apptsCount = props.appointments.filter((a) => a.barbershop_id === shop.id).length
    const incomeCents = props.cashTransactions
      .filter((t) => t.barbershop_id === shop.id && t.type === 'income')
      .reduce((acc, t) => acc + t.amount_cents, 0)

    return {
      shop,
      ownerName: owner?.full_name || '—',
      teamCount,
      clientsCount,
      apptsCount,
      incomeCents,
    }
  })
})
</script>

<template>
  <div class="overview-root">
    <!-- 6 KPIs Executivos -->
    <section class="kpi-grid">
      <button type="button" class="kpi-card highlight" @click="emit('navigateTab', 'requests')">
        <div class="kpi-top">
          <span>Solicitações Pendentes</span>
          <Inbox :size="16" class="kpi-ico gold" />
        </div>
        <strong class="kpi-val gold">{{ pendingRequests.length }}</strong>
        <small>{{ requests.length }} recebidas no total</small>
      </button>

      <button type="button" class="kpi-card" @click="emit('navigateTab', 'shops')">
        <div class="kpi-top">
          <span>Barbearias Ativas</span>
          <Store :size="16" class="kpi-ico" />
        </div>
        <strong class="kpi-val">{{ activeShops.length }} <span class="kpi-of">/ {{ shops.length }}</span></strong>
        <small>{{ citiesBreakdown.length }} {{ citiesBreakdown.length === 1 ? 'cidade atendida' : 'cidades atendidas' }}</small>
      </button>

      <button type="button" class="kpi-card" @click="emit('navigateTab', 'users')">
        <div class="kpi-top">
          <span>Donos &amp; Barbeiros</span>
          <Users :size="16" class="kpi-ico" />
        </div>
        <strong class="kpi-val">{{ profiles.length }}</strong>
        <small>{{ ownersCount }} donos · {{ barbersCount }} barbeiros</small>
      </button>

      <div class="kpi-card static">
        <div class="kpi-top">
          <span>Base de Clientes</span>
          <UserCheck :size="16" class="kpi-ico" />
        </div>
        <strong class="kpi-val">{{ clients.length }}</strong>
        <small>Em todas as barbearias</small>
      </div>

      <div class="kpi-card static">
        <div class="kpi-top">
          <span>Agendamentos</span>
          <CalendarCheck :size="16" class="kpi-ico" />
        </div>
        <strong class="kpi-val">{{ appointments.length }}</strong>
        <small>{{ completedAppointments }} concluídos</small>
      </div>

      <div class="kpi-card static">
        <div class="kpi-top">
          <span>Caixa Global da Rede</span>
          <Wallet :size="16" class="kpi-ico gold" />
        </div>
        <strong class="kpi-val money">{{ formatMoney(globalCash.income) }}</strong>
        <small>Saldo líquido: {{ formatMoney(globalCash.net) }}</small>
      </div>
    </section>

    <!-- Linha de Inteligência em 2 Colunas -->
    <section class="intel-grid">
      <!-- Coluna Esquerda: Fila de Solicitações + Bloqueios -->
      <div class="intel-col">
        <div class="exec-card">
          <div class="card-head">
            <div>
              <h3><Inbox :size="15" /> Fila de Aprovação</h3>
              <p>Novos donos aguardando liberação de acesso</p>
            </div>
            <button type="button" class="link-btn" @click="emit('navigateTab', 'requests')">
              Ver todas <ArrowRight :size="13" />
            </button>
          </div>

          <div v-if="pendingRequests.length === 0" class="empty-inline">
            <CheckCircle2 :size="16" />
            <span>Nenhuma solicitação pendente no momento. Assim que alguém solicitar na página inicial, aparece aqui automaticamente.</span>
          </div>

          <div v-else class="queue-list">
            <div v-for="req in pendingRequests.slice(0, 4)" :key="req.id" class="queue-item">
              <div class="queue-info">
                <span class="code-tag">
                  {{ req.request_type === 'add_barbers' ? 'NOVOS BARBEIROS · ' : '' }}{{ req.protocol_code }} · {{ formatDateTime(req.created_at) }}
                </span>
                <strong>{{ req.barbershop_name }}</strong>
                <small>
                  {{ req.owner_name }} · {{ parseRequestedBarbersCount(req.requested_barbers) }} barbeiro(s)
                </small>
              </div>
              <button type="button" class="quick-approve" @click="emit('approveRequest', req)">
                <UserPlus :size="13" /> Aprovar
              </button>
            </div>
          </div>
        </div>

        <!-- Bloqueios Atuais -->
        <div class="exec-card">
          <div class="card-head">
            <div>
              <h3><AlertTriangle :size="15" /> Bloqueios &amp; Pausas Atuais</h3>
              <p>Unidades ou profissionais com acesso restrito</p>
            </div>
            <span class="count-badge" :class="{ warn: blockedShops.length + blockedUsers.length > 0 }">
              {{ blockedShops.length + blockedUsers.length }}
            </span>
          </div>

          <div v-if="blockedShops.length + blockedUsers.length === 0" class="empty-inline">
            <span>Nenhum bloqueio temporário ou definitivo ativo.</span>
          </div>

          <div v-else class="blocked-list">
            <div v-for="s in blockedShops" :key="s.id" class="blocked-row">
              <div>
                <strong>{{ s.name }} <small>(Barbearia)</small></strong>
                <span>{{ statusLabel(s.access_status) }}{{ s.block_reason ? ` · ${s.block_reason}` : '' }}</span>
              </div>
              <button type="button" class="mini-ok" @click="emit('reactivateShop', s)">Reativar</button>
            </div>
            <div v-for="u in blockedUsers" :key="u.id" class="blocked-row">
              <div>
                <strong>{{ u.full_name }} <small>({{ u.role === 'owner' ? 'Dono' : 'Barbeiro' }})</small></strong>
                <span>{{ statusLabel(u.access_status) }}{{ u.block_reason ? ` · ${u.block_reason}` : '' }}</span>
              </div>
              <button type="button" class="mini-ok" @click="emit('reactivateUser', u)">Liberar</button>
            </div>
          </div>
        </div>
      </div>

      <!-- Coluna Direita: Saúde da Rede + Cidades + Atividade Recente -->
      <div class="intel-col">
        <div class="exec-card">
          <div class="card-head">
            <div>
              <h3><MapPin :size="15" /> Saúde da Rede &amp; Cidades</h3>
              <p>Distribuição de status e presença geográfica</p>
            </div>
          </div>

          <div class="health-bars">
            <div class="bar-row">
              <div class="bar-meta">
                <span>Barbearias Ativas</span>
                <strong>{{ shopHealth.active }} ({{ shopHealth.activePct }}%)</strong>
              </div>
              <div class="bar-track"><span class="bar-fill ok" :style="{ width: `${shopHealth.activePct}%` }" /></div>
            </div>
            <div class="bar-row">
              <div class="bar-meta">
                <span>Bloqueio Temporário</span>
                <strong>{{ shopHealth.temp }} ({{ shopHealth.tempPct }}%)</strong>
              </div>
              <div class="bar-track"><span class="bar-fill warn" :style="{ width: `${shopHealth.tempPct}%` }" /></div>
            </div>
            <div class="bar-row">
              <div class="bar-meta">
                <span>Bloqueio Definitivo</span>
                <strong>{{ shopHealth.perm }} ({{ shopHealth.permPct }}%)</strong>
              </div>
              <div class="bar-track"><span class="bar-fill danger" :style="{ width: `${shopHealth.permPct}%` }" /></div>
            </div>
          </div>

          <div v-if="citiesBreakdown.length > 0" class="cities-wrap">
            <span class="sub-label">Unidades por cidade</span>
            <div class="city-pills">
              <span v-for="c in citiesBreakdown.slice(0, 8)" :key="c.city" class="city-pill">
                {{ c.city }} <strong>{{ c.count }}</strong>
              </span>
            </div>
          </div>
        </div>

        <div class="exec-card">
          <div class="card-head">
            <div>
              <h3><Activity :size="15" /> Atividade Recente</h3>
              <p>Últimos cadastros e solicitações na plataforma</p>
            </div>
          </div>

          <div v-if="recentActivity.length === 0" class="empty-inline">
            <span>Ainda não há movimentações registradas. Crie o primeiro acesso ou aguarde a primeira solicitação.</span>
          </div>

          <div v-else class="timeline">
            <div v-for="ev in recentActivity" :key="ev.id" class="timeline-row">
              <span class="tl-dot" :class="ev.kind" />
              <div class="tl-body">
                <strong>{{ ev.title }}</strong>
                <small>{{ ev.meta }}</small>
              </div>
              <span class="tl-time">{{ formatDateTime(ev.at) }}</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Tabela Executiva de Barbearias -->
    <section class="exec-card">
      <div class="card-head">
        <div>
          <h3><Store :size="15" /> Desempenho por Barbearia</h3>
          <p>Clique em "Raio-X" para ver equipe, horários, serviços e financeiro completo de qualquer unidade</p>
        </div>
        <button type="button" class="link-btn" @click="emit('navigateTab', 'create')">
          + Cadastrar Barbearia
        </button>
      </div>

      <div v-if="shopPerformanceRows.length === 0" class="empty-inline">
        <span>Nenhuma barbearia ativa ainda. Quando aprovar a primeira solicitação, o painel de desempenho por unidade aparece aqui.</span>
      </div>

      <div v-else class="table-scroll">
        <table class="exec-table">
          <thead>
            <tr>
              <th>Barbearia</th>
              <th>Dono</th>
              <th>Cidade</th>
              <th>Equipe</th>
              <th>Clientes</th>
              <th>Agend.</th>
              <th>Entradas</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in shopPerformanceRows" :key="row.shop.id">
              <td>
                <strong class="cell-title">{{ row.shop.name }}</strong>
                <span class="cell-sub">{{ row.shop.identification_code }} · /b/{{ row.shop.slug }}</span>
              </td>
              <td>{{ row.ownerName }}</td>
              <td>{{ row.shop.city }}</td>
              <td>{{ row.teamCount }}</td>
              <td>{{ row.clientsCount }}</td>
              <td>{{ row.apptsCount }}</td>
              <td class="money-cell">{{ formatMoney(row.incomeCents) }}</td>
              <td>
                <span class="status-pill" :class="row.shop.access_status">{{ statusLabel(row.shop.access_status) }}</span>
              </td>
              <td>
                <button type="button" class="inspect-btn" @click="emit('inspectShop', row.shop)">
                  <Eye :size="13" /> Raio-X
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.overview-root {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

@media (min-width: 900px) {
  .kpi-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: 1240px) {
  .kpi-grid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
}

.kpi-card {
  text-align: left;
  padding: 1rem 1.05rem;
  border-radius: 14px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: var(--ink);
  font-family: inherit;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  cursor: pointer;
  transition: border-color 0.2s ease, transform 0.2s ease;
}

.kpi-card:hover {
  border-color: rgba(212, 173, 85, 0.45);
}

.kpi-card.static {
  cursor: default;
}

.kpi-card.static:hover {
  border-color: rgba(255, 255, 255, 0.14);
}

.kpi-card.highlight {
  border-color: rgba(212, 173, 85, 0.34);
  background: linear-gradient(160deg, rgba(212, 173, 85, 0.08), #0c0c0c 60%);
}

.kpi-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
  font-size: 0.72rem;
  color: var(--ink-muted);
}

.kpi-ico {
  color: var(--ink-dim);
  flex-shrink: 0;
}

.kpi-ico.gold {
  color: var(--gold-light);
}

.kpi-val {
  font-size: 1.42rem;
  font-weight: 800;
  line-height: 1.1;
}

.kpi-val.gold {
  color: var(--gold-light);
}

.kpi-val.money {
  font-size: 1.12rem;
  color: #5ee0a4;
}

.kpi-of {
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--ink-muted);
}

.kpi-card small {
  font-size: 0.71rem;
  color: var(--ink-dim);
}

.intel-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.15rem;
}

@media (min-width: 980px) {
  .intel-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.intel-col {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
  min-width: 0;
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
  margin: 0.2rem 0 0;
  font-size: 0.76rem;
  color: var(--ink-muted);
}

.link-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.38rem 0.72rem;
  border-radius: 999px;
  border: 1px solid rgba(212, 173, 85, 0.36);
  background: rgba(212, 173, 85, 0.08);
  color: var(--gold-light);
  font-family: inherit;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
}

.count-badge {
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  font-size: 0.74rem;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.07);
  color: var(--ink-muted);
}

.count-badge.warn {
  background: rgba(243, 149, 149, 0.14);
  color: #f39595;
}

.empty-inline {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  padding: 0.9rem 1rem;
  border-radius: 10px;
  background: #050505;
  border: 1px dashed rgba(255, 255, 255, 0.1);
  color: var(--ink-muted);
  font-size: 0.8rem;
  line-height: 1.45;
}

.queue-list,
.blocked-list {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.queue-item,
.blocked-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.82rem 0.95rem;
  border-radius: 10px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.queue-info {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
}

.code-tag {
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--gold-light);
}

.queue-info strong,
.blocked-row strong {
  font-size: 0.88rem;
}

.queue-info small,
.blocked-row span {
  font-size: 0.76rem;
  color: var(--ink-muted);
  display: block;
}

.blocked-row strong small {
  font-weight: 500;
  color: var(--ink-muted);
}

.quick-approve {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.82rem;
  border-radius: 8px;
  border: 1px solid rgba(212, 173, 85, 0.5);
  background: rgba(212, 173, 85, 0.14);
  color: var(--gold-light);
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
}

.mini-ok {
  padding: 0.38rem 0.72rem;
  border-radius: 8px;
  border: 1px solid rgba(82, 209, 152, 0.42);
  background: rgba(82, 209, 152, 0.08);
  color: #5ee0a4;
  font-family: inherit;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
}

.health-bars {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.bar-row {
  display: flex;
  flex-direction: column;
  gap: 0.32rem;
}

.bar-meta {
  display: flex;
  justify-content: space-between;
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.bar-meta strong {
  color: var(--ink);
}

.bar-track {
  height: 7px;
  border-radius: 999px;
  background: #171717;
  overflow: hidden;
}

.bar-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  transition: width 0.35s ease;
}

.bar-fill.ok {
  background: #5ee0a4;
}

.bar-fill.warn {
  background: #f0c26b;
}

.bar-fill.danger {
  background: #f39595;
}

.cities-wrap {
  padding-top: 0.75rem;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.sub-label {
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--ink-dim);
}

.city-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.city-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.3rem 0.68rem;
  border-radius: 999px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.1);
  font-size: 0.76rem;
  color: var(--ink-muted);
}

.city-pill strong {
  color: var(--gold-light);
}

.timeline {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.timeline-row {
  display: grid;
  grid-template-columns: 10px minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.65rem;
  padding: 0.55rem 0.7rem;
  border-radius: 9px;
  background: #050505;
}

.tl-dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
}

.tl-dot.request {
  background: var(--gold-light);
}

.tl-dot.shop {
  background: #5ee0a4;
}

.tl-dot.user {
  background: #a5a5a5;
}

.tl-body {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.tl-body strong {
  font-size: 0.82rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tl-body small {
  font-size: 0.72rem;
  color: var(--ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tl-time {
  font-size: 0.7rem;
  color: var(--ink-dim);
  white-space: nowrap;
}

.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.exec-table {
  width: 100%;
  border-collapse: collapse;
  min-width: 680px;
  font-size: 0.82rem;
}

.exec-table th {
  text-align: left;
  padding: 0.65rem 0.75rem;
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--ink-dim);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.exec-table td {
  padding: 0.8rem 0.75rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  color: var(--ink-muted);
  vertical-align: middle;
}

.cell-title {
  display: block;
  color: var(--ink);
  font-size: 0.86rem;
}

.cell-sub {
  display: block;
  font-size: 0.72rem;
  color: var(--ink-dim);
}

.money-cell {
  color: #5ee0a4 !important;
  font-weight: 700;
  white-space: nowrap;
}

.status-pill {
  display: inline-block;
  padding: 0.22rem 0.6rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  border: 1px solid rgba(255, 255, 255, 0.12);
  white-space: nowrap;
}

.status-pill.active {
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

.status-pill.blocked_permanent {
  color: #f39595;
  border-color: rgba(243, 149, 149, 0.38);
  background: rgba(243, 149, 149, 0.1);
}

.inspect-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.32rem;
  padding: 0.4rem 0.72rem;
  border-radius: 8px;
  border: 1px solid rgba(212, 173, 85, 0.45);
  background: rgba(212, 173, 85, 0.1);
  color: var(--gold-light);
  font-family: inherit;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
</style>
