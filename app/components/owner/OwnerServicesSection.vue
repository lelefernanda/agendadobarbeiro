<script setup lang="ts">
import {
  Camera,
  Check,
  Clock,
  Edit3,
  Loader2,
  Plus,
  Power,
  Scissors,
  Sparkles,
  Trash2,
} from 'lucide-vue-next'
import { computed, reactive, ref } from 'vue'
import ImageCropModal from '~/components/shared/ImageCropModal.vue'
import { useActionDialog } from '~/composables/useActionDialog'
import { useSupabase } from '~/composables/useSupabase'
import type { Database } from '~/types/database.types'
import type { OptimizedImageResult } from '~/utils/optimizeImage'

type ServiceRow = Database['public']['Tables']['services']['Row']

interface ServicePreset {
  name: string
  description: string
  priceCents: number
  durationMinutes: number
}

const SERVICE_PRESETS: ServicePreset[] = [
  {
    name: 'Corte Degradê (Fade)',
    description: 'Degradê na navalha ou máquina com acabamento impecável.',
    priceCents: 4500,
    durationMinutes: 40,
  },
  {
    name: 'Corte Social / Clássico',
    description: 'Corte tradicional na tesoura e máquina com finalização.',
    priceCents: 4000,
    durationMinutes: 35,
  },
  {
    name: 'Barba Completa (Toalha Quente)',
    description: 'Modelagem na navalha com toalha quente e óleo hidratante.',
    priceCents: 3500,
    durationMinutes: 30,
  },
  {
    name: 'Combo Corte + Barba',
    description: 'Corte completo + barba modelada na navalha.',
    priceCents: 7500,
    durationMinutes: 60,
  },
  {
    name: 'Pezinho / Acabamento',
    description: 'Alinhamento do contorno na navalha e máquina de acabamento.',
    priceCents: 1500,
    durationMinutes: 15,
  },
  {
    name: 'Sobrancelha na Navalha',
    description: 'Limpeza e alinhamento natural das sobrancelhas.',
    priceCents: 1500,
    durationMinutes: 15,
  },
  {
    name: 'Corte Infantil',
    description: 'Corte cuidadoso para crianças com acabamento suave.',
    priceCents: 3500,
    durationMinutes: 30,
  },
  {
    name: 'Pigmentação / Camuflagem',
    description: 'Realce de contorno e preenchimento natural da barba ou cabelo.',
    priceCents: 3500,
    durationMinutes: 30,
  },
  {
    name: 'Hidratação Capilar',
    description: 'Tratamento revitalizante para brilho e maciez dos fios.',
    priceCents: 5000,
    durationMinutes: 35,
  },
  {
    name: 'Platinado / Nevou',
    description: 'Descoloração global com matização profissional.',
    priceCents: 14000,
    durationMinutes: 90,
  },
]

const props = defineProps<{
  barbershopId: string
  services: ServiceRow[]
}>()

const emit = defineEmits<{
  (e: 'changed', message: string): void
}>()

const showForm = ref(false)
const showPresets = ref(props.services.length === 0)
const editingId = ref<string | null>(null)
const saving = ref(false)
const addingPresetName = ref<string | null>(null)
const formError = ref('')

// Controle de foto (tanto no formulário quanto direto no card do serviço)
const formPhotoInput = ref<HTMLInputElement | null>(null)
const cardPhotoInput = ref<HTMLInputElement | null>(null)
const cropFile = ref<File | null>(null)
const cropTargetServiceId = ref<string | null>(null) // null = vai para o form atual; string = atualiza serviço existente direto
const uploadingPhoto = ref(false)

const form = reactive({
  name: '',
  description: '',
  priceReais: '',
  durationMinutes: 40,
  image_url: '' as string | null,
})

const existingNamesLower = computed(
  () => new Set(props.services.map((s) => s.name.trim().toLowerCase())),
)

function isPresetAdded(preset: ServicePreset): boolean {
  return existingNamesLower.value.has(preset.name.trim().toLowerCase())
}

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
  form.image_url = null
  formError.value = ''
  showForm.value = true
}

function openPresetInForm(preset: ServicePreset) {
  editingId.value = null
  form.name = preset.name
  form.description = preset.description
  form.priceReais = (preset.priceCents / 100).toFixed(2).replace('.', ',')
  form.durationMinutes = preset.durationMinutes
  form.image_url = null
  formError.value = ''
  showForm.value = true
}

function openEdit(srv: ServiceRow) {
  editingId.value = srv.id
  form.name = srv.name
  form.description = srv.description || ''
  form.priceReais = (srv.price_cents / 100).toFixed(2).replace('.', ',')
  form.durationMinutes = srv.duration_minutes
  form.image_url = srv.image_url || null
  formError.value = ''
  showForm.value = true
}

async function quickAddPreset(preset: ServicePreset) {
  if (addingPresetName.value || isPresetAdded(preset)) return
  addingPresetName.value = preset.name
  try {
    const supabase = useSupabase()
    const { error } = await supabase.from('services').insert({
      barbershop_id: props.barbershopId,
      name: preset.name,
      description: preset.description,
      price_cents: preset.priceCents,
      duration_minutes: preset.durationMinutes,
      active: true,
    })

    if (!error) {
      emit('changed', `"${preset.name}" adicionado! Você pode editar o valor ou colocar foto quando quiser.`)
    }
  } finally {
    addingPresetName.value = null
  }
}

function onFormPhotoPicked(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  cropTargetServiceId.value = null
  cropFile.value = file
}

function triggerCardPhotoUpload(serviceId: string) {
  cropTargetServiceId.value = serviceId
  cardPhotoInput.value?.click()
}

function onCardPhotoPicked(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) {
    cropTargetServiceId.value = null
    return
  }
  cropFile.value = file
}

async function handleCropConfirm(result: OptimizedImageResult) {
  const targetId = cropTargetServiceId.value
  cropFile.value = null
  cropTargetServiceId.value = null
  formError.value = ''
  uploadingPhoto.value = true

  try {
    const supabase = useSupabase()
    const filePath = `${props.barbershopId}/service-${targetId || Date.now()}.${result.ext}`

    const { error: upErr } = await supabase.storage
      .from('barbershops')
      .upload(filePath, result.blob, { upsert: true, contentType: result.contentType, cacheControl: '3600' })

    if (upErr) {
      formError.value = `Erro ao enviar foto: ${upErr.message}`
      return
    }

    const { data: pub } = supabase.storage.from('barbershops').getPublicUrl(filePath)
    const freshUrl = `${pub.publicUrl}?v=${Date.now()}`

    if (targetId) {
      const { error: dbErr } = await supabase
        .from('services')
        .update({ image_url: freshUrl })
        .eq('id', targetId)

      if (!dbErr) {
        emit('changed', 'Foto do serviço atualizada!')
      }
    } else {
      form.image_url = freshUrl
    }
  } finally {
    uploadingPhoto.value = false
  }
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
          image_url: form.image_url || null,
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
        image_url: form.image_url || null,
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

const { askConfirm, showAlert } = useActionDialog()

async function deleteService(srv: ServiceRow) {
  const ok = await askConfirm({
    title: 'Excluir Serviço',
    subtitle: srv.name,
    description: 'Tem certeza que deseja excluir este corte/serviço da sua tabela?',
    confirmLabel: 'Excluir Serviço',
    tone: 'danger',
  })
  if (!ok) return
  const supabase = useSupabase()
  const { error } = await supabase.from('services').delete().eq('id', srv.id)
  if (error) {
    await showAlert({
      title: 'Serviço vinculado ao histórico',
      description: 'Não foi possível excluir este serviço porque já existem agendamentos vinculados a ele. Você pode apenas pausá-lo.',
      tone: 'warn',
    })
    return
  }
  emit('changed', `Serviço "${srv.name}" excluído.`)
}
</script>

<template>
  <div class="services-root">
    <!-- Input oculto para trocar foto direto no card -->
    <input
      ref="cardPhotoInput"
      type="file"
      accept="image/jpeg,image/png,image/webp,image/gif"
      class="sr-only"
      @change="onCardPhotoPicked"
    />

    <section class="panel-box">
      <div class="toolbar">
        <div>
          <h2><Scissors :size="16" /> Cortes &amp; Serviços ({{ services.length }})</h2>
          <p class="sub-hint">Adicione fotos dos cortes para os clientes visualizarem na página de agendamento.</p>
        </div>
        <div class="toolbar-btns">
          <button type="button" class="act-btn gold" @click="showPresets = !showPresets">
            <Sparkles :size="14" />
            <span>{{ showPresets ? 'Ocultar Modelos Prontos' : 'Modelos Prontos' }}</span>
          </button>
          <button type="button" class="pill-primary sm" @click="openNew">
            <Plus :size="15" />
            <span>Novo Serviço</span>
          </button>
        </div>
      </div>

      <!-- Catálogo de Modelos Prontos (1 clique para adicionar) -->
      <div v-if="showPresets" class="presets-box">
        <div class="presets-head">
          <div>
            <h4><Sparkles :size="14" /> Modelos Prontos — clique para adicionar sem precisar digitar</h4>
            <p>Você pode adicionar direto com o valor sugerido (e editar depois) ou clicar em "Personalizar".</p>
          </div>
        </div>

        <div class="presets-grid">
          <div
            v-for="preset in SERVICE_PRESETS"
            :key="preset.name"
            class="preset-card"
            :class="{ added: isPresetAdded(preset) }"
          >
            <div class="preset-top">
              <strong>{{ preset.name }}</strong>
              <span class="preset-meta">{{ formatMoney(preset.priceCents) }} · {{ preset.durationMinutes }} min</span>
            </div>
            <p class="preset-desc">{{ preset.description }}</p>
            <div class="preset-actions">
              <button
                type="button"
                class="preset-add"
                :disabled="isPresetAdded(preset) || addingPresetName === preset.name"
                @click="quickAddPreset(preset)"
              >
                <Check v-if="isPresetAdded(preset)" :size="13" />
                <Loader2 v-else-if="addingPresetName === preset.name" :size="13" class="spin" />
                <Plus v-else :size="13" />
                <span>{{ isPresetAdded(preset) ? 'Adicionado' : 'Adicionar' }}</span>
              </button>
              <button
                v-if="!isPresetAdded(preset)"
                type="button"
                class="preset-edit"
                @click="openPresetInForm(preset)"
              >
                Personalizar
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Formulário de Novo / Editar Serviço com Foto -->
      <form v-if="showForm" class="inline-form" @submit.prevent="handleSave">
        <h4>{{ editingId ? 'Editar serviço' : 'Cadastrar corte ou serviço' }}</h4>

        <!-- Upload de Foto do Corte -->
        <div class="photo-row">
          <div class="photo-thumb">
            <img v-if="form.image_url" :src="form.image_url" alt="Foto do corte" />
            <Scissors v-else :size="22" class="placeholder-ico" />
          </div>
          <div class="photo-controls">
            <strong>Foto do corte ou serviço (opcional)</strong>
            <small>Mostre o resultado do corte para o cliente escolher com confiança.</small>
            <div class="row-actions">
              <input
                ref="formPhotoInput"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                class="sr-only"
                @change="onFormPhotoPicked"
              />
              <button type="button" class="act-btn gold" :disabled="uploadingPhoto" @click="formPhotoInput?.click()">
                <Loader2 v-if="uploadingPhoto" :size="13" class="spin" />
                <Camera v-else :size="13" />
                <span>{{ uploadingPhoto ? 'Enviando...' : form.image_url ? 'Trocar foto' : 'Adicionar foto' }}</span>
              </button>
              <button v-if="form.image_url" type="button" class="act-btn danger" @click="form.image_url = null">
                <Trash2 :size="13" /> Remover
              </button>
            </div>
          </div>
        </div>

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
          <button type="submit" class="pill-primary sm" :disabled="saving || uploadingPhoto">
            <Loader2 v-if="saving" :size="14" class="spin" />
            <span>{{ saving ? 'Salvando...' : editingId ? 'Salvar Alterações' : 'Cadastrar Serviço' }}</span>
          </button>
          <button type="button" class="act-btn" @click="showForm = false">Cancelar</button>
        </div>
      </form>

      <!-- Lista de Serviços Cadastrados -->
      <div v-if="services.length === 0" class="empty-state">
        Nenhum serviço cadastrado ainda. Use os <strong>Modelos Prontos</strong> acima para montar seu cardápio em segundos ou clique em <strong>Novo Serviço</strong>.
      </div>

      <div v-else class="srv-grid">
        <article v-for="srv in services" :key="srv.id" class="srv-card" :class="{ inactive: !srv.active }">
          <div class="srv-main-row">
            <button
              type="button"
              class="srv-thumb-btn"
              title="Adicionar ou trocar foto deste serviço"
              @click="triggerCardPhotoUpload(srv.id)"
            >
              <img v-if="srv.image_url" :src="srv.image_url" :alt="srv.name" />
              <div v-else class="srv-thumb-empty">
                <Camera :size="17" />
                <span>Foto</span>
              </div>
            </button>

            <div class="srv-info">
              <div class="srv-top">
                <h3>{{ srv.name }}</h3>
                <span class="status-pill" :class="srv.active ? 'active' : 'paused'">
                  {{ srv.active ? 'Ativo' : 'Pausado' }}
                </span>
              </div>
              <p v-if="srv.description" class="srv-desc">{{ srv.description }}</p>
              <div class="srv-meta">
                <strong class="srv-price">{{ formatMoney(srv.price_cents) }}</strong>
                <span class="srv-dur"><Clock :size="13" /> {{ srv.duration_minutes }} min</span>
              </div>
            </div>
          </div>

          <div class="row-actions">
            <button type="button" class="act-btn gold" @click="openEdit(srv)">
              <Edit3 :size="13" /> Editar
            </button>
            <button type="button" class="act-btn" @click="triggerCardPhotoUpload(srv.id)">
              <Camera :size="13" /> {{ srv.image_url ? 'Trocar foto' : 'Add foto' }}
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

    <!-- Modal interativo para enquadrar foto do corte/serviço -->
    <ImageCropModal
      :file="cropFile"
      shape="square"
      title="Enquadrar Foto do Corte / Serviço"
      :output-width="640"
      :output-height="640"
      @cancel="
        () => {
          cropFile = null
          cropTargetServiceId = null
        }
      "
      @confirm="handleCropConfirm"
    />
  </div>
</template>

<style scoped>
.services-root {
  display: flex;
  flex-direction: column;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
}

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

.toolbar-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}

.pill-primary.sm {
  padding: 0.56rem 1rem;
  font-size: 0.8rem;
}

/* Modelos Prontos */
.presets-box {
  padding: 1.1rem;
  border-radius: 13px;
  background: #050505;
  border: 1px solid rgba(212, 173, 85, 0.32);
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.presets-head h4 {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.88rem;
  color: var(--gold-light);
}

.presets-head p {
  margin: 0.22rem 0 0;
  font-size: 0.75rem;
  color: var(--ink-muted);
}

.presets-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.65rem;
}

@media (min-width: 680px) {
  .presets-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1120px) {
  .presets-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.preset-card {
  padding: 0.85rem 0.95rem;
  border-radius: 10px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.preset-card.added {
  border-color: rgba(82, 209, 152, 0.32);
  opacity: 0.78;
}

.preset-top {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

.preset-top strong {
  font-size: 0.85rem;
}

.preset-meta {
  font-size: 0.74rem;
  color: var(--gold-light);
  font-weight: 600;
}

.preset-desc {
  margin: 0;
  font-size: 0.74rem;
  color: var(--ink-muted);
  line-height: 1.4;
  flex: 1;
}

.preset-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-top: 0.2rem;
}

.preset-add {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.36rem 0.72rem;
  border-radius: 7px;
  border: 1px solid rgba(212, 173, 85, 0.5);
  background: rgba(212, 173, 85, 0.14);
  color: var(--gold-light);
  font-family: inherit;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
}

.preset-add:disabled {
  border-color: rgba(82, 209, 152, 0.4);
  background: rgba(82, 209, 152, 0.1);
  color: #5ee0a4;
  cursor: default;
}

.preset-edit {
  padding: 0.36rem 0.68rem;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
}

.preset-edit:hover {
  color: var(--ink);
  border-color: rgba(255, 255, 255, 0.28);
}

/* Formulário */
.inline-form {
  padding: 1.15rem;
  border-radius: 12px;
  background: #050505;
  border: 1px solid rgba(212, 173, 85, 0.4);
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.inline-form h4 {
  margin: 0;
  font-size: 0.9rem;
  color: var(--gold-light);
}

.photo-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
  padding: 0.85rem;
  border-radius: 10px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.photo-thumb {
  width: 76px;
  height: 76px;
  border-radius: 12px;
  overflow: hidden;
  background: #050505;
  border: 1px solid rgba(212, 173, 85, 0.4);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.photo-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.placeholder-ico {
  color: var(--ink-dim);
}

.photo-controls {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}

.photo-controls strong {
  font-size: 0.85rem;
}

.photo-controls small {
  font-size: 0.74rem;
  color: var(--ink-muted);
  margin-bottom: 0.25rem;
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

/* Grid de Serviços */
.srv-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.85rem;
}

@media (min-width: 780px) {
  .srv-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.srv-card {
  padding: 1.05rem;
  border-radius: 13px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.srv-card.inactive {
  opacity: 0.62;
}

.srv-main-row {
  display: flex;
  align-items: flex-start;
  gap: 0.9rem;
}

.srv-thumb-btn {
  width: 78px;
  height: 78px;
  border-radius: 12px;
  overflow: hidden;
  padding: 0;
  border: 1px dashed rgba(212, 173, 85, 0.42);
  background: #0c0c0c;
  cursor: pointer;
  flex-shrink: 0;
  display: grid;
  place-items: center;
}

.srv-thumb-btn img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.srv-thumb-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.2rem;
  color: var(--ink-muted);
  font-size: 0.68rem;
  font-weight: 600;
}

.srv-thumb-btn:hover .srv-thumb-empty {
  color: var(--gold-light);
}

.srv-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.srv-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.5rem;
}

.srv-top h3 {
  margin: 0;
  font-size: 0.95rem;
}

.srv-desc {
  margin: 0;
  font-size: 0.77rem;
  color: var(--ink-muted);
  line-height: 1.4;
}

.srv-meta {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  margin-top: 0.2rem;
}

.srv-price {
  font-size: 1rem;
  color: var(--gold-light);
}

.srv-dur {
  display: inline-flex;
  align-items: center;
  gap: 0.28rem;
  font-size: 0.76rem;
  color: var(--ink-muted);
}

.status-pill {
  padding: 0.18rem 0.56rem;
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
  padding: 1.75rem;
  text-align: center;
  color: var(--ink-muted);
  font-size: 0.84rem;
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
