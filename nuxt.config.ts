// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    supabaseSecretKey: '',
    public: {
      supabaseUrl: '',
      supabasePublishableKey: '',
      siteUrl: 'https://agendadobarbeiro-five.vercel.app',
    },
  },
  app: {
    head: {
      htmlAttrs: {
        lang: 'pt-BR',
      },
      title: 'Agenda do Barbeiro — Sistema para Barbearias',
      meta: [
        {
          name: 'description',
          content:
            'Gestão e agendamento criados para barbearias. Página exclusiva da sua marca, fluxo de caixa, área individual por barbeiro e agendamentos direto no WhatsApp.',
        },
        { name: 'theme-color', content: '#000000' },
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap',
        },
      ],
    },
  },
})
