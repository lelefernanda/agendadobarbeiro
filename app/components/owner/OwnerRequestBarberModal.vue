<script setup lang="ts">
import { Check, CheckCircle2, Copy, Loader2, Plus, Send, Trash2, UserPlus, X } from 'lucide-vue-next'
import { reactive, ref, watch } from 'vue'
import { useAuth, type BarbershopRow } from '~/composables/useAuth'
import { useSupabase } from '~/composables/useSupabase'

interface BarberDraft {
  id: number
  name: string
  email: string
  phone: string
  specialty: string
}

const props = defineProps<{
  open: boolean
  shop: BarbershopRow
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'submitted', protocol: string): void
}>()

const { profile } = useAuth()

let nextId = 2
const drafts = ref<BarberDraft[]>([{ id: 1, name: '', email: '', phone: '', specialty: '' }])
const notes = ref('')
const sending = ref(false)
const errMsg = ref('')
const protocol = ref('')
const copied = ref(false)

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      drafts.value = [{ id: nextId++, name: '', email: '', phone: '', specialty: '' }]
      notes.value = ''
      errMsg.value = ''
      protocol.value = ''
      copied.value = false
    }
  },
)

function addRow() {
  drafts.value.push({ id: nextId++, name: '', email: '', phone: '', specialty: '' })
}

function removeRow(id: number) {
  if (drafts.value.length <= 1) {
    drafts.value[0] = { id: nextId++, name: '', email: '', phone: '', specialty: '' }
    return
  }
  drafts.value = drafts.value.filter((d) => d.id !== id)
}

function generateProtocol(): string {
  const code = Math.floor(1000 + Math.random() * 9000)
  return `ID-BAR-${code}`
}

async function handleSubmit() {
  if (sending.value || !profile.value) return
  errMsg.value = ''

  const validBarbers = drafts.value.filter((d) => d.name.trim().length > 0)
  if (validBarbers.length === 0) {
    errMsg.value = 'Informe ao menos o nome de 1 barbeiro.'
    return
  }

  for (const b of validBarbers) {
    if (!b.email.trim() && !b.phone.trim()) {
      errMsg.value = `Informe o e-mail ou WhatsApp do barbeiro "${b.name.trim()}".`
      return
    }
  }

  sending.value = true
  const code = generateProtocol()

  try {
    const supabase = useSupabase()
    const { error } = await supabase.from('access_requests').insert({
      protocol_code: code,
      request_type: 'add_barbers',
      barbershop_id: props.shop.id,
      owner_name: profile.value.full_name,
      barbershop_name: props.shop.name,
      address: `${props.shop.address} — ${props.shop.city}`,
      email: profile.value.email,
      phone: profile.value.phone || props.shop.phone_whatsapp,
      requested_barbers: validBarbers.map((b) => ({
        name: b.name.trim(),
        contact: b.email.trim() || b.phone.trim(),
        phone: b.phone.trim(),
        specialty: b.specialty.trim(),
      })),
      notes: notes.value.trim() || null,
      status: 'pending',
    })

    if (error) {
      errMsg.value = 'Não foi possível enviar a solicitação agora. Tente novamente em instantes.'
      return
    }

    protocol.value = code
    emit('submitted', code)
  } finally {
    sending.value = false
  }
}

async function copyProtocol() {
  if (!protocol.value || !navigator?.clipboard) return
  await navigator.clipboard.writeText(protocol.value)
  copied.value = true
  setTimeout(() => {
    copied.value = false
  }, 2000)
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="req-backdrop" role="dialog" aria-modal="true" @click.self="emit('close')">
      <div class="req-card">
        <div class="req-head">
          <div>
            <span class="code-tag">{{ shop.identification_code }} · {{ shop.city }}</span>
            <h3><UserPlus :size="16" /> Solicitar Acesso de Novos Barbeiros</h3>
            <p>Os profissionais solicitados serão vinculados diretamente à unidade <strong>{{ shop.name }}</strong>.</p>
          </div>
          <button type="button" class="close-btn" aria-label="Fechar" @click="emit('close')">
            <X :size="16" />
          </button>
        </div>

        <div class="req-body">
          <!-- Tela de confirmação -->
          <div v-if="protocol" class="done-box">
            <div class="done-ico"><CheckCircle2 :size="28" /></div>
            <h4>Solicitação enviada com sucesso!</h4>
            <p>
              Recebemos os dados da sua equipe. Assim que os acessos forem aprovados e liberados, enviaremos os logins e os
              barbeiros aparecerão automaticamente na lista desta unidade.
            </p>

            <div class="proto-box">
              <div>
                <span>Protocolo</span>
                <strong>{{ protocol }}</strong>
              </div>
              <button type="button" class="copy-btn" @click="copyProtocol">
                <Check v-if="copied" :size="13" />
                <Copy v-else :size="13" />
                <span>{{ copied ? 'Copiado!' : 'Copiar' }}</span>
              </button>
            </div>

            <button type="button" class="pill-primary sm" @click="emit('close')">Fechar</button>
          </div>

          <!-- Formulário -->
          <form v-else class="req-form" @submit.prevent="handleSubmit">
            <div class="rows-head">
              <strong>Barbeiros para liberar ({{ drafts.length }})</strong>
              <button type="button" class="add-btn" @click="addRow">
                <Plus :size="13" /> Adicionar outro barbeiro
              </button>
            </div>

            <div class="draft-list">
              <div v-for="(item, idx) in drafts" :key="item.id" class="draft-card">
                <div class="draft-top">
                  <span>Barbeiro #{{ idx + 1 }}</span>
                  <button type="button" class="del-btn" aria-label="Remover" @click="removeRow(item.id)">
                    <Trash2 :size="13" />
                  </button>
                </div>

                <div class="grid-2">
                  <label class="field">
                    <span>Nome completo *</span>
                    <input v-model="item.name" type="text" required placeholder="Ex.: Lucas Mendes" />
                  </label>
                  <label class="field">
                    <span>E-mail de acesso *</span>
                    <input v-model="item.email" type="email" required placeholder="barbeiro@email.com" />
                  </label>
                  <label class="field">
                    <span>WhatsApp (opcional)</span>
                    <input v-model="item.phone" type="tel" placeholder="(19) 99999-9999" />
                  </label>
                  <label class="field">
                    <span>Especialidade (opcional)</span>
                    <input v-model="item.specialty" type="text" placeholder="Ex.: Degradê e Navalha" />
                  </label>
                </div>
              </div>
            </div>

            <label class="field">
              <span>Observação (opcional)</span>
              <input v-model="notes" type="text" placeholder="Ex.: Horário de trabalho ou qualquer observação" />
            </label>

            <p v-if="errMsg" class="msg-err">{{ errMsg }}</p>

            <div class="actions">
              <button type="button" class="cancel-btn" @click="emit('close')">Cancelar</button>
              <button type="submit" class="pill-primary sm" :disabled="sending">
                <Loader2 v-if="sending" :size="14" class="spin" />
                <Send v-else :size="14" />
                <span>{{ sending ? 'Enviando...' : 'Enviar Solicitação' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.req-backdrop {
  position: fixed;
  inset: 0;
  z-index: 140;
  background: rgba(0, 0, 0, 0.82);
  backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.1rem;
}

.req-card {
  width: 100%;
  max-width: 600px;
  max-height: 86vh;
  display: flex;
  flex-direction: column;
  border-radius: 18px;
  background: #0c0c0c;
  border: 1px solid rgba(212, 173, 85, 0.45);
  box-shadow: 0 32px 92px rgba(0, 0, 0, 0.96);
  overflow: hidden;
}

.req-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1.2rem 1.35rem 1.05rem;
  background: #111111;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  flex-shrink: 0;
}

.code-tag {
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--gold-light);
}

.req-head h3 {
  margin: 0.2rem 0 0;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 1.04rem;
}

.req-head p {
  margin: 0.28rem 0 0;
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.req-head p strong {
  color: var(--ink);
}

.close-btn {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: var(--ink-muted);
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.req-body {
  padding: 1.25rem 1.35rem 1.45rem;
  overflow-y: auto;
}

.req-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.rows-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.rows-head strong {
  font-size: 0.86rem;
  color: var(--gold-light);
}

.add-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.32rem;
  padding: 0.4rem 0.76rem;
  border-radius: 999px;
  border: 1px solid rgba(212, 173, 85, 0.48);
  background: rgba(212, 173, 85, 0.12);
  color: var(--gold-light);
  font-family: inherit;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
}

.draft-list {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.draft-card {
  padding: 0.95rem;
  border-radius: 12px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.draft-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--gold-light);
}

.del-btn {
  width: 28px;
  height: 28px;
  border-radius: 7px;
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

.grid-2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.7rem;
}

@media (min-width: 540px) {
  .grid-2 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.field span {
  font-size: 0.72rem;
  color: var(--ink-muted);
}

.field input {
  width: 100%;
  min-width: 0;
  padding: 0.68rem 0.82rem;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #0c0c0c;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.84rem;
  outline: none;
}

.field input:focus {
  border-color: var(--gold);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.55rem;
}

.cancel-btn {
  padding: 0.54rem 0.95rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.pill-primary.sm {
  padding: 0.56rem 1.05rem;
  font-size: 0.8rem;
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

.done-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.85rem;
  padding: 0.75rem 0.25rem;
}

.done-ico {
  color: #5ee0a4;
}

.done-box h4 {
  margin: 0;
  font-size: 1.05rem;
}

.done-box p {
  margin: 0;
  font-size: 0.84rem;
  color: var(--ink-muted);
  line-height: 1.5;
  max-width: 460px;
}

.proto-box {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.85rem 1rem;
  border-radius: 12px;
  background: #050505;
  border: 1px dashed rgba(212, 173, 85, 0.45);
  text-align: left;
}

.proto-box span {
  display: block;
  font-size: 0.7rem;
  color: var(--ink-muted);
}

.proto-box strong {
  font-size: 1.15rem;
  color: var(--gold-light);
  letter-spacing: 0.06em;
}

.copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.42rem 0.78rem;
  border-radius: 999px;
  border: 1px solid rgba(212, 173, 85, 0.42);
  background: rgba(212, 173, 85, 0.12);
  color: var(--gold-light);
  font-family: inherit;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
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
