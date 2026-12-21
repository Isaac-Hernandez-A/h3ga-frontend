<script setup lang="ts">
import type { Cliente } from '~/types/cliente'
import type { ObjetivoEspecifico } from '~/types/f0'
import type { ModalidadBackend } from '~/types/modalidades-api'
import { ApiError } from '~/utils/api-error'
import { MENSAJE_OBJETIVO_REQUERIDO, mensajeValidacionDiagnostico } from '~/utils/errores-diagnostico'

const props = defineProps<{ cliente: Cliente, catalogo: ObjetivoEspecifico[], marcados: number[] }>()
const emit = defineEmits<{ cliente: [cliente: Cliente], objetivos: [ids: number[]] }>()

const clientes = useClientes()
const objetivos = useObjetivos(props.cliente.id)
const diagnostico = useDiagnostico(props.cliente.id)
const api = useApi()
const modalidadesApi = useModalidadesApi()
const guardando = ref(false)
const rutaModalidades = `/gestion/modalidades/clientes/${encodeURIComponent(props.cliente.id)}/modalidades`
const asignadas = ref<ModalidadBackend[]>([])
const asignacionesDisponibles = ref(false)
const consultandoAsignaciones = ref(true)
const recuperacionPendiente = ref(false)

const OBJETIVOS_CLIENTE = [
  { valor: 'pensionarse_asap', etiqueta: 'Pensionarse lo antes posible' },
  { valor: 'mejorar_monto_pension', etiqueta: 'Mejorar el monto de la pensión' },
  { valor: 'negativa_pension', etiqueta: 'Negativa de pensión' },
]

const objetivoCliente = ref<string>(props.cliente.objetivo_cliente ?? '')
const errorObjetivo = ref<string | null>(null)
const selectorObjetivo = useTemplateRef<HTMLSelectElement>('selectorObjetivo')
watch(objetivoCliente, (valor) => {
  if (valor) errorObjetivo.value = null
})
const seleccion = ref(new Set<number>(props.marcados))
const error = ref<string | null>(null)

const MODALIDADES_POR_NOMBRE: Partial<Record<string, ModalidadBackend>> = {
  'Modalidad 10': 'modalidad_10',
  'Modalidad 40': 'modalidad_40',
  'Modalidad 40 retroactiva': 'modalidad_40_retroactiva',
}

function obtenerModalidades(ids: Set<number>) {
  return [...new Set(props.catalogo
    .filter(objetivo => ids.has(objetivo.id))
    .map(objetivo => MODALIDADES_POR_NOMBRE[objetivo.nombre])
    .filter((modalidad): modalidad is ModalidadBackend => modalidad !== undefined))]
}

function conservarAsignadas(ids: number[]) {
  const nuevas = new Set(ids)
  for (const objetivo of props.catalogo) {
    const modalidad = MODALIDADES_POR_NOMBRE[objetivo.nombre]
    if (modalidad && asignadas.value.includes(modalidad)) nuevas.add(objetivo.id)
  }
  seleccion.value = nuevas
}

async function consultarAsignadas() {
  try {
    const aplicacion = await modalidadesApi.asignaciones(props.cliente.id)
    if (aplicacion !== null && !Array.isArray(aplicacion.modalidades)) {
      throw new Error('Respuesta de asignaciones inválida.')
    }
    asignadas.value = aplicacion === null ? [] : [...new Set(aplicacion.modalidades.map(item => item.modalidad))]
    asignacionesDisponibles.value = true
    conservarAsignadas([...seleccion.value])
  }
  catch (e) {
    asignacionesDisponibles.value = false
    throw e
  }
}

onMounted(async () => {
  try {
    await consultarAsignadas()
  }
  catch {
    error.value = 'No se pudieron consultar las modalidades asignadas. Vuelve a intentar guardar para verificar la asignación.'
  }
  finally {
    consultandoAsignaciones.value = false
  }
})

function mismosElementos<T>(a: T[], b: T[]) {
  return a.length === b.length && a.every(item => b.includes(item))
}

function modalidadBloqueada(objetivo: ObjetivoEspecifico) {
  const modalidad = MODALIDADES_POR_NOMBRE[objetivo.nombre]
  return guardando.value || Boolean(modalidad && (!asignacionesDisponibles.value || asignadas.value.includes(modalidad)))
}

function validarModalidades(ids: Set<number>) {
  const modalidades = obtenerModalidades(ids)
  if (asignadas.value.some(modalidad => !modalidades.includes(modalidad))) {
    return 'Debes conservar todas las modalidades asignadas.'
  }
  if (modalidades.length > 2) {
    return 'Solo puedes seleccionar hasta dos modalidades.'
  }

  if (
    modalidades.includes('modalidad_10') &&
    modalidades.includes('modalidad_40')
  ) {
    return 'Modalidad 10 y Modalidad 40 no pueden combinarse.'
  }

  return null
}

function alternar(id: number, marcado: boolean) {
  const objetivo = props.catalogo.find(item => item.id === id)
  if (!objetivo || modalidadBloqueada(objetivo)) return
  const nueva = new Set(seleccion.value)

  if (marcado) {
    nueva.add(id)
  } else {
    nueva.delete(id)
  }

  const mensaje = MODALIDADES_POR_NOMBRE[objetivo.nombre] && marcado ? validarModalidades(nueva) : null

  if (mensaje) {
    error.value = mensaje
    return
  }

  if (asignacionesDisponibles.value && !recuperacionPendiente.value) error.value = null
  seleccion.value = nueva
}

function cambiarObjetivo(id: number, event: Event) {
  const input = event.target as HTMLInputElement

  alternar(id, input.checked)

  input.checked = seleccion.value.has(id)
}

async function recuperarEstado() {
  const [cliente, marcados, modalidades] = await Promise.allSettled([
    clientes.obtener(props.cliente.id),
    objetivos.marcados(),
    consultarAsignadas(),
  ])
  if (cliente.status === 'fulfilled') {
    objetivoCliente.value = cliente.value.objetivo_cliente
    emit('cliente', cliente.value)
  }
  if (marcados.status === 'fulfilled') {
    const ids = marcados.value.map(item => item.objetivo_id)
    conservarAsignadas(ids)
    emit('objetivos', ids)
  }
  recuperacionPendiente.value = cliente.status === 'rejected' || marcados.status === 'rejected' || modalidades.status === 'rejected'
  return !recuperacionPendiente.value
}

async function verificarAntesDeGuardar() {
  const conocidas = asignacionesDisponibles.value
  const anteriores = [...asignadas.value]
  try {
    await consultarAsignadas()
  }
  catch {
    error.value = 'No se pudieron consultar las modalidades asignadas. No se guardaron cambios. Inténtalo nuevamente.'
    return false
  }
  let actuales: number[]
  try {
    actuales = (await objetivos.marcados()).map(item => item.objetivo_id)
  }
  catch {
    error.value = 'No se pudieron consultar los objetivos guardados. Inténtalo nuevamente.'
    return false
  }
  if (!conocidas || !mismosElementos(anteriores, asignadas.value) || !mismosElementos(props.marcados, actuales)) {
    conservarAsignadas(actuales)
    emit('objetivos', actuales)
    error.value = 'Se actualizaron las asignaciones y los objetivos guardados. Revisa la selección antes de guardar nuevamente.'
    return false
  }
  error.value = validarModalidades(seleccion.value)
  if (!props.catalogo.length) error.value = 'No se pudo consultar el catálogo de objetivos. Vuelve a abrir este paso.'
  return !error.value
}

async function enviar(): Promise<boolean> {
  if (guardando.value) return false
  // Validación previa: sin objetivo no se hace ninguna petición.
  if (!objetivoCliente.value) {
    errorObjetivo.value = MENSAJE_OBJETIVO_REQUERIDO
    await nextTick()
    selectorObjetivo.value?.focus()
    return false
  }
  if (consultandoAsignaciones.value) return false
  guardando.value = true
  let intentoGuardar = false
  // Escrituras que ya se completaron; sirven para avisar con claridad si el guardado quedó a medias.
  const guardado: string[] = []
  try {
    if (recuperacionPendiente.value) {
      error.value = await recuperarEstado()
        ? 'Se recuperó el estado guardado. Revisa la selección antes de guardar nuevamente.'
        : 'No se pudo recuperar el estado guardado. Inténtalo nuevamente.'
      return false
    }
    if (!await verificarAntesDeGuardar()) return false

    const ids = [...seleccion.value].sort((a, b) => a - b)
    const modalidades = obtenerModalidades(seleccion.value)
    const necesitaAsignar = !mismosElementos(modalidades, asignadas.value)
    // Comprueba el diagnóstico antes de escribir. La secuencia de escrituras se conserva.
    const crearDiagnostico = necesitaAsignar && !await diagnostico.obtener()

    intentoGuardar = true
    const actualizado = await clientes.actualizar(
      props.cliente.id,
      {
        objetivo_cliente:
          objetivoCliente.value as Cliente['objetivo_cliente'],
      },
    )
    emit('cliente', actualizado)
    guardado.push('el objetivo del cliente')

    await objetivos.reemplazar(ids)
    emit('objetivos', ids)
    guardado.push('los servicios / estrategias')

    if (necesitaAsignar) {
      if (crearDiagnostico) await diagnostico.crear({})
      await api.put(rutaModalidades, { modalidades })
      asignadas.value = modalidades
    }
    return true
  }
  catch (e) {
    if (!(e instanceof ApiError)) throw e

    const recuperado = intentoGuardar || e.status === 409 ? await recuperarEstado() : false
    if (e.status === 409) {
      error.value = `Conflicto (409): ${e.message || 'Las asignaciones cambiaron.'} ${recuperado ? 'Se recuperó el estado guardado. Revisa las modalidades y los objetivos.' : 'No se pudo completar la verificación del estado guardado. Inténtalo nuevamente.'}`
    }
    else {
      // Nunca se muestra el texto crudo de una validación 400 (viene en inglés y con nombres de campo).
      const base = e.status === 400 ? mensajeValidacionDiagnostico(e) : (e.message || 'No se pudo completar el guardado.')
      const parcial = guardado.length > 0
        ? ` Ya se guardó ${guardado.join(' y ')}, pero no se pudo completar el resto. Revisa la selección e inténtalo de nuevo.`
        : ''
      error.value = `${base}${parcial}${intentoGuardar && !recuperado ? ' No se pudo verificar el estado guardado. Inténtalo nuevamente.' : ''}`
    }
    return false
  }
  finally {
    guardando.value = false
  }
}

defineExpose({ enviar })
</script>

<template>
  <div class="space-y-6">
    <div class="max-w-sm">
      <label class="block text-sm font-semibold text-profundo-700">
        Objetivo del cliente
        <select
          ref="selectorObjetivo"
          v-model="objetivoCliente"
          name="objetivo_cliente"
          :disabled="guardando"
          :aria-invalid="errorObjetivo ? 'true' : undefined"
          :aria-describedby="errorObjetivo ? 'objetivo-cliente-error' : undefined"
          class="mt-1 w-full rounded-lg border bg-white px-3 py-2.5 text-base font-normal text-neutral-900"
          :class="errorObjetivo ? 'border-red-600' : 'border-marca-200'"
        >
          <option
            value=""
            disabled
          >
            Selecciona una opción
          </option>
        <option
          v-for="o in OBJETIVOS_CLIENTE"
          :key="o.valor"
          :value="o.valor"
        >
          {{ o.etiqueta }}
        </option>
      </select>
      </label>
      <p
        v-if="errorObjetivo"
        id="objetivo-cliente-error"
        role="alert"
        class="mt-1 text-sm font-medium text-red-700"
      >
        {{ errorObjetivo }}
      </p>
    </div>

    <div>
      <h4 class="mb-3 text-lg font-semibold text-profundo-700">
        Servicios / estrategias aplicables
      </h4>
      <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <label
          v-for="objetivo in catalogo"
          :key="objetivo.id"
          data-objetivo-especifico
          class="flex items-center gap-3 rounded-lg border px-4 py-3"
          :class="seleccion.has(objetivo.id) ? 'border-marca-300 bg-marca-100/60' : 'border-neutral-200 bg-white'"
        >
          <input
            type="checkbox"
            :name="`objetivo-${objetivo.id}`"
            :checked="seleccion.has(objetivo.id)"
            :disabled="modalidadBloqueada(objetivo)"
            class="size-5 accent-profundo-500"
            @change="cambiarObjetivo(objetivo.id, $event)"
          >
          <span class="text-neutral-800">{{ objetivo.nombre }}</span>
        </label>
      </div>
    </div>

    <p
      v-if="error"
      role="alert"
      class="text-sm font-medium text-red-700"
    >
      {{ error }}
    </p>
  </div>
</template>
