<script setup lang="ts">
import { CalendarOff, CheckCircle2, Clock, Loader2, Plus, Save, Scissors, X } from 'lucide-vue-next'
import { reactive, ref, watch } from 'vue'
import { useSupabase } from '~/composables/useSupabase'
import type { Database } from '~/types/database.types'

type BarberLinkRow = Database['public']['Tables']['barbershop_barbers']['Row']

const props = defineProps<{
  link: BarberLinkRow
}>()

const emit = defineEmits<{
  (e: 'updated', link: BarberLinkRow, message: string): void
}>()

const dayOptions = [
  { num: 1, label: 'Seg', full: 'Segunda' },
  { num: 2, label: 'Ter', full: 'Terça' },
  { num: 3, label: 'Qua', full: 'Quarta' },
  { num: 4, label: 'Qui', full: 'Quinta' },
  { num: 5, label: 'Sex', full: 'Sexta' },
  { num: 6, label: 'Sáb', full: 'Sábado' },
  { num: 0, label: 'Dom', full: 'Domingo' },
]

const saving = ref(false)
const saveMsg = ref('')
const saveErr = ref('')
const newBlockedDate = ref('')

const form = reactive({
  specialty: '',
  work_days: [] as number[],
  work_start: '09:00',
  work_end: '19:00',
  lunch_start: '12:00',
  lunch_end: '13:00',
  blocked_dates: [] as string[],
})

watch(
  () => props.link,
  (l) => {
    form.specialty = l.specialty || ''
    form.work_days = [...(l.work_days || [])]
    form.work_start = l.work_start.slice(0, 5)
    form.work_end = l.work_end.slice(0, 5)
    form.lunch_start = (l.lunch_start || '12:00').slice(0, 5)
    form.lunch_end = (l.lunch_end || '13:00').slice(0, 5)
    form.blocked_dates = [...(l.blocked_dates || [])].sort()
  },
  { immediate: true },
)

function addBlockedDate() {
  if (!newBlockedDate.value) return
  if (!form.blocked_dates.includes(newBlockedDate.value)) {
    form.blocked_dates = [...form.blocked_dates, newBlockedDate.value].sort()
  }
  newBlockedDate.value = ''
}

function removeBlockedDate(dateStr: string) {
  form.blocked_dates = form.blocked_dates.filter((d) => d !== dateStr)
}

function formatBrDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-')
  return d && m && y ? `${d}/${m}/${y}` : isoDate
}

function toggleDay(dayNum: number) {
  if (form.work_days.includes(dayNum)) {
    form.work_days = form.work_days.filter((d) => d !== dayNum)
  } else {
    form.work_days = [...form.work_days, dayNum].sort((a, b) => a - b)
  }
}

async function handleSave() {
  if (saving.value) return
  saving.value = true
  saveMsg.value = ''
  saveErr.value = ''

  try {
    const supabase = useSupabase()
    const { data, error } = await supabase
      .from('barbershop_barbers')
      .update({
        specialty: form.specialty.trim() || null,
        work_days: form.work_days,
        work_start: form.work_start,
        work_end: form.work_end,
        lunch_start: form.lunch_start || null,
        lunch_end: form.lunch_end || null,
        blocked_dates: form.blocked_dates,
      })
      .eq('id', props.link.id)
      .select('*')
      .single()

    if (error || !data) {
      saveErr.value = error?.message || 'Erro ao salvar sua escala.'
      return
    }

    saveMsg.value = 'Escala de trabalho e especialidade salvas!'
    emit('updated', data, 'Sua escala de trabalho foi atualizada!')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="panel-box">
    <div class="head">
      <h3><Clock :size="16" /> Meus Dias de Trabalho &amp; Horários</h3>
      <p>Os dias e horários ativos aqui definem quando os clientes conseguem agendar cortes com você.</p>
    </div>

    <form class="sched-form" @submit.prevent="handleSave">
      <div class="field">
        <span><Scissors :size="13" /> Especialidade exibida na vitrine da barbearia</span>
        <input v-model="form.specialty" type="text" placeholder="Ex.: Degradê, Navalha, Barba Clássica" />
      </div>

      <div class="field">
        <span>Dias da semana em que você atende</span>
        <div class="days-grid">
          <button
            v-for="d in dayOptions"
            :key="d.num"
            type="button"
            class="day-btn"
            :class="{ active: form.work_days.includes(d.num) }"
            :title="d.full"
            @click="toggleDay(d.num)"
          >
            {{ d.label }}
          </button>
        </div>
      </div>

      <div class="time-grid">
        <label class="field">
          <span>Início do expediente</span>
          <input v-model="form.work_start" type="time" required />
        </label>
        <label class="field">
          <span>Fim do expediente</span>
          <input v-model="form.work_end" type="time" required />
        </label>
        <label class="field">
          <span>Início do intervalo / almoço</span>
          <input v-model="form.lunch_start" type="time" />
        </label>
        <label class="field">
          <span>Fim do intervalo / almoço</span>
          <input v-model="form.lunch_end" type="time" />
        </label>
      </div>

      <div class="field">
        <span><CalendarOff :size="13" /> Datas específicas de folga / indisponíveis (feriados, folga extra, viagem)</span>
        <div class="date-add-row">
          <input v-model="newBlockedDate" type="date" />
          <button type="button" class="add-date-btn" @click="addBlockedDate">
            <Plus :size="14" /> Bloquear data
          </button>
        </div>
        <div v-if="form.blocked_dates.length > 0" class="blocked-chips">
          <span v-for="dt in form.blocked_dates" :key="dt" class="blocked-chip">
            {{ formatBrDate(dt) }}
            <button type="button" aria-label="Desbloquear data" @click="removeBlockedDate(dt)"><X :size="12" /></button>
          </span>
        </div>
      </div>

      <p v-if="saveErr" class="msg-err">{{ saveErr }}</p>
      <p v-if="saveMsg" class="msg-ok"><CheckCircle2 :size="14" /> {{ saveMsg }}</p>

      <div>
        <button type="submit" class="pill-primary sm" :disabled="saving">
          <Loader2 v-if="saving" :size="14" class="spin" />
          <Save v-else :size="14" />
          <span>{{ saving ? 'Salvando...' : 'Salvar Minha Escala' }}</span>
        </button>
      </div>
    </form>
  </section>
</template>

<style scoped>
.panel-box {
  padding: clamp(1rem, 3vw, 1.5rem);
  border-radius: 16px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.head h3 {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 1rem;
}

.head p {
  margin: 0.25rem 0 0;
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.sched-form {
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.field span {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.75rem;
  color: var(--ink-muted);
}

.field input {
  width: 100%;
  min-width: 0;
  padding: 0.74rem 0.9rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #050505;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.86rem;
  outline: none;
  color-scheme: dark;
}

.field input:focus {
  border-color: var(--gold);
}

.days-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0.35rem;
}

.day-btn {
  padding: 0.65rem 0.15rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #050505;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.18s ease;
}

@media (min-width: 520px) {
  .days-grid {
    gap: 0.5rem;
  }
  .day-btn {
    font-size: 0.82rem;
    padding: 0.72rem 0.35rem;
  }
}

.day-btn.active {
  border-color: var(--gold);
  background: rgba(212, 173, 85, 0.18);
  color: var(--gold-light);
}

.time-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem;
}

.date-add-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  align-items: center;
}

.date-add-row input {
  flex: 1;
  min-width: 170px;
}

.add-date-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.72rem 1rem;
  border-radius: 10px;
  border: 1px solid rgba(212, 173, 85, 0.48);
  background: rgba(212, 173, 85, 0.14);
  color: var(--gold-light);
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.blocked-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-top: 0.35rem;
}

.blocked-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.3rem 0.65rem;
  border-radius: 999px;
  background: rgba(243, 149, 149, 0.12);
  border: 1px solid rgba(243, 149, 149, 0.38);
  color: #f39595;
  font-size: 0.75rem;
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

.pill-primary.sm {
  padding: 0.6rem 1.15rem;
  font-size: 0.82rem;
}

.msg-err {
  margin: 0;
  padding: 0.72rem 0.9rem;
  border-radius: 9px;
  background: rgba(226, 114, 114, 0.12);
  border: 1px solid rgba(226, 114, 114, 0.4);
  color: #f6b0b0;
  font-size: 0.82rem;
}

.msg-ok {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  padding: 0.72rem 0.9rem;
  border-radius: 9px;
  background: rgba(82, 209, 152, 0.12);
  border: 1px solid rgba(82, 209, 152, 0.4);
  color: #8ceec0;
  font-size: 0.82rem;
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
