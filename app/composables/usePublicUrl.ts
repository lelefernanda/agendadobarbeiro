const DEFAULT_PRODUCTION_URL = 'https://agendadobarbeiro-five.vercel.app'

function isLocalOrigin(origin: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|192\.168\.|10\.)/i.test(origin)
}

function stripTrailingSlash(url: string): string {
  return url.trim().replace(/\/+$/, '')
}

export function usePublicUrl() {
  const config = useRuntimeConfig()

  function getBaseUrl(configuredUrl?: string | null): string {
    const custom = configuredUrl?.trim()
    if (custom && !isLocalOrigin(custom)) {
      return stripTrailingSlash(custom)
    }

    if (import.meta.client && window.location?.origin && !isLocalOrigin(window.location.origin)) {
      return stripTrailingSlash(window.location.origin)
    }

    const envUrl = String(config.public.siteUrl || '').trim()
    if (envUrl && !isLocalOrigin(envUrl)) {
      return stripTrailingSlash(envUrl)
    }

    return DEFAULT_PRODUCTION_URL
  }

  return {
    getBaseUrl,
  }
}
