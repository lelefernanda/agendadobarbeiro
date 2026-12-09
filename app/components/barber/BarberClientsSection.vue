<script setup lang="ts">
import { CalendarPlus, MessageCircle, Search, UserCheck } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import type { Database } from '~/types/database.types'

type ClientRow = Database['public']['Tables']['clients']['Row']
type AppointmentRow = Database['public']['Tables']['appointments']['Row']

const props = defineProps<{
  clients: ClientRow[]
  appointments: AppointmentRow[]
}>()

const emit = defineEmits<{
  (e: 'bookClient', clientId: string): void
}>()

const search = ref('')

function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function waUrl(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  const withCountry = digits.startsWith('55') ? digits : `55${digits}`
  return `https://wa.me/${withCountry}`
}

const enrichedClients = computed(() => {
  const q = search.value.trim().toLowerCase()
  return props.clients
    .filter((c) => {
      if (!q) return true
      return (
        c.full_name.toLowerCase().includes(q) ||
        c.phone_whatsapp.toLowerCase().includes(q) ||
        (c.email?.toLowerCase().includes(q) ?? false)
      )
    })
    .map((c) => {
      const list = props.appointments
        .filter((a) => a.client_id === c.id)
        .sort((a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime())
      return {
        client: c,
        totalVisits: list.length,
        lastVisit: list[0]?.scheduled_at ?? null,
      }
    })
})
</script>

<template>
  <section class="panel-box">
    <div class="toolbar">
      <div class="search-wrap">
        <Search :size="15" />
        <input v-model="search" type="text" placeholder="Buscar entre os seus clientes por nome ou WhatsApp..." />
      </div>
      <span class="count-tag"><UserCheck :size="13" /> {{ clients.length }} cliente(s) seus</span>
    </div>

    <div v-if="enrichedClients.length === 0" class="empty-state">
      Nenhum cliente encontrado. Somente clientes que agendaram com você aparecem nesta lista privada.
    </div>

    <div v-else class="clients-list">
      <article v-for="item in enrichedClients" :key="item.client.id" class="client-row">
        <div class="cli-main">
          <strong>{{ item.client.full_name }}</strong>
          <small>{{ item.client.phone_whatsapp }}{{ item.client.email ? ` · ${item.client.email}` : '' }}</small>
          <span class="cli-stats">
            {{ item.totalVisits }} atendimento(s) com você
            <template v-if="item.lastVisit"> · Último em {{ formatDateShort(item.lastVisit) }}</template>
          </span>
          <p v-if="item.client.notes" class="cli-notes">Obs.: {{ item.client.notes }}</p>
        </div>

        <div class="cli-actions">
          <button type="button" class="act-btn gold" @click="emit('bookClient', item.client.id)">
            <CalendarPlus :size="13" /> Novo Horário
          </button>
          <a :href="waUrl(item.client.phone_whatsapp)" target="_blank" rel="noopener noreferrer" class="act-btn ok">
            <MessageCircle :size="13" /> WhatsApp
          </a>
        </div>
      </article>
    </div>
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
  gap: 1.1rem;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.search-wrap {
  flex: 1;
  min-width: 210px;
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
  font-size: 0.84rem;
  outline: none;
}

.count-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.38rem 0.78rem;
  border-radius: 999px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.1);
  font-size: 0.76rem;
  color: var(--gold-light);
  font-weight: 600;
}

.clients-list {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.client-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  padding: 1rem 1.1rem;
  border-radius: 12px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.cli-main {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.cli-main strong {
  font-size: 0.94rem;
}

.cli-main small {
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.cli-stats {
  font-size: 0.74rem;
  color: var(--gold-light);
}

.cli-notes {
  margin: 0.15rem 0 0;
  font-size: 0.76rem;
  color: var(--ink-dim);
}

.cli-actions {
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
  border-color: rgba(82, 209, 152, 0.42);
  color: #5ee0a4;
}

.empty-state {
  padding: 2rem;
  text-align: center;
  color: var(--ink-muted);
  font-size: 0.84rem;
  border: 1px dashed rgba(255, 255, 255, 0.1);
  border-radius: 12px;
}
</style>
