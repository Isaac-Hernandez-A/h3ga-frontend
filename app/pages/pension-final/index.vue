<script setup lang="ts">
import type { FaseId } from "~/types/pension-final";
import {
  ORDEN_LISTADO_OPCIONES,
  usePensionFinalListado,
} from "~/composables/usePensionFinal";

definePageMeta({ titulo: "Pensión final" });
const {
  clientes,
  indicadores,
  cargando,
  cargandoIndicadores,
  error,
  errorIndicadores,
  pagina,
  limit,
  total,
  totalPages,
  busqueda,
  fase,
  orden,
  setBusqueda,
  limpiarFiltros,
  cargarIndicadores,
  cargarListado,
} = usePensionFinalListado();

const iniciales = (nombre: string) =>
  nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((palabra) => palabra.charAt(0))
    .join("")
    .toUpperCase();

const fases = [
  { label: "TODOS", value: "todos" },
  { label: "IMSS-ISSSTE", value: "imss" },
  { label: "UNIFICACIÓN DE AFORE", value: "afore" },
  { label: "SAR 92", value: "sar92" },
] as const;

type IndicadorVista = {
  key: string;
  label: string;
  valor: number | null;
  icono: string;
  tono: string;
};

const indicadoresVista = computed<IndicadorVista[]>(() => {
  const i = indicadores.value;
  return [
    {
      key: "programados",
      label: "Clientes con compromiso programado",
      valor: i?.clientesConCompromisosProgramados ?? null,
      icono: "i-lucide-users-round",
      tono: "bg-neutral-200",
    },
    {
      key: "vencidas",
      label: "Acciones vencidas",
      valor: i?.etapasConAccionesVencidas ?? null,
      icono: "i-lucide-clock-3",
      tono: "bg-amber-100",
    },
    // Sin correspondencia backend verificada para "Por iniciar" (backend expone etapas_en_proceso; no se inventa equivalencia).
    {
      key: "por_iniciar",
      label: "Por iniciar",
      valor: i?.etapasPorIniciar ?? null,
      icono: "i-lucide-chart-no-axes-column",
      tono: "bg-sky-100",
    },
    {
      key: "finalizadas",
      label: "Fases finalizadas",
      valor: i?.etapasFinalizadas ?? null,
      icono: "i-lucide-check",
      tono: "bg-green-100",
    },
    {
      key: "restringidas",
      label: "Bloqueadas o restringidas",
      valor: i?.etapasRestringidas ?? null,
      icono: "i-lucide-triangle-alert",
      tono: "bg-red-100",
    },
  ];
});

const busquedaInput = computed({
  get: () => busqueda.value,
  set: (value: string) => setBusqueda(value),
});

const totalPaginasSeguro = computed(() => Math.max(1, totalPages.value));
const hayResultados = computed(() => clientes.value.length > 0);
const mostrarPaginacion = computed(() => totalPaginasSeguro.value > 1);

function etiquetaFase(id: FaseId) {
  return fases.find((f) => f.value === id)?.label ?? id;
}
function claseFase(id: FaseId) {
  return id === "imss"
    ? "bg-marca-200 text-sky-800"
    : id === "afore"
      ? "bg-acento-200 text-acento-800"
      : "bg-neutral-200 text-profundo-500";
}

onMounted(async () => {
  await Promise.all([cargarIndicadores(), cargarListado()]);
});
</script>

<template>
  <section class="space-y-8 text-profundo-500">
    <p class="text-sm text-neutral-600">
      Clientes en la recta Final. Entra a un expediente para dar seguimiento a
      sus fases opcionales y al proceso obligatorio.
    </p>
    <UAlert
      v-if="errorIndicadores"
      color="warning"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      title="No se pudieron cargar los indicadores"
      :description="errorIndicadores"
    />
    <div class="final-indicadores grid gap-4">
      <UCard v-for="item in indicadoresVista" :key="item.key" class="shadow-sm">
        <div class="flex items-center gap-3">
          <span
            class="flex size-11 shrink-0 items-center justify-center rounded-full"
            :class="item.tono"
            ><UIcon :name="item.icono" class="size-5"
          /></span>
          <div>
            <p class="text-xs font-semibold text-neutral-600">
              {{ item.label }}
            </p>
            <p class="font-display text-2xl font-semibold text-profundo-900">
              <template v-if="cargandoIndicadores && item.valor === null"
                >—</template
              >
              <template v-else>{{ item.valor ?? "No disponible" }}</template>
            </p>
          </div>
        </div>
      </UCard>
    </div>
    <UCard class="shadow-sm">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <UInput
          v-model="busquedaInput"
          icon="i-lucide-search"
          placeholder="Buscar por asesor o cliente...."
          aria-label="Buscar por asesor o cliente"
          class="w-full sm:max-w-md"
        />
        <div class="flex gap-2">
          <USelect
            v-model="orden"
            :items="[...ORDEN_LISTADO_OPCIONES]"
            aria-label="Ordenar clientes"
          /><UTooltip text="Limpiar filtros"
            ><UButton
              icon="i-lucide-filter-x"
              aria-label="Limpiar filtros"
              color="neutral"
              variant="outline"
              @click="limpiarFiltros()"
          /></UTooltip>
        </div>
      </div>
      <div
        class="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-neutral-300 p-2"
      >
        <span class="px-2 text-xs text-neutral-600">Fases:</span
        ><UTabs v-model="fase" :items="[...fases]" class="min-w-0 flex-1" />
      </div>
    </UCard>
    <UAlert
      v-if="error"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      title="No se pudo cargar el listado"
      :description="error"
    >
      <template #actions>
        <UButton
          color="neutral"
          variant="outline"
          size="sm"
          @click="cargarListado()"
          >Reintentar</UButton
        >
      </template>
    </UAlert>
    <div
      v-if="cargando"
      class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
    >
      <UCard v-for="n in 4" :key="`sk-${n}`" class="shadow-md">
        <div class="space-y-3">
          <USkeleton class="h-10 w-full" />
          <USkeleton class="h-16 w-full" />
          <USkeleton class="h-6 w-2/3" />
          <USkeleton class="h-10 w-full" />
        </div>
      </UCard>
    </div>
    <div v-else-if="hayResultados" class="final-clientes grid gap-6">
      <UCard v-for="cliente in clientes" :key="cliente.id" class="shadow-md">
        <div class="flex items-center gap-3 border-b border-neutral-200 pb-3">
          <!-- Avatar del cliente -->
          <span
            class="flex size-14 shrink-0 items-center justify-center rounded-full border-2 border-marca-300 bg-marca-100 text-lg font-semibold text-marca-800 shadow-inner"
          >
            {{ iniciales(cliente.nombre) }}
          </span>

          <!-- Nombre y estado -->
          <div class="flex min-w-0 flex-1 flex-col items-start gap-1">
            <span class="w-full wrap-break-words font-semibold">
              {{ cliente.nombre }}
            </span>

            <UBadge
              :class="{
                'bg-amber-100 text-amber-800': cliente.estado === 'Pendiente',
                'bg-teal-100 text-teal-800': cliente.estado === 'En proceso',
                'bg-green-100 text-green-800': cliente.estado === 'Finalizado',
                'bg-red-100 text-red-800': cliente.estado === 'Cancelado',
              }"
              variant="soft"
              size="sm"
            >
              {{ cliente.estado?.toUpperCase() ?? "No disponible" }}
            </UBadge>
          </div>
        </div>
        <div
          class="mt-4 flex items-center justify-between rounded-lg border border-marca-700/40 bg-marca-50 px-3 py-5 text-sm"
        >
          <span class="flex items-center gap-2 text-neutral-600"
            ><UIcon name="i-lucide-calendar-days" class="size-4" />Fecha de
            ingreso</span
          ><strong>{{ cliente.fechaIngresoVisible ?? "No disponible" }}</strong>
        </div>
        <p class="mt-4 text-xs text-neutral-500">Fases activas</p>
        <div class="flex flex-wrap gap-2">
          <template v-if="cliente.fasesActivas.length">
            <span
              v-for="faseActiva in cliente.fasesActivas"
              :key="faseActiva.id"
              class="rounded-sm px-3 py-1 text-xs font-medium"
              :class="claseFase(faseActiva.id)"
            >
              {{ etiquetaFase(faseActiva.id) }} · {{ faseActiva.estatus }}
            </span>
          </template>

          <span v-else class="text-sm text-neutral-500">
            Sin fases de preparación aplicables
          </span>
        </div>
        <div class="mt-4 border-t border-neutral-200 pt-3">
          <p class="text-xs text-neutral-500">Última modificación</p>
          <p class="mt-1 text-xs">
            {{ cliente.ultimaActualizacionVisible ?? "No disponible" }}
          </p>
        </div>
        <div class="mt-4 grid grid-rows-2 gap-2">
          <UButton
            :to="`/pension-final/${cliente.id}`"
            icon="i-lucide-badge-info"
            class="justify-center active:bg-acento-600 bg-acento-500 text-profundo-900 hover:bg-acento-400"
            >Ver detalles</UButton
          ><UButton
            :to="`/clientes/${cliente.id}`"
            icon="i-lucide-folder"
            color="neutral"
            variant="outline"
            class="justify-center"
            >Ver expediente</UButton
          >
        </div>
      </UCard>
    </div>
    <UAlert
      v-else-if="!error"
      color="info"
      title="No hay clientes que coincidan con los filtros."
    />
    <div v-if="mostrarPaginacion" class="flex justify-center">
      <UPagination
        v-model:page="pagina"
        :total="total"
        :items-per-page="limit"
      />
    </div>
    <p class="text-xs text-neutral-500">
      Los datos mostrados provienen del backend de Proceso Final. El detalle
      puede requerir la integración de la Tarea 4 para abrir clientes reales por
      UUID.
    </p>
  </section>
</template>

<style scoped>
@media (min-width: 640px) {
  .final-indicadores,
  .final-clientes {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (min-width: 1024px) {
  .final-indicadores,
  .final-clientes {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (min-width: 1440px) {
  .final-indicadores {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
  .final-clientes {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
