<script setup lang="ts">
import { Building2, Check, MapPin, Search, X } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import type { BarbershopRow } from '~/composables/useAuth'

const props = defineProps<{
  open: boolean
  shops: BarbershopRow[]
  activeShopId: string | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'select', shopId: string): void
}>()

const search = ref('')

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) search.value = ''
  },
)

const filteredShops = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return props.shops
  return props.shops.filter(
    (s) =>
      s.name.toLowerCase().includes(q) ||
      s.city.toLowerCase().includes(q) ||
      s.address.toLowerCase().includes(q) ||
      s.identification_code.toLowerCase().includes(q) ||
      s.slug.toLowerCase().includes(q),
  )
})

function pick(shopId: string) {
  emit('select', shopId)
  emit('close')
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="picker-backdrop" role="dialog" aria-modal="true" @click.self="emit('close')">
      <div class="picker-card">
        <div class="picker-head">
          <div>
            <h3><Building2 :size="16" /> Minhas Unidades ({{ shops.length }})</h3>
            <p>Busque por nome, cidade ou código para alternar instantaneamente.</p>
          </div>
          <button type="button" class="close-btn" aria-label="Fechar" @click="emit('close')">
            <X :size="16" />
          </button>
        </div>

        <div class="picker-search-wrap">
          <div class="search-box">
            <Search :size="15" />
            <input
              v-model="search"
              type="text"
              placeholder="Buscar unidade por nome, cidade, bairro ou BRB-..."
              autofocus
            />
          </div>
        </div>

        <div class="picker-list">
          <div v-if="filteredShops.length === 0" class="empty-msg">
            Nenhuma unidade encontrada para "{{ search }}".
          </div>

          <button
            v-for="shop in filteredShops"
            :key="shop.id"
            type="button"
            class="unit-item"
            :class="{ active: shop.id === activeShopId }"
            @click="pick(shop.id)"
          >
            <span class="unit-thumb">
              <img v-if="shop.logo_url" :src="shop.logo_url" :alt="shop.name" />
              <template v-else>{{ shop.name.slice(0, 2).toUpperCase() }}</template>
            </span>

            <div class="unit-meta">
              <div class="unit-title-row">
                <strong>{{ shop.name }}</strong>
                <span class="unit-code">{{ shop.identification_code }}</span>
              </div>
              <span class="unit-loc">
                <MapPin :size="12" />
                <span>{{ shop.city }}</span>
              </span>
              <small class="unit-addr">{{ shop.address }}</small>
            </div>

            <span v-if="shop.id === activeShopId" class="active-check">
              <Check :size="15" />
            </span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.picker-backdrop {
  position: fixed;
  inset: 0;
  z-index: 140;
  background: rgba(0, 0, 0, 0.82);
  backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.15rem;
}

.picker-card {
  width: 100%;
  max-width: 540px;
  max-height: 82vh;
  display: flex;
  flex-direction: column;
  border-radius: 18px;
  background: #0c0c0c;
  border: 1px solid rgba(212, 173, 85, 0.44);
  box-shadow: 0 32px 90px rgba(0, 0, 0, 0.96);
  overflow: hidden;
}

.picker-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1.15rem 1.3rem 1rem;
  background: #111111;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  flex-shrink: 0;
}

.picker-head h3 {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 1rem;
  color: var(--ink);
}

.picker-head p {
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

.close-btn:hover {
  border-color: var(--gold);
  color: var(--gold-light);
}

.picker-search-wrap {
  padding: 0.9rem 1.2rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  background: #090909;
  flex-shrink: 0;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.62rem 0.88rem;
  border-radius: 10px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: var(--ink-muted);
}

.search-box:focus-within {
  border-color: var(--gold);
}

.search-box input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.85rem;
  outline: none;
}

.picker-list {
  padding: 0.9rem 1.2rem 1.2rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.empty-msg {
  padding: 1.5rem;
  text-align: center;
  font-size: 0.84rem;
  color: var(--ink-muted);
}

.unit-item {
  width: 100%;
  text-align: left;
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 0.85rem 0.95rem;
  border-radius: 12px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.08);
  color: var(--ink);
  font-family: inherit;
  cursor: pointer;
  transition: border-color 0.18s ease, background-color 0.18s ease;
}

.unit-item:hover {
  border-color: rgba(212, 173, 85, 0.42);
  background: #0f0f0f;
}

.unit-item.active {
  border-color: var(--gold);
  background: rgba(212, 173, 85, 0.1);
}

.unit-thumb {
  width: 44px;
  height: 44px;
  border-radius: 11px;
  overflow: hidden;
  background: #141414;
  border: 1px solid rgba(212, 173, 85, 0.4);
  color: var(--gold-light);
  display: grid;
  place-items: center;
  font-size: 0.85rem;
  font-weight: 800;
  flex-shrink: 0;
}

.unit-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.unit-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.18rem;
}

.unit-title-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.unit-title-row strong {
  font-size: 0.92rem;
}

.unit-code {
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--gold-light);
}

.unit-loc {
  display: inline-flex;
  align-items: center;
  gap: 0.28rem;
  font-size: 0.78rem;
  color: var(--gold-light);
}

.unit-addr {
  font-size: 0.74rem;
  color: var(--ink-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.active-check {
  width: 28px;
  height: 28px;
  border-radius: 999px;
  background: var(--gold);
  color: #090909;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
</style>
