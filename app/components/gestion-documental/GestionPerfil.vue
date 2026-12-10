
<script setup lang="ts">
import type { DatosInstitucionalesGestion, DetalleClienteGestion, ExpedienteGestion } from '~/types/gestion-documental-detalle'
import type { EtapaGestionVisible } from '~/utils/gestion-etapas'
import { edadDesde, formatearFechaCorta } from '~/utils/fechas'

const props = defineProps<{
  cliente: ExpedienteGestion
  detalle: DetalleClienteGestion | null
  institucional: DatosInstitucionalesGestion | null
  asesor: string | null
  afore: string | null
  // null = no se pudieron consultar; [] = consultado sin etapas asignadas al proceso.
  etapasCliente: EtapaGestionVisible[] | null
  estadoEtapas: 'pending' | 'success' | 'error'
  estadoInstitucional: 'pending' | 'success' | 'error'
}>()

const pestana = ref<'datos' | 'fechas'>('datos')

const nombre = computed(() =>
  [
    props.cliente.nombre,
    props.cliente.apellido_paterno,
    props.cliente.apellido_materno,
  ].filter(Boolean).join(' ')
)

const campos = computed(() => [
  { nombre: 'AFORE', valor: props.afore },
  { nombre: 'NSS', valor: props.detalle?.nss },
  { nombre: 'CURP', valor: props.detalle?.curp },
  { nombre: 'RFC', valor: props.detalle?.rfc },
  { nombre: 'Subdelegación IMSS', valor: props.detalle?.subdelegacion_imss_probable },
  { nombre: 'Identificación oficial (INE)', valor: props.detalle?.ine },
])

const objetivos: Record<string, string> = {
  pensionarse_asap: 'Pensionarse lo antes posible',
  mejorar_monto_pension: 'Mejorar el monto de pensión',
  negativa_pension: 'Negativa de pensión',
}

const objetivo = computed(() =>
  props.detalle?.objetivo_cliente
    ? objetivos[props.detalle.objetivo_cliente] ?? props.detalle.objetivo_cliente
    : 'No disponible'
)

const fecha = (valor: string | null | undefined) =>
  valor ? formatearFechaCorta(valor) : 'No disponible'

const SIN_INFORMACION = 'Sin información'
const CARGANDO = 'Cargando…'
const VALIDACION: Record<string, string> = {
  si: 'Sí',
  no: 'No',
  requiere_validar: 'Requiere validar',
}

// Las fechas civiles llegan a medianoche UTC: se valida el día antes de mostrarlo para no inventar fechas.
function fechaInstitucional(valor: string | null | undefined): string {
  if (props.estadoInstitucional === 'pending') return CARGANDO
  if (!valor) return SIN_INFORMACION
  const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor)
  if (!partes) return SIN_INFORMACION
  const anio = Number(partes[1])
  const mes = Number(partes[2])
  const dia = Number(partes[3])
  const fecha = new Date(Date.UTC(anio, mes - 1, dia))
  if (fecha.getUTCFullYear() !== anio || fecha.getUTCMonth() !== mes - 1 || fecha.getUTCDate() !== dia) return SIN_INFORMACION
  return formatearFechaCorta(valor)
}

function textoInstitucional(valor: string | null | undefined): string {
  if (props.estadoInstitucional === 'pending') return CARGANDO
  const texto = valor?.trim()
  return texto ? texto : SIN_INFORMACION
}

function validacionInstitucional(valor: string | null | undefined): string {
  if (props.estadoInstitucional === 'pending') return CARGANDO
  if (!valor) return SIN_INFORMACION
  return VALIDACION[valor] ?? valor
}

function semanasInstitucionales(valor: number | null | undefined): string {
  if (props.estadoInstitucional === 'pending') return CARGANDO
  return valor == null ? SIN_INFORMACION : `${valor} semanas`
}

const sinDatosInstitucionales = computed(() => {
  const datos = props.institucional
  if (!datos) return false
  return !datos.regimen
    && !datos.primer_alta_imss
    && !datos.ultima_baja_laboral.fecha
    && !datos.ultima_baja_laboral.ultimo_patron
    && !datos.conservacion_derechos.fecha_vencimiento
    && !datos.conservacion_derechos.tiene_conservacion_derechos
    && !datos.conservacion_derechos.dentro_de_conservacion
    && !datos.cita_imss.subdelegacion
    && !datos.cita_imss.fecha
    && datos.semanas.a_recuperar == null
    && datos.semanas.efectivas_pension == null
    && datos.semanas.imss_reconocidas == null
})

const toast = useToast()

async function copiar(valor: string | null | undefined) {
  if (!valor) return

  try {
    await navigator.clipboard.writeText(valor)
    toast.add({ title: 'Copiado', color: 'success' })
  } catch {
    toast.add({ title: 'No se pudo copiar', color: 'error' })
  }
}
</script>

<template>
  <aside data-perfil class="min-w-0 rounded-xl bg-white p-5 shadow-sm
         grid grid-cols-1 gap-5
         desktop:col-span-4">
    <h2 class="flex items-center gap-2 font-display text-2xl font-semibold text-profundo-700">
      <UIcon name="i-lucide-smile" class="size-7" />
      Datos del cliente
    </h2>

    
    <div class="mt-5 rounded-xl bg-gradient-to-b from-marca-50 to-marca-200 p-5 shadow-md">
      <h3 class="text-center font-semibold text-profundo-900">
        {{ nombre }}
      </h3>

      <div class="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 text-sm text-profundo-700">
        <div class="min-w-0 space-y-2">
       

          <p class="pb-2 text-neutral-600">Datos principales</p>

          <p class="flex items-start gap-2 break-all">
            <UIcon
              name="i-lucide-phone"
              class="mt-0.5 size-4 shrink-0 text-center text-profundo-500"
            />
            <span>Teléfono: {{ detalle?.telefono || 'No disponible' }}</span>
          </p>

          <p class="flex items-start gap-2 break-all">
            <UIcon
              name="i-lucide-mail"
              class="mt-0.5 size-4 shrink-0 text-profundo-500"
            />
            <span>Correo: {{ detalle?.correo_electronico || 'No disponible' }}</span>
          </p>

          <p class="flex items-start gap-2">
            <UIcon
              name="i-lucide-map-pin"
              class="mt-0.5 size-4 shrink-0 text-profundo-500"
            />
            <span class="wrap-break-words min-w-0" >Domicilio: {{ detalle?.domicilio || 'No disponible' }}</span>
          </p>

          <p class="flex items-start gap-2">
            <UIcon
              name="i-lucide-calendar-days"
              class="mt-0.5 size-4 shrink-0 text-profundo-500"
            />
            <span>Fecha de nacimiento: {{ fecha(detalle?.fecha_nacimiento) }}</span>
          </p>

          <!-- WhatsApp -->
<a
  v-if="detalle?.telefono"
  :href="`https://wa.me/${detalle.telefono.replace(/\D/g, '')}`"
  target="_blank"
  rel="noopener noreferrer"
  class="inline-flex w-fit max-w-full items-center gap-2 text-sm text-profundo-700 transition-colors duration-200 hover:text-green-600 hover:underline hover:underline-offset-4"
  aria-label="Contactar por WhatsApp"
>
  <UIcon
    name="i-simple-icons-whatsapp"
    class="size-4 shrink-0"
  />
  <span class="break-all">
    WhatsApp: {{ detalle.telefono }}
  </span>
</a>

<div
  v-else
  class="inline-flex w-fit items-center gap-2 text-sm text-profundo-700"
>
  <UIcon
    name="i-simple-icons-whatsapp"
    class="size-4 shrink-0"
  />
  <span>WhatsApp: No disponible</span>
</div>
        </div>

        <div class="text-center">
          <UIcon
            name="i-lucide-circle-user-round"
            class="size-24 text-profundo-500"
          />

          <p v-if="detalle?.fecha_nacimiento" class="font-semibold">
            {{ edadDesde(detalle.fecha_nacimiento) }} años
          </p>
        </div>
      </div>

      <!-- Asesor -->
      <div
  class="mx-auto mt-4 w-fit max-w-full rounded-lg border-2 border-marca-600 bg-marca-600 px-4 py-2 text-sm font-semibold text-white"
>
        <p class="flex items-center justify-center gap-2">
          <UIcon
            name="i-lucide-user-round"
            class="size-5 shrink-0"
          />
          <span>Asesor(a): {{ asesor || 'No disponible' }}</span>
        </p>
      </div>
    </div>


    <div>
      <div class="mt-5  flex items-center gap-2">
        <UIcon name="i-lucide-star" class="w-4 text-neutral-600" />
        <p class="text-sm text-neutral-600">Objetivo del cliente</p>
      </div>
    <p class="mt-1 font-bold text-profundo-700">
      {{ objetivo }}
    </p>
    </div>

    <div
  class="mt-5 flex w-full flex-wrap border-b border-neutral-200"
  role="group"
  aria-label="Información del cliente"
>
  <UButton
    color="neutral"
    variant="ghost"
    class="flex-1 justify-center"
    :class="pestana === 'datos' ? 'border-b-2 border-acento-500' : ''"
    @click="pestana = 'datos'"
  >
    Datos oficiales y previsionales
  </UButton>

  <UButton
    color="neutral"
    variant="ghost"
    class="flex-1 justify-center"
    :class="pestana === 'fechas' ? 'border-b-2 border-acento-500' : ''"
    @click="pestana = 'fechas'"
  >
    Fechas institucionales
  </UButton>
</div>

    <div
      v-if="pestana === 'datos'"
      class="mt-4 grid gap-3 sm:grid-cols-2"
    >
      <div
        v-for="campo in campos"
        :key="campo.nombre"
        class="rounded-xl p-4 shadow ring-1 ring-neutral-100"
      >
        <div class="flex justify-between gap-2">
          <p class="text-sm text-neutral-500">
            {{ campo.nombre }}
          </p>

          <UButton
            v-if="campo.valor"
            icon="i-lucide-copy"
            color="neutral"
            variant="ghost"
            :aria-label="`Copiar ${campo.nombre}`"
            @click="copiar(campo.valor)"
          />
        </div>

        <p class="mt-1 break-all text-profundo-700">
          {{ campo.valor || 'No disponible' }}
        </p>
      </div>
    </div>

   <div v-else data-institucional class="mt-4 space-y-6">
  <p v-if="estadoInstitucional === 'success' && sinDatosInstitucionales" class="text-sm text-neutral-600">
    Sin información institucional.
  </p>

  <!-- Fechas institucionales -->
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <!-- Primer alta IMSS -->
    <div data-institucional-campo="primer-alta" class="rounded-lg border border-marca-300 bg-cyan-50/60 p-3">
      <p class="text-sm text-neutral-500">Primer Alta IMSS</p>
      <p class="mt-1 font-semibold text-profundo-700">
        Fecha: {{ fechaInstitucional(institucional?.primer_alta_imss) }}
      </p>
      <!-- Régimen -->
<p class="mt-1 flex items-center gap-1.5 text-sm text-marca-600">
  <Icon name="heroicons:flag" class="h-4 w-4 shrink-0" />
  <span>
    Régimen: {{ textoInstitucional(institucional?.regimen?.nombre) }}
  </span>
</p>
    </div>

    <!-- Última baja laboral -->
    <div data-institucional-campo="ultima-baja" class="rounded-lg border border-marca-300 bg-cyan-50/60 p-3">
      <p class="text-sm text-neutral-500">Última Baja Laboral</p>
      <p class="mt-1 font-semibold text-profundo-700">
        Fecha: {{ fechaInstitucional(institucional?.ultima_baja_laboral.fecha) }}
      </p>
      <!-- Último patrón -->
<p class="mt-1 flex items-start gap-1.5 text-sm text-marca-600">
  <Icon name="heroicons:flag" class="mt-0.5 h-4 w-4 shrink-0" />
  <span>
    Último patrón: {{ textoInstitucional(institucional?.ultima_baja_laboral.ultimo_patron) }}
  </span>
</p>
    </div>

    <!-- Vencimiento de conservación -->
    <div data-institucional-campo="conservacion" class="rounded-lg border border-marca-300 bg-cyan-50/60 p-3">
      <p class="text-sm text-neutral-500">Vencimiento de Conservación</p>
      <p class="mt-1 font-semibold text-profundo-700">
        Fecha: {{ fechaInstitucional(institucional?.conservacion_derechos.fecha_vencimiento) }}
      </p>
    </div>

    <!-- Cita IMSS -->
    <div data-institucional-campo="cita" class="rounded-lg border border-marca-300 bg-cyan-50/60 p-3">
      <p class="text-sm text-neutral-500">Cita IMSS Subdelegación</p>
      <p class="mt-1 font-semibold text-profundo-700">
        Subdelegación: {{ textoInstitucional(institucional?.cita_imss.subdelegacion) }}
      </p>
    </div>
  </div>

  <!-- Semanas -->
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
    <div data-institucional-campo="semanas-recuperar" class="rounded-lg border border-marca-300 bg-cyan-50/60 p-3">
      <p class="text-sm text-neutral-500">Semanas a Recuperar</p>
      <p class="mt-1 font-semibold text-profundo-700">
        {{ semanasInstitucionales(institucional?.semanas.a_recuperar) }}
      </p>
    </div>

    <div data-institucional-campo="semanas-efectivas" class="rounded-lg border border-marca-300 bg-cyan-50/60 p-3">
      <p class="text-sm text-neutral-500">Semanas Efectivas</p>
      <p class="mt-1 font-semibold text-profundo-700">
        {{ semanasInstitucionales(institucional?.semanas.efectivas_pension) }}
      </p>
    </div>

    <div data-institucional-campo="semanas-reconocidas" class="rounded-lg border border-marca-300 bg-cyan-50/60 p-3">
      <p class="text-sm text-neutral-500">Semanas Reconocidas</p>
      <p class="mt-1 font-semibold text-profundo-700">
        {{ semanasInstitucionales(institucional?.semanas.imss_reconocidas) }}
      </p>
    </div>
  </div>
</div>
  </aside>
</template>
