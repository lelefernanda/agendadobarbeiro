<script setup lang="ts">
import { Globe, Menu, X } from 'lucide-vue-next'
import { ref } from 'vue'
import type { Locale } from '~/composables/useI18n'
import { useI18n } from '~/composables/useI18n'

const emit = defineEmits<{
  (e: 'open-request'): void
}>()

const { locale, t, setLocale } = useI18n()
const mobileOpen = ref(false)

const locales: Array<{ code: Locale; label: string }> = [
  { code: 'pt', label: 'PT' },
  { code: 'en', label: 'EN' },
  { code: 'es', label: 'ES' },
]

function triggerRequest() {
  mobileOpen.value = false
  emit('open-request')
}
</script>

<template>
  <header class="top-nav">
    <div class="container-page nav-row">
      <a href="#topo" class="brand">
        <img src="/imagens/logo-agenda.png" alt="Agenda do Barbeiro" class="brand-logo" />
        <span class="brand-name">AGENDA DO BARBEIRO</span>
      </a>

      <nav class="nav-links" aria-label="Navegação principal">
        <a href="#telas">{{ t.nav.system }}</a>
        <a href="#whitelabel">{{ t.nav.brand }}</a>
        <a href="#organizacao">{{ t.nav.scale }}</a>
        <a href="#solicitar">{{ t.nav.hire }}</a>
      </nav>

      <div class="nav-right">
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

        <NuxtLink to="/login" class="login-link">
          {{ t.nav.login }}
        </NuxtLink>

        <button type="button" class="pill-primary nav-pill" @click="triggerRequest">
          {{ t.nav.requestAccess }}
        </button>

        <button
          type="button"
          class="menu-btn"
          :aria-label="mobileOpen ? t.nav.closeMenu : t.nav.openMenu"
          @click="mobileOpen = !mobileOpen"
        >
          <X v-if="mobileOpen" :size="18" />
          <Menu v-else :size="18" />
        </button>
      </div>
    </div>

    <div v-if="mobileOpen" class="mobile-sheet">
      <div class="mobile-langs">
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
      <a href="#telas" @click="mobileOpen = false">{{ t.nav.system }}</a>
      <a href="#whitelabel" @click="mobileOpen = false">{{ t.nav.brand }}</a>
      <a href="#organizacao" @click="mobileOpen = false">{{ t.nav.scale }}</a>
      <a href="#solicitar" @click="mobileOpen = false">{{ t.nav.hire }}</a>
      <NuxtLink to="/login" @click="mobileOpen = false">{{ t.nav.login }}</NuxtLink>
      <button type="button" class="pill-primary" @click="triggerRequest">
        {{ t.nav.requestAccess }}
      </button>
    </div>
  </header>
</template>

<style scoped>
.top-nav {
  position: relative;
  z-index: 20;
  padding: 1.25rem 0;
  background: transparent;
}

.nav-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.25rem;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  text-decoration: none;
  color: var(--ink);
  min-width: 0;
}

.brand-logo {
  width: 28px;
  height: 28px;
  object-fit: contain;
  display: block;
  flex-shrink: 0;
  filter: drop-shadow(0 0 8px rgba(212, 173, 85, 0.35));
}

.brand-name {
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  white-space: nowrap;
}

@media (min-width: 480px) {
  .brand-logo {
    width: 30px;
    height: 30px;
  }
  .brand-name {
    font-size: 0.8rem;
    letter-spacing: 0.18em;
  }
}

.nav-links {
  display: none;
  align-items: center;
  gap: 1.8rem;
}

.nav-links a {
  color: rgba(245, 244, 240, 0.74);
  text-decoration: none;
  font-size: 0.84rem;
  font-weight: 500;
  transition: color 0.2s ease;
}

.nav-links a:hover {
  color: var(--gold-light);
}

.nav-right {
  display: flex;
  align-items: center;
  gap: 0.7rem;
}

.lang-switch {
  display: none;
  align-items: center;
  gap: 0.2rem;
  padding: 0.25rem 0.45rem;
  border-radius: 999px;
  border: 1px solid var(--line-strong);
  background: rgba(12, 12, 15, 0.75);
}

.lang-icon {
  color: var(--gold);
  margin: 0 0.2rem;
}

.lang-btn {
  padding: 0.26rem 0.5rem;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  cursor: pointer;
  transition: all 0.2s ease;
}

.lang-btn:hover {
  color: var(--ink);
}

.lang-btn.active {
  background: rgba(212, 173, 85, 0.2);
  color: var(--gold-light);
}

.nav-pill {
  display: none;
  padding: 0.56rem 1.2rem;
  font-size: 0.8rem;
}

@media (min-width: 540px) {
  .nav-pill {
    display: inline-flex;
  }
}

.login-link {
  display: none;
  color: var(--ink);
  text-decoration: none;
  font-size: 0.82rem;
  font-weight: 600;
  padding: 0.45rem 0.75rem;
  border-radius: 999px;
  border: 1px solid var(--line-strong);
  transition: border-color 0.2s ease, color 0.2s ease;
}

.login-link:hover {
  border-color: var(--gold);
  color: var(--gold-light);
}

.menu-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(0, 0, 0, 0.65);
  color: var(--ink);
  cursor: pointer;
}

.mobile-sheet {
  margin: 0.75rem 1.25rem 0;
  padding: 1.1rem;
  border-radius: 14px;
  background: rgba(8, 8, 10, 0.96);
  border: 1px solid var(--line-gold);
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.mobile-langs {
  display: flex;
  gap: 0.35rem;
  padding-bottom: 0.5rem;
  border-bottom: 1px solid var(--line);
}

.mobile-sheet a {
  color: var(--ink);
  text-decoration: none;
  font-size: 0.92rem;
  padding: 0.25rem 0;
}

@media (min-width: 960px) {
  .nav-links,
  .lang-switch,
  .login-link {
    display: flex;
  }
  .menu-btn,
  .mobile-sheet {
    display: none;
  }
}
</style>
