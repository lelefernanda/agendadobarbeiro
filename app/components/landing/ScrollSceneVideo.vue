<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = withDefaults(
  defineProps<{
    src: string
    poster?: string
    alt: string
    eager?: boolean
  }>(),
  {
    poster: '',
    eager: false,
  },
)

const videoRef = ref<HTMLVideoElement | null>(null)
let observer: IntersectionObserver | null = null

function safePlay(el: HTMLVideoElement) {
  el.muted = true
  const playPromise = el.play()
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch(() => {
      // Autoplay fallback handled silently if browser restricts
    })
  }
}

onMounted(() => {
  const el = videoRef.value
  if (!el) return

  if (props.eager) {
    safePlay(el)
  }

  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            safePlay(el)
          } else {
            el.pause()
          }
        }
      },
      { rootMargin: '250px 0px 250px 0px' },
    )
    observer.observe(el)
  } else {
    safePlay(el)
  }
})

onBeforeUnmount(() => {
  observer?.disconnect()
  videoRef.value?.pause()
})
</script>

<template>
  <figure class="scene-banner" :aria-label="alt">
    <div class="scene-fade-y">
      <div class="scene-viewport">
        <video
          ref="videoRef"
          class="scene-video"
          :src="src"
          :poster="poster"
          :preload="eager ? 'auto' : 'metadata'"
          autoplay
          muted
          loop
          playsinline
        />
      </div>
    </div>
  </figure>
</template>

<style scoped>
.scene-banner {
  position: relative;
  margin: 0;
  width: 100%;
  height: clamp(240px, 34vw, 480px);
  border: 0;
  border-radius: 0;
  overflow: hidden;
  background: transparent;
}

.scene-fade-y {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  /* Suaviza topo e base para fundir perfeitamente no preto #000000 da página */
  -webkit-mask-image: linear-gradient(180deg, transparent 0%, #000 12%, #000 88%, transparent 100%);
  mask-image: linear-gradient(180deg, transparent 0%, #000 12%, #000 88%, transparent 100%);
}

.scene-viewport {
  position: relative;
  width: min(100%, 1080px);
  height: 100%;
  overflow: hidden;
  /* Suaviza as extremidades laterais para fundir sem nenhuma linha de corte */
  -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 4%, #000 96%, transparent 100%);
  mask-image: linear-gradient(90deg, transparent 0%, #000 4%, #000 96%, transparent 100%);
}

@media (min-width: 768px) {
  .scene-viewport {
    -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 10%, #000 90%, transparent 100%);
    mask-image: linear-gradient(90deg, transparent 0%, #000 10%, #000 90%, transparent 100%);
  }
}

.scene-video {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  object-position: center;
}
</style>
