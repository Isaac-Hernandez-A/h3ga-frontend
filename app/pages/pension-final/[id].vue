<script setup lang="ts">
import type { FaseId, PestanaFinal, PestanaResolucion } from "~/types/pension-final";
import { ApiError } from "~/utils/api-error";
import { usePensionFinalApi } from "~/composables/usePensionFinalApi";
import { adaptarClienteDetalle, adaptarClienteFinalDetalle, adaptarCobranza, adaptarCompromiso, fechaIsoAVisible } from "~/utils/pension-final-api";
import type { ClientePersonaApiMin, DatosInstitucionalesPfMin, HistorialLaboralPfMin } from "~/utils/pension-final-api";

definePageMeta({ titulo: "Proceso final" });
const route = useRoute();
const api = usePensionFinalApi();
const apiBase = useApi();

const clienteId = computed(() => String(route.params.id ?? ""));
const cargando = ref(true);
const errorCarga = ref<string | null>(null);
const noEncontrado = ref(false);
const actual = ref<import("~/types/pension-final").ClienteFinal | null>(null);
const cobranza = ref<import("~/types/pension-final").CobranzaFinalMock | null>(null);
const estadoCobranza = ref<"listo" | "cargando" | "error">("cargando");
const mensajeErrorCobranza = ref("No fue posible consultar la información financiera. Intenta nuevamente más tarde.");
const agenda = ref<Array<{ id: string; titulo: string; fecha: string; clasificacion: string }>>([]);
const estadoAgenda = ref<"listo" | "cargando" | "error">("cargando");

const pestana = ref<PestanaFinal>("preparacion");
const resolucion = ref<PestanaResolucion>("solicitud");
const tabs = [
  { label: "Preparación del expediente", value: "preparacion" },
  { label: "Resolución de pensión", value: "resolucion" },
  { label: "Agenda", value: "agenda" },
];
const subTabs = [
  { label: "Solicitud de Pensión", value: "solicitud" },
  { label: "Negativa de Pensión", value: "negativa" },
  { label: "Juicio Final", value: "juicio" },
  { label: "Cobranza Final", value: "cobranza" },
];

function mensajeError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 404) return "Cliente no encontrado.";
    if (error.status === 401) return "Tu sesión expiró. Inicia sesión nuevamente.";
    if (error.status === 403) return "No tienes permiso para consultar este cliente.";
    if (error.status === 0) return "No se pudo conectar con el servidor.";
    return error.message || "No se pudo cargar el detalle del cliente.";
  }
  return "No se pudo cargar el detalle del cliente.";
}

async function cargar() {
  cargando.value = true;
  errorCarga.value = null;
  noEncontrado.value = false;
  actual.value = null;
  cobranza.value = null;
  estadoCobranza.value = "cargando";
  agenda.value = [];
  estadoAgenda.value = "cargando";

  const id = clienteId.value;
  if (!id) {
    noEncontrado.value = true;
    cargando.value = false;
    estadoCobranza.value = "error";
    estadoAgenda.value = "error";
    return;
  }

  const [
  personaRes,
  detalleRes,
  objetivosRes,
  catalogoObjetivosRes,
  datosInstRes,
  historialRes,
  compromisosRes,
] = await Promise.allSettled([
  apiBase.get<ClientePersonaApiMin>(`/ruta/clientes/${encodeURIComponent(id)}`),
  api.cliente(id),
  apiBase.get<Array<{ objetivo_id: number }>>(`/clientes/${encodeURIComponent(id)}/objetivos-especificos`),
  apiBase.get<Array<{ id: number; nombre: string }>>("/catalogos/objetivos-especificos"),
  apiBase.get<DatosInstitucionalesPfMin>(`/gestion/documental/clientes/${encodeURIComponent(id)}/datos-institucionales`),
  apiBase.get<HistorialLaboralPfMin>(`/clientes/${encodeURIComponent(id)}/historial-laboral`),
  api.compromisosCliente(id),
]);

  // Detalle de proceso final es indispensable para las fases.
  if (detalleRes.status === "rejected") {
    const err = detalleRes.reason;
    if (err instanceof ApiError && err.status === 404) noEncontrado.value = true;
    else errorCarga.value = mensajeError(err);
    cargando.value = false;
    estadoCobranza.value = "error";
    estadoAgenda.value = "error";
    return;
  }

  const detalleUi = adaptarClienteDetalle(detalleRes.value);
  const persona = personaRes.status === "fulfilled" ? personaRes.value : null;
  const objetivos = objetivosRes.status === "fulfilled" ? (objetivosRes.value ?? []) : [];
  const catalogoObjetivos = catalogoObjetivosRes.status === "fulfilled" ? (catalogoObjetivosRes.value ?? []) : [];
  const nombreObjetivoPorId = new Map(catalogoObjetivos.map((o) => [o.id, o.nombre]));
  const objetivosNombres = objetivos
    .map((o) => nombreObjetivoPorId.get(o.objetivo_id))
    .filter((n): n is string => !!n);

  const datosInstitucionales = datosInstRes.status === "fulfilled" ? datosInstRes.value : null;
  const historialLaboral = historialRes.status === "fulfilled" ? historialRes.value : null;
  const asesorNombre: string | null = null;

  actual.value = adaptarClienteFinalDetalle({
    clientePersona: persona,
    detalle: detalleUi,
    objetivosNombres,
    datosInstitucionales,
    historialLaboral,
    asesorNombre,
  });

  if (compromisosRes.status === "fulfilled") {
    agenda.value = (compromisosRes.value ?? []).map((c) => {
      const a = adaptarCompromiso(c);
      return {
        id: a.id,
        titulo: a.accion?.trim() ? `${a.etapaNombre}: ${a.accion}` : a.etapaNombre,
        fecha: a.fechaCompromisoVisible ?? "Sin fecha",
        clasificacion: a.clasificacion,
      };
    });
    estadoAgenda.value = "listo";
  } else {
    estadoAgenda.value = "error";
  }

  cargando.value = false;

   // Cobranza Final (F14)
  try {
    estadoCobranza.value = "cargando";

    const respuesta = await api.cobranzaFinal(id);
    const datosAdaptados = adaptarCobranza(respuesta);

    // Diagnóstico temporal de la integración financiera.
    console.debug("[F14] Contratos recibidos:", respuesta.contratos?.length);
    console.debug("[F14] Pagos recibidos:", respuesta.pagos?.length);
    console.debug("[F14] Contratos adaptados:", datosAdaptados.contratos.length);
    console.debug("[F14] Pagos adaptados:", datosAdaptados.pagos.length);

    if (actual.value) {
      datosAdaptados.identificacion_cobranza_final.nombre_cliente =
        actual.value.nombre;
    }

    cobranza.value = datosAdaptados;
    estadoCobranza.value = "listo";

  } catch (err) {
    cobranza.value = null;
    estadoCobranza.value = "error";

    mensajeErrorCobranza.value =
      err instanceof ApiError
        ? err.message
        : "No fue posible consultar la información financiera.";
  }
}

onMounted(() => {
  void cargar();
});

const faseResolucion = computed(() => {
  if (resolucion.value === "cobranza") return undefined;
  return actual.value?.fases.find((f) => f.id === resolucion.value);
});

const fasesPreparacion: FaseId[] = ["imss", "afore", "sar92"];

const fasesPreparacionHabilitadas = computed(() => {
  const cliente = actual.value;

  if (!cliente) return [];

  return cliente.fases.filter(
    (fase) =>
      fasesPreparacion.includes(fase.id) &&
      cliente.fasesActivas.includes(fase.id),
  );
});
</script>

<template>
  <section v-if="cargando" class="space-y-4 text-profundo-500" aria-busy="true">
    <UButton to="/pension-final" icon="i-lucide-arrow-left" variant="link" color="neutral">Regresar</UButton>
    <UAlert color="neutral" variant="subtle" icon="i-lucide-loader-circle" title="Cargando detalle" description="Consultando información del cliente y su proceso final." />
    <div class="grid grid-cols-1 gap-6 desktop:grid-cols-10">
      <UCard class="desktop:col-span-4"><USkeleton class="h-8 w-2/3" /><USkeleton class="mt-4 h-40 w-full" /></UCard>
      <UCard class="desktop:col-span-6"><USkeleton class="h-6 w-1/2" /><USkeleton class="mt-4 h-64 w-full" /></UCard>
    </div>
  </section>

  <UAlert
    v-else-if="errorCarga"
    color="error"
    variant="subtle"
    icon="i-lucide-circle-alert"
    title="No se pudo cargar el detalle"
    :description="errorCarga"
  >
    <template #actions>
      <UButton color="neutral" variant="outline" @click="cargar">Reintentar</UButton>
      <UButton to="/pension-final" color="neutral" variant="ghost">Ver clientes</UButton>
    </template>
  </UAlert>

  <section v-else-if="actual" class="space-y-5 text-profundo-500">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <UButton
          to="/pension-final"
          icon="i-lucide-arrow-left"
          variant="link"
          color="neutral"
          >Regresar</UButton
        >
        <h2 class="mt-2 font-display text-2xl font-semibold">Detalles</h2>
      </div>
      <UButton
        to="#expediente-final"
        icon="i-lucide-folder"
        color="neutral"
        variant="outline"
        >Ver expediente</UButton
      >
    </div>
    <div class="grid grid-cols-1 items-start gap-6 desktop:grid-cols-10">
      <PensionFinalPerfilCliente :cliente="actual" />
      <div class="min-w-0 w-full space-y-3 desktop:col-span-6">
        <div>
          <h3 class="font-display text-xl font-medium">
            Seguimiento de Proceso Final
          </h3>
          <p class="mt-3 text-sm text-neutral-600">
            Cada fase tiene su propio estado, documentos y citas.
          </p>
        </div>
        <UTabs v-model="pestana" :items="tabs" class="w-full" />
        <template v-if="pestana === 'preparacion'">
          <div class="flex items-center gap-3 rounded-xl bg-neutral-200 p-4">
            <span
              class="flex size-8 items-center justify-center rounded-full bg-profundo-500 font-semibold text-white"
              >1</span
            >
            <div>
              <h4 class="font-medium">Preparación del expediente</h4>
              <p class="text-xs text-neutral-600">
                Gestiones previas que permiten revisar, unificar o recuperar
                información y recursos de seguridad social del cliente, según
                las necesidades de su expediente.
              </p>
            </div>
          </div>
          <PensionFinalFasePanel
            v-for="fase in fasesPreparacionHabilitadas"
            :key="`${actual.id}-${fase.id}`"
            :fase="fase"
            :cliente-id="actual.id"
            @actualizado="cargar"
          />

          <UAlert
            v-if="!fasesPreparacionHabilitadas.length"
            color="neutral"
            variant="subtle"
            icon="i-lucide-info"
            title="Sin fases de preparación habilitadas"
            description="El cliente no tiene fases opcionales habilitadas para la preparación de su expediente."
          />
        </template>
        <template v-else-if="pestana === 'resolucion'">
          <div class="flex items-center gap-3 rounded-xl bg-neutral-200 p-4">
            <span
              class="flex size-8 items-center justify-center rounded-full bg-profundo-500 font-semibold text-white"
              >2</span
            >
            <div>
              <h4 class="font-medium">Seguimiento y resolución de pensión</h4>
              <p class="text-xs text-neutral-600">
                Supervisa el avance de la solicitud de pensión, la respuesta de
                la institución y las gestiones de negativa o juicio que
                correspondan, hasta alcanzar una resolución del caso.
              </p>
            </div>
          </div>
          <UTabs v-model="resolucion" :items="subTabs" class="w-full" />
          <PensionFinalFasePanel
            v-if="
              faseResolucion &&
              (resolucion === 'solicitud' ||
                resolucion === 'negativa' ||
                resolucion === 'juicio')
            "
            :key="faseResolucion.id"
            :fase="faseResolucion"
            :cliente-id="actual.id"
            @actualizado="cargar"
          />
          <PensionFinalCobranzaPanel
            v-else-if="resolucion === 'cobranza'"
            :cobranza="cobranza"
            :estado-consulta="estadoCobranza"
            :mensaje-error="mensajeErrorCobranza"
          />
          <UAlert
            v-else
            color="info"
            title="Sin detalle de seguimiento disponible"
            description="Esta fase no cuenta con información para mostrar en este momento."
          />
        </template>
        <UCard v-else>
          <div class="flex items-center gap-3 border-b border-neutral-200 pb-4">
            <span
              class="flex size-9 items-center justify-center rounded-full bg-neutral-200"
              ><UIcon name="i-lucide-calendar-days" class="size-5"
            /></span>
            <div>
              <h4 class="font-medium">Agenda</h4>
              <p class="text-xs text-neutral-600">
                Citas del cliente y de sus trámites, ordenadas por fecha.
              </p>
            </div>
          </div>
          <div class="mt-5 space-y-3">
            <p v-if="estadoAgenda === 'cargando'" class="text-sm text-neutral-500">Cargando compromisos...</p>
            <p v-else-if="estadoAgenda === 'error'" class="text-sm text-neutral-500">No fue posible cargar los compromisos.</p>
            <p v-else-if="agenda.length === 0" class="text-sm text-neutral-500">No hay compromisos registrados.</p>
            <div
              v-for="item in agenda"
              :key="item.id"
              class="flex flex-wrap items-center gap-2 border-l-4 px-3 py-2 text-sm"
              :class="item.clasificacion === 'vencido' ? 'border-red-500' : item.clasificacion === 'hoy' ? 'border-amber-500' : 'border-marca-400'"
            >
              <UIcon
                :name="item.clasificacion === 'vencido' ? 'i-lucide-triangle-alert' : 'i-lucide-calendar-clock'"
                class="size-4"
                :class="item.clasificacion === 'vencido' ? 'text-red-600' : 'text-amber-600'"
              /><span>{{ item.titulo }}</span
              ><UBadge
                :color="item.clasificacion === 'vencido' ? 'error' : 'warning'"
                variant="outline"
                icon="i-lucide-badge-info"
                >{{ item.fecha }}</UBadge
              >
            </div>
          </div>
        </UCard>
      </div>
    </div>
  </section>

  <UAlert
    v-else
    color="warning"
    icon="i-lucide-user-x"
    title="Cliente no encontrado"
    description="No se encontró el cliente solicitado en Proceso Final."
  >
    <template #actions>
      <UButton to="/pension-final" color="neutral" variant="outline">Ver clientes</UButton>
    </template>
  </UAlert>
</template>

<style scoped>
@media (min-width: 1440px) {
  .final-detalle {
    grid-template-columns: minmax(310px, 1fr) minmax(0, 2fr);
  }
}
</style>
