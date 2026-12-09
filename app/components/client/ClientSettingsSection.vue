<script setup lang="ts">
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Save,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-vue-next'
import { computed, reactive, ref, watch } from 'vue'
import ImageCropModal from '~/components/shared/ImageCropModal.vue'
import { useSupabase } from '~/composables/useSupabase'
import type { OptimizedImageResult } from '~/utils/optimizeImage'

export interface ClientProfileData {
  id: string | null
  auth_user_id: string
  full_name: string
  phone_whatsapp: string
  email: string
  notes: string
  avatar_url: string | null
  provider: string
  providers: string[]
  created_at: string | null
}

const props = defineProps<{
  slug: string
  shopName: string
  sessionToken: string
  client: ClientProfileData
}>()

const emit = defineEmits<{
  (e: 'updated'): void
  (e: 'back'): void
  (e: 'signout'): void
}>()

const fileInputRef = ref<HTMLInputElement | null>(null)
const pendingCropFile = ref<File | null>(null)
const uploadingAvatar = ref(false)
const removingAvatar = ref(false)

// 1. Dados pessoais
const form = reactive({
  full_name: '',
  phone_whatsapp: '',
  notes: '',
})
const savingProfile = ref(false)
const profileMsg = ref('')
const profileErr = ref('')

// 2. Alterar E-mail
const newEmail = ref('')
const savingEmail = ref(false)
const emailMsg = ref('')
const emailErr = ref('')

// 3. Alterar / Criar Senha
const newPassword = ref('')
const confirmPassword = ref('')
const showPass = ref(false)
const savingPass = ref(false)
const passMsg = ref('')
const passErr = ref('')

watch(
  () => props.client,
  (c) => {
    if (!c) return
    form.full_name = c.full_name || ''
    form.phone_whatsapp = c.phone_whatsapp || ''
    form.notes = c.notes || ''
    if (!newEmail.value) newEmail.value = c.email || ''
  },
  { immediate: true },
)

const isGoogleUser = computed(
  () => props.client.provider === 'google' || props.client.providers?.includes('google'),
)

const memberSinceLabel = computed(() => {
  if (!props.client.created_at) return ''
  return new Date(props.client.created_at).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
})

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '')).toUpperCase() || 'C'
}

function triggerFilePicker() {
  fileInputRef.value?.click()
}

function handleFileSelected(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return

  profileErr.value = ''
  profileMsg.value = ''
  pendingCropFile.value = file
}

async function handleAvatarCropConfirm(optimized: OptimizedImageResult) {
  pendingCropFile.value = null
  profileErr.value = ''
  profileMsg.value = ''
  uploadingAvatar.value = true

  try {
    const supabase = useSupabase()
    const filePath = `${props.client.auth_user_id}/avatar.${optimized.ext}`

    const { error: uploadErr } = await supabase.storage
      .from('avatars')
      .upload(filePath, optimized.blob, {
        upsert: true,
        contentType: optimized.contentType,
        cacheControl: '3600',
      })

    if (uploadErr) {
      profileErr.value = `Não foi possível enviar a foto: ${uploadErr.message}`
      return
    }

    const { data: pub } = supabase.storage.from('avatars').getPublicUrl(filePath)
    const freshUrl = `${pub.publicUrl}?v=${Date.now()}`

    await $fetch('/api/public/client-profile', {
      method: 'POST',
      headers: { Authorization: `Bearer ${props.sessionToken}` },
      body: {
        slug: props.slug,
        avatar_url: freshUrl,
      },
    })

    profileMsg.value = 'Foto de perfil atualizada com sucesso!'
    emit('updated')
  } catch (err: unknown) {
    profileErr.value =
      (err as { data?: { statusMessage?: string }; message?: string })?.data?.statusMessage ||
      (err as { message?: string })?.message ||
      'Erro ao atualizar sua foto de perfil.'
  } finally {
    uploadingAvatar.value = false
  }
}

async function handleRemoveAvatar() {
  if (!props.client.avatar_url || removingAvatar.value) return
  removingAvatar.value = true
  profileErr.value = ''
  profileMsg.value = ''

  try {
    await $fetch('/api/public/client-profile', {
      method: 'POST',
      headers: { Authorization: `Bearer ${props.sessionToken}` },
      body: {
        slug: props.slug,
        remove_avatar: true,
      },
    })
    profileMsg.value = 'Foto removida do seu perfil.'
    emit('updated')
  } catch {
    profileErr.value = 'Não foi possível remover a foto agora.'
  } finally {
    removingAvatar.value = false
  }
}

async function handleSaveProfile() {
  if (savingProfile.value) return
  profileErr.value = ''
  profileMsg.value = ''

  if (form.full_name.trim().length < 2) {
    profileErr.value = 'Informe seu nome completo.'
    return
  }

  savingProfile.value = true
  try {
    await $fetch('/api/public/client-profile', {
      method: 'POST',
      headers: { Authorization: `Bearer ${props.sessionToken}` },
      body: {
        slug: props.slug,
        full_name: form.full_name.trim(),
        phone_whatsapp: form.phone_whatsapp.trim(),
        notes: form.notes.trim(),
      },
    })
    profileMsg.value = 'Seus dados pessoais foram salvos!'
    emit('updated')
  } catch (err: unknown) {
    profileErr.value =
      (err as { data?: { statusMessage?: string } })?.data?.statusMessage ||
      'Não foi possível salvar suas alterações.'
  } finally {
    savingProfile.value = false
  }
}

async function handleChangeEmail() {
  if (savingEmail.value) return
  emailErr.value = ''
  emailMsg.value = ''

  const target = newEmail.value.trim().toLowerCase()
  if (!target || !target.includes('@')) {
    emailErr.value = 'Digite um endereço de e-mail válido.'
    return
  }
  if (target === (props.client.email || '').trim().toLowerCase()) {
    emailErr.value = 'Esse já é o seu e-mail atual.'
    return
  }

  savingEmail.value = true
  try {
    const supabase = useSupabase()
    const redirectTo = import.meta.client ? `${window.location.origin}/b/${props.slug}` : undefined
    const { error } = await supabase.auth.updateUser({ email: target }, { emailRedirectTo: redirectTo })
    if (error) {
      emailErr.value = error.message || 'Não foi possível solicitar a troca de e-mail.'
      return
    }
    emailMsg.value =
      'Enviamos um link de confirmação para o novo e-mail! Abra sua caixa de entrada e confirme para concluir a troca.'
  } catch {
    emailErr.value = 'Erro ao solicitar alteração de e-mail.'
  } finally {
    savingEmail.value = false
  }
}

async function handleChangePassword() {
  if (savingPass.value) return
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
      passErr.value = error.message || 'Não foi possível atualizar a senha.'
      return
    }
    newPassword.value = ''
    confirmPassword.value = ''
    passMsg.value = isGoogleUser.value
      ? 'Senha cadastrada! Agora você pode entrar com Google ou com E-mail e Senha.'
      : 'Senha alterada com sucesso!'
  } catch {
    passErr.value = 'Erro ao atualizar a senha.'
  } finally {
    savingPass.value = false
  }
}
</script>

<template>
  <section class="settings-wrap">
    <div class="set-header">
      <div>
        <span class="kicker-pill"><User :size="12" /> Configurações da Conta</span>
        <h1>Meu Perfil &amp; Segurança</h1>
        <p class="muted-lead">
          Personalize sua foto, dados de contato, preferência de corte, e-mail e senha de acesso.
        </p>
      </div>
      <button type="button" class="btn-glass" @click="emit('back')">
        <ArrowLeft :size="14" />
        <span>Voltar para Meus Horários</span>
      </button>
    </div>

    <div class="settings-grid">
      <!-- COLUNA ESQUERDA: FOTO E DADOS PESSOAIS -->
      <article class="glass-card set-card">
        <div class="card-head">
          <div class="card-ico"><User :size="17" /></div>
          <div>
            <h2>Foto &amp; Dados Pessoais</h2>
            <p>Suas informações ficam salvas para agilizar os próximos agendamentos na {{ shopName }}.</p>
          </div>
        </div>

        <div class="avatar-row">
          <div class="avatar-circle">
            <img v-if="client.avatar_url" :src="client.avatar_url" :alt="client.full_name" />
            <span v-else>{{ initialsOf(client.full_name || 'C') }}</span>
            <div v-if="uploadingAvatar" class="avatar-busy">
              <Loader2 :size="20" class="spin" />
            </div>
          </div>

          <div class="avatar-actions">
            <strong>{{ client.full_name || 'Cliente' }}</strong>
            <small>{{ client.email }}</small>
            <div class="avatar-btns">
              <button type="button" class="btn-gold-outline" :disabled="uploadingAvatar" @click="triggerFilePicker">
                <Camera :size="14" />
                <span>{{ client.avatar_url ? 'Trocar foto' : 'Adicionar foto' }}</span>
              </button>
              <button
                v-if="client.avatar_url"
                type="button"
                class="btn-muted-ghost"
                :disabled="removingAvatar"
                @click="handleRemoveAvatar"
              >
                <Trash2 :size="13" />
                <span>Remover</span>
              </button>
            </div>
            <span class="hint-txt">Você pode ajustar e enquadrar a foto antes de salvar.</span>
          </div>

          <input
            ref="fileInputRef"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            class="sr-only"
            @change="handleFileSelected"
          />
        </div>

        <form class="set-form" @submit.prevent="handleSaveProfile">
          <div class="form-row-2">
            <label class="field">
              <span>Nome completo *</span>
              <input v-model="form.full_name" type="text" required placeholder="Ex.: Luis Silva" />
            </label>
            <label class="field">
              <span>WhatsApp</span>
              <input v-model="form.phone_whatsapp" type="tel" placeholder="(19) 99999-9999" />
            </label>
          </div>

          <label class="field">
            <span>Preferência padrão de corte (opcional)</span>
            <textarea
              v-model="form.notes"
              rows="2"
              maxlength="400"
              placeholder="Ex.: Degradê navalhado médio, barba desenhada, tesoura no topo..."
            />
            <small class="field-hint">
              Essa observação já vem preenchida automaticamente quando você fizer novos agendamentos.
            </small>
          </label>

          <p v-if="profileErr" class="msg err">{{ profileErr }}</p>
          <p v-if="profileMsg" class="msg ok"><CheckCircle2 :size="14" /> {{ profileMsg }}</p>

          <button type="submit" class="cta-gold" :disabled="savingProfile">
            <Loader2 v-if="savingProfile" :size="15" class="spin" />
            <Save v-else :size="15" />
            <span>{{ savingProfile ? 'Salvando...' : 'Salvar Dados Pessoais' }}</span>
          </button>
        </form>
      </article>

      <!-- COLUNA DIREITA: E-MAIL, SENHA E SESSÃO -->
      <div class="right-stack">
        <!-- ALTERAR E-MAIL -->
        <article class="glass-card set-card">
          <div class="card-head">
            <div class="card-ico"><Mail :size="17" /></div>
            <div>
              <h2>E-mail da Conta</h2>
              <p>Atualize o endereço de e-mail usado para entrar e receber confirmações.</p>
            </div>
          </div>

          <form class="set-form" @submit.prevent="handleChangeEmail">
            <label class="field">
              <span>Endereço de e-mail</span>
              <input v-model="newEmail" type="email" required autocomplete="email" placeholder="novo@email.com" />
            </label>

            <p v-if="emailErr" class="msg err">{{ emailErr }}</p>
            <p v-if="emailMsg" class="msg ok"><CheckCircle2 :size="14" /> {{ emailMsg }}</p>

            <button type="submit" class="btn-glass" :disabled="savingEmail">
              <Loader2 v-if="savingEmail" :size="14" class="spin" />
              <Mail v-else :size="14" />
              <span>{{ savingEmail ? 'Enviando confirmação...' : 'Alterar E-mail' }}</span>
            </button>
          </form>
        </article>

        <!-- ALTERAR / CRIAR SENHA -->
        <article class="glass-card set-card">
          <div class="card-head">
            <div class="card-ico"><KeyRound :size="17" /></div>
            <div>
              <h2>{{ isGoogleUser ? 'Criar ou Alterar Senha' : 'Alterar Senha' }}</h2>
              <p>
                {{
                  isGoogleUser
                    ? 'Você entrou com o Google. Se quiser, defina uma senha para também poder entrar com e-mail e senha.'
                    : 'Escolha uma senha segura com no mínimo 6 caracteres.'
                }}
              </p>
            </div>
          </div>

          <form class="set-form" @submit.prevent="handleChangePassword">
            <div class="form-row-2">
              <label class="field">
                <span>Nova senha</span>
                <div class="pass-wrap">
                  <input
                    v-model="newPassword"
                    :type="showPass ? 'text' : 'password'"
                    minlength="6"
                    required
                    autocomplete="new-password"
                    placeholder="Mín. 6 caracteres"
                  />
                  <button type="button" class="eye-btn" @click="showPass = !showPass">
                    <EyeOff v-if="showPass" :size="14" />
                    <Eye v-else :size="14" />
                  </button>
                </div>
              </label>

              <label class="field">
                <span>Confirmar senha</span>
                <input
                  v-model="confirmPassword"
                  :type="showPass ? 'text' : 'password'"
                  minlength="6"
                  required
                  autocomplete="new-password"
                  placeholder="Repita a senha"
                />
              </label>
            </div>

            <p v-if="passErr" class="msg err">{{ passErr }}</p>
            <p v-if="passMsg" class="msg ok"><CheckCircle2 :size="14" /> {{ passMsg }}</p>

            <button type="submit" class="btn-glass" :disabled="savingPass">
              <Loader2 v-if="savingPass" :size="14" class="spin" />
              <KeyRound v-else :size="14" />
              <span>{{ savingPass ? 'Atualizando senha...' : 'Salvar Nova Senha' }}</span>
            </button>
          </form>
        </article>

        <!-- INFORMAÇÕES DA CONTA & SAIR -->
        <article class="glass-card set-card session-card">
          <div class="session-meta">
            <ShieldCheck :size="16" class="brand-txt" />
            <div>
              <strong>
                Acesso via {{ isGoogleUser ? 'Conta Google' : 'E-mail e Senha' }}
              </strong>
              <small v-if="memberSinceLabel">Cliente desde {{ memberSinceLabel }}</small>
            </div>
          </div>

          <button type="button" class="btn-danger-ghost" @click="emit('signout')">
            <LogOut :size="14" />
            <span>Sair da conta</span>
          </button>
        </article>
      </div>
    </div>

    <!-- Modal interativo de recorte/enquadramento da foto de perfil -->
    <ImageCropModal
      :file="pendingCropFile"
      shape="circle"
      title="Enquadrar Foto de Perfil"
      @close="pendingCropFile = null"
      @confirm="handleAvatarCropConfirm"
    />
  </section>
</template>

<style scoped>
.settings-wrap {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.set-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
}

.set-header h1 {
  margin: 0.5rem 0 0;
  font-size: clamp(1.55rem, 3.2vw, 2.2rem);
  font-weight: 800;
  letter-spacing: -0.03em;
}

.muted-lead {
  margin: 0.35rem 0 0;
  color: var(--ink-muted);
  font-size: 0.9rem;
}

.kicker-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.32rem 0.78rem;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--brand) 38%, transparent);
  background: color-mix(in srgb, var(--brand) 10%, rgba(10, 10, 10, 0.8));
  color: var(--brand);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.brand-txt {
  color: var(--brand);
}

.glass-card {
  background: rgba(10, 10, 10, 0.78);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 22px;
}

.settings-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(0, 0.88fr);
  gap: 1.15rem;
  align-items: start;
}

.right-stack {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.set-card {
  padding: 1.45rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.card-head {
  display: flex;
  align-items: flex-start;
  gap: 0.8rem;
}

.card-ico {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--brand) 12%, #0c0c0c);
  border: 1px solid color-mix(in srgb, var(--brand) 30%, transparent);
  color: var(--brand);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.card-head h2 {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
}

.card-head p {
  margin: 0.22rem 0 0;
  font-size: 0.81rem;
  color: var(--ink-muted);
  line-height: 1.45;
}

/* Avatar */
.avatar-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1.1rem;
  padding: 1rem 1.1rem;
  border-radius: 16px;
  background: rgba(16, 16, 16, 0.75);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.avatar-circle {
  position: relative;
  width: 78px;
  height: 78px;
  border-radius: 999px;
  overflow: hidden;
  border: 2px solid color-mix(in srgb, var(--brand) 75%, transparent);
  background: color-mix(in srgb, var(--brand) 18%, #101010);
  color: var(--brand);
  display: grid;
  place-items: center;
  font-size: 1.4rem;
  font-weight: 800;
  flex-shrink: 0;
}

.avatar-circle img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-busy {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.72);
  display: grid;
  place-items: center;
  color: var(--brand);
}

.avatar-actions {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
  flex: 1;
}

.avatar-actions strong {
  font-size: 0.98rem;
}

.avatar-actions small {
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.avatar-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.35rem;
}

.hint-txt {
  font-size: 0.72rem;
  color: rgba(255, 255, 255, 0.44);
  margin-top: 0.15rem;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
}

/* Formulários */
.set-form {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.form-row-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.8rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.36rem;
}

.field span {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--ink-muted);
}

.field input,
.field textarea {
  width: 100%;
  padding: 0.74rem 0.88rem;
  border-radius: 13px;
  border: 1px solid rgba(255, 255, 255, 0.11);
  background: #070707;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.86rem;
  outline: none;
  resize: vertical;
}

.field input:focus,
.field textarea:focus {
  border-color: var(--brand);
}

.field-hint {
  font-size: 0.72rem;
  color: rgba(255, 255, 255, 0.44);
}

.pass-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.pass-wrap input {
  padding-right: 2.3rem;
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

.msg {
  margin: 0;
  padding: 0.68rem 0.88rem;
  border-radius: 12px;
  font-size: 0.81rem;
  display: flex;
  align-items: center;
  gap: 0.45rem;
  line-height: 1.45;
}

.msg.err {
  background: rgba(243, 149, 149, 0.1);
  border: 1px solid rgba(243, 149, 149, 0.28);
  color: #f39595;
}

.msg.ok {
  background: rgba(94, 224, 164, 0.1);
  border: 1px solid rgba(94, 224, 164, 0.3);
  color: #79ebb4;
}

/* Botões */
.cta-gold {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.78rem 1.3rem;
  border-radius: 999px;
  border: 0;
  background: linear-gradient(135deg, color-mix(in srgb, var(--brand) 95%, #fff 12%), var(--brand));
  color: #080808;
  font-family: inherit;
  font-size: 0.85rem;
  font-weight: 800;
  cursor: pointer;
}

.cta-gold:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn-gold-outline {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.48rem 0.88rem;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--brand) 52%, transparent);
  background: color-mix(in srgb, var(--brand) 12%, #0c0c0c);
  color: var(--brand);
  font-family: inherit;
  font-size: 0.77rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-muted-ghost {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.48rem 0.82rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.77rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-muted-ghost:hover {
  color: #f39595;
  border-color: rgba(243, 149, 149, 0.32);
}

.btn-glass {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.7rem 1.1rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(14, 14, 14, 0.78);
  color: #f4f1ea;
  font-family: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-glass:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--brand) 60%, transparent);
  color: var(--brand);
}

.btn-glass:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn-danger-ghost {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.62rem 1rem;
  border-radius: 999px;
  border: 1px solid rgba(243, 149, 149, 0.28);
  background: rgba(243, 149, 149, 0.08);
  color: #f39595;
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}

.session-card {
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.9rem;
  padding: 1.15rem 1.35rem;
}

.session-meta {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.session-meta strong {
  display: block;
  font-size: 0.86rem;
}

.session-meta small {
  display: block;
  font-size: 0.75rem;
  color: var(--ink-muted);
}

.spin {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 900px) {
  .settings-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .set-card {
    padding: 1.15rem;
  }

  .form-row-2 {
    grid-template-columns: 1fr;
  }

  .cta-gold,
  .btn-glass {
    width: 100%;
  }
}
</style>
