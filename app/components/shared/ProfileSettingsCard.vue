<script setup lang="ts">
import {
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Save,
  Trash2,
  User,
} from 'lucide-vue-next'
import { reactive, ref, watch } from 'vue'
import ImageCropModal from '~/components/shared/ImageCropModal.vue'
import { useAuth, type ProfileRow } from '~/composables/useAuth'
import { useSupabase } from '~/composables/useSupabase'
import type { OptimizedImageResult } from '~/utils/optimizeImage'

const props = withDefaults(
  defineProps<{
    allowSelfPasswordChange?: boolean
    bioPlaceholder?: string
  }>(),
  {
    allowSelfPasswordChange: false,
    bioPlaceholder: 'Ex.: Especialidade ou apresentação curta',
  },
)

const emit = defineEmits<{
  (e: 'updated', profile: ProfileRow): void
}>()

const { profile } = useAuth()

const fileInputRef = ref<HTMLInputElement | null>(null)
const pendingCropFile = ref<File | null>(null)
const uploadingAvatar = ref(false)
const removingAvatar = ref(false)
const savingProfile = ref(false)
const profileMsg = ref('')
const profileErr = ref('')

const form = reactive({
  full_name: '',
  phone: '',
  bio: '',
})

// Alteração da própria senha (habilitada apenas para Master)
const newPassword = ref('')
const confirmPassword = ref('')
const showPass = ref(false)
const savingPass = ref(false)
const passMsg = ref('')
const passErr = ref('')

watch(
  () => profile.value,
  (p) => {
    if (!p) return
    form.full_name = p.full_name || ''
    form.phone = p.phone || ''
    form.bio = p.bio || ''
  },
  { immediate: true },
)

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase() || 'U'
}

function roleLabel(role?: ProfileRow['role']): string {
  if (role === 'master') return 'Administradora Master'
  if (role === 'owner') return 'Proprietário(a)'
  return 'Barbeiro'
}

function triggerFilePicker() {
  fileInputRef.value?.click()
}

function handleAvatarSelected(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !profile.value) return

  profileErr.value = ''
  profileMsg.value = ''
  pendingCropFile.value = file
}

async function handleAvatarCropConfirm(optimized: OptimizedImageResult) {
  pendingCropFile.value = null
  if (!profile.value) return

  profileErr.value = ''
  profileMsg.value = ''
  uploadingAvatar.value = true
  try {
    const supabase = useSupabase()
    const filePath = `${profile.value.id}/avatar.${optimized.ext}`

    const { error: uploadErr } = await supabase.storage
      .from('avatars')
      .upload(filePath, optimized.blob, { upsert: true, contentType: optimized.contentType, cacheControl: '3600' })

    if (uploadErr) {
      profileErr.value = `Erro ao enviar foto: ${uploadErr.message}`
      return
    }

    const { data: pub } = supabase.storage.from('avatars').getPublicUrl(filePath)
    const freshUrl = `${pub.publicUrl}?v=${Date.now()}`

    const { data: updated, error: dbErr } = await supabase
      .from('profiles')
      .update({ avatar_url: freshUrl })
      .eq('id', profile.value.id)
      .select('*')
      .single()

    if (dbErr || !updated) {
      profileErr.value = dbErr?.message || 'Erro ao salvar foto no perfil.'
      return
    }

    profile.value = updated
    emit('updated', updated)
    profileMsg.value = 'Foto de perfil enquadrada e atualizada com sucesso!'
  } catch (err: unknown) {
    profileErr.value = err instanceof Error ? err.message : 'Erro ao processar a foto.'
  } finally {
    uploadingAvatar.value = false
  }
}

async function handleRemoveAvatar() {
  if (!profile.value?.avatar_url || removingAvatar.value) return
  removingAvatar.value = true
  profileErr.value = ''
  profileMsg.value = ''

  try {
    const supabase = useSupabase()
    const { data: updated, error } = await supabase
      .from('profiles')
      .update({ avatar_url: null })
      .eq('id', profile.value.id)
      .select('*')
      .single()

    if (error || !updated) {
      profileErr.value = error?.message || 'Erro ao remover foto.'
      return
    }

    profile.value = updated
    emit('updated', updated)
    profileMsg.value = 'Foto removida do perfil.'
  } finally {
    removingAvatar.value = false
  }
}

async function handleSaveProfile() {
  if (!profile.value || savingProfile.value) return
  if (!form.full_name.trim()) {
    profileErr.value = 'Informe o seu nome completo.'
    return
  }

  savingProfile.value = true
  profileErr.value = ''
  profileMsg.value = ''

  try {
    const supabase = useSupabase()
    const { data: updated, error } = await supabase
      .from('profiles')
      .update({
        full_name: form.full_name.trim(),
        phone: form.phone.trim() || null,
        bio: form.bio.trim() || null,
      })
      .eq('id', profile.value.id)
      .select('*')
      .single()

    if (error || !updated) {
      profileErr.value = error?.message || 'Erro ao salvar dados do perfil.'
      return
    }

    profile.value = updated
    emit('updated', updated)
    profileMsg.value = 'Dados do perfil salvos com sucesso!'
  } finally {
    savingProfile.value = false
  }
}

async function handleUpdateOwnPassword() {
  if (!props.allowSelfPasswordChange || savingPass.value) return
  passErr.value = ''
  passMsg.value = ''

  if (newPassword.value.length < 6) {
    passErr.value = 'A nova senha precisa ter no mínimo 6 caracteres.'
    return
  }
  if (newPassword.value !== confirmPassword.value) {
    passErr.value = 'As duas senhas não conferem.'
    return
  }

  savingPass.value = true
  try {
    const supabase = useSupabase()
    const { error } = await supabase.auth.updateUser({ password: newPassword.value })
    if (error) {
      passErr.value = error.message || 'Erro ao atualizar sua senha.'
      return
    }
    newPassword.value = ''
    confirmPassword.value = ''
    passMsg.value = 'Sua senha foi atualizada com sucesso!'
  } finally {
    savingPass.value = false
  }
}
</script>

<template>
  <div v-if="profile" class="profile-settings-stack">
    <!-- Card Principal: Foto + Dados Pessoais -->
    <section class="settings-card">
      <div class="card-header">
        <div>
          <h3><User :size="16" /> Meu Perfil</h3>
          <p>Atualize sua foto, nome de exibição, telefone e apresentação.</p>
        </div>
        <span class="id-badge">{{ profile.identification_code }}</span>
      </div>

      <!-- Avatar Upload -->
      <div class="avatar-row">
        <div class="avatar-preview">
          <img v-if="profile.avatar_url" :src="profile.avatar_url" :alt="profile.full_name" class="avatar-img" />
          <span v-else class="avatar-initials">{{ initialsOf(profile.full_name) }}</span>
          <div v-if="uploadingAvatar" class="avatar-loading">
            <Loader2 :size="18" class="spin" />
          </div>
        </div>

        <div class="avatar-controls">
          <strong>{{ profile.full_name }}</strong>
          <small>{{ roleLabel(profile.role) }} · {{ profile.email }}</small>
          <div class="avatar-btns">
            <input
              ref="fileInputRef"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              class="sr-only"
              @change="handleAvatarSelected"
            />
            <button type="button" class="btn-gold" :disabled="uploadingAvatar" @click="triggerFilePicker">
              <Camera :size="14" />
              <span>{{ uploadingAvatar ? 'Enviando foto...' : profile.avatar_url ? 'Trocar foto' : 'Adicionar foto' }}</span>
            </button>
            <button
              v-if="profile.avatar_url"
              type="button"
              class="btn-ghost danger"
              :disabled="removingAvatar"
              @click="handleRemoveAvatar"
            >
              <Trash2 :size="14" />
              <span>Remover</span>
            </button>
          </div>
          <span class="avatar-hint">JPG, PNG ou WebP (otimização automática de fotos grandes).</span>
        </div>
      </div>

      <form class="settings-form" @submit.prevent="handleSaveProfile">
        <div class="form-grid">
          <label class="field">
            <span>Nome completo *</span>
            <input v-model="form.full_name" type="text" required placeholder="Seu nome" />
          </label>

          <label class="field">
            <span>Telefone / WhatsApp</span>
            <input v-model="form.phone" type="tel" placeholder="(19) 99999-9999" />
          </label>

          <label class="field">
            <span>E-mail de acesso</span>
            <input :value="profile.email" type="email" disabled class="readonly-input" />
          </label>

          <label class="field">
            <span>Apresentação curta (opcional)</span>
            <input v-model="form.bio" type="text" maxlength="120" :placeholder="bioPlaceholder" />
          </label>
        </div>

        <p v-if="!allowSelfPasswordChange" class="info-note">
          Para alterar seu e-mail de login ou sua senha de acesso, solicite diretamente ao suporte da plataforma.
        </p>

        <p v-if="profileErr" class="msg-err">{{ profileErr }}</p>
        <p v-if="profileMsg" class="msg-ok"><CheckCircle2 :size="14" /> {{ profileMsg }}</p>

        <div class="form-footer">
          <button type="submit" class="pill-primary sm" :disabled="savingProfile">
            <Loader2 v-if="savingProfile" :size="14" class="spin" />
            <Save v-else :size="14" />
            <span>{{ savingProfile ? 'Salvando...' : 'Salvar Alterações do Perfil' }}</span>
          </button>
        </div>
      </form>
    </section>

    <!-- Card de Segurança: Alterar Própria Senha (somente Master) -->
    <section v-if="allowSelfPasswordChange" class="settings-card">
      <div class="card-header">
        <div>
          <h3><KeyRound :size="16" /> Segurança da Minha Conta</h3>
          <p>Altere a senha que você usa para entrar na Central Master.</p>
        </div>
      </div>

      <form class="settings-form" @submit.prevent="handleUpdateOwnPassword">
        <div class="form-grid">
          <label class="field">
            <span>Nova senha (mín. 6 caracteres)</span>
            <div class="pass-wrap">
              <input
                v-model="newPassword"
                :type="showPass ? 'text' : 'password'"
                minlength="6"
                required
                placeholder="Digite sua nova senha"
              />
              <button type="button" class="eye-btn" :aria-label="showPass ? 'Ocultar' : 'Mostrar'" @click="showPass = !showPass">
                <EyeOff v-if="showPass" :size="15" />
                <Eye v-else :size="15" />
              </button>
            </div>
          </label>

          <label class="field">
            <span>Confirmar nova senha</span>
            <input
              v-model="confirmPassword"
              :type="showPass ? 'text' : 'password'"
              minlength="6"
              required
              placeholder="Repita a nova senha"
            />
          </label>
        </div>

        <p v-if="passErr" class="msg-err">{{ passErr }}</p>
        <p v-if="passMsg" class="msg-ok"><CheckCircle2 :size="14" /> {{ passMsg }}</p>

        <div class="form-footer">
          <button type="submit" class="btn-gold lg" :disabled="savingPass">
            <Loader2 v-if="savingPass" :size="14" class="spin" />
            <KeyRound v-else :size="14" />
            <span>{{ savingPass ? 'Atualizando senha...' : 'Atualizar Minha Senha' }}</span>
          </button>
        </div>
      </form>
    </section>

    <!-- Modal interativo para arrastar, dar zoom e enquadrar a foto de perfil -->
    <ImageCropModal
      :file="pendingCropFile"
      shape="circle"
      title="Enquadrar Foto de Perfil"
      :output-width="640"
      :output-height="640"
      @cancel="pendingCropFile = null"
      @confirm="handleAvatarCropConfirm"
    />
  </div>
</template>

<style scoped>
.profile-settings-stack {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.settings-card {
  padding: clamp(1.1rem, 3vw, 1.5rem);
  border-radius: 16px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.card-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
}

.card-header h3 {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.48rem;
  font-size: 1rem;
  color: var(--ink);
}

.card-header p {
  margin: 0.25rem 0 0;
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.id-badge {
  padding: 0.26rem 0.68rem;
  border-radius: 999px;
  background: rgba(212, 173, 85, 0.12);
  border: 1px solid rgba(212, 173, 85, 0.35);
  color: var(--gold-light);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.06em;
}

.avatar-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.15rem;
  padding: 1rem 1.1rem;
  border-radius: 12px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.07);
}

.avatar-preview {
  position: relative;
  width: 82px;
  height: 82px;
  border-radius: 999px;
  overflow: hidden;
  border: 2px solid rgba(212, 173, 85, 0.55);
  background: #141414;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-initials {
  font-size: 1.35rem;
  font-weight: 800;
  color: var(--gold-light);
}

.avatar-loading {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.72);
  display: grid;
  place-items: center;
  color: var(--gold-light);
}

.avatar-controls {
  display: flex;
  flex-direction: column;
  gap: 0.28rem;
  min-width: 0;
}

.avatar-controls strong {
  font-size: 0.96rem;
}

.avatar-controls small {
  font-size: 0.78rem;
  color: var(--ink-muted);
  word-break: break-word;
}

.avatar-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.38rem;
}

.avatar-hint {
  font-size: 0.7rem;
  color: var(--ink-dim);
  margin-top: 0.15rem;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
}

.settings-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.form-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.9rem;
}

@media (min-width: 640px) {
  .form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.36rem;
  min-width: 0;
}

.field span {
  font-size: 0.74rem;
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
}

.field input:focus {
  border-color: var(--gold);
}

.readonly-input {
  opacity: 0.6;
  cursor: not-allowed;
}

.pass-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.pass-wrap input {
  padding-right: 2.6rem;
}

.eye-btn {
  position: absolute;
  right: 0.65rem;
  background: transparent;
  border: 0;
  color: var(--ink-muted);
  cursor: pointer;
  display: grid;
  place-items: center;
}

.info-note {
  margin: 0;
  font-size: 0.76rem;
  color: var(--ink-dim);
}

.btn-gold {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.46rem 0.88rem;
  border-radius: 9px;
  border: 1px solid rgba(212, 173, 85, 0.5);
  background: rgba(212, 173, 85, 0.14);
  color: var(--gold-light);
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-gold.lg {
  padding: 0.62rem 1.1rem;
  font-size: 0.82rem;
}

.btn-ghost {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  padding: 0.46rem 0.82rem;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-ghost.danger:hover {
  border-color: rgba(243, 149, 149, 0.45);
  color: #f39595;
}

.pill-primary.sm {
  padding: 0.6rem 1.15rem;
  font-size: 0.82rem;
}

.form-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
}

.msg-err {
  margin: 0;
  padding: 0.72rem 0.9rem;
  border-radius: 10px;
  background: rgba(226, 114, 114, 0.12);
  border: 1px solid rgba(226, 114, 114, 0.4);
  color: #f6b0b0;
  font-size: 0.82rem;
}

.msg-ok {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.72rem 0.9rem;
  border-radius: 10px;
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
