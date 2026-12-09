<script setup lang="ts">
import { AlertTriangle, PauseCircle, ShieldBan, Sparkles, X } from 'lucide-vue-next'
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useActionDialog } from '~/composables/useActionDialog'

const { state, confirmDialog, cancelDialog } = useActionDialog()
const inputRef = ref<HTMLTextAreaElement | null>(null)

watch(
  () => state.open,
  async (isOpen) => {
    if (isOpen && state.mode === 'prompt') {
      await nextTick()
      inputRef.value?.focus()
    }
  },
)

function handleKeydown(e: KeyboardEvent) {
  if (!state.open) return
  if (e.key === 'Escape') {
    e.preventDefault()
    cancelDialog()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown)
})

function pickSuggestion(chip: string) {
  state.value = chip
  inputRef.value?.focus()
}
</script>

<template>
  <Teleport to="body">
    <Transition name="dlg-fade">
      <div
        v-if="state.open"
        class="dlg-backdrop"
        role="dialog"
        aria-modal="true"
        @click.self="cancelDialog"
      >
        <div class="dlg-card" :class="`tone-${state.tone}`">
          <div class="dlg-head">
            <div class="dlg-head-left">
              <span class="dlg-ico" :class="`tone-${state.tone}`">
                <ShieldBan v-if="state.tone === 'danger'" :size="19" />
                <PauseCircle v-else-if="state.tone === 'warn'" :size="19" />
                <Sparkles v-else :size="19" />
              </span>
              <div>
                <h3>{{ state.title }}</h3>
                <p v-if="state.subtitle" class="dlg-sub">{{ state.subtitle }}</p>
              </div>
            </div>
            <button type="button" class="dlg-close" aria-label="Fechar" @click="cancelDialog">
              <X :size="16" />
            </button>
          </div>

          <div class="dlg-body">
            <p v-if="state.description" class="dlg-desc">{{ state.description }}</p>

            <template v-if="state.mode === 'prompt'">
              <div v-if="state.suggestions.length > 0" class="dlg-chips">
                <button
                  v-for="chip in state.suggestions"
                  :key="chip"
                  type="button"
                  class="dlg-chip"
                  :class="{ active: state.value === chip }"
                  @click="pickSuggestion(chip)"
                >
                  {{ chip }}
                </button>
              </div>

              <label class="dlg-field">
                <span>Motivo (opcional)</span>
                <textarea
                  ref="inputRef"
                  v-model="state.value"
                  rows="3"
                  maxlength="240"
                  :placeholder="state.placeholder"
                />
              </label>
            </template>

            <div v-if="state.mode === 'alert'" class="dlg-alert-note">
              <AlertTriangle :size="15" />
              <span>Verifique os vínculos antes de tentar novamente.</span>
            </div>
          </div>

          <div class="dlg-foot">
            <button
              v-if="state.mode !== 'alert'"
              type="button"
              class="dlg-btn cancel"
              @click="cancelDialog"
            >
              {{ state.cancelLabel }}
            </button>
            <button
              type="button"
              class="dlg-btn confirm"
              :class="`tone-${state.tone}`"
              @click="confirmDialog"
            >
              {{ state.confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.dlg-backdrop {
  position: fixed;
  inset: 0;
  z-index: 260;
  background: rgba(0, 0, 0, 0.82);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.dlg-card {
  width: 100%;
  max-width: 460px;
  border-radius: 20px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 32px 90px rgba(0, 0, 0, 0.94);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.dlg-card.tone-gold {
  border-color: rgba(212, 173, 85, 0.42);
}

.dlg-card.tone-warn {
  border-color: rgba(232, 181, 79, 0.45);
}

.dlg-card.tone-danger {
  border-color: rgba(235, 111, 111, 0.42);
}

.dlg-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1.15rem 1.25rem 1rem;
  background: #111111;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
}

.dlg-head-left {
  display: flex;
  align-items: flex-start;
  gap: 0.78rem;
  min-width: 0;
}

.dlg-ico {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.dlg-ico.tone-gold {
  background: rgba(212, 173, 85, 0.14);
  border: 1px solid rgba(212, 173, 85, 0.36);
  color: #e6c473;
}

.dlg-ico.tone-warn {
  background: rgba(232, 181, 79, 0.14);
  border: 1px solid rgba(232, 181, 79, 0.38);
  color: #f0c66c;
}

.dlg-ico.tone-danger {
  background: rgba(235, 111, 111, 0.13);
  border: 1px solid rgba(235, 111, 111, 0.36);
  color: #f39595;
}

.dlg-head h3 {
  margin: 0;
  font-size: 1rem;
  font-weight: 800;
  color: #f6f3ec;
  line-height: 1.25;
}

.dlg-sub {
  margin: 0.22rem 0 0;
  font-size: 0.8rem;
  color: #d4ad55;
  font-weight: 600;
}

.dlg-close {
  width: 30px;
  height: 30px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: #0c0c0c;
  color: #9e988c;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.dlg-close:hover {
  color: #ffffff;
  border-color: rgba(255, 255, 255, 0.22);
}

.dlg-body {
  padding: 1.15rem 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.dlg-desc {
  margin: 0;
  font-size: 0.85rem;
  color: #b7b1a5;
  line-height: 1.5;
}

.dlg-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.42rem;
}

.dlg-chip {
  padding: 0.34rem 0.72rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #141414;
  color: #cfc9bc;
  font-family: inherit;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.dlg-chip:hover,
.dlg-chip.active {
  border-color: rgba(212, 173, 85, 0.58);
  background: rgba(212, 173, 85, 0.14);
  color: #f0cf80;
}

.dlg-field {
  display: flex;
  flex-direction: column;
  gap: 0.38rem;
}

.dlg-field span {
  font-size: 0.76rem;
  font-weight: 600;
  color: #9e988c;
}

.dlg-field textarea {
  width: 100%;
  padding: 0.74rem 0.88rem;
  border-radius: 13px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #050505;
  color: #f5f2eb;
  font-family: inherit;
  font-size: 0.86rem;
  line-height: 1.45;
  outline: none;
  resize: vertical;
}

.dlg-field textarea:focus {
  border-color: #d4ad55;
}

.dlg-alert-note {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.65rem 0.82rem;
  border-radius: 12px;
  background: rgba(232, 181, 79, 0.08);
  border: 1px solid rgba(232, 181, 79, 0.22);
  color: #e8be6b;
  font-size: 0.78rem;
}

.dlg-foot {
  display: flex;
  justify-content: flex-end;
  gap: 0.6rem;
  padding: 0.95rem 1.25rem 1.15rem;
  background: #090909;
  border-top: 1px solid rgba(255, 255, 255, 0.07);
}

.dlg-btn {
  padding: 0.65rem 1.15rem;
  border-radius: 999px;
  font-family: inherit;
  font-size: 0.83rem;
  font-weight: 700;
  cursor: pointer;
  transition: filter 0.15s ease, border-color 0.15s ease;
}

.dlg-btn.cancel {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #141414;
  color: #d4cec2;
}

.dlg-btn.cancel:hover {
  border-color: rgba(255, 255, 255, 0.28);
  color: #ffffff;
}

.dlg-btn.confirm.tone-gold {
  border: 0;
  background: linear-gradient(135deg, #e7c676, #d4ad55);
  color: #080808;
}

.dlg-btn.confirm.tone-warn {
  border: 0;
  background: linear-gradient(135deg, #f0c96f, #d69c32);
  color: #080808;
}

.dlg-btn.confirm.tone-danger {
  border: 0;
  background: linear-gradient(135deg, #e56a6a, #c84545);
  color: #ffffff;
}

.dlg-btn.confirm:hover {
  filter: brightness(1.07);
}

.dlg-fade-enter-active,
.dlg-fade-leave-active {
  transition: opacity 0.16s ease;
}

.dlg-fade-enter-from,
.dlg-fade-leave-to {
  opacity: 0;
}

@media (max-width: 520px) {
  .dlg-foot {
    flex-direction: column-reverse;
  }

  .dlg-btn {
    width: 100%;
    text-align: center;
  }
}
</style>
