<script setup lang="ts">
import type {
  CobranzaFinalMock,
  EstadoPagoCobranza,
} from "~/types/pension-final";

const props = withDefaults(
  defineProps<{
    cobranza: CobranzaFinalMock | null;
    estadoConsulta?: "listo" | "cargando" | "error";
    mensajeError?: string;
  }>(),
  {
    estadoConsulta: "listo",
    mensajeError:
      "No fue posible consultar la información financiera. Intenta nuevamente más tarde.",
  },
);

const columnasContratos = [
  { accessorKey: "folio", header: "Folio" },
  { accessorKey: "servicio", header: "Servicio contratado" },
  { accessorKey: "estado", header: "Estado" },
  { accessorKey: "fecha_contrato", header: "Fecha contrato" },
  { accessorKey: "fecha_estimada_termino", header: "Fecha estimada término" },
  { accessorKey: "importe_contratado", header: "Importe contratado" },
  { accessorKey: "total_pagado", header: "Total pagado" },
  { accessorKey: "saldo_pendiente", header: "Saldo pendiente" },
  { accessorKey: "porcentaje_cobranza", header: "% cobranza" },
];

const columnasPagos = [
  { accessorKey: "fecha_pago", header: "Fecha de pago" },
  { accessorKey: "contrato_folio", header: "Contrato" },
  { accessorKey: "monto", header: "Monto" },
  { accessorKey: "forma_pago", header: "Forma de pago" },
  { accessorKey: "referencia", header: "Referencia" },
  { accessorKey: "folio_recibo", header: "Folio recibo" },
  { accessorKey: "estado", header: "Estado" },
];

function formatoMoneda(valor: number | null | undefined) {
  if (valor === null || valor === undefined) return "No disponible";
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
  }).format(valor);
}

function formatoPorcentaje(valor: number | null | undefined) {
  if (valor === null || valor === undefined) return "No determinable";
  return `${valor.toLocaleString("es-MX", { maximumFractionDigits: 2 })}%`;
}

function colorEstadoFinanciero(estado: string) {
  if (estado === "Pagado" || estado === "Al corriente")
    return "success" as const;
  if (estado === "Con saldo pendiente") return "warning" as const;
  if (estado === "Con sobrepago") return "error" as const;
  return "neutral" as const;
}

function colorEstadoPago(estado: EstadoPagoCobranza) {
  if (estado === "Validado") return "success" as const;
  if (
    estado === "Pendiente de revisión financiera" ||
    estado === "Pendiente de autorización"
  )
    return "warning" as const;
  if (estado === "Observado") return "info" as const;
  if (estado === "Rechazado" || estado === "Cancelado") return "error" as const;
  return "neutral" as const;
}

function colorEstadoContrato(estado: string) {
  if (estado === "Pagado") return "success" as const;
  if (estado === "En cobranza") return "warning" as const;
  if (estado === "Activo") return "info" as const;
  if (estado === "Sin total definido") return "neutral" as const;
  if (estado === "Cancelado") return "error" as const;
  return "neutral" as const;
}

const resumen = computed(() => props.cobranza?.resumen_financiero ?? null);
const contratos = computed(() => props.cobranza?.contratos ?? []);
const pagos = computed(() => props.cobranza?.pagos ?? []);
const progreso = computed(() => {
  const p = resumen.value?.porcentaje_cobranza;
  if (p === null || p === undefined) return null;
  return Math.max(0, Math.min(100, p));
});
</script>

<template>
  <UCard class="text-profundo-500">
    <div class="flex items-center gap-3 border-b border-neutral-200 pb-4">
      <span
        class="flex size-9 shrink-0 items-center justify-center rounded-full bg-neutral-200"
      >
        <UIcon name="i-lucide-wallet" class="size-5" />
      </span>
      <div class="min-w-0">
        <h4 class="font-medium">Cobranza Final</h4>
        <p class="text-xs text-neutral-600">
          Consulta financiera general del cliente. Información de solo lectura.
        </p>
      </div>
      <UBadge color="neutral" variant="soft" class="ml-auto shrink-0"
        >Solo lectura</UBadge
      >
    </div>

    <template v-if="estadoConsulta === 'cargando'">
      <div
        class="mt-5 space-y-4"
        aria-busy="true"
        aria-label="Cargando información financiera"
      >
        <UAlert
          color="neutral"
          variant="subtle"
          icon="i-lucide-loader-circle"
          title="Cargando información financiera"
          description="Consultando resumen, contratos y pagos del cliente."
        />
        <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <UCard v-for="n in 6" :key="n" class="bg-neutral-50">
            <USkeleton class="h-3 w-24" />
            <USkeleton class="mt-3 h-7 w-32" />
            <USkeleton class="mt-2 h-3 w-20" />
          </UCard>
        </div>
        <UCard class="bg-neutral-50">
          <USkeleton class="h-4 w-40" />
          <USkeleton class="mt-3 h-10 w-full" />
          <USkeleton class="mt-2 h-10 w-full" />
        </UCard>
      </div>
    </template>

    <template v-else-if="estadoConsulta === 'error'">
      <div class="mt-5 space-y-3">
        <UAlert
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          title="Error de consulta"
          :description="mensajeError"
        />
        <p class="text-xs text-neutral-500">
          La información financiera no pudo cargarse. Las demás fases del
          expediente no se ven afectadas.
        </p>
      </div>
    </template>

    <template v-else-if="cobranza && resumen">
      <UAlert
        color="neutral"
        variant="subtle"
        icon="i-lucide-info"
        class="mt-4"
        title="Resumen financiero del cliente"
        description="Consulta el estado de los contratos, los pagos registrados y el saldo pendiente del cliente. La información corresponde a su historial financiero general y no exclusivamente a la etapa de cobranza final."
      />

      <!-- Resumen financiero -->
      <div class="mt-5">
        <h5 class="font-medium">
          <UIcon
            name="i-lucide-chart-column"
            class="mr-1 inline size-4"
          />Resumen financiero
        </h5>
        <div class="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <div class="rounded-lg border border-neutral-200 bg-neutral-50 p-4">
            <p class="text-xs text-neutral-600">Total contratado</p>
            <p
              class="mt-1 font-display text-xl font-semibold text-profundo-900"
            >
              {{ formatoMoneda(resumen.total_contratado) }}
            </p>
            <p
              v-if="resumen.numero_contratos_sin_total_definido > 0"
              class="mt-1 text-xs text-amber-700"
            >
              {{ resumen.numero_contratos_sin_total_definido }} contrato(s) sin
              total definido
            </p>
          </div>
          <div class="rounded-lg border border-neutral-200 bg-neutral-50 p-4">
            <p class="text-xs text-neutral-600">Total pagado confirmado</p>
            <p
              class="mt-1 font-display text-xl font-semibold text-profundo-900"
            >
              {{ formatoMoneda(resumen.total_pagado) }}
            </p>
            <p class="mt-1 text-xs text-neutral-500">
              Solo pagos validados ({{ resumen.numero_pagos_contabilizados }} de
              {{ resumen.numero_pagos }})
            </p>
          </div>
          <div class="rounded-lg border border-neutral-200 bg-neutral-50 p-4">
            <p class="text-xs text-neutral-600">Saldo pendiente</p>
            <p
              class="mt-1 font-display text-xl font-semibold"
              :class="
                resumen.saldo_pendiente === null
                  ? 'text-neutral-600'
                  : 'text-profundo-900'
              "
            >
              {{
                resumen.saldo_pendiente === null
                  ? "No determinable"
                  : formatoMoneda(resumen.saldo_pendiente)
              }}
            </p>
            <p
              v-if="resumen.saldo_pendiente === null"
              class="mt-1 text-xs text-neutral-500"
            >
              Depende de contratos con total definido.
            </p>
          </div>
          <div class="rounded-lg border border-neutral-200 bg-neutral-50 p-4">
            <p class="text-xs text-neutral-600">Porcentaje de cobranza</p>
            <p
              class="mt-1 font-display text-xl font-semibold text-profundo-900"
            >
              {{ formatoPorcentaje(resumen.porcentaje_cobranza) }}
            </p>
            <div
              class="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-neutral-200"
              aria-label="Progreso de cobranza"
            >
              <div
                v-if="progreso !== null"
                class="h-full rounded-full bg-acento-500 transition-all"
                :style="{ width: `${progreso}%` }"
              />
              <div v-else class="h-full w-full bg-neutral-200" />
            </div>
            <p class="mt-1 text-xs text-neutral-500">
              {{
                progreso === null
                  ? "Sin base para calcular porcentaje."
                  : "Sobre total contratado definido."
              }}
            </p>
          </div>
          <div class="rounded-lg border border-neutral-200 bg-neutral-50 p-4">
            <p class="text-xs text-neutral-600">Estado financiero</p>
            <div class="mt-2">
              <UBadge
                :color="colorEstadoFinanciero(resumen.estado_financiero)"
                variant="subtle"
                size="md"
                >{{ resumen.estado_financiero }}</UBadge
              >
            </div>
            <p class="mt-2 text-xs text-neutral-500">
              {{ resumen.numero_contratos }} contrato(s) asociado(s)
            </p>
          </div>
          <div class="rounded-lg border border-neutral-200 bg-neutral-50 p-4">
            <p class="text-xs text-neutral-600">Fecha del último pago</p>
            <p
              class="mt-1 font-display text-xl font-semibold text-profundo-900"
            >
              {{ resumen.ultimo_pago ?? "Sin pagos registrados" }}
            </p>
            <p class="mt-1 text-xs text-neutral-500">
              Último pago registrado en el historial.
            </p>
          </div>
        </div>
      </div>

      <!-- Contratos -->
      <div class="mt-6 border-t border-neutral-200 pt-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h5 class="font-medium">
            <UIcon
              name="i-lucide-file-signature"
              class="mr-1 inline size-4"
            />Contratos del cliente
          </h5>
          <span class="text-xs text-neutral-500"
            >{{ contratos.length }} contrato(s)</span
          >
        </div>
        <div
          v-if="contratos.length"
          class="final-cobranza-tabla mt-3 overflow-x-auto"
        >
          <UTable
            :data="contratos"
            :columns="columnasContratos"
            class="min-w-[980px]"
          >
            <template #servicio-cell="{ row }">
              <div class="min-w-0">
                <p class="font-medium text-profundo-700">
                  {{ row.original.servicio }}
                </p>
                <p
                  v-if="row.original.tiene_sobrepago"
                  class="mt-0.5 text-xs text-red-700"
                >
                  Con sobrepago
                </p>
              </div>
            </template>
            <template #estado-cell="{ row }">
              <UBadge
                :color="colorEstadoContrato(row.original.estado)"
                variant="subtle"
                size="sm"
                >{{ row.original.estado }}</UBadge
              >
            </template>
            <template #fecha_estimada_termino-cell="{ row }">
              <span>{{
                row.original.fecha_estimada_termino ?? "No definida"
              }}</span>
            </template>
            <template #importe_contratado-cell="{ row }">
              <span
                :class="
                  row.original.importe_contratado === null
                    ? 'text-neutral-500'
                    : ''
                "
                >{{ formatoMoneda(row.original.importe_contratado) }}</span
              >
            </template>
            <template #total_pagado-cell="{ row }">
              <span>{{ formatoMoneda(row.original.total_pagado) }}</span>
            </template>
            <template #saldo_pendiente-cell="{ row }">
              <span
                :class="
                  row.original.saldo_pendiente === null
                    ? 'text-neutral-500'
                    : ''
                "
              >
                {{
                  row.original.saldo_pendiente === null
                    ? "No determinable"
                    : formatoMoneda(row.original.saldo_pendiente)
                }}
              </span>
            </template>
            <template #porcentaje_cobranza-cell="{ row }">
              <span
                :class="
                  row.original.porcentaje_cobranza === null
                    ? 'text-neutral-500'
                    : ''
                "
                >{{ formatoPorcentaje(row.original.porcentaje_cobranza) }}</span
              >
            </template>
          </UTable>
        </div>
        <UAlert
          v-else
          class="mt-3"
          color="neutral"
          variant="subtle"
          icon="i-lucide-file-x-2"
          title="Sin contratos registrados"
          description="Este cliente no tiene contratos asociados para mostrar en Cobranza Final."
        />
      </div>

      <!-- Historial de pagos -->
      <div class="mt-6 border-t border-neutral-200 pt-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h5 class="font-medium">
              <UIcon
                name="i-lucide-receipt-text"
                class="mr-1 inline size-4"
              />Historial de pagos
            </h5>
            <p class="mt-1 text-xs text-neutral-500">
              Los pagos no validados se muestran para consulta, pero no forman
              parte del total pagado confirmado.
            </p>
          </div>
          <span class="text-xs text-neutral-500"
            >{{ pagos.length }} pago(s)</span
          >
        </div>
        <div
          v-if="pagos.length"
          class="final-cobranza-tabla mt-3 overflow-x-auto"
        >
          <UTable :data="pagos" :columns="columnasPagos" class="min-w-[920px]">
            <template #monto-cell="{ row }">
              <span class="font-medium">{{
                formatoMoneda(row.original.monto)
              }}</span>
            </template>
            <template #estado-cell="{ row }">
              <div class="flex flex-col items-start gap-1">
                <UBadge
                  :color="colorEstadoPago(row.original.estado)"
                  variant="subtle"
                  size="sm"
                  >{{ row.original.estado }}</UBadge
                >
                <span
                  v-if="!row.original.contabiliza_para_cobranza"
                  class="text-[11px] text-neutral-500"
                  >No contabilizado</span
                >
              </div>
            </template>
          </UTable>
        </div>
        <UAlert
          v-else
          class="mt-3"
          color="neutral"
          variant="subtle"
          icon="i-lucide-receipt"
          title="Sin pagos registrados"
          description="No hay pagos para mostrar. Cuando existan pagos validados, se reflejarán en el total confirmado."
        />
      </div>

      <p class="mt-5 text-xs text-neutral-500">
        <UIcon name="i-lucide-shield-check" class="mr-1 inline size-3.5" />
        Fuente de referencia: Finanzas. Pensión Final solo consulta esta
        información. Los pagos no se atribuyen individualmente a F14.
      </p>
    </template>

    <template v-else>
      <div class="mt-5 space-y-3">
        <UAlert
          color="neutral"
          variant="subtle"
          icon="i-lucide-folder-open"
          title="Sin información financiera disponible"
          description="No se encontró información de Cobranza Final para este cliente. Puede tratarse de un cliente sin contratos o sin datos financieros registrados."
        />
        <div class="grid gap-3 sm:grid-cols-3">
          <div class="rounded-lg border border-neutral-200 bg-neutral-50 p-4">
            <p class="text-xs text-neutral-600">Total contratado</p>
            <p class="mt-1 font-display text-xl font-semibold text-neutral-500">
              No disponible
            </p>
          </div>
          <div class="rounded-lg border border-neutral-200 bg-neutral-50 p-4">
            <p class="text-xs text-neutral-600">Total pagado confirmado</p>
            <p class="mt-1 font-display text-xl font-semibold text-neutral-500">
              No disponible
            </p>
          </div>
          <div class="rounded-lg border border-neutral-200 bg-neutral-50 p-4">
            <p class="text-xs text-neutral-600">Saldo pendiente</p>
            <p class="mt-1 font-display text-xl font-semibold text-neutral-500">
              No determinable
            </p>
          </div>
        </div>
        <p class="text-xs text-neutral-500">
          Estados contemplados: sin contratos, sin pagos, importes no definidos
          y error de consulta (manejado por la interfaz).
        </p>
      </div>
    </template>
  </UCard>
</template>

<style scoped>
.final-cobranza-tabla :deep(thead) {
  background: #e4f7f9;
}
.final-cobranza-tabla :deep(tbody tr:nth-child(even)) {
  background: #f3fbfc;
}
</style>
