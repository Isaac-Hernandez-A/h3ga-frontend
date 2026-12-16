<script setup lang="ts">
import type { FaseId, PestanaFinal } from '~/types/pension-final'
import { alertasFinalMock } from '~/utils/pension-final-mock'

definePageMeta({ titulo: 'Proceso final' })
const route = useRoute()
const { cliente } = usePensionFinal()
const actual = computed(() => cliente(String(route.params.id)))
const pestana = ref<PestanaFinal>('preparacion')
const resolucion = ref<FaseId>('solicitud')
const tabs = [
  { label: 'Preparación del expediente', value: 'preparacion' },
  { label: 'Resolución de pensión', value: 'resolucion' },
  { label: 'Agenda', value: 'agenda' },
]
const subTabs = [
  { label: 'Solicitud de Pensión', value: 'solicitud' },
  { label: 'Negativa de Pensión', value: 'negativa' },
  { label: 'Juicio Final', value: 'juicio' },
]
const faseResolucion = computed(() => actual.value?.fases.find(f => f.id === resolucion.value))
</script>

<template>
  <section v-if="actual" class="space-y-5 text-profundo-500">
    <div class="flex flex-wrap items-center justify-between gap-3"><div><UButton to="/pension-final" icon="i-lucide-arrow-left" variant="link" color="neutral">Regresar</UButton><h2 class="mt-2 font-display text-2xl font-semibold">Detalles</h2></div><UButton to="#expediente-final" icon="i-lucide-folder" color="neutral" variant="outline">Ver expediente</UButton></div>
    <div class="final-detalle grid items-start gap-6">
      <PensionFinalPerfilCliente :cliente="actual" />
      <div class="min-w-0 space-y-3">
        <div><h3 class="font-display text-xl font-medium">Seguimiento de Proceso Final</h3><p class="mt-3 text-sm text-neutral-600">Cada fase tiene su propio estado, documentos y citas.</p></div>
        <UTabs v-model="pestana" :items="tabs" class="w-full" />
        <template v-if="pestana === 'preparacion'">
          <div class="flex items-center gap-3 rounded-xl bg-neutral-200 p-4"><span class="flex size-8 items-center justify-center rounded-full bg-profundo-500 font-semibold text-white">1</span><div><h4 class="font-medium">Preparación del expediente</h4><p class="text-xs text-neutral-600">Gestiones previas que permiten revisar, unificar o recuperar información y recursos de seguridad social del cliente, según las necesidades de su expediente.</p></div></div>
          <PensionFinalFasePanel v-for="fase in actual.fases.filter(f => ['imss', 'afore', 'sar92'].includes(f.id))" :key="fase.id" :fase="fase" :cliente-id="actual.id" />
        </template>
        <template v-else-if="pestana === 'resolucion'">
          <div class="flex items-center gap-3 rounded-xl bg-neutral-200 p-4"><span class="flex size-8 items-center justify-center rounded-full bg-profundo-500 font-semibold text-white">2</span><div><h4 class="font-medium">Seguimiento y resolución de pensión</h4><p class="text-xs text-neutral-600">Supervisa el avance de la solicitud de pensión, la respuesta de la institución y las gestiones de negativa o juicio que correspondan, hasta alcanzar una resolución del caso.</p></div></div>
          <UTabs v-model="resolucion" :items="subTabs" class="w-full" />
          <PensionFinalFasePanel v-if="faseResolucion && resolucion === 'solicitud'" :key="faseResolucion.id" :fase="faseResolucion" :cliente-id="actual.id" />
          <UAlert v-else color="info" title="Sin detalle de seguimiento en la referencia" description="La documentación solo identifica esta fase por nombre. Su contenido se definirá al integrar los datos reales." />
        </template>
        <UCard v-else>
          <div class="flex items-center gap-3 border-b border-neutral-200 pb-4"><span class="flex size-9 items-center justify-center rounded-full bg-neutral-200"><UIcon name="i-lucide-calendar-days" class="size-5" /></span><div><h4 class="font-medium">Agenda</h4><p class="text-xs text-neutral-600">Citas del cliente y de sus trámites, ordenadas por fecha.</p></div></div>
          <div class="mt-5 space-y-3"><div v-for="alerta in alertasFinalMock" :key="alerta.id" class="flex flex-wrap items-center gap-2 border-l-4 border-amber-500 px-3 py-2 text-sm"><UIcon name="i-lucide-triangle-alert" class="size-4 text-amber-600" /><span>{{ alerta.titulo }}</span><UBadge color="warning" variant="outline" icon="i-lucide-badge-info">{{ alerta.fecha }}</UBadge></div></div>
        </UCard>
        <p class="text-xs text-neutral-500">Datos de muestra. Los cambios solo duran durante esta sesión.</p>
      </div>
    </div>
  </section>
  <UAlert v-else color="warning" title="Cliente de muestra no encontrado" description="Regresa al listado de Pensión final para elegir un cliente."><template #actions><UButton to="/pension-final" color="neutral" variant="outline">Ver clientes</UButton></template></UAlert>
</template>

<style scoped>
@media (min-width: 1440px) { .final-detalle { grid-template-columns: minmax(310px, 1fr) minmax(0, 2fr); } }
</style>
