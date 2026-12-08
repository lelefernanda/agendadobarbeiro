<script setup lang="ts">
import { ArrowLeft, ArrowRight, Eye, EyeOff, Globe, Loader2, Lock } from 'lucide-vue-next'
import { onMounted, ref } from 'vue'
import GoldSparklesBackground from '~/components/landing/GoldSparklesBackground.vue'
import type { AuthFailCode } from '~/composables/useAuth'
import { useAuth } from '~/composables/useAuth'
import type { Locale } from '~/composables/useI18n'
import { useI18n } from '~/composables/useI18n'

const { locale, t, setLocale, initLocale } = useI18n()
const { signIn, resolveSessionContext } = useAuth()

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const submitting = ref(false)
const errorMessage = ref('')

const locales: Array<{ code: Locale; label: string }> = [
  { code: 'pt', label: 'PT' },
  { code: 'en', label: 'EN' },
  { code: 'es', label: 'ES' },
]

function mapFailMessage(code?: AuthFailCode, blockReason?: string | null): string {
  const l = t.value.login
  let base = l.errGeneric
  if (code === 'invalid_credentials') base = l.errInvalidCredentials
  else if (code === 'no_profile') base = l.errNoProfile
  else if (code === 'pending') base = l.errPending
  else if (code === 'blocked_temp') base = l.errBlockedTemp
  else if (code === 'blocked_permanent') base = l.errBlockedPermanent
  else if (code === 'no_shop') base = l.errNoShop

  if (blockReason && (code === 'blocked_temp' || code === 'blocked_permanent')) {
    return `${base} (${blockReason})`
  }
  return base
}

onMounted(async () => {
  initLocale()
  const existing = await resolveSessionContext()
  if (existing.ok && existing.destination) {
    await navigateTo(existing.destination)
  }
})

async function handleLogin() {
  if (!email.value.trim() || !password.value || submitting.value) return
  submitting.value = true
  errorMessage.value = ''

  try {
    const res = await signIn(email.value, password.value)
    if (!res.ok || !res.destination) {
      errorMessage.value = mapFailMessage(res.failCode, res.blockReason)
      return
    }
    await navigateTo(res.destination)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="login-page">
    <GoldSparklesBackground />

    <header class="login-topbar">
      <div class="container-page topbar-row">
        <NuxtLink to="/" class="back-link">
          <ArrowLeft :size="15" />
          <span>{{ t.login.backHome }}</span>
        </NuxtLink>

        <div class="lang-switch" role="group" aria-label="Idioma">
          <Globe :size="13" class="lang-icon" />
          <button
            v-for="item in locales"
            :key="item.code"
            type="button"
            class="lang-btn"
            :class="{ active: locale === item.code }"
            @click="setLocale(item.code)"
          >
            {{ item.label }}
          </button>
        </div>
      </div>
    </header>

    <main class="login-main">
      <div class="login-card">
        <div class="brand-head">
          <img src="/imagens/logo-agenda.png" alt="Agenda do Barbeiro" class="brand-logo" />
          <span class="badge-pill">
            <Lock :size="12" />
            <span>{{ t.login.badge }}</span>
          </span>
          <h1>{{ t.login.title }}</h1>
          <p>{{ t.login.subtitle }}</p>
        </div>

        <form class="login-form" @submit.prevent="handleLogin">
          <label class="field">
            <span>{{ t.login.emailLabel }}</span>
            <input
              v-model="email"
              type="email"
              required
              autocomplete="email"
              :placeholder="t.login.emailPlaceholder"
            />
          </label>

          <label class="field">
            <span>{{ t.login.passwordLabel }}</span>
            <div class="pass-wrap">
              <input
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                required
                autocomplete="current-password"
                :placeholder="t.login.passwordPlaceholder"
              />
              <button
                type="button"
                class="eye-btn"
                :aria-label="showPassword ? 'Hide' : 'Show'"
                @click="showPassword = !showPassword"
              >
                <EyeOff v-if="showPassword" :size="16" />
                <Eye v-else :size="16" />
              </button>
            </div>
          </label>

          <p v-if="errorMessage" class="err-box">{{ errorMessage }}</p>

          <button type="submit" class="pill-primary submit-full" :disabled="submitting">
            <Loader2 v-if="submitting" :size="16" class="spin" />
            <span>{{ submitting ? t.login.loadingBtn : t.login.submitBtn }}</span>
            <ArrowRight v-if="!submitting" :size="16" />
          </button>
        </form>

        <div class="login-foot">
          <span>{{ t.login.noAccountText }}</span>
          <NuxtLink to="/#solicitar" class="gold-link">{{ t.login.requestAccessLink }}</NuxtLink>
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
.login-page {
  position: relative;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.login-topbar {
  position: relative;
  z-index: 5;
  padding: 1.35rem 0;
}

.topbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  color: var(--ink-muted);
  text-decoration: none;
  font-size: 0.84rem;
  font-weight: 500;
  transition: color 0.2s ease;
}

.back-link:hover {
  color: var(--gold-light);
}

.lang-switch {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  padding: 0.25rem 0.45rem;
  border-radius: 999px;
  border: 1px solid var(--line-strong);
  background: rgba(10, 10, 14, 0.82);
}

.lang-icon {
  color: var(--gold);
  margin: 0 0.2rem;
}

.lang-btn {
  padding: 0.25rem 0.5rem;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.7rem;
  font-weight: 700;
  cursor: pointer;
}

.lang-btn.active {
  background: rgba(212, 173, 85, 0.2);
  color: var(--gold-light);
}

.login-main {
  position: relative;
  z-index: 5;
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem 1.25rem 3.5rem;
}

.login-card {
  position: relative;
  width: 100%;
  max-width: 440px;
  padding: clamp(1.75rem, 4vw, 2.5rem);
  border-radius: 20px;
  background: rgba(10, 10, 14, 0.92);
  border: 1px solid rgba(212, 173, 85, 0.3);
  box-shadow: 0 32px 90px rgba(0, 0, 0, 0.78);
  overflow: hidden;
}

.login-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(235, 203, 128, 0.75), transparent);
}

.brand-head {
  text-align: center;
  margin-bottom: 1.75rem;
}

.brand-logo {
  width: 48px;
  height: 48px;
  object-fit: contain;
  margin: 0 auto 0.9rem;
  display: block;
  filter: drop-shadow(0 0 12px rgba(212, 173, 85, 0.4));
}

.badge-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  padding: 0.3rem 0.75rem;
  border-radius: 999px;
  background: rgba(212, 173, 85, 0.12);
  border: 1px solid rgba(212, 173, 85, 0.3);
  color: var(--gold-light);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  margin-bottom: 0.85rem;
}

.brand-head h1 {
  margin: 0;
  font-size: 1.55rem;
  font-weight: 800;
  letter-spacing: -0.025em;
}

.brand-head p {
  margin: 0.45rem 0 0;
  font-size: 0.86rem;
  line-height: 1.55;
  color: var(--ink-muted);
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 1.05rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.42rem;
}

.field span {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--ink-muted);
}

.field input {
  width: 100%;
  padding: 0.82rem 0.95rem;
  border-radius: 10px;
  border: 1px solid var(--line-strong);
  background: rgba(4, 4, 6, 0.9);
  color: var(--ink);
  font-family: inherit;
  font-size: 0.9rem;
  outline: none;
  transition: border-color 0.2s ease;
}

.field input:focus {
  border-color: var(--gold);
}

.pass-wrap {
  position: relative;
}

.pass-wrap input {
  padding-right: 2.7rem;
}

.eye-btn {
  position: absolute;
  right: 0.65rem;
  top: 50%;
  transform: translateY(-50%);
  border: 0;
  background: transparent;
  color: var(--ink-muted);
  cursor: pointer;
  display: grid;
  place-items: center;
  padding: 0.25rem;
}

.eye-btn:hover {
  color: var(--ink);
}

.err-box {
  margin: 0;
  padding: 0.78rem 0.92rem;
  border-radius: 10px;
  background: rgba(226, 114, 114, 0.12);
  border: 1px solid rgba(226, 114, 114, 0.42);
  color: #f6b0b0;
  font-size: 0.82rem;
  line-height: 1.45;
}

.submit-full {
  width: 100%;
  margin-top: 0.35rem;
}

.login-foot {
  margin-top: 1.65rem;
  padding-top: 1.25rem;
  border-top: 1px solid var(--line);
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.82rem;
  color: var(--ink-muted);
}

.gold-link {
  color: var(--gold-light);
  text-decoration: none;
  font-weight: 700;
}

.gold-link:hover {
  text-decoration: underline;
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
