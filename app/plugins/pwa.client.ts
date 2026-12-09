export default defineNuxtPlugin(() => {
  if (!import.meta.client) return
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Falha silenciosa em ambientes sem suporte a SW
      })
    })
  }
})
