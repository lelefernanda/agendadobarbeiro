<script setup lang="ts">
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Lock,
  MapPin,
  MessageCircle,
  PauseCircle,
  Scissors,
  ShieldCheck,
  Star,
  Store,
  Users,
  Wallet,
} from 'lucide-vue-next'
import { computed, onMounted, ref } from 'vue'
import AccessRequestForm from '~/components/landing/AccessRequestForm.vue'
import AccessRequestModal from '~/components/landing/AccessRequestModal.vue'
import GoldSparklesBackground from '~/components/landing/GoldSparklesBackground.vue'
import NavbarHeader from '~/components/landing/NavbarHeader.vue'
import ScrollSceneVideo from '~/components/landing/ScrollSceneVideo.vue'
import SystemScreensShowcase from '~/components/landing/SystemScreensShowcase.vue'
import { useI18n } from '~/composables/useI18n'

const { t, initLocale, formatShortPrice } = useI18n()

const requestModalOpen = ref(false)

onMounted(() => {
  initLocale()
})

const highlightIcons = [Wallet, Store, Lock, Users]
const governanceIcons = [Building2, Users, PauseCircle, ShieldCheck]

const demoShops = computed(() => {
  const wl = t.value.whitelabel
  return [
    {
      id: 'imperial' as const,
      slug: 'agendadobarbeiro.com/b/barbearia-imperial',
      name: 'Barbearia Imperial',
      city: 'São Paulo · Jardins',
      rating: '4.9',
      accent: '#D4AD55',
      cover: '/frames/frame_0235.webp',
      barbersCount: 14,
      tagline: wl.shops.imperial.tagline,
      barbers: [
        { photo: '/images/demo/barber-1.jpg', name: 'Lucas Mendes', area: wl.shops.imperial.barberAreas[0] },
        { photo: '/images/demo/barber-2.jpg', name: 'Thiago Silva', area: wl.shops.imperial.barberAreas[1] },
        { photo: '/images/demo/barber-3.jpg', name: 'Rafael Costa', area: wl.shops.imperial.barberAreas[2] },
        { photo: '/images/demo/owner.jpg', name: `+11 ${wl.moreProfessionalsLabel}`, area: wl.organizedTeamLabel },
      ],
      services: wl.shops.imperial.services,
    },
    {
      id: 'navalha-sul' as const,
      slug: 'agendadobarbeiro.com/b/studio-navalha-sul',
      name: 'Studio Navalha Sul',
      city: 'Campinas · Cambuí',
      rating: '5.0',
      accent: '#D47B46',
      cover: '/images/demo/shop-interior.jpg',
      barbersCount: 6,
      tagline: wl.shops.navalha.tagline,
      barbers: [
        { photo: '/images/demo/barber-2.jpg', name: 'Bruno Carvalho', area: wl.shops.navalha.barberAreas[0] },
        { photo: '/images/demo/barber-3.jpg', name: 'Diego Prado', area: wl.shops.navalha.barberAreas[1] },
        { photo: '/images/demo/barber-1.jpg', name: 'André Lima', area: wl.shops.navalha.barberAreas[2] },
        { photo: '/images/demo/owner.jpg', name: `+03 ${wl.moreProfessionalsLabel}`, area: wl.organizedTeamLabel },
      ],
      services: wl.shops.navalha.services,
    },
  ]
})

const activeShopId = ref<'imperial' | 'navalha-sul'>('imperial')
const activeShop = computed(
  () => demoShops.value.find((s) => s.id === activeShopId.value) ?? demoShops.value[0],
)
</script>

<template>
  <div class="page-root">
    <GoldSparklesBackground />

    <NavbarHeader @open-request="requestModalOpen = true" />

    <main class="page-content">
      <!-- BLOCO 1: VÍDEO 1 + APRESENTAÇÃO DO SISTEMA -->
      <section id="topo" class="hero-section">
        <div class="video-showcase">
          <ClientOnly>
            <ScrollSceneVideo
              src="/videos/cena1.mp4"
              poster="/frames/frame_0001.webp"
              :eager="true"
              :alt="t.videos.v1"
            />
          </ClientOnly>
        </div>

        <div class="container-page story-stack">
          <div class="hero-copy">
            <span class="eyebrow-pill">
              <Scissors :size="13" />
              <span>{{ t.hero.pill }}</span>
            </span>

            <h1 class="hero-title">
              {{ t.hero.titleStart }}
              <span class="gold-text">{{ t.hero.titleGold }}</span> {{ t.hero.titleEnd }}
            </h1>

            <p class="hero-subtitle">
              {{ t.hero.subtitleBeforeOwner }}<strong>{{ t.hero.subtitleOwner }}</strong
              >{{ t.hero.subtitleBeforeBarber }}<strong>{{ t.hero.subtitleBarber }}</strong
              >{{ t.hero.subtitleBeforeClient }}<strong>{{ t.hero.subtitleClient }}</strong
              >{{ t.hero.subtitleEnd }}
            </p>

            <div class="hero-cta">
              <button type="button" class="pill-primary" @click="requestModalOpen = true">
                <span>{{ t.hero.ctaPrimary }}</span>
                <ArrowRight :size="16" />
              </button>
              <a href="#telas" class="pill-ghost">{{ t.hero.ctaSecondary }}</a>
            </div>
          </div>

          <div class="highlights-strip">
            <article v-for="(item, idx) in t.hero.highlights" :key="idx" class="highlight-card">
              <component :is="highlightIcons[idx]" :size="18" class="highlight-icon" />
              <div>
                <strong>{{ item.title }}</strong>
                <p>{{ item.desc }}</p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <!-- BLOCO 2: VÍDEO 2 + DEMONSTRAÇÃO INTERATIVA DO SISTEMA -->
      <section id="telas" class="story-section">
        <div class="video-showcase">
          <ClientOnly>
            <ScrollSceneVideo
              src="/videos/cena2.mp4"
              poster="/frames/frame_0050.webp"
              :alt="t.videos.v2"
            />
          </ClientOnly>
        </div>

        <div class="container-page story-stack">
          <div class="section-header">
            <span class="section-kicker">{{ t.screensSection.kicker }}</span>
            <h2 class="section-title">
              {{ t.screensSection.titleMain }}
              <span class="muted">{{ t.screensSection.titleMuted }}</span>
            </h2>
            <p class="section-desc">
              {{ t.screensSection.descBeforeOwner }}<strong>{{ t.screensSection.descOwner }}</strong
              >{{ t.screensSection.descBeforeBarber }}<strong>{{ t.screensSection.descBarber }}</strong
              >{{ t.screensSection.descBeforeClient }}<strong>{{ t.screensSection.descClient }}</strong
              >{{ t.screensSection.descEnd }}
            </p>
          </div>

          <SystemScreensShowcase />
        </div>
      </section>

      <!-- BLOCO 3: VÍDEO 3 + IDENTIDADE PRÓPRIA DA BARBEARIA -->
      <section id="whitelabel" class="story-section">
        <div class="video-showcase">
          <ClientOnly>
            <ScrollSceneVideo
              src="/videos/cena3.mp4"
              poster="/frames/frame_0096.webp"
              :alt="t.videos.v3"
            />
          </ClientOnly>
        </div>

        <div class="container-page story-stack">
          <div class="section-header">
            <span class="section-kicker">{{ t.whitelabel.kicker }}</span>
            <h2 class="section-title">
              {{ t.whitelabel.titleMain }}
              <span class="muted">{{ t.whitelabel.titleMuted }}</span>
            </h2>
            <p class="section-desc">{{ t.whitelabel.desc }}</p>
          </div>

          <div class="whitelabel-grid">
            <div class="shop-selector-col">
              <button
                v-for="shop in demoShops"
                :key="shop.id"
                type="button"
                class="shop-option"
                :class="{ active: activeShopId === shop.id }"
                @click="activeShopId = shop.id"
              >
                <span class="shop-dot" :style="{ background: shop.accent }" />
                <span class="shop-option-info">
                  <strong>{{ shop.name }}</strong>
                  <small>{{ shop.city }} · {{ shop.barbersCount }} {{ t.whitelabel.barbersLabel }}</small>
                </span>
                <ArrowUpRight :size="16" class="opt-arrow" />
              </button>

              <div class="whitelabel-note">
                <strong>{{ t.whitelabel.noteTitle }}</strong>
                <p>{{ t.whitelabel.noteDesc }}</p>
              </div>
            </div>

            <div class="shop-preview" :style="{ '--brand-accent': activeShop.accent }">
              <div class="preview-topbar">
                <span class="preview-url">{{ activeShop.slug }}</span>
              </div>

              <div class="preview-cover">
                <img :src="activeShop.cover" :alt="activeShop.name" class="preview-cover-img" />
                <div class="preview-cover-fade" />
                <div class="preview-brand-overlay">
                  <div class="preview-emblem">
                    <Scissors :size="18" />
                  </div>
                  <div>
                    <div class="preview-title-row">
                      <h3>{{ activeShop.name }}</h3>
                      <span class="preview-rating"><Star :size="11" /> {{ activeShop.rating }}</span>
                    </div>
                    <span class="preview-city"><MapPin :size="11" /> {{ activeShop.city }}</span>
                  </div>
                </div>
              </div>

              <div class="preview-content">
                <p class="preview-tagline">{{ activeShop.tagline }}</p>

                <div class="preview-group">
                  <span class="preview-label">{{ t.whitelabel.teamHeader }} ({{ activeShop.barbersCount }})</span>
                  <div class="preview-barbers">
                    <div v-for="b in activeShop.barbers" :key="b.name" class="barber-chip">
                      <img :src="b.photo" :alt="b.name" class="barber-photo" />
                      <div>
                        <strong>{{ b.name }}</strong>
                        <small>{{ b.area }}</small>
                      </div>
                    </div>
                  </div>
                </div>

                <div class="preview-group">
                  <span class="preview-label">{{ t.whitelabel.servicesHeader }}</span>
                  <div class="preview-services">
                    <div v-for="s in activeShop.services" :key="s.name" class="service-row">
                      <div>
                        <strong>{{ s.name }}</strong>
                        <small>{{ s.meta }}</small>
                      </div>
                      <span class="service-price">{{ formatShortPrice(s.price) }}</span>
                    </div>
                  </div>
                </div>

                <div class="preview-cta">
                  <MessageCircle :size="15" />
                  <span>{{ t.whitelabel.cta }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- BLOCO 4: VÍDEO 4 + ORGANIZAÇÃO & ESCALA -->
      <section id="organizacao" class="story-section">
        <div class="video-showcase">
          <ClientOnly>
            <ScrollSceneVideo
              src="/videos/cena4.mp4"
              poster="/frames/frame_0141.webp"
              :alt="t.videos.v4"
            />
          </ClientOnly>
        </div>

        <div class="container-page story-stack">
          <div class="section-header">
            <span class="section-kicker">{{ t.organization.kicker }}</span>
            <h2 class="section-title">
              {{ t.organization.titleMain }}
              <span class="muted">{{ t.organization.titleMuted }}</span>
            </h2>
            <p class="section-desc">{{ t.organization.desc }}</p>
          </div>

          <div class="governance-grid">
            <article v-for="(card, idx) in t.organization.cards" :key="idx" class="gov-card">
              <div class="gov-icon">
                <component :is="governanceIcons[idx]" :size="20" />
              </div>
              <h3>{{ card.title }}</h3>
              <p>{{ card.text }}</p>
            </article>
          </div>
        </div>
      </section>

      <!-- BLOCO 5: VÍDEO 5 + SOLICITAR ACESSO & CADASTRO DE BARBEIROS -->
      <section id="solicitar" class="story-section section-end">
        <div class="video-showcase">
          <ClientOnly>
            <ScrollSceneVideo
              src="/videos/cena5.mp4"
              poster="/frames/frame_0186.webp"
              :alt="t.videos.v5"
            />
          </ClientOnly>
        </div>

        <div class="container-page story-stack">
          <div class="request-grid">
            <div class="request-copy">
              <span class="section-kicker">{{ t.requestSection.kicker }}</span>
              <h2 class="section-title">
                {{ t.requestSection.titleMain }}
                <span class="muted">{{ t.requestSection.titleMuted }}</span>
              </h2>
              <p class="section-desc">{{ t.requestSection.desc }}</p>

              <div class="flow-cards">
                <div v-for="(step, idx) in t.requestSection.flow" :key="idx" class="flow-item">
                  <strong>{{ step.title }}</strong>
                  <p>{{ step.text }}</p>
                </div>
              </div>
            </div>

            <AccessRequestForm />
          </div>
        </div>
      </section>
    </main>

    <footer class="site-footer">
      <div class="container-page footer-row">
        <span class="footer-credit">{{ t.footer.madeBy }}</span>
      </div>
    </footer>

    <!-- Modal de Solicitação de Acesso ao clicar em "Solicitar acesso" -->
    <AccessRequestModal :open="requestModalOpen" @close="requestModalOpen = false" />
  </div>
</template>

<style scoped>
.page-root {
  position: relative;
  min-height: 100vh;
}

.page-content {
  position: relative;
  z-index: 2;
}

.story-stack {
  display: flex;
  flex-direction: column;
  gap: 2.75rem;
}

.video-showcase {
  width: 100%;
  margin: 0 0 3rem;
}

.hero-section {
  padding: 1.5rem 0 4.5rem;
}

.hero-copy {
  max-width: 780px;
  margin: 0 auto;
  text-align: center;
}

.eyebrow-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.48rem;
  padding: 0.42rem 0.9rem;
  border-radius: 999px;
  border: 1px solid rgba(212, 173, 85, 0.4);
  background: rgba(14, 14, 18, 0.86);
  color: var(--gold-light);
  font-size: 0.76rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  margin-bottom: 1.25rem;
}

.hero-title {
  margin: 0;
  font-size: clamp(2.15rem, 4.6vw, 3.75rem);
  font-weight: 800;
  line-height: 1.06;
  letter-spacing: -0.035em;
}

.hero-subtitle {
  margin: 1.25rem auto 0;
  max-width: 650px;
  font-size: clamp(0.95rem, 1.3vw, 1.06rem);
  line-height: 1.68;
  color: var(--ink-muted);
}

.hero-subtitle strong {
  color: var(--ink);
}

.hero-cta {
  margin-top: 1.9rem;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.85rem;
}

.highlights-strip {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.9rem;
}

@media (min-width: 720px) {
  .highlights-strip {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 1080px) {
  .highlights-strip {
    grid-template-columns: repeat(4, 1fr);
  }
}

.highlight-card {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  padding: 1.15rem 1.2rem;
  border-radius: 14px;
  background: rgba(14, 14, 18, 0.82);
  border: 1px solid var(--line);
  transition: border-color 0.2s ease, transform 0.2s ease;
}

.highlight-card:hover {
  border-color: var(--line-gold);
  transform: translateY(-2px);
}

.highlight-icon {
  color: var(--gold);
  flex-shrink: 0;
  margin-top: 2px;
}

.highlight-card strong {
  display: block;
  font-size: 0.88rem;
  font-weight: 700;
  margin-bottom: 0.28rem;
}

.highlight-card p {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.5;
  color: var(--ink-muted);
}

.story-section {
  padding: clamp(4.5rem, 9vh, 7rem) 0;
}

.section-end {
  padding-bottom: clamp(5.5rem, 11vh, 8.5rem);
}

.section-header {
  max-width: 760px;
}

.section-kicker {
  display: inline-block;
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--gold);
  margin-bottom: 0.65rem;
}

.section-title {
  margin: 0;
  font-size: clamp(1.8rem, 3.4vw, 2.85rem);
  font-weight: 800;
  line-height: 1.08;
  letter-spacing: -0.03em;
}

.section-title .muted {
  display: block;
  color: var(--ink-muted);
}

.section-desc {
  margin: 0.95rem 0 0;
  font-size: 0.95rem;
  line-height: 1.65;
  color: var(--ink-muted);
}

.section-desc strong {
  color: var(--ink);
}

.whitelabel-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.75rem;
  align-items: start;
}

@media (min-width: 920px) {
  .whitelabel-grid {
    grid-template-columns: minmax(0, 0.86fr) minmax(0, 1.14fr);
    gap: 2.75rem;
  }
}

.shop-selector-col {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.shop-option {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1.15rem 1.25rem;
  border-radius: 14px;
  border: 1px solid var(--line-strong);
  background: rgba(14, 14, 18, 0.84);
  color: var(--ink);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.shop-option.active {
  border-color: var(--gold);
  background: rgba(20, 19, 16, 0.94);
}

.shop-dot {
  width: 10px;
  height: 10px;
  border-radius: 999px;
  flex-shrink: 0;
}

.shop-option-info {
  flex: 1;
}

.shop-option-info strong {
  display: block;
  font-size: 0.94rem;
}

.shop-option-info small {
  display: block;
  margin-top: 0.2rem;
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.opt-arrow {
  color: var(--ink-muted);
}

.whitelabel-note {
  margin-top: 0.4rem;
  padding: 1.25rem;
  border-radius: 14px;
  background: rgba(14, 14, 18, 0.8);
  border: 1px solid var(--line);
}

.whitelabel-note strong {
  display: block;
  font-size: 0.9rem;
  margin-bottom: 0.35rem;
  color: var(--gold-light);
}

.whitelabel-note p {
  margin: 0;
  font-size: 0.85rem;
  line-height: 1.6;
  color: var(--ink-muted);
}

.shop-preview {
  min-width: 0;
  width: 100%;
  border-radius: 18px;
  border: 1px solid rgba(201, 162, 77, 0.26);
  background: rgba(10, 10, 14, 0.94);
  overflow: hidden;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
}

.preview-topbar {
  padding: 0.8rem 1rem;
  border-bottom: 1px solid var(--line);
  background: rgba(5, 5, 7, 0.95);
  overflow: hidden;
}

.preview-url {
  display: block;
  font-size: 0.74rem;
  color: var(--gold-light);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.preview-cover {
  position: relative;
  height: 165px;
  overflow: hidden;
}

.preview-cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 35%;
}

.preview-cover-fade {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.12) 0%, rgba(10, 10, 14, 0.96) 100%);
}

.preview-brand-overlay {
  position: absolute;
  left: 1.35rem;
  right: 1.35rem;
  bottom: 1rem;
  display: flex;
  align-items: center;
  gap: 0.9rem;
}

.preview-emblem {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: var(--brand-accent);
  color: #060608;
  flex-shrink: 0;
}

.preview-title-row {
  display: flex;
  align-items: center;
  gap: 0.55rem;
}

.preview-brand-overlay h3 {
  margin: 0;
  font-size: 1.18rem;
}

.preview-rating {
  display: inline-flex;
  align-items: center;
  gap: 0.22rem;
  padding: 0.16rem 0.5rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  color: var(--brand-accent);
  font-size: 0.72rem;
  font-weight: 700;
}

.preview-city {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  margin-top: 0.18rem;
  font-size: 0.74rem;
  color: rgba(245, 244, 240, 0.78);
}

.preview-content {
  padding: 1.1rem 1rem 1.35rem;
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

@media (min-width: 480px) {
  .preview-content {
    padding: 1.25rem 1.45rem 1.5rem;
  }
}

.preview-tagline {
  margin: 0;
  font-size: 0.84rem;
  color: var(--ink-muted);
}

.preview-group {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}

.preview-label {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.09em;
  color: var(--ink-muted);
}

.preview-barbers {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.55rem;
}

@media (min-width: 480px) {
  .preview-barbers {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.6rem;
  }
}

.barber-chip {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.58rem 0.7rem;
  border-radius: 10px;
  background: rgba(5, 5, 7, 0.85);
  border: 1px solid var(--line);
}

.barber-photo {
  width: 36px;
  height: 36px;
  border-radius: 999px;
  object-fit: cover;
  object-position: center top;
  border: 1px solid rgba(255, 255, 255, 0.18);
  flex-shrink: 0;
}

.barber-chip strong {
  display: block;
  font-size: 0.8rem;
}

.barber-chip small {
  display: block;
  font-size: 0.71rem;
  color: var(--ink-muted);
}

.preview-services {
  display: flex;
  flex-direction: column;
}

.service-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.7rem 0;
  border-bottom: 1px solid var(--line);
}

.service-row:last-child {
  border-bottom: 0;
}

.service-row strong {
  display: block;
  font-size: 0.86rem;
}

.service-row small {
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.service-price {
  font-size: 0.88rem;
  font-weight: 700;
  color: var(--brand-accent);
}

.preview-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.85rem 1.2rem;
  border-radius: 999px;
  background: var(--brand-accent);
  color: #060608;
  font-size: 0.84rem;
  font-weight: 700;
}

.governance-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1.15rem;
}

@media (min-width: 760px) {
  .governance-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

.gov-card {
  padding: 1.75rem;
  border-radius: 16px;
  background: rgba(14, 14, 18, 0.84);
  border: 1px solid var(--line);
  transition: border-color 0.25s ease, transform 0.25s ease;
}

.gov-card:hover {
  border-color: var(--line-gold);
  transform: translateY(-2px);
}

.gov-icon {
  width: 42px;
  height: 42px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  background: rgba(212, 173, 85, 0.13);
  border: 1px solid rgba(212, 173, 85, 0.32);
  color: var(--gold-light);
  margin-bottom: 1.1rem;
}

.gov-card h3 {
  margin: 0 0 0.55rem;
  font-size: 1.1rem;
  font-weight: 700;
}

.gov-card p {
  margin: 0;
  font-size: 0.88rem;
  line-height: 1.65;
  color: var(--ink-muted);
}

.request-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 2.25rem;
  align-items: start;
}

@media (min-width: 920px) {
  .request-grid {
    grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
    gap: 3.5rem;
  }
}

.request-copy {
  min-width: 0;
}

.flow-cards {
  margin-top: 2rem;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.flow-item {
  padding: 1.1rem 1.25rem;
  border-radius: 12px;
  background: rgba(14, 14, 18, 0.84);
  border: 1px solid var(--line);
  border-left: 2px solid var(--gold);
}

.flow-item strong {
  display: block;
  font-size: 0.9rem;
  margin-bottom: 0.25rem;
}

.flow-item p {
  margin: 0;
  font-size: 0.83rem;
  line-height: 1.55;
  color: var(--ink-muted);
}

.site-footer {
  position: relative;
  z-index: 2;
  background: transparent;
  padding: 2.25rem 0 2.75rem;
}

.footer-row {
  display: flex;
  align-items: center;
  justify-content: center;
}

.footer-credit {
  font-size: 0.8rem;
  letter-spacing: 0.1em;
  color: var(--ink-muted);
}
</style>
