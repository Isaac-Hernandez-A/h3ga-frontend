<script setup lang="ts">
import type { ModalidadId } from '~/types/modalidades'
import type { DetalleModalidadBackend, DocumentoBackend, SeguimientoBackend } from '~/types/modalidades-api'
import { nombresModalidad } from './datos'
import { pasosModalidad } from '~/utils/modalidades-estado-general'
import { estadoVisual, etiquetaSeguimiento, fechaCivil, fechaVisible } from '~/utils/modalidades-api'

const props = defineProps<{ modalidad: ModalidadId, documentos: DocumentoBackend[], clienteNombre: string, seguimiento: SeguimientoBackend, detalle: DetalleModalidadBackend | null, cargandoDetalle: boolean, errorDetalle: string }>()
const emit = defineEmits<{ subir: [modalidad: ModalidadId], accion: [accion: string, documento: DocumentoBackend] }>()
const pasos = pasosModalidad.map(paso => ({ title: paso, value: paso }))
const pasoActual = computed(() => estadoVisual(props.seguimiento) ?? undefined)
const diagnostico = computed(() => props.detalle?.diagnostico_referencia)
const retro = computed(() => diagnostico.value?.analisis_modalidad40_retroactivo)
type Campo = [string, string]
const valor = (dato: string | number | boolean | null | undefined) => dato === null || dato === undefined || dato === '' ? 'No disponible' : typeof dato === 'boolean' ? dato ? 'Sí' : 'No' : String(dato)
const dinero = (dato: string | null | undefined) => dato == null || dato === '' ? 'No disponible' : `$${Number(dato).toLocaleString('es-MX', { maximumFractionDigits: 2 })}`
const grupos = computed<{ titulo: string, campos: Campo[] }[]>(() => {
  const d = diagnostico.value
  if (props.modalidad === 'm10') return [
    { titulo: 'Actividad independiente', campos: [['Trabaja por cuenta propia', valor(d?.trabaja_cuenta_propia)], ['Actividad económica', valor(d?.actividad_economica)], ['Ingreso mensual aproximado', dinero(d?.ingreso_mensual_aproximado)]] },
    { titulo: 'Datos del cliente', campos: [['NSS', valor(props.detalle?.cliente.nss)], ['Régimen', valor(props.detalle?.cliente.regimen_principal?.nombre)], ['AFORE', valor(props.detalle?.cliente.afore?.nombre)], ['Semanas cotizadas', valor(props.detalle?.cliente.semanas_imss_reconocidas)]] },
  ]
  if (props.modalidad === 'm40') return [
    { titulo: 'Baja y salario', campos: [['Fecha de baja IMSS', fechaVisible(d?.fecha_ultima_baja)], ['Salario diario propuesto', dinero(d?.salario_propuesto_m40)], ['Meses propuestos de cotización', valor(d?.meses_propuestos_m40)]] },
    { titulo: 'Conservación de derechos', campos: [['Vigente', 'No disponible'], ['Fecha de vencimiento', 'No disponible'], ['Requiere reactivación', 'No disponible']] },
    { titulo: 'Semanas cotizadas', campos: [['Reconocidas al momento de la baja', valor(d?.semanas_reconocidas_al_baja)]] },
  ]
  return [
    { titulo: 'Baja y fechas', campos: [['Fecha de baja IMSS', 'No disponible'], ['Tiempo transcurrido desde la baja', 'No disponible'], ['Fecha propuesta de inicio', fechaVisible(retro.value?.fecha_propuesta_inicio_m40)], ['Fecha de solicitud', fechaVisible(retro.value?.fecha_solicitud)], ['Meses retroactivos estimados', valor(retro.value?.meses_retroactivos_estimados)]] },
    { titulo: 'Estimación de pago', campos: [['Salario diario propuesto', dinero(retro.value?.salario_diario_propuesto)], ['Cuotas estimadas', dinero(retro.value?.cuotas_estimadas)], ['Recargos y actualizaciones', dinero(retro.value?.recargos_actualizaciones_estimadas)], ['Total estimado a pagar', dinero(retro.value?.total_estimado_pagar)]] },
    { titulo: 'Plazo de reingreso', campos: [['Baja por mora previa', valor(retro.value?.baja_por_mora_previa)], ['Dentro de plazo de reingreso', valor(retro.value?.dentro_de_plazo_reingreso)]] },
  ]
})
const objetivos = computed(() => props.modalidad === 'm10' ? diagnostico.value?.diagnostico_objetivos_m10?.map(item => item.objetivo_modalidad_10.nombre) ?? [] : props.modalidad === 'm40' ? diagnostico.value?.diagnostico_objetivos_m40?.map(item => item.objetivo_modalidad_40.nombre) ?? [] : [])
const criterios = computed(() => props.modalidad === 'm10' ? diagnostico.value?.modalidad10_criterios ?? [] : props.modalidad === 'm40' ? diagnostico.value?.modalidad40_criterios ?? [] : [])
</script>

<template>
  <div class="space-y-3 text-profundo-500">
    <section class="rounded-xl border border-neutral-200 bg-white p-4 sm:p-6">
      <div class="flex justify-between gap-3 text-sm"><h3 class="font-semibold"><span class="mr-2 rounded-full bg-slate-900 px-2 py-1 text-white">1</span>Estatus del trámite</h3><span class="text-xs text-neutral-500">Avance independiente de la modalidad</span></div>
      <div class="mt-6 overflow-x-auto pb-2 pointer-events-none"><UStepper :items="pasos" :model-value="pasoActual" color="warning" class="min-w-[650px]" /></div>
      <div class="mt-4 flex flex-wrap items-center gap-2 text-xs text-neutral-500"><span>Finales alternativos:</span><UButton variant="outline" color="neutral" disabled title="El backend aún no distingue este final">No procede</UButton><UButton variant="outline" color="neutral" disabled title="El backend aún no distingue este final">No interesado</UButton></div>
      <div class="mt-5 grid gap-4 sm:grid-cols-2"><label class="text-sm">Estatus<select :value="etiquetaSeguimiento(seguimiento)" disabled class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2"><option>{{ etiquetaSeguimiento(seguimiento) }}</option></select></label><div class="flex items-center rounded-lg border-l-4 border-sky-400 bg-marca-200 px-4 text-sm">{{ seguimiento.fase?.nombre ?? 'Fase no disponible' }} · {{ seguimiento.estatus?.nombre ?? 'Estatus no disponible' }}</div></div>
      <div class="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm"><span>Última actualización: <strong>{{ fechaVisible(seguimiento.actualizado_el) }}</strong></span><div class="flex gap-2"><UButton variant="outline" color="neutral" disabled>Cancelar</UButton><UButton color="warning" disabled title="Disponible en la etapa 4">Guardar cambios</UButton></div></div>
    </section>
    <section class="rounded-xl border border-neutral-200 bg-white p-4 sm:p-6"><h3 class="text-sm font-semibold"><span class="mr-2 rounded-full bg-slate-900 px-2 py-1 text-white">2</span>Datos del trámite</h3><p class="mt-1 text-xs text-neutral-500">Los campos F1 vienen del diagnóstico especializado y son de solo lectura</p>
      <h4 class="mt-5 font-semibold">Se captura en este módulo</h4><div class="mt-2 grid gap-3 rounded-lg bg-marca-200 p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"><label class="text-sm font-medium">Fecha de cita IMSS<input :value="fechaCivil(seguimiento.fecha_cita_imss)" type="date" disabled class="mt-1 block w-full rounded-md border bg-white px-3 py-2"></label><label class="text-sm font-medium">Último salario diario registrado<div class="mt-1 flex items-center rounded-md border bg-white px-2"><span>$</span><input :value="seguimiento.ultimo_salario_diario_registrado ?? ''" type="number" disabled class="min-w-0 flex-1 px-2 py-2"><span class="text-xs text-neutral-500">MXN</span></div></label><UButton color="warning" disabled title="Disponible en la etapa 4">Guardar</UButton></div>
      <p v-if="cargandoDetalle" role="status" class="mt-5 text-sm">Cargando diagnóstico…</p><p v-else-if="errorDetalle" role="alert" class="mt-5 text-sm text-red-700">{{ errorDetalle }}</p>
      <template v-else><div v-for="grupo in grupos" :key="grupo.titulo" class="mt-6"><h4 class="mb-3 text-sm font-medium">{{ grupo.titulo }}</h4><dl class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"><div v-for="[etiqueta, contenido] in grupo.campos" :key="etiqueta"><dt class="text-xs font-semibold text-neutral-500">{{ etiqueta }} <span class="rounded bg-neutral-200 px-1 text-[10px]">F1</span></dt><dd class="mt-1 rounded-lg bg-neutral-50 px-3 py-3 text-sm font-medium">{{ contenido }}</dd></div></dl></div>
      <div v-if="modalidad !== 'm40r'" class="mt-6"><h4 class="mb-2 text-sm font-medium">Objetivos de {{ nombresModalidad[modalidad] }}</h4><div class="flex flex-wrap gap-2"><span v-for="objetivo in objetivos" :key="objetivo" class="rounded-full border border-profundo-500 bg-profundo-500 px-3 py-1 text-xs text-white"><UIcon name="i-lucide-check" class="mr-1 inline-block size-4" />{{ objetivo }}</span><span v-if="!objetivos.length" class="text-sm text-neutral-500">Sin objetivos disponibles.</span></div></div>
      <h4 class="mt-6 mb-2 text-sm font-medium">{{ modalidad === 'm40r' ? 'Preguntas de conveniencia' : 'Criterios de procedencia' }}</h4><div class="overflow-x-auto"><table class="w-full min-w-[540px] text-left text-sm"><thead class="bg-marca-100"><tr><th class="p-3">Criterio</th><th class="p-3">Resultado</th><th class="p-3">Observación</th></tr></thead><tbody><tr v-for="criterio in criterios" :key="criterio.criterio" class="even:bg-marca-200"><th class="p-3 font-semibold">{{ criterio.criterio }}</th><td class="p-3 font-semibold">{{ criterio.cumplimiento ?? valor(criterio.cumple) }}</td><td class="p-3">{{ criterio.observaciones ?? 'No disponible' }}</td></tr><tr v-if="!criterios.length"><td colspan="3" class="p-3 text-neutral-500">Sin información disponible.</td></tr></tbody></table></div>
      <div v-if="modalidad === 'm40'" class="mt-6"><h4 class="mb-2 text-sm font-semibold uppercase">Escenario estimado</h4><dl class="grid gap-3 rounded-xl bg-profundo-500 p-5 text-white sm:grid-cols-4"><div v-for="etiqueta in ['Costo mensual estimado', 'Inversión total estimada', 'Pensión mensual estimada', 'Meses de recuperación']" :key="etiqueta"><dt class="text-xs text-neutral-200">{{ etiqueta }}</dt><dd class="mt-2 text-lg font-bold">No disponible</dd></div></dl></div></template>
    </section>
    <section id="documentos" class="rounded-xl border border-neutral-200 bg-white p-4 sm:p-6"><h3 class="text-sm font-semibold"><span class="mr-2 rounded-full bg-slate-900 px-2 py-1 text-white">3</span>Documentación</h3><p class="mt-1 text-xs text-neutral-500">Documentos de {{ nombresModalidad[modalidad] }}</p>
      <div class="mt-5 overflow-x-auto"><table class="w-full min-w-[600px] text-left text-sm"><thead class="bg-marca-100"><tr><th class="p-3">Documento</th><th class="p-3">Creado el</th><th class="p-3">Tipo</th><th class="p-3">Acciones</th></tr></thead><tbody><tr v-for="documento in documentos" :key="documento.id" class="border-b border-neutral-200 even:bg-marca-200"><th class="p-3 font-semibold"><UIcon name="i-lucide-file-text" class="mr-2 inline-block size-4 text-marca-700" />{{ documento.nombre_archivo_original || 'Sin nombre' }}</th><td class="p-3">{{ fechaVisible(documento.fecha_carga) }}</td><td class="p-3">{{ documento.tipo_documento.nombre }}</td><td class="whitespace-nowrap p-3"><UButton v-for="accion in ['eye', 'download', 'pencil', 'trash-2']" :key="accion" :icon="`i-lucide-${accion}`" :ui="{ leadingIcon: 'size-4' }" variant="ghost" color="neutral" :disabled="accion === 'download'" title="Disponible en la etapa 4" :aria-label="`Acción documental pendiente: ${accion}`" @click="emit('accion', accion, documento)" /></td></tr><tr v-if="!documentos.length"><td colspan="4" class="p-3 text-neutral-500">Sin documentos para esta modalidad.</td></tr></tbody></table></div>
      <div class="mt-4 flex flex-wrap items-center gap-3 rounded-xl border-2 border-dashed border-marca-600 bg-marca-50 p-4"><UButton icon="i-lucide-upload" variant="outline" color="neutral" @click="emit('subir', modalidad)">Seleccionar o arrastrar un archivo</UButton><span class="text-xs text-neutral-500">Carga documental pendiente · Se asignará a {{ clienteNombre }}</span></div>
    </section>
  </div>
</template>
