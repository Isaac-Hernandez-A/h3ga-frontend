<script setup lang="ts">
import type { AvisoServicio, DetalleSolicitudServicio } from '~/types/servicios-complementarios'
import { useServiciosComplementariosApi } from '~/composables/useServiciosComplementariosApi'
import { fechaServicio, mensajeErrorServicio } from '~/utils/servicios-complementarios'
import { useGestionSessionStore } from '~/stores/gestion-session'
import { ApiError } from '~/utils/api-error'

const props = defineProps<{ solicitud: DetalleSolicitudServicio }>()
const api = useServiciosComplementariosApi()
const sesion = useGestionSessionStore()
const toast = useToast()
const alertas = ref<AvisoServicio[]>([])
const abierto = ref(false)
const motivo = ref('')
const fecha = ref('')
const hora = ref('')
const error = ref('')
const errorCarga = ref('')
const cargando = ref(true)
const procesando = ref(false)

function horaServicio(valor: string | null | undefined): string {
  if (!valor) return 'Sin hora registrada'
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(valor)
  if (!match) return 'Sin hora registrada'
  const horas = Number(match[1])
  const minutos = match[2]
  const sufijo = horas >= 12 ? 'PM' : 'AM'
  return `${String(horas % 12 || 12).padStart(2, '0')}:${minutos} ${sufijo}`
}

function fechaValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false
  const [anio, mes, dia] = valor.split('-').map(Number)
  const fechaUtc = new Date(Date.UTC(anio!, mes! - 1, dia))
  return fechaUtc.getUTCFullYear() === anio && fechaUtc.getUTCMonth() === mes! - 1 && fechaUtc.getUTCDate() === dia
}

function horaValida(valor: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(valor)
}

const filas = computed(() => alertas.value.map(a => ({
  id: a.id,
  motivo: a.aviso.eventos_agenda?.motivo ?? 'Sin motivo',
  fecha: a.aviso.eventos_agenda?.fecha ?? a.aviso.fecha_alerta,
  hora: a.aviso.eventos_agenda?.hora ?? null,
  estado: a.aviso.atendido ? 'Atendida' : 'Pendiente',
})))

function errorDe(e: unknown) {
  if (e instanceof ApiError && e.status === 401) void sesion.cerrarSesion()
  return mensajeErrorServicio(e)
}
async function cargar() {
  cargando.value = true; errorCarga.value = ''
  try { alertas.value = await api.agenda(props.solicitud.id) }
  catch (e) { errorCarga.value = errorDe(e) }
  finally { cargando.value = false }
}
async function registrar() {
  if (procesando.value) return
  const motivoLimpio = motivo.value.trim()
  if (!motivoLimpio) { error.value = 'Captura el motivo de la cita.'; return }
  if (motivoLimpio.length > 4000) { error.value = 'El motivo no puede exceder 4000 caracteres.'; return }
  if (!fecha.value) { error.value = 'Selecciona la fecha de la cita.'; return }
  if (!fechaValida(fecha.value)) { error.value = 'Selecciona una fecha válida.'; return }
  if (!hora.value) { error.value = 'Selecciona la hora de la cita.'; return }
  if (!horaValida(hora.value)) { error.value = 'Introduce una hora válida.'; return }

  procesando.value = true; error.value = ''
  try {
    await api.crearAlerta(props.solicitud.id, { motivo: motivoLimpio, fecha: fecha.value, hora: hora.value })
    await cargar()
    abierto.value = false; motivo.value = ''; fecha.value = ''; hora.value = ''
    toast.add({ title: 'Alerta registrada', color: 'success' })
  }
  catch (e) { error.value = errorDe(e) }
  finally { procesando.value = false }
}
onMounted(() => { void cargar() })
</script>

<template>
  <UCard><div class="flex flex-wrap items-center justify-between gap-3"><div><h3 class="font-display text-lg font-semibold">Agenda</h3><p class="text-sm text-neutral-600">Actividades y alertas de la solicitud.</p></div><UButton icon="i-lucide-plus" @click="abierto = true">Nueva alerta</UButton></div>
    <UAlert v-if="errorCarga" class="mt-4" color="error" title="No se pudo cargar la agenda" :description="errorCarga"><template #actions><UButton color="error" variant="outline" @click="cargar">Reintentar</UButton></template></UAlert>
    <div v-if="cargando" role="status" class="mt-5 space-y-3"><USkeleton v-for="i in 3" :key="i" class="h-12 w-full" /></div>
    <div v-else-if="!errorCarga && filas.length" class="mt-5 overflow-x-auto"><UTable :data="filas" :columns="[{ accessorKey: 'motivo', header: 'Motivo' }, { accessorKey: 'fecha', header: 'Fecha' }, { accessorKey: 'hora', header: 'Hora' }, { accessorKey: 'estado', header: 'Estado' }]" class="min-w-[620px]"><template #fecha-cell="{ row }">{{ fechaServicio(row.original.fecha) }}</template><template #hora-cell="{ row }">{{ horaServicio(row.original.hora) }}</template><template #estado-cell="{ row }"><UBadge :color="row.original.estado === 'Pendiente' ? 'warning' : 'success'" variant="subtle">{{ row.original.estado }}</UBadge></template></UTable></div>
    <div v-else-if="!errorCarga" class="py-12 text-center text-neutral-600"><UIcon name="i-lucide-calendar-days" class="mx-auto size-10 text-neutral-400" /><p class="mt-2">No hay alertas registradas.</p></div>
    <UModal v-model:open="abierto" title="Nueva alerta" description="Programa una actividad relacionada con la solicitud."><template #body><UForm :state="{ motivo, fecha, hora }" class="space-y-4" @submit="registrar"><UFormField label="Motivo" required><UInput v-model="motivo" class="w-full" :disabled="procesando" /></UFormField><UFormField label="Fecha" required><UInput v-model="fecha" type="date" class="w-full" :disabled="procesando" /></UFormField><UFormField label="Hora" required><UInput v-model="hora" type="time" class="w-full" :disabled="procesando" /></UFormField><p v-if="error" role="alert" class="text-sm text-red-700">{{ error }}</p><div class="flex justify-end gap-3"><UButton color="neutral" variant="outline" :disabled="procesando" @click="abierto = false">Cancelar</UButton><UButton type="submit" :loading="procesando" :disabled="procesando">Registrar alerta</UButton></div></UForm></template></UModal>
  </UCard>
</template>
