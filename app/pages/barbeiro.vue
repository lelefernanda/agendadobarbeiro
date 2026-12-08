<script setup lang="ts">
import { Check, Lock, LogOut, MapPin, Scissors, Store } from 'lucide-vue-next'
import { onMounted, ref } from 'vue'
import { useAuth } from '~/composables/useAuth'
import { useSupabase } from '~/composables/useSupabase'

const { profile, barberAssignment, resolveSessionContext, signOut } = useAuth()

const authorized = ref(false)
const savingDays = ref(false)
const savedNotice = ref(false)

const dayOptions = [
  { num: 0, label: 'Dom' },
  { num: 1, label: 'Seg' },
  { num: 2, label: 'Ter' },
  { num: 3, label: 'Qua' },
  { num: 4, label: 'Qui' },
  { num: 5, label: 'Sex' },
  { num: 6, label: 'Sáb' },
]

onMounted(async () => {
  const res = await resolveSessionContext()
  if (!res.ok || res.destination !== '/barbeiro') {
    await navigateTo('/login', { replace: true })
    return
  }
  authorized.value = true
})

async function toggleWorkDay(dayNum: number) {
  if (!barberAssignment.value || savingDays.value) return
  savingDays.value = true
  savedNotice.value = false

  const current = barberAssignment.value.link.work_days ?? []
  const next = current.includes(dayNum)
    ? current.filter((d) => d !== dayNum)
    : [...current, dayNum].sort((a, b) => a - b)

  const supabase = useSupabase()
  const { error } = await supabase
    .from('barbershop_barbers')
    .update({ work_days: next })
    .eq('id', barberAssignment.value.link.id)

  if (!error) {
    barberAssignment.value.link.work_days = next
    savedNotice.value = true
    setTimeout(() => {
      savedNotice.value = false
    }, 1800)
  }
  savingDays.value = false
}
</script>

<template>
  <div v-if="authorized && profile && barberAssignment" class="panel-page">
    <header class="panel-header">
      <div class="container-page header-row">
        <div class="profile-box">
          <img
            v-if="profile.avatar_url"
            :src="profile.avatar_url"
            :alt="profile.full_name"
            class="avatar-photo"
          />
          <span v-else class="avatar-fallback">{{ profile.full_name.slice(0, 2).toUpperCase() }}</span>
          <div>
            <strong>{{ profile.full_name }}</strong>
            <small>Barbeiro · {{ profile.identification_code }}</small>
          </div>
        </div>

        <div class="header-right">
          <span class="private-pill"><Lock :size="12" /> Agenda Privada</span>
          <button type="button" class="out-btn" @click="signOut">
            <LogOut :size="15" />
            <span>Sair</span>
          </button>
        </div>
      </div>
    </header>

    <main class="container-page panel-body">
      <section class="shop-card">
        <span class="kicker"><Store :size="13" /> Barbearia Vinculada</span>
        <h1>{{ barberAssignment.shop.name }}</h1>
        <p><MapPin :size="14" /> {{ barberAssignment.shop.address }} — {{ barberAssignment.shop.city }}</p>
      </section>

      <section class="workdays-card">
        <div class="wd-head">
          <div>
            <h2><Scissors :size="16" /> Meus dias de trabalho</h2>
            <p>Clique nos dias para atualizar sua disponibilidade diretamente no banco de dados.</p>
          </div>
          <span v-if="savedNotice" class="saved-tag"><Check :size="13" /> Salvo</span>
        </div>

        <div class="days-grid">
          <button
            v-for="d in dayOptions"
            :key="d.num"
            type="button"
            class="day-btn"
            :class="{ active: barberAssignment.link.work_days.includes(d.num) }"
            :disabled="savingDays"
            @click="toggleWorkDay(d.num)"
          >
            {{ d.label }}
          </button>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.panel-page {
  min-height: 100vh;
  background: #060608;
  color: var(--ink);
}

.panel-header {
  border-bottom: 1px solid var(--line);
  background: #09090c;
  padding: 1rem 0;
}

.header-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.profile-box {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.avatar-photo,
.avatar-fallback {
  width: 42px;
  height: 42px;
  border-radius: 999px;
  border: 2px solid var(--gold);
  object-fit: cover;
}

.avatar-fallback {
  display: grid;
  place-items: center;
  background: rgba(212, 173, 85, 0.16);
  color: var(--gold-light);
  font-weight: 700;
  font-size: 0.85rem;
}

.profile-box strong {
  display: block;
  font-size: 0.94rem;
}

.profile-box small {
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.header-right {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.private-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.35rem 0.75rem;
  border-radius: 999px;
  border: 1px solid rgba(212, 173, 85, 0.35);
  background: rgba(212, 173, 85, 0.1);
  color: var(--gold-light);
  font-size: 0.74rem;
  font-weight: 600;
}

.out-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.5rem 0.9rem;
  border-radius: 999px;
  border: 1px solid var(--line-strong);
  background: transparent;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.8rem;
  cursor: pointer;
}

.panel-body {
  padding-top: 2rem;
  padding-bottom: 4rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.shop-card,
.workdays-card {
  padding: 1.5rem;
  border-radius: 16px;
  background: #0d0d11;
  border: 1px solid var(--line);
}

.shop-card {
  border-color: rgba(212, 173, 85, 0.3);
}

.kicker {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--gold);
}

.shop-card h1 {
  margin: 0.3rem 0;
  font-size: 1.5rem;
}

.shop-card p {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.86rem;
  color: var(--ink-muted);
}

.wd-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.1rem;
}

.wd-head h2 {
  margin: 0 0 0.25rem;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 1.05rem;
}

.wd-head p {
  margin: 0;
  font-size: 0.84rem;
  color: var(--ink-muted);
}

.saved-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.3rem 0.65rem;
  border-radius: 999px;
  background: rgba(82, 209, 152, 0.12);
  color: #5ee0a4;
  font-size: 0.76rem;
  font-weight: 600;
}

.days-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0.3rem;
}

.day-btn {
  padding: 0.6rem 0.15rem;
  border-radius: 9px;
  border: 1px solid var(--line-strong);
  background: #060608;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;
}

@media (min-width: 480px) {
  .days-grid {
    gap: 0.5rem;
  }
  .day-btn {
    padding: 0.7rem 0.35rem;
    font-size: 0.82rem;
  }
}

.day-btn.active {
  border-color: var(--gold);
  background: rgba(212, 173, 85, 0.18);
  color: var(--gold-light);
}
</style>
