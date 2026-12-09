<script setup lang="ts">
import { Eye, EyeOff, Loader2, LogIn, UserPlus, X } from 'lucide-vue-next'
import { reactive, ref, watch } from 'vue'
import { useSupabase } from '~/composables/useSupabase'

const props = defineProps<{
  open: boolean
  slug: string
  shopName: string
  accentColor?: string
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'authenticated'): void
}>()

const mode = ref<'login' | 'register'>('register')
const showPass = ref(false)
const submitting = ref(false)
const googleLoading = ref(false)
const errMsg = ref('')

const form = reactive({
  full_name: '',
  phone_whatsapp: '',
  email: '',
  password: '',
})

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      errMsg.value = ''
    }
  },
)

async function handleGoogleLogin() {
  if (googleLoading.value) return
  errMsg.value = ''
  googleLoading.value = true
  try {
    const supabase = useSupabase()
    const redirectTo = import.meta.client ? `${window.location.origin}/b/${props.slug}` : undefined
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    })
    if (error) {
      errMsg.value = 'Login com Google ainda não está ativado. Use E-mail e Senha abaixo.'
      googleLoading.value = false
    }
  } catch {
    errMsg.value = 'Não foi possível iniciar o login com Google.'
    googleLoading.value = false
  }
}

async function handleSubmit() {
  if (submitting.value) return
  errMsg.value = ''
  submitting.value = true

  try {
    const supabase = useSupabase()

    if (mode.value === 'register') {
      await $fetch('/api/public/client-register', {
        method: 'POST',
        body: {
          slug: props.slug,
          full_name: form.full_name.trim(),
          phone_whatsapp: form.phone_whatsapp.trim(),
          email: form.email.trim().toLowerCase(),
          password: form.password,
        },
      })
    }

    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email: form.email.trim().toLowerCase(),
      password: form.password,
    })

    if (signInErr) {
      errMsg.value = 'E-mail ou senha incorretos.'
      return
    }

    emit('authenticated')
    emit('close')
  } catch (err: unknown) {
    errMsg.value =
      (err as { data?: { statusMessage?: string }; statusMessage?: string })?.data?.statusMessage ||
      (err as { statusMessage?: string })?.statusMessage ||
      'Não foi possível autenticar agora.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="auth-backdrop"
      :style="{ '--brand': accentColor || '#D4AD55' }"
      role="dialog"
      aria-modal="true"
      @click.self="emit('close')"
    >
      <div class="auth-card">
        <div class="auth-head">
          <div>
            <h3>{{ mode === 'register' ? 'Criar sua conta de cliente' : 'Entrar na sua conta' }}</h3>
            <p>{{ shopName }} · Acompanhe seus agendamentos e histórico de cortes.</p>
          </div>
          <button type="button" class="close-btn" aria-label="Fechar" @click="emit('close')">
            <X :size="16" />
          </button>
        </div>

        <div class="auth-body">
          <!-- Botão Google -->
          <button type="button" class="google-btn" :disabled="googleLoading" @click="handleGoogleLogin">
            <Loader2 v-if="googleLoading" :size="16" class="spin" />
            <svg v-else width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 5.04c1.94 0 3.68.67 5.05 1.98l3.77-3.77C18.54 1.14 15.56 0 12 0 7.31 0 3.25 2.69 1.27 6.61l4.4 3.41C6.72 7.08 9.15 5.04 12 5.04z"
              />
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.86-.08-1.69-.22-2.49H12v4.71h6.44c-.28 1.5-1.12 2.77-2.38 3.62l3.84 2.98c2.25-2.07 3.59-5.13 3.59-8.82z"
              />
              <path
                fill="#FBBC05"
                d="M5.67 14.02a7.2 7.2 0 0 1 0-4.04L1.27 6.57A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.27 5.43l4.4-3.41z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.96-1.07 7.95-2.91l-3.84-2.98c-1.07.72-2.44 1.15-4.11 1.15-2.85 0-5.28-1.93-6.15-4.53l-4.4 3.41C3.25 21.31 7.31 24 12 24z"
              />
            </svg>
            <span>{{ googleLoading ? 'Conectando...' : 'Continuar com Google' }}</span>
          </button>

          <div class="divider"><span>ou com e-mail e senha</span></div>

          <div class="mode-toggle">
            <button type="button" :class="{ active: mode === 'register' }" @click="mode = 'register'">
              <UserPlus :size="14" /> Criar conta
            </button>
            <button type="button" :class="{ active: mode === 'login' }" @click="mode = 'login'">
              <LogIn :size="14" /> Já tenho conta
            </button>
          </div>

          <form class="auth-form" @submit.prevent="handleSubmit">
            <template v-if="mode === 'register'">
              <label class="field">
                <span>Nome completo *</span>
                <input v-model="form.full_name" type="text" required placeholder="Ex.: Rafael Oliveira" />
              </label>
              <label class="field">
                <span>WhatsApp *</span>
                <input v-model="form.phone_whatsapp" type="tel" required placeholder="(19) 99999-9999" />
              </label>
            </template>

            <label class="field">
              <span>E-mail *</span>
              <input v-model="form.email" type="email" required autocomplete="email" placeholder="seu@email.com" />
            </label>

            <label class="field">
              <span>Senha {{ mode === 'register' ? '(mín. 6 caracteres)' : '' }} *</span>
              <div class="pass-wrap">
                <input
                  v-model="form.password"
                  :type="showPass ? 'text' : 'password'"
                  minlength="6"
                  required
                  :autocomplete="mode === 'register' ? 'new-password' : 'current-password'"
                  placeholder="••••••••"
                />
                <button type="button" class="eye-btn" @click="showPass = !showPass">
                  <EyeOff v-if="showPass" :size="15" />
                  <Eye v-else :size="15" />
                </button>
              </div>
            </label>

            <p v-if="errMsg" class="msg-err">{{ errMsg }}</p>

            <button type="submit" class="brand-btn" :disabled="submitting">
              <Loader2 v-if="submitting" :size="15" class="spin" />
              <span>{{ submitting ? 'Aguarde...' : mode === 'register' ? 'Criar conta e continuar' : 'Entrar' }}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.auth-backdrop {
  position: fixed;
  inset: 0;
  z-index: 160;
  background: rgba(0, 0, 0, 0.84);
  backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.1rem;
}

.auth-card {
  width: 100%;
  max-width: 440px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  border-radius: 18px;
  background: #0c0c0c;
  border: 1px solid color-mix(in srgb, var(--brand) 48%, transparent);
  box-shadow: 0 32px 92px rgba(0, 0, 0, 0.96);
  overflow: hidden;
}

.auth-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1.15rem 1.3rem 1rem;
  background: #111111;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.auth-head h3 {
  margin: 0;
  font-size: 1.04rem;
}

.auth-head p {
  margin: 0.25rem 0 0;
  font-size: 0.76rem;
  color: var(--ink-muted);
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

.auth-body {
  padding: 1.2rem 1.3rem 1.45rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
}

.google-btn {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  padding: 0.78rem 1rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: #ffffff;
  color: #111111;
  font-family: inherit;
  font-size: 0.86rem;
  font-weight: 700;
  cursor: pointer;
}

.divider {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-size: 0.72rem;
  color: var(--ink-dim);
}

.divider::before,
.divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: rgba(255, 255, 255, 0.09);
}

.mode-toggle {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.45rem;
}

.mode-toggle button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0.56rem 0.65rem;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #050505;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.mode-toggle button.active {
  border-color: var(--brand);
  background: color-mix(in srgb, var(--brand) 16%, #050505);
  color: var(--brand);
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.field span {
  font-size: 0.73rem;
  color: var(--ink-muted);
}

.field input {
  width: 100%;
  min-width: 0;
  padding: 0.74rem 0.88rem;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #050505;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.86rem;
  outline: none;
}

.field input:focus {
  border-color: var(--brand);
}

.pass-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.pass-wrap input {
  padding-right: 2.5rem;
}

.eye-btn {
  position: absolute;
  right: 0.6rem;
  background: transparent;
  border: 0;
  color: var(--ink-muted);
  cursor: pointer;
  display: grid;
  place-items: center;
}

.brand-btn {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  padding: 0.8rem 1.2rem;
  border-radius: 999px;
  border: 0;
  background: var(--brand);
  color: #090909;
  font-family: inherit;
  font-size: 0.88rem;
  font-weight: 800;
  cursor: pointer;
}

.brand-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.msg-err {
  margin: 0;
  padding: 0.68rem 0.85rem;
  border-radius: 9px;
  background: rgba(226, 114, 114, 0.12);
  border: 1px solid rgba(226, 114, 114, 0.4);
  color: #f6b0b0;
  font-size: 0.8rem;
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
