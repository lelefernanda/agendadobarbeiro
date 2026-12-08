<script setup lang="ts">
import { X } from 'lucide-vue-next'
import { onBeforeUnmount, watch } from 'vue'
import AccessRequestForm from '~/components/landing/AccessRequestForm.vue'
import { useI18n } from '~/composables/useI18n'

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

const { t } = useI18n()

function onKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}

watch(
  () => props.open,
  (isOpen) => {
    if (!import.meta.client) return
    if (isOpen) {
      document.body.style.overflow = 'hidden'
      window.addEventListener('keydown', onKeyDown)
    } else {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKeyDown)
    }
  },
)

onBeforeUnmount(() => {
  if (!import.meta.client) return
  document.body.style.overflow = ''
  window.removeEventListener('keydown', onKeyDown)
})
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="modal-backdrop" role="dialog" aria-modal="true" @click.self="emit('close')">
      <div class="modal-card">
        <div class="modal-header">
          <div>
            <h3>{{ t.form.modalTitle }}</h3>
            <p>{{ t.form.modalSubtitle }}</p>
          </div>
          <button type="button" class="close-btn" :aria-label="t.form.closeModal" @click="emit('close')">
            <X :size="18" />
          </button>
        </div>
        <div class="modal-body">
          <AccessRequestForm :flat="true" />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: rgba(0, 0, 0, 0.76);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem 1.15rem;
}

.modal-card {
  position: relative;
  width: 100%;
  max-width: 600px;
  max-height: 82vh;
  display: flex;
  flex-direction: column;
  border-radius: 20px;
  background: #13141a;
  border: 1px solid rgba(212, 173, 85, 0.42);
  box-shadow:
    0 32px 90px rgba(0, 0, 0, 0.92),
    0 0 42px rgba(212, 173, 85, 0.1),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  overflow: hidden;
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.25rem 1.35rem 1.05rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);
  background: #171820;
  flex-shrink: 0;
}

.modal-header h3 {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 700;
  line-height: 1.25;
  color: var(--ink);
}

.modal-header p {
  margin: 0.35rem 0 0;
  font-size: 0.82rem;
  line-height: 1.45;
  color: var(--ink-muted);
}

.modal-body {
  padding: 1.25rem 1.35rem 1.5rem;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.close-btn {
  width: 36px;
  height: 36px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.06);
  color: var(--ink);
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: border-color 0.2s ease, color 0.2s ease;
}

.close-btn:hover {
  border-color: var(--gold);
  color: var(--gold-light);
}

@media (min-width: 640px) {
  .modal-header {
    padding: 1.45rem 1.75rem 1.2rem;
  }
  .modal-body {
    padding: 1.45rem 1.75rem 1.75rem;
  }
  .modal-header h3 {
    font-size: 1.28rem;
  }
}
</style>
