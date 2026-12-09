<script setup lang="ts">
import {
  Loader2,
  Plus,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-vue-next'
import { computed, reactive, ref } from 'vue'
import { useActionDialog } from '~/composables/useActionDialog'
import { useAuth } from '~/composables/useAuth'
import { useSupabase } from '~/composables/useSupabase'
import type { Database } from '~/types/database.types'

type CashRow = Database['public']['Tables']['cash_transactions']['Row']

const props = defineProps<{
  barbershopId: string
  transactions: CashRow[]
}>()

const emit = defineEmits<{
  (e: 'changed', message: string): void
}>()

const { profile } = useAuth()

const period = ref<'today' | 'week' | 'month' | 'all'>('month')
const typeFilter = ref<'all' | 'income' | 'expense'>('all')
const search = ref('')
const showForm = ref(false)
const saving = ref(false)
const deletingId = ref<string | null>(null)
const formError = ref('')

const categoriesIncome = ['Corte / Serviço', 'Produtos', 'Pacote / Plano', 'Outros']
const categoriesExpense = ['Comissão', 'Aluguel', 'Energia / Água', 'Produtos / Insumos', 'Manutenção', 'Outros']

const form = reactive({
  type: 'income' as 'income' | 'expense',
  category: 'Corte / Serviço',
  description: '',
  amountReais: '',
  occurredAt: new Date().toISOString().slice(0, 16),
})

function switchType(type: 'income' | 'expense') {
  form.type = type
  form.category = type === 'income' ? 'Corte / Serviço' : 'Produtos / Insumos'
}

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

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return props.transactions.filter((t) => {
    if (!isInPeriod(t.occurred_at)) return false
    if (typeFilter.value !== 'all' && t.type !== typeFilter.value) return false
    if (!q) return true
    return t.description.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)
  })
})

const totals = computed(() => {
  const income = filtered.value.filter((t) => t.type === 'income').reduce((acc, t) => acc + t.amount_cents, 0)
  const expense = filtered.value.filter((t) => t.type === 'expense').reduce((acc, t) => acc + t.amount_cents, 0)
  return { income, expense, net: income - expense }
})

function parseAmountToCents(val: string): number {
  const normalized = val.replace(/[^\d.,]/g, '').replace(',', '.')
  const num = Number.parseFloat(normalized)
  if (!Number.isFinite(num) || num <= 0) return 0
  return Math.round(num * 100)
}

async function handleSave() {
  if (saving.value) return
  formError.value = ''

  const cents = parseAmountToCents(form.amountReais)
  if (cents <= 0) {
    formError.value = 'Informe um valor válido maior que zero (ex.: 55,00).'
    return
  }
  if (!form.description.trim()) {
    formError.value = 'Informe uma descrição para o lançamento.'
    return
  }

  saving.value = true
  try {
    const supabase = useSupabase()
    const { error } = await supabase.from('cash_transactions').insert({
      barbershop_id: props.barbershopId,
      type: form.type,
      category: form.category,
      description: form.description.trim(),
      amount_cents: cents,
      occurred_at: form.occurredAt ? new Date(form.occurredAt).toISOString() : new Date().toISOString(),
      created_by: profile.value?.id ?? null,
    })

    if (error) {
      formError.value = error.message
      return
    }

    form.description = ''
    form.amountReais = ''
    form.occurredAt = new Date().toISOString().slice(0, 16)
    showForm.value = false
    emit('changed', form.type === 'income' ? 'Entrada lançada no caixa!' : 'Saída lançada no caixa!')
  } finally {
    saving.value = false
  }
}

const { askConfirm } = useActionDialog()

async function handleDelete(id: string) {
  if (deletingId.value) return
  const ok = await askConfirm({
    title: 'Remover Lançamento do Caixa',
    description: 'Deseja excluir permanentemente este lançamento do fluxo de caixa?',
    confirmLabel: 'Remover Lançamento',
    tone: 'danger',
  })
  if (!ok) return
  deletingId.value = id
  try {
    const supabase = useSupabase()
    const { error } = await supabase.from('cash_transactions').delete().eq('id', id)
    if (!error) {
      emit('changed', 'Lançamento removido do caixa.')
    }
  } finally {
    deletingId.value = null
  }
}
</script>

<template>
  <div class="cash-root">
    <!-- Resumo do Caixa -->
    <section class="summary-grid">
      <div class="sum-card">
        <span><TrendingUp :size="14" class="ok" /> Entradas</span>
        <strong class="ok">{{ formatMoney(totals.income) }}</strong>
      </div>
      <div class="sum-card">
        <span><TrendingDown :size="14" class="danger" /> Saídas</span>
        <strong class="danger">{{ formatMoney(totals.expense) }}</strong>
      </div>
      <div class="sum-card highlight">
        <span><Wallet :size="14" class="gold" /> Saldo Líquido</span>
        <strong class="gold">{{ formatMoney(totals.net) }}</strong>
      </div>
    </section>

    <section class="panel-box">
      <div class="toolbar">
        <div class="search-wrap">
          <Search :size="15" />
          <input v-model="search" type="text" placeholder="Buscar por descrição ou categoria..." />
        </div>

        <div class="toolbar-right">
          <select v-model="period" class="select-input">
            <option value="today">Hoje</option>
            <option value="week">Últimos 7 dias</option>
            <option value="month">Este mês</option>
            <option value="all">Todo o período</option>
          </select>

          <select v-model="typeFilter" class="select-input">
            <option value="all">Entradas e Saídas</option>
            <option value="income">Somente Entradas</option>
            <option value="expense">Somente Saídas</option>
          </select>

          <button type="button" class="pill-primary sm" @click="showForm = !showForm">
            <Plus :size="15" />
            <span>Novo Lançamento</span>
          </button>
        </div>
      </div>

      <!-- Formulário de Novo Lançamento -->
      <form v-if="showForm" class="inline-form" @submit.prevent="handleSave">
        <div class="type-toggle">
          <button type="button" :class="{ active: form.type === 'income', ok: form.type === 'income' }" @click="switchType('income')">
            <TrendingUp :size="14" /> Entrada (Receita)
          </button>
          <button type="button" :class="{ active: form.type === 'expense', danger: form.type === 'expense' }" @click="switchType('expense')">
            <TrendingDown :size="14" /> Saída (Despesa)
          </button>
        </div>

        <div class="form-grid">
          <label class="field">
            <span>Descrição *</span>
            <input v-model="form.description" type="text" required placeholder="Ex.: Corte degradê + barba / Compra de pomadas" />
          </label>

          <label class="field">
            <span>Valor (R$) *</span>
            <input v-model="form.amountReais" type="text" inputmode="decimal" required placeholder="Ex.: 65,00" />
          </label>

          <label class="field">
            <span>Categoria</span>
            <select v-model="form.category">
              <option
                v-for="cat in form.type === 'income' ? categoriesIncome : categoriesExpense"
                :key="cat"
                :value="cat"
              >
                {{ cat }}
              </option>
            </select>
          </label>

          <label class="field">
            <span>Data e hora</span>
            <input v-model="form.occurredAt" type="datetime-local" />
          </label>
        </div>

        <p v-if="formError" class="msg-err">{{ formError }}</p>

        <div class="row-actions">
          <button type="submit" class="pill-primary sm" :disabled="saving">
            <Loader2 v-if="saving" :size="14" class="spin" />
            <span>{{ saving ? 'Salvando...' : 'Registrar no Caixa' }}</span>
          </button>
          <button type="button" class="act-btn" @click="showForm = false">Cancelar</button>
        </div>
      </form>

      <!-- Lista de Lançamentos -->
      <div v-if="filtered.length === 0" class="empty-state">
        Nenhum lançamento encontrado neste período. Clique em "Novo Lançamento" para registrar entradas ou saídas.
      </div>

      <div v-else class="tx-list">
        <article v-for="tx in filtered" :key="tx.id" class="tx-row">
          <div class="tx-left">
            <span class="tx-ico" :class="tx.type">
              <TrendingUp v-if="tx.type === 'income'" :size="15" />
              <TrendingDown v-else :size="15" />
            </span>
            <div class="tx-meta">
              <strong>{{ tx.description }}</strong>
              <small>{{ tx.category }} · {{ formatDateTime(tx.occurred_at) }}</small>
            </div>
          </div>

          <div class="tx-right">
            <strong :class="tx.type === 'income' ? 'ok' : 'danger'">
              {{ tx.type === 'income' ? '+' : '-' }} {{ formatMoney(tx.amount_cents) }}
            </strong>
            <button
              type="button"
              class="del-btn"
              :disabled="deletingId === tx.id"
              aria-label="Remover lançamento"
              @click="handleDelete(tx.id)"
            >
              <Trash2 :size="14" />
            </button>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<style scoped>
.cash-root {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

@media (min-width: 640px) {
  .summary-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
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
  gap: 0.36rem;
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.sum-card strong {
  font-size: 1.3rem;
  font-weight: 800;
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
}

.inline-form {
  padding: 1.15rem;
  border-radius: 12px;
  background: #050505;
  border: 1px solid rgba(212, 173, 85, 0.38);
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.type-toggle {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
  max-width: 420px;
}

.type-toggle button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.6rem 0.8rem;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #0c0c0c;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.type-toggle button.active.ok {
  border-color: rgba(82, 209, 152, 0.5);
  background: rgba(82, 209, 152, 0.12);
  color: #5ee0a4;
}

.type-toggle button.active.danger {
  border-color: rgba(243, 149, 149, 0.5);
  background: rgba(243, 149, 149, 0.12);
  color: #f39595;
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

.field input,
.field select {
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

.field input:focus,
.field select:focus {
  border-color: var(--gold);
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
}

.act-btn {
  padding: 0.5rem 0.9rem;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.tx-list {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.tx-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.85rem 1rem;
  border-radius: 11px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.07);
}

.tx-left {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-width: 0;
}

.tx-ico {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.tx-ico.income {
  background: rgba(82, 209, 152, 0.12);
  color: #5ee0a4;
}

.tx-ico.expense {
  background: rgba(243, 149, 149, 0.12);
  color: #f39595;
}

.tx-meta {
  min-width: 0;
}

.tx-meta strong {
  display: block;
  font-size: 0.88rem;
}

.tx-meta small {
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.tx-right {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.tx-right strong {
  font-size: 0.94rem;
  white-space: nowrap;
}

.del-btn {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: transparent;
  color: var(--ink-muted);
  display: grid;
  place-items: center;
  cursor: pointer;
}

.del-btn:hover {
  border-color: rgba(243, 149, 149, 0.45);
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
