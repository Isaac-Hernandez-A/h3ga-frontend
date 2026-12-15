
import { defineStore } from 'pinia'
import type { GestionPerfil } from '~/types/gestion-sesion'
import { crearGestionApi } from '~/utils/gestion-api'
import { ApiError } from '~/utils/api-error'
import { useSessionStore } from '~/stores/session'

function perfilValido(valor: unknown): valor is GestionPerfil {
  if (!valor || typeof valor !== 'object') return false

  const u = valor as Partial<GestionPerfil>

  return typeof u.id === 'string' && !!u.id
    && typeof u.nombre === 'string'
    && typeof u.apellido_paterno === 'string'
    && (typeof u.apellido_materno === 'string' || u.apellido_materno === null)
    && typeof u.correo_electronico === 'string'
    && typeof u.rol_id === 'number'
    && u.activo === true
    && typeof u.roles?.nombre === 'string'
    && !!u.roles.nombre
}

export const useGestionSessionStore = defineStore('gestion-session', () => {
  const sesion = useSessionStore()

  const usuario = ref<GestionPerfil | null>(null)

  const token = computed(() => sesion.token)
  const expiraEn = computed(() => sesion.expiraEn)
  const estaVigente = computed(() => sesion.estaVigente)
  const rol = computed(() => usuario.value?.roles.nombre ?? null)

  let generacion = 0

  watch(token, () => {
    generacion++
    usuario.value = null
  }, { flush: 'sync' })

  async function cargarPerfil() {
    if (!sesion.verificarVigencia() || !sesion.token) {
      usuario.value = null
      return
    }

    const intento = ++generacion
    const tokenActual = sesion.token

    const base = useRuntimeConfig().public.apiBase
    const api = crearGestionApi(base, () => tokenActual)

    const perfil = await api.get<GestionPerfil>('/auth/me')

    if (intento !== generacion || sesion.token !== tokenActual) return

    if (!sesion.verificarVigencia()) return

    if (!perfilValido(perfil) || perfil.id !== sesion.usuario?.id) {
      usuario.value = null
      throw new ApiError(401, 'No se pudo confirmar el perfil del usuario.')
    }

    usuario.value = perfil
  }

  async function iniciarSesion(correo: string, contrasena: string) {
    await sesion.iniciarSesion(correo, contrasena)
    await cargarPerfil()
  }

  function cerrarSesion() {
    generacion++
    usuario.value = null
    return sesion.cerrarSesion()
  }

  function verificarVigencia(): boolean {
    return sesion.verificarVigencia()
  }

  return {
    token,
    usuario,
    rol,
    expiraEn,
    estaVigente,
    iniciarSesion,
    cerrarSesion,
    verificarVigencia,
    cargarPerfil,
  }
})
