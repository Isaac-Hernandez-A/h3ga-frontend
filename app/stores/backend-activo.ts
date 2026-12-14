import { defineStore } from 'pinia'
import { esEntornoDesarrollo } from '~/utils/entorno-desarrollo'

type Backend = 'original' | 'gestion' | 'ninguno'
const CLAVE = 'h3ga.backend-activo'

export const useBackendActivoStore = defineStore('backend-activo', () => {
  function leer(): Backend {
    if (!esEntornoDesarrollo() && !useRuntimeConfig().public.gestionApiBase) return 'original'
    try {
      const valor = sessionStorage.getItem(CLAVE)
      return valor === 'gestion' || valor === 'ninguno' ? valor : 'original'
    }
    catch { return 'original' }
  }
  const activo = ref<Backend>(leer())
  function seleccionar(valor: Backend) {
    activo.value = esEntornoDesarrollo() || !!useRuntimeConfig().public.gestionApiBase ? valor : 'original'
    try { sessionStorage.setItem(CLAVE, activo.value) }
    catch { /* La selección permanece en memoria. */ }
  }
  return { activo, seleccionar }
})
