<script setup lang="ts">
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  MapPin,
  MessageCircle,
  PauseCircle,
  Scissors,
  ShieldBan,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-vue-next'
import { computed, ref } from 'vue'
import { usePublicUrl } from '~/composables/usePublicUrl'
import type { Database } from '~/types/database.types'

type AccessStatus = Database['public']['Enums']['access_status']
type BarbershopRow = Database['public']['Tables']['barbershops']['Row']
type ProfileRow = Database['public']['Tables']['profiles']['Row']
type BarberLinkRow = Database['public']['Tables']['barbershop_barbers']['Row']
type ServiceRow = Database['public']['Tables']['services']['Row']
type ClientRow = Database['public']['Tables']['clients']['Row']
type AppointmentRow = Database['public']['Tables']['appointments']['Row']
type CashRow = Database['public']['Tables']['cash_transactions']['Row']

const props = defineProps<{
  shop: BarbershopRow | null
  owner: ProfileRow | undefined
  barberLinks: BarberLinkRow[]
  profiles: ProfileRow[]
  services: ServiceRow[]
  clients: ClientRow[]
  appointments: AppointmentRow[]
  cashTransactions: CashRow[]
  publicSiteUrl?: string | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'updateShopStatus', shop: BarbershopRow, status: AccessStatus): void
  (e: 'resetUserPassword', user: ProfileRow): void
  (e: 'updateUserStatus', user: ProfileRow, status: AccessStatus): void
}>()

const copied = ref(false)
const { getBaseUrl } = usePublicUrl()
const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function statusLabel(status: AccessStatus): string {
  if (status === 'active') return 'Ativa'
  if (status === 'pending') return 'Pendente'
  if (status === 'blocked_temp') return 'Bloqueio Temp.'
  return 'Bloqueio Def.'
}

const dayOrderMonSun = [1, 2, 3, 4, 5, 6, 0]

function formatWorkDays(days: number[]): string {
  if (!days || days.length === 0) return 'Sem dias definidos'
  return dayOrderMonSun
    .filter((d) => days.includes(d))
    .map((d) => dayNames[d] ?? '')
    .filter(Boolean)
    .join(', ')
}

function barberStatusLabel(status: AccessStatus): string {
  if (status === 'active') return 'Ativo'
  if (status === 'pending') return 'Pendente'
  if (status === 'blocked_temp') return 'Bloqueio Temp.'
  return 'Bloqueio Def.'
}

function waUrl(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  const withCountry = digits.startsWith('55') ? digits : `55${digits}`
  return `https://wa.me/${withCountry}`
}

const shopBarbers = computed(() => {
  if (!props.shop) return []
  return props.barberLinks
    .filter((l) => l.barbershop_id === props.shop!.id)
    .map((link) => ({
      link,
      profile: props.profiles.find((p) => p.id === link.barber_id),
      appointmentsCount: props.appointments.filter(
        (a) => a.barbershop_id === props.shop!.id && a.barber_id === link.barber_id,
      ).length,
    }))
})

const shopServices = computed(() =>
  props.shop ? props.services.filter((s) => s.barbershop_id === props.shop!.id) : [],
)

const shopClients = computed(() =>
  props.shop ? props.clients.filter((c) => c.barbershop_id === props.shop!.id) : [],
)

const shopAppointments = computed(() =>
  props.shop ? props.appointments.filter((a) => a.barbershop_id === props.shop!.id) : [],
)

const shopCash = computed(() => {
  if (!props.shop) return { income: 0, expense: 0, net: 0 }
  const rows = props.cashTransactions.filter((c) => c.barbershop_id === props.shop!.id)
  const income = rows.filter((r) => r.type === 'income').reduce((acc, r) => acc + r.amount_cents, 0)
  const expense = rows.filter((r) => r.type === 'expense').reduce((acc, r) => acc + r.amount_cents, 0)
  return { income, expense, net: income - expense }
})

const completedAppointmentsCount = computed(
  () => shopAppointments.value.filter((a) => a.status === 'completed').length,
)

async function copyLink() {
  if (!props.shop || !navigator?.clipboard) return
  await navigator.clipboard.writeText(`${getBaseUrl(props.publicSiteUrl)}/b/${props.shop.slug}`)
  copied.value = true
  setTimeout(() => {
    copied.value = false
  }, 1800)
}
</script>

<template>
  <Teleport to="body">
    <div v-if="shop" class="inspector-backdrop" role="dialog" aria-modal="true" @click.self="emit('close')">
      <div class="inspector-panel">
        <div class="inspector-head">
          <div>
            <div class="head-badges">
              <span class="code-tag">{{ shop.identification_code }}</span>
              <span class="status-pill" :class="shop.access_status">{{ statusLabel(shop.access_status) }}</span>
            </div>
            <h3>{{ shop.name }}</h3>
            <p class="head-sub">
              <MapPin :size="13" />
              <span>{{ shop.address }} · {{ shop.city }}</span>
            </p>
          </div>
          <button type="button" class="close-btn" aria-label="Fechar" @click="emit('close')">
            <X :size="17" />
          </button>
        </div>

        <div class="inspector-body">
          <!-- KPIs rápidos da unidade -->
          <div class="mini-kpis">
            <div class="mini-kpi">
              <span><TrendingUp :size="13" /> Entradas</span>
              <strong class="ok">{{ formatMoney(shopCash.income) }}</strong>
            </div>
            <div class="mini-kpi">
              <span><TrendingDown :size="13" /> Saídas</span>
              <strong class="danger">{{ formatMoney(shopCash.expense) }}</strong>
            </div>
            <div class="mini-kpi">
              <span><Wallet :size="13" /> Saldo Líquido</span>
              <strong class="gold">{{ formatMoney(shopCash.net) }}</strong>
            </div>
            <div class="mini-kpi">
              <span><CalendarCheck :size="13" /> Agendamentos</span>
              <strong>{{ shopAppointments.length }} <small>({{ completedAppointmentsCount }} concl.)</small></strong>
            </div>
          </div>

          <!-- Dados cadastrais & Dono -->
          <section class="info-block">
            <h4>Informações Gerais &amp; Proprietário</h4>
            <div class="meta-grid">
              <div>
                <span class="meta-k">Proprietário</span>
                <strong>{{ owner?.full_name || 'Não encontrado' }}</strong>
                <small>{{ owner?.email }} {{ owner?.identification_code ? `· ${owner.identification_code}` : '' }}</small>
              </div>
              <div>
                <span class="meta-k">WhatsApp da Unidade</span>
                <strong>{{ shop.phone_whatsapp }}</strong>
                <a :href="waUrl(shop.phone_whatsapp)" target="_blank" rel="noopener noreferrer" class="inline-link">
                  <MessageCircle :size="12" /> Abrir WhatsApp
                </a>
              </div>
              <div>
                <span class="meta-k">Página Pública do Cliente</span>
                <code>/b/{{ shop.slug }}</code>
                <button type="button" class="inline-link btn-link" @click="copyLink">
                  <Copy :size="12" /> {{ copied ? 'Copiado!' : 'Copiar link' }}
                </button>
              </div>
              <div>
                <span class="meta-k">Cadastro &amp; Base</span>
                <strong>Desde {{ formatDate(shop.created_at) }}</strong>
                <small>{{ shopClients.length }} clientes · {{ shopServices.length }} serviços</small>
              </div>
            </div>
            <p v-if="shop.block_reason" class="block-alert">Motivo do bloqueio atual: {{ shop.block_reason }}</p>
          </section>

          <!-- Equipe de Barbeiros da Unidade -->
          <section class="info-block">
            <div class="block-title-row">
              <h4><Users :size="14" /> Equipe Vinculada ({{ shopBarbers.length }})</h4>
            </div>
            <div v-if="shopBarbers.length === 0" class="empty-note">
              Nenhum barbeiro vinculado a esta unidade ainda.
            </div>
            <div v-else class="team-list">
              <div v-for="item in shopBarbers" :key="item.link.id" class="team-row">
                <div class="team-main">
                  <div class="team-name-line">
                    <strong>{{ item.link.display_name }}</strong>
                    <span class="status-pill sm" :class="item.link.access_status">{{ barberStatusLabel(item.link.access_status) }}</span>
                  </div>
                  <span class="team-sub">
                    {{ item.profile?.email || '—' }}
                    <template v-if="item.link.specialty"> · {{ item.link.specialty }}</template>
                  </span>
                  <span class="team-schedule">
                    <Clock :size="12" />
                    {{ formatWorkDays(item.link.work_days) }} · {{ item.link.work_start.slice(0, 5) }} às {{ item.link.work_end.slice(0, 5) }}
                    · {{ item.appointmentsCount }} {{ item.appointmentsCount === 1 ? 'agendamento' : 'agendamentos' }}
                  </span>
                </div>
                <div v-if="item.profile" class="team-actions">
                  <button type="button" class="mini-btn gold" @click="emit('resetUserPassword', item.profile)">
                    <KeyRound :size="13" /> Senha
                  </button>
                  <button
                    v-if="item.profile.access_status !== 'active'"
                    type="button"
                    class="mini-btn ok"
                    @click="emit('updateUserStatus', item.profile, 'active')"
                  >
                    Liberar
                  </button>
                  <button
                    v-else
                    type="button"
                    class="mini-btn warn"
                    @click="emit('updateUserStatus', item.profile, 'blocked_temp')"
                  >
                    Pausar
                  </button>
                </div>
              </div>
            </div>
          </section>

          <!-- Serviços da Unidade -->
          <section class="info-block">
            <h4><Scissors :size="14" /> Serviços &amp; Tabela de Preços ({{ shopServices.length }})</h4>
            <div v-if="shopServices.length === 0" class="empty-note">
              Esta barbearia ainda não cadastrou serviços no painel do dono.
            </div>
            <div v-else class="services-chips">
              <div v-for="srv in shopServices" :key="srv.id" class="srv-pill">
                <span>{{ srv.name }}</span>
                <strong>{{ formatMoney(srv.price_cents) }}</strong>
                <small>{{ srv.duration_minutes }} min</small>
              </div>
            </div>
          </section>

          <!-- Controles de acesso da Barbearia -->
          <section class="info-block">
            <h4>Controle de Acesso desta Unidade</h4>
            <div class="ctrl-actions">
              <button
                v-if="shop.access_status !== 'active'"
                type="button"
                class="ctrl-btn ok"
                @click="emit('updateShopStatus', shop, 'active')"
              >
                <CheckCircle2 :size="14" /> Ativar Barbearia
              </button>
              <button
                v-if="shop.access_status !== 'blocked_temp'"
                type="button"
                class="ctrl-btn warn"
                @click="emit('updateShopStatus', shop, 'blocked_temp')"
              >
                <PauseCircle :size="14" /> Bloqueio Temporário
              </button>
              <button
                v-if="shop.access_status !== 'blocked_permanent'"
                type="button"
                class="ctrl-btn danger"
                @click="emit('updateShopStatus', shop, 'blocked_permanent')"
              >
                <ShieldBan :size="14" /> Bloqueio Definitivo
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.inspector-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  background: rgba(0, 0, 0, 0.8);
  backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.inspector-panel {
  width: 100%;
  max-width: 760px;
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  border-radius: 20px;
  background: #0c0c0c;
  border: 1px solid rgba(212, 173, 85, 0.42);
  box-shadow: 0 32px 96px rgba(0, 0, 0, 0.95);
  overflow: hidden;
}

.inspector-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.25rem 1.4rem;
  background: #111111;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  flex-shrink: 0;
}

.head-badges {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  margin-bottom: 0.35rem;
}

.code-tag {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--gold-light);
}

.inspector-head h3 {
  margin: 0;
  font-size: 1.2rem;
}

.head-sub {
  margin: 0.3rem 0 0;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.8rem;
  color: var(--ink-muted);
}

.close-btn {
  width: 36px;
  height: 36px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.04);
  color: var(--ink);
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.close-btn:hover {
  border-color: var(--gold);
  color: var(--gold-light);
}

.inspector-body {
  padding: 1.3rem 1.4rem 1.6rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.mini-kpis {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.65rem;
}

@media (min-width: 640px) {
  .mini-kpis {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.mini-kpi {
  padding: 0.85rem 0.9rem;
  border-radius: 12px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.mini-kpi span {
  display: inline-flex;
  align-items: center;
  gap: 0.32rem;
  font-size: 0.7rem;
  color: var(--ink-muted);
}

.mini-kpi strong {
  font-size: 0.98rem;
  font-weight: 700;
}

.mini-kpi strong small {
  font-size: 0.72rem;
  font-weight: 500;
  color: var(--ink-muted);
}

.mini-kpi strong.ok {
  color: #5ee0a4;
}

.mini-kpi strong.danger {
  color: #f39595;
}

.mini-kpi strong.gold {
  color: var(--gold-light);
}

.info-block {
  padding: 1.05rem 1.1rem;
  border-radius: 12px;
  background: #060606;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.info-block h4 {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  font-size: 0.84rem;
  color: var(--gold-light);
}

.meta-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.85rem;
}

@media (min-width: 580px) {
  .meta-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.meta-grid > div {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.meta-k {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--ink-dim);
}

.meta-grid strong {
  font-size: 0.88rem;
}

.meta-grid small {
  font-size: 0.76rem;
  color: var(--ink-muted);
  word-break: break-word;
}

.meta-grid code {
  font-size: 0.82rem;
  color: var(--gold-light);
}

.inline-link {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.74rem;
  color: var(--gold-light);
  text-decoration: none;
  margin-top: 0.1rem;
  width: fit-content;
}

.btn-link {
  background: transparent;
  border: 0;
  padding: 0;
  font-family: inherit;
  cursor: pointer;
}

.block-alert {
  margin: 0;
  padding: 0.65rem 0.85rem;
  border-radius: 8px;
  background: rgba(240, 194, 107, 0.1);
  border: 1px solid rgba(240, 194, 107, 0.35);
  color: #f0c26b;
  font-size: 0.78rem;
}

.empty-note {
  font-size: 0.8rem;
  color: var(--ink-muted);
}

.team-list {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.team-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.7rem;
  padding: 0.75rem 0.85rem;
  border-radius: 10px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.team-main {
  display: flex;
  flex-direction: column;
  gap: 0.22rem;
  min-width: 0;
}

.team-name-line {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.team-name-line strong {
  font-size: 0.88rem;
}

.team-sub {
  font-size: 0.76rem;
  color: var(--ink-muted);
}

.team-schedule {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.74rem;
  color: var(--ink-dim);
}

.team-actions {
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
}

.mini-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.35rem 0.65rem;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
}

.mini-btn.gold {
  border-color: rgba(212, 173, 85, 0.45);
  color: var(--gold-light);
}

.mini-btn.ok {
  border-color: rgba(82, 209, 152, 0.4);
  color: #5ee0a4;
}

.mini-btn.warn {
  border-color: rgba(240, 194, 107, 0.4);
  color: #f0c26b;
}

.services-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.srv-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.42rem 0.75rem;
  border-radius: 999px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.1);
  font-size: 0.78rem;
}

.srv-pill strong {
  color: var(--gold-light);
}

.srv-pill small {
  color: var(--ink-muted);
}

.status-pill {
  padding: 0.24rem 0.65rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.status-pill.sm {
  padding: 0.14rem 0.5rem;
  font-size: 0.66rem;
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

.ctrl-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
}

.ctrl-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  padding: 0.5rem 0.88rem;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: transparent;
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.ctrl-btn.ok {
  border-color: rgba(82, 209, 152, 0.45);
  color: #5ee0a4;
}

.ctrl-btn.warn {
  border-color: rgba(240, 194, 107, 0.45);
  color: #f0c26b;
}

.ctrl-btn.danger {
  border-color: rgba(243, 149, 149, 0.45);
  color: #f39595;
}
</style>
