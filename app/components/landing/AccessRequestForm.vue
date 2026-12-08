<script setup lang="ts">
import { ArrowRight, Check, Copy, Loader2, MessageCircle, Plus, Trash2, Users } from 'lucide-vue-next'
import { computed, reactive, ref } from 'vue'
import { useI18n } from '~/composables/useI18n'
import { useSupabase } from '~/composables/useSupabase'

const props = withDefaults(
  defineProps<{
    flat?: boolean
  }>(),
  {
    flat: false,
  },
)

// WhatsApp comercial configurado
const SUPPORT_WHATSAPP_NUMBER = '5519982659293'

const { t } = useI18n()

interface BarberEntry {
  id: number
  name: string
  contact: string
}

let nextBarberId = 2

const form = reactive({
  name: '',
  barbershopName: '',
  cityAddress: '',
  email: '',
  phone: '',
  barbers: [{ id: 1, name: '', contact: '' }] as BarberEntry[],
})

const generatedId = ref('')
const submitted = ref(false)
const saving = ref(false)
const saveError = ref('')
const copied = ref(false)

function addBarberRow() {
  form.barbers.push({ id: nextBarberId++, name: '', contact: '' })
}

function removeBarberRow(id: number) {
  if (form.barbers.length <= 1) {
    form.barbers[0] = { id: form.barbers[0]?.id ?? 1, name: '', contact: '' }
    return
  }
  form.barbers = form.barbers.filter((b) => b.id !== id)
}

const filledBarbers = computed(() =>
  form.barbers.filter((b) => b.name.trim().length > 0 || b.contact.trim().length > 0),
)

function generateRequestId() {
  const randomCode = Math.floor(1000 + Math.random() * 9000)
  return `ID-BRB-${randomCode}`
}

async function handleSubmit() {
  if (!form.name.trim() || !form.phone.trim() || !form.email.trim() || saving.value) return

  saving.value = true
  saveError.value = ''
  const protocol = generateRequestId()

  try {
    const supabase = useSupabase()
    const { error } = await supabase.from('access_requests').insert({
      protocol_code: protocol,
      owner_name: form.name.trim(),
      barbershop_name: form.barbershopName.trim(),
      address: form.cityAddress.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      requested_barbers: filledBarbers.value.map((b) => ({
        name: b.name.trim(),
        contact: b.contact.trim(),
      })),
      status: 'pending',
    })

    if (error) {
      saveError.value = t.value.form.saveError
      return
    }

    generatedId.value = protocol
    submitted.value = true
  } catch {
    saveError.value = t.value.form.saveError
  } finally {
    saving.value = false
  }
}

function resetForm() {
  submitted.value = false
  generatedId.value = ''
}

const whatsappUrl = computed(() => {
  const f = t.value.form
  const lines = [
    f.waGreeting,
    `${f.waProtocol} ${generatedId.value || '-'}`,
    `${f.waName} ${form.name || '-'}`,
    `${f.waShop} ${form.barbershopName || '-'}`,
    `${f.waAddress} ${form.cityAddress || '-'}`,
    `${f.waEmail} ${form.email || '-'}`,
    `${f.waPhone} ${form.phone || '-'}`,
  ]

  if (filledBarbers.value.length > 0) {
    lines.push(f.waBarbersList)
    filledBarbers.value.forEach((b, idx) => {
      const contactPart = b.contact.trim() ? ` (${b.contact.trim()})` : ''
      lines.push(`  ${idx + 1}. ${b.name.trim() || '-'}${contactPart}`)
    })
  }

  return `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`
})

async function copyId() {
  if (!generatedId.value || !navigator?.clipboard) return
  await navigator.clipboard.writeText(generatedId.value)
  copied.value = true
  setTimeout(() => {
    copied.value = false
  }, 2000)
}
</script>

<template>
  <div class="request-panel" :class="{ 'is-flat': props.flat }">
    <form v-if="!submitted" class="form-grid" @submit.prevent="handleSubmit">
      <label class="field">
        <span>{{ t.form.nameLabel }}</span>
        <input v-model="form.name" type="text" required :placeholder="t.form.namePlaceholder" />
      </label>

      <label class="field">
        <span>{{ t.form.phoneLabel }}</span>
        <input v-model="form.phone" type="tel" required :placeholder="t.form.phonePlaceholder" />
      </label>

      <label class="field">
        <span>{{ t.form.shopNameLabel }}</span>
        <input v-model="form.barbershopName" type="text" required :placeholder="t.form.shopNamePlaceholder" />
      </label>

      <label class="field">
        <span>{{ t.form.emailLabel }}</span>
        <input v-model="form.email" type="email" required :placeholder="t.form.emailPlaceholder" />
      </label>

      <label class="field full-span">
        <span>{{ t.form.addressLabel }}</span>
        <input v-model="form.cityAddress" type="text" required :placeholder="t.form.addressPlaceholder" />
      </label>

      <!-- Cadastro dinâmico dos barbeiros da barbearia -->
      <div class="barbers-block full-span">
        <div class="barbers-head">
          <div>
            <strong class="barbers-title">
              <Users :size="15" />
              <span>{{ t.form.barbersSectionTitle }}</span>
            </strong>
            <p class="barbers-hint">{{ t.form.barbersSectionHint }}</p>
          </div>
          <button type="button" class="add-barber-btn" @click="addBarberRow">
            <Plus :size="14" />
            <span>{{ t.form.addBarberBtn }}</span>
          </button>
        </div>

        <div class="barber-rows">
          <div v-for="(barber, idx) in form.barbers" :key="barber.id" class="barber-input-row">
            <span class="barber-idx">{{ idx + 1 }}</span>
            <div class="barber-fields">
              <input
                v-model="barber.name"
                type="text"
                :placeholder="t.form.barberNamePlaceholder"
              />
              <input
                v-model="barber.contact"
                type="text"
                :placeholder="t.form.barberContactPlaceholder"
              />
            </div>
            <button
              type="button"
              class="remove-barber-btn"
              :aria-label="t.form.removeBarberLabel"
              @click="removeBarberRow(barber.id)"
            >
              <Trash2 :size="14" />
            </button>
          </div>
        </div>
      </div>

      <p v-if="saveError" class="error-banner full-span">{{ saveError }}</p>

      <div class="actions full-span">
        <button type="submit" class="pill-primary" :disabled="saving">
          <Loader2 v-if="saving" :size="15" class="spin" />
          <span>{{ saving ? t.form.savingBtn : t.form.submitBtn }}</span>
          <ArrowRight v-if="!saving" :size="15" />
        </button>
        <a
          :href="`https://wa.me/${SUPPORT_WHATSAPP_NUMBER}`"
          target="_blank"
          rel="noopener noreferrer"
          class="pill-ghost"
        >
          <MessageCircle :size="15" />
          <span>{{ t.form.whatsappDirectBtn }}</span>
        </a>
      </div>
    </form>

    <div v-else class="confirmed-box">
      <span class="confirmed-eyebrow">{{ t.form.confirmedEyebrow }}</span>
      <div class="id-row">
        <div>
          <span class="id-caption">{{ t.form.protocolLabel }}</span>
          <strong class="id-code">{{ generatedId }}</strong>
        </div>
        <button type="button" class="copy-btn" @click="copyId">
          <Check v-if="copied" :size="14" />
          <Copy v-else :size="14" />
          <span>{{ copied ? t.form.copiedBtn : t.form.copyBtn }}</span>
        </button>
      </div>

      <dl class="summary">
        <div>
          <dt>{{ t.form.summaryName }}</dt>
          <dd>{{ form.name }}</dd>
        </div>
        <div>
          <dt>{{ t.form.summaryShop }}</dt>
          <dd>{{ form.barbershopName }}</dd>
        </div>
        <div>
          <dt>{{ t.form.summaryAddress }}</dt>
          <dd>{{ form.cityAddress }}</dd>
        </div>
        <div>
          <dt>{{ t.form.summaryEmail }}</dt>
          <dd>{{ form.email }}</dd>
        </div>
        <div>
          <dt>{{ t.form.summaryPhone }}</dt>
          <dd>{{ form.phone }}</dd>
        </div>
        <div class="summary-barbers-row">
          <dt>{{ t.form.summaryBarbers }}</dt>
          <dd>
            <template v-if="filledBarbers.length > 0">
              <span v-for="(b, idx) in filledBarbers" :key="b.id" class="barber-summary-chip">
                {{ idx + 1 }}. {{ b.name }}{{ b.contact ? ` · ${b.contact}` : '' }}
              </span>
            </template>
            <span v-else class="muted-val">{{ t.form.noBarbersListed }}</span>
          </dd>
        </div>
      </dl>

      <div class="actions">
        <a :href="whatsappUrl" target="_blank" rel="noopener noreferrer" class="pill-primary">
          <MessageCircle :size="15" />
          <span>{{ t.form.sendWhatsappBtn }}</span>
        </a>
        <button type="button" class="pill-ghost" @click="resetForm">{{ t.form.newRequestBtn }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.request-panel {
  position: relative;
  min-width: 0;
  width: 100%;
  padding: clamp(1.35rem, 3vw, 2.25rem);
  border-radius: 18px;
  background: #13141a;
  border: 1px solid rgba(212, 173, 85, 0.34);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.65);
  overflow: hidden;
}

.request-panel::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(235, 203, 128, 0.7), transparent);
}

.request-panel.is-flat {
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  overflow: visible;
}

.request-panel.is-flat::before {
  display: none;
}

.form-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.15rem;
}

@media (min-width: 640px) {
  .form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .full-span {
    grid-column: span 2;
  }
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.field span {
  font-size: 0.74rem;
  font-weight: 500;
  color: var(--ink-muted);
}

.field input,
.barber-input-row input {
  width: 100%;
  padding: 0.78rem 0.92rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #0a0b0f;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.88rem;
  outline: none;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.field input::placeholder,
.barber-input-row input::placeholder {
  color: var(--ink-dim);
}

.field input:focus,
.barber-input-row input:focus {
  border-color: var(--gold);
}

.barbers-block {
  margin-top: 0.25rem;
  padding-top: 1.15rem;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
}

.barbers-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.barbers-title {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.84rem;
  color: var(--gold-light);
}

.barbers-hint {
  margin: 0.22rem 0 0;
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.add-barber-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.8rem;
  border-radius: 999px;
  border: 1px solid rgba(212, 173, 85, 0.45);
  background: rgba(212, 173, 85, 0.12);
  color: var(--gold-light);
  font-family: inherit;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.add-barber-btn:hover {
  background: rgba(212, 173, 85, 0.22);
}

.barber-rows {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.barber-input-row {
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr) 34px;
  gap: 0.5rem;
  align-items: center;
}

.barber-fields {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.45rem;
  min-width: 0;
}

@media (min-width: 600px) {
  .barber-fields {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
  }
}

.barber-idx {
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--gold);
  text-align: center;
}

.remove-barber-btn {
  width: 34px;
  height: 34px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: transparent;
  color: var(--ink-muted);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: color 0.2s ease, border-color 0.2s ease;
}

.remove-barber-btn:hover {
  color: #e27272;
  border-color: rgba(226, 114, 114, 0.45);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
  margin-top: 0.3rem;
}

@media (max-width: 480px) {
  .actions > * {
    width: 100%;
  }
}

.confirmed-box {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.confirmed-eyebrow {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: var(--gold);
}

.id-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.15rem;
  border-radius: 12px;
  background: rgba(4, 4, 6, 0.9);
  border: 1px dashed rgba(212, 173, 85, 0.45);
}

.id-caption {
  display: block;
  font-size: 0.72rem;
  color: var(--ink-muted);
  margin-bottom: 0.2rem;
}

.id-code {
  font-size: 1.35rem;
  letter-spacing: 0.06em;
  color: var(--gold-light);
}

.copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.5rem 0.85rem;
  border-radius: 999px;
  border: 1px solid rgba(212, 173, 85, 0.4);
  background: rgba(212, 173, 85, 0.1);
  color: var(--gold-light);
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.summary {
  margin: 0;
  display: grid;
  gap: 0.55rem;
  padding: 1rem 0;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  font-size: 0.85rem;
}

.summary div {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
}

.summary-barbers-row {
  flex-direction: column;
  gap: 0.45rem !important;
}

.summary dt {
  color: var(--ink-muted);
}

.summary dd {
  margin: 0;
  color: var(--ink);
  font-weight: 500;
  text-align: right;
}

.summary-barbers-row dd {
  text-align: left;
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.barber-summary-chip {
  padding: 0.25rem 0.6rem;
  border-radius: 999px;
  background: rgba(212, 173, 85, 0.12);
  border: 1px solid rgba(212, 173, 85, 0.3);
  font-size: 0.76rem;
  color: var(--gold-light);
}

.muted-val {
  color: var(--ink-muted);
  font-size: 0.8rem;
}

.error-banner {
  margin: 0;
  padding: 0.72rem 0.9rem;
  border-radius: 10px;
  background: rgba(226, 114, 114, 0.12);
  border: 1px solid rgba(226, 114, 114, 0.4);
  color: #f4a4a4;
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
