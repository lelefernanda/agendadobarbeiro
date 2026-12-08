<script setup lang="ts">
import { CheckCircle2, Loader2, Save, SlidersHorizontal } from 'lucide-vue-next'
import { reactive, ref, watch } from 'vue'
import ProfileSettingsCard from '~/components/shared/ProfileSettingsCard.vue'
import type { ProfileRow } from '~/composables/useAuth'
import { useSupabase } from '~/composables/useSupabase'
import type { Database } from '~/types/database.types'

type PlatformSettingsRow = Database['public']['Tables']['platform_settings']['Row']

const props = defineProps<{
  settings: PlatformSettingsRow | null
}>()

const emit = defineEmits<{
  (e: 'profileUpdated', profile: ProfileRow): void
  (e: 'settingsUpdated', settings: PlatformSettingsRow): void
}>()

const saving = ref(false)
const saveMsg = ref('')
const saveErr = ref('')

const form = reactive({
  platform_name: 'Agenda do Barbeiro',
  public_site_url: 'https://agendadobarbeiro-five.vercel.app',
  commercial_whatsapp: '5519982659293',
  support_email: '',
  owner_password_prefix: 'BRB',
  barber_password_prefix: 'BAR',
  credentials_footer_note: 'Se precisar trocar alguma senha no futuro, basta me avisar que eu atualizo na hora.',
})

watch(
  () => props.settings,
  (s) => {
    if (!s) return
    form.platform_name = s.platform_name
    form.public_site_url = s.public_site_url || 'https://agendadobarbeiro-five.vercel.app'
    form.commercial_whatsapp = s.commercial_whatsapp
    form.support_email = s.support_email
    form.owner_password_prefix = s.owner_password_prefix
    form.barber_password_prefix = s.barber_password_prefix
    form.credentials_footer_note = s.credentials_footer_note
  },
  { immediate: true },
)

async function handleSavePlatformSettings() {
  if (saving.value) return
  saving.value = true
  saveMsg.value = ''
  saveErr.value = ''

  try {
    const supabase = useSupabase()
    const cleanOwnerPrefix =
      form.owner_password_prefix.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'BRB'
    const cleanBarberPrefix =
      form.barber_password_prefix.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'BAR'

    const cleanSiteUrl =
      form.public_site_url.trim().replace(/\/+$/, '') || 'https://agendadobarbeiro-five.vercel.app'

    const { data, error } = await supabase
      .from('platform_settings')
      .upsert(
        {
          id: 1,
          platform_name: form.platform_name.trim() || 'Agenda do Barbeiro',
          public_site_url: cleanSiteUrl,
          commercial_whatsapp: form.commercial_whatsapp.replace(/\D/g, '') || '5519982659293',
          support_email: form.support_email.trim(),
          owner_password_prefix: cleanOwnerPrefix,
          barber_password_prefix: cleanBarberPrefix,
          credentials_footer_note: form.credentials_footer_note.trim(),
        },
        { onConflict: 'id' },
      )
      .select('*')
      .single()

    if (error || !data) {
      saveErr.value = error?.message || 'Erro ao salvar configurações da plataforma.'
      return
    }

    emit('settingsUpdated', data)
    saveMsg.value = 'Configurações globais da plataforma salvas!'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="master-settings-root">
    <!-- 1. Perfil pessoal da Master + Troca da própria senha -->
    <ProfileSettingsCard
      :allow-self-password-change="true"
      bio-placeholder="Ex.: Fundadora • Agenda do Barbeiro"
      @updated="emit('profileUpdated', $event)"
    />

    <!-- 2. Configurações Globais da Plataforma (exclusivo Master) -->
    <section class="settings-card">
      <div class="card-header">
        <div>
          <h3><SlidersHorizontal :size="16" /> Preferências da Plataforma</h3>
          <p>Defina o padrão das senhas geradas, contato comercial e rodapé das mensagens de acesso.</p>
        </div>
      </div>

      <form class="settings-form" @submit.prevent="handleSavePlatformSettings">
        <div class="form-grid">
          <label class="field">
            <span>Nome da plataforma</span>
            <input v-model="form.platform_name" type="text" required placeholder="Agenda do Barbeiro" />
          </label>

          <label class="field">
            <span>Link oficial do sistema (enviado nas mensagens)</span>
            <input
              v-model="form.public_site_url"
              type="url"
              required
              placeholder="https://agendadobarbeiro-five.vercel.app"
            />
          </label>

          <label class="field">
            <span>WhatsApp comercial (somente números com DDI)</span>
            <input v-model="form.commercial_whatsapp" type="text" required placeholder="5519982659293" />
          </label>

          <label class="field">
            <span>E-mail de suporte / administrativo</span>
            <input v-model="form.support_email" type="email" required placeholder="seu@email.com" />
          </label>

          <div class="prefix-grid">
            <label class="field">
              <span>Prefixo senha Donos</span>
              <input v-model="form.owner_password_prefix" type="text" maxlength="6" required placeholder="BRB" />
            </label>
            <label class="field">
              <span>Prefixo senha Barbeiros</span>
              <input v-model="form.barber_password_prefix" type="text" maxlength="6" required placeholder="BAR" />
            </label>
          </div>

          <label class="field full">
            <span>Mensagem de rodapé ao enviar acessos / senhas</span>
            <textarea
              v-model="form.credentials_footer_note"
              rows="2"
              placeholder="Mensagem incluída no final do texto enviado por E-mail ou WhatsApp"
            />
          </label>
        </div>

        <p v-if="saveErr" class="msg-err">{{ saveErr }}</p>
        <p v-if="saveMsg" class="msg-ok"><CheckCircle2 :size="14" /> {{ saveMsg }}</p>

        <div>
          <button type="submit" class="pill-primary sm" :disabled="saving">
            <Loader2 v-if="saving" :size="14" class="spin" />
            <Save v-else :size="14" />
            <span>{{ saving ? 'Salvando...' : 'Salvar Preferências da Plataforma' }}</span>
          </button>
        </div>
      </form>
    </section>
  </div>
</template>

<style scoped>
.master-settings-root {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.settings-card {
  padding: clamp(1.1rem, 3vw, 1.5rem);
  border-radius: 16px;
  background: #0c0c0c;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
}

.card-header h3 {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.48rem;
  font-size: 1rem;
  color: var(--ink);
}

.card-header p {
  margin: 0.25rem 0 0;
  font-size: 0.78rem;
  color: var(--ink-muted);
}

.settings-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.form-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.9rem;
}

@media (min-width: 640px) {
  .form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .field.full {
    grid-column: span 2;
  }
}

.prefix-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.75rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.36rem;
  min-width: 0;
}

.field span {
  font-size: 0.74rem;
  color: var(--ink-muted);
}

.field input,
.field textarea {
  width: 100%;
  min-width: 0;
  padding: 0.74rem 0.9rem;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: #050505;
  color: var(--ink);
  font-family: inherit;
  font-size: 0.86rem;
  outline: none;
  resize: vertical;
}

.field input:focus,
.field textarea:focus {
  border-color: var(--gold);
}

.pill-primary.sm {
  padding: 0.6rem 1.15rem;
  font-size: 0.82rem;
}

.msg-err {
  margin: 0;
  padding: 0.72rem 0.9rem;
  border-radius: 10px;
  background: rgba(226, 114, 114, 0.12);
  border: 1px solid rgba(226, 114, 114, 0.4);
  color: #f6b0b0;
  font-size: 0.82rem;
}

.msg-ok {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.72rem 0.9rem;
  border-radius: 10px;
  background: rgba(82, 209, 152, 0.12);
  border: 1px solid rgba(82, 209, 152, 0.4);
  color: #8ceec0;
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
