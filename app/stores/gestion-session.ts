import { defineStore } from 'pinia'
import type { GestionLoginRespuesta, GestionPerfil, GestionSesion } from '~/types/gestion-sesion'
import { crearGestionApi } from '~/utils/gestion-api'
import { ApiError } from '~/utils/api-error'

const CLAVE = 'h3ga.gestion.sesion'

function expiracion(token: string): number | null {
  try {
    const partes = token.split('.')
    if (partes.length !== 3 || !partes[1]) return null
    const carga: unknown = JSON.parse(atob(partes[1].replace(/-/g, '+').replace(/_/g, '/')))
    if (!carga || typeof carga !== 'object' || !('exp' in carga) || typeof carga.exp !== 'number' || !Number.isFinite(carga.exp) || carga.exp <= 0) return null
    const fecha = carga.exp * 1000
    return Number.isSafeInteger(fecha) ? fecha : null
  }
  catch { return null }
}

function perfilValido(valor: unknown): valor is GestionPerfil {
  if (!valor || typeof valor !== 'object') return false
  const u = valor as Partial<GestionPerfil>
  return typeof u.id === 'string' && !!u.id && typeof u.nombre === 'string'
    && typeof u.apellido_paterno === 'string' && (typeof u.apellido_materno === 'string' || u.apellido_materno === null)
    && typeof u.correo_electronico === 'string' && typeof u.rol_id === 'number'
    && u.activo === true && typeof u.roles?.nombre === 'string' && !!u.roles.nombre
}

function leerGuardada(): GestionSesion | null {
  try {
    const crudo = sessionStorage.getItem(CLAVE)
    if (!crudo) return null
    const dato = JSON.parse(crudo) as Partial<GestionSesion>
    const exp = typeof dato.token === 'string' ? expiracion(dato.token) : null
    if (!exp || exp !== dato.expiraEn || exp <= Date.now() || !perfilValido(dato.usuario)) {
      sessionStorage.removeItem(CLAVE)
      return null
    }
    return { token: dato.token!, usuario: dato.usuario, expiraEn: exp }
  }
  catch { return null }
}

export const useGestionSessionStore = defineStore('gestion-session', () => {
  const token = ref<string | null>(null)
  const usuario = ref<GestionPerfil | null>(null)
  const expiraEn = ref<number | null>(null)
  const rol = computed(() => usuario.value?.roles.nombre ?? null)
  const estaVigente = computed(() => token.value !== null && usuario.value !== null && expiraEn.value !== null && Date.now() < expiraEn.value)
  let temporizador: ReturnType<typeof setTimeout> | null = null
  let generacion = 0

  function guardar(sesion: GestionSesion | null) {
    try {
      if (sesion) sessionStorage.setItem(CLAVE, JSON.stringify(sesion))
      else sessionStorage.removeItem(CLAVE)
    }
    catch { /* La sesión permanece solo en memoria. */ }
  }

  function cerrarSesion() {
    generacion++
    if (temporizador) clearTimeout(temporizador)
    temporizador = null
    token.value = null
    usuario.value = null
    expiraEn.value = null
    guardar(null)
  }

  function programarVencimiento() {
    if (temporizador) clearTimeout(temporizador)
    if (expiraEn.value === null) return
    const restante = expiraEn.value - Date.now()
    if (restante <= 0) { cerrarSesion(); return }
    temporizador = setTimeout(programarVencimiento, Math.min(restante, 2_147_483_647))
  }

  function establecer(sesion: GestionSesion) {
    token.value = sesion.token
    usuario.value = sesion.usuario
    expiraEn.value = sesion.expiraEn
    guardar(sesion)
    programarVencimiento()
  }

  function verificarVigencia(): boolean {
    if (estaVigente.value && expiraEn.value !== null && Date.now() < expiraEn.value) return true
    if (token.value) cerrarSesion()
    return false
  }

  async function iniciarSesion(correo: string, contrasena: string) {
    cerrarSesion()
    const intento = generacion
    const base = useRuntimeConfig().public.gestionApiBase
    const anonima = crearGestionApi(base, () => null)
    const respuesta = await anonima.post<GestionLoginRespuesta>('/auth/login', { correo_electronico: correo, contrasena })
    const nuevoToken = respuesta?.access_token
    const exp = typeof nuevoToken === 'string' ? expiracion(nuevoToken) : null
    if (!exp || exp <= Date.now()) throw new ApiError(401, 'El token de Gestión no tiene una expiración válida.')
    const autenticada = crearGestionApi(base, () => nuevoToken)
    const perfil = await autenticada.get<GestionPerfil>('/auth/me')
    if (!perfilValido(perfil) || perfil.id !== respuesta.usuario?.id || exp <= Date.now()) throw new ApiError(401, 'No se pudo confirmar el perfil de Gestión.')
    if (intento !== generacion) return
    establecer({ token: nuevoToken, usuario: perfil, expiraEn: exp })
  }

  const guardada = leerGuardada()
  if (guardada) establecer(guardada)

  return { token, usuario, rol, expiraEn, estaVigente, iniciarSesion, cerrarSesion, verificarVigencia }
})
