<script setup lang="ts">
import { ArrowRight, Building2, Check, Copy, MapPin, Search } from 'lucide-vue-next'
import { computed, ref } from 'vue'
import type { BarbershopRow } from '~/composables/useAuth'
import { usePublicUrl } from '~/composables/usePublicUrl'

const props = defineProps<{
  shops: BarbershopRow[]
  activeShopId: string | null
}>()

const emit = defineEmits<{
  (e: 'selectShop', shopId: string): void
}>()

const { getBaseUrl } = usePublicUrl()
const search = ref('')
const cityFilter = ref('all')
const copiedSlug = ref('')

const cities = computed(() => {
  const set = new Set<string>()
  props.shops.forEach((s) => {
    if (s.city?.trim()) set.add(s.city.trim())
  })
  return Array.from(set).sort()
})

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  return props.shops.filter((s) => {
    if (cityFilter.value !== 'all' && s.city.trim() !== cityFilter.value) return false
    if (!q) return true
    return (
      s.name.toLowerCase().includes(q) ||
      s.city.toLowerCase().includes(q) ||
      s.address.toLowerCase().includes(q) ||
      s.identification_code.toLowerCase().includes(q) ||
      s.slug.toLowerCase().includes(q)
    )
  })
})

async function copyLink(slug: string) {
  if (!navigator?.clipboard) return
  await navigator.clipboard.writeText(`${getBaseUrl()}/b/${slug}`)
  copiedSlug.value = slug
  setTimeout(() => {
    copiedSlug.value = ''
  }, 1800)
}
</script>

<template>
  <section class="panel-box">
    <div class="toolbar">
      <div class="search-wrap">
        <Search :size="15" />
        <input v-model="search" type="text" placeholder="Buscar unidade por nome, cidade, endereço ou BRB-..." />
      </div>
      <select v-if="cities.length > 1" v-model="cityFilter" class="select-input">
        <option value="all">Todas as cidades ({{ cities.length }})</option>
        <option v-for="c in cities" :key="c" :value="c">{{ c }}</option>
      </select>
    </div>

    <div v-if="filtered.length === 0" class="empty-state">
      Nenhuma unidade encontrada neste filtro.
    </div>

    <div v-else class="table-scroll">
      <table class="units-table">
        <thead>
          <tr>
            <th>Unidade</th>
            <th>Cidade &amp; Endereço</th>
            <th>Link do Cliente</th>
            <th class="align-right">Acesso</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="shop in filtered" :key="shop.id" :class="{ current: shop.id === activeShopId }">
            <td>
              <div class="cell-unit">
                <span class="unit-thumb">
                  <img v-if="shop.logo_url" :src="shop.logo_url" :alt="shop.name" />
                  <template v-else>{{ shop.name.slice(0, 2).toUpperCase() }}</template>
                </span>
                <div>
                  <strong class="unit-name">{{ shop.name }}</strong>
                  <span class="unit-code">{{ shop.identification_code }}</span>
                </div>
              </div>
            </td>
            <td>
              <span class="city-line"><MapPin :size="12" /> {{ shop.city }}</span>
              <small class="addr-line">{{ shop.address }}</small>
            </td>
            <td>
              <button type="button" class="copy-pill" @click="copyLink(shop.slug)">
                <Check v-if="copiedSlug === shop.slug" :size="12" />
                <Copy v-else :size="12" />
                <span>{{ copiedSlug === shop.slug ? 'Copiado!' : '/b/' + shop.slug }}</span>
              </button>
            </td>
            <td>
              <div class="right-cell">
                <span v-if="shop.id === activeShopId" class="active-tag">
                  <Building2 :size="12" /> Aberta agora
                </span>
                <button v-else type="button" class="open-btn" @click="emit('selectShop', shop.id)">
                  <span>Abrir unidade</span>
                  <ArrowRight :size="13" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<style scoped>
.panel-box {
  padding: clamp(1rem, 3vw, 1.45rem);
  border-radius: 16px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  align-items: center;
}

.search-wrap {
  flex: 1;
  min-width: 210px;
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.58rem 0.88rem;
  border-radius: 10px;
  background: #050505;
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: var(--ink-muted);
}

.search-wrap input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.84rem;
  outline: none;
}

.select-input {
  padding: 0.58rem 0.82rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #050505;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.8rem;
  color-scheme: dark;
}

.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.units-table {
  width: 100%;
  border-collapse: collapse;
  min-width: 640px;
  font-size: 0.82rem;
}

.units-table th {
  text-align: left;
  padding: 0.65rem 0.75rem;
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--ink-dim);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.units-table th.align-right {
  text-align: right;
}

.units-table td {
  padding: 0.85rem 0.75rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  vertical-align: middle;
}

.units-table tr.current td {
  background: rgba(212, 173, 85, 0.05);
}

.cell-unit {
  display: flex;
  align-items: center;
  gap: 0.7rem;
}

.unit-thumb {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  overflow: hidden;
  background: #141414;
  border: 1px solid rgba(212, 173, 85, 0.42);
  color: var(--gold-light);
  display: grid;
  place-items: center;
  font-size: 0.78rem;
  font-weight: 800;
  flex-shrink: 0;
}

.unit-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.unit-name {
  display: block;
  color: var(--ink);
  font-size: 0.88rem;
}

.unit-code {
  font-size: 0.7rem;
  color: var(--gold-light);
  font-weight: 700;
}

.city-line {
  display: inline-flex;
  align-items: center;
  gap: 0.28rem;
  color: var(--ink);
  font-size: 0.82rem;
}

.addr-line {
  display: block;
  margin-top: 0.14rem;
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.copy-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.34rem 0.68rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #050505;
  color: var(--gold-light);
  font-family: inherit;
  font-size: 0.74rem;
  cursor: pointer;
}

.right-cell {
  display: flex;
  justify-content: flex-end;
}

.active-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.32rem;
  padding: 0.36rem 0.72rem;
  border-radius: 999px;
  background: rgba(82, 209, 152, 0.12);
  border: 1px solid rgba(82, 209, 152, 0.38);
  color: #5ee0a4;
  font-size: 0.74rem;
  font-weight: 700;
}

.open-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.42rem 0.78rem;
  border-radius: 8px;
  border: 1px solid rgba(212, 173, 85, 0.48);
  background: rgba(212, 173, 85, 0.12);
  color: var(--gold-light);
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
}

.empty-state {
  padding: 2rem;
  text-align: center;
  color: var(--ink-muted);
  font-size: 0.85rem;
  border: 1px dashed rgba(255, 255, 255, 0.1);
  border-radius: 12px;
}
</style>
