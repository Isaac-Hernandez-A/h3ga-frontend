<script setup lang="ts">
import type { ClienteFinal, FaseId } from "~/types/pension-final";
import { indicadoresFinalMock } from "~/utils/pension-final-mock";

definePageMeta({ titulo: "Proceso final" });
const { clientes } = usePensionFinal();
const busqueda = ref("");
const fase = ref<FaseId>("imss");
const orden = ref("Más recientes");
const pagina = ref(1);
const fases = [
  { label: "IMSS–ISSSTE", value: "imss" },
  { label: "UNIFICACIÓN DE AFORE", value: "afore" },
  { label: "SAR 92", value: "sar92" },
] as const;
// Los cinco contadores pertenecen a la maqueta; no representan un cálculo del backend.
const filtrados = computed(() => {
  const q = busqueda.value.trim().toLocaleLowerCase();
  return clientes.value
    .filter(
      (c) =>
        c.fasesActivas.includes(fase.value) &&
        (!q || `${c.nombre} ${c.asesor}`.toLocaleLowerCase().includes(q)),
    )
    .toSorted((a, b) => {
      const diff =
        Number(a.id.split("-").at(-1)) - Number(b.id.split("-").at(-1));
      return orden.value === "Más recientes" ? diff : -diff;
    });
});
const visibles = computed(() =>
  filtrados.value.slice((pagina.value - 1) * 8, pagina.value * 8),
);
watch([busqueda, fase, orden], () => {
  pagina.value = 1;
});
function limpiar() {
  busqueda.value = "";
  fase.value = "imss";
  orden.value = "Más recientes";
}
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
function estadoColor(c: ClienteFinal) {
  return c.estado === "Finalizado"
    ? "success"
    : c.estado === "Cancelado"
      ? "error"
      : "neutral";
}
</script>

<template>
  <section class="space-y-8 text-profundo-500">
    <p class="text-sm text-neutral-600">
      Clientes en la recta Final. Entra a un expediente para dar seguimiento a
      sus fases opcionales y al proceso obligatorio.
    </p>
    <div class="final-indicadores grid gap-4">
      <UCard
        v-for="item in indicadoresFinalMock"
        :key="item.label"
        class="shadow-sm"
      >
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
              {{ item.valor }}
            </p>
          </div>
        </div>
      </UCard>
    </div>
    <UCard class="shadow-sm">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <UInput
          v-model="busqueda"
          icon="i-lucide-search"
          placeholder="Buscar por asesor o cliente...."
          aria-label="Buscar por asesor o cliente"
          class="w-full sm:max-w-md"
        />
        <div class="flex gap-2">
          <USelect
            v-model="orden"
            :items="['Más recientes', 'Más antiguos']"
            aria-label="Ordenar clientes"
          /><UTooltip text="Limpiar filtros"
            ><UButton
              icon="i-lucide-filter-x"
              aria-label="Limpiar filtros"
              color="neutral"
              variant="outline"
              @click="limpiar"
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
    <div v-if="visibles.length" class="final-clientes grid gap-6">
      <UCard v-for="cliente in visibles" :key="cliente.id" class="shadow-md">
        <div
          class="flex items-center justify-between gap-2 border-b border-neutral-200 pb-3"
        >
          <span class="flex min-w-0 items-center gap-2 font-semibold"
            ><UIcon
              name="i-lucide-circle-user-round"
              class="size-9 shrink-0 text-marca-700"
            /><span class="truncate">{{ cliente.nombre }}</span></span
          ><UBadge :color="estadoColor(cliente)" variant="outline" size="sm">{{
            cliente.estado
          }}</UBadge>
        </div>
        <div
          class="mt-4 flex items-center justify-between rounded-lg border border-marca-700/40 bg-marca-50 px-3 py-5 text-sm"
        >
          <span class="flex items-center gap-2 text-neutral-600"
            ><UIcon name="i-lucide-calendar-days" class="size-4" />Fecha de
            ingreso</span
          ><strong>{{ cliente.ingreso }}</strong>
        </div>
        <p class="mt-4 text-xs text-neutral-500">Fases activas</p>
        <div class="mt-1 min-h-11 space-y-1">
          <div v-for="id in cliente.fasesActivas" :key="id">
            <UBadge :class="claseFase(id)" variant="soft" size="sm"
              >{{ etiquetaFase(id) }} • En análisis</UBadge
            >
          </div>
        </div>
        <div class="mt-4 border-t border-neutral-200 pt-3">
          <p class="text-xs text-neutral-500">Última actualización</p>
          <p class="mt-1 text-xs">{{ cliente.actualizado }}</p>
        </div>
        <div class="mt-4 grid grid-rows-2 gap-2">
          <UButton
            :to="`/pension-final/${cliente.id}`"
            icon="i-lucide-badge-info"
            class="justify-center bg-acento-500 text-profundo-900 hover:bg-acento-400"
            >Ver detalles</UButton
          ><UButton
            :to="`/pension-final/${cliente.id}#expediente-final`"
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
      v-else
      color="info"
      title="No hay clientes que coincidan con los filtros."
    />
    <div v-if="filtrados.length > 8" class="flex justify-center">
      <UPagination
        v-model:page="pagina"
        :total="filtrados.length"
        :items-per-page="8"
      />
    </div>
    <p class="text-xs text-neutral-500">
      Datos de muestra. Los cambios realizados en el detalle solo duran durante
      esta sesión.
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
