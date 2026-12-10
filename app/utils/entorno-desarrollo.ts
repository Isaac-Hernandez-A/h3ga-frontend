// Nuxt sustituye esta expresión durante la compilación de producción.
export function esEntornoDesarrollo(): boolean {
  return import.meta.dev
}
