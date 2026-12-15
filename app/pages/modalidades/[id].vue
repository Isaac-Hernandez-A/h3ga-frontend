<script setup lang="ts">
import SeccionModalidad from '~/components/modalidades/Seccion.vue'
import SubirDocumento from '~/components/modalidades/SubirDocumento.vue'
import ModalidadesPerfil from '~/components/modalidades/ModalidadesPerfil.vue'
import { nombresModalidad, abreviaturasModalidad } from '~/components/modalidades/datos'
import { pasosModalidad } from '~/utils/modalidades-estado-general'
import { useModalidadesApi } from '~/composables/useModalidadesApi'
import { useGestionSessionStore } from '~/stores/gestion-session'
import type { ModalidadId } from '~/types/modalidades'
import type { DetalleClienteBackend, DetalleModalidadBackend, DocumentoBackend, SeguimientoBackend } from '~/types/modalidades-api'
import { ApiError } from '~/utils/api-error'
import { estadoVisual, etiquetaSeguimiento, fechaVisible, modalidadVista, nombreCompletoModalidades } from '~/utils/modalidades-api'

definePageMeta({ titulo: 'Modalidades' })
const route = useRoute()
const api = useModalidadesApi()
const sesion = useGestionSessionStore()
const detalle = ref<DetalleClienteBackend | null>(null)
const individuales = ref<Partial<Record<ModalidadId, DetalleModalidadBackend>>>({})
const cargando = ref(false)
const cargandoDetalle = ref(false)
const error = ref('')
const errorDetalle = ref('')
const tab = ref<'resumen' | ModalidadId>('resumen')
const subir = ref<ModalidadId | null>(null)
const accionDocumento = ref<{ accion: string, documento: DocumentoBackend } | null>(null)
const seguimientos = computed(() => detalle.value?.seguimiento?.modalidades ?? [])
const modalidades = computed(() => seguimientos.value.map(item => modalidadVista[item.modalidad]))
const seleccionado = computed(() => tab.value === 'resumen' ? null : seguimientos.value.find(item => modalidadVista[item.modalidad] === tab.value) ?? null)
const documentos = computed(() => detalle.value?.documentos.filter(item => item.cliente_id === detalle.value?.cliente.id && !item.general && item.modalidad === seleccionado.value?.modalidad) ?? [])
const asesor = computed(() => [sesion.usuario?.nombre, sesion.usuario?.apellido_paterno, sesion.usuario?.apellido_materno].filter(Boolean).join(' '))
let solicitudCliente = 0
let solicitudModalidad = 0
async function cargarCliente() {
  const actual = ++solicitudCliente
  solicitudModalidad++
  detalle.value = null; individuales.value = {}; tab.value = 'resumen'; subir.value = null; accionDocumento.value = null; error.value = ''; cargando.value = true
  const id = String(route.params.id ?? '')
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) { error.value = 'Cliente no encontrado.'; cargando.value = false; return }
  try {
    const resultado = await api.cliente(id)
    if (actual !== solicitudCliente) return
    detalle.value = resultado
    if (route.query.tab === 'archivos' && resultado.seguimiento?.modalidades.length) tab.value = modalidadVista[resultado.seguimiento.modalidades[0]!.modalidad]
  } catch (e) {
    if (actual !== solicitudCliente) return
    if (e instanceof ApiError && e.status === 401) sesion.cerrarSesion()
    error.value = e instanceof ApiError ? e.status === 401 ? 'Sesión expirada. Inicia sesión nuevamente.' : e.status === 403 ? 'Acceso denegado a este cliente.' : e.status === 404 ? 'Cliente no encontrado.' : e.status === 0 ? 'No se pudo conectar con Gestión.' : 'No se pudo consultar este cliente.' : 'No se pudo consultar este cliente.'
  } finally { if (actual === solicitudCliente) cargando.value = false }
}
async function cargarModalidad(item: SeguimientoBackend) {
  const id = detalle.value?.cliente.id
  const modalidad = modalidadVista[item.modalidad]
  if (!id || individuales.value[modalidad]) return
  const actual = ++solicitudModalidad
  cargandoDetalle.value = true; errorDetalle.value = ''
  try {
    const resultado = await api.modalidad(id, modalidad)
    if (actual === solicitudModalidad && detalle.value?.cliente.id === id && resultado.seguimiento.modalidad === item.modalidad) individuales.value = { ...individuales.value, [modalidad]: resultado }
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) sesion.cerrarSesion()
    if (actual === solicitudModalidad) errorDetalle.value = e instanceof ApiError && e.status === 403 ? 'Acceso denegado al diagnóstico.' : 'No se pudo consultar el diagnóstico de esta modalidad.'
  } finally { if (actual === solicitudModalidad) cargandoDetalle.value = false }
}
watch(() => route.params.id, cargarCliente, { immediate: true })
watch(seleccionado, item => { if (item) cargarModalidad(item) })
function indiceFase(item: SeguimientoBackend) { return pasosModalidad.indexOf(estadoVisual(item) as typeof pasosModalidad[number]) + 1 }
function irArchivos() { tab.value = modalidades.value[0] ?? 'resumen'; nextTick(() => document.getElementById('documentos')?.scrollIntoView({ behavior: 'smooth' })) }
function abrirAccion(accion: string, documento: DocumentoBackend) { accionDocumento.value = { accion, documento } }
function tituloAccion(accion: string) { return accion === 'eye' ? 'Visualizar documento' : accion === 'pencil' ? 'Editar documento' : 'Eliminar documento' }
</script>

<template>
  <section v-if="cargando" role="status" class="rounded-xl bg-white p-8 text-center">Cargando cliente…</section>
  <section v-else-if="error || !detalle" class="rounded-xl bg-white p-8 text-center"><h2 class="text-xl font-semibold">{{ error || 'Cliente no encontrado.' }}</h2><UButton v-if="error && error !== 'Acceso denegado a este cliente.'" variant="link" color="neutral" @click="cargarCliente">Reintentar</UButton><UButton to="/modalidades" variant="link" color="neutral">Volver a Modalidades</UButton></section>
  <section v-else class="-m-6 min-h-full bg-[#e6ecec] p-6 text-profundo-500 lg:-m-8 lg:p-8">
    <div class="mb-5 flex flex-wrap items-end justify-between gap-3"><div><UButton to="/modalidades" icon="i-lucide-arrow-left" variant="link" color="neutral">Regresar</UButton><h2 class="mt-3 font-display text-2xl font-semibold">Detalles de la modalidad</h2></div><UButton icon="i-lucide-folder-open" variant="outline" color="neutral" :disabled="!modalidades.length" @click="irArchivos">Ver archivos</UButton></div>
    <div class="grid grid-cols-1 items-start gap-6 desktop:grid-cols-10">
      <ModalidadesPerfil :cliente="detalle.cliente" :seguimiento="seguimientos" :asesor="asesor" />
      <div class="min-w-0 w-full rounded-xl bg-white p-3 sm:p-4 desktop:col-span-6"><header class="border-b px-1 pt-1"><p class="text-xs uppercase text-marca-700">Seguimiento de trámite</p><h3 class="mt-1 font-semibold">Resumen de las modalidades</h3><div class="mt-3 flex gap-2 overflow-x-auto" role="tablist" aria-label="Secciones del trámite"><UButton role="tab" :aria-selected="tab === 'resumen'" variant="link" color="neutral" class="shrink-0 border-b-2" :class="tab === 'resumen' ? 'border-acento-500 font-semibold' : 'border-transparent text-profundo-400'" @click="tab = 'resumen'">Resumen</UButton><UButton v-for="modalidad in modalidades" :key="modalidad" role="tab" :aria-selected="tab === modalidad" variant="link" color="neutral" class="shrink-0 border-b-2" :class="tab === modalidad ? 'border-acento-500 font-semibold' : 'border-transparent text-profundo-400'" @click="tab = modalidad">{{ nombresModalidad[modalidad] }}</UButton></div></header>
        <div v-if="tab === 'resumen'" class="space-y-4 pt-4"><div class="rounded-xl border p-4"><p class="text-xs font-semibold uppercase text-neutral-500">Tipo de estrategia</p><p class="font-semibold">{{ modalidades.length === 2 ? `Mixto (${modalidades.map(m => abreviaturasModalidad[m]).join(' + ')})` : modalidades.length ? nombresModalidad[modalidades[0]!] : 'No disponible' }}</p></div><div class="grid gap-4 sm:grid-cols-2"><article v-for="item in seguimientos" :key="item.modalidad" class="rounded-xl border p-4"><div class="flex justify-between text-xs"><span class="rounded bg-marca-200 px-2 py-1 font-semibold">{{ abreviaturasModalidad[modalidadVista[item.modalidad]] }}</span><span>{{ etiquetaSeguimiento(item) }}</span></div><h4 class="mt-5 text-lg font-semibold">{{ nombresModalidad[modalidadVista[item.modalidad]] }}</h4><div class="mt-4 border-t pt-3"><p class="text-xs uppercase text-neutral-500">Fase actual</p><p class="mt-2 text-sm font-semibold">{{ indiceFase(item) > 0 ? `${indiceFase(item)} de 6 · ` : '' }}{{ etiquetaSeguimiento(item) }}</p><div class="mt-2 flex gap-1"><span v-for="n in 6" :key="n" class="h-1 w-5 rounded" :class="n <= indiceFase(item) ? 'bg-acento-500' : 'bg-neutral-300'" /></div></div><UButton class="mt-4" icon="i-lucide-arrow-right" variant="outline" color="neutral" @click="tab = modalidadVista[item.modalidad]">Ir a la modalidad</UButton></article></div><div class="grid gap-4 sm:grid-cols-2"><article v-for="item in seguimientos" :key="item.modalidad" class="rounded-xl border p-4"><p class="flex items-center gap-2 text-xs uppercase text-neutral-500"><UIcon name="i-lucide-calendar-days" class="size-4" />Cita IMSS <span class="normal-case">{{ nombresModalidad[modalidadVista[item.modalidad]] }}</span></p><p class="mt-2 text-xl font-semibold">{{ item.fecha_cita_imss ? fechaVisible(item.fecha_cita_imss) : 'Sin cita registrada' }}</p><p class="mt-1 text-xs text-neutral-500">{{ item.estatus?.nombre ?? 'Estatus no disponible' }}</p></article></div><div><h4 class="mb-3 text-sm">Alertas</h4><div v-for="cita in detalle.agenda.citas_imss.filter(c => c.clasificacion_fecha === 'hoy' || c.clasificacion_fecha === 'vencido')" :key="`${cita.modalidad}-${cita.fecha}`" class="mb-3 flex items-center gap-2 rounded-lg border-l-4 border-amber-500 bg-amber-50 p-4 text-sm"><UIcon name="i-lucide-triangle-alert" class="size-4 shrink-0" />Cita IMSS {{ cita.clasificacion_fecha === 'hoy' ? 'hoy' : 'vencida' }} · {{ nombresModalidad[modalidadVista[cita.modalidad]] }}</div><p v-if="!detalle.agenda.citas_imss.some(c => c.clasificacion_fecha === 'hoy' || c.clasificacion_fecha === 'vencido')" class="text-sm text-neutral-500">Sin alertas de citas IMSS.</p></div></div>
        <SeccionModalidad v-else-if="seleccionado" :key="`${detalle.cliente.id}-${tab}`" :modalidad="tab" :seguimiento="seleccionado" :documentos="documentos" :cliente-nombre="nombreCompletoModalidades(detalle.cliente)" :detalle="individuales[tab] ?? null" :cargando-detalle="cargandoDetalle" :error-detalle="errorDetalle" class="pt-4" @subir="subir = $event" @accion="abrirAccion" />
      </div>
    </div>
    <SubirDocumento v-if="subir" :cliente-nombre="nombreCompletoModalidades(detalle.cliente)" :modalidad="subir" :modalidades="modalidades" @cerrar="subir = null" />
    <div v-if="accionDocumento" class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" @click.self="accionDocumento = null"><div role="dialog" aria-modal="true" aria-labelledby="titulo-accion-documento" class="w-full max-w-[730px] rounded-xl bg-white p-6 text-profundo-500 shadow-xl"><div class="flex items-center justify-between gap-3"><h2 id="titulo-accion-documento" class="font-display text-2xl font-semibold">{{ tituloAccion(accionDocumento.accion) }}</h2><UButton icon="i-lucide-x" variant="ghost" color="neutral" aria-label="Cerrar" @click="accionDocumento = null" /></div><p class="mt-4 text-sm">{{ accionDocumento.documento.nombre_archivo_original || 'Documento sin nombre' }} · {{ accionDocumento.documento.tipo_documento.nombre }}</p><p class="mt-2 text-sm text-neutral-600">Esta operación estará disponible en la etapa 4.</p><div class="mt-5 flex justify-end border-t pt-4"><UButton variant="outline" color="neutral" @click="accionDocumento = null">Cerrar</UButton></div></div></div>
  </section>
</template>
