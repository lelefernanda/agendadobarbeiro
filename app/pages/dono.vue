<script setup lang="ts">
import { Building2, Copy, LogOut, MapPin, Store } from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import { useAuth } from '~/composables/useAuth'
import { usePublicUrl } from '~/composables/usePublicUrl'

const { profile, ownedShops, activeOwnerShopId, resolveSessionContext, signOut } = useAuth()
const { getBaseUrl } = usePublicUrl()

const authorized = ref(false)
const copied = ref(false)

onMounted(async () => {
  const res = await resolveSessionContext()
  if (!res.ok || res.destination !== '/dono') {
    await navigateTo('/login', { replace: true })
    return
  }
  authorized.value = true
})

const activeShop = computed(
  () => ownedShops.value.find((s) => s.id === activeOwnerShopId.value) ?? ownedShops.value[0] ?? null,
)

async function copyPublicLink() {
  if (!activeShop.value || !navigator?.clipboard) return
  await navigator.clipboard.writeText(`${getBaseUrl()}/b/${activeShop.value.slug}`)
  copied.value = true
  setTimeout(() => {
    copied.value = false
  }, 2000)
}
</script>

<template>
  <div v-if="authorized && profile" class="panel-page">
    <header class="panel-header">
      <div class="container-page header-row">
        <div class="profile-box">
          <img
            v-if="profile.avatar_url"
            :src="profile.avatar_url"
            :alt="profile.full_name"
            class="avatar-photo"
          />
          <span v-else class="avatar-fallback">{{ profile.full_name.slice(0, 2).toUpperCase() }}</span>
          <div>
            <strong>{{ profile.full_name }}</strong>
            <small>Proprietário · {{ profile.identification_code }}</small>
          </div>
        </div>

        <div class="header-right">
          <select
            v-if="ownedShops.length > 1"
            v-model="activeOwnerShopId"
            class="unit-select"
            aria-label="Selecionar unidade"
          >
            <option v-for="shop in ownedShops" :key="shop.id" :value="shop.id">
              {{ shop.name }} · {{ shop.city }}
            </option>
          </select>

          <button type="button" class="out-btn" @click="signOut">
            <LogOut :size="15" />
            <span>Sair</span>
          </button>
        </div>
      </div>
    </header>

    <main class="container-page panel-body">
      <section v-if="activeShop" class="unit-banner">
        <div>
          <span class="kicker"><Store :size="13" /> Unidade Ativa</span>
          <h1>{{ activeShop.name }}</h1>
          <p><MapPin :size="14" /> {{ activeShop.address }} — {{ activeShop.city }}</p>
        </div>
        <button type="button" class="pill-primary" @click="copyPublicLink">
          <Copy :size="15" />
          <span>{{ copied ? 'Link copiado!' : `/b/${activeShop.slug}` }}</span>
        </button>
      </section>

      <section class="ready-card">
        <Building2 :size="24" class="gold-ic" />
        <h2>Painel do Dono autenticado e isolado</h2>
        <p>
          Seu login foi identificado automaticamente como <strong>Dono de Barbearia</strong>
          ({{ ownedShops.length }} unidade{{ ownedShops.length > 1 ? 's' : '' }} ativa{{ ownedShops.length > 1 ? 's' : '' }}).
          No próximo passo vamos habilitar aqui dentro os módulos completos de <strong>Caixa</strong>,
          <strong>Cortes/Serviços</strong>, <strong>Barbeiros</strong>, <strong>Clientes + WhatsApp</strong> e
          <strong>Identidade Visual da Loja</strong>.
        </p>
      </section>
    </main>
  </div>
</template>

<style scoped>
.panel-page {
  min-height: 100vh;
  background: #060608;
  color: var(--ink);
}

.panel-header {
  border-bottom: 1px solid var(--line);
  background: #09090c;
  padding: 1rem 0;
}

.header-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.profile-box {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.avatar-photo,
.avatar-fallback {
  width: 42px;
  height: 42px;
  border-radius: 999px;
  border: 2px solid var(--gold);
  object-fit: cover;
}

.avatar-fallback {
  display: grid;
  place-items: center;
  background: rgba(212, 173, 85, 0.16);
  color: var(--gold-light);
  font-weight: 700;
  font-size: 0.85rem;
}

.profile-box strong {
  display: block;
  font-size: 0.94rem;
}

.profile-box small {
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.header-right {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.unit-select {
  padding: 0.55rem 0.85rem;
  border-radius: 10px;
  border: 1px solid var(--line-gold);
  background: #0d0d11;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.82rem;
}

.out-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.5rem 0.9rem;
  border-radius: 999px;
  border: 1px solid var(--line-strong);
  background: transparent;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.8rem;
  cursor: pointer;
}

.panel-body {
  padding-top: 2rem;
  padding-bottom: 4rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.unit-banner {
  padding: 1.5rem;
  border-radius: 16px;
  background: #0d0d11;
  border: 1px solid rgba(212, 173, 85, 0.3);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.kicker {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--gold);
}

.unit-banner h1 {
  margin: 0.3rem 0;
  font-size: 1.55rem;
}

.unit-banner p {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.86rem;
  color: var(--ink-muted);
}

.ready-card {
  padding: 1.75rem;
  border-radius: 16px;
  background: #0c0c10;
  border: 1px solid var(--line);
}

.gold-ic {
  color: var(--gold-light);
  margin-bottom: 0.75rem;
}

.ready-card h2 {
  margin: 0 0 0.5rem;
  font-size: 1.15rem;
}

.ready-card p {
  margin: 0;
  color: var(--ink-muted);
  font-size: 0.9rem;
  line-height: 1.6;
}
</style>
