export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  ssr: false,
  modules: ['@nuxt/ui', '@pinia/nuxt', '@nuxt/eslint', '@nuxt/test-utils/module'],
  css: ['~/assets/css/main.css'],
  // El diseño solo existe en claro: sin esto, Nuxt UI sigue el modo oscuro del sistema y deja campos oscuros.
  // La clave propia descarta una preferencia "sistema" guardada antes por el navegador.
  colorMode: { preference: 'light', fallback: 'light', storageKey: 'h3ga-modo-color' },
  devServer: {
    port: 3001,
  },
  runtimeConfig: {
    public: {
      apiBase: 'http://localhost:3000/api',
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'es' },
      title: 'H3GA | Seguros y Pensiones',
    },
  },
  typescript: { strict: true },
})