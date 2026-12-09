import { reactive } from 'vue'

export type DialogTone = 'gold' | 'warn' | 'danger'
export type DialogMode = 'prompt' | 'confirm' | 'alert'

export interface PromptOptions {
  title: string
  subtitle?: string
  description?: string
  placeholder?: string
  initialValue?: string
  suggestions?: string[]
  confirmLabel?: string
  cancelLabel?: string
  tone?: DialogTone
}

export interface ConfirmOptions {
  title: string
  subtitle?: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: DialogTone
}

export interface AlertOptions {
  title: string
  description: string
  confirmLabel?: string
  tone?: DialogTone
}

interface DialogState {
  open: boolean
  mode: DialogMode
  tone: DialogTone
  title: string
  subtitle: string
  description: string
  placeholder: string
  value: string
  suggestions: string[]
  confirmLabel: string
  cancelLabel: string
}

const state = reactive<DialogState>({
  open: false,
  mode: 'confirm',
  tone: 'gold',
  title: '',
  subtitle: '',
  description: '',
  placeholder: '',
  value: '',
  suggestions: [],
  confirmLabel: 'Confirmar',
  cancelLabel: 'Cancelar',
})

let resolver: ((result: string | boolean | null) => void) | null = null

function finish(result: string | boolean | null) {
  const fn = resolver
  resolver = null
  state.open = false
  if (fn) fn(result)
}

export function useActionDialog() {
  function askPrompt(opts: PromptOptions): Promise<string | null> {
    if (resolver) finish(null)
    state.mode = 'prompt'
    state.tone = opts.tone ?? 'gold'
    state.title = opts.title
    state.subtitle = opts.subtitle ?? ''
    state.description = opts.description ?? ''
    state.placeholder = opts.placeholder ?? 'Digite o motivo (opcional)...'
    state.value = opts.initialValue ?? ''
    state.suggestions = opts.suggestions ?? []
    state.confirmLabel = opts.confirmLabel ?? 'Confirmar'
    state.cancelLabel = opts.cancelLabel ?? 'Cancelar'
    state.open = true

    return new Promise<string | null>((resolve) => {
      resolver = (res) => resolve(typeof res === 'string' ? res : null)
    })
  }

  function askConfirm(opts: ConfirmOptions): Promise<boolean> {
    if (resolver) finish(false)
    state.mode = 'confirm'
    state.tone = opts.tone ?? 'danger'
    state.title = opts.title
    state.subtitle = opts.subtitle ?? ''
    state.description = opts.description ?? ''
    state.placeholder = ''
    state.value = ''
    state.suggestions = []
    state.confirmLabel = opts.confirmLabel ?? 'Confirmar'
    state.cancelLabel = opts.cancelLabel ?? 'Cancelar'
    state.open = true

    return new Promise<boolean>((resolve) => {
      resolver = (res) => resolve(res === true)
    })
  }

  function showAlert(opts: AlertOptions): Promise<void> {
    if (resolver) finish(null)
    state.mode = 'alert'
    state.tone = opts.tone ?? 'warn'
    state.title = opts.title
    state.subtitle = ''
    state.description = opts.description
    state.placeholder = ''
    state.value = ''
    state.suggestions = []
    state.confirmLabel = opts.confirmLabel ?? 'Entendi'
    state.cancelLabel = ''
    state.open = true

    return new Promise<void>((resolve) => {
      resolver = () => resolve()
    })
  }

  function confirmDialog() {
    if (state.mode === 'prompt') {
      finish(state.value)
    } else if (state.mode === 'confirm') {
      finish(true)
    } else {
      finish(null)
    }
  }

  function cancelDialog() {
    if (state.mode === 'prompt') {
      finish(null)
    } else if (state.mode === 'confirm') {
      finish(false)
    } else {
      finish(null)
    }
  }

  return {
    state,
    askPrompt,
    askConfirm,
    showAlert,
    confirmDialog,
    cancelDialog,
  }
}
