<script setup lang="ts">
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  MessageCircle,
  Scissors,
  Search,
  Sparkles,
  Star,
  Store,
  User,
  Users,
  Wallet,
} from 'lucide-vue-next'
import { computed, reactive, ref } from 'vue'
import { useI18n } from '~/composables/useI18n'

type ScreenTab = 'dono' | 'barbeiro' | 'cliente'
type PeriodKey = 'hoje' | 'semana' | 'mes'

const { t, formatMoney, formatShortPrice } = useI18n()

const activeTab = ref<ScreenTab>('dono')

const tabs = computed(() => [
  { id: 'dono' as ScreenTab, ...t.value.showcase.tabs.dono },
  { id: 'barbeiro' as ScreenTab, ...t.value.showcase.tabs.barbeiro },
  { id: 'cliente' as ScreenTab, ...t.value.showcase.tabs.cliente },
])

// --- 1. PAINEL DO DONO (INTERATIVO) ---
const selectedUnitId = ref<'jardins' | 'cambui'>('jardins')
const selectedPeriod = ref<PeriodKey>('hoje')
const barberSearch = ref('')

const ownerUnitsData = computed(() => {
  const roles = t.value.showcase.owner.barberRoles
  const busy = t.value.showcase.owner.statusBusy
  const free = t.value.showcase.owner.statusFree
  return {
    jardins: {
      label: 'Jardins · São Paulo',
      teamCount: 14,
      finance: {
        hoje: { in: 2480, out: 420, bars: [42, 65, 55, 80, 74, 96, 88] },
        semana: { in: 14920, out: 2850, bars: [58, 70, 62, 85, 92, 100, 76] },
        mes: { in: 61400, out: 12300, bars: [64, 72, 79, 88, 94, 90, 98] },
      },
      barbers: [
        { name: 'Lucas Mendes', role: roles[0], photo: '/images/demo/barber-1.jpg', cuts: 9, busy: true, status: busy },
        { name: 'Thiago Silva', role: roles[1], photo: '/images/demo/barber-2.jpg', cuts: 7, busy: false, status: free },
        { name: 'Rafael Costa', role: roles[2], photo: '/images/demo/barber-3.jpg', cuts: 8, busy: true, status: busy },
      ],
    },
    cambui: {
      label: 'Cambuí · Campinas',
      teamCount: 6,
      finance: {
        hoje: { in: 1540, out: 260, bars: [38, 52, 68, 60, 84, 78, 90] },
        semana: { in: 9480, out: 1790, bars: [50, 64, 72, 78, 86, 95, 70] },
        mes: { in: 39200, out: 7600, bars: [55, 68, 74, 82, 89, 92, 95] },
      },
      barbers: [
        { name: 'Bruno Carvalho', role: roles[3], photo: '/images/demo/barber-2.jpg', cuts: 6, busy: true, status: busy },
        { name: 'Diego Prado', role: roles[4], photo: '/images/demo/barber-3.jpg', cuts: 5, busy: false, status: free },
        { name: 'André Lima', role: roles[5], photo: '/images/demo/barber-1.jpg', cuts: 6, busy: false, status: free },
      ],
    },
  }
})

const activeUnit = computed(() => ownerUnitsData.value[selectedUnitId.value])
const activeFinance = computed(() => activeUnit.value.finance[selectedPeriod.value])
const netBalance = computed(() => activeFinance.value.in - activeFinance.value.out)

const filteredOwnerBarbers = computed(() => {
  const q = barberSearch.value.trim().toLowerCase()
  if (!q) return activeUnit.value.barbers
  return activeUnit.value.barbers.filter(
    (b) => b.name.toLowerCase().includes(q) || b.role.toLowerCase().includes(q),
  )
})

// --- 2. ÁREA DO BARBEIRO (INTERATIVA) ---
const workDaysState = reactive([false, true, true, true, true, true, false])

const barberAppointments = reactive([
  { id: 1, time: '09:30', client: 'Henrique Almeida', serviceIdx: 0, price: 65, done: true },
  { id: 2, time: '10:30', client: 'Matheus Oliveira', serviceIdx: 1, price: 110, done: false },
  { id: 3, time: '11:45', client: 'Felipe Rocha', serviceIdx: 2, price: 55, done: false },
  { id: 4, time: '14:00', client: 'Gabriel Lima', serviceIdx: 3, price: 60, done: false },
])

const completedCutsCount = computed(() => barberAppointments.filter((a) => a.done).length)
const completedTotalValue = computed(() =>
  barberAppointments.filter((a) => a.done).reduce((acc, a) => acc + a.price, 0),
)

// --- 3. PÁGINA DO CLIENTE (INTERATIVA) ---
const clientBarbers = computed(() => [
  { id: 'lucas', name: 'Lucas Mendes', specialty: t.value.showcase.client.specialties[0], photo: '/images/demo/barber-1.jpg' },
  { id: 'thiago', name: 'Thiago Silva', specialty: t.value.showcase.client.specialties[1], photo: '/images/demo/barber-2.jpg' },
  { id: 'rafael', name: 'Rafael Costa', specialty: t.value.showcase.client.specialties[2], photo: '/images/demo/barber-3.jpg' },
])

const timeSlots = ['14:00', '15:00', '16:30', '18:00']

const pickedServiceId = ref('combo')
const pickedBarberId = ref('lucas')
const pickedTime = ref('15:00')
const bookingPreviewSent = ref(false)

const pickedService = computed(
  () => t.value.showcase.client.services.find((s) => s.id === pickedServiceId.value) ?? t.value.showcase.client.services[0],
)
const pickedBarber = computed(
  () => clientBarbers.value.find((b) => b.id === pickedBarberId.value) ?? clientBarbers.value[0],
)

function triggerBookingDemo() {
  bookingPreviewSent.value = true
  setTimeout(() => {
    bookingPreviewSent.value = false
  }, 4000)
}
</script>

<template>
  <div class="showcase-shell">
    <div class="tabs-bar" role="tablist" :aria-label="t.showcase.ariaTabs">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        type="button"
        role="tab"
        :aria-selected="activeTab === tab.id"
        class="tab-item"
        :class="{ active: activeTab === tab.id }"
        @click="activeTab = tab.id"
      >
        <Store v-if="tab.id === 'dono'" :size="17" />
        <Scissors v-else-if="tab.id === 'barbeiro'" :size="17" />
        <User v-else :size="17" />
        <span class="tab-text">
          <strong>{{ tab.label }}</strong>
          <small>{{ tab.subtitle }}</small>
        </span>
      </button>
    </div>

    <div class="showcase-body">
      <!-- 1. PAINEL DO DONO -->
      <div v-if="activeTab === 'dono'" class="screen-split">
        <div class="screen-explain">
          <span class="screen-tag"><Sparkles :size="12" /> {{ t.showcase.owner.tag }}</span>
          <h3>{{ t.showcase.owner.title }}</h3>
          <p>{{ t.showcase.owner.desc }}</p>
          <ul class="feature-bullets">
            <li><Wallet :size="15" /> {{ t.showcase.owner.bullets[0] }}</li>
            <li><Users :size="15" /> {{ t.showcase.owner.bullets[1] }}</li>
            <li><Store :size="15" /> {{ t.showcase.owner.bullets[2] }}</li>
            <li><MessageCircle :size="15" /> {{ t.showcase.owner.bullets[3] }}</li>
          </ul>
        </div>

        <div class="mock-window">
          <div class="mock-head">
            <div class="profile-pill">
              <img src="/images/demo/owner.jpg" alt="Roberto Alves" class="avatar-img" />
              <div>
                <strong>Roberto Alves</strong>
                <small>{{ t.showcase.owner.roleMeta }}</small>
              </div>
            </div>

            <div class="unit-pills">
              <button
                type="button"
                class="mini-pill"
                :class="{ active: selectedUnitId === 'jardins' }"
                @click="selectedUnitId = 'jardins'"
              >
                Jardins · SP
              </button>
              <button
                type="button"
                class="mini-pill"
                :class="{ active: selectedUnitId === 'cambui' }"
                @click="selectedUnitId = 'cambui'"
              >
                Cambuí · Campinas
              </button>
            </div>
          </div>

          <div class="period-row">
            <span class="period-caption">{{ activeUnit.label }} · {{ activeUnit.teamCount }} {{ t.showcase.owner.barbersUnit }}</span>
            <div class="period-tabs">
              <button
                type="button"
                :class="{ active: selectedPeriod === 'hoje' }"
                @click="selectedPeriod = 'hoje'"
              >
                {{ t.showcase.owner.periods.hoje }}
              </button>
              <button
                type="button"
                :class="{ active: selectedPeriod === 'semana' }"
                @click="selectedPeriod = 'semana'"
              >
                {{ t.showcase.owner.periods.semana }}
              </button>
              <button
                type="button"
                :class="{ active: selectedPeriod === 'mes' }"
                @click="selectedPeriod = 'mes'"
              >
                {{ t.showcase.owner.periods.mes }}
              </button>
            </div>
          </div>

          <div class="cash-grid">
            <div class="cash-card">
              <span class="cash-label"><ArrowUpRight :size="13" /> {{ t.showcase.owner.cashIn }}</span>
              <strong class="cash-val in">{{ formatMoney(activeFinance.in) }}</strong>
            </div>
            <div class="cash-card">
              <span class="cash-label"><ArrowDownLeft :size="13" /> {{ t.showcase.owner.cashOut }}</span>
              <strong class="cash-val out">{{ formatMoney(activeFinance.out) }}</strong>
            </div>
            <div class="cash-card highlight">
              <span class="cash-label"><Wallet :size="13" /> {{ t.showcase.owner.cashNet }}</span>
              <strong class="cash-val gold">{{ formatMoney(netBalance) }}</strong>
            </div>
          </div>

          <div class="mini-chart" aria-hidden="true">
            <div v-for="(h, idx) in activeFinance.bars" :key="idx" class="chart-col">
              <span class="chart-bar" :style="{ height: `${h}%` }" />
            </div>
          </div>

          <div class="search-box">
            <Search :size="14" />
            <input
              v-model="barberSearch"
              type="text"
              :placeholder="t.showcase.owner.searchPlaceholder"
            />
          </div>

          <div class="team-list">
            <div v-for="barber in filteredOwnerBarbers" :key="barber.name" class="team-row">
              <img :src="barber.photo" :alt="barber.name" class="team-avatar" />
              <div class="team-info">
                <strong>{{ barber.name }}</strong>
                <small>{{ barber.role }}</small>
              </div>
              <div class="team-right">
                <span class="cuts-badge">{{ barber.cuts }} {{ t.showcase.owner.cutsSuffix }}</span>
                <span class="live-dot" :class="{ busy: barber.busy }">
                  {{ barber.status }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 2. ÁREA DO BARBEIRO -->
      <div v-else-if="activeTab === 'barbeiro'" class="screen-split">
        <div class="screen-explain">
          <span class="screen-tag"><Sparkles :size="12" /> {{ t.showcase.barber.tag }}</span>
          <h3>{{ t.showcase.barber.title }}</h3>
          <p>
            {{ t.showcase.barber.descBeforeBold }}<strong>{{ t.showcase.barber.descBold }}</strong>
          </p>
          <ul class="feature-bullets">
            <li><Lock :size="15" /> {{ t.showcase.barber.bullets[0] }}</li>
            <li><CalendarDays :size="15" /> {{ t.showcase.barber.bullets[1] }}</li>
            <li><Clock :size="15" /> {{ t.showcase.barber.bullets[2] }}</li>
            <li><CheckCircle2 :size="15" /> {{ t.showcase.barber.bullets[3] }}</li>
          </ul>
        </div>

        <div class="mock-window">
          <div class="mock-head">
            <div class="profile-pill">
              <img src="/images/demo/barber-1.jpg" alt="Lucas Mendes" class="avatar-img gold-ring" />
              <div>
                <strong>Lucas Mendes</strong>
                <small>{{ t.showcase.barber.roleMeta }}</small>
              </div>
            </div>
            <span class="status-chip private"><Lock :size="11" /> {{ t.showcase.barber.privateBadge }}</span>
          </div>

          <div class="barber-stats">
            <div class="b-stat">
              <span>{{ t.showcase.barber.completedToday }}</span>
              <strong>{{ completedCutsCount }} / {{ barberAppointments.length }}</strong>
            </div>
            <div class="b-stat">
              <span>{{ t.showcase.barber.completedRevenue }}</span>
              <strong class="gold-val">{{ formatMoney(completedTotalValue) }}</strong>
            </div>
          </div>

          <div>
            <span class="sub-label">{{ t.showcase.barber.workdaysLabel }}</span>
            <div class="days-row">
              <button
                v-for="(dayLabel, idx) in t.showcase.barber.days"
                :key="dayLabel"
                type="button"
                class="day-pill"
                :class="{ on: workDaysState[idx] }"
                @click="workDaysState[idx] = !workDaysState[idx]"
              >
                {{ dayLabel }}
              </button>
            </div>
          </div>

          <div class="sched-list">
            <div
              v-for="item in barberAppointments"
              :key="item.id"
              class="sched-row"
              :class="{ done: item.done }"
            >
              <span class="sched-time">{{ item.time }}</span>
              <div class="sched-info">
                <strong>{{ item.client }}</strong>
                <small>{{ t.showcase.barber.services[item.serviceIdx] }} · {{ formatMoney(item.price) }}</small>
              </div>
              <button type="button" class="done-toggle" :class="{ checked: item.done }" @click="item.done = !item.done">
                <Check :size="13" />
                <span>{{ item.done ? t.showcase.barber.doneBtn : t.showcase.barber.finishBtn }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 3. PÁGINA DO CLIENTE -->
      <div v-else class="screen-split">
        <div class="screen-explain">
          <span class="screen-tag"><Sparkles :size="12" /> {{ t.showcase.client.tag }}</span>
          <h3>{{ t.showcase.client.title }}</h3>
          <p>{{ t.showcase.client.desc }}</p>
          <ul class="feature-bullets">
            <li><Store :size="15" /> {{ t.showcase.client.bullets[0] }}</li>
            <li><Users :size="15" /> {{ t.showcase.client.bullets[1] }}</li>
            <li><Clock :size="15" /> {{ t.showcase.client.bullets[2] }}</li>
            <li><MessageCircle :size="15" /> {{ t.showcase.client.bullets[3] }}</li>
          </ul>
        </div>

        <div class="client-mock">
          <div class="client-banner">
            <img src="/frames/frame_0235.webp" alt="Barbearia Imperial" class="client-cover-img" />
            <div class="client-banner-overlay" />
            <div class="client-brand-bar">
              <div class="brand-crest">
                <Scissors :size="18" />
              </div>
              <div class="brand-meta">
                <div class="brand-name-row">
                  <strong>Barbearia Imperial</strong>
                  <span class="rating-badge"><Star :size="11" /> 4.9</span>
                </div>
                <small><MapPin :size="11" /> {{ t.showcase.client.openNow }}</small>
              </div>
            </div>
          </div>

          <div class="client-body">
            <div class="pick-group">
              <span class="sub-label">{{ t.showcase.client.step1 }}</span>
              <div class="pick-services">
                <button
                  v-for="srv in t.showcase.client.services"
                  :key="srv.id"
                  type="button"
                  class="pick-srv-btn"
                  :class="{ active: pickedServiceId === srv.id }"
                  @click="pickedServiceId = srv.id"
                >
                  <div>
                    <strong>{{ srv.name }}</strong>
                    <small>{{ srv.duration }}</small>
                  </div>
                  <span class="srv-price">{{ formatShortPrice(srv.price) }}</span>
                </button>
              </div>
            </div>

            <div class="pick-group">
              <span class="sub-label">{{ t.showcase.client.step2 }}</span>
              <div class="pick-barbers">
                <button
                  v-for="b in clientBarbers"
                  :key="b.id"
                  type="button"
                  class="pick-barber-card"
                  :class="{ active: pickedBarberId === b.id }"
                  @click="pickedBarberId = b.id"
                >
                  <img :src="b.photo" :alt="b.name" class="pick-barber-img" />
                  <strong>{{ b.name.split(' ')[0] }}</strong>
                  <small>{{ b.specialty }}</small>
                </button>
              </div>
            </div>

            <div class="pick-group">
              <span class="sub-label">{{ t.showcase.client.step3 }}</span>
              <div class="pick-times">
                <button
                  v-for="slot in timeSlots"
                  :key="slot"
                  type="button"
                  class="time-chip"
                  :class="{ active: pickedTime === slot }"
                  @click="pickedTime = slot"
                >
                  {{ slot }}
                </button>
              </div>
            </div>

            <button type="button" class="client-wa-btn" @click="triggerBookingDemo">
              <MessageCircle :size="16" />
              <span>
                {{ t.showcase.client.bookPrefix }} {{ pickedService.name.split(' ')[0] }}
                {{ t.showcase.client.bookWith }} {{ pickedBarber.name.split(' ')[0] }}
                {{ t.showcase.client.bookAt }} {{ pickedTime }}
              </span>
            </button>

            <div v-if="bookingPreviewSent" class="booking-toast">
              <CheckCircle2 :size="15" />
              <span>
                {{ t.showcase.client.toastPrefix }}
                <strong>{{ pickedService.name }} · {{ pickedBarber.name }} · {{ pickedTime }}</strong>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.showcase-shell {
  border-radius: 18px;
  border: 1px solid rgba(212, 173, 85, 0.24);
  background: rgba(10, 10, 13, 0.88);
  overflow: hidden;
  box-shadow: 0 28px 70px rgba(0, 0, 0, 0.65);
}

.tabs-bar {
  display: grid;
  grid-template-columns: 1fr;
  border-bottom: 1px solid var(--line);
  background: rgba(5, 5, 7, 0.9);
}

@media (min-width: 720px) {
  .tabs-bar {
    grid-template-columns: repeat(3, 1fr);
  }
}

.tab-item {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 1.15rem 1.35rem;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
}

.tab-item:hover {
  color: var(--ink);
  background: rgba(255, 255, 255, 0.03);
}

.tab-item.active {
  color: var(--ink);
  border-bottom-color: var(--gold);
  background: linear-gradient(180deg, rgba(212, 173, 85, 0.12), rgba(212, 173, 85, 0.02));
}

.tab-item.active svg {
  color: var(--gold);
}

.tab-text strong {
  display: block;
  font-size: 0.9rem;
  font-weight: 700;
}

.tab-text small {
  display: block;
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.showcase-body {
  padding: clamp(1rem, 3.2vw, 2.5rem);
}

.screen-split {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.75rem;
  align-items: center;
}

@media (min-width: 960px) {
  .screen-split {
    grid-template-columns: minmax(0, 0.82fr) minmax(0, 1.18fr);
    gap: 2.75rem;
  }
}

.screen-explain {
  min-width: 0;
}

.screen-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.32rem 0.75rem;
  border-radius: 999px;
  background: rgba(212, 173, 85, 0.12);
  border: 1px solid rgba(212, 173, 85, 0.3);
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--gold-light);
  margin-bottom: 0.9rem;
}

.screen-explain h3 {
  margin: 0 0 0.85rem;
  font-size: clamp(1.38rem, 2.2vw, 1.85rem);
  font-weight: 700;
  line-height: 1.18;
  letter-spacing: -0.02em;
}

.screen-explain p {
  margin: 0 0 1.4rem;
  font-size: 0.92rem;
  line-height: 1.65;
  color: var(--ink-muted);
}

.screen-explain p strong {
  color: var(--ink);
}

.feature-bullets {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.feature-bullets li {
  display: flex;
  align-items: flex-start;
  gap: 0.65rem;
  font-size: 0.87rem;
  color: rgba(245, 244, 240, 0.92);
  line-height: 1.45;
}

.feature-bullets li svg {
  color: var(--gold);
  flex-shrink: 0;
  margin-top: 2px;
}

.mock-window {
  min-width: 0;
  width: 100%;
  border-radius: 16px;
  border: 1px solid var(--line-strong);
  background: #08080b;
  padding: clamp(0.9rem, 2.5vw, 1.3rem);
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
  overflow: hidden;
}

.mock-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--line);
}

.profile-pill {
  display: flex;
  align-items: center;
  gap: 0.8rem;
}

.avatar-img {
  width: 46px;
  height: 46px;
  border-radius: 999px;
  object-fit: cover;
  object-position: center top;
  border: 2px solid rgba(255, 255, 255, 0.16);
}

.avatar-img.gold-ring {
  border-color: var(--gold);
}

.profile-pill strong {
  display: block;
  font-size: 0.92rem;
}

.profile-pill small {
  display: block;
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.unit-pills {
  display: flex;
  gap: 0.45rem;
  flex-wrap: wrap;
  width: 100%;
}

.mini-pill {
  flex: 1 1 auto;
  text-align: center;
  padding: 0.44rem 0.75rem;
  border-radius: 999px;
  border: 1px solid var(--line-strong);
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

@media (min-width: 540px) {
  .unit-pills {
    width: auto;
  }
  .mini-pill {
    flex: 0 0 auto;
  }
}

.mini-pill.active {
  border-color: var(--gold);
  background: rgba(212, 173, 85, 0.16);
  color: var(--gold-light);
}

.period-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.65rem;
}

.period-caption {
  font-size: 0.76rem;
  color: var(--ink-muted);
}

.period-tabs {
  display: inline-flex;
  padding: 0.2rem;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid var(--line);
}

.period-tabs button {
  padding: 0.3rem 0.65rem;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
}

.period-tabs button.active {
  background: var(--gold);
  color: #060608;
}

.cash-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.55rem;
}

.cash-card {
  min-width: 0;
  padding: 0.72rem;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid var(--line);
}

.cash-card.highlight {
  grid-column: 1 / -1;
  border-color: rgba(212, 173, 85, 0.32);
  background: rgba(212, 173, 85, 0.06);
}

@media (min-width: 520px) {
  .cash-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.65rem;
  }
  .cash-card {
    padding: 0.8rem;
  }
  .cash-card.highlight {
    grid-column: auto;
  }
}

.cash-label {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.68rem;
  color: var(--ink-muted);
  margin-bottom: 0.3rem;
  white-space: nowrap;
}

.cash-val {
  display: block;
  font-size: clamp(0.84rem, 3.6vw, 0.96rem);
  font-weight: 700;
  white-space: nowrap;
}

.cash-val.in {
  color: #52d198;
}

.cash-val.out {
  color: #e27272;
}

.cash-val.gold {
  color: var(--gold-light);
}

.mini-chart {
  height: 54px;
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 0.45rem;
  align-items: end;
  padding: 0.55rem 0.75rem;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid var(--line);
}

.chart-col {
  height: 100%;
  display: flex;
  align-items: flex-end;
}

.chart-bar {
  width: 100%;
  border-radius: 4px 4px 2px 2px;
  background: linear-gradient(180deg, #ebd089 0%, rgba(201, 162, 77, 0.28) 100%);
  transition: height 0.35s ease;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.58rem 0.8rem;
  border-radius: 9px;
  background: #040406;
  border: 1px solid var(--line);
  color: var(--ink-muted);
}

.search-box input {
  flex: 1;
  border: 0;
  background: transparent;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.8rem;
  outline: none;
}

.team-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.team-row {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.6rem 0.7rem;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid var(--line);
  min-width: 0;
}

.team-avatar {
  width: 36px;
  height: 36px;
  border-radius: 999px;
  object-fit: cover;
  object-position: center top;
  flex-shrink: 0;
}

.team-info {
  flex: 1;
  min-width: 0;
}

.team-info strong,
.team-info small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.team-info strong {
  display: block;
  font-size: 0.82rem;
}

.team-info small {
  display: block;
  font-size: 0.71rem;
  color: var(--ink-muted);
}

.team-right {
  text-align: right;
  flex-shrink: 0;
}

.cuts-badge {
  display: block;
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--gold-light);
}

.live-dot {
  font-size: 0.68rem;
  color: #52d198;
}

.live-dot.busy {
  color: #e6b85c;
}

.status-chip.private {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.32rem 0.7rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--gold-light);
  border: 1px solid rgba(212, 173, 85, 0.38);
  background: rgba(212, 173, 85, 0.1);
}

.barber-stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.65rem;
}

.b-stat {
  padding: 0.75rem 0.9rem;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid var(--line);
}

.b-stat span {
  display: block;
  font-size: 0.7rem;
  color: var(--ink-muted);
  margin-bottom: 0.2rem;
}

.b-stat strong {
  font-size: 1rem;
}

.b-stat .gold-val {
  color: var(--gold-light);
}

.sub-label {
  display: block;
  font-size: 0.71rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.07em;
  color: var(--ink-muted);
  margin-bottom: 0.55rem;
}

.days-row {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0.25rem;
}

.day-pill {
  padding: 0.44rem 0.1rem;
  border-radius: 7px;
  font-family: inherit;
  font-size: 0.68rem;
  font-weight: 600;
  border: 1px solid var(--line);
  background: transparent;
  color: var(--ink-dim);
  cursor: pointer;
  transition: all 0.2s ease;
}

@media (min-width: 480px) {
  .days-row {
    gap: 0.4rem;
  }
  .day-pill {
    padding: 0.48rem 0.2rem;
    font-size: 0.73rem;
  }
}

.day-pill.on {
  border-color: rgba(212, 173, 85, 0.5);
  background: rgba(212, 173, 85, 0.15);
  color: var(--gold-light);
}

.sched-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.sched-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
  padding: 0.68rem 0.75rem;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid var(--line);
  transition: border-color 0.2s ease;
}

.sched-row.done {
  border-color: rgba(82, 209, 152, 0.25);
  background: rgba(82, 209, 152, 0.04);
}

.sched-time {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--gold-light);
  min-width: 40px;
}

.sched-info {
  flex: 1;
  min-width: 120px;
}

.sched-info strong {
  display: block;
  font-size: 0.84rem;
}

.sched-info small {
  font-size: 0.72rem;
  color: var(--ink-muted);
}

.done-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.38rem 0.7rem;
  border-radius: 999px;
  border: 1px solid var(--line-strong);
  background: transparent;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.72rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.done-toggle.checked {
  border-color: rgba(82, 209, 152, 0.45);
  background: rgba(82, 209, 152, 0.14);
  color: #5ee0a4;
}

.client-mock {
  min-width: 0;
  width: 100%;
  border-radius: 16px;
  border: 1px solid rgba(212, 173, 85, 0.3);
  background: #08080b;
  overflow: hidden;
}

.client-banner {
  position: relative;
  height: 148px;
  overflow: hidden;
}

.client-cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 35%;
}

.client-banner-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.15) 0%, rgba(8, 8, 11, 0.95) 100%);
}

.client-brand-bar {
  position: absolute;
  left: 1.15rem;
  right: 1.15rem;
  bottom: 0.95rem;
  display: flex;
  align-items: center;
  gap: 0.85rem;
}

.brand-crest {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, #e5c26c, #ad822b);
  color: #060608;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
  flex-shrink: 0;
}

.brand-name-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.brand-meta strong {
  font-size: 1.05rem;
}

.rating-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.22rem;
  padding: 0.18rem 0.48rem;
  border-radius: 999px;
  background: rgba(212, 173, 85, 0.18);
  color: var(--gold-light);
  font-size: 0.7rem;
  font-weight: 700;
}

.brand-meta small {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  margin-top: 0.15rem;
  font-size: 0.74rem;
  color: rgba(245, 244, 240, 0.78);
}

.client-body {
  padding: 1rem 0.95rem 1.2rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

@media (min-width: 480px) {
  .client-body {
    padding: 1.15rem 1.25rem 1.3rem;
  }
}

.pick-services {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.pick-srv-btn {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.65rem 0.85rem;
  border-radius: 10px;
  border: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.02);
  color: var(--ink);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: all 0.2s ease;
}

.pick-srv-btn.active {
  border-color: var(--gold);
  background: rgba(212, 173, 85, 0.1);
}

.pick-srv-btn strong {
  display: block;
  font-size: 0.82rem;
}

.pick-srv-btn small {
  font-size: 0.71rem;
  color: var(--ink-muted);
}

.srv-price {
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--gold-light);
}

.pick-barbers {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.45rem;
}

.pick-barber-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0.58rem 0.3rem;
  border-radius: 12px;
  border: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.02);
  color: var(--ink);
  font-family: inherit;
  cursor: pointer;
  transition: all 0.2s ease;
}

.pick-barber-card.active {
  border-color: var(--gold);
  background: rgba(212, 173, 85, 0.12);
}

.pick-barber-img {
  width: 46px;
  height: 46px;
  border-radius: 999px;
  object-fit: cover;
  object-position: center top;
  margin-bottom: 0.4rem;
  border: 2px solid transparent;
}

.pick-barber-card.active .pick-barber-img {
  border-color: var(--gold);
}

.pick-barber-card strong {
  font-size: 0.78rem;
}

.pick-barber-card small {
  font-size: 0.68rem;
  color: var(--ink-muted);
}

.pick-times {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.45rem;
}

@media (min-width: 420px) {
  .pick-times {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.time-chip {
  padding: 0.5rem 0.35rem;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.time-chip.active {
  border-color: var(--gold);
  background: var(--gold);
  color: #060608;
}

.client-wa-btn {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.85rem 1rem;
  border: 0;
  border-radius: 14px;
  background: linear-gradient(135deg, #e0bc67, #b68c33);
  color: #060608;
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 700;
  text-align: center;
  line-height: 1.3;
  cursor: pointer;
  transition: filter 0.2s ease, transform 0.2s ease;
}

@media (min-width: 480px) {
  .client-wa-btn {
    border-radius: 999px;
    font-size: 0.83rem;
  }
}

.client-wa-btn:hover {
  filter: brightness(1.06);
  transform: translateY(-1px);
}

.booking-toast {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  padding: 0.75rem 0.9rem;
  border-radius: 10px;
  background: rgba(82, 209, 152, 0.1);
  border: 1px solid rgba(82, 209, 152, 0.35);
  color: #8ceec0;
  font-size: 0.76rem;
  line-height: 1.45;
}

.booking-toast svg {
  flex-shrink: 0;
  margin-top: 2px;
}
</style>
