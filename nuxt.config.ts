// Despliegue estático: la dirección de la API se fija al generar el sitio con NUXT_PUBLIC_API_BASE
// (debe terminar en /api). Sin la variable se usa la de desarrollo local de abajo.
const apiBaseDeEntorno = process.env.NUXT_PUBLIC_API_BASE
if (apiBaseDeEntorno && !/\/api$/.test(apiBaseDeEntorno)) {
  throw new Error(`NUXT_PUBLIC_API_BASE debe terminar en /api (recibido: ${apiBaseDeEntorno})`)
}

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
      // Se sobrescribe con NUXT_PUBLIC_API_BASE. Solo la dirección de la API; sin secretos.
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