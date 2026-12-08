<script setup lang="ts">
import { Clock, Edit3, Loader2, Plus, Power, Scissors, Trash2 } from 'lucide-vue-next'
import { reactive, ref } from 'vue'
import { useSupabase } from '~/composables/useSupabase'
import type { Database } from '~/types/database.types'

type ServiceRow = Database['public']['Tables']['services']['Row']

const props = defineProps<{
  barbershopId: string
  services: ServiceRow[]
}>()

const emit = defineEmits<{
  (e: 'changed', message: string): void
}>()

const showForm = ref(false)
const editingId = ref<string | null>(null)
const saving = ref(false)
const formError = ref('')

const form = reactive({
  name: '',
  description: '',
  priceReais: '',
  durationMinutes: 40,
})

function formatMoney(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function parsePriceToCents(val: string): number {
  const normalized = val.replace(/[^\d.,]/g, '').replace(',', '.')
  const num = Number.parseFloat(normalized)
  if (!Number.isFinite(num) || num < 0) return -1
  return Math.round(num * 100)
}

function openNew() {
  editingId.value = null
  form.name = ''
  form.description = ''
  form.priceReais = ''
  form.durationMinutes = 40
  formError.value = ''
  showForm.value = true
}

function openEdit(srv: ServiceRow) {
  editingId.value = srv.id
  form.name = srv.name
  form.description = srv.description || ''
  form.priceReais = (srv.price_cents / 100).toFixed(2).replace('.', ',')
  form.durationMinutes = srv.duration_minutes
  formError.value = ''
  showForm.value = true
}

async function handleSave() {
  if (saving.value) return
  formError.value = ''

  const cents = parsePriceToCents(form.priceReais)
  if (cents < 0) {
    formError.value = 'Informe um preço válido (ex.: 45,00).'
    return
  }
  if (!form.name.trim()) {
    formError.value = 'Informe o nome do corte ou serviço.'
    return
  }
  if (!form.durationMinutes || form.durationMinutes < 5) {
    formError.value = 'Informe a duração em minutos (mínimo 5).'
    return
  }

  saving.value = true
  try {
    const supabase = useSupabase()
    if (editingId.value) {
      const { error } = await supabase
        .from('services')
        .update({
          name: form.name.trim(),
          description: form.description.trim() || null,
          price_cents: cents,
          duration_minutes: Math.round(form.durationMinutes),
        })
        .eq('id', editingId.value)

      if (error) {
        formError.value = error.message
        return
      }
      showForm.value = false
      editingId.value = null
      emit('changed', 'Serviço atualizado com sucesso!')
    } else {
      const { error } = await supabase.from('services').insert({
        barbershop_id: props.barbershopId,
        name: form.name.trim(),
        description: form.description.trim() || null,
        price_cents: cents,
        duration_minutes: Math.round(form.durationMinutes),
        active: true,
      })

      if (error) {
        formError.value = error.message
        return
      }
      showForm.value = false
      emit('changed', 'Novo serviço cadastrado!')
    }
  } finally {
    saving.value = false
  }
}

async function toggleActive(srv: ServiceRow) {
  const supabase = useSupabase()
  const next = !srv.active
  const { error } = await supabase.from('services').update({ active: next }).eq('id', srv.id)
  if (!error) {
    emit('changed', next ? `${srv.name} ativado na vitrine.` : `${srv.name} pausado.`)
  }
}

async function deleteService(srv: ServiceRow) {
  if (!window.confirm(`Excluir o serviço "${srv.name}"?`)) return
  const supabase = useSupabase()
  const { error } = await supabase.from('services').delete().eq('id', srv.id)
  if (error) {
    window.alert('Não foi possível excluir este serviço (ele pode ter agendamentos vinculados). Você pode apenas pausá-lo.')
    return
  }
  emit('changed', `Serviço "${srv.name}" excluído.`)
}
</script>

<template>
  <section class="panel-box">
    <div class="toolbar">
      <div>
        <h2><Scissors :size="16" /> Cortes &amp; Serviços ({{ services.length }})</h2>
        <p class="sub-hint">Os serviços ativos aparecem automaticamente na página exclusiva da sua barbearia.</p>
      </div>
      <button type="button" class="pill-primary sm" @click="openNew">
        <Plus :size="15" />
        <span>Novo Serviço</span>
      </button>
    </div>

    <form v-if="showForm" class="inline-form" @submit.prevent="handleSave">
      <h4>{{ editingId ? 'Editar serviço' : 'Cadastrar novo corte ou serviço' }}</h4>
      <div class="form-grid">
        <label class="field">
          <span>Nome do serviço *</span>
          <input v-model="form.name" type="text" required placeholder="Ex.: Corte Degradê + Navalha" />
        </label>
        <label class="field">
          <span>Preço (R$) *</span>
          <input v-model="form.priceReais" type="text" inputmode="decimal" required placeholder="Ex.: 50,00" />
        </label>
        <label class="field">
          <span>Duração (minutos) *</span>
          <input v-model.number="form.durationMinutes" type="number" min="5" max="300" required />
        </label>
        <label class="field">
          <span>Descrição curta (opcional)</span>
          <input v-model="form.description" type="text" placeholder="Ex.: Inclui acabamento com toalha quente" />
        </label>
      </div>

      <p v-if="formError" class="msg-err">{{ formError }}</p>

      <div class="row-actions">
        <button type="submit" class="pill-primary sm" :disabled="saving">
          <Loader2 v-if="saving" :size="14" class="spin" />
          <span>{{ saving ? 'Salvando...' : editingId ? 'Salvar Alterações' : 'Cadastrar Serviço' }}</span>
        </button>
        <button type="button" class="act-btn" @click="showForm = false">Cancelar</button>
      </div>
    </form>

    <div v-if="services.length === 0" class="empty-state">
      Nenhum serviço cadastrado ainda. Adicione os cortes e valores da barbearia para liberar a tabela aos seus clientes.
    </div>

    <div v-else class="srv-grid">
      <article v-for="srv in services" :key="srv.id" class="srv-card" :class="{ inactive: !srv.active }">
        <div class="srv-top">
          <div>
            <h3>{{ srv.name }}</h3>
            <p v-if="srv.description" class="srv-desc">{{ srv.description }}</p>
          </div>
          <span class="status-pill" :class="srv.active ? 'active' : 'paused'">
            {{ srv.active ? 'Ativo' : 'Pausado' }}
          </span>
        </div>

        <div class="srv-meta">
          <strong class="srv-price">{{ formatMoney(srv.price_cents) }}</strong>
          <span class="srv-dur"><Clock :size="13" /> {{ srv.duration_minutes }} min</span>
        </div>

        <div class="row-actions">
          <button type="button" class="act-btn gold" @click="openEdit(srv)">
            <Edit3 :size="13" /> Editar
          </button>
          <button type="button" class="act-btn" @click="toggleActive(srv)">
            <Power :size="13" /> {{ srv.active ? 'Pausar' : 'Ativar' }}
          </button>
          <button type="button" class="act-btn danger" @click="deleteService(srv)">
            <Trash2 :size="13" /> Excluir
          </button>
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
  gap: 1.15rem;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.85rem;
}

.toolbar h2 {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.48rem;
  font-size: 1.05rem;
}

.sub-hint {
  margin: 0.25rem 0 0;
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.pill-primary.sm {
  padding: 0.56rem 1rem;
  font-size: 0.8rem;
}

.inline-form {
  padding: 1.15rem;
  border-radius: 12px;
  background: #050505;
  border: 1px solid rgba(212, 173, 85, 0.4);
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
}

.inline-form h4 {
  margin: 0;
  font-size: 0.9rem;
  color: var(--gold-light);
}

.form-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.85rem;
}

@media (min-width: 640px) {
  .form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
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
  background: #0c0c0c;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.85rem;
  outline: none;
}

.field input:focus {
  border-color: var(--gold);
}

.srv-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.85rem;
}

@media (min-width: 720px) {
  .srv-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.srv-card {
  padding: 1.1rem;
  border-radius: 12px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.srv-card.inactive {
  opacity: 0.62;
}

.srv-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.6rem;
}

.srv-top h3 {
  margin: 0;
  font-size: 0.96rem;
}

.srv-desc {
  margin: 0.25rem 0 0;
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.srv-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.55rem 0.75rem;
  border-radius: 9px;
  background: #0c0c0c;
}

.srv-price {
  font-size: 1.05rem;
  color: var(--gold-light);
}

.srv-dur {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.status-pill {
  padding: 0.2rem 0.58rem;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 700;
  flex-shrink: 0;
}

.status-pill.active {
  color: #5ee0a4;
  background: rgba(82, 209, 152, 0.12);
  border: 1px solid rgba(82, 209, 152, 0.35);
}

.status-pill.paused {
  color: #f0c26b;
  background: rgba(240, 194, 107, 0.1);
  border: 1px solid rgba(240, 194, 107, 0.35);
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
  padding: 0.42rem 0.76rem;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.13);
  background: transparent;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
}

.act-btn.gold {
  border-color: rgba(212, 173, 85, 0.45);
  color: var(--gold-light);
}

.act-btn.danger {
  border-color: rgba(243, 149, 149, 0.38);
  color: #f39595;
}

.msg-err {
  margin: 0;
  padding: 0.7rem 0.9rem;
  border-radius: 9px;
  background: rgba(226, 114, 114, 0.12);
  border: 1px solid rgba(226, 114, 114, 0.4);
  color: #f6b0b0;
  font-size: 0.82rem;
}

.empty-state {
  padding: 2rem;
  text-align: center;
  color: var(--ink-muted);
  font-size: 0.86rem;
  border: 1px dashed rgba(255, 255, 255, 0.1);
  border-radius: 12px;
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
