<script setup lang="ts">
import {
  Camera,
  Check,
  CheckCircle2,
  Copy,
  ImagePlus,
  Loader2,
  Palette,
  Save,
  Trash2,
} from 'lucide-vue-next'
import { reactive, ref, watch } from 'vue'
import ImageCropModal from '~/components/shared/ImageCropModal.vue'
import { usePublicUrl } from '~/composables/usePublicUrl'
import { useSupabase } from '~/composables/useSupabase'
import type { Database } from '~/types/database.types'
import { optimizeImageForUpload, type OptimizedImageResult } from '~/utils/optimizeImage'

type BarbershopRow = Database['public']['Tables']['barbershops']['Row']

const props = defineProps<{
  shop: BarbershopRow
}>()

const emit = defineEmits<{
  (e: 'updated', shop: BarbershopRow, message: string): void
}>()

const { getBaseUrl } = usePublicUrl()

const logoInput = ref<HTMLInputElement | null>(null)
const coverInput = ref<HTMLInputElement | null>(null)
const galleryInput = ref<HTMLInputElement | null>(null)

const cropFile = ref<File | null>(null)
const cropKind = ref<'logo' | 'cover'>('logo')

const uploadingLogo = ref(false)
const uploadingCover = ref(false)
const uploadingGallery = ref(false)
const saving = ref(false)
const saveErr = ref('')
const saveMsg = ref('')
const copiedLink = ref(false)

const accentSwatches = ['#D4AD55', '#E2A04E', '#C98A5B', '#5EE0A4', '#E4E4E7', '#DC6B6B']

const form = reactive({
  name: '',
  tagline: '',
  address: '',
  city: '',
  phone_whatsapp: '',
  email: '',
  accent_color: '#D4AD55',
})

watch(
  () => props.shop,
  (s) => {
    form.name = s.name
    form.tagline = s.tagline || ''
    form.address = s.address
    form.city = s.city
    form.phone_whatsapp = s.phone_whatsapp
    form.email = s.email || ''
    form.accent_color = s.accent_color || '#D4AD55'
    saveErr.value = ''
    saveMsg.value = ''
  },
  { immediate: true },
)

async function uploadOptimizedMedia(optimized: OptimizedImageResult, kind: 'logo' | 'cover' | 'gallery') {
  saveErr.value = ''
  saveMsg.value = ''

  if (kind === 'logo') uploadingLogo.value = true
  else if (kind === 'cover') uploadingCover.value = true
  else uploadingGallery.value = true

  try {
    const supabase = useSupabase()
    const fileName = kind === 'gallery' ? `gallery-${Date.now()}.${optimized.ext}` : `${kind}.${optimized.ext}`
    const path = `${props.shop.id}/${fileName}`

    const { error: upErr } = await supabase.storage
      .from('barbershops')
      .upload(path, optimized.blob, { upsert: true, contentType: optimized.contentType, cacheControl: '3600' })

    if (upErr) {
      saveErr.value = `Erro no upload: ${upErr.message}`
      return
    }

    const { data: pub } = supabase.storage.from('barbershops').getPublicUrl(path)
    const freshUrl = `${pub.publicUrl}?v=${Date.now()}`

    const patch: Record<string, unknown> = {}
    if (kind === 'logo') patch.logo_url = freshUrl
    else if (kind === 'cover') patch.cover_url = freshUrl
    else patch.gallery_urls = [...(props.shop.gallery_urls || []), freshUrl]

    const { data: updated, error: dbErr } = await supabase
      .from('barbershops')
      .update(patch)
      .eq('id', props.shop.id)
      .select('*')
      .single()

    if (dbErr || !updated) {
      saveErr.value = dbErr?.message || 'Erro ao salvar imagem na barbearia.'
      return
    }

    const label = kind === 'logo' ? 'Logo atualizada!' : kind === 'cover' ? 'Foto de capa atualizada!' : 'Foto adicionada à galeria!'
    saveMsg.value = label
    emit('updated', updated, label)
  } catch (err: unknown) {
    saveErr.value = err instanceof Error ? err.message : 'Erro ao processar a imagem.'
  } finally {
    uploadingLogo.value = false
    uploadingCover.value = false
    uploadingGallery.value = false
  }
}

function onLogoPicked(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) {
    cropKind.value = 'logo'
    cropFile.value = file
  }
}

function onCoverPicked(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) {
    cropKind.value = 'cover'
    cropFile.value = file
  }
}

async function handleBrandCropConfirm(result: OptimizedImageResult) {
  const targetKind = cropKind.value
  cropFile.value = null
  await uploadOptimizedMedia(result, targetKind)
}

async function onGalleryPicked(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    uploadingGallery.value = true
    const optimized = await optimizeImageForUpload(file, { maxDimension: 1920, quality: 0.86 })
    await uploadOptimizedMedia(optimized, 'gallery')
  } catch (err: unknown) {
    saveErr.value = err instanceof Error ? err.message : 'Erro ao processar a foto.'
    uploadingGallery.value = false
  }
}

async function removeGalleryPhoto(url: string) {
  const next = (props.shop.gallery_urls || []).filter((u) => u !== url)
  const supabase = useSupabase()
  const { data: updated, error } = await supabase
    .from('barbershops')
    .update({ gallery_urls: next })
    .eq('id', props.shop.id)
    .select('*')
    .single()

  if (!error && updated) {
    emit('updated', updated, 'Foto removida da galeria.')
  }
}

async function handleSaveBranding() {
  if (saving.value) return
  saveErr.value = ''
  saveMsg.value = ''

  if (!form.name.trim() || !form.address.trim() || !form.city.trim() || !form.phone_whatsapp.trim()) {
    saveErr.value = 'Nome, cidade, endereço e WhatsApp são obrigatórios.'
    return
  }

  saving.value = true
  try {
    const supabase = useSupabase()
    const { data: updated, error } = await supabase
      .from('barbershops')
      .update({
        name: form.name.trim(),
        tagline: form.tagline.trim() || null,
        address: form.address.trim(),
        city: form.city.trim(),
        phone_whatsapp: form.phone_whatsapp.trim(),
        email: form.email.trim() || null,
        accent_color: form.accent_color || '#D4AD55',
      })
      .eq('id', props.shop.id)
      .select('*')
      .single()

    if (error || !updated) {
      saveErr.value = error?.message || 'Erro ao salvar identidade da barbearia.'
      return
    }

    saveMsg.value = 'Identidade e dados da unidade salvos!'
    emit('updated', updated, 'Identidade da barbearia atualizada!')
  } finally {
    saving.value = false
  }
}

async function copyPublicLink() {
  if (!navigator?.clipboard) return
  await navigator.clipboard.writeText(`${getBaseUrl()}/b/${props.shop.slug}`)
  copiedLink.value = true
  setTimeout(() => {
    copiedLink.value = false
  }, 2000)
}
</script>

<template>
  <div class="brand-root">
    <!-- Prévia da vitrine + uploads principais -->
    <section class="panel-box">
      <div class="card-head">
        <div>
          <h3><Palette :size="16" /> Aparência da Página Exclusiva dos Clientes</h3>
          <p>Personalize a capa, a logo e as fotos que aparecem em <code>/b/{{ shop.slug }}</code>.</p>
        </div>
        <button type="button" class="btn-gold" @click="copyPublicLink">
          <Check v-if="copiedLink" :size="14" />
          <Copy v-else :size="14" />
          <span>{{ copiedLink ? 'Link copiado!' : 'Copiar link da vitrine' }}</span>
        </button>
      </div>

      <!-- Preview Banner -->
      <div class="preview-banner" :style="{ '--shop-accent': form.accent_color }">
        <img v-if="shop.cover_url" :src="shop.cover_url" :alt="shop.name" class="cover-img" />
        <div v-else class="cover-fallback" />
        <div class="cover-scrim" />

        <div class="preview-content">
          <div class="logo-box">
            <img v-if="shop.logo_url" :src="shop.logo_url" :alt="shop.name" />
            <span v-else>{{ form.name.slice(0, 2).toUpperCase() }}</span>
          </div>
          <div class="preview-text">
            <strong>{{ form.name || shop.name }}</strong>
            <small>{{ form.tagline || `${form.city} · Agendamento online` }}</small>
          </div>
        </div>

        <div class="cover-actions">
          <input ref="logoInput" type="file" accept="image/jpeg,image/png,image/webp,image/gif" class="sr-only" @change="onLogoPicked" />
          <input ref="coverInput" type="file" accept="image/jpeg,image/png,image/webp,image/gif" class="sr-only" @change="onCoverPicked" />

          <button type="button" class="media-btn" :disabled="uploadingLogo" @click="logoInput?.click()">
            <Loader2 v-if="uploadingLogo" :size="13" class="spin" />
            <Camera v-else :size="13" />
            <span>{{ uploadingLogo ? 'Enviando...' : 'Trocar Logo' }}</span>
          </button>

          <button type="button" class="media-btn" :disabled="uploadingCover" @click="coverInput?.click()">
            <Loader2 v-if="uploadingCover" :size="13" class="spin" />
            <ImagePlus v-else :size="13" />
            <span>{{ uploadingCover ? 'Enviando...' : 'Trocar Foto de Capa' }}</span>
          </button>
        </div>
      </div>

      <!-- Formulário de Dados & Cor -->
      <form class="brand-form" @submit.prevent="handleSaveBranding">
        <div class="form-grid">
          <label class="field">
            <span>Nome da barbearia *</span>
            <input v-model="form.name" type="text" required />
          </label>

          <label class="field">
            <span>Frase / Slogan da marca</span>
            <input v-model="form.tagline" type="text" maxlength="90" placeholder="Ex.: Tradição, navalha quente e estilo clássico" />
          </label>

          <label class="field">
            <span>Cidade / Estado *</span>
            <input v-model="form.city" type="text" required />
          </label>

          <label class="field">
            <span>WhatsApp de agendamentos *</span>
            <input v-model="form.phone_whatsapp" type="tel" required />
          </label>

          <label class="field full">
            <span>Endereço completo *</span>
            <input v-model="form.address" type="text" required />
          </label>

          <label class="field">
            <span>E-mail comercial (opcional)</span>
            <input v-model="form.email" type="email" />
          </label>

          <div class="field">
            <span>Cor de destaque da página</span>
            <div class="swatch-row">
              <button
                v-for="hex in accentSwatches"
                :key="hex"
                type="button"
                class="swatch"
                :class="{ active: form.accent_color.toLowerCase() === hex.toLowerCase() }"
                :style="{ background: hex }"
                :aria-label="hex"
                @click="form.accent_color = hex"
              />
              <input v-model="form.accent_color" type="color" class="color-picker" aria-label="Escolher cor personalizada" />
            </div>
          </div>
        </div>

        <p v-if="saveErr" class="msg-err">{{ saveErr }}</p>
        <p v-if="saveMsg" class="msg-ok"><CheckCircle2 :size="14" /> {{ saveMsg }}</p>

        <div>
          <button type="submit" class="pill-primary sm" :disabled="saving">
            <Loader2 v-if="saving" :size="14" class="spin" />
            <Save v-else :size="14" />
            <span>{{ saving ? 'Salvando...' : 'Salvar Identidade da Barbearia' }}</span>
          </button>
        </div>
      </form>
    </section>

    <!-- Galeria de Fotos do Espaço -->
    <section class="panel-box">
      <div class="card-head">
        <div>
          <h3>Galeria da Barbearia ({{ shop.gallery_urls?.length || 0 }})</h3>
          <p>Mostre o ambiente, cadeiras e cortes para encantar seus clientes na página de agendamento.</p>
        </div>
        <div>
          <input ref="galleryInput" type="file" accept="image/jpeg,image/png,image/webp,image/gif" class="sr-only" @change="onGalleryPicked" />
          <button type="button" class="btn-gold" :disabled="uploadingGallery" @click="galleryInput?.click()">
            <Loader2 v-if="uploadingGallery" :size="14" class="spin" />
            <ImagePlus v-else :size="14" />
            <span>{{ uploadingGallery ? 'Enviando foto...' : 'Adicionar Foto' }}</span>
          </button>
        </div>
      </div>

      <div v-if="!shop.gallery_urls || shop.gallery_urls.length === 0" class="empty-box">
        Nenhuma foto na galeria ainda. Envie fotos do interior da barbearia e do trabalho da equipe (fotos grandes são otimizadas automaticamente).
      </div>

      <div v-else class="gallery-grid">
        <div v-for="url in shop.gallery_urls" :key="url" class="gal-item">
          <img :src="url" :alt="shop.name" />
          <button type="button" class="gal-del" aria-label="Remover foto" @click="removeGalleryPhoto(url)">
            <Trash2 :size="14" />
          </button>
        </div>
      </div>
    </section>

    <!-- Modal de enquadramento para Logo e Foto de Capa -->
    <ImageCropModal
      :file="cropFile"
      :shape="cropKind === 'logo' ? 'square' : 'wide'"
      :title="cropKind === 'logo' ? 'Enquadrar Logo da Barbearia' : 'Enquadrar Foto de Capa'"
      :output-width="cropKind === 'logo' ? 640 : 1600"
      :output-height="cropKind === 'logo' ? 640 : 900"
      @cancel="cropFile = null"
      @confirm="handleBrandCropConfirm"
    />
  </div>
</template>

<style scoped>
.brand-root {
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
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

.card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.card-head h3 {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 1rem;
}

.card-head p {
  margin: 0.25rem 0 0;
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.card-head code {
  color: var(--gold-light);
}

.preview-banner {
  position: relative;
  min-height: 195px;
  border-radius: 14px;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--shop-accent, #d4ad55) 45%, transparent);
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding: 1.15rem;
  gap: 0.9rem;
}

.cover-img,
.cover-fallback,
.cover-scrim {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.cover-img {
  object-fit: cover;
}

.cover-fallback {
  background: radial-gradient(circle at top right, color-mix(in srgb, var(--shop-accent, #d4ad55) 26%, #050505), #050505 70%);
}

.cover-scrim {
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.28) 0%, rgba(0, 0, 0, 0.88) 100%);
}

.preview-content {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 0.9rem;
}

.logo-box {
  width: 58px;
  height: 58px;
  border-radius: 14px;
  overflow: hidden;
  background: #0c0c0c;
  border: 2px solid var(--shop-accent, #d4ad55);
  display: grid;
  place-items: center;
  font-size: 1.1rem;
  font-weight: 800;
  color: var(--shop-accent, #d4ad55);
  flex-shrink: 0;
}

.logo-box img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.preview-text strong {
  display: block;
  font-size: 1.12rem;
}

.preview-text small {
  font-size: 0.8rem;
  color: var(--ink-muted);
}

.cover-actions {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.media-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.36rem;
  padding: 0.44rem 0.8rem;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(0, 0, 0, 0.72);
  color: var(--ink);
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
}

.media-btn:hover {
  border-color: var(--gold);
  color: var(--gold-light);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
}

.brand-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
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
  .field.full {
    grid-column: span 2;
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

.field input[type='text'],
.field input[type='tel'],
.field input[type='email'] {
  width: 100%;
  min-width: 0;
  padding: 0.72rem 0.88rem;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #050505;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.85rem;
  outline: none;
}

.field input:focus {
  border-color: var(--gold);
}

.swatch-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding-top: 0.25rem;
}

.swatch {
  width: 28px;
  height: 28px;
  border-radius: 999px;
  border: 2px solid transparent;
  cursor: pointer;
}

.swatch.active {
  border-color: #ffffff;
  transform: scale(1.1);
}

.color-picker {
  width: 32px;
  height: 30px;
  border: 0;
  background: transparent;
  cursor: pointer;
}

.btn-gold {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  padding: 0.46rem 0.86rem;
  border-radius: 9px;
  border: 1px solid rgba(212, 173, 85, 0.48);
  background: rgba(212, 173, 85, 0.12);
  color: var(--gold-light);
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.pill-primary.sm {
  padding: 0.6rem 1.15rem;
  font-size: 0.82rem;
}

.gallery-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

@media (min-width: 720px) {
  .gallery-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.gal-item {
  position: relative;
  aspect-ratio: 4 / 3;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.gal-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.gal-del {
  position: absolute;
  top: 0.45rem;
  right: 0.45rem;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid rgba(243, 149, 149, 0.5);
  background: rgba(0, 0, 0, 0.78);
  color: #f39595;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.empty-box {
  padding: 1.5rem;
  text-align: center;
  border-radius: 10px;
  background: #050505;
  border: 1px dashed rgba(255, 255, 255, 0.1);
  color: var(--ink-muted);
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
