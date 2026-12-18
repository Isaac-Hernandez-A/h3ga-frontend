<script setup lang="ts">
import type { Cliente } from '~/types/cliente'
import type { ObjetivoEspecifico } from '~/types/f0'
import { ApiError } from '~/utils/api-error'

const props = defineProps<{ cliente: Cliente, catalogo: ObjetivoEspecifico[], marcados: number[] }>()
const emit = defineEmits<{ cliente: [cliente: Cliente], objetivos: [ids: number[]] }>()

const clientes = useClientes()
const objetivos = useObjetivos(props.cliente.id)
const diagnostico = useDiagnostico(props.cliente.id)
const api = useApi()
const guardando = ref(false)

const OBJETIVOS_CLIENTE = [
  { valor: 'pensionarse_asap', etiqueta: 'Pensionarse lo antes posible' },
  { valor: 'mejorar_monto_pension', etiqueta: 'Mejorar el monto de la pensión' },
  { valor: 'negativa_pension', etiqueta: 'Negativa de pensión' },
]

const objetivoCliente = ref<string>(props.cliente.objetivo_cliente)
const seleccion = ref(new Set<number>(props.marcados))
const error = ref<string | null>(null)

  type ModalidadAplicable =
  | 'modalidad_10'
  | 'modalidad_40'
  | 'modalidad_40_retroactiva'

const MODALIDADES_POR_NOMBRE: Record<
  string,
  ModalidadAplicable
> = {
  'Modalidad 10': 'modalidad_10',
  'Modalidad 40': 'modalidad_40',
  'Modalidad 40 retroactiva': 'modalidad_40_retroactiva',
}

function obtenerModalidades(ids: Set<number>) {
  return props.catalogo
    .filter(objetivo => ids.has(objetivo.id))
    .map(objetivo => MODALIDADES_POR_NOMBRE[objetivo.nombre])
    .filter(
      (modalidad): modalidad is ModalidadAplicable =>
        modalidad !== undefined,
    )
}

function validarModalidades(ids: Set<number>) {
  const modalidades = obtenerModalidades(ids)
  const modalidadesOriginales = obtenerModalidades(
  new Set(props.marcados),
)

if (
  modalidadesOriginales.length > 0 &&
  modalidades.length === 0
) {
  return 'Debes conservar al menos una modalidad asignada.'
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
  const nueva = new Set(seleccion.value)

  if (marcado) {
    nueva.add(id)
  } else {
    nueva.delete(id)
  }

  const mensaje = validarModalidades(nueva)

  if (marcado && mensaje) {
    error.value = mensaje
    return
  }

  error.value = null
  seleccion.value = nueva
}

function cambiarObjetivo(id: number, event: Event) {
  const input = event.target as HTMLInputElement

  alternar(id, input.checked)

  input.checked = seleccion.value.has(id)
}

async function asignarModalidades(
  modalidades: ModalidadAplicable[],
) {
  if (modalidades.length === 0) return

  const existente = await diagnostico.obtener()

  if (!existente) {
    await diagnostico.crear({})
  }

  await api.put(
    `/gestion/modalidades/clientes/${props.cliente.id}/modalidades`,
    { modalidades },
  )
}

async function enviar(): Promise<boolean> {
  if (guardando.value) return false

  error.value = validarModalidades(seleccion.value)

  if (error.value) return false

  guardando.value = true

  try {
    const ids = [...seleccion.value].sort((a, b) => a - b)

    const modalidades = obtenerModalidades(seleccion.value)

    const actualizado = await clientes.actualizar(
      props.cliente.id,
      {
        objetivo_cliente:
          objetivoCliente.value as Cliente['objetivo_cliente'],
      },
    )

    await objetivos.reemplazar(ids)

    await asignarModalidades(modalidades)

    emit('cliente', actualizado)
    emit('objetivos', ids)

    return true
  }
  catch (e) {
    if (!(e instanceof ApiError)) throw e

    if (e.status !== 0) {
  error.value =
    e.message ||
    'No se pudo completar el guardado.'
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
    <label class="block max-w-sm text-sm font-semibold text-profundo-700">
      Objetivo del cliente
      <select
        v-model="objetivoCliente"
        name="objetivo_cliente"
        class="mt-1 w-full rounded-lg border border-marca-200 bg-white px-3 py-2.5 text-base font-normal text-neutral-900"
      >
        <option
          v-for="o in OBJETIVOS_CLIENTE"
          :key="o.valor"
          :value="o.valor"
        >
          {{ o.etiqueta }}
        </option>
      </select>
    </label>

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
