<script setup lang="ts">
import { Check, Loader2, Move, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-vue-next'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { OptimizedImageResult } from '~/utils/optimizeImage'

const props = withDefaults(
  defineProps<{
    file: File | null
    shape?: 'circle' | 'square' | 'wide'
    title?: string
    outputWidth?: number
    outputHeight?: number
  }>(),
  {
    shape: 'circle',
    title: 'Enquadrar Foto',
    outputWidth: 640,
    outputHeight: 640,
  },
)

const emit = defineEmits<{
  (e: 'cancel'): void
  (e: 'confirm', result: OptimizedImageResult): void
}>()

const viewW = computed(() => (props.shape === 'wide' ? 320 : 260))
const viewH = computed(() => (props.shape === 'wide' ? 180 : 260))

const imageUrl = ref('')
const imgEl = ref<HTMLImageElement | null>(null)
const natW = ref(0)
const natH = ref(0)
const zoom = ref(1)
const offsetX = ref(0)
const offsetY = ref(0)
const exporting = ref(false)
const loadErr = ref('')

// Arraste (mouse + toque via Pointer Events)
const dragging = ref(false)
let dragStartX = 0
let dragStartY = 0
let startOffsetX = 0
let startOffsetY = 0

const baseScale = computed(() => {
  if (!natW.value || !natH.value) return 1
  return Math.max(viewW.value / natW.value, viewH.value / natH.value)
})

const dispW = computed(() => natW.value * baseScale.value * zoom.value)
const dispH = computed(() => natH.value * baseScale.value * zoom.value)

function clampOffsets() {
  const maxX = Math.max(0, (dispW.value - viewW.value) / 2)
  const maxY = Math.max(0, (dispH.value - viewH.value) / 2)
  offsetX.value = Math.min(maxX, Math.max(-maxX, offsetX.value))
  offsetY.value = Math.min(maxY, Math.max(-maxY, offsetY.value))
}

watch(zoom, () => clampOffsets())

function revokeUrl() {
  if (imageUrl.value) {
    URL.revokeObjectURL(imageUrl.value)
    imageUrl.value = ''
  }
}

watch(
  () => props.file,
  (nextFile) => {
    revokeUrl()
    loadErr.value = ''
    imgEl.value = null
    natW.value = 0
    natH.value = 0
    zoom.value = 1
    offsetX.value = 0
    offsetY.value = 0

    if (!nextFile) return
    if (!nextFile.type.startsWith('image/')) {
      loadErr.value = 'Selecione uma imagem válida (JPG, PNG ou WebP).'
      return
    }
    if (nextFile.size > 25 * 1024 * 1024) {
      loadErr.value = 'A imagem excede 25 MB.'
      return
    }

    const url = URL.createObjectURL(nextFile)
    imageUrl.value = url
    const img = new Image()
    img.onload = () => {
      imgEl.value = img
      natW.value = img.naturalWidth || img.width
      natH.value = img.naturalHeight || img.height
      // Posiciona levemente para cima em retratos verticais para enquadrar melhor o rosto logo ao abrir
      if (natH.value > natW.value * 1.15 && props.shape === 'circle') {
        const extraY = (natH.value * baseScale.value - viewH.value) / 2
        offsetY.value = Math.round(extraY * 0.35)
      }
      clampOffsets()
    }
    img.onerror = () => {
      loadErr.value = 'Não foi possível abrir esta imagem.'
    }
    img.src = url
  },
  { immediate: true },
)

onBeforeUnmount(() => revokeUrl())

function onPointerDown(e: PointerEvent) {
  if (!natW.value) return
  dragging.value = true
  dragStartX = e.clientX
  dragStartY = e.clientY
  startOffsetX = offsetX.value
  startOffsetY = offsetY.value
  ;(e.currentTarget as HTMLElement)?.setPointerCapture?.(e.pointerId)
}

function onPointerMove(e: PointerEvent) {
  if (!dragging.value) return
  offsetX.value = startOffsetX + (e.clientX - dragStartX)
  offsetY.value = startOffsetY + (e.clientY - dragStartY)
  clampOffsets()
}

function onPointerUp() {
  dragging.value = false
}

function adjustZoom(delta: number) {
  zoom.value = Number(Math.min(3, Math.max(1, zoom.value + delta)).toFixed(2))
}

function resetPosition() {
  zoom.value = 1
  offsetX.value = 0
  offsetY.value = 0
  clampOffsets()
}

async function handleConfirm() {
  if (!imgEl.value || !natW.value || exporting.value) return
  exporting.value = true

  try {
    const outW = props.outputWidth
    const outH = props.outputHeight
    const scale = baseScale.value * zoom.value

    const imgLeft = viewW.value / 2 + offsetX.value - dispW.value / 2
    const imgTop = viewH.value / 2 + offsetY.value - dispH.value / 2

    const sx = Math.max(0, -imgLeft / scale)
    const sy = Math.max(0, -imgTop / scale)
    const sw = Math.min(natW.value - sx, viewW.value / scale)
    const sh = Math.min(natH.value - sy, viewH.value / scale)

    const canvas = document.createElement('canvas')
    canvas.width = outW
    canvas.height = outH
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      loadErr.value = 'Erro ao processar o recorte no navegador.'
      return
    }

    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(imgEl.value, sx, sy, sw, sh, 0, 0, outW, outH)

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/webp', 0.88)
    })

    if (blob && blob.type === 'image/webp') {
      emit('confirm', { blob, contentType: 'image/webp', ext: 'webp' })
      return
    }

    const jpgBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.88)
    })
    if (jpgBlob) {
      emit('confirm', { blob: jpgBlob, contentType: 'image/jpeg', ext: 'jpg' })
    }
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="file" class="crop-backdrop" role="dialog" aria-modal="true" @click.self="emit('cancel')">
      <div class="crop-card">
        <div class="crop-head">
          <div>
            <h3>{{ title }}</h3>
            <p><Move :size="12" /> Arraste a foto e ajuste o zoom para enquadrar perfeitamente.</p>
          </div>
          <button type="button" class="close-btn" aria-label="Cancelar" @click="emit('cancel')">
            <X :size="16" />
          </button>
        </div>

        <div class="crop-body">
          <p v-if="loadErr" class="msg-err">{{ loadErr }}</p>

          <template v-else>
            <div class="stage-wrap">
              <div
                class="viewport"
                :class="[shape, { dragging }]"
                :style="{ width: `${viewW}px`, height: `${viewH}px` }"
                @pointerdown="onPointerDown"
                @pointermove="onPointerMove"
                @pointerup="onPointerUp"
                @pointercancel="onPointerUp"
              >
                <img
                  v-if="imageUrl && natW"
                  :src="imageUrl"
                  alt="Prévia do enquadramento"
                  draggable="false"
                  class="crop-img"
                  :style="{
                    width: `${dispW}px`,
                    height: `${dispH}px`,
                    transform: `translate(calc(-50% + ${offsetX}px), calc(-50% + ${offsetY}px))`,
                  }"
                />
                <div class="guide-ring" :class="shape" />
              </div>
            </div>

            <!-- Controle de Zoom -->
            <div class="zoom-row">
              <button type="button" class="zoom-btn" aria-label="Diminuir zoom" @click="adjustZoom(-0.15)">
                <ZoomOut :size="15" />
              </button>
              <input v-model.number="zoom" type="range" min="1" max="3" step="0.02" class="zoom-slider" />
              <button type="button" class="zoom-btn" aria-label="Aumentar zoom" @click="adjustZoom(0.15)">
                <ZoomIn :size="15" />
              </button>
              <button type="button" class="zoom-btn" title="Centralizar" @click="resetPosition">
                <RotateCcw :size="14" />
              </button>
            </div>
          </template>

          <div class="crop-actions">
            <button type="button" class="btn-cancel" @click="emit('cancel')">Cancelar</button>
            <button
              v-if="!loadErr"
              type="button"
              class="pill-primary sm"
              :disabled="!natW || exporting"
              @click="handleConfirm"
            >
              <Loader2 v-if="exporting" :size="14" class="spin" />
              <Check v-else :size="14" />
              <span>{{ exporting ? 'Salvando...' : 'Usar este enquadramento' }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.crop-backdrop {
  position: fixed;
  inset: 0;
  z-index: 150;
  background: rgba(0, 0, 0, 0.85);
  backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.crop-card {
  width: 100%;
  max-width: 440px;
  border-radius: 18px;
  background: #0c0c0c;
  border: 1px solid rgba(212, 173, 85, 0.45);
  box-shadow: 0 30px 90px rgba(0, 0, 0, 0.95);
  overflow: hidden;
}

.crop-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1.15rem 1.25rem;
  background: #111111;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.crop-head h3 {
  margin: 0;
  font-size: 1rem;
}

.crop-head p {
  margin: 0.25rem 0 0;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.76rem;
  color: var(--ink-muted);
}

.close-btn {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: var(--ink-muted);
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.crop-body {
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.stage-wrap {
  display: flex;
  justify-content: center;
  padding: 0.75rem;
  border-radius: 14px;
  background: #040404;
  border: 1px solid rgba(255, 255, 255, 0.07);
}

.viewport {
  position: relative;
  overflow: hidden;
  background: #000000;
  touch-action: none;
  user-select: none;
  cursor: grab;
  max-width: 100%;
}

.viewport.dragging {
  cursor: grabbing;
}

.viewport.circle {
  border-radius: 999px;
}

.viewport.square {
  border-radius: 18px;
}

.viewport.wide {
  border-radius: 12px;
}

.crop-img {
  position: absolute;
  top: 50%;
  left: 50%;
  max-width: none;
  max-height: none;
  pointer-events: none;
}

.guide-ring {
  position: absolute;
  inset: 0;
  pointer-events: none;
  border: 2px solid rgba(212, 173, 85, 0.78);
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.45);
}

.guide-ring.circle {
  border-radius: 999px;
}

.guide-ring.square {
  border-radius: 18px;
}

.guide-ring.wide {
  border-radius: 12px;
}

.zoom-row {
  display: flex;
  align-items: center;
  gap: 0.55rem;
}

.zoom-btn {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #050505;
  color: var(--ink);
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.zoom-btn:hover {
  border-color: var(--gold);
  color: var(--gold-light);
}

.zoom-slider {
  flex: 1;
  accent-color: var(--gold);
  cursor: pointer;
}

.crop-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.55rem;
}

.btn-cancel {
  padding: 0.55rem 0.95rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: var(--ink-muted);
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.pill-primary.sm {
  padding: 0.56rem 1.05rem;
  font-size: 0.8rem;
}

.msg-err {
  margin: 0;
  padding: 0.72rem 0.9rem;
  border-radius: 9px;
  background: rgba(226, 114, 114, 0.12);
  border: 1px solid rgba(226, 114, 114, 0.4);
  color: #f6b0b0;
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
